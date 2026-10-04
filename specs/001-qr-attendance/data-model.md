# Data Model

## Core Entities

### User
- id: string
- name: string
- email: string
- passwordHash: string
- gender: string
- role: enum (ADMIN, LECTURER, STUDENT)
- createdAt: datetime

### Course
- id: string
- name: string
- code: string
- semester: string
- createdAt: datetime

### ClassGroup
- id: string
- courseId: string
- name: string
- lecturerId: string
- createdAt: datetime

### StudentEnrollment
- id: string
- classGroupId: string
- studentId: string
- enrolledAt: datetime

### ClassSession
- id: string
- classGroupId: string
- lecturerId: string
- startedAt: datetime
- endedAt: datetime
- qrToken: string
- qrExpiresAt: datetime
- status: enum (ACTIVE, EXPIRED, CLOSED)

### AttendanceRecord
- id: string
- sessionId: string
- studentId: string
- scannedAt: datetime
- verificationStatus: enum (VERIFIED, DUPLICATE, REJECTED)

## Relationships
- One User can have one role and can be associated with many enrollments or sessions.
- One Course can contain many ClassGroups.
- One ClassGroup can have many ClassSessions and many StudentEnrollments.
- One ClassSession can have many AttendanceRecords.
- One Student can have one attendance record per session at most.

## Validation Rules
- AttendanceRecord must be unique per student and session.
- QR-based attendance is accepted only while the session is active and the expiry time has not passed.
- Only authorized roles may create sessions, manage users, or view reports.
