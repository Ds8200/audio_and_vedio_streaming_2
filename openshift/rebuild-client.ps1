# PowerShell script לבניית image חדש של הלקוח
# שימוש: .\rebuild-client.ps1 [VERSION]

param(
    [string]$Version = "v1"
)

$ImageName = "danielshemesh21/audio-video-client:$Version"

Write-Host "🔨 בונה image חדש של הלקוח..." -ForegroundColor Cyan
Write-Host "Image: docker.io/$ImageName" -ForegroundColor Yellow

# בניית ה-image
Set-Location client
docker build -t $ImageName .

Write-Host "📤 דוחף את ה-image ל-Docker Hub..." -ForegroundColor Cyan
docker push $ImageName

Set-Location ..

Write-Host "✅ ה-image נבנה ונדחף בהצלחה!" -ForegroundColor Green
Write-Host "עכשיו תוכל לעדכן את ה-deployment:" -ForegroundColor Yellow
Write-Host "  oc set image deployment/audio-video-client client=docker.io/$ImageName" -ForegroundColor White
Write-Host "  oc rollout restart deployment/audio-video-client" -ForegroundColor White
