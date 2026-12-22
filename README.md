# EduVerse

An adaptive learning platform for **Data Structures and Algorithms**. It measures what a student actually knows, teaches the concepts they are weak on, provides an interactive 3D DSA Visualiser and a full-screen DSA Tracker + Coding Arena, grades real code, tracks persistent focus sessions, and recommends what to learn next.

The design constraint shaping everything in EduVerse is that **nothing is fabricated**. Every dashboard percentage is computed from recorded attempts. Every tutor answer is grounded in published course material via pgvector retrieval — when the material does not cover a question, the tutor states that rather than guessing. When an API key is missing, the endpoint reports itself unavailable instead of falling back to canned responses.

---

## Architecture

EduVerse splits responsibilities deliberately across three layers:

| Layer | Stack | Holds |
| --- | --- | --- |
| **Frontend** | Vite 5 + React 18 + TypeScript, Tailwind + shadcn/ui, React Router 6, TanStack Query, three.js, Framer Motion, Monaco Editor | Only public `VITE_*` variables and the signed-in user's own session token. Zero server secrets. |
| **Backend** | FastAPI (Python 3.12), 37 API endpoints | Gemini, Grok, Hugging Face, and Supabase `service_role` keys; quiz answer keys; server-side grading; role approvals & user moderation; Wandbox `/api/execute` proxy. |
| **Database** | Supabase — Postgres, Auth, RLS, Storage, pgvector | Full schema, row-level security on every table, and `SECURITY DEFINER` RPCs for controlled cross-table reads. |

`supabase/functions/` holds Deno Edge Functions implementing the same contract as the FastAPI backend (including `execute` for the DSA Practice Arena). **The Python FastAPI backend is the primary path** (`VITE_API_URL` points to it); leaving `VITE_API_URL` blank falls back to Supabase Edge Functions.

---

## Core Features

- **Adaptive Concept Curriculum (`/learn`)**: 6 seeded courses, 16 chapters, and 60 concepts (`CS201`–`CS206`) with rich markdown, custom teaching diagrams, prerequisites, and a **Mark as Read** completion tracker.
- **3D Interactive Visual Learning Lab (`/visual`, `/visual/lab`)**: **23 modules, 147 operations, and 81 catalogue entries** rendered with Three.js (including Arrays, Linked Lists, Stacks/Queues, Trees, BST, AVL, **Red-Black Trees**, Heaps, Graphs, Sorting, Searching, Tries, Segment Trees, DP, and Recursion), complete with full-view & exit toggle controls.
- **Practice & Full-Screen DSA Tracker (`/practice`)**:
  - **Adaptive Concept Quizzes (`/practice/:conceptSlug`)**: 5-question server-scored quizzes tailored to student mastery; answer keys never leave the server before submission.
  - **Full-Screen DSA Tracker (`DsaTracker`)**: Launches in a full-viewport portal (hiding the main sidebar/header until **Exit**) featuring **21 DSA topics, 72 subtopics, and 448 curated problems**, Pattern Recognition Guides, 20-week Activity Heatmap, Daily Goal modal, Streaks, per-section Notes, Export/Import JSON progress backup, and a built-in **Practice Arena** with Monaco Editor supporting **Python 3, C++, C, and Java** via `/api/execute`.
- **Server-Graded Coding Lab (`/code`)**: 38 curriculum coding problems graded against hidden test cases alongside **AIVA Coding Mentor** (`approach`, `pseudocode`, `code`, `complexity` coaching without leaking solutions).
- **AIVA Grounded Tutor (`/tutor` + Corner Widget)**: Accessible anywhere via the floating corner widget and full `/tutor` workspace, backed by Hugging Face `all-MiniLM-L6-v2` 384-dim pgvector retrieval + Gemini (primary) / Grok (fallback).
- **Persistent Focus Timer (`/focus`)**: Active focus timer runs globally via `FocusSessionProvider` across sidebar navigation and displays a live timer badge in the navbar and rail.
- **Role-Based Workspaces & Admin Portal (`/faculty`, `/research`, `/industry`, `/admin`)**: Separate signup intents (`/register`, `/register/faculty`, `/register/industry`), automatic removal of default student role upon elevated approval, full form-detail inspection in Admin, role filters + search, post-approval **Revoke** and **Timed Block / Unblock** controls, and review workflows (`draft -> submitted -> approved -> published -> archived`).

---

## Quick Start (Local Development)

