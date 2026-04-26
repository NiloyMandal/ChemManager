# ChemManager

A full-stack chemistry learning platform built with **Next.js** (frontend) and **Flask** (backend), featuring an **AI-powered study planner** using Google Gemini via AI Pipe proxy.

---

## Features

- **AI-Powered Weekly Study Planner** — Generates personalized day-wise study plans using Google Gemini, factoring in subject priorities, available hours, weak areas, and upcoming deadlines
- **Interactive 3D Chemistry Lab** — Molecular structure visualization with Three.js and React Three Fiber
- **Periodic Table** — Interactive reference tool
- **Assignment Management** — Track submissions and deadlines
- **Coaching Class Scheduling** — Manage sessions and timetables
- **Doubt Forum** — Q&A knowledge base for chemistry questions
- **Performance Analytics** — Grades, scores, and trend dashboards
- **Attendance Tracking** — Student participation records
- **Fee Management** — Financial tracking for coaching classes
- **Announcement Broadcasting** — Class-wide notifications
- **Meeting Scheduler** — Coordinate teacher-parent-student sessions
- **Role-Based Dashboards** — Separate views for Students, Admins/Teachers, and Parents

---

## Tech Stack

| Layer      | Technology                                     |
| ---------- | ---------------------------------------------- |
| Frontend   | Next.js 14, React 18, TypeScript, Tailwind CSS |
| 3D/Viz     | Three.js, React Three Fiber, Recharts          |
| Auth       | NextAuth.js v5 (beta)                          |
| State      | Zustand, Zod (validation)                      |
| Animation  | Framer Motion                                  |
| Backend    | Flask, Flask-RESTX, Flask-JWT-Extended         |
| Database   | PostgreSQL (prod) / SQLite (local dev)         |
| ORM        | SQLAlchemy + Flask-Migrate                     |
| AI/GenAI   | Google Gemini via AI Pipe proxy (`aipipe.org`) |
| Validation | Marshmallow (backend), Zod (frontend)          |
| Testing    | Pytest (backend), Vitest (frontend)            |
| Cache      | Redis (optional)                               |
| Queue      | Celery + Redis (optional)                      |

---

## Prerequisites

