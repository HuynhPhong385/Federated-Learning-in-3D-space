"""Generate live FL telemetry for 50-100 simulated clients."""

import argparse
import asyncio
import json
import random
import sys
import time
from dataclasses import dataclass


SCHEMA_VERSION = "fl-event/v1"


def clamp(value, low, high):
    return max(low, min(high, value))


@dataclass
class Node:
    node_id: int
    cpu: float
    ram: float
    latency: float
    bandwidth: float
    accuracy: float
    loss: float
    num_examples: int


class MockTelemetryGenerator:
    def __init__(self, node_count=50, tick_ms=100, refresh_ms=1000,
                 round_seconds=30, failure_rate=0.02, seed=None):
        if not 50 <= node_count <= 100:
            raise ValueError("Số node phải từ 50 đến 100.")
        if tick_ms < 50 or refresh_ms < tick_ms:
            raise ValueError("tick-ms >= 50 và refresh-ms >= tick-ms.")
        if round_seconds < 5:
            raise ValueError("round-seconds phải từ 5 trở lên.")
        if not 0 <= failure_rate <= 1:
            raise ValueError("failure-rate phải nằm trong khoảng 0 đến 1.")

        self.rng = random.Random(seed)
        self.tick = tick_ms / 1000
        self.refresh = refresh_ms / 1000
        self.round_seconds = round_seconds
        self.failure_rate = failure_rate
        self.round_number = 1
        self.next_node = 0
        self.nodes = [self._new_node(i) for i in range(node_count)]

    def _new_node(self, node_id):
        return Node(
            node_id=node_id,
            cpu=self.rng.uniform(15, 65),
            ram=self.rng.uniform(25, 70),
            latency=self.rng.uniform(10, 85),
            bandwidth=self.rng.uniform(10, 100),
            accuracy=self.rng.uniform(0.45, 0.70),
            loss=self.rng.uniform(0.55, 1.20),
            num_examples=self.rng.randint(200, 1500),
        )

    def _event(self, event, phase, status, node_id=None, metrics=None):
        return {
            "event": event,
            "server_round": self.round_number,
            "phase": phase,
            "status": status,
            "node_id": node_id,
            "metrics": metrics if metrics is not None else {},
            "timestamp": time.time(),
            "schema": SCHEMA_VERSION,
        }

    def _update_node(self, node, phase, status, failed):
        if phase == "train":
            node.cpu = clamp(node.cpu + self.rng.uniform(-6, 9), 5, 98)
            node.accuracy = clamp(node.accuracy + self.rng.uniform(-0.004, 0.012), 0, 0.99)
            node.loss = clamp(node.loss + self.rng.uniform(-0.025, 0.012), 0.02, 3)
        else:
            node.cpu = clamp(node.cpu + self.rng.uniform(-9, 5), 5, 98)

        node.ram = clamp(node.ram + self.rng.uniform(-3, 4), 10, 95)
        node.latency = clamp(node.latency + self.rng.uniform(-8, 8), 1, 250)
        node.bandwidth = clamp(node.bandwidth + self.rng.uniform(-7, 7), 1, 150)

        metrics = {
            "cpu_percent": round(node.cpu, 1),
            "ram_percent": round(node.ram, 1),
            "network_latency_ms": round(node.latency, 1),
            "bandwidth_mbps": round(node.bandwidth, 1),
        }

        if failed:
            metrics["error"] = "client_unavailable"
        else:
            metrics.update({
                "accuracy": round(node.accuracy, 4),
                "loss": round(node.loss, 4),
                "num-examples": node.num_examples,
            })

        return self._event("client_step", phase, status, node.node_id, metrics)

    async def events(self):
        """Yield fl-event/v1 messages at the configured live rate."""
        node_count = len(self.nodes)

        while True:
            failed_count = round(node_count * self.failure_rate)
            failed_nodes = set(self.rng.sample(range(node_count), failed_count))

            yield self._event("round_start", "train", "started", metrics={"total_nodes": node_count})

            round_started = time.monotonic()
            next_tick = round_started
            update_budget = 0.0

            while True:
                elapsed = time.monotonic() - round_started
                if elapsed >= self.round_seconds:
                    break

                train_time = self.round_seconds * 0.75
                phase = "train" if elapsed < train_time else "evaluate"

                if phase == "train":
                    status = "uploading" if elapsed >= train_time * 0.88 else "training"
                else:
                    status = "online" if elapsed >= self.round_seconds * 0.95 else "evaluating"

                # Spread node updates over time instead of sending 100 at once.
                update_budget += node_count * self.tick / self.refresh
                updates = min(node_count, int(update_budget + 1e-9))
                update_budget -= updates

                for _ in range(updates):
                    node = self.nodes[self.next_node]
                    self.next_node = (self.next_node + 1) % node_count
                    failed = node.node_id in failed_nodes
                    node_status = "failed" if failed else status
                    yield self._update_node(node, phase, node_status, failed)

                next_tick += self.tick
                await asyncio.sleep(max(0, next_tick - time.monotonic()))

            active_nodes = [n for n in self.nodes if n.node_id not in failed_nodes]
            train_loss = sum(n.loss for n in active_nodes) / len(active_nodes) if active_nodes else None
            eval_acc = sum(n.accuracy for n in active_nodes) / len(active_nodes) if active_nodes else None

            metrics = {
                "train_ok": len(active_nodes),
                "train_failed": len(failed_nodes),
                "evaluate_ok": len(active_nodes),
                "evaluate_failed": len(failed_nodes),
                "total_nodes": node_count,
            }
            if train_loss is not None:
                metrics["train_loss"] = round(train_loss, 4)
                metrics["evaluate_loss"] = round(train_loss, 4)
            if eval_acc is not None:
                metrics["evaluate_accuracy"] = round(eval_acc, 4)

            yield self._event("round_end", "round", "completed", metrics=metrics)
            self.round_number += 1