Requires **Node.js 18+**, **npm**, and **Python 3.11 or 3.12** (Python 3.12.8 recommended for prebuilt `pydantic` wheels).

### 1. Unified `.env` Configuration

All frontend (`VITE_*`) and backend environment variables live in a **single root `.env`** file (Vite only exposes `VITE_*` variables to the browser; FastAPI reads server keys from the same root `.env`):

```bash
cp .env.example .env
```

Fill in the required variables in `.env`:

| Scope | Variables | Purpose |
| --- | --- | --- |
| **Frontend (`VITE_*`)** | `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL`, `VITE_SITE_URL` | Supabase Auth/DB client, backend API URL (`http://localhost:8000/api`), SEO domain |
| **Backend (Supabase)** | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Token verification, RLS user queries, admin operations |
| **Backend (AI & RAG)** | `GEMINI_API_KEY`, `GROK_API_KEY`, `HUGGINGFACE_API_KEY` | Tutor, adaptive quiz generation, diagnostic, code mentor, and 384-d embeddings |
| **Backend (HTTP & Runner)** | `ALLOWED_ORIGINS`, `ALLOWED_ORIGIN_REGEX`, `CODE_EXECUTION_ENABLED` | CORS allowlist (including `*.vercel.app`) and coding grader sandbox settings |

> Never add a `VITE_` prefix to `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROK_API_KEY`, or `HUGGINGFACE_API_KEY`.

### 2. Install & Run

**One-command startup** (creates `backend/.venv`, installs dependencies, checks configuration, and runs both backend `:8000` and frontend `:8080`):

```bash
npm install
npm run up
```

Or start each service manually:

```bash
# Terminal 1 — Backend (http://127.0.0.1:8000)
cd backend
python -m venv .venv && .\.venv\Scripts\activate   # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend (http://localhost:8080)
npm install
npm run dev
```

Verify server health and configuration at `GET http://127.0.0.1:8000/api/health` and OpenAPI docs at `http://127.0.0.1:8000/docs`.

### 3. Database Setup

Apply the SQL migrations in `supabase/migrations/` in filename order (from `20260916*` through `20261020*`) against your Supabase project. The curriculum seeds 6 courses, 16 chapters, 60 concepts, and 38 coding problems. Hold back `20260916090500_eduverse_drop_legacy_tables.sql` unless migrating and retiring legacy prototype tables.

---

## Production Deployment (Vercel + Render)

The repository is preconfigured for split hosting, with all variables organized into two clear sections in [`.env`](.env) / [`.env.example`](.env.example). **Never put backend secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROK_API_KEY`, `HUGGINGFACE_API_KEY`) in Vercel.**

| Platform | Put ONLY These Variables | Notes |
| --- | --- | --- |
| **Vercel (Frontend)** | `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL`, `VITE_SITE_URL` | All `VITE_*` variables are public and bundled into browser JS. Set `VITE_API_URL` to `https://<your-render-service>.onrender.com/api`. |
| **Render (Backend)** | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROK_API_KEY`, `GROK_MODEL`, `HUGGINGFACE_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `ALLOWED_ORIGINS`, `ALLOWED_ORIGIN_REGEX`, `REQUEST_TIMEOUT_SECONDS`, `CODE_EXECUTION_ENABLED`, `CODE_EXECUTION_TIMEOUT_SECONDS`, `CODE_EXECUTION_MEMORY_MB` | Server-only secrets stay on Render and never reach the browser. |

### Backend on Render (`render.yaml`)

1. Connect your repository in **Render** and deploy via Blueprint using [`render.yaml`](render.yaml) (or create a Web Service manually with Root Directory `backend`).
2. Render configuration used:
   - **Runtime**: Python `3.12.8` (also pinned in [`backend/.python-version`](backend/.python-version))
   - **Build Command**: `pip install --upgrade pip && pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path**: `/api/health`
3. Copy the **Section 2 (RENDER)** variables from your `.env` into **Render -> Environment Variables**.
   - `ALLOWED_ORIGIN_REGEX=^https://.*\.vercel\.app$` automatically allows Vercel preview and production URLs; add any custom domain to `ALLOWED_ORIGINS`.

### Frontend on Vercel (`vercel.json`)

