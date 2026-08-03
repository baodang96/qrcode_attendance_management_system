# Tasks: QR Code Attendance Management

**Input**: Design documents from `/specs/001-qr-attendance/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the frontend and backend project skeleton and shared tooling.

- [ ] T001 Create backend and frontend project structure under backend/ and frontend/
- [ ] T002 Initialize Spring Boot project with Maven dependencies for security, JPA, validation, and testing
- [ ] T003 Initialize React/Vite frontend with TypeScript, Tailwind CSS, Axios, and routing support
- [ ] T004 [P] Configure linting, formatting, and basic environment configuration for backend and frontend

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Establish the shared infrastructure required before any story can be built.

- [ ] T005 Create database configuration and application properties for PostgreSQL
- [ ] T006 Implement JWT authentication and role-based security filters in backend/src/main/java/security/
- [ ] T007 Create core entities and repositories for User, Course, ClassGroup, StudentEnrollment, ClassSession, and AttendanceRecord in backend/src/main/java/entity/ and repository/
- [ ] T008 Implement global exception handling and validation utilities in backend/src/main/java/exception/ and config/
- [ ] T009 Create base REST API structure and DTOs for authentication and session management in backend/src/main/java/controller/ and dto/

---

## Phase 3: User Story 1 - Manage attendance sessions and QR access (Priority: P1) 🎯 MVP

**Goal**: Allow lecturers to create sessions and generate QR codes for student attendance.

**Independent Test**: A lecturer can create a session and generate a QR code that students can use to begin attendance.

### Implementation for User Story 1

- [ ] T010 [P] [US1] Add session creation and QR generation service logic in backend/src/main/java/service/
- [ ] T011 [P] [US1] Add session creation controller endpoints in backend/src/main/java/controller/
- [ ] T012 [US1] Implement QR payload generation and expiration handling for ClassSession in backend/src/main/java/service/
- [ ] T013 [US1] Add session-related DTOs and request/response models in backend/src/main/java/dto/
- [ ] T014 [US1] Create lecturer-facing session UI in frontend/src/pages/ and frontend/src/components/
- [ ] T015 [US1] Connect the frontend session form to the backend API via frontend/src/services/

---

## Phase 4: User Story 2 - Prevent duplicate or fraudulent attendance (Priority: P1)

**Goal**: Ensure attendance is recorded once per student per session and invalid requests are rejected.

**Independent Test**: A student can submit attendance once and repeat attempts are rejected.

### Implementation for User Story 2

- [ ] T016 [P] [US2] Implement attendance verification and duplicate prevention logic in backend/src/main/java/service/
- [ ] T017 [P] [US2] Add attendance submission controller endpoint in backend/src/main/java/controller/
- [ ] T018 [US2] Enforce session status, expiration, and validation rules in backend/src/main/java/service/
- [ ] T019 [US2] Create student attendance submission UI in frontend/src/pages/ and frontend/src/components/
- [ ] T020 [US2] Connect QR scan submission flow to the attendance API in frontend/src/services/

---

## Phase 5: User Story 3 - Review attendance data and reports (Priority: P2)

**Goal**: Provide lecturers and administrators with attendance history and reporting views.

**Independent Test**: Authorized users can view attendance records and summary statistics for a class session.

### Implementation for User Story 3

- [ ] T021 [P] [US3] Implement reporting and summary aggregation logic in backend/src/main/java/service/
- [ ] T022 [P] [US3] Add reporting endpoints for session and course attendance in backend/src/main/java/controller/
- [ ] T023 [US3] Create report and attendance history UI in frontend/src/pages/ and frontend/src/components/
- [ ] T024 [US3] Connect reporting UI to backend summary APIs in frontend/src/services/

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improve quality, consistency, and readiness for demonstration.

- [ ] T025 [P] Add backend and frontend tests for authentication, session creation, and attendance submission
- [ ] T026 Improve validation messages, error handling, and user feedback across the application
- [ ] T027 [P] Document setup and usage steps using the quickstart guidance in specs/001-qr-attendance/quickstart.md
- [ ] T028 Review security, performance, and data integrity behaviors before demo
