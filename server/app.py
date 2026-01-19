from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import json

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

rooms: dict[str, list[WebSocket]] = {}

@app.websocket("/ws/{room_id}")
async def websocket_endpoint(ws: WebSocket, room_id: str):
    await ws.accept()
    
    if room_id not in rooms:
        rooms[room_id] = []

    rooms[room_id].append(ws)

    try:
        while True:
            data = await ws.receive_text()
            
            # שמירת ההודעה בקובץ JSON
            # with open("data.json", "w") as f:
            #     json.dump(json.loads(data), f, indent=4)
            
            # print(data)

            # שליחה לכל שאר המשתמשים בחדר
            for client in rooms[room_id]:
                if client != ws:
                    await client.send_text(data)

    except WebSocketDisconnect:
        print(f"User disconnected from room {room_id}")
    finally:
        rooms[room_id].remove(ws)
        if len(rooms[room_id]) == 0:
            del rooms[room_id]


if __name__ == "__main__":
    import os
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(app, host=host, port=port)
