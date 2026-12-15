import json
import time

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from models import TOPICS, check_payload

app = FastAPI()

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
for t in TOPICS:
    subscribers[t] = []

def make_message(msg_type, topic=None, payload=None):
    # cau truc message chung 
    return {
        "type": msg_type,        # welcome / ack / event / error
        "topic": topic,
        "ts": int(time.time() * 1000),
        "payload": payload,
    }


def remove_client(ws):
    # xoa client khoi danh sach chung va khoi tat ca topic
    if ws in clients:
        clients.remove(ws)
    for t in subscribers:
        if ws in subscribers[t]:
            subscribers[t].remove(ws)

async def publish(topic, payload):
    # gui payload cho moi client , tra ve so client nhan duoc
    msg = make_message("event", topic, payload)
    count = 0
    for ws in list(subscribers[topic]):
        try:
            await ws.send_json(msg)
            count += 1
        except Exception:
            remove_client(ws)   # client da mat ket noi
    return count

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

@app.post("/publish/{topic}")
async def publish_rest(topic: str, payload: dict):
    if topic not in TOPICS:
        raise HTTPException(status_code=404, detail="Khong co topic " + topic)
    try:
        data = check_payload(topic, payload)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    delivered = await publish(topic, data)
    print("publish", topic, "->", delivered, "client")
    return {"topic": topic, "delivered": delivered}

# ---------------- WebSocket ----------------

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    clients.append(ws)
    print("client ket noi, tong:", len(clients))
    await ws.send_json(make_message("welcome", None, TOPICS))
    try:
        while True:
            text = await ws.receive_text()

            # doc JSON, sai thi bao loi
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
                await publish(topic, data)

            else:
                await ws.send_json(make_message("error", None, "Action khong hop le"))

    except WebSocketDisconnect:
        pass
    finally:
        remove_client(ws)
        print("client ngat ket noi, con lai:", len(clients))
