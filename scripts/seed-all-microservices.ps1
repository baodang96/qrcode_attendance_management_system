<#
.SYNOPSIS
    One-click script đổ dữ liệu mẫu vào toàn bộ 4 database của kiến trúc Microservices
    (attendancedb, ai_db, notification_db, messaging_db) đang chạy trong Docker container attendance-db.
.EXAMPLE
    .\scripts\seed-all-microservices.ps1
#>
param(
    [string]$ContainerName = "attendance-db",
    [string]$DbUser = "postgres"
)

$ErrorActionPreference = "Stop"

Write-Host "=== 1. Kiểm tra container PostgreSQL '$ContainerName' ===" -ForegroundColor Cyan
$running = docker inspect -f '{{.State.Running}}' $ContainerName 2>$null
if ($running -ne "true") {
    Write-Error "Container '$ContainerName' chưa chạy. Hãy chạy 'docker compose up -d' trước!"
    exit 1
}

function Ensure-Database([string]$dbName) {
    $exists = docker exec $ContainerName psql -U $DbUser -tAc "SELECT 1 FROM pg_database WHERE datname='$dbName'"
    if ($exists.Trim() -ne "1") {
        Write-Host "  + Tạo database '$dbName'..." -ForegroundColor Yellow
        docker exec $ContainerName psql -U $DbUser -c "CREATE DATABASE $dbName;" | Out-Null
    } else {
        Write-Host "  = Database '$dbName' đã tồn tại." -ForegroundColor Green
    }
}

function Run-SqlFile([string]$dbName, [string]$filePath) {
    Write-Host "  -> Chạy $filePath trên database '$dbName'..." -ForegroundColor Gray
    Get-Content -Path $filePath -Raw -Encoding UTF8 | docker exec -i $ContainerName psql -U $DbUser -d $dbName -v ON_ERROR_STOP=1 | Out-Null
}

Write-Host "`n=== 2. Đảm bảo đủ 4 Microservice Databases ===" -ForegroundColor Cyan
Ensure-Database "attendancedb"
Ensure-Database "ai_db"
Ensure-Database "notification_db"
Ensure-Database "messaging_db"

Write-Host "`n=== 3. Đổ dữ liệu Core Backend (attendancedb) ===" -ForegroundColor Cyan
Run-SqlFile "attendancedb" "scripts\script.sql"
Run-SqlFile "attendancedb" "scripts\seed_departments_subjects.sql"
Run-SqlFile "attendancedb" "scripts\announcement_tables.sql"

Write-Host "`n=== 4. Đổ dữ liệu AI Assistant Service (ai_db) ===" -ForegroundColor Cyan
Run-SqlFile "ai_db" "scripts\ai_chatbot_tables.sql"

Write-Host "`n=== 5. Đổ dữ liệu Notification Service (notification_db) ===" -ForegroundColor Cyan
Run-SqlFile "notification_db" "scripts\notification_tables.sql"

Write-Host "`n=== 6. Đổ dữ liệu Messaging Service (messaging_db) ===" -ForegroundColor Cyan
Run-SqlFile "messaging_db" "scripts\messaging_tables.sql"

Write-Host "`n=== 7. Kiểm tra tổng số bản ghi trên 4 Database ===" -ForegroundColor Cyan
docker exec $ContainerName psql -U $DbUser -d attendancedb -c "SELECT 'attendancedb.users' AS table_name, COUNT(*) FROM users UNION ALL SELECT 'attendancedb.courses', COUNT(*) FROM courses UNION ALL SELECT 'attendancedb.class_sessions', COUNT(*) FROM class_sessions UNION ALL SELECT 'attendancedb.attendance_records', COUNT(*) FROM attendance_records;"
docker exec $ContainerName psql -U $DbUser -d ai_db -c "SELECT 'ai_db.ai_conversations' AS table_name, COUNT(*) FROM ai_conversations UNION ALL SELECT 'ai_db.ai_messages', COUNT(*) FROM ai_messages;"
docker exec $ContainerName psql -U $DbUser -d notification_db -c "SELECT 'notification_db.notification_logs' AS table_name, COUNT(*) FROM notification_logs UNION ALL SELECT 'notification_db.device_tokens', COUNT(*) FROM device_tokens;"
docker exec $ContainerName psql -U $DbUser -d messaging_db -c "SELECT 'messaging_db.conversations' AS table_name, COUNT(*) FROM conversations UNION ALL SELECT 'messaging_db.messages', COUNT(*) FROM messages;"

Write-Host "`n✅ Hoàn tất đổ dữ liệu cho toàn bộ hệ thống Microservices! Bạn có thể mở http://localhost để demo." -ForegroundColor Green
