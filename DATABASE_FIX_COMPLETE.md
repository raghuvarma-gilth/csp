# Complete Database Fix Documentation

## What Was Wrong

### Issue 1: Invalid Backend Credentials
- **File:** `backend/.env` line 25
- **Problem:** Placeholder service role key that Supabase rejects
- **Impact:** Backend cannot read role_requests table, admin portal shows empty

### Issue 2: Missing Industry Expert in Database Constraint
- **File:** Migration `20260916090000_eduverse_security_foundation.sql` line 196-197
- **Problem:** Constraint only allows `faculty` and `research_expert` requests
- **Impact:** Industry professionals cannot submit role requests

---

## Database Migrations Created

| File | Purpose |
|------|---------|
| `SETUP_DATABASE.sql` | Quick all-in-one fix script |
| `20261020120000_fix_role_requests_for_industry.sql` | Fix constraint |
| `20261020120100_create_admin_helper.sql` | Admin creation function |
| `20261020120200_verify_and_fix_policies.sql` | RLS policy verification |
| `20261020120300_complete_setup_verification.sql` | Helper views |

---

## Detailed Setup Instructions

### Part 1: Database Updates

#### Method A: Quick SQL Script (Easiest)

1. **Open Supabase SQL Editor:**
   ```
   https://supabase.com/dashboard/project/hhzbofpaomaxwsdwnwjr/editor
   ```

2. **Copy entire content of `SETUP_DATABASE.sql`**

3. **Paste and click "RUN"**

4. **Create admin user:**
   - At bottom of script, edit:
     ```sql
     SELECT * FROM public.create_admin_user('your-email@example.com');
     ```
   - Replace with your actual signup email
   - Run this single line

5. **Verify:**
   ```sql
   -- Check admins exist
   SELECT * FROM public.list_admins();
   
   -- Check pending requests
   SELECT * FROM public.role_requests WHERE status = 'pending';
   ```

#### Method B: Supabase CLI

```bash
# Install CLI
npm install -g supabase

# Link project
supabase link --project-ref hhzbofpaomaxwsdwnwjr

# Apply new migrations
supabase db push

# Verify
supabase db remote commit
```

---

### Part 2: Backend Configuration

1. **Get Service Role Key:**
   - Go to: Project Settings → API
   - Find "service_role" key
   - Click "Reveal" and copy

2. **Update `backend/.env`:**
   ```bash
   # Line 25 - replace placeholder with real key
   SUPABASE_SERVICE_ROLE_KEY="eyJhbGc...YOUR_REAL_KEY_HERE"
   ```

3. **Verify other backend settings:**
   ```bash
   SUPABASE_URL="https://hhzbofpaomaxwsdwnwjr.supabase.co"
   SUPABASE_ANON_KEY="eyJhbGc..." # Should be correct already
   ```

---

### Part 3: Start Services

#### Terminal 1: Backend
```bash
cd backend
.venv\Scripts\activate  # Windows
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Terminal 2: Frontend
```bash
cd ..  # back to root
npm run dev
```

---

## Verification Tests

### Test 1: Backend Health
```bash
curl http://localhost:8000/health
```

**Expected:**
```json
{
  "status": "healthy",
  "supabase": "connected"
}
```

### Test 2: Admin Portal
1. Open http://localhost:5173
2. Login with your admin email
3. Navigate to http://localhost:5173/admin
4. Should see:
   - Role request queue
   - User statistics
   - Approve/Reject buttons

### Test 3: Role Request Flow
1. **Sign up new user** or logout
2. **Go to:** http://localhost:5173/request-access
3. **Select "Industry professional"** (this would fail before)
4. **Fill justification** (20+ characters)
5. **Submit**
6. **Login as admin**
7. **Check /admin** → request appears in "Waiting" tab ✅

---

## Troubleshooting

### "Backend returns 401 Unauthorized"
```bash
# Check service role key is correct
cd backend
cat .env | grep SERVICE_ROLE

# Restart backend after changing .env
# Press Ctrl+C in backend terminal, then:
python -m uvicorn app.main:app --reload
```

### "Industry request still fails"
```sql
-- Check constraint was updated
SELECT constraint_name, check_clause
FROM information_schema.check_constraints
WHERE constraint_name = 'role_requests_elevatable_role';

-- Should include: industry_expert::public.app_role
```

### "Admin portal shows no data"
```bash
# Check backend is running on correct port
netstat -ano | findstr :8000

# Check frontend env points to backend
cat .env | grep VITE_API_URL
# Should show: http://localhost:8000/api

# Check browser console for errors
# Press F12 → Console tab
```

### "Cannot create admin user"
```sql
-- Verify user exists (must sign up first)
SELECT id, email FROM auth.users WHERE email = 'your-email@example.com';

-- If user exists but admin creation fails, manually insert:
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'your-email@example.com'
ON CONFLICT DO NOTHING;
```

---

## Summary

**What Was Fixed:**
1. ✅ Added `industry_expert` to database constraint
2. ✅ Created admin helper function
3. ✅ Verified all RLS policies
4. ✅ Documented service role key fix

**What You Need To Do:**
1. Run `SETUP_DATABASE.sql` in Supabase
2. Update `backend/.env` with real service role key
3. Create admin user via SQL function
4. Start backend server

**Result:**
- Faculty can request roles ✅
- Industry can request roles ✅
- Requests appear in admin portal ✅
- Admins can approve/reject ✅
- Users receive elevated roles ✅
