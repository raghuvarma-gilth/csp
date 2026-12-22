# Database Setup & Admin Portal Fix

## 🔴 Critical Issues Found

### 1. **Invalid Supabase Service Role Key**
Your `backend/.env` has a placeholder key that Supabase rejects.

### 2. **Industry Expert Role Cannot Be Requested**
Database constraint only allowed `faculty` and `research_expert`, but NOT `industry_expert`.

---

## ✅ Quick Fix (3 Steps)

### Step 1: Fix Database Constraint

**Option A: Quick SQL Fix (Recommended)**

1. Go to Supabase SQL Editor:
   ```
   https://supabase.com/dashboard/project/hhzbofpaomaxwsdwnwjr/editor
   ```

2. Copy and paste the entire `SETUP_DATABASE.sql` file from project root

3. Click "RUN" or press Ctrl+Enter

4. At the bottom, uncomment and edit:
   ```sql
   SELECT * FROM public.create_admin_user('your-email@example.com');
   ```

5. Run again to create your admin user

**Option B: Apply Migrations**

```bash
supabase link --project-ref hhzbofpaomaxwsdwnwjr
supabase db push
```

---

### Step 2: Update Backend Service Role Key

1. Get real key from: https://supabase.com/dashboard/project/hhzbofpaomaxwsdwnwjr/settings/api

2. Edit `backend/.env` line 25:
   ```bash
   SUPABASE_SERVICE_ROLE_KEY="<paste-your-real-key-here>"
   ```

---

### Step 3: Start Backend Server

```bash
cd backend
.venv\Scripts\activate  # Windows
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

---

## ✅ Verify It Works

1. **Backend health:** http://localhost:8000/health
2. **Login as admin:** http://localhost:5173/admin
3. **Submit test request:** http://localhost:5173/request-access

---

See full instructions below for detailed troubleshooting.
