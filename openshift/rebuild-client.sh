#!/bin/bash

# Script לבניית image חדש של הלקוח
# שימוש: ./rebuild-client.sh [VERSION]

set -e

VERSION=${1:-"v1"}
IMAGE_NAME="danielshemesh21/audio-video-client:${VERSION}"

echo "🔨 בונה image חדש של הלקוח..."
echo "Image: docker.io/${IMAGE_NAME}"

# בניית ה-image
cd client
docker build -t ${IMAGE_NAME} .

echo "📤 דוחף את ה-image ל-Docker Hub..."
docker push ${IMAGE_NAME}

echo "✅ ה-image נבנה ונדחף בהצלחה!"
echo "עכשיו תוכל לעדכן את ה-deployment:"
echo "  oc set image deployment/audio-video-client client=docker.io/${IMAGE_NAME}"
echo "  oc rollout restart deployment/audio-video-client"
