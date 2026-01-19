# פריסה ל-OpenShift

מדריך זה מסביר איך לפרוס את האפליקציה ל-OpenShift.

## דרישות מוקדמות

1. OpenShift CLI (`oc`) מותקן
2. גישה ל-OpenShift cluster
3. הרשאות ליצירת פרויקטים ו-deployments

## שיטות פריסה

### שיטת 1: Script מלא (מומלץ)

Script זה משתמש ב-BuildConfigs ו-Deployments מוגדרים מראש:

```bash
# התחברות ל-OpenShift
oc login <CLUSTER_URL>

# הרצת script הפריסה
chmod +x openshift/deploy.sh
./openshift/deploy.sh <PROJECT_NAME> <CLUSTER_DOMAIN>
```

דוגמה:
```bash
./openshift/deploy.sh my-audio-video-app apps.example.com
```

### שיטת 2: Script פשוט (oc new-app)

Script זה משתמש ב-`oc new-app` לפריסה מהירה:

```bash
chmod +x openshift/deploy-simple.sh
./openshift/deploy-simple.sh <PROJECT_NAME>
```

### שיטת 3: פריסה ידנית

### שלב 1: יצירת פרויקט

```bash
oc new-project my-audio-video-app
```

### שלב 2: יצירת ImageStreams ו-BuildConfigs

```bash
oc apply -f openshift/build-config.yaml
```

### שלב 3: בניית Images

```bash
# בניית השרת
oc start-build audio-video-server --from-dir=. --follow

# בניית הלקוח
oc start-build audio-video-client --from-dir=. --follow
```

### שלב 4: פריסת השרת

```bash
oc apply -f openshift/server-deployment.yaml
```

### שלב 5: קבלת Route של השרת ועדכון הלקוח

```bash
# קבלת ה-route
SERVER_ROUTE=$(oc get route audio-video-server -o jsonpath='{.spec.host}')

# עדכון משתנה הסביבה בלקוח
oc set env deployment/audio-video-client NEXT_PUBLIC_WS_URL="wss://${SERVER_ROUTE}/ws"
```

### שלב 6: פריסת הלקוח

```bash
oc apply -f openshift/client-deployment.yaml
```

### שלב 7: קבלת Routes

```bash
# Route של הלקוח
oc get route audio-video-client

# Route של השרת
oc get route audio-video-server
```

## עדכון משתני סביבה

אם צריך לעדכן את כתובת ה-WebSocket:

```bash
oc set env deployment/audio-video-client NEXT_PUBLIC_WS_URL="wss://<SERVER_ROUTE>/ws"
oc rollout restart deployment/audio-video-client
```

## בדיקת סטטוס

```bash
# בדיקת pods
oc get pods

# בדיקת logs
oc logs -f deployment/audio-video-server
oc logs -f deployment/audio-video-client

# בדיקת routes
oc get routes
```

## פתרון בעיות

### Pods לא עולים

```bash
# בדיקת events
oc get events --sort-by='.lastTimestamp'

# בדיקת describe
oc describe pod <POD_NAME>
```

### בעיות WebSocket

- ודא שה-Route של השרת תומך ב-WebSocket (edge termination)
- ודא שמשתנה הסביבה `NEXT_PUBLIC_WS_URL` מוגדר נכון
- בדוק את ה-logs של השרת והלקוח

### בעיות בנייה

```bash
# בדיקת build logs
oc logs -f build/audio-video-server-<BUILD_NUMBER>
oc logs -f build/audio-video-client-<BUILD_NUMBER>
```

## הערות חשובות

1. **WebSocket ב-OpenShift**: ודא שה-Route מוגדר עם `tls.termination: edge` לתמיכה ב-WebSocket
2. **משתני סביבה**: הלקוח צריך לדעת את כתובת השרת בזמן build או runtime
3. **Ports**: השרת רץ על פורט 8000, הלקוח על פורט 3000
4. **Resources**: ניתן להתאים את ה-resources ב-deployment YAML לפי הצורך
