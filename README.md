# ChemManager

A full-stack chemistry learning platform built with **Next.js** (frontend) and **Flask** (backend).

---

## Tech Stack

| Layer    | Technology                                     |
| -------- | ---------------------------------------------- |
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS |
| Auth     | NextAuth.js v5 (beta)                          |
| Backend  | Flask, Flask-RESTX, Flask-JWT-Extended         |
| Database | PostgreSQL (prod) / SQLite (local dev)         |
| Cache    | Redis                                          |
| Queue    | Celery + Redis                                 |

---

## Prerequisites

- **Node.js** v18+
- **Python** 3.10+
- **PostgreSQL** (production) or **SQLite** (local dev)
- **Redis** (optional, for caching & Celery)

---

## Project Structure

```
SE-Project-Jan-2026/
├── backend/              # Flask REST API
│   ├── api/              # Route handlers (auth, attendance, fees, etc.)
│   ├── models/           # SQLAlchemy models
│   ├── app.py            # App factory
│   ├── config.py         # Configuration
│   ├── extensions.py     # Flask extensions (db, jwt)
│   ├── create_initial_data.py  # DB seed script
│   └── req.txt           # Python dependencies
├── frontend/             # Next.js application
│   ├── src/
│   │   ├── app/          # App Router pages (student, admin, parent)
│   │   ├── components/   # Reusable React components
│   │   ├── lib/          # Utilities, validation, API helpers
│   │   └── types/        # TypeScript type definitions
│   ├── package.json
│   └── .env.sample       # Environment variable template
└── API_DOCUMENTATION.md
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
# Navigate to the backend directory
cd backend

# Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate        # Linux / macOS
# venv\Scripts\activate          # Windows

# Install dependencies
pip install -r req.txt

# (Optional) Set environment variables — defaults work for local dev
export DATABASE_URL="sqlite:///app.db"
export SECRET_KEY="dev-secret-key"
export JWT_SECRET_KEY="jwt-dev-secret"

# Seed the database with initial roles & teacher account
python create_initial_data.py

# Start the Flask server (runs on http://127.0.0.1:5000)
flask --app app run --debug
```

> **Note:** The backend auto-creates tables and seeds a default teacher account (`teacher@study.com` / `pass`) on first request if using a fresh database.

---

### 3. Frontend Setup

```bash
# Open a new terminal and navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Copy the sample env file and adjust if needed
cp .env.sample .env.local

# Start the dev server (runs on http://localhost:3000)
npm run dev
```

The frontend proxies API requests at `/backend/*` to `http://127.0.0.1:5000` via Next.js rewrites — no CORS configuration needed during development.

---

### 4. Access the Application

Open [http://localhost:3000](http://localhost:3000) in your browser.

#### Demo Login Credentials

| Role    | Email             | Password |
| ------- | ----------------- | -------- |
| Student | sonu@study.com    | 11032003 |
| Admin   | teacher@study.com | TeacherPassword |
| Parent  | parent@study.com  | pass     |

Each role redirects to its own dashboard (`/student`, `/admin`, `/parent`).

---

## Available Scripts

### Frontend

| Command         | Description            |
| --------------- | ---------------------- |
| `npm run dev`   | Start dev server       |
| `npm run build` | Production build       |
| `npm run start` | Serve production build |
| `npm run lint`  | Run ESLint             |

### Backend

| Command                         | Description                      |
| ------------------------------- | -------------------------------- |
| `flask --app app run --debug`   | Start dev server with hot reload |
| `python create_initial_data.py` | Seed database with initial data  |

---

## Environment Variables

### Frontend (`frontend/.env.local`)

| Variable          | Description             | Default                   |
| ----------------- | ----------------------- | ------------------------- |
| `NEXTAUTH_URL`    | App base URL            | `http://localhost:3000`   |
| `NEXTAUTH_SECRET` | NextAuth encryption key | _(set any secure string)_ |
| `NODE_ENV`        | Environment             | `development`             |

### Backend (shell environment or `.env`)

| Variable         | Description      | Default                                                |
| ---------------- | ---------------- | ------------------------------------------------------ |
| `DATABASE_URL`   | Database URI     | `postgresql://postgres:password@localhost:5432/app_db` |
| `SECRET_KEY`     | Flask secret key | `dev-secret-key`                                       |
| `JWT_SECRET_KEY` | JWT signing key  | `jwt-dev-secret`                                       |
| `REDIS_HOST`     | Redis host       | `localhost`                                            |
| `REDIS_PORT`     | Redis port       | `6379`                                                 |

### GenAI Provider (Google Gemini) - Setup

This feature uses the Google Gemini API (`gemini-1.5-flash` / `gemini-2.0-flash`).

1. Get an API key from Google AI Studio: https://makersuite.google.com/app/apikey
2. Create a `.env` file in the `backend/` directory.
3. Add the following variables:

```bash
GENAI_API_KEY=your_gemini_api_key_here
GENAI_MODEL=gemini-1.5-flash
```

4. Ensure `backend/.env` is listed in `.gitignore` (do NOT commit API keys).
5. Restart the backend server.


---

## API Documentation

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for the full list of endpoints and role-based access details.

---

## License

This project is for educational purposes as part of a Software Engineering course.