class TelemetryServer:
    def __init__(self, generator):
        self.generator = generator
        self.clients = set()
        self.round_start = None
        self.latest_nodes = {}

    async def handle_client(self, connection):
        self.clients.add(connection)
        try:
            # New viewers receive the current round and the latest node states.
            if self.round_start is not None:
                await connection.send(self.round_start)
            for node_id in sorted(self.latest_nodes):
                await connection.send(self.latest_nodes[node_id])
            await connection.wait_closed()
        finally:
            self.clients.discard(connection)

    async def broadcast(self):
        async for event in self.generator.events():
            message = json.dumps(event, ensure_ascii=False, separators=(",", ":"))

            if event["event"] == "round_start":
                self.round_start = message
                self.latest_nodes.clear()
            elif event["event"] == "client_step":
                self.latest_nodes[event["node_id"]] = message

            if self.clients:
                connections = tuple(self.clients)
                results = await asyncio.gather(
                    *(connection.send(message) for connection in connections),
                    return_exceptions=True,
                )
                for connection, result in zip(connections, results):
                    if isinstance(result, Exception):
                        self.clients.discard(connection)


async def run_server(generator, host, port):
    try:
        from websockets.asyncio.server import serve
    except ImportError:
        raise SystemExit("Cần cài thư viện: pip install 'websockets>=14'")

    server = TelemetryServer(generator)
    async with serve(server.handle_client, host, port):
        print(f"WebSocket: ws://{host}:{port} ({len(generator.nodes)} nodes)", file=sys.stderr)
        await server.broadcast()


async def run_stdout(generator):
    async for event in generator.events():
        print(json.dumps(event, ensure_ascii=False), flush=True)


def main():
    parser = argparse.ArgumentParser(description="Live FL telemetry for 50-100 nodes")
    parser.add_argument("--nodes", type=int, default=50, help="50-100 nodes")
    parser.add_argument("--mode", choices=["websocket", "stdout"], default="websocket")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--tick-ms", type=int, default=100)
    parser.add_argument("--refresh-ms", type=int, default=1000)
    parser.add_argument("--round-seconds", type=int, default=30)
    parser.add_argument("--failure-rate", type=float, default=0.02)
    parser.add_argument("--seed", type=int)
    args = parser.parse_args()

    try:
        generator = MockTelemetryGenerator(
            node_count=args.nodes,
            tick_ms=args.tick_ms,
            refresh_ms=args.refresh_ms,
            round_seconds=args.round_seconds,
            failure_rate=args.failure_rate,
            seed=args.seed,
        )
    except ValueError as error:
        parser.error(str(error))

    try:
        if args.mode == "stdout":
            asyncio.run(run_stdout(generator))
        else:
            asyncio.run(run_server(generator, args.host, args.port))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
