import time
import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def chay_lifespan():
    with client:
        yield


def make_event(event="client_step", phase="train", status="training", node_id=0):
    return {
        "event": event,
        "server_round": 1,
        "phase": phase,
        "status": status,
        "node_id": node_id,
        "metrics": {"loss": 0.5},
        "timestamp": time.time(),
        "schema": "fl-event/v1",
    }


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_topic_la_bi_404():
    r = client.post("/publish/abc", json=make_event())
    assert r.status_code == 404


def test_4_loai_event_hop_le():
    ds = [
        make_event("round_start", "train", "started", None),
        make_event("client_step", "train", "uploading", 2),
        make_event("client_step", "evaluate", "online", 2),
        make_event("round_end", "round", "completed", None),
    ]
    for e in ds:
        r = client.post("/publish/fl_events", json=e)
        assert r.status_code == 200


def test_thieu_truong_bi_422():
    e = make_event()
    del e["server_round"]
    assert client.post("/publish/fl_events", json=e).status_code == 422


def test_sai_schema_version_bi_422():
    e = make_event()
    e["schema"] = "fl-event/v2"
    assert client.post("/publish/fl_events", json=e).status_code == 422


def test_truong_la_bi_422():
    e = make_event()
    e["abc"] = 1
    assert client.post("/publish/fl_events", json=e).status_code == 422


def test_sai_to_hop_event_phase_status_bi_422():
    # round_start thi phai co phase=train, status=started, node_id=null
    e = make_event("round_start", "train", "training", None)
    assert client.post("/publish/fl_events", json=e).status_code == 422
    # client_step train khong duoc co status evaluating
    e = make_event("client_step", "train", "evaluating", 1)
    assert client.post("/publish/fl_events", json=e).status_code == 422


def test_round_phai_tu_1():
    e = make_event()
    e["server_round"] = 0
    assert client.post("/publish/fl_events", json=e).status_code == 422


def test_control_sai_bi_422():
    r = client.post("/publish/control", json={"command": "bay"})
    assert r.status_code == 422


def test_client_subscribe_nhan_duoc_message():
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()   # welcome
        ws.send_json({"action": "subscribe", "topic": "fl_events"})
        ws.receive_json()   # ack
        r = client.post("/publish/fl_events", json=make_event(node_id=3))
        assert r.json()["subscribers"] == 1
        msg = ws.receive_json()
        assert msg["type"] == "event"
        assert msg["payload"]["node_id"] == 3


def test_client_khong_subscribe_thi_khong_nhan():
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()
        r = client.post("/publish/fl_events", json=make_event())
        assert r.json()["subscribers"] == 0


def test_unsubscribe():
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()
        ws.send_json({"action": "subscribe", "topic": "fl_events"})
        ws.receive_json()
        ws.send_json({"action": "unsubscribe", "topic": "fl_events"})
        ws.receive_json()
        r = client.post("/publish/fl_events", json=make_event())
        assert r.json()["subscribers"] == 0


def test_hai_client_cung_nhan():
    with client.websocket_connect("/ws") as a, client.websocket_connect("/ws") as b:
        for ws in (a, b):
            ws.receive_json()
            ws.send_json({"action": "subscribe", "topic": "fl_events"})
            ws.receive_json()
        r = client.post("/publish/fl_events", json=make_event())
        assert r.json()["subscribers"] == 2


def test_ws_publish_sai_schema_tra_error():
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()
        ws.send_json({"action": "publish", "topic": "fl_events", "payload": {"event": "x"}})
        assert ws.receive_json()["type"] == "error"


def test_json_sai_va_topic_sai():
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()
        ws.send_text("khong phai json")
        assert ws.receive_json()["type"] == "error"
        ws.send_json({"action": "subscribe", "topic": "nope"})
        assert ws.receive_json()["type"] == "error"


def test_ngat_ket_noi_thi_bi_go():
    with client.websocket_connect("/ws") as ws:
        ws.receive_json()
        ws.send_json({"action": "subscribe", "topic": "fl_events"})
        ws.receive_json()
    assert client.get("/topics").json()["clients"] == 0
