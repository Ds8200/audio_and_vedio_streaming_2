# פרויקט סטרימינג אודיו ווידאו

## סקירה כללית

פרויקט זה הוא אפליקציית סטרימינג אודיו ווידאו בזמן אמת, המאפשרת למשתמשים להתחבר לחדרים וירטואליים ולשתף את הזרמי המדיה שלהם. הפרויקט מורכב משני חלקים עיקריים:

### 1. שרת (Server)
- **טכנולוגיה**: FastAPI (Python)
- **פונקציונליות**: שרת WebSocket המנהל חדרים וירטואליים ומעביר הודעות בין משתמשים
- **פורט**: 8000

### 2. לקוח (Client)
- **טכנולוגיה**: Next.js 16 עם React 19
- **פונקציונליות**: ממשק משתמש לסטרימינג אודיו ווידאו בזמן אמת
- **פורט**: 3000

## מבנה הפרויקט

```
exem2/
├── server/              # שרת FastAPI
│   ├── app.py          # קוד השרת הראשי
│   ├── requirements.txt # תלויות Python
│   └── Dockerfile      # תמונת Docker לשרת
├── client/             # אפליקציית Next.js
│   ├── app/            # קוד האפליקציה
│   ├── package.json    # תלויות Node.js
│   └── Dockerfile      # תמונת Docker ללקוח
└── k8s/                # קבצי Kubernetes/OpenShift
    ├── server/         # הגדרות פריסה לשרת
    └── client/         # הגדרות פריסה ללקוח
```

## דרישות מוקדמות

### לפריסה מקומית:
- Python 3.11+
- Node.js 20+
- npm או yarn

### לפריסה ב-OpenShift:
- חשבון OpenShift עם הרשאות מתאימות
- `oc` CLI מותקן ומוגדר
- גישה ל-Docker Registry (לבניית תמונות)

## התקנה והרצה מקומית

### השרת

```bash
cd server
pip install -r requirements.txt
python app.py
```

השרת יפעל על `http://localhost:8000`

### הלקוח

```bash
cd client
npm install
npm run dev
```

האפליקציה תהיה זמינה ב-`http://localhost:3000`

**הערה**: יש להגדיר את משתנה הסביבה `NEXT_PUBLIC_WS_URL` בקבצי `.env.local`:

```
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws
```

## פריסה ב-OpenShift

### שלב 1: בניית תמונות Docker

#### בניית תמונת השרת:

```bash
cd server
docker build -t <registry-url>/audio-video-server:v1 .
docker push <registry-url>/audio-video-server:v1
```

#### בניית תמונת הלקוח:

**חשוב**: יש להעביר את משתנה הסביבה `NEXT_PUBLIC_WS_URL` כ-build argument בזמן בניית התמונה:

```bash
cd client
docker build --build-arg NEXT_PUBLIC_WS_URL=wss://<server-route-url>/ws -t <registry-url>/audio-video-client:v1 .
docker push <registry-url>/audio-video-client:v1
```

**הערות**: 
- החלף `<registry-url>` בכתובת ה-Docker Registry שלך (לדוגמה: `docker.io/danielshemesh21`)
- החלף `<server-route-url>` בכתובת ה-Route של השרת ב-OpenShift (לדוגמה: `audio-video-server-daniel5121-dev.apps.rm1.0a51.p1.openshiftapps.com`)
- אם השרת עדיין לא פרוס, תוכל לבנות את התמונה עם URL זמני ולעדכן אותו בבנייה הבאה

### שלב 2: התחברות ל-OpenShift

```bash
oc login <openshift-cluster-url>
oc project <your-project-name>
```

### שלב 3: עדכון קבצי ה-Deployment

עדכן את שמות התמונות בקבצי ה-Deployment:

**`k8s/server/deployment.yaml`**:
```yaml
image: <registry-url>/audio-video-server:v1
```

**`k8s/client/deployment.yaml`**:
```yaml
image: <registry-url>/audio-video-client:v1
```

**חשוב**: עדכן גם את משתנה הסביבה `NEXT_PUBLIC_WS_URL` ב-`k8s/client/deployment.yaml` עם כתובת ה-Route של השרת ב-OpenShift:

```yaml
env:
- name: NEXT_PUBLIC_WS_URL
  value: "wss://<server-route-url>/ws"
```

### שלב 4: פריסת השרת

```bash
# פריסת Deployment
oc apply -f k8s/server/deployment.yaml

# יצירת Service
oc apply -f k8s/server/service.yaml

# יצירת Route (גישה חיצונית)
oc apply -f k8s/server/route.yaml
```

