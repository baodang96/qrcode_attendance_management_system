-- Initialize isolated databases for microservices.
-- Note: attendancedb (Core service) is created automatically by POSTGRES_DB.
CREATE DATABASE ai_db;
CREATE DATABASE notification_db;
CREATE DATABASE messaging_db;