- **Node.js** v18+
- **Python** 3.10+
- **PostgreSQL** (production) or **SQLite** (local dev)
- **AI Pipe token** (for the AI study planner) — get one at [aipipe.org](https://aipipe.org)
- **Redis** (optional, for caching & Celery)

---

## Project Structure

```
SE-Project-Jan-2026/
├── backend/                    # Flask REST API
│   ├── api/                    # Route handlers (15 namespaces)
│   │   ├── auth.py             # Authentication (login, register)
│   │   ├── task.py             # AI study planner endpoints
│   │   ├── assignment.py       # Assignment management
│   │   ├── attendance.py       # OTP-based attendance tracking
│   │   ├── coaching_class.py   # Coaching class management
│   │   ├── doubt.py            # Doubt forum
│   │   ├── experiment.py       # Virtual chemistry lab
│   │   ├── fee.py              # Fee & payment management
│   │   ├── meeting.py          # Meeting scheduler
│   │   ├── model3d.py          # 3D model metadata
│   │   ├── performance.py      # Performance analytics
│   │   ├── profile.py          # User profiles
│   │   ├── schedule.py         # Timetable management
│   │   ├── student_mgmt.py     # Student administration
│   │   └── announcement.py     # Announcements
│   ├── models/                 # SQLAlchemy models
│   ├── schemas/                # Marshmallow validation schemas
│   ├── services/
│   │   └── genai_service.py    # AI Pipe / Gemini integration
│   ├── celery_app/             # Async task queue (optional)
│   │   ├── celery_factory.py   # Celery app factory
│   │   ├── celery_schedule.py  # Periodic task schedule
│   │   └── celery_tasks.py     # Background tasks (fee reminders, reports)
│   ├── migrations/             # Alembic database migrations
│   ├── tests/                  # Pytest test suite
│   ├── app.py                  # App factory + error handlers
│   ├── config.py               # Configuration
│   ├── extensions.py           # Flask extensions (db, jwt)
│   ├── create_initial_data.py  # DB seed script (roles + demo users)
│   ├── seed_sample_data.py     # Extended sample data (optional)
│   ├── req.txt                 # Python dependencies
│   └── requirements-dev.txt    # Dev/test dependencies
├── frontend/                   # Next.js application
│   ├── src/
│   │   ├── app/                # App Router pages
│   │   │   ├── student/        # Student dashboard & study planner
│   │   │   ├── admin/          # Admin/teacher dashboard
│   │   │   └── parent/         # Parent dashboard
│   │   ├── components/         # React components (3D lab, periodic table)
│   │   ├── lib/                # Utilities, validation, API helpers
│   │   └── types/              # TypeScript type definitions
│   ├── package.json
│   └── vitest.config.ts
├── API_DOCUMENTATION.md
├── ENVIRONMENT_SETUP.md
├── FILE_STRUCTURE_GUIDE.md
└── frontend/FRONTEND_DOCUMENTATION.md
```

---

## Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd SE-Project-Jan-2026
```

---

### 2. Backend Setup

```bash
cd backend

# Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate        # Linux / macOS
# venv\Scripts\activate          # Windows

# Install dependencies
pip install -r req.txt

# Create .env file with required environment variables
cat > .env << 'EOF'
SECRET_KEY=dev-secret-key
JWT_SECRET_KEY=jwt-dev-secret
TZ=Asia/Kolkata
TIMEZONE=Asia/Kolkata
AIPIPE_TOKEN=your_aipipe_token_here
GENAI_MODEL=gemini-2.0-flash
EOF

# Seed the database with initial roles & user accounts
python create_initial_data.py

# Optional: load extended sample data (students, attendance, questions, etc.)
# python seed_sample_data.py

# Start the Flask server (runs on http://127.0.0.1:5000)
flask --app app run --debug
# Swagger UI available at http://127.0.0.1:5000/api/docs
```

---

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create environment file
cat > .env.local << 'EOF'
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key-here
BACKEND_URL=http://127.0.0.1:5000
EOF

# Start the dev server (runs on http://localhost:3000)
npm run dev
```

The frontend proxies API requests at `/backend/*` to `http://127.0.0.1:5000` via Next.js rewrites — no CORS configuration needed during development.

---

### 4. Access the Application

Open [http://localhost:3000](http://localhost:3000) in your browser.

#### Demo Login Credentials

| Role    | Email                  | Password        |
| ------- | ---------------------- | --------------- |
| Student | niloymandal0@gmail.com | 11032003        |
| Admin   | syphonop@gmail.com     | TeacherPassword |
| Parent  | parent@study.com       | password        |

Each role redirects to its own dashboard (`/student`, `/admin`, `/parent`).

---

### 5. Optional: Redis + Celery Background Tasks

Redis and Celery are optional for core app usage, but required for background jobs such as reminder emails and periodic reports.

#### Install & Start Redis

```bash
# Ubuntu / Debian
sudo apt-get update
sudo apt-get install -y redis-server
redis-server
```

```bash
# macOS (Homebrew)
brew install redis
redis-server
```

For Windows, use WSL and run the same Ubuntu commands above.

#### Add Celery Configuration (backend/.env)

```bash
CELERY_BROKER_URL=redis://localhost:6379/0
CELERY_RESULT_BACKEND=redis://localhost:6379/0
```

#### Run Worker and Scheduler

Open separate terminals:

```bash
# Terminal 1: Flask API
cd backend
source venv/bin/activate
flask --app app run --debug
```

```bash
# Terminal 2: Celery worker
cd backend
source venv/bin/activate
celery -A celery_app worker --loglevel=info
```

```bash
# Terminal 3: Celery beat scheduler
cd backend
source venv/bin/activate
celery -A celery_app beat --loglevel=info
```

#### Quick Troubleshooting

- If worker/beat cannot connect, verify Redis is running on `localhost:6379`.
- If tasks are not processed, confirm both worker and beat are running.
- Check terminal logs for import/path errors, then restart the process after fixes.

---

## AI-Powered Study Planner

The study planner uses **Google Gemini** via the **AI Pipe proxy** (`aipipe.org`) to generate personalized weekly study plans.

### How It Works

```
Student fills form (subjects, priorities, available hours, weak areas)
  → Frontend POST /backend/api/tasks/weekly-plan
    → Flask validates input (Marshmallow schema)
      → genai_service.py sends prompt to AI Pipe proxy
        → AI Pipe proxies to Google Gemini API
          → Gemini returns JSON study plan
        → Response parsed & stored in database
      → Weekly plan returned to frontend
    → Study plan displayed day-by-day (Mon–Sun)
```

### Setup

1. Get a token from [aipipe.org](https://aipipe.org)
2. Add `AIPIPE_TOKEN=your_token` to `backend/.env`
3. Restart the backend server
4. Log in as a student and navigate to **Study Planner**

### Endpoints

| Method | Endpoint                 | Description                     | Auth    |
| ------ | ------------------------ | ------------------------------- | ------- |
| POST   | `/api/tasks/weekly-plan` | Generate AI-powered weekly plan | Student |
| GET    | `/api/tasks/latest`      | Retrieve most recent plan       | Student |

---

## Available Scripts

### Frontend

| Command                 | Description             |
| ----------------------- | ----------------------- |
| `npm run dev`           | Start dev server        |
| `npm run build`         | Production build        |
| `npm run start`         | Serve production build  |
| `npm run lint`          | Run ESLint              |
| `npm test`              | Run Vitest tests        |
| `npm run test:watch`    | Run tests in watch mode |
| `npm run test:coverage` | Tests with coverage     |

### Backend

| Command                                       | Description                             |
| --------------------------------------------- | --------------------------------------- |
| `flask --app app run --debug`                 | Start dev server with hot reload        |
| `celery -A celery_app worker --loglevel=info` | Start Celery worker for background jobs |
| `celery -A celery_app beat --loglevel=info`   | Start Celery beat scheduler             |
| `python create_initial_data.py`               | Seed database with initial data         |
| `pytest`                                      | Run test suite                          |
| `pytest -v --cov`                             | Tests with coverage report              |

---

## Environment Variables

### Backend (`backend/.env`)

| Variable                | Description                       | Default                    |
| ----------------------- | --------------------------------- | -------------------------- |
| `SECRET_KEY`            | Flask secret key                  | `dev-secret-key`           |
| `JWT_SECRET_KEY`        | JWT signing key                   | `jwt-dev-secret`           |
| `DATABASE_URL`          | Database URI                      | `sqlite:///app.db`         |
| `AIPIPE_TOKEN`          | AI Pipe proxy token (for Gemini)  | _(required for AI)_        |
| `GENAI_MODEL`           | Gemini model name                 | `gemini-2.0-flash`         |
| `TZ`                    | Preferred system/runtime timezone | `Asia/Kolkata`             |
| `TIMEZONE`              | App-level timezone fallback       | `Asia/Kolkata`             |
| `CELERY_BROKER_URL`     | Celery broker URL (optional)      | `redis://localhost:6379/0` |
| `CELERY_RESULT_BACKEND` | Celery result backend (optional)  | `redis://localhost:6379/0` |
| `REDIS_HOST`            | Redis host (optional)             | `localhost`                |
| `REDIS_PORT`            | Redis port (optional)             | `6379`                     |

### Frontend (`frontend/.env.local`)

| Variable          | Description             | Default                   |
| ----------------- | ----------------------- | ------------------------- |
| `NEXTAUTH_URL`    | App base URL            | `http://localhost:3000`   |
| `NEXTAUTH_SECRET` | NextAuth encryption key | _(set any secure string)_ |
| `BACKEND_URL`     | Flask backend URL       | `http://127.0.0.1:5000`   |

> **Security:** `backend/.env` is listed in `.gitignore` — never commit API tokens.

---

## API Documentation

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for the full list of endpoints and role-based access details.

Interactive Swagger UI is available at `/api/docs` when the backend is running.

---

## License

This project is for educational purposes as part of a Software Engineering course.
