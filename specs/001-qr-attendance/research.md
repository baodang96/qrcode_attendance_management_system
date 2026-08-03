# Research Notes

## Authentication and authorization

- Decision: Use JWT-based authentication with role-based access control for administrators, lecturers, and students.
- Rationale: This aligns with the stated security and maintainability principles and supports a stateless API architecture.
- Alternatives considered: Session-based authentication and custom token schemes; JWT was preferred for better API scalability and simpler multi-client support.

## QR code handling

- Decision: Generate one-time or short-lived QR payloads per session, tied to session identifiers and expiration timestamps.
- Rationale: This supports dynamic QR generation and reduces the risk of proxy attendance or reuse after a session ends.
- Alternatives considered: Static QR codes and long-lived codes; short-lived dynamic codes were preferred because they better match the accuracy and security requirements.

## Data persistence

- Decision: Persist users, sessions, attendance records, courses, and classes in PostgreSQL using Spring Data JPA entities.
- Rationale: A relational model is suitable for enforcing one-student-one-session attendance constraints and supporting reporting.
- Alternatives considered: NoSQL storage; relational persistence is preferred for consistency and reporting complexity.

## File import

- Decision: Support Excel-based student import through Apache POI for initial bulk enrollment.
- Rationale: This matches the administrator workflow described in the feature spec and avoids custom import formats.
- Alternatives considered: Manual user creation only; Excel import provides a more practical administrative workflow.
