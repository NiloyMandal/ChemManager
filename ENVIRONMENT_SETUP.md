# Environment Setup Guide

Quick-start reference for getting ChemManager running locally. See the [README](./README.md) for full project details.

## Prerequisites

- **Node.js** v18+
- **Python** 3.10+
- **Redis** (optional — required only for Celery background tasks)

---

## 1. Clone the Repository

```bash
git clone <repository-url>
cd SE-Project-Jan-2026
```

---

## 2. Backend Setup

```bash
cd backend

# Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate        # Linux / macOS
# venv\Scripts\activate         # Windows

# Install dependencies
pip install -r req.txt

# Create environment file
cat > .env << 'EOF'
SECRET_KEY=dev-secret-key
JWT_SECRET_KEY=jwt-dev-secret
AIPIPE_TOKEN=your_aipipe_token_here
GENAI_MODEL=gemini-2.0-flash
EOF
```

### Seed the Database

```bash
# Required — creates roles (teacher, student, parent) and demo users
python create_initial_data.py

# Optional — adds sample students, parents, attendance, questions, etc.
python seed_sample_data.py
```

### Start the Server

```bash
flask --app app run --debug
# Runs on http://127.0.0.1:5000
# Swagger UI at http://127.0.0.1:5000/api/docs
```

### Backend Environment Variables

| Variable         | Required        | Default            | Description             |
| ---------------- | --------------- | ------------------ | ----------------------- |
| `SECRET_KEY`     | No              | `dev-secret-key`   | Flask secret key        |
| `JWT_SECRET_KEY` | No              | `jwt-dev-secret`   | JWT signing key         |
| `DATABASE_URL`   | No              | `sqlite:///app.db` | Database connection URI |
| `AIPIPE_TOKEN`   | For AI features | —                  | AI Pipe proxy token     |
| `GENAI_MODEL`    | No              | `gemini-2.0-flash` | Gemini model name       |
| `REDIS_HOST`     | No              | `localhost`        | Redis host (for Celery) |
| `REDIS_PORT`     | No              | `6379`             | Redis port (for Celery) |

---

## 3. Frontend Setup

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

# Start the dev server
npm run dev
# Runs on http://localhost:3000
```

The frontend proxies API requests at `/backend/*` to the Flask server via Next.js rewrites — no CORS configuration needed.

### Frontend Environment Variables

| Variable          | Required | Default                 | Description             |
| ----------------- | -------- | ----------------------- | ----------------------- |
| `NEXTAUTH_URL`    | Yes      | `http://localhost:3000` | App base URL            |
| `NEXTAUTH_SECRET` | Yes      | —                       | NextAuth encryption key |
| `BACKEND_URL`     | No       | `http://127.0.0.1:5000` | Flask backend URL       |

---

## 4. Demo Accounts

| Role    | Email                    | Password          |
| ------- | ------------------------ | ----------------- |
| Admin   | `syphonop@gmail.com`     | `TeacherPassword` |
| Student | `niloymandal0@gmail.com` | `11032003`        |
| Parent  | `parent@study.com`       | `password`        |

Each role redirects to its own dashboard: `/admin`, `/student`, `/parent`.

---

## 5. Optional: Celery Background Tasks

If Redis is available, you can run Celery for periodic tasks (fee reminders, performance reports):

```bash
cd backend
celery -A celery_app worker --loglevel=info
celery -A celery_app beat --loglevel=info
```

---

## 6. Testing

### Backend

```bash
cd backend
source venv/bin/activate
pytest                    # Run all tests
pytest -v --cov           # Tests with coverage report
```

### Frontend

```bash
cd frontend
npm test                  # Run Vitest tests
npm run test:watch        # Watch mode
npm run test:coverage     # With coverage
npm run lint              # ESLint
```
