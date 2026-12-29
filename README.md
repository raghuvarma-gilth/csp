# EduVerse

EduVerse is a full-stack adaptive DSA learning platform. It combines a React learning experience with a Python FastAPI backend and Supabase for authentication, data storage, row-level security, embeddings, and server-side workflows.

The project measures learning from recorded attempts, provides server-scored quizzes and coding checks, runs a grounded AIVA tutor, and exposes role-specific faculty, research, industry, and administration workspaces.

## Architecture

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | Vite, React 18, TypeScript, Tailwind CSS, shadcn/ui, React Router, TanStack Query | Public routes, authenticated learning experiences, 3D visualisation, code editor, and client state |
| Backend | FastAPI, Python 3.12 | Authentication checks, AI providers, retrieval, grading, learning plans, diagnostics, focus sessions, and role administration |
| Database | Supabase Postgres, Auth, Storage, RLS, and pgvector | Persistent user data, curriculum content, role management, moderation, embeddings, and migrations |

The primary deployment path is the Vite frontend plus FastAPI backend. `supabase/functions/` also contains Deno Edge Functions for a Supabase-compatible fallback path.

## Features

- Adaptive DSA curriculum and concept pages under `/learn`
- Three.js visual learning lab with interactive algorithm modules under `/visual`
- Full-screen DSA tracker, topic progress, study heatmap, notes, streaks, and practice arena under `/practice`
- Server-scored concept quizzes and `/practice/:conceptSlug`
- Monaco-based coding lab under `/code`, with Python, C++, C, and Java starters
- Grounded AIVA tutor with conversation history under `/tutor`
- Cognitive aptitude games and placement exams under `/aptitude`
- Diagnostic assessments and personalised learning plans
- Persistent focus timer and focus history under `/focus`
- Progress, achievements, profile, library, and published updates
- Separate faculty, research, industry, and admin workspaces
- Supabase row-level security and server-side role approval workflows

AI responses are provider-backed: Gemini is preferred when configured, Grok is the fallback or alternative, and Hugging Face embeddings provide pgvector retrieval for the tutor. Missing configuration is reported honestly rather than replaced with fabricated responses or scores.

## Routes

- **Public:** `/`, `/auth`, `/register`, `/register/faculty`, `/register/industry`
- **Student:** `/home`, `/learn`, `/learn/:conceptSlug`, `/learn/:courseSlug/:moduleSlug`, `/library`, `/updates`, `/roadmap`, `/practice`, `/practice/:conceptSlug`, `/aptitude`, `/tutor`, `/code`, `/code/:problemSlug`, `/visual`, `/visual/lab`, `/focus`, `/progress`, `/achievements`, `/profile`, `/diagnostic`, `/request-access`
- **Staff:** `/faculty`, `/research`, `/industry`, `/admin`

Protected routes use the React role guard and repeat server-side authorization through Supabase RLS and FastAPI identity checks.

## Local Setup

Requirements:

- Node.js 18 or newer
- npm
- Python 3.11 or 3.12; Python 3.12 is used for Render
- A Supabase project

Copy the root environment template:

```bash
cp .env.example .env
```

Configure the public Supabase and API values for the frontend, and keep backend secrets in the backend environment only.

| Group | Variables |
| --- | --- |
| Frontend | `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL`, `VITE_SITE_URL` |
| Supabase backend | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| AI and retrieval | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROK_API_KEY`, `GROK_MODEL`, `HUGGINGFACE_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS` |
| HTTP and code execution | `ALLOWED_ORIGINS`, `ALLOWED_ORIGIN_REGEX`, `REQUEST_TIMEOUT_SECONDS`, `CODE_EXECUTION_ENABLED`, `CODE_EXECUTION_TIMEOUT_SECONDS`, `CODE_EXECUTION_MEMORY_MB` |

Never expose `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GROK_API_KEY`, or `HUGGINGFACE_API_KEY` through `VITE_*`.

Install and start everything:

```bash
npm install
npm run up
```

The one-command launcher creates `backend/.venv`, installs Python dependencies, and starts the frontend and backend.

Start services manually:

```bash
# Backend
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Frontend
npm install
npm run dev
```

By default, the frontend uses `http://localhost:8080` and the backend uses `http://127.0.0.1:8000`.

- Health: `http://127.0.0.1:8000/api/health`
- API docs: `http://127.0.0.1:8000/docs`
- OpenAPI: `http://127.0.0.1:8000/openapi.json`

## Database Setup

Apply `supabase/migrations/` to the target Supabase project in filename order. The migrations define the core schema, RLS policies, role requests, curriculum seeds, content workflows, achievements, announcements, opportunities, and administrative helpers.

The migration named `20260916090500_eduverse_drop_legacy_tables.sql` is intended for migration from the legacy prototype. Review it before applying it to a database that still depends on those tables.

## Deployment

The repository includes deployment configuration for Vercel and Render:

- `vercel.json` builds the Vite application and rewrites SPA routes to `index.html`.
- `render.yaml` defines the FastAPI web service for Render.
- `backend/.python-version` pins Python 3.12.8.
- `.env.example` separates frontend `VITE_*` variables from backend secrets.

Set public `VITE_*` variables in Vercel and server-only Supabase and AI variables in Render. Point `VITE_API_URL` at the deployed Render `/api` endpoint, for example `https://your-service.onrender.com/api`.

## Scripts

```bash
npm run up             # Setup the Python environment and start frontend + backend
npm run up:check       # Check local setup without starting servers
npm run dev            # Start Vite and generate SEO files first
npm run build          # Create a production frontend build
npm run typecheck      # Run TypeScript project checks
npm run lint           # Run ESLint
npm run verify:lab     # Verify visual lab operations
npm run verify:tracker # Verify DSA tracker datasets and arena problems
npm run verify:cognitive # Verify eight aptitude games across 100 levels
npm run verify         # Run typecheck, lint, and all verification scripts
```

Backend unit tests:

```bash
cd backend
source .venv/bin/activate
python -m unittest discover -s tests -v
```

## Project Layout

```text
.
├── src/
│   ├── pages/                 Route pages
│   ├── components/
│   │   ├── layout/            Application shell and navigation
│   │   ├── learning/          Learning markdown and diagrams
│   │   ├── aptitude/          Cognitive games and placement exams
│   │   ├── practice/          DSA tracker and practice arena
│   │   ├── tutor/             AIVA tutor widget
│   │   └── visual/lab/        Three.js visualisation modules
│   ├── hooks/                 Auth, roles, focus, and learning hooks
│   └── integrations/supabase/  Supabase client integration
├── backend/
│   ├── app/
│   │   ├── routers/           FastAPI API routers
│   │   └── services/          AI, embeddings, decay, and code execution
│   └── tests/                 Backend unit tests
├── supabase/
│   ├── migrations/            Database schema and seed migrations
│   └── functions/             Deno Edge Function fallback
├── scripts/                   Development and verification tools
├── vercel.json
└── render.yaml
```

The concept-decay formula is implemented in the core migration, Deno decay helper, frontend mastery helper, and FastAPI decay service. Keep all copies synchronized when changing it.
