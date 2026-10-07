# CLAUDE.md — Project Context for AI Assistants

## Project Overview

**ChemManager** — Full-stack chemistry learning platform with AI-powered study planning.
Branch: `feature/backend-frontend-enhancements` | Default: `main`

## Quick Commands

```bash
# Backend
cd backend && source venv/bin/activate
pip install -r req.txt
python create_initial_data.py        # Seed DB (roles + users)
flask --app app run --debug          # http://127.0.0.1:5000
pytest                               # Run tests
pytest -v --cov                      # Tests with coverage

# Frontend
cd frontend && npm install
npm run dev                          # http://localhost:3000
npm test                             # Vitest
npm run lint                         # ESLint
```

## Tech Stack

- **Backend:** Flask 3.1, Flask-RESTX 1.3, Flask-JWT-Extended 4.7, SQLAlchemy 2.0, Marshmallow 4.2
- **Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS, NextAuth v5-beta.30
- **Database:** SQLite (dev) / PostgreSQL (prod)
- **AI:** OpenAI-compatible API via AI Pipe proxy (`aipipe.org`), model `gpt-5-nano`; Gemini is optional
- **3D:** Three.js, React Three Fiber, React Three Drei
- **Testing:** Pytest (backend), Vitest + Testing Library (frontend)

## Architecture

### Backend (Flask)

**App factory pattern** in `backend/app.py`:

- `create_app(config_class=None)` → loads `.env`, inits extensions, registers namespaces
- Error handlers: `NoAuthorizationError` → 401, `InvalidHeaderError` → 422
- `PROPAGATE_EXCEPTIONS = True` for proper JWT error handling

**Extensions** (`backend/extensions.py`):

- `db = SQLAlchemy()`, `jwt = JWTManager()`
- `get_user_id() -> int` — converts JWT string identity to int (required since PyJWT >= 2.8)

**Config** (`backend/config.py`):

- `Config` base class, `LocalDevelopmentConfig(Config)` for dev
- JWT expires in 24 hours, SQLite default at `backend/app.db`

**Namespace registration** (`backend/api/__init__.py`):

- `register_namespaces(app)` creates `Api(app, prefix="/api", doc="/api/docs")`
- All routes prefixed with `/api`, Swagger at `/api/docs`
- Bearer token auth configured for Swagger UI

### Frontend (Next.js 14)

**Auth flow** (`src/auth.ts` + `src/auth.config.ts`):

- NextAuth Credentials provider → calls Flask `/api/auth/login`
- Role mapping: backend `teacher` → frontend `ADMIN`, `student` → `STUDENT`, `parent` → `PARENT`
- JWT callback stores `backendToken`, session callback exposes `token` on `session.user`

**Route protection** (`src/middleware.ts`):

- Role-based routing: `/student` → STUDENT, `/admin` → ADMIN, `/parent` → PARENT
- Cross-role access redirects to correct dashboard
- Public routes: `/`, `/login`, `/register`

**API proxy** (`next.config.mjs`):

- Rewrites `/backend/:path*` → `${BACKEND_URL}/:path*`
- Frontend code calls `/backend/api/...`, never direct backend URLs

## Code Patterns

### Adding a new API endpoint

```python
# 1. backend/api/module.py
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from marshmallow import ValidationError

module_ns = Namespace("module", description="Module APIs")

# RESTX model (Swagger docs only, NOT validation)
response_model = module_ns.model("Response", {"id": fields.Integer})

@module_ns.route("")
class ModuleAPI(Resource):
    @module_ns.marshal_with(response_model, code=201)
    @jwt_required()
    def post(self):
        if get_jwt().get("role") != "teacher":
            module_ns.abort(403, "Only teacher allowed")  # Use abort(), not return
        data = schema.load(request.get_json())
        return obj, 201

# 2. backend/schemas/module_schema.py — Marshmallow schema for validation
# 3. __init__.py — register namespace: api.add_namespace(module_ns)
# 4. backend/tests/test_module.py — add tests
```

**Critical pattern:** Use `ns.abort()` for errors inside `@marshal_with` decorated methods (not `return {"message": ...}, 4xx` which gets marshalled incorrectly).

### JWT usage

```python
# Backend — always cast identity to int for FK lookups
user_id = int(get_jwt_identity())
role = get_jwt().get("role")  # "teacher", "student", or "parent"
```

```typescript
// Frontend — get token from session
const { data: session } = useSession();
const token = session?.user?.token;

fetch("/backend/api/endpoint", {
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
});
```

### Database model

```python
from extensions import db
from datetime import datetime, timezone

class Entity(db.Model):
    __tablename__ = "entities"
    id = db.Column(db.Integer, primary_key=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    # Always use timezone-aware UTC for timestamps
```

## Testing

**Backend** (conftest.py):

- `TestConfig`: in-memory SQLite with `StaticPool`, `TESTING = True`
- `app` fixture: creates fresh app + DB per test, seeds roles (teacher, student, parent)
- `client` fixture: Flask test client
- `teacher_token` / `student_token` fixtures: create user + return `(jwt_token, user_id)`
- Helper: `_make_user(app, name=, email=, password=, role_name=, class_id=)` → `(token, id)`

**Frontend** (vitest.config.ts):

- Environment: jsdom, setup file: `src/test/setup.ts`
- Path alias: `@/` → `./src/`
- Tests: `src/**/*.test.{ts,tsx}`

## Key Files

