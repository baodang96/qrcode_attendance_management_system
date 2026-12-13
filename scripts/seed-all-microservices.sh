#!/usr/bin/env bash
set -euo pipefail

CONTAINER_NAME="${1:-attendance-db}"
DB_USER="${2:-postgres}"

ensure_db() {
  local db="$1"
  if [ "$(docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -tAc "SELECT 1 FROM pg_database WHERE datname='$db'")" != "1" ]; then
    echo "  + Creating database $db..."
    docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -c "CREATE DATABASE $db;" >/dev/null
  else
    echo "  = Database $db already exists."
  fi
}

run_sql() {
  local db="$1"
  local file="$2"
  echo "  -> Running $file on $db..."
  docker exec -i "$CONTAINER_NAME" psql -U "$DB_USER" -d "$db" -v ON_ERROR_STOP=1 < "$file" >/dev/null
}

echo "=== 1. Ensuring all 4 Microservice Databases ==="
ensure_db "attendancedb"
ensure_db "ai_db"
ensure_db "notification_db"
ensure_db "messaging_db"

echo "=== 2. Seeding Core Backend (attendancedb) ==="
run_sql "attendancedb" "scripts/script.sql"
run_sql "attendancedb" "scripts/seed_departments_subjects.sql"
run_sql "attendancedb" "scripts/announcement_tables.sql"

echo "=== 3. Seeding AI Assistant Service (ai_db) ==="
run_sql "ai_db" "scripts/ai_chatbot_tables.sql"

echo "=== 4. Seeding Notification Service (notification_db) ==="
run_sql "notification_db" "scripts/notification_tables.sql"

echo "=== 5. Seeding Messaging Service (messaging_db) ==="
run_sql "messaging_db" "scripts/messaging_tables.sql"

echo "✅ Done seeding all 4 microservice databases!"
