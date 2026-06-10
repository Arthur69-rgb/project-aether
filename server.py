from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import uvicorn, json, os

app = FastAPI()
SECRET = "starlight"

# Store (websocket, username) pairs
clients: list[tuple[WebSocket, str]] = []

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def home():
    return FileResponse("index.html")

@app.get("/verify/{code}")
async def verify(code: str):
    return {"valid": code == SECRET}

@app.websocket("/ws")
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    username = None
    clients.append((websocket, username))

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except Exception:
                continue

            msg_type = data.get("type", "")

            # Track username on join
            if msg_type == "join":
                username = data.get("user", "unknown")
                # Update this client's username in the list
                for i, (sock, _) in enumerate(clients):
                    if sock is websocket:
                        clients[i] = (sock, username)
                        break
                # Broadcast join to ALL (including sender so they know server ack'd)
                payload = json.dumps(data)
                for sock, _ in list(clients):
                    try: await sock.send_text(payload)
                    except: pass

            elif msg_type == "ping":
                # Echo ping back only to sender for latency measurement
                try: await websocket.send_text(json.dumps(data))
                except: pass

            elif msg_type == "typing":
                # Broadcast typing to everyone EXCEPT sender
                payload = json.dumps(data)
                for sock, _ in list(clients):
                    if sock is not websocket:
                        try: await sock.send_text(payload)
                        except: pass

            elif msg_type == "message":
                # Broadcast to everyone EXCEPT sender (sender already rendered it locally)
                payload = json.dumps(data)
                for sock, _ in list(clients):
                    if sock is not websocket:
                        try: await sock.send_text(payload)
                        except: pass

            else:
                # Unknown type — broadcast to all
                payload = json.dumps(data)
                for sock, _ in list(clients):
                    try: await sock.send_text(payload)
                    except: pass

    except WebSocketDisconnect:
        # Remove from list
        clients[:] = [(s, u) for s, u in clients if s is not websocket]
        # Broadcast leave if we know the username
        if username:
            leave_msg = json.dumps({"type": "leave", "user": username})
            for sock, _ in list(clients):
                try: await sock.send_text(leave_msg)
                except: pass

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