לאחר הפריסה, קבל את כתובת ה-Route של השרת:

```bash
oc get route audio-video-server
```

העתק את ה-URL המוצג (לדוגמה: `https://audio-video-server-<namespace>.apps.<cluster>/`)

### שלב 5: פריסת הלקוח

לפני פריסת הלקוח, עדכן את `NEXT_PUBLIC_WS_URL` ב-`k8s/client/deployment.yaml` עם כתובת ה-Route של השרת שקיבלת בשלב הקודם:

```yaml
env:
- name: NEXT_PUBLIC_WS_URL
  value: "wss://audio-video-server-<namespace>.apps.<cluster>/ws"
```

לאחר מכן, פרוס את הלקוח:

```bash
# פריסת Deployment
oc apply -f k8s/client/deployment.yaml

# יצירת Service
oc apply -f k8s/client/service.yaml

# יצירת Route (גישה חיצונית)
oc apply -f k8s/client/route.yaml
```

### שלב 6: בדיקת הפריסה

בדוק את סטטוס ה-Pods:

```bash
oc get pods
```

בדוק את ה-Routes:

```bash
oc get routes
```

גש לאפליקציה דרך ה-Route של הלקוח:

```bash
oc get route audio-video-client
```

## הגדרות נוספות

### משאבים (Resources)

הפרויקט מוגדר עם מגבלות משאבים:
- **Memory**: 256Mi (request) / 512Mi (limit)
- **CPU**: 100m (request) / 500m (limit)

ניתן לעדכן את הערכים בקבצי ה-Deployment לפי הצורך.

### Health Checks

הפרויקט כולל הגדרות Health Checks:
- **Liveness Probe**: בודק שהאפליקציה עדיין רצה
- **Readiness Probe**: בודק שהאפליקציה מוכנה לקבל טראפיק

### TLS/SSL

ה-Routes מוגדרים עם TLS termination מסוג `edge`, מה שמאפשר תקשורת מאובטחת (HTTPS/WSS).

## פתרון בעיות

### Pods לא עולים

```bash
# בדוק את הלוגים
oc logs <pod-name>

# בדוק את תיאור ה-Pod
oc describe pod <pod-name>
```

### בעיות חיבור WebSocket

- ודא שה-Route של השרת נגיש
- ודא שמשתנה הסביבה `NEXT_PUBLIC_WS_URL` מוגדר נכון עם `wss://` (לא `ws://`)
- בדוק שהשרת רץ וזמין

### בעיות עם משתנה הסביבה NEXT_PUBLIC_WS_URL בפריסה

**הבעיה**: לאחר פריסה, האפליקציה עדיין משתמשת ב-URL הברירת מחדל (`ws://localhost:8000/ws`) במקום במשתנה הסביבה.

**הסבר הבעיה**:
ב-Next.js, משתנים עם `NEXT_PUBLIC_` נדרשים בזמן הבנייה (`npm run build`), לא רק בזמן הריצה. אם המשתנה לא קיים בזמן הבנייה, Next.js משתמש ב-`undefined`, ואז הקוד נופל ל-fallback `"ws://localhost:8000/ws"`.

**הפתרון**:
1. ה-Dockerfile מוגדר לקבל את `NEXT_PUBLIC_WS_URL` כ-build argument בזמן הבנייה
2. יש להעביר את הערך כ-`--build-arg` בעת בניית התמונה:
   ```bash
   docker build --build-arg NEXT_PUBLIC_WS_URL=wss://<server-route-url>/ws -t <registry-url>/audio-video-client:v1 .
   ```
3. לאחר עדכון ה-Dockerfile, יש לבנות מחדש את התמונה עם ה-build argument, והמשתנה ייכלל בבילד

**הערה**: הגדרת המשתנה רק ב-`k8s/client/deployment.yaml` (runtime) לא מספיקה - הוא חייב להיות זמין בזמן הבנייה!

### בעיות CORS

השרת מוגדר עם CORS פתוח (`allow_origins=["*"]`). לפרודקשן, מומלץ להגביל את המקורות המותרים.

## פיתוח עתידי

- [ ] הוספת אימות משתמשים
- [ ] תמיכה במספר חדרים דינמיים
- [ ] שיפור ניהול החדרים (מחיקה אוטומטית, הגבלת משתמשים)
- [ ] הוספת לוגים וניטור
- [ ] שיפור אבטחה (CORS, rate limiting)

## רישיון

[ציין את הרישיון שלך כאן]

## קשר

לשאלות ותמיכה, צור issue או פנה למפתח.
