# ChemManager — Frontend Documentation

**Project Name:** ChemManager  
**Version:** 0.1.0  
**Last Updated:** April 9, 2026  
**Repository:** `23f1000358/SE-Project-Jan-2026` (branch: `feature/backend-frontend-enhancements`)

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Technology Stack](#2-technology-stack)
3. [Architecture Overview](#3-architecture-overview)
4. [Project Structure](#4-project-structure)
5. [Authentication & Authorization](#5-authentication--authorization)
6. [User Roles & Dashboards](#6-user-roles--dashboards)
7. [Page Inventory](#7-page-inventory)
8. [Component Library](#8-component-library)
9. [Backend API Integration](#9-backend-api-integration)
10. [Security Measures](#10-security-measures)
11. [Validation Layer](#11-validation-layer)
12. [Interactive Features](#12-interactive-features)
13. [Design System & Styling](#13-design-system--styling)
14. [Environment Configuration](#14-environment-configuration)
15. [Build & Deployment](#15-build--deployment)
16. [Known Limitations](#16-known-limitations)

---

## 1. Executive Summary

ChemManager is an interactive chemistry coaching and tutoring platform designed for three distinct user personas: **Students**, **Admins (Teachers)**, and **Parents**. The frontend is a modern, single-page application built on **Next.js 14** with the App Router paradigm.

### Key Capabilities

| Capability                | Description                                                             |
| ------------------------- | ----------------------------------------------------------------------- |
| **Virtual Chemistry Lab** | Drag-and-drop beaker simulation with real chemical reactions            |
| **3D Molecular Viewer**   | WebGL-powered Three.js renderer for interactive 3D molecular structures |
| **Periodic Table**        | Full periodic table with element details and category filtering         |
| **Organic Canvas**        | SVG-based drawing tool for organic chemistry bond structures            |
| **Quiz Engine**           | Multi-level, timed assignments with auto-grading                        |
| **Scored Experiments**    | Backend-graded lab experiments with demo/practice/exam modes            |
| **Doubt Forum**           | Student-teacher Q&A system with real-time status tracking               |
| **PTM Scheduling**        | Parent-teacher meeting slot booking with availability calendar          |
| **Fee Management**        | Payment tracking dashboard for admin; fee status view for students      |
| **Coaching Sessions**     | Live class scheduling with session links                                |
| **Attendance Tracking**   | QR-based attendance marking, admin QR generation                        |
| **Performance Analytics** | Score charts and performance metrics for students and parents           |
| **Profile Management**    | Picture upload, bio editing, profile viewing                            |

---

## 2. Technology Stack

### Core Framework

| Technology | Version | Purpose                                 |
| ---------- | ------- | --------------------------------------- |
| Next.js    | 14.2.35 | Full-stack React framework (App Router) |
| React      | 18.x    | UI component library                    |
| TypeScript | 5.x     | Static typing                           |
| Node.js    | 20.x+   | Runtime environment                     |

### Authentication

| Technology  | Version       | Purpose                                  |
| ----------- | ------------- | ---------------------------------------- |
| NextAuth.js | 5.0.0-beta.30 | Authentication with Credentials provider |

### UI & Styling

| Technology            | Version | Purpose                                         |
| --------------------- | ------- | ----------------------------------------------- |
| Tailwind CSS          | 3.4.1   | Utility-first CSS framework                     |
| Framer Motion         | 12.33.0 | Animation library                               |
| Lucide React          | 0.563.0 | Icon library (400+ icons used)                  |
| clsx + tailwind-merge | —       | Conditional class name merging utility (`cn()`) |

### 3D & Visualization

| Technology                  | Version | Purpose                                      |
| --------------------------- | ------- | -------------------------------------------- |
| Three.js                    | 0.182.0 | 3D rendering engine                          |
| @react-three/fiber          | 8.18.0  | React Three.js renderer                      |
| @react-three/drei           | 9.122.0 | Three.js helpers (Html, OrbitControls, etc.) |
| @react-three/postprocessing | 2.19.1  | Bloom, visual effects for 3D scenes          |
| Recharts                    | 3.7.0   | Charts and data visualization                |

### Data & State

| Technology | Version | Purpose                                      |
| ---------- | ------- | -------------------------------------------- |
| Zod        | 4.3.6   | Schema validation for forms and API payloads |
| Zustand    | 5.0.11  | Lightweight state management                 |

### Utilities

| Technology      | Version | Purpose                                   |
| --------------- | ------- | ----------------------------------------- |
| canvas-confetti | 1.9.4   | Celebration animations on quiz completion |

### Dev Dependencies

| Technology | Version | Purpose                       |
| ---------- | ------- | ----------------------------- |
| ESLint     | 8.x     | Code linting (Next.js config) |
| PostCSS    | 8.x     | CSS processing pipeline       |
| tsx        | 4.21.0  | TypeScript execution          |

---

## 3. Architecture Overview

### Application Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        BROWSER (Client)                          │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │                   Next.js App Router                      │    │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐               │    │
│  │  │  /login   │  │ /student │  │  /admin  │  /parent      │    │
│  │  │ /register │  │   pages  │  │  modules │  dashboard    │    │
│  │  └──────────┘  └──────────┘  └──────────┘               │    │
│  │           │            │            │                     │    │
│  │      ┌────┴────────────┴────────────┴─────┐              │    │
│  │      │        Shared Components            │              │    │
│  │      │  (Modals, Charts, 3D, Lab, Auth)    │              │    │
│  │      └────────────────┬───────────────────┘              │    │
│  │                       │                                   │    │
│  │      ┌────────────────┴───────────────────┐              │    │
│  │      │       NextAuth Session Provider     │              │    │
│  │      │       + Error Boundary              │              │    │
│  │      └────────────────────────────────────┘              │    │
│  └──────────────────────────────────────────────────────────┘    │
│                              │                                    │
│              fetch("/backend/api/...")                             │
│                              │                                    │
│              ┌───────────────┴────────────────┐                  │
│              │   Next.js Rewrite Proxy         │                  │
│              │   /backend/* → Flask backend    │                  │
│              └───────────────┬────────────────┘                  │
└──────────────────────────────┼───────────────────────────────────┘
                               │
                    ┌──────────┴──────────┐
                    │  Flask Backend API   │
                    │  (127.0.0.1:5000)    │
                    │  47 REST Endpoints   │
                    └─────────────────────┘
```

### Rendering Strategy

| Page Type         | Rendering | Example                                |
| ----------------- | --------- | -------------------------------------- |
| Landing Page      | SSR       | `/` — Fetches session server-side      |
| Login / Register  | SSR shell | `/(auth)/login`, `/(auth)/register`    |
| Student Dashboard | CSR       | `/student` — Client-side data fetching |
| Admin Dashboard   | CSR       | `/admin` — Client-side SPA with tabs   |
| Parent Dashboard  | CSR       | `/parent` — Client-side tab navigation |
| API Routes        | Server    | `/api/auth/[...nextauth]`              |

### Request Flow

1. **Client-side requests** use Next.js rewrites: `fetch("/backend/api/...")` → proxied to Flask
2. **Server actions** (login, register, profile) use direct `fetch(BACKEND_URL + "/api/...")` since Next.js rewrites don't apply server-side
3. All authenticated requests include `Authorization: Bearer <JWT>` header

---

## 4. Project Structure

```
frontend/
├── .env.sample                    # Environment variable template
├── next.config.mjs                # Next.js configuration (rewrites, headers, images)
├── package.json                   # Dependencies and scripts
├── postcss.config.mjs             # PostCSS configuration
├── tailwind.config.ts             # Tailwind CSS configuration with custom animations
├── tsconfig.json                  # TypeScript configuration
│
├── src/
│   ├── auth.ts                    # NextAuth main configuration (Credentials provider)
│   ├── auth.config.ts             # Auth config (callbacks, route protection)
│   ├── middleware.ts              # Edge middleware (RBAC route guards)
│   │
│   ├── actions/
│   │   └── auth.ts                # Server Actions: login(), register()
│   │
│   ├── app/
│   │   ├── layout.tsx             # Root layout (SessionProvider, ErrorBoundary)
│   │   ├── page.tsx               # Landing page (SSR, auto-redirect if logged in)
│   │   ├── globals.css            # Global styles + Tailwind + custom animations
│   │   │
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx     # Login page
│   │   │   └── register/page.tsx  # Registration page
│   │   │
│   │   ├── api/auth/              # NextAuth API route handler
│   │   │
│   │   ├── student/               # Student dashboard (13 sub-pages)
│   │   │   ├── page.tsx           # Main dashboard
│   │   │   ├── assignments/       # Quiz engine
│   │   │   ├── attendance/        # QR attendance marking
│   │   │   ├── coaching/          # Coaching sessions list
│   │   │   ├── experiments/       # Scored lab experiments
│   │   │   ├── fees/              # Fee status viewer
│   │   │   ├── forum/             # Doubt forum
│   │   │   ├── meetings/          # Meeting view + cancel
│   │   │   ├── models/            # 3D molecular viewer
│   │   │   ├── modules/           # Recorded/live classes
│   │   │   ├── performance/       # Performance analytics
│   │   │   ├── profile/           # Profile management
│   │   │   └── tools/             # Interactive tools hub
│   │   │       ├── chemistry-lab/ # Virtual lab simulation
│   │   │       ├── molecule-viewer/# 3D viewer (alternate route)
│   │   │       ├── organic-canvas/# Organic structure drawing
│   │   │       └── periodic-table/# Interactive periodic table
│   │   │
│   │   ├── admin/                 # Admin dashboard (13 modules, SPA)
│   │   │   ├── page.tsx           # Main admin shell + sidebar navigation
│   │   │   ├── types.ts           # Shared types
│   │   │   ├── config.ts          # Constants (batch options)
│   │   │   ├── useKeyboardShortcuts.ts  # Keyboard shortcut hook
│   │   │   ├── OverviewModule.tsx
│   │   │   ├── StudentsModule.tsx
│   │   │   ├── AssignmentsModule.tsx
│   │   │   ├── CoachingModule.tsx
│   │   │   ├── ExperimentsModule.tsx
│   │   │   ├── ScheduleModule.tsx
│   │   │   ├── AttendanceModule.tsx
│   │   │   ├── MeetingsModule.tsx
│   │   │   ├── ModelsModule.tsx
│   │   │   ├── AnnouncementsModule.tsx
│   │   │   ├── DoubtsModule.tsx
│   │   │   └── SettingsModule.tsx
│   │   │
│   │   └── parent/                # Parent dashboard (tabbed SPA)
│   │       └── page.tsx           # Overview, Fees, Coaching, PTM, Notices
│   │
│   ├── components/
│   │   ├── ErrorBoundary.tsx      # Global error boundary
│   │   ├── ChemistryLab.tsx       # Virtual chemistry lab (~580 lines)
│   │   ├── MoleculeViewer.tsx     # Three.js 3D molecular viewer (~470 lines)
│   │   ├── OrganicCanvas.tsx      # SVG organic chemistry canvas (~1120 lines)
│   │   ├── PeriodicTable.tsx      # Interactive periodic table
│   │   ├── molecularData.ts       # Molecular structure definitions
│   │   │
│   │   ├── admin/
│   │   │   ├── Modals.tsx         # Modal, ConfirmDialog, Toast components
│   │   │   ├── FeeManager.tsx     # Fee management dashboard (~700 lines)
│   │   │   ├── GlobalSearch.tsx   # Admin search across modules
│   │   │   ├── StatCard.tsx       # KPI stat card
│   │   │   ├── AttendanceTable.tsx # Attendance table component
│   │   │   └── BatchScheduler.tsx # Batch schedule display
│   │   │
│   │   ├── auth/
│   │   │   ├── AuthPage.tsx       # Login/Register unified form (~370 lines)
│   │   │   └── AuthorizedComponents.tsx # Role-based rendering guards
│   │   │
│   │   ├── dashboard/
│   │   │   └── UpcomingEvents.tsx  # Events widget for student dashboard
│   │   │
│   │   ├── lab/
│   │   │   ├── Thermometer.tsx    # SVG thermometer visualization
│   │   │   └── PHMeter.tsx        # SVG pH meter visualization
│   │   │
│   │   ├── parent/
│   │   │   ├── ProgressChart.tsx  # Score progression chart (Recharts)
│   │   │   ├── PTMScheduler.tsx   # Meeting booking for parents
│   │   │   └── MyMeetings.tsx     # Parent's booked meetings list
│   │   │
│   │   ├── providers/
│   │   │   └── SessionProvider.tsx # NextAuth SessionProvider wrapper
│   │   │
│   │   └── student/
│   │       └── DoubtForum.tsx     # Doubt submission + listing
│   │
│   ├── data/
│   │   ├── periodic-table-data.ts # Complete element data (118 elements)
│   │   └── reaction-database.ts   # Chemical reaction rules & results
│   │
│   ├── hooks/
│   │   └── useFeeStatus.ts       # Fee overdue status hook (stub)
│   │
│   ├── lib/
│   │   ├── ui.ts                  # cn() utility (clsx + tailwind-merge)
│   │   └── validation.ts         # Zod schemas for all forms
│   │
│   └── types/
│       ├── index.ts               # Centralized type definitions
│       └── next-auth.d.ts         # NextAuth type augmentation
```

---

## 5. Authentication & Authorization

### Authentication Flow

```
User submits credentials
         │
         ▼
┌─────────────────────┐     ┌──────────────────────┐
│  AuthPage Component  │────▶│  Server Action:       │
│  (Client)            │     │  login() / register() │
└─────────────────────┘     └──────────┬───────────┘
                                       │
                                       ▼
                            ┌──────────────────────┐
                            │  NextAuth signIn()    │
                            │  Credentials Provider │
                            └──────────┬───────────┘
                                       │
                                       ▼
                            ┌──────────────────────┐
                            │  Flask Backend        │
                            │  POST /api/auth/login │
                            └──────────┬───────────┘
                                       │
                                       ▼
                            ┌──────────────────────┐
                            │  JWT Token ← Backend  │
                            │  Stored in session    │
                            └──────────┬───────────┘
                                       │
                                       ▼
                            ┌──────────────────────┐
                            │  Middleware RBAC      │
                            │  Redirect to dashboard│
                            └──────────────────────┘
```

### Role Mapping

| Backend Role | Frontend Role | Dashboard Route |
| ------------ | ------------- | --------------- |
| `student`    | `STUDENT`     | `/student`      |
| `teacher`    | `ADMIN`       | `/admin`        |
| `admin`      | `ADMIN`       | `/admin`        |
| `parent`     | `PARENT`      | `/parent`       |

### Middleware Protection

The Edge middleware (`middleware.ts`) enforces:

- **Public routes** (`/`, `/login`, `/register`) — accessible to all; logged-in users auto-redirect to their dashboard
- **Protected routes** (`/student/*`, `/admin/*`, `/parent/*`) — require authentication + correct role
- **Role mismatch** — redirects user to their authorized dashboard (e.g., a STUDENT accessing `/admin` → redirected to `/student`)

### Session Structure

```typescript
interface Session {
  user: {
    id: string;
    name: string;
    email: string;
    role: "STUDENT" | "ADMIN" | "PARENT";
    token: string; // JWT from Flask backend
  };
  expires: string;
}
```

### Validation

All authentication forms are validated with Zod schemas before submission:

| Schema           | Rules                                                                                |
| ---------------- | ------------------------------------------------------------------------------------ |
| `LoginSchema`    | Valid email + password min 6 chars                                                   |
| `RegisterSchema` | Valid email + password min 6 chars + full name min 2 + role (STUDENT or PARENT only) |

> **Security Note:** The `RegisterSchema` explicitly restricts the `role` enum to `["STUDENT", "PARENT"]` — preventing self-registration as ADMIN via form manipulation.

---

## 6. User Roles & Dashboards

### Student Dashboard (`/student`)

A feature-rich hub with navigation cards linking to sub-pages:

| Section          | Route                                                | Description                        |
| ---------------- | ---------------------------------------------------- | ---------------------------------- |
| Main Dashboard   | `/student`                                           | Stats, tools grid, upcoming events |
| Assignments      | `/student/assignments`                               | Multi-level quiz engine            |
| Experiments      | `/student/experiments`                               | Graded lab experiments             |
| Coaching         | `/student/coaching`                                  | Live session schedule              |
| Meetings         | `/student/meetings`                                  | View & cancel meetings             |
| Fees             | `/student/fees`                                      | Payment status                     |
| Attendance       | `/student/attendance`                                | QR code marking                    |
| Performance      | `/student/performance`                               | Score analytics                    |
| Profile          | `/student/profile`                                   | Edit name, bio, picture            |
| Doubt Forum      | `/student/forum`                                     | Ask & track doubts                 |
| Virtual Lab      | `/student/tools/chemistry-lab`                       | Interactive beaker simulation      |
| 3D Viewer        | `/student/tools/molecule-viewer` / `/student/models` | Molecular 3D viewer                |
| Periodic Table   | `/student/tools/periodic-table`                      | Interactive element browser        |
| Organic Canvas   | `/student/tools/organic-canvas`                      | Bond structure drawing             |
| Recorded Classes | `/student/modules/recorded-live-classes`             | Class recordings                   |

### Admin Dashboard (`/admin`)

Single-page application with sidebar navigation between 14 modules:

| Module        | Component             | Backend Integration | Description                          |
| ------------- | --------------------- | ------------------- | ------------------------------------ |
| Overview      | `OverviewModule`      | Partial             | KPIs, student count, charts          |
| Students      | `StudentsModule`      | Read-only           | Directory, CSV export, search        |
| Assignments   | `AssignmentsModule`   | Full CRUD           | Create/edit quizzes with questions   |
| Coaching      | `CoachingModule`      | Full CRUD           | Schedule/delete coaching sessions    |
| Experiments   | `ExperimentsModule`   | Full CRUD           | Configure lab experiments            |
| Lab           | `LabModule`           | Full                | Virtual chemistry lab management     |
| Schedule      | `ScheduleModule`      | Client-only         | Weekly class timetable editor        |
| Attendance    | `AttendanceModule`    | Full                | Generate QR tokens, view records     |
| Fee Manager   | `FeeManager`          | Full CRUD           | Assign fees, record payments         |
| Meetings      | `MeetingsModule`      | Full CRUD           | Create meetings, manage availability |
| 3D Models     | `ModelsModule`        | Full CRUD           | Upload/manage molecular models       |
| Announcements | `AnnouncementsModule` | Client-only         | Post announcements (localStorage)    |
| Doubts        | `DoubtsModule`        | Full                | View pending doubts, send replies    |
| Settings      | `SettingsModule`      | Client-only         | Profile edit, preferences            |

### Parent Dashboard (`/parent`)

Tabbed interface providing read-only oversight of a child's progress:

| Tab      | Component     | Backend Integration | Description                      |
| -------- | ------------- | ------------------- | -------------------------------- |
| Overview | `OverviewTab` | Partial             | Attendance grid, score chart     |
| Fees     | `FeesTab`     | Full                | Fee status and payment history   |
| Coaching | `CoachingTab` | Full                | Upcoming coaching sessions       |
| PTM      | `PTMTab`      | Full                | Schedule parent-teacher meetings |
| Notices  | `NoticesTab`  | Client-only         | View announcements               |

---

## 7. Page Inventory

### Total Pages: 23 routes

| #   | Route                                    | File                                                 | Type | Auth Required |
| --- | ---------------------------------------- | ---------------------------------------------------- | ---- | ------------- |
| 1   | `/`                                      | `app/page.tsx`                                       | SSR  | No            |
| 2   | `/login`                                 | `app/(auth)/login/page.tsx`                          | SSR  | No            |
| 3   | `/register`                              | `app/(auth)/register/page.tsx`                       | SSR  | No            |
| 4   | `/student`                               | `app/student/page.tsx`                               | CSR  | STUDENT       |
| 5   | `/student/assignments`                   | `app/student/assignments/page.tsx`                   | CSR  | STUDENT       |
| 6   | `/student/experiments`                   | `app/student/experiments/page.tsx`                   | CSR  | STUDENT       |
| 7   | `/student/coaching`                      | `app/student/coaching/page.tsx`                      | CSR  | STUDENT       |
| 8   | `/student/meetings`                      | `app/student/meetings/page.tsx`                      | CSR  | STUDENT       |
| 9   | `/student/fees`                          | `app/student/fees/page.tsx`                          | CSR  | STUDENT       |
| 10  | `/student/attendance`                    | `app/student/attendance/page.tsx`                    | CSR  | STUDENT       |
| 11  | `/student/performance`                   | `app/student/performance/page.tsx`                   | CSR  | STUDENT       |
| 12  | `/student/profile`                       | `app/student/profile/page.tsx`                       | CSR  | STUDENT       |
| 13  | `/student/forum`                         | `app/student/forum/page.tsx`                         | CSR  | STUDENT       |
| 14  | `/student/models`                        | `app/student/models/page.tsx`                        | CSR  | STUDENT       |
| 15  | `/student/study-planner`                 | `app/student/study-planner/page.tsx`                 | CSR  | STUDENT       |
| 16  | `/student/tools/chemistry-lab`           | `app/student/tools/chemistry-lab/page.tsx`           | CSR  | STUDENT       |
| 17  | `/student/tools/molecule-viewer`         | `app/student/tools/molecule-viewer/page.tsx`         | CSR  | STUDENT       |
| 18  | `/student/tools/periodic-table`          | `app/student/tools/periodic-table/page.tsx`          | CSR  | STUDENT       |
| 19  | `/student/tools/organic-canvas`          | `app/student/tools/organic-canvas/page.tsx`          | CSR  | STUDENT       |
| 20  | `/student/modules/recorded-live-classes` | `app/student/modules/recorded-live-classes/page.tsx` | CSR  | STUDENT       |
| 21  | `/admin`                                 | `app/admin/page.tsx`                                 | CSR  | ADMIN         |
| 22  | `/parent`                                | `app/parent/page.tsx`                                | CSR  | PARENT        |
| 23  | `/api/auth/[...nextauth]`                | `app/api/auth/[...nextauth]/route.ts`                | API  | —             |

---

## 8. Component Library

### Core UI Components (`components/admin/Modals.tsx`)

| Component       | Props                                                                         | Description                                                 |
| --------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `Modal`         | `isOpen`, `onClose`, `title`, `children`                                      | Accessible modal with ESC close, backdrop click, aria-modal |
| `ConfirmDialog` | `isOpen`, `onClose`, `onConfirm`, `title`, `message`, `confirmText`, `danger` | Confirmation dialog with ESC key, ARIA labels               |
| `Toast`         | `message`, `type`, `onClose`                                                  | Auto-dismissing notification (3s), stable timer             |

### Authentication Components

| Component              | File                                       | Description                                                                             |
| ---------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `AuthPage`             | `components/auth/AuthPage.tsx`             | Unified login/register with role selection, linked student emails, animated transitions |
| `AuthorizedComponents` | `components/auth/AuthorizedComponents.tsx` | `<StudentOnly>`, `<AdminOnly>`, `<ParentOnly>` role guards                              |
| `SessionProvider`      | `components/providers/SessionProvider.tsx` | NextAuth session context provider                                                       |

### Interactive Science Components

| Component        | File                            | Lines | Description                                                                                                                                                          |
| ---------------- | ------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ChemistryLab`   | `components/ChemistryLab.tsx`   | ~580  | Drag-and-drop beaker simulation with chemical reactions, temperature tracking, pH meter, safety warnings, pouring animations                                         |
| `MoleculeViewer` | `components/MoleculeViewer.tsx` | ~470  | WebGL 3D molecular renderer with atom/bond visualization, explosion mode, rotation, bloom effects, element tooltips                                                  |
| `OrganicCanvas`  | `components/OrganicCanvas.tsx`  | ~1120 | SVG-based organic chemistry drawing tool with bond types (single/double/triple/wedge/dash), benzene ring, atom labels, undo/redo (50-step), zoom/pan, PNG/SVG export |
| `PeriodicTable`  | `components/PeriodicTable.tsx`  | —     | Complete 118-element periodic table with category filtering, element details panel, color-coded groups                                                               |

### Lab Instruments

| Component     | File                             | Description                                 |
| ------------- | -------------------------------- | ------------------------------------------- |
| `Thermometer` | `components/lab/Thermometer.tsx` | SVG thermometer with animated mercury level |
| `PHMeter`     | `components/lab/PHMeter.tsx`     | SVG pH gauge with color gradient            |

### Admin Components

| Component      | File                                | Description                                                                                |
| -------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| `FeeManager`   | `components/admin/FeeManager.tsx`   | Complete fee CRUD: assign, record payment, summary stats, filters, pagination (~700 lines) |
| `GlobalSearch` | `components/admin/GlobalSearch.tsx` | Cross-module search overlay with keyboard shortcut                                         |
| `StatCard`     | `components/admin/StatCard.tsx`     | Animated KPI card with icon, gradient, and value                                           |

### Parent Components

| Component       | File                                  | Description                            |
| --------------- | ------------------------------------- | -------------------------------------- |
| `ProgressChart` | `components/parent/ProgressChart.tsx` | Recharts area chart for score trends   |
| `PTMScheduler`  | `components/parent/PTMScheduler.tsx`  | Slot picker + backend booking + cancel |
| `MyMeetings`    | `components/parent/MyMeetings.tsx`    | Booked meetings list with cancel       |

### Dashboard Components

| Component        | File                                      | Description                       |
| ---------------- | ----------------------------------------- | --------------------------------- |
| `UpcomingEvents` | `components/dashboard/UpcomingEvents.tsx` | Event cards for student dashboard |

### Data Files

| File                          | Description                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `data/periodic-table-data.ts` | Complete data for 118 elements (symbol, name, number, mass, category, electron config)   |
| `data/reaction-database.ts`   | Chemical reaction rules with color changes, precipitates, gas evolution, safety warnings |
| `components/molecularData.ts` | Molecular structure definitions (atom positions, bonds) for 3D viewer                    |

---

## 9. Backend API Integration

The frontend communicates with a Flask backend (47 endpoints) via Next.js rewrite proxy.

### API Connection Pattern

```typescript
// Client-side (browser) — uses proxy rewrite
const res = await fetch("/backend/api/endpoint", {
  headers: { Authorization: `Bearer ${token}` },
});

// Server-side (server actions) — uses direct URL
const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:5000";
const res = await fetch(`${BACKEND_URL}/api/endpoint`, { ... });
```

### Complete API Endpoint Map

#### Authentication (2 endpoints)

| Method | Endpoint             | Frontend Usage                 | Location          |
| ------ | -------------------- | ------------------------------ | ----------------- |
| POST   | `/api/auth/login`    | NextAuth Credentials authorize | `auth.ts`         |
| POST   | `/api/auth/register` | Server Action `register()`     | `actions/auth.ts` |

#### Profile (4 endpoints)

| Method | Endpoint               | Frontend Usage         | Location             |
| ------ | ---------------------- | ---------------------- | -------------------- |
| GET    | `/api/profile/`        | Fetch user profile     | `profile/actions.ts` |
| PUT    | `/api/profile/`        | Update name & bio      | `profile/actions.ts` |
| POST   | `/api/profile/picture` | Upload profile picture | `profile/actions.ts` |
| DELETE | `/api/profile/picture` | Remove profile picture | `profile/actions.ts` |

#### Assignments (6 endpoints)

| Method | Endpoint                       | Frontend Usage       | Location                 |
| ------ | ------------------------------ | -------------------- | ------------------------ |
| GET    | `/api/assignments/`            | List all assignments | Student assignments page |
| POST   | `/api/assignments/`            | Create assignment    | Admin AssignmentsModule  |
| GET    | `/api/assignments/:id`         | Get quiz questions   | Student assignments page |
| PUT    | `/api/assignments/:id`         | Update assignment    | Admin AssignmentsModule  |
| DELETE | `/api/assignments/:id`         | Delete assignment    | Admin AssignmentsModule  |
| POST   | `/api/assignments/:id/attempt` | Submit quiz answer   | Student quiz engine      |

#### Coaching (4 endpoints)

| Method | Endpoint                     | Frontend Usage          | Location                     |
| ------ | ---------------------------- | ----------------------- | ---------------------------- |
| GET    | `/api/coaching/all`          | List coaching sessions  | Student coaching, Parent tab |
| POST   | `/api/coaching/sessions`     | Create coaching session | Admin CoachingModule         |
| GET    | `/api/coaching/sessions/:id` | Get session details     | Admin CoachingModule         |
| DELETE | `/api/coaching/sessions/:id` | Delete session          | Admin CoachingModule         |

#### Experiments (6 endpoints)

| Method | Endpoint                           | Frontend Usage              | Location                 |
| ------ | ---------------------------------- | --------------------------- | ------------------------ |
| GET    | `/api/simulation/experiments`      | List experiments            | Student experiments page |
| POST   | `/api/simulation/experiments`      | Create experiment           | Admin ExperimentsModule  |
| PUT    | `/api/simulation/experiments/:id`  | Update experiment           | Admin ExperimentsModule  |
| DELETE | `/api/simulation/experiments/:id`  | Delete experiment           | Admin ExperimentsModule  |
| POST   | `/api/simulation/attempts/start`   | Start experiment attempt    | Student experiments page |
| POST   | `/api/simulation/attempts/:id/mix` | Mix chemicals in experiment | Student experiments page |

#### Attendance (3 endpoints)

| Method | Endpoint                      | Frontend Usage             | Location                |
| ------ | ----------------------------- | -------------------------- | ----------------------- |
| POST   | `/api/attendance/mark`        | Mark attendance (QR token) | Student attendance page |
| POST   | `/api/attendance/generate-qr` | Generate QR token          | Admin AttendanceModule  |
| GET    | `/api/attendance/records`     | View attendance records    | Admin AttendanceModule  |

#### Fees (5 endpoints)

| Method | Endpoint            | Frontend Usage          | Location                      |
| ------ | ------------------- | ----------------------- | ----------------------------- |
| GET    | `/api/fees/all`     | All fee records (admin) | Admin FeeManager              |
| GET    | `/api/fees/my`      | Student's fees          | Student fees page, Parent tab |
| POST   | `/api/fees/assign`  | Assign fee to student   | Admin FeeManager              |
| POST   | `/api/fees/:id/pay` | Record payment          | Admin FeeManager              |
| GET    | `/api/fees/summary` | Fee summary stats       | Admin FeeManager              |

#### Meetings (7 endpoints)

| Method | Endpoint                          | Frontend Usage        | Location               |
| ------ | --------------------------------- | --------------------- | ---------------------- |
| GET    | `/api/meetings/all`               | All meetings (admin)  | Admin MeetingsModule   |
| GET    | `/api/meetings/my`                | User meetings         | Student, Parent pages  |
| POST   | `/api/meetings/create`            | Create meeting        | Admin MeetingsModule   |
| PUT    | `/api/meetings/:id/cancel`        | Cancel meeting        | Admin, Student, Parent |
| POST   | `/api/meetings/availability`      | Set availability slot | Admin MeetingsModule   |
| GET    | `/api/meetings/availability/list` | List available slots  | Parent PTMScheduler    |
| POST   | `/api/meetings/book`              | Book a meeting slot   | Parent PTMScheduler    |

#### Doubts (3 endpoints)

| Method | Endpoint                | Frontend Usage         | Location           |
| ------ | ----------------------- | ---------------------- | ------------------ |
| POST   | `/api/doubts/ask`       | Post a doubt           | Student DoubtForum |
| GET    | `/api/doubts/my`        | Student's doubts       | Student DoubtForum |
| GET    | `/api/doubts/pending`   | Pending doubts (admin) | Admin DoubtsModule |
| PUT    | `/api/doubts/:id/reply` | Reply to doubt         | Admin DoubtsModule |

#### 3D Models (4 endpoints)

| Method | Endpoint            | Frontend Usage | Location                     |
| ------ | ------------------- | -------------- | ---------------------------- |
| GET    | `/api/models3d/`    | List 3D models | Student models, Admin module |
| POST   | `/api/models3d/`    | Create model   | Admin ModelsModule           |
| PUT    | `/api/models3d/:id` | Update model   | Admin ModelsModule           |
| DELETE | `/api/models3d/:id` | Delete model   | Admin ModelsModule           |

#### Performance (1 endpoint)

| Method | Endpoint            | Frontend Usage            | Location                 |
| ------ | ------------------- | ------------------------- | ------------------------ |
| GET    | `/api/performance/` | Student performance stats | Student performance page |

---

## 10. Security Measures

### Authentication Security

| Measure                         | Implementation                                                         |
| ------------------------------- | ---------------------------------------------------------------------- |
| JWT-based auth                  | Backend issues JWT; stored in NextAuth session                         |
| Server-side credential handling | Passwords never exposed client-side; handled in server actions         |
| Role-based route guards         | Edge middleware blocks unauthorized route access                       |
| Registration role restriction   | Zod schema limits self-registration to STUDENT/PARENT only             |
| Auth error handling             | NEXT_REDIRECT errors properly handled; genuine errors surfaced to user |

### HTTP Security Headers

Configured in `next.config.mjs`:

| Header                   | Value                                      | Purpose                      |
| ------------------------ | ------------------------------------------ | ---------------------------- |
| `X-Frame-Options`        | `DENY`                                     | Prevent clickjacking         |
| `X-Content-Type-Options` | `nosniff`                                  | Prevent MIME type sniffing   |
| `Referrer-Policy`        | `strict-origin-when-cross-origin`          | Control referrer information |
| `Permissions-Policy`     | `camera=(), microphone=(), geolocation=()` | Restrict browser APIs        |

### Client-Side Security

| Measure                          | Implementation                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------- |
| Bearer token guard               | `token ? { Authorization: \`Bearer ${token}\` } : {}` prevents "Bearer undefined" |
| Input validation                 | Zod schemas validate all form inputs before submission                            |
| No dangerouslySetInnerHTML       | No raw HTML injection anywhere in the codebase                                    |
| Error boundary                   | Global `<ErrorBoundary>` catches rendering crashes                                |
| No console logging in production | All `console.log`/`console.error` removed (except error boundaries)               |

---

## 11. Validation Layer

All form validation is centralized in `src/lib/validation.ts` using **Zod v4**:

| Schema                   | Fields Validated                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `LoginSchema`            | email (valid format), password (min 6 chars)                                         |
| `RegisterSchema`         | email, password, fullName (min 2), role (STUDENT/PARENT), contactNumber (7-20 chars) |
| `ProfileUpdateSchema`    | fullName (optional, min 2), email (optional, valid)                                  |
| `CreateCourseSchema`     | title (min 3), description (optional)                                                |
| `CreateAssignmentSchema` | title (min 3), description, dueDate, courseId                                        |
| `CreateSubmissionSchema` | assignmentId, content (non-empty)                                                    |
| `GradeSubmissionSchema`  | score (0-100), feedback (optional)                                                   |
| `CreateResourceSchema`   | title, type enum, url (valid), access enum, tags                                     |
| `PaginationSchema`       | page (min 1), pageSize (1-100, default 10)                                           |

---

## 12. Interactive Features

### Virtual Chemistry Lab

The `ChemistryLab` component provides a fully interactive beaker simulation:

- **Drag & drop** chemicals from a panel into a beaker
- **Real-time reactions** with color changes, precipitate formation, gas bubbles
- **Safety warnings** for hazardous combinations (e.g., alkali metal + water)
- **Instruments**: Thermometer (animated mercury), pH meter (color gradient)
- **Volume tracking** with a max beaker capacity (250ml)
- **Empty & reset** functionality

### 3D Molecular Viewer

WebGL-powered Three.js molecular visualization:

- **Atom rendering** with element-specific colors and radii
- **Bond rendering** with proper 3D orientation and quaternion interpolation
- **Explosion mode** slider to separate atoms for inspection
- **Orbit controls** for rotation, zoom, and pan
- **Post-processing** bloom effects for visual appeal
- **Hover tooltips** showing element information
- **Optimized rendering** with pre-allocated Vector3/Quaternion refs (no per-frame GC)

### Organic Chemistry Canvas

A 1,120-line SVG drawing application for organic structures:

- **Bond types**: Single, double, triple, wedge (stereochemistry), dash
- **Benzene ring** tool with auto-placement
- **Atom labels** with functional group presets
- **Eraser** tool for selective deletion
- **Undo / Redo** with a capped 50-step history
- **Zoom & pan** with viewbox transformation
- **Export** to PNG and SVG formats
- **Snap-to-grid** for clean drawings

### Periodic Table

Complete interactive periodic table:

- **118 elements** with comprehensive data
- **Category filtering** (metals, nonmetals, metalloids, etc.)
- **Element detail panel** with electron configuration, mass, name
- **Color-coded** by element category

### Quiz Engine

Multi-level assignment system:

- **5 difficulty levels** (Beginner → Advanced)
- **Timed questions** with auto-progression
- **Live scoring** with increment tracking
- **Confetti celebration** on completion
- **Backend-verified** answer checking via `/api/assignments/:id/attempt`

---

## 13. Design System & Styling

### Color Palette

| Use Case         | Primary Colors                           |
| ---------------- | ---------------------------------------- |
| Primary accent   | Indigo-600 (`#4F46E5`)                   |
| Secondary accent | Purple-600 (`#9333EA`)                   |
| Success          | Emerald-500 (`#10B981`)                  |
| Warning          | Amber-500 (`#F59E0B`)                    |
| Error / Danger   | Red-600 (`#DC2626`)                      |
| Background       | White (`#FFFFFF`) / Slate-50 (`#F8FAFC`) |
| Text primary     | Slate-800 (`#1E293B`)                    |
| Text secondary   | Slate-500 (`#64748B`)                    |

### Typography

- **Font**: Inter (Google Fonts) + Geist Sans/Mono (local)
- **Scale**: Tailwind default (text-xs through text-4xl)
- **Weight**: 400 (normal), 500 (medium), 600 (semibold), 700 (bold), 800 (extrabold)

### Custom Animations

Defined in `tailwind.config.ts`:

| Animation        | Duration | Description                     |
| ---------------- | -------- | ------------------------------- |
| `float`          | CSS      | Gentle vertical floating effect |
| `shimmer`        | 2s       | Horizontal shimmer gradient     |
| `pulse-glow`     | CSS      | Pulsing box-shadow glow         |
| `gradient-shift` | CSS      | Moving gradient background      |
| `fade-in-up`     | CSS      | Opacity + translateY entrance   |
| `spin-slow`      | CSS      | Slow 360° rotation              |

### Layout Patterns

| Pattern           | Usage                                             |
| ----------------- | ------------------------------------------------- |
| Sidebar + Content | Admin dashboard (64px sidebar + main area)        |
| Tabbed Interface  | Parent dashboard (horizontal tabs)                |
| Card Grid         | Student tool hub (responsive grid)                |
| Full-screen       | Landing page, auth pages                          |
| Scroll + Fixed    | Admin modules (scrollable content, fixed sidebar) |

### Responsive Breakpoints

Standard Tailwind breakpoints: `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px), `2xl` (1536px). Mobile-first design with responsive sidebar collapse on admin dashboard.

---

## 14. Environment Configuration

### Required Environment Variables

| Variable          | Required | Default                 | Description                |
| ----------------- | -------- | ----------------------- | -------------------------- |
| `NEXTAUTH_URL`    | Yes      | `http://localhost:3000` | Application base URL       |
| `NEXTAUTH_SECRET` | Yes      | —                       | NextAuth encryption secret |
| `BACKEND_URL`     | No       | `http://127.0.0.1:5000` | Flask backend URL          |
| `NODE_ENV`        | No       | `development`           | Environment mode           |

### Setup

```bash
# Copy environment template
cp .env.sample .env.local

# Edit with your values
nano .env.local
```

---

## 15. Build & Deployment

### Development

```bash
cd frontend
npm install          # Install dependencies
npm run dev          # Start dev server on http://localhost:3000
```

### Production Build

```bash
npm run build        # Creates optimized production build
npm run start        # Start production server
```

### Build Configuration

| Setting             | Value        | Purpose                                        |
| ------------------- | ------------ | ---------------------------------------------- |
| `output`            | `standalone` | Self-contained output for containerized deploy |
| `reactStrictMode`   | `true`       | Catches bugs during development                |
| `TypeScript strict` | `true`       | Strict type checking enabled                   |

### Scripts

| Script  | Command      | Description                 |
| ------- | ------------ | --------------------------- |
| `dev`   | `next dev`   | Development server with HMR |
| `build` | `next build` | Production build            |
| `start` | `next start` | Production server           |
| `lint`  | `next lint`  | ESLint check                |

---

## 16. Known Limitations

### Features Requiring Backend Enhancement

| Feature             | Current State                                          | Required Backend Work              |
| ------------------- | ------------------------------------------------------ | ---------------------------------- |
| Announcements       | Stored in localStorage only; not shared across devices | Need announcements CRUD API        |
| Settings            | Save button shows toast but doesn't persist            | Need settings/preferences API      |
| Schedule            | Client-side only; lost on refresh                      | Need schedule CRUD API             |
| Student Directory   | Add/edit student is client-side only                   | Need student management API        |
| Parent Attendance   | Hardcoded mock data                                    | Need parent-facing attendance API  |
| Parent Score Data   | Static chart data                                      | Need parent-facing performance API |
| Admin Overview KPIs | Hardcoded metrics (89% attendance, etc.)               | Need analytics/summary API         |
| Linked Students     | Parent→student link stored in localStorage only        | Need parent-student linking API    |
| Recorded Classes    | Hardcoded demo class data                              | Need video/class content API       |

### Technical Notes

| Item                | Detail                                                   |
| ------------------- | -------------------------------------------------------- |
| `useFeeStatus` hook | Currently a stub returning `{ isOverdue: false }`        |
| Dark mode toggle    | Exists in admin settings but no `dark:` variants defined |
| NextAuth version    | Using beta (`5.0.0-beta.30`); may have breaking changes  |

---

_This document covers the complete frontend architecture, component library, API integration, and feature inventory for the ChemManager platform as of April 9, 2026._
