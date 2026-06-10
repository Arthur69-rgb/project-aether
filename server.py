from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import uvicorn
import json
import os

app = FastAPI()

SECRET = "starlight"
clients = []

app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
async def home():
    return FileResponse("index.html")


@app.get("/verify/{code}")
async def verify(code: str):
    return {"valid": code == SECRET}


@app.websocket("/ws")
async def ws(websocket: WebSocket):
    print("WEBSOCKET ATTEMPT")
    await websocket.accept()
    print("WEBSOCKET ACCEPTED")

    clients.append(websocket)

    try:
        while True:
            raw_data = await websocket.receive_text()
            print("RECEIVED:", raw_data)

            # 🔥 SAFE PARSE (fixes your issue)
            try:
                data = json.loads(raw_data)
            except Exception:
                data = {
                    "type": "message",
                    "user": "system",
                    "message": raw_data
                }

            # broadcast properly formatted JSON
            payload = json.dumps(data)

            for c in list(clients):
                try:
                    await c.send_text(payload)
                except:
                    clients.remove(c)

    except WebSocketDisconnect:
        print("DISCONNECTED")
        if websocket in clients:
            clients.remove(websocket)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
