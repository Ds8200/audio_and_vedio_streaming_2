#!/bin/bash

# Script פשוט יותר לפריסה - משתמש ב-oc new-app
# שימוש: ./deploy-simple.sh <PROJECT_NAME>

set -e

PROJECT_NAME=${1:-"my-project"}

echo "🚀 מתחיל פריסה פשוטה ל-OpenShift..."
echo "Project: $PROJECT_NAME"

# יצירת/החלפה לפרויקט
oc project $PROJECT_NAME || oc new-project $PROJECT_NAME

# בניית השרת
echo "🔨 בונה את השרת..."
oc new-build --name=audio-video-server --dockerfile=server/Dockerfile --binary

# בניית הלקוח
echo "🔨 בונה את הלקוח..."
oc new-build --name=audio-video-client --dockerfile=client/Dockerfile --binary

# התחלת builds
echo "📦 מתחיל builds..."
oc start-build audio-video-server --from-dir=. --follow &
SERVER_BUILD_PID=$!

oc start-build audio-video-client --from-dir=. --follow &
CLIENT_BUILD_PID=$!

# המתן לסיום ה-builds
wait $SERVER_BUILD_PID
wait $CLIENT_BUILD_PID

# פריסת השרת
echo "📤 מפריס את השרת..."
oc new-app audio-video-server:latest --name=audio-video-server
oc expose svc/audio-video-server

# המתן שהשרת יהיה מוכן
echo "⏳ ממתין שהשרת יהיה מוכן..."
oc wait --for=condition=available --timeout=300s deployment/audio-video-server

# קבלת ה-route של השרת
SERVER_ROUTE=$(oc get route audio-video-server -o jsonpath='{.spec.host}')
echo "✅ Route של השרת: https://${SERVER_ROUTE}"

# יצירת ConfigMap עם כתובת השרת
WS_URL="wss://${SERVER_ROUTE}/ws"
oc create configmap client-config --from-literal=ws-url="${WS_URL}" --dry-run=client -o yaml | oc apply -f -

# פריסת הלקוח
echo "📤 מפריס את הלקוח..."
oc new-app audio-video-client:latest --name=audio-video-client -e NEXT_PUBLIC_WS_URL="${WS_URL}"
oc expose svc/audio-video-client

# המתן שהלקוח יהיה מוכן
echo "⏳ ממתין שהלקוח יהיה מוכן..."
oc wait --for=condition=available --timeout=300s deployment/audio-video-client

# קבלת ה-route של הלקוח
CLIENT_ROUTE=$(oc get route audio-video-client -o jsonpath='{.spec.host}')
echo "✅ Route של הלקוח: https://${CLIENT_ROUTE}"

echo ""
echo "🎉 הפריסה הושלמה בהצלחה!"
echo "📍 הלקוח זמין ב: https://${CLIENT_ROUTE}"
echo "📍 השרת זמין ב: https://${SERVER_ROUTE}"
