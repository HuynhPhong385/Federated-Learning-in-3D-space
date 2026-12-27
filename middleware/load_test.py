import argparse
import asyncio
import json
import time

import httpx
import websockets

WS_URL = "ws://localhost:8000/ws"
HTTP_URL = "http://localhost:8000"


def make_event(node_id, server_round):
    return {
        "event": "client_step",
        "server_round": server_round,
        "phase": "train",
        "status": "training",
        "node_id": node_id,
        "metrics": {"loss": 0.5, "accuracy": 0.8, "cpu_percent": 40.0},
        "timestamp": time.time(),
        "schema": "fl-event/v1",
    }


async def receiver(mode, result, stop):
    # client gia lap Frontend: dem so message va so su kien nhan duoc
    async with websockets.connect(WS_URL, max_size=None) as ws:
        await ws.recv()   # welcome
        await ws.send(json.dumps({"action": "subscribe", "topic": "fl_events", "mode": mode}))
        await ws.recv()   # ack
        result["ready"] = True
        last = None
        gaps = []
        while not stop.is_set():
            try:
                text = await asyncio.wait_for(ws.recv(), timeout=0.5)
            except asyncio.TimeoutError:
                continue
            now = time.monotonic()
            if last is not None:
                gaps.append(now - last)
            last = now
            msg = json.loads(text)
            result["frames"] += 1
            if msg["type"] == "batch":
                result["events"] += len(msg["payload"])
            elif msg["type"] == "event":
                result["events"] += 1
        result["max_gap_ms"] = int(max(gaps) * 1000) if gaps else 0


async def sender(nodes, rate, seconds, sent):
    # client gia lap FL Backend: tong toc do = nodes * rate su kien/giay
    total_rate = nodes * rate
    tick = 0.01
    per_tick = total_rate * tick
    budget = 0.0
    node = 0
    server_round = 1
    async with websockets.connect(WS_URL, max_size=None) as ws:
        await ws.recv()   # welcome
        start = time.monotonic()
        next_tick = start
        while time.monotonic() - start < seconds:
            budget += per_tick
            n = int(budget)
            budget -= n
            for _ in range(n):
                msg = {"action": "publish", "topic": "fl_events",
                       "payload": make_event(node, server_round)}
                await ws.send(json.dumps(msg))
                sent["events"] += 1
                node = (node + 1) % nodes
            next_tick += tick
            await asyncio.sleep(max(0, next_tick - time.monotonic()))


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--nodes", type=int, default=100)
    parser.add_argument("--rate", type=float, default=20, help="su kien/giay moi node")
    parser.add_argument("--seconds", type=int, default=10)
    args = parser.parse_args()

    async with httpx.AsyncClient() as http:
        before = (await http.get(HTTP_URL + "/stats")).json()

    stop = asyncio.Event()
    r_event = {"ready": False, "frames": 0, "events": 0, "max_gap_ms": 0}
    r_batch = {"ready": False, "frames": 0, "events": 0, "max_gap_ms": 0}
    t1 = asyncio.create_task(receiver("event", r_event, stop))
    t2 = asyncio.create_task(receiver("batch", r_batch, stop))
    while not (r_event["ready"] and r_batch["ready"]):
        await asyncio.sleep(0.05)

    sent = {"events": 0}
    print(f"Gui: {args.nodes} node x {args.rate}/s = {int(args.nodes * args.rate)} su kien/giay, {args.seconds} giay")
    await sender(args.nodes, args.rate, args.seconds, sent)
    await asyncio.sleep(0.5)   # doi flush lan cuoi
    stop.set()
    await asyncio.gather(t1, t2)

    async with httpx.AsyncClient() as http:
        after = (await http.get(HTTP_URL + "/stats")).json()

    secs = args.seconds
    print()
    print(f"Server nhan:         {after['received'] - before['received']} su kien")
    print(f"Gop (coalesced):     {after['coalesced'] - before['coalesced']} su kien")
    print(f"Bo (dropped):        {after['dropped'] - before['dropped']} su kien")
    print(f"So lan flush:        {after['flushes'] - before['flushes']}")
    print()
    print("Client nhan duoc:")
    print(f"  che do event: {r_event['frames']:>6} message ({r_event['frames'] / secs:.0f}/s), {r_event['events']} su kien, khoang lang lon nhat {r_event['max_gap_ms']} ms")
    print(f"  che do batch: {r_batch['frames']:>6} message ({r_batch['frames'] / secs:.0f}/s), {r_batch['events']} su kien, khoang lang lon nhat {r_batch['max_gap_ms']} ms")
    print()
    print(f"Neu khong throttling: {sent['events']} message ({sent['events'] / secs:.0f}/s) moi client")


if __name__ == "__main__":
    asyncio.run(main())