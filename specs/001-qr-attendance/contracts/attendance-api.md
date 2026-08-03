# Attendance API Contract

## Endpoints

### POST /api/auth/login
- Authenticates a user and returns a JWT token.
- Request body: email, password.
- Response: accessToken, role, userId.

### POST /api/sessions
- Creates a new class session.
- Requires lecturer role.
- Request body: classGroupId, startedAt, durationMinutes.
- Response: sessionId, qrToken, qrExpiresAt.

### POST /api/sessions/{id}/attendance
- Records attendance for a student using a validated QR token.
- Requires student role.
- Request body: qrToken.
- Response: attendanceStatus, message.

### GET /api/sessions/{id}/attendance
- Returns attendance records for a session.
- Requires lecturer or admin role.
- Response: list of attendance records and summary values.

### GET /api/reports/attendance
- Returns attendance summaries for a course or class group.
- Requires lecturer or admin role.
- Response: summary statistics and report data.
