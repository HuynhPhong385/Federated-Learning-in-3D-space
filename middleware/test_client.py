import asyncio
import json
import websockets

async def main():
    async with websockets.connect("ws://localhost:8000/ws") as ws:
        print(await ws.recv())
        await ws.send(json.dumps({"action": "subscribe", "topic": "fl_events"}))
        while True:
            print(await ws.recv())

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Da tat client")
