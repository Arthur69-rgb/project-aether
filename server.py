from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import uvicorn, json

app = FastAPI()
SECRET="starlight"
clients=[]

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def home():
    return FileResponse("index.html")

@app.get("/verify/{code}")
async def verify(code:str):
    return {"valid": code == SECRET}

@app.websocket("/ws")
async def ws(websocket: WebSocket):

    print("WEBSOCKET ATTEMPT")

    await websocket.accept()

    print("WEBSOCKET ACCEPTED")

    clients.append(websocket)

    try:
        while True:
            data = await websocket.receive_text()

            print("RECEIVED:", data)

            for c in list(clients):
                try:
                    await c.send_text(data)
                except:
                    pass

    except WebSocketDisconnect:
        print("DISCONNECTED")

        if websocket in clients:
            clients.remove(websocket)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