| Purpose                | File                                                   |
| ---------------------- | ------------------------------------------------------ |
| App factory            | `app.py` → `create_app()`                              |
| Extensions             | `extensions.py` → `db`, `jwt`, `get_user_id()`         |
| Config                 | `config.py` → `Config`, `LocalDevelopmentConfig`       |
| Namespace registration | `api/__init__.py` → `register_namespaces()`            |
| AI service             | `services/genai_service.py` → `generate_weekly_plan()` |
| Auth (backend)         | `api/auth.py` → login, register endpoints              |
| Auth (frontend)        | `src/auth.ts` → NextAuth + Credentials                 |
| Route protection       | `src/middleware.ts` → role-based routing               |
| API proxy              | `next.config.mjs` → `/backend/*` rewrites              |
| Test fixtures          | `conftest.py` → app, client, token fixtures            |
| DB seed                | `create_initial_data.py` → roles + demo users          |

## API Modules

All in `backend/api/`, each exports a namespace registered in `__init__.py`:

| Module              | Namespace            | Endpoints                        |
| ------------------- | -------------------- | -------------------------------- |
| `auth.py`           | `/api/auth`          | login, register                  |
| `task.py`           | `/api/tasks`         | weekly-plan (POST), latest (GET) |
| `assignment.py`     | `/api/assignments`   | CRUD + attempts                  |
| `attendance.py`     | `/api/attendance`    | tracking + sessions              |
| `coaching_class.py` | `/api/coaching`      | class management                 |
| `doubt.py`          | `/api/doubts`        | Q&A forum                        |
| `experiment.py`     | `/api/experiments`   | chemistry simulations            |
| `fee.py`            | `/api/fees`          | fee + payment tracking           |
| `meeting.py`        | `/api/meetings`      | scheduling                       |
| `model3d.py`        | `/api/models`        | 3D model metadata                |
| `performance.py`    | `/api/performance`   | grade analytics                  |
| `profile.py`        | `/api/profile`       | user profiles                    |
| `schedule.py`       | `/api/schedule`      | timetables                       |
| `student_mgmt.py`   | `/api/student-mgmt`  | admin functions                  |
| `announcement.py`   | `/api/announcements` | broadcasts                       |

## Models

All in `backend/models/`, imported via `__init__.py`:

- **User, Role** (`user.py`) — users have `role_id`, optional `parent_id`, optional `class_id`
- **Assignment, Question, AnswerOption, AssignmentAttempt** (`assignment.py`)
- **Task** (`task.py`) — stores AI-generated study plans
- **Attendance, AttendanceSession** (`attendance.py`)
- **CoachingClass** (`coaching_class.py`) — student batches
- **Performance** (`performance.py`) — grade tracking
- **Fee, Payment** (`fee.py`)
- **Meeting** (`meeting.py`)
- **Doubt** (`doubt.py`)
- **WeeklySchedule** (`schedule.py`)
- **Experiment, ExperimentAttempt, Chemical** (`experiment.py`)
- **Announcement** (`announcement.py`)
- **Model3D** (`model3d.py`)

## Environment Variables

**Backend** (`.env` — gitignored):

| Variable          | Required        | Default                        |
| ----------------- | --------------- | ------------------------------ |
| `SECRET_KEY`      | No              | `dev-secret-key`               |
| `JWT_SECRET_KEY`  | No              | `jwt-dev-secret`               |
| `DATABASE_URL`    | No              | `sqlite:///app.db`             |
| `AIPIPE_TOKEN`    | For AI features | —                              |
| `GENAI_PROVIDER`  | No              | `openai`                       |
| `OPENAI_BASE_URL` | No              | `https://aipipe.org/openai/v1` |
| `OPENAI_MODEL`    | No              | `gpt-5-nano`                   |
| `GENAI_MODEL`     | No              | `gemini-3.8-flash`             |

**Frontend** (`.env.local` — gitignored):

| Variable          | Required | Default                 |
| ----------------- | -------- | ----------------------- |
| `NEXTAUTH_URL`    | Yes      | `http://localhost:3000` |
| `NEXTAUTH_SECRET` | Yes      | —                       |
| `BACKEND_URL`     | No       | `http://127.0.0.1:5000` |

## Demo Accounts

| Role          | Email               | Password          |
| ------------- | ------------------- | ----------------- |
| Teacher/Admin | `teacher@study.com` | `TeacherPassword` |
| Student       | `sonu@study.com`    | `11032003`        |
| Parent        | `parent@study.com`  | `password`        |

## AI Service (GenAI)

`services/genai_service.py` → `generate_weekly_plan(payload)`:

- Defaults to `https://aipipe.org/openai/v1/chat/completions` with model `gpt-5-nano`
- Optional Gemini mode: set `GENAI_PROVIDER=gemini`; model defaults to `gemini-3.8-flash`
- Auth: `Authorization: Bearer {AIPIPE_TOKEN}` header
- Must include `User-Agent: ChemMastery/1.0` (Cloudflare blocks default Python UA)
- Parses JSON from LLM response (handles code fences, raw JSON, nested text)
- Helper: `_extract_json_block(text)` for robust JSON extraction

## Gotchas

1. **`@marshal_with` + error returns:** Use `ns.abort(code, message)` not `return {"message": ...}, code` — marshal_with will try to serialize error dicts through the response model
2. **JWT identity is a string:** Always `int(get_jwt_identity())` for DB foreign key lookups
3. **AI Pipe requires User-Agent header:** Default `Python-urllib` gets blocked by Cloudflare (error 1010)
4. **Frontend role mapping:** Backend `teacher` maps to frontend `ADMIN` (not `TEACHER`)
5. **Test isolation:** Each test gets a fresh in-memory SQLite DB via conftest fixtures
6. **.env files are gitignored:** Both `.env` and `.env.local`
