from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uuid
import json

import uvicorn

app = FastAPI()

# מאפשר חיבור מכל מקור (לבדיקה בלבד)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

# חדרים: room_id -> { user_id -> WebSocket }
rooms: dict[str, dict[str, WebSocket]] = {}

@app.websocket("/ws/{room_id}")
async def websocket_endpoint(ws: WebSocket, room_id: str):
    await ws.accept()
    user_id = str(uuid.uuid4())

    if room_id not in rooms:
        rooms[room_id] = {}

    # שליחת user_id למשתמש החדש + רשימת משתמשים קיימים
    await ws.send_text(json.dumps({
        "type": "init",
        "user_id": user_id,
        "existing_users": list(rooms[room_id].keys())
    }))

    rooms[room_id][user_id] = ws

    try:
        while True:
            msg = await ws.receive_text()
            data = json.loads(msg)

            # העברת הודעה לכל שאר המשתמשים
            for uid, client_ws in rooms[room_id].items():
                if uid != user_id:
                    await client_ws.send_text(json.dumps({
                        "from": user_id,
                        **data
                    }))
    except WebSocketDisconnect:
        del rooms[room_id][user_id]



if __name__ == "__main__":
    import os
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(app, host=host, port=port)
    