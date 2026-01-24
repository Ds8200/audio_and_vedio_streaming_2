from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import json
import uvicorn

# =========================================================
# הגדרות כלליות
# =========================================================
MAX_USERS = 2  # מספר משתמשים מקסימלי בחדר

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],     # לפיתוח בלבד
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================================================
# מבני נתונים
# =========================================================
rooms: dict[str, list[WebSocket]] = {}       # room_id -> [WebSocket]
room_locks: dict[str, asyncio.Lock] = {}     # room_id -> Lock

# =========================================================
# פונקציות עזר
# =========================================================
async def get_room_lock(room_id: str) -> asyncio.Lock:
    """מחזיר (או יוצר) lock עבור חדר"""
    if room_id not in room_locks:
        room_locks[room_id] = asyncio.Lock()
    return room_locks[room_id]


async def send_json(
    ws: WebSocket,
    *,
    type: str,
    event: str,
    room_id: str,
    payload: dict | None = None,
    ok: bool = True
):
    """שליחת הודעת JSON אחידה ללקוח"""
    await ws.send_text(json.dumps({
        "type": type,        # system | signal | error
        "event": event,      # connected | room_full | message | peer_left
        "roomId": room_id,
        "payload": payload or {},
        "ok": ok
    }))

# =========================================================
# WebSocket Endpoint
# =========================================================
@app.websocket("/ws/{room_id}")
async def websocket_endpoint(ws: WebSocket, room_id: str):
    await ws.accept()

    lock = await get_room_lock(room_id)

    # ---------- הצטרפות לחדר ----------
    async with lock:
        if room_id not in rooms:
            rooms[room_id] = []

        if len(rooms[room_id]) >= MAX_USERS:
            await send_json(
                ws,
                type="error",
                event="room_full",
                room_id=room_id,
                payload={"maxUsers": MAX_USERS},
                ok=False
            )
            await ws.close()
            return

        rooms[room_id].append(ws)

    # ---------- הודעת הצלחה ----------
    await send_json(
        ws,
        type="system",
        event="connected",
        room_id=room_id,
        payload={
            "usersInRoom": len(rooms[room_id]),
            "maxUsers": MAX_USERS
        },
        ok=True
    )

    # ---------- לולאת הודעות ----------
    try:
        while True:
            raw = await ws.receive_text()
            data = json.loads(raw)  # מצופה JSON מהלקוח

            async with lock:
                clients = rooms.get(room_id, []).copy()

            # שליחה לשאר המשתמשים בחדר
            for client in clients:
                if client != ws:
                    await send_json(
                        client,
                        type="signal",
                        event="message",
                        room_id=room_id,
                        payload=data,
                        ok=True
                    )

    # ---------- ניתוק ----------
    except WebSocketDisconnect:
        pass

    # ---------- ניקוי ----------
    finally:
        async with lock:
            if ws in rooms.get(room_id, []):
                rooms[room_id].remove(ws)
            remaining = rooms.get(room_id, []).copy()

        # הודעה למשתמשים שנשארו
        for peer in remaining:
            await send_json(
                peer,
                type="system",
                event="peer_left",
                room_id=room_id,
                payload={},
                ok=True
            )

        # מחיקת חדר ריק
        if not remaining:
            rooms.pop(room_id, None)
            room_locks.pop(room_id, None)

# =========================================================
# הרצת השרת
# =========================================================
if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
