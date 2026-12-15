import time
import httpx

URL = "http://localhost:8000/publish/fl_events"

def make_event(event, phase, status, node_id, metrics, server_round=1):
    return {
        "event": event,
        "server_round": server_round,
        "phase": phase,
        "status": status,
        "node_id": node_id,
        "metrics": metrics,
        "timestamp": time.time(),
        "schema": "fl-event/v1",
    }

events = [
    make_event("round_start", "train", "started", None, {}),
    make_event("client_step", "train", "training", 0, {"loss": 0.9}),
    make_event("client_step", "train", "training", 1, {"loss": 0.8}),
    make_event("client_step", "train", "uploading", 0, {}),
    make_event("client_step", "train", "uploading", 1, {}),
    make_event("client_step", "evaluate", "evaluating", 0, {}),
    make_event("client_step", "evaluate", "online", 0, {"accuracy": 0.85}),
    make_event("round_end", "round", "completed", None, {"loss": 0.5, "accuracy": 0.87}),
]
for e in events:
    r = httpx.post(URL, json=e)
    print(e["event"], e["status"], e["node_id"], "->", r.status_code, r.json())
    time.sleep(0.5)
