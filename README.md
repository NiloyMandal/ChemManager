# ChemManager

A full-stack interactive chemistry learning platform & Connected Chemistry Studio built with **Next.js 14** (frontend) and **Flask** (backend), featuring **10 AI-powered workflows** via AI Pipe's OpenAI/Gemini-compatible API, an interactive **3D Molecule Studio**, a **Virtual Titration & Reaction Lab**, a **Smart Periodic Table**, and a live **Organic Structure Canvas**.

**Live Demo:** [https://chem-manager.vercel.app/](https://chem-manager.vercel.app/)  
*(Note: The free-tier Render backend spins down after inactivity, so the first request may take ~30–50 seconds to wake up.)*

---

## Features

- **10 AI-Powered Chemistry & Teaching Features** — Weekly Study Planner, AI Assignment Generator, Doubt Forum Student Hints & Teacher Reply Drafts, Text-to-3D Molecule Generator, Virtual Lab Reaction Tutor & Teacher Reaction Generator, Natural-Language Performance & Parent Summaries, Organic Canvas Structure Analyzer, Socratic Quiz Mistake Explainer & Adaptive Practice, Teacher Announcement & PTM Notes Drafter, and Syllabus-Grounded RAG Chemistry Tutor (`/student/ai-tutor`)
- **Virtual Chemistry Lab & Titration Bench** — Borosilicate SVG glassware with sloshing liquid meniscus, falling pour streams, precipitate snowfall, Bunsen burner with thermal decomposition/boiling, magnetic stirrer, flame/litmus/splint tests, stoichiometry & limiting-reagent calculator, optional Web Audio SFX, Markdown lab report export, interactive Titration Lab with live Recharts pH curves, and a live visual beaker preview inside `/student/experiments`
- **3D Molecule Studio** — WebGL Three.js / React Three Fiber viewer with 27-element CPK palette, multi-order bonds (single, double, triple, aromatic), Ball & Stick / VdW Space-Filling / Stick modes, VSEPR lone-pair lobes, bond & net dipole vectors, ESP electrostatic surface, π-electron cloud overlay, IR vibrations, interactive 2–3 atom distance & angle measurement, Ethane dihedral torsion slider, `.xyz`/`.mol`/`.sdf` file import, Space/Studio/Blueprint environments, HD PNG snapshot, and Cinema mode
- **Smart Periodic Table** — All 118 elements with animated orbiting Bohr shells, Aufbau/Hund orbital box diagrams, Categories, Electronegativity, Atomic Radius, First Ionization Energy, `s/p/d/f` Blocks, State-at-Temperature views, clickable Period/Group grid headers opening live Recharts trend charts, Compare-2 bond & binary formula predictor, `Find the Element` quiz mode with confetti streaks, and direct Lab/3D cross-links
- **Organic Structure Canvas** — Real-time client-side chemistry engine (valence error checker, Hill formula, molar mass, IHD, Euler rings, copyable SMILES), Textbook Skeletal vs. Color badge styles, aromatic ring circle mode, live bond angle protractor, zig-zag chain tool, ring & functional group stamps, formal charges & curved/reaction mechanism arrows, Draw-the-Molecule Practice mode, PNG/SVG export, and one-click **View in 3D** bridge
- **Modern Studio UX & Analytics** — Global Light/Dark theme switcher, `Geist` / `Geist Mono` typography, `Ctrl+K` / `⌘K` Command Palette across tools, 118 elements, and 3D molecules, interactive landing-page hero molecule preview, and Student Dashboard Quick-Launch Studio Dock with animated SVG radial gauges
- **LMS, Coaching & Operations** — Multi-level timed auto-graded quizzes, coaching batch schedules, OTP/QR attendance tracking, Doubt Forum, fee management & receipts, PTM scheduler with conflict checks, broadcast announcements, templated Celery/Redis automated email alerts, and Student/Admin/Parent role dashboards

---

## Tech Stack

| Layer        | Technology                                         |
| ------------ | -------------------------------------------------- |
| Frontend     | Next.js 14, React 18, TypeScript, Tailwind CSS     |
| 3D/Viz       | Three.js, React Three Fiber, Recharts              |
| Auth         | NextAuth.js v5                                     |
| State        | Zustand, Zod (validation)                          |
| Animation    | Framer Motion                                      |
| Backend      | Flask, Flask-RESTX, Flask-JWT-Extended             |
| Database     | PostgreSQL (prod) / SQLite (local dev)             |
| ORM          | SQLAlchemy + Flask-Migrate                         |
| AI/GenAI     | OpenAI-compatible API via AI Pipe (`aipipe.org`)   |
| Validation   | Marshmallow (backend), Zod (frontend)              |
| Testing      | Pytest (backend), Vitest (frontend)                |
| Queue        | **Celery + Redis** (required for background tasks) |
| Email        | Python `smtplib` + Celery (templated email system) |
| Cache/Broker | **Redis** (required for Celery, caching)           |

---

## Prerequisites

- **Node.js** v18+
- **Python** 3.10+
- **PostgreSQL** (production) or **SQLite** (local dev)
- **Redis** (required for Celery broker & background tasks)
- **AI Pipe token** (for the AI study planner) — get one at [aipipe.org](https://aipipe.org)

---

## Project Structure

```
SE-Project-Jan-2026/
├── backend/                    # Flask REST API
│   ├── api/                    # Route handlers (16 namespaces)
│   │   ├── _ai_helpers.py      # Shared AI error mapping & guardrails helper
│   │   ├── ai_assistant.py     # Organic structure analyzer & syllabus RAG tutor
│   │   ├── auth.py             # Authentication (login, register)
│   │   ├── task.py             # AI study planner endpoints
│   │   ├── assignment.py       # Assignment management, mistake explainer & adaptive practice
│   │   ├── attendance.py       # OTP-based attendance tracking
│   │   ├── coaching_class.py   # Coaching class management
│   │   ├── doubt.py            # Doubt forum + AI student hints & teacher drafts
│   │   ├── experiment.py       # Virtual chemistry lab + AI reaction tutor & generator
│   │   ├── fee.py              # Fee & payment management
│   │   ├── meeting.py          # Meeting scheduler + AI PTM notes drafter
│   │   ├── model3d.py          # 3D model metadata + text-to-3D AI generator
│   │   ├── performance.py      # Performance analytics + AI insights & parent summaries
│   │   ├── profile.py          # User profiles
│   │   ├── schedule.py         # Timetable management
│   │   ├── student_mgmt.py     # Student administration
│   │   └── announcement.py     # Announcements + AI drafter
│   ├── models/                 # SQLAlchemy models (13 models)
│   │   ├── announcement.py     # Broadcast messages
│   │   ├── assignment.py       # Quizzes with questions & options
│   │   ├── attendance.py       # OTP-based attendance sessions
│   │   ├── coaching_class.py   # Student batches/groups
│   │   ├── doubt.py            # Q&A forum posts
│   │   ├── email_log.py        # Email delivery tracking ✨ NEW
│   │   ├── experiment.py       # Virtual lab experiments
│   │   ├── fee.py              # Fee records & payment history
│   │   ├── meeting.py          # PTM scheduling & availability slots
│   │   ├── model3d.py          # 3D molecular structures (atoms, bonds)
│   │   ├── performance.py      # Student scores & analytics
│   │   ├── schedule.py         # Weekly timetable entries
│   │   ├── task.py             # AI-generated study plan tasks
│   │   └── user.py             # User accounts (Student, Teacher, Parent roles)
│   ├── schemas/                # Marshmallow validation schemas
│   ├── services/
│   │   ├── genai_service.py    # AI Pipe integration (10 AI workflows)
│   │   ├── guardrails.py       # Input validation & prompt/safety guardrails
│   │   └── rag_service.py      # In-DB TF-IDF retrieval for syllabus AI tutor
│   ├── celery_app/             # Async task queue (background jobs, emails, reports)
│   │   ├── celery_factory.py   # Flask-Celery integration with Redis broker
│   │   ├── celery_schedule.py  # Periodic task registration (5 scheduled tasks)
│   │   ├── celery_tasks.py     # Task definitions
│   │   ├── services/
│   │   │   ├── email_service.py          # Templated email dispatch
│   │   │   ├── email_templates.py        # Jinja2 email templates
│   │   │   ├── fee_service.py            # Fee reminders & payment tracking
│   │   │   ├── performance_service.py    # Monthly performance report generation
│   │   │   └── pdf_service.py            # PDF generation for email attachments
│   │   └── templates/          # Email template directory
│   ├── migrations/             # Alembic database migrations
│   ├── tests/                  # Pytest test suite (584 tests)
│   ├── app.py                  # App factory + error handlers
│   ├── config.py               # Configuration
│   ├── extensions.py           # Flask extensions (db, jwt)
│   ├── create_initial_data.py  # DB seed script (roles + demo users)
│   ├── seed_sample_data.py     # Extended sample data (optional)
│   ├── req.txt                 # Wrapper referencing requirements.txt
│   ├── requirements.txt        # Python dependencies
│   └── requirements-dev.txt    # Dev/test dependencies
├── frontend/                   # Next.js application
│   ├── src/
│   │   ├── app/                # App Router pages
│   │   │   ├── student/        # Student dashboard, AI tutor, planner & Studio tools
│   │   │   ├── admin/          # Admin/teacher dashboard
│   │   │   └── parent/         # Parent dashboard
│   │   ├── components/         # React components (ChemistryLab, TitrationLab, MoleculeViewer, OrganicCanvas, PeriodicTable, CommandPalette)
│   │   │   ├── lab/            # Borosilicate SVG glassware, TitrationLab, 3D modal, pH/temp meters
│   │   │   ├── periodic/       # Animated Bohr shell, Orbital box & Trend chart components
│   │   │   ├── landing/        # Interactive HeroMoleculePreview
│   │   │   └── providers/      # Session & Light/Dark ThemeProvider
│   │   ├── lib/
│   │   │   └── chemistry/      # Pure engines (periodicEngine, molecule3dEngine, organicEngine, labEngine, labAudio)
│   │   └── types/              # TypeScript type definitions
│   ├── package.json
│   └── vitest.config.ts        # Vitest unit & component tests (76 tests)
├── API_DOCUMENTATION.md
├── ENVIRONMENT_SETUP.md
└── FILE_STRUCTURE_GUIDE.md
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
pip install -r requirements.txt

# Create .env file with required environment variables
cat > .env << 'EOF'
SECRET_KEY=dev-secret-key
JWT_SECRET_KEY=jwt-dev-secret
TZ=Asia/Kolkata
TIMEZONE=Asia/Kolkata
AIPIPE_TOKEN=your_aipipe_token_here
GENAI_PROVIDER=openai
OPENAI_BASE_URL=https://aipipe.org/openai/v1
OPENAI_MODEL=gpt-5-nano
# Optional when GENAI_PROVIDER=gemini
GENAI_MODEL=gemini-3.8-flash

# Redis & Celery (REQUIRED for background tasks)
CELERY_BROKER_URL=redis://localhost:6379/0
CELERY_RESULT_BACKEND=redis://localhost:6379/0

# Email Configuration (REQUIRED for notifications)
MAIL_SERVER=smtp.gmail.com
MAIL_PORT=587
MAIL_USE_TLS=true
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=your-app-password
MAIL_DEFAULT_SENDER=noreply@chemmanager.local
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

### 5. Celery & Redis Background Tasks (Required)

**Background tasks are core to the platform.** Celery handles email notifications, fee reminders, performance reports, and meeting alerts. Redis serves as the Celery message broker and result backend.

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

#### Celery Configuration (backend/.env)

The following settings are **required** in your `.env` file (already added in step 2):

```bash
CELERY_BROKER_URL=redis://localhost:6379/0
CELERY_RESULT_BACKEND=redis://localhost:6379/0
```

#### Background Tasks Schedule

| Task Name                    | Schedule                | Purpose                                      | Recipients                  |
| ---------------------------- | ----------------------- | -------------------------------------------- | --------------------------- |
| `monthly_fee_reminder`       | 1st of month, 09:00 IST | Email fee payment reminders                  | Students & Parents          |
| `monthly_performance_report` | 1st of month, 09:00 IST | Email monthly performance reports with PDF   | Students & Parents          |
| `send_assignment_reminders`  | Every 5 minutes         | Notify students of upcoming assignments      | Students                    |
| `send_class_reminders`       | Every 5 minutes         | Notify students of upcoming coaching classes | Students                    |
| `send_meeting_reminders`     | Every 5 minutes         | Notify about scheduled PTM meetings          | Students, Teachers, Parents |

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

- **Redis connection error?** Verify Redis is running on `localhost:6379` with `redis-cli ping`
- **Tasks not executing?** Confirm both Celery worker AND beat scheduler are running simultaneously
- **Import/connection errors?** Check terminal logs, ensure `.env` variables are set, restart worker/beat
- **Email not sending?** Verify SMTP credentials in `.env` and check email_log model for delivery status

**Note:** Celery worker and beat must run in separate terminals and remain running for background tasks to function.

---

## Email & Notifications System

The platform includes a **templated email system** for automated notifications using Python `smtplib` and Celery. All emails are tracked in the `email_log` database model.

### Supported Notifications

1. **Monthly Fee Reminders** — Sends on the 1st of each month with payment instructions
2. **Monthly Performance Reports** — Includes student scores, trends, and PDF attachments
3. **Assignment Due Reminders** — Notifies students before assignment deadlines
4. **Class Session Alerts** — Reminds students before coaching class sessions begin
5. **Meeting Reminders** — Notifies all participants before parent-teacher meetings
6. **Doubt Replies** — Instant notification when instructors respond to student questions
7. **Announcement Broadcasting** — Sends class-wide announcements to all participants

### Email Configuration

Set these in `backend/.env` (see step 2 of Backend Setup):

```bash
MAIL_SERVER=smtp.gmail.com          # SMTP server (Gmail, SendGrid, AWS SES, etc.)
MAIL_PORT=587                       # Port (587 for TLS, 465 for SSL)
MAIL_USE_TLS=true                   # Enable TLS encryption
MAIL_USERNAME=your-email@gmail.com  # SMTP account username
MAIL_PASSWORD=your-app-password     # SMTP app password (NOT your Gmail password)
MAIL_DEFAULT_SENDER=noreply@...     # From address for all emails
```

**Security Note:** Gmail requires app-specific passwords. Generate one at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).

### Email Delivery Tracking

All sent emails are logged in the `email_log` table with:

- Recipient email & user ID
- Email subject & template type
- Delivery status (sent, failed, bounced)
- Timestamp of delivery attempt

---

## AI Features & Endpoints

All AI integrations share centralized safety guardrails (`services/guardrails.py`), prompt sanitization, JSON schema validation (`services/genai_service.py`), and HTTP error mapping (`api/_ai_helpers.py`) using AI Pipe's **OpenAI-compatible API** (`https://aipipe.org/openai/v1` with `gpt-5-nano`, or `GENAI_PROVIDER=gemini`).

### Setup

1. Get a fresh token from [aipipe.org/login](https://aipipe.org/login) (AI Pipe JWT tokens expire after 7 days; regenerate and restart Flask when expired).
2. Add `AIPIPE_TOKEN=your_token` to `backend/.env` (and Render environment variables in production).
3. Restart the backend server.

### AI Endpoints

| Method | Endpoint                                   | Purpose                                             | Auth             |
| ------ | ------------------------------------------ | --------------------------------------------------- | ---------------- |
| POST   | `/api/tasks/weekly-plan`                   | Generate AI-powered weekly study plan               | Student          |
| GET    | `/api/tasks/latest`                        | Retrieve most recent weekly study plan              | Student          |
| POST   | `/api/assignments/ai-generate`             | Generate multi-level MCQ assignment draft           | Teacher          |
| POST   | `/api/assignments/ai-explain-mistake`      | Socratic mistake explanation without spoilers       | Student          |
| POST   | `/api/assignments/ai-practice`             | Adaptive targeted 3-question practice drill         | Student          |
| POST   | `/api/doubts/<id>/ai-hint`                 | Preliminary chemistry hint for open doubts          | Student/Teacher  |
| POST   | `/api/doubts/<id>/ai-draft`                | Draft structured instructor reply                   | Teacher          |
| POST   | `/api/models/ai-generate`                  | Generate 3D atomic & bond geometry from prompt      | Student/Teacher  |
| POST   | `/api/simulation/ai-explain`               | Explain active virtual beaker reaction step-by-step | Student/Teacher  |
| POST   | `/api/simulation/reactions/ai-generate`    | Auto-draft lab reaction definition from reactants   | Teacher          |
| POST   | `/api/performance/ai-insights`             | Student coaching & parent-friendly performance brief| Student/Parent   |
| POST   | `/api/ai/analyze-structure`                | IUPAC name, formula, functional groups & bonding    | Student/Teacher  |
| POST   | `/api/ai/syllabus-tutor`                   | In-DB TF-IDF RAG chemistry Q&A with citations       | Student/Teacher  |
| POST   | `/api/announcements/ai-draft`              | Draft concise class announcements                   | Teacher          |
| POST   | `/api/meetings/<id>/ai-draft-notes`        | Generate structured PTM agenda & follow-up notes    | Teacher/Parent   |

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

| Command                                       | Description                                            |
| --------------------------------------------- | ------------------------------------------------------ |
| `flask --app app run --debug`                 | Start dev server with hot reload                       |
| `celery -A celery_app worker --loglevel=info` | Start Celery worker (run in separate terminal)         |
| `celery -A celery_app beat --loglevel=info`   | Start Celery beat scheduler (run in separate terminal) |
| `python create_initial_data.py`               | Seed database with initial roles & demo users          |
| `python seed_sample_data.py`                  | Load extended sample data (students, questions, etc.)  |
| `pytest`                                      | Run test suite                                         |
| `pytest -v --cov`                             | Tests with coverage report                             |

---

## Environment Variables

### Backend (`backend/.env`)

#### Core Configuration

| Variable         | Description                 | Default            |
| ---------------- | --------------------------- | ------------------ |
| `SECRET_KEY`     | Flask secret key            | `dev-secret-key`   |
| `JWT_SECRET_KEY` | JWT signing key             | `jwt-dev-secret`   |
| `DATABASE_URL`   | Database URI                | `sqlite:///app.db` |
| `TZ`             | System runtime timezone     | `Asia/Kolkata`     |
| `TIMEZONE`       | App-level timezone fallback | `Asia/Kolkata`     |

#### AI Integration

| Variable          | Description                          | Default                        |
| ----------------- | ------------------------------------ | ------------------------------ |
| `AIPIPE_TOKEN`    | AI Pipe proxy token                  | _(required for AI)_            |
| `GENAI_PROVIDER`  | Provider API style                   | `openai`                       |
| `OPENAI_BASE_URL` | OpenAI-compatible API base URL       | `https://aipipe.org/openai/v1` |
| `OPENAI_MODEL`    | OpenAI-compatible model              | `gpt-5-nano`                   |
| `GENAI_MODEL`     | Gemini model when provider is Gemini | `gemini-3.8-flash`             |

#### Celery & Redis (Required for Background Tasks)

| Variable                | Description                     | Default                    |
| ----------------------- | ------------------------------- | -------------------------- |
| `CELERY_BROKER_URL`     | Redis broker URL (required)     | `redis://localhost:6379/0` |
| `CELERY_RESULT_BACKEND` | Redis result backend (required) | `redis://localhost:6379/0` |
| `REDIS_HOST`            | Redis host                      | `localhost`                |
| `REDIS_PORT`            | Redis port                      | `6379`                     |

#### Email & Notifications (Required for Background Tasks)

| Variable              | Description                          | Default          |
| --------------------- | ------------------------------------ | ---------------- |
| `MAIL_SERVER`         | SMTP server                          | `smtp.gmail.com` |
| `MAIL_PORT`           | SMTP port (587 for TLS, 465 for SSL) | `587`            |
| `MAIL_USE_TLS`        | Enable TLS encryption                | `true`           |
| `MAIL_USERNAME`       | SMTP username                        | _(required)_     |
| `MAIL_PASSWORD`       | SMTP app password                    | _(required)_     |
| `MAIL_DEFAULT_SENDER` | From address for all emails          | _(required)_     |

### Frontend (`frontend/.env.local`)

| Variable          | Description             | Default                   |
| ----------------- | ----------------------- | ------------------------- |
| `NEXTAUTH_URL`    | App base URL            | `http://localhost:3000`   |
| `NEXTAUTH_SECRET` | NextAuth encryption key | _(set any secure string)_ |
| `BACKEND_URL`     | Flask backend URL       | `http://127.0.0.1:5000`   |

> **Security:** `backend/.env` is listed in `.gitignore` — never commit API tokens.

---

## API Documentation

The backend exposes **60+ endpoints** across **16 API namespaces** with full role-based access control:

- **AI Assistant** — Structure analyzer and in-DB RAG syllabus chemistry tutor
- **Auth** — Login, register, refresh tokens
- **Tasks** — AI-powered study planner endpoints
- **Assignments** — Create, attempt, grade assignments, AI generation, mistake explainer & adaptive practice
- **Attendance** — OTP/QR-based session management and marking
- **Coaching** — Class batch management and timetables
- **Doubts** — Q&A forum with instructor replies and AI hints/drafts
- **Simulation** — Virtual chemistry lab experiments, chemical reactions & AI reaction tutor
- **Fees** — Payment tracking, invoices, and reminders
- **Meetings** — PTM scheduling with availability management & AI notes drafting
- **Models** — 3D molecular structure metadata & AI 3D geometry generator
- **Performance** — Score dashboards, analytics & AI insights
- **Profile** — User account management and picture uploads
- **Schedule** — Weekly timetable management
- **Students** — Student administration and parent linking
- **Announcements** — Broadcast messaging & AI drafting

**Interactive Swagger UI** is available at `/api/docs` when the backend is running.

For complete endpoint reference, error codes, and request/response schemas, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

---

## Deployment (Vercel + Render)

**Live Demo:** [https://chem-manager.vercel.app/](https://chem-manager.vercel.app/)

The repository includes a Render Blueprint (`render.yaml`) and Vercel-ready Next.js configuration:

1. **Backend on Render:**
   - Connect this repository as a Blueprint using `render.yaml` (creates free-tier `chemmanager-db` PostgreSQL and `chemmanager-api` web service with `/health` check and startup migrations/seeding; `chemmanager-worker` is commented out for paid Starter plans and can be enabled later for Celery background emails).
   - Provide `AIPIPE_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and set `CORS_ORIGINS` to your Vercel URL (e.g. `https://chem-manager.vercel.app`). Add `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND` (e.g. Upstash Redis `rediss://...`) and `MAIL_*` SMTP credentials if enabling background emails.
2. **Frontend on Vercel:**
   - Import the repository with **Root Directory** set to `frontend`.
   - Set environment variables: `BACKEND_URL` (your Render `chemmanager-api` URL, without trailing slash), `AUTH_SECRET`, `NEXTAUTH_SECRET` (same 32+ byte secret), `NEXTAUTH_URL` (`https://chem-manager.vercel.app`), and `AUTH_TRUST_HOST=true`.

---

## Further Reading

- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Complete reference for all 47+ endpoints, error handling, and role-based access control
- [FILE_STRUCTURE_GUIDE.md](./FILE_STRUCTURE_GUIDE.md) — In-depth directory organization and module responsibilities
- [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md) — Extended setup troubleshooting and advanced configuration

---

## License

This project is for educational purposes as part of a Software Engineering course.
