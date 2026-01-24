להלן **מימוש מלא, אחיד ומסודר של שרת WebSocket עם FastAPI**, כולל
**קוד מלא** + **הסבר ברור על כל חלק ולמה הוא קיים**.
זה בנוי כך שהלקוח תמיד יודע *בדיוק* מה קרה.

---

# 🎯 מטרת השרת

* ניהול חדרים לפי `room_id`
* עד **2 משתמשים בחדר**
* שליחת הודעות בין משתמשים (signaling)
* החזרת **JSON אחיד וברור לכל מצב**
* ללא ניחושים בצד הלקוח

---

# 🧱 עקרון תכנוני חשוב

> **ב-WebSocket כל מצב נשלח כהודעת JSON – לא דרך קוד HTTP**

לכן:

* הצלחה → JSON
* שגיאה → JSON
* ניתוק → JSON
* הכל בפורמט אחיד

---

# 📦 מבנה JSON אחיד (פרוטוקול)

כל הודעה מהשרת נראית כך:

```json
{
  "type": "system | signal | error",
  "event": "connected | room_full | message | peer_left",
  "roomId": "abc123",
  "payload": {},
  "ok": true
}
```

### הסבר שדות

| שדה       | תפקיד        |
| --------- | ------------ |
| `type`    | סוג ההודעה   |
| `event`   | מה קרה בפועל |
| `roomId`  | החדר         |
| `payload` | נתונים       |
| `ok`      | הצלחה / כשל  |

---

# ✅ הקוד המלא – שרת FastAPI

```python
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import json
import uvicorn
```

---

## 1️⃣ יצירת האפליקציה ו-CORS

```python
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)
```

**למה זה קיים**

* מאפשר חיבור מ-Frontend (React / Next.js)
* פתוח לפיתוח (בפרודקשן מגבילים)

---

## 2️⃣ מבני נתונים גלובליים

```python
rooms: dict[str, list[WebSocket]] = {}
room_locks: dict[str, asyncio.Lock] = {}
MAX_USERS = 2
```

**מה זה**

* `rooms` – מי מחובר לאיזה חדר
* `room_locks` – Lock נפרד לכל חדר
* `MAX_USERS` – מגבלת משתמשים

**למה צריך Lock**

* שני חיבורים יכולים להגיע בו־זמנית
* בלי Lock → race condition

---

## 3️⃣ קבלת Lock לחדר

```python
async def get_room_lock(room_id: str) -> asyncio.Lock:
    if room_id not in room_locks:
        room_locks[room_id] = asyncio.Lock()
    return room_locks[room_id]
```

**מה זה עושה**

* יוצר Lock פעם אחת לכל חדר
* מבטיח גישה בטוחה ל־rooms

---

## 4️⃣ פונקציית שליחת JSON אחיד

```python
async def send_json(
    ws: WebSocket,
    *,
    type: str,
    event: str,
    room_id: str,
    payload: dict | None = None,
    ok: bool = True
):
    await ws.send_text(json.dumps({
        "type": type,
        "event": event,
        "roomId": room_id,
        "payload": payload or {},
        "ok": ok
    }))
```

**למה זה קריטי**

* אין שכפול קוד
* כל הודעה נראית אותו דבר
* הלקוח לא מנחש כלום

---

## 5️⃣ Endpoint של WebSocket

```python
@app.websocket("/ws/{room_id}")
async def websocket_endpoint(ws: WebSocket, room_id: str):
    await ws.accept()
```

**מה קורה כאן**

* כל חיבור נכנס לחדר לפי `room_id`

---

## 6️⃣ הצטרפות לחדר (עם בדיקות)

```python
    lock = await get_room_lock(room_id)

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
```

**מה קורה**

* נוצר חדר אם צריך
* אם החדר מלא → הלקוח מקבל JSON ברור
* רק אז סוגרים חיבור

---

## 7️⃣ הודעת הצלחה ללקוח

```python
    await send_json(
        ws,
        type="system",
        event="connected",
        room_id=room_id,
        payload={
            "usersInRoom": len(rooms[room_id]),
            "maxUsers": MAX_USERS
        }
    )
```

**למה זה חשוב**

* הלקוח יודע בוודאות שהוא מחובר
* יודע כמה אנשים בחדר

---

## 8️⃣ לולאת קבלת הודעות

```python
    try:
        while True:
            raw = await ws.receive_text()
            data = json.loads(raw)
```

**מה זה**

* מקבל הודעות JSON מהלקוח
* לרוב: offer / answer / ice

---

## 9️⃣ העברת הודעה לשאר המשתמשים

```python
            async with lock:
                clients = rooms[room_id].copy()

            for client in clients:
                if client != ws:
                    await send_json(
                        client,
                        type="signal",
                        event="message",
                        room_id=room_id,
                        payload=data
                    )
```

**למה זה עובד טוב**

* Copy של הרשימה
* אין שינוי בזמן איטרציה
* אין קריסה

---

## 🔌 טיפול בניתוק

```python
    except WebSocketDisconnect:
        pass
```

---

## 🧹 ניקוי חדרים

```python
    finally:
        async with lock:
            if ws in rooms.get(room_id, []):
                rooms[room_id].remove(ws)

            remaining = rooms.get(room_id, [])

        for peer in remaining:
            await send_json(
                peer,
                type="system",
                event="peer_left",
                room_id=room_id
            )

        if not remaining:
            rooms.pop(room_id, None)
            room_locks.pop(room_id, None)
```

**מה זה עושה**

* מסיר משתמש
* מודיע לאחרים
* מוחק חדר ריק

---

## 10️⃣ הרצת השרת

```python
if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

---

# 🧠 למה זה מבנה נכון ויעיל

✔ פרוטוקול ברור
✔ אין מצבים “שקטים”
✔ קל לדיבוג
✔ קל להרחבה
✔ תואם WebRTC
✔ הלקוח תמיד יודע מה קרה

---

# 🚀 מה אפשר להוסיף בהמשך

* userId לכל חיבור
* אימות
* יותר מ-2 משתמשים
* Redis / scaling
* SFU

אם תרצה – אפשר לבנות **flow WebRTC מלא צד-שרת + צד-לקוח** על זה.
