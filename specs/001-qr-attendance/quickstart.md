# Quickstart

## Prerequisites
- Java 17+
- Node.js 20+
- Maven
- (Optional) PostgreSQL 15+ for production

## Backend Setup
1. Navigate to the `backend/` directory.
2. Run the Spring Boot application:
   ```bash
   cd backend
   mvn spring-boot:run
   ```
3. The API starts on `http://localhost:8080` with an H2 in-memory database.
4. Demo data is seeded automatically on first run.

### Demo Accounts
| Role     | Email                    | Password     |
|----------|--------------------------|--------------|
| Admin    | admin@attendance.com     | admin123     |
| Lecturer | lecturer@attendance.com  | lecturer123  |
| Student  | student1@attendance.com  | student123   |
| Student  | student2@attendance.com  | student123   |
| Student  | student3@attendance.com  | student123   |

### H2 Console (Development)
Access at `http://localhost:8080/h2-console` with:
- JDBC URL: `jdbc:h2:mem:attendancedb`
- Username: `sa`
- Password: *(empty)*

## Frontend Setup
1. Navigate to the `frontend/` directory.
2. Install dependencies and start the dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.
4. Use the quick-login buttons or enter credentials manually.

## Validation Scenarios
- **Login** as lecturer → see the Dashboard with stats.
- **Create a session** from the Sessions page → QR code is generated.
- **Copy the QR token** and login as a student in another browser tab.
- **Scan/submit** the QR token on the Scan QR page → attendance is recorded.
- **Attempt a second scan** with the same student → duplicate is rejected.
- **View reports** as the lecturer → attendance statistics are displayed.

## API Endpoints
| Method | Path                              | Auth       | Description              |
|--------|-----------------------------------|------------|--------------------------|
| POST   | /api/auth/login                   | Public     | JWT login                |
| GET    | /api/users/me                     | Any        | Current user info        |
| POST   | /api/sessions                     | Lecturer   | Create session + QR      |
| GET    | /api/sessions                     | Lecturer/Admin | List sessions        |
| GET    | /api/sessions/{id}                | Any        | Session details          |
| GET    | /api/sessions/{id}/qrcode         | Any        | QR code PNG image        |
| PUT    | /api/sessions/{id}/close          | Lecturer   | Close session            |
| POST   | /api/attendance                   | Student    | Submit attendance (QR)   |
| GET    | /api/sessions/{id}/attendance     | Lecturer/Admin | Session attendance    |
| GET    | /api/attendance/my                | Student    | My attendance history    |
| GET    | /api/reports/attendance           | Lecturer/Admin | Attendance reports    |
| GET    | /api/class-groups                 | Any        | List class groups        |
| GET    | /api/admin/users                  | Admin      | List all users           |
