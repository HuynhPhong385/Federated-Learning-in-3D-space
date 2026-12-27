import asyncio
import json
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from models import TOPICS, check_payload

@asynccontextmanager
async def lifespan(app):
    reset_state()
    task = asyncio.create_task(flush_loop())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)

# cho Frontend o cong khac goi duoc (CORS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
# danh sach tat ca client dang ket noi
clients = []
# moi topic co 1 danh sach client 
subscribers = {}

# ---- cau hinh throttling ----
FLUSH_INTERVAL = 0.1
MAX_BUFFER = 5000
SEND_TIMEOUT = 1.0
IMMEDIATE_TOPICS = ["control"]

buffers = {}
client_mode = {}
stats = {}
start_time = time.time()


def reset_state():
    global clients, subscribers, buffers, client_mode, stats, start_time
    clients = []
    subscribers = {}
    buffers = {}
    client_mode = {}
    for t in TOPICS:
        subscribers[t] = []
        buffers[t] = {}
    stats = {
        "received": 0,
        "coalesced": 0,
        "dropped": 0,
        "flushes": 0,
        "frames_sent": 0,
        "events_sent": 0,
    }
    start_time = time.time()


reset_state()

def make_message(msg_type, topic=None, payload=None):
    # cau truc message chung 
    return {
        "type": msg_type,
        "topic": topic,
        "ts": int(time.time() * 1000),
        "payload": payload,
    }


def remove_client(ws):

    if ws in clients:
        clients.remove(ws)
    for t in subscribers:
        if ws in subscribers[t]:
            subscribers[t].remove(ws)
    client_mode.pop(ws, None)

#Bo dem (buffer)
def make_key(event):
    return (event["event"], event["server_round"], event["node_id"],
            event["phase"], event["status"])

def add_to_buffer(topic, data):
    buf = buffers[topic]

    if topic == "fl_events":
        key = make_key(data)
    else:
        key = ("khac", stats["received"])

    if key in buf:
        stats["coalesced"] += 1
    elif len(buf) >= MAX_BUFFER:
        for k in buf:
            if k[0] == "client_step":
                del buf[k]
                stats["dropped"] += 1
                break

    buf[key] = data

#Gui xuong client

async def send_texts(ws, texts, n_events):
    try:
        for text in texts:
            await asyncio.wait_for(ws.send_text(text), timeout=SEND_TIMEOUT)
    except Exception:
        remove_client(ws)
        return
    stats["frames_sent"] += len(texts)
    stats["events_sent"] += n_events


async def send_events(topic, events):
    subs = list(subscribers[topic])
    if not subs or not events:
        return

    jobs = []

    batch_clients = [ws for ws in subs if client_mode.get(ws) == "batch"]
    if batch_clients:
        text = json.dumps(make_message("batch", topic, events))
        for ws in batch_clients:
            jobs.append(send_texts(ws, [text], len(events)))

    event_clients = [ws for ws in subs if client_mode.get(ws) != "batch"]
    if event_clients:
        texts = [json.dumps(make_message("event", topic, e)) for e in events]
        for ws in event_clients:
            jobs.append(send_texts(ws, texts, len(events)))

    await asyncio.gather(*jobs)


async def flush_loop():
    loop = asyncio.get_running_loop()
    next_tick = loop.time()
    while True:
        next_tick += FLUSH_INTERVAL
        await asyncio.sleep(max(0, next_tick - loop.time()))
        try:
            for topic in TOPICS:
                if buffers[topic]:
                    events = list(buffers[topic].values())
                    buffers[topic] = {}
                    stats["flushes"] += 1
                    await send_events(topic, events)
        except Exception as e:
            print("loi flush:", e)


async def handle_publish(topic, data):
    stats["received"] += 1
    if topic in IMMEDIATE_TOPICS:
        await send_events(topic, [data])
        return "sent"
    add_to_buffer(topic, data)
    return "queued"

#- REST -
@app.get("/health")
async def health():
    return {"status": "ok"}

@app.get("/topics")
async def get_topics():
    info = {}
    for t in TOPICS:
        info[t] = len(subscribers[t])
    return {"clients": len(clients), "topics": info}

@app.get("/stats")
async def get_stats():
    info = dict(stats)
    info["buffered_now"] = {t: len(buffers[t]) for t in TOPICS}
    info["flush_interval_ms"] = int(FLUSH_INTERVAL * 1000)
    info["uptime_s"] = round(time.time() - start_time, 1)
    return info

@app.post("/publish/{topic}")
async def publish_rest(topic: str, payload: dict):
    if topic not in TOPICS:
        raise HTTPException(status_code=404, detail="Khong co topic " + topic)
    try:
        data = check_payload(topic, payload)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    status = await handle_publish(topic, data)
    return {"topic": topic, "status": status, "subscribers": len(subscribers[topic])}

#WebSocket

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    clients.append(ws)
    print("client ket noi, tong:", len(clients))
    await ws.send_json(make_message("welcome", None, TOPICS))
    try:
        while True:
            text = await ws.receive_text()
            
            try:
                msg = json.loads(text)
                action = msg["action"]
            except Exception:
                await ws.send_json(make_message("error", None, "Message khong hop le"))
                continue

            if action == "ping":
                await ws.send_json(make_message("ack", None, "pong"))
                continue

            topic = msg.get("topic")
            if topic not in TOPICS:
                await ws.send_json(make_message("error", topic, "Topic khong ton tai"))
                continue

            if action == "subscribe":
                mode = msg.get("mode", "event")
                if mode not in ("event", "batch"):
                    await ws.send_json(make_message("error", topic, "mode phai la event hoac batch"))
                    continue
                client_mode[ws] = mode
                if ws not in subscribers[topic]:
                    subscribers[topic].append(ws)
                print("subscribe", topic)
                await ws.send_json(make_message("ack", topic, "subscribed"))

            elif action == "unsubscribe":
                if ws in subscribers[topic]:
                    subscribers[topic].remove(ws)
                await ws.send_json(make_message("ack", topic, "unsubscribed"))

            elif action == "publish":
                try:
                    data = check_payload(topic, msg.get("payload"))
                except ValueError as e:
                    await ws.send_json(make_message("error", topic, str(e)))
                    continue
                await handle_publish(topic, data)

            else:
                await ws.send_json(make_message("error", None, "Action khong hop le"))

    except WebSocketDisconnect:
        pass
    finally:
        remove_client(ws)
        print("client ngat ket noi, con lai:", len(clients))