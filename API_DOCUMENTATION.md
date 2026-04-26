# ChemManager API Documentation

Base URL: `http://127.0.0.1:5000/api`
Interactive Swagger UI: [`/api/docs`](http://127.0.0.1:5000/api/docs) (available when the backend is running)

---

## Authentication

The API uses **JWT (JSON Web Token)** authentication via `Flask-JWT-Extended`. Obtain a token from the login endpoint and include it in the `Authorization` header:

```
Authorization: Bearer <your_jwt_token>
```

Tokens expire after **24 hours**.

**Roles:** `teacher`, `student`, `parent`

> The frontend maps `teacher` → `ADMIN` for display purposes.

---

## Quick Reference

| Namespace     | Prefix               | Description                   |
| ------------- | -------------------- | ----------------------------- |
| Auth          | `/api/auth`          | Login & registration          |
| Tasks         | `/api/tasks`         | AI-powered study planner      |
| Assignments   | `/api/assignments`   | Quiz assignments & grading    |
| Attendance    | `/api/attendance`    | OTP-based attendance tracking |
| Coaching      | `/api/coaching`      | Student batch management      |
| Doubts        | `/api/doubts`        | Q&A forum                     |
| Simulation    | `/api/simulation`    | Virtual chemistry lab         |
| Fees          | `/api/fees`          | Fee & payment tracking        |
| Meetings      | `/api/meetings`      | Scheduling & availability     |
| Models        | `/api/models`        | 3D molecular visualization    |
| Performance   | `/api/performance`   | Student analytics             |
| Profile       | `/api/profile`       | User account settings         |
| Schedule      | `/api/schedule`      | Weekly timetables             |
| Students      | `/api/students`      | Admin student management      |
| Announcements | `/api/announcements` | Broadcast messages            |

---

## Endpoints

### Auth (`/api/auth`)

| Method | Route                | Auth | Role | Description                                                                     |
| ------ | -------------------- | ---- | ---- | ------------------------------------------------------------------------------- |
| POST   | `/api/auth/login`    | No   | —    | Authenticate with email & password. Returns JWT token, user ID, role, and name. |
| POST   | `/api/auth/register` | No   | —    | Register a new student or parent account. Teachers cannot self-register.        |

**Login request body:**

```json
{ "email": "niloymandal0@gmail.com", "password": "11032003" }
```

**Login response:**

```json
{ "token": "eyJ...", "user_id": 2, "role": "student", "name": "Sonu" }
```

**Register request body:**

```json
{
  "name": "New User",
  "email": "user@example.com",
  "password": "securepassword",
  "role": "student",
  "phone": "9876543210"
}
```

---

### Tasks (`/api/tasks`)

| Method | Route                    | Auth | Role    | Description                                                  |
| ------ | ------------------------ | ---- | ------- | ------------------------------------------------------------ |
| POST   | `/api/tasks/weekly-plan` | Yes  | student | Generate an AI-powered weekly study plan using Google Gemini |

**Request body:**

```json
{
  "week_start": "2026-04-13",
  "preferences": "Focus on organic chemistry",
  "performance_summary": "Weak in stereochemistry",
  "issues": "Upcoming exam on April 20",
  "subject_priorities": ["Organic Chemistry", "Physical Chemistry"],
  "daily_available_hours": 4,
  "assignments": [{ "title": "Chapter 5 Review", "deadline": "2026-04-18" }]
}
```

---

### Assignments (`/api/assignments`)

| Method | Route                                    | Auth | Role    | Description                                |
| ------ | ---------------------------------------- | ---- | ------- | ------------------------------------------ |
| POST   | `/api/assignments`                       | Yes  | teacher | Create a new assignment                    |
| GET    | `/api/assignments/level/<level>`         | Yes  | any     | List assignments by difficulty level (1–5) |
| GET    | `/api/assignments/<id>`                  | Yes  | any     | Get assignment details with questions      |
| PUT    | `/api/assignments/<id>`                  | Yes  | teacher | Update an assignment                       |
| DELETE | `/api/assignments/<id>`                  | Yes  | teacher | Delete an assignment                       |
| POST   | `/api/assignments/<id>/question`         | Yes  | teacher | Add a question to an assignment            |
| POST   | `/api/assignments/question/<qid>/option` | Yes  | teacher | Add an MCQ answer option                   |
| GET    | `/api/assignments/<id>/attempts`         | Yes  | teacher | View student attempts on an assignment     |
| GET    | `/api/assignments/performance`           | Yes  | student | Get the student's performance summary      |
| POST   | `/api/assignments/attempt`               | Yes  | student | Check a single answer                      |
| POST   | `/api/assignments/submit`                | Yes  | student | Submit a complete assignment attempt       |

---

### Attendance (`/api/attendance`)

Uses an **OTP-based** system: teachers start a session (generating a one-time code), students mark attendance by entering the code. Rate-limited to **5 failed attempts per 10 minutes** per student.

| Method | Route                                | Auth | Role    | Description                                    |
| ------ | ------------------------------------ | ---- | ------- | ---------------------------------------------- |
| GET    | `/api/attendance/today-schedule`     | Yes  | teacher | Get today's scheduled classes                  |
| GET    | `/api/attendance/active-session`     | Yes  | teacher | Get the currently active OTP session           |
| POST   | `/api/attendance/session`            | Yes  | teacher | Start a new attendance session (generates OTP) |
| POST   | `/api/attendance/mark`               | Yes  | student | Mark attendance using the OTP code             |
| PUT    | `/api/attendance/session/<id>/close` | Yes  | teacher | Close session and auto-mark absent students    |
| GET    | `/api/attendance/session/<id>`       | Yes  | teacher | View attendance records for a session          |
| GET    | `/api/attendance/stats`              | Yes  | teacher | Get class attendance statistics                |

---

### Coaching Classes (`/api/coaching`)

| Method | Route                 | Auth | Role    | Description                           |
| ------ | --------------------- | ---- | ------- | ------------------------------------- |
| POST   | `/api/coaching`       | Yes  | teacher | Create a new coaching batch/class     |
| GET    | `/api/coaching/all`   | Yes  | any     | List all classes (filtered by role)   |
| GET    | `/api/coaching/<id>`  | Yes  | any     | Get a single class with details       |
| DELETE | `/api/coaching/<id>`  | Yes  | teacher | Delete a coaching class               |
| GET    | `/api/coaching/stats` | Yes  | teacher | Get batch statistics (student counts) |

---

### Doubts (`/api/doubts`)

| Method | Route                    | Auth | Role    | Description                             |
| ------ | ------------------------ | ---- | ------- | --------------------------------------- |
| POST   | `/api/doubts`            | Yes  | student | Post a new doubt/question               |
| GET    | `/api/doubts/pending`    | Yes  | teacher | View all pending (unresolved) doubts    |
| PUT    | `/api/doubts/<id>/reply` | Yes  | teacher | Reply to a doubt (marks it as resolved) |
| GET    | `/api/doubts/my`         | Yes  | student | View the student's own doubts           |

---

### Simulation — Virtual Lab (`/api/simulation`)

Provides a virtual chemistry lab where students can mix chemicals and observe reactions. Includes 24 pre-seeded chemicals and 30 reaction definitions.

| Method | Route                                    | Auth | Role    | Description                                        |
| ------ | ---------------------------------------- | ---- | ------- | -------------------------------------------------- |
| POST   | `/api/simulation/experiments`            | Yes  | teacher | Create a virtual experiment                        |
| GET    | `/api/simulation/experiments/all`        | Yes  | any     | List all experiments                               |
| POST   | `/api/simulation/experiments/<id>/start` | Yes  | any     | Start an experiment (demo, practice, or exam mode) |
| POST   | `/api/simulation/attempts/<id>/mix`      | Yes  | student | Mix chemicals and get the reaction result          |
| POST   | `/api/simulation/attempts/<id>/submit`   | Yes  | student | Submit an experiment attempt for scoring           |
| GET    | `/api/simulation/chemicals/all`          | Yes  | any     | List all available chemicals                       |
| POST   | `/api/simulation/chemicals`              | Yes  | teacher | Create a new chemical definition                   |
| DELETE | `/api/simulation/chemicals/<id>`         | Yes  | teacher | Delete a chemical                                  |

---

### Fees (`/api/fees`)

Supports full payment lifecycle: `unpaid` → `partial` → `paid`.

| Method | Route                | Auth | Role              | Description                                                |
| ------ | -------------------- | ---- | ----------------- | ---------------------------------------------------------- |
| GET    | `/api/fees/students` | Yes  | teacher           | List students for fee assignment                           |
| POST   | `/api/fees`          | Yes  | teacher           | Create a fee record for a student                          |
| POST   | `/api/fees/<id>/pay` | Yes  | student / teacher | Record a payment against a fee                             |
| GET    | `/api/fees/all`      | Yes  | teacher           | List all fees (with optional status filter)                |
| GET    | `/api/fees/<id>`     | Yes  | any               | Get fee details with payment history                       |
| GET    | `/api/fees/my`       | Yes  | student / parent  | Get own or children's fee records                          |
| GET    | `/api/fees/summary`  | Yes  | teacher           | Financial summary (total assigned, collected, outstanding) |

---

### Meetings (`/api/meetings`)

Teachers publish availability slots; students/parents book from available slots. Double-booking is prevented.

| Method | Route                             | Auth | Role    | Description                                |
| ------ | --------------------------------- | ---- | ------- | ------------------------------------------ |
| POST   | `/api/meetings/availability`      | Yes  | teacher | Create a tutor availability slot           |
| GET    | `/api/meetings/availability/list` | Yes  | any     | List unbooked availability slots           |
| POST   | `/api/meetings/book`              | Yes  | any     | Book a meeting from an availability slot   |
| POST   | `/api/meetings`                   | Yes  | teacher | Directly schedule a meeting                |
| GET    | `/api/meetings/my`                | Yes  | any     | Get meetings (as organizer or participant) |
| PUT    | `/api/meetings/<id>/cancel`       | Yes  | any     | Cancel a meeting                           |
| PUT    | `/api/meetings/<id>/complete`     | Yes  | teacher | Mark a meeting as completed                |
| PUT    | `/api/meetings/<id>/reschedule`   | Yes  | teacher | Reschedule a meeting to a new time         |

---

### 3D Models (`/api/models`)

Stores molecular geometry data (atom positions and bond definitions) for 3D visualization with Three.js.

| Method | Route              | Auth | Role    | Description                                                |
| ------ | ------------------ | ---- | ------- | ---------------------------------------------------------- |
| POST   | `/api/models`      | Yes  | teacher | Upload a 3D molecular model (atoms_data + bonds_data JSON) |
| GET    | `/api/models/all`  | Yes  | any     | List all 3D models                                         |
| GET    | `/api/models/<id>` | Yes  | any     | Get model with full geometry data                          |
| DELETE | `/api/models/<id>` | Yes  | teacher | Delete a 3D model                                          |

---

### Performance (`/api/performance`)

| Method | Route              | Auth | Role             | Description                                                                     |
| ------ | ------------------ | ---- | ---------------- | ------------------------------------------------------------------------------- |
| GET    | `/api/performance` | Yes  | student / parent | Student sees own performance; parent sees all children's performance and scores |

---

### Profile (`/api/profile`)

| Method | Route                   | Auth | Role   | Description                              |
| ------ | ----------------------- | ---- | ------ | ---------------------------------------- |
| GET    | `/api/profile/`         | Yes  | any    | Get authenticated user's profile         |
| PUT    | `/api/profile/`         | Yes  | any    | Update name, bio, and phone              |
| POST   | `/api/profile/password` | Yes  | any    | Change password                          |
| POST   | `/api/profile/picture`  | Yes  | any    | Upload profile picture (base64 data URL) |
| DELETE | `/api/profile/picture`  | Yes  | any    | Remove profile picture                   |
| GET    | `/api/profile/children` | Yes  | parent | Get linked child accounts                |

---

### Schedule (`/api/schedule`)

| Method | Route                | Auth | Role    | Description                                                                       |
| ------ | -------------------- | ---- | ------- | --------------------------------------------------------------------------------- |
| GET    | `/api/schedule`      | Yes  | any     | List weekly schedule entries (students see own batch + general; teachers see all) |
| POST   | `/api/schedule`      | Yes  | teacher | Create a schedule entry                                                           |
| PUT    | `/api/schedule/<id>` | Yes  | teacher | Update a schedule entry                                                           |
| DELETE | `/api/schedule/<id>` | Yes  | teacher | Delete a schedule entry                                                           |

---

### Student Management (`/api/students`)

Admin-only endpoints for managing student records.

| Method | Route                   | Auth | Role    | Description                                                 |
| ------ | ----------------------- | ---- | ------- | ----------------------------------------------------------- |
| GET    | `/api/students/all`     | Yes  | teacher | List all students with class and parent info                |
| GET    | `/api/students/<id>`    | Yes  | teacher | Get a student's details                                     |
| PUT    | `/api/students/<id>`    | Yes  | teacher | Update student's class, roll number, phone, name, or parent |
| GET    | `/api/students/parents` | Yes  | teacher | List all parent users                                       |

---

### Announcements (`/api/announcements`)

| Method | Route                     | Auth | Role    | Description                                                                              |
| ------ | ------------------------- | ---- | ------- | ---------------------------------------------------------------------------------------- |
| GET    | `/api/announcements`      | Yes  | any     | List visible announcements (teachers see all; students/parents see global + their batch) |
| POST   | `/api/announcements`      | Yes  | teacher | Create an announcement (global or batch-specific)                                        |
| DELETE | `/api/announcements/<id>` | Yes  | teacher | Delete an announcement (creator only)                                                    |

---

## Error Responses

All error responses follow this format:

```json
{ "message": "Error description" }
```

| Status Code | Meaning                              |
| ----------- | ------------------------------------ |
| 400         | Bad request / validation error       |
| 401         | Missing or invalid JWT token         |
| 403         | Insufficient role permissions        |
| 404         | Resource not found                   |
| 422         | Invalid authorization header format  |
| 429         | Rate limit exceeded (attendance OTP) |
| 500         | Internal server error                |