1. Import the repository in **Vercel**. [`vercel.json`](vercel.json) configures Vite (`npm install`, `npm run build`, output `dist`) and SPA fallback rewrites (`/(.*) -> /index.html`).
2. Copy the **Section 1 (VERCEL)** `VITE_*` variables from your `.env` into **Vercel -> Project Settings -> Environment Variables**, setting:
   - `VITE_API_URL=https://<your-render-service>.onrender.com/api`
   - `VITE_SITE_URL=https://<your-vercel-domain>.vercel.app`
3. Deploy and verify `https://<your-vercel-domain>.vercel.app` connects to `https://<your-render-service>.onrender.com/api/health`.

---

## Routes & Roles

- **Public**: `/`, `/auth`, `/register`, `/register/faculty`, `/register/industry`
- **Student (Protected)**: `/home`, `/learn`, `/learn/:conceptSlug`, `/learn/:courseSlug/:moduleSlug`, `/library`, `/updates`, `/roadmap`, `/practice`, `/practice/:conceptSlug`, `/tutor`, `/code`, `/code/:problemSlug`, `/visual`, `/visual/lab`, `/focus`, `/progress`, `/achievements`, `/profile`, `/diagnostic`, `/request-access`
- **Staff (Protected + RLS)**: `/faculty`, `/research`, `/industry`, `/admin`
- **Retired prototype paths redirect cleanly**: `/dashboard`, `/student-dashboard` -> `/home`; `/adaptive-learning` -> `/roadmap`; `/learnflow` -> `/learn`; `/talk2code` -> `/code`; `/ar-learning` -> `/visual`; `/mindpulse` -> `/focus`; `/progress-board` -> `/progress`; `/select-role` -> `/request-access`.

### Role Promotion Security

Registration submits a `signup_intent` only (`handle_new_user()` always assigns `'student'` unconditionally and creates a pending `role_requests` row). Roles are modified exclusively server-side by an administrator via `/role-requests/review` or `/role-requests/revoke`.

---

## Scripts & Verification

```bash
npm run up             # Install backend venv deps & launch frontend + backend locally
npm run up:check       # Check local dev setup without starting servers
npm run dev            # Vite dev server on :8080 (runs SEO sitemap generation first)
npm run build          # Production build into dist/
npm run typecheck      # tsc --build --force tsconfig.json
npm run lint           # ESLint across repository
npm run verify:lab     # Verify all 23 visualiser modules & 147 operations
npm run verify:tracker # Verify all 21 DSA Tracker topics, 448 items, & 7 Arena problems
npm run verify         # Runs typecheck + lint + verify:lab + verify:tracker
```

Backend checks:

```bash
cd backend
.\.venv\Scripts\python.exe -m compileall -q app
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

---

## Project Layout

```text
.
├── .env.example              Unified single-file environment template (Vercel + Render)
├── vercel.json               Vercel Vite build & SPA rewrite configuration
├── render.yaml               Render Python Web Service Blueprint
├── src/
│   ├── pages/                Route pages (Home, Learn, Practice, CodingLab, Visual, Admin, ...)
│   ├── components/
│   │   ├── layout/           AppShell (role-scoped sidebar & persistent focus indicator)
│   │   ├── practice/         Full-screen DSA Tracker, Practice Arena, Pattern Guides, Heatmap
│   │   ├── tutor/            AIVA Corner Widget
│   │   └── visual/lab/       3D Three.js algorithms, renderers, and 23 module specs
│   ├── hooks/                useAuth, useUserRole, useFocusSession, useLearning, ...
│   └── integrations/supabase/
├── backend/
│   ├── .python-version       Pinned Python 3.12.8 for Render
│   ├── requirements.txt      FastAPI & Pydantic dependencies
│   ├── app/
│   │   ├── routers/          37 FastAPI endpoints across 9 router modules
│   │   └── services/         Gemini, Grok, Hugging Face embeddings, decay, grader sandbox
│   └── tests/                Backend API unittest suite
├── supabase/
│   ├── migrations/           Postgres schema, RLS policies, SECURITY DEFINER RPCs, seeds
│   └── functions/            Deno Edge Function fallback path
└── scripts/                  dev-up.mjs, generate-seo.ts, verify-lab.ts, verify-tracker.ts
```

> **Note on shared logic:** The concept-decay formula lives in four places (`supabase/migrations/20260916090100_eduverse_core_schema.sql`, `supabase/functions/_shared/decay.ts`, `src/lib/mastery.ts`, and `backend/app/services/decay.py`) — keep them synchronized if modified.
