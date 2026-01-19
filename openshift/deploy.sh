#!/bin/bash

# Script לפריסה ב-OpenShift
# שימוש: ./deploy.sh <PROJECT_NAME> <CLUSTER_DOMAIN>

set -e

PROJECT_NAME=${1:-"my-project"}
CLUSTER_DOMAIN=${2:-"apps.example.com"}

echo "🚀 מתחיל פריסה ל-OpenShift..."
echo "Project: $PROJECT_NAME"
echo "Cluster Domain: $CLUSTER_DOMAIN"

# יצירת/החלפה לפרויקט
oc project $PROJECT_NAME || oc new-project $PROJECT_NAME

# בניית ImageStreams
echo "📦 יוצר ImageStreams..."
oc apply -f openshift/build-config.yaml

# בניית השרת
echo "🔨 בונה את השרת..."
oc start-build audio-video-server --from-dir=. --follow

# בניית הלקוח
echo "🔨 בונה את הלקוח..."
oc start-build audio-video-client --from-dir=. --follow

# יצירת ConfigMap
echo "⚙️ יוצר ConfigMap..."
oc apply -f openshift/configmap.yaml

# פריסת השרת
echo "📤 מפריס את השרת..."
oc apply -f openshift/server-deployment.yaml

# המתן שהשרת יהיה מוכן
echo "⏳ ממתין שהשרת יהיה מוכן..."
oc wait --for=condition=available --timeout=300s deployment/audio-video-server

# קבלת ה-route של השרת
SERVER_ROUTE=$(oc get route audio-video-server -o jsonpath='{.spec.host}')
echo "✅ Route של השרת: https://${SERVER_ROUTE}"

# עדכון ConfigMap עם ה-route האמיתי
WS_URL="wss://${SERVER_ROUTE}/ws"
oc patch configmap client-config -p "{\"data\":{\"ws-url\":\"${WS_URL}\"}}"

# עדכון ConfigMap לפני פריסת הלקוח
WS_URL="wss://${SERVER_ROUTE}/ws"
oc patch configmap client-config -p "{\"data\":{\"ws-url\":\"${WS_URL}\"}}"

# פריסת הלקוח
echo "📤 מפריס את הלקוח..."
oc apply -f openshift/client-deployment.yaml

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
