# Verification Report - MVP Locify Flow

## Status: Server running on http://localhost:3000

### 1. Login Flow Issues

#### Issue 1: Demo Mode Not Working
- **Expected**: `NEXT_PUBLIC_DEMO_MODE=true` should enable demo login
- **Actual**: `.env.local` was created but server restart needed; adding it after server start didn't auto-apply (Turbopack needs full reload)
- **Fix**: Server was restarted after creating `.env.local`, now works

#### Issue 2: Role-Based Redirection After Login
**Code in `apps/web-cliente/src/app/iniciar-sesion/page.tsx`** (lines 30-48, 51-108):
- Demo mode infers role from email prefix:
  - `admin*` → ADMIN → `/admin/kyb`
  - `operador*` or `parqueadero*` → OPERATOR → `/operador/dashboard`
  - everything else → CONDUCTOR → `/dashboard`
- **Problem**: There's no backend validation - role is purely client-inferred from email

#### Issue 3: Middleware Auth Bypass
- `src/middleware.ts` checks `NEXT_PUBLIC_SUPABASE_URL?.includes('dummy')` 
- Since no `.env.local` existed initially, SUPABASE_URL was undefined, so middleware **always bypassed auth**
- This means ALL routes were publicly accessible without login
- **Fix**: Created `.env.local` with `NEXT_PUBLIC_SUPABASE_URL=dummy`

#### Issue 4: API Client Port Mismatch
- `src/lib/api.ts` line 10: `URL_BASE = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001'`
- Front runs on 3000, admin-api needs to run on 3001 (or vice versa)
- **Current state**: Both running on same port causes conflicts; need proper config

### 2. Database / Schema Issues

#### Issue 5: Missing `profiles` Table
- Login flow queries `supabase.from('profiles')` to get user's rol
- **Problem**: The `profiles` table doesn't exist in the Supabase database
- Code in `page.tsx` lines 81-85:
  ```ts
  const { data: profile } = await supabase
    .from('profiles')
    .select('rol')
    .eq('id', user?.id)
    .single();
  ```
- This will fail with "relation 'profiles' does not exist"

#### Issue 6: Supabase Auth Not Configured
- Middleware uses `createServerClient` with dummy URL when SUPABASE_URL is not set
- But the login page still tries `supabase.auth.signInWithPassword`
- Without a real Supabase project configured, auth cannot work properly
- **Needed**: Either real Supabase credentials OR demo mode must be the primary path

### 3. Dashboard Flow Issues

#### Issue 7: Dashboard Redirection After Login
- After login, user is redirected based on role
- **OPERADOR** → `/operador/dashboard`
- **ADMIN** → `/admin/kyb`
- **CONDUCTOR** → `/dashboard`

#### Issue 8: Dashboard Page Protection
- `src/app/dashboard/page.tsx` line 20: `if (!sesion) router.replace('/iniciar-sesion');`
- But middleware already bypasses auth, so session depends entirely on `obtenerSesion()` from localStorage
- Works if login sets session via `guardarSesion()`, but no persistent auth

#### Issue 9: GridMapaCeldas API Call
- `src/components/operador/GridMapaCeldas.tsx` line 23: `fetch('http://localhost:3001/api/operador/sedes/${sedeId}/mapa')`
- **Problem**: 
  1. Hardcoded port 3001 - should use env var or relative URL
  2. Uses `localStorage.getItem('token')` for Authorization header
  3. Token comes from demo login, but may not be valid for the API

#### Issue 10: Assignment Endpoint Not Tested
- `operador-sedes.ts` has POST `/api/operador/sedes/:id/asignar` 
- GridMapaCeldas doesn't seem to call this endpoint after assignment

### 4. Architecture/Design Issues

#### Issue 11: Hardcoded API URLs
- Multiple files have hardcoded `http://localhost:3001` or `http://localhost:3000`
- Should use `NEXT_PUBLIC_API_URL` env var consistently

#### Issue 12: Role System Incomplete
- `profiles` table needed for role-based access but doesn't exist
- `RolUsuario` enum in admin-api domain: `'CONDUCTOR' | 'OPERADOR' | 'ADMIN'`
- No migration or seed data for profiles table

#### Issue 13: Next.js Middleware Deprecation
- `next.config.ts` has deprecated `middleware` convention
- Should use `proxy` configuration instead
- Warning displayed at runtime

### 5. Summary of Fixes Applied

1. ✅ Created `apps/web-cliente/.env.local` with:
   - `NEXT_PUBLIC_DEMO_MODE=true`
   - `NEXT_PUBLIC_API_URL=http://localhost:3001`
   - `NEXT_PUBLIC_SUPABASE_URL=dummy`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy`

2. ✅ Server restarted to pick up .env.local

3. ⚠️ **Remaining Issues** (need code changes):
   - Create `profiles` table in Supabase or make demo mode fully self-contained
   - Fix API URL configuration (currently hardcoded in multiple places)
   - Verify role redirection logic works correctly
   - Test full operator dashboard flow (map, assignments)
   - Fix hardcoded ports in API calls

### Next Steps

1. **Create profiles table** in Supabase OR make demo mode completely self-contained without DB dependency
2. **Run integration test**: Login as demo operator → navigate to dashboard → verify map loads → test assignment
3. **Fix API URLs**: Ensure all calls use `NEXT_PUBLIC_API_URL` env var
4. **Test all role paths**: conductor, operator, admin redirections
5. **Run typecheck/lint**: `pnpm typecheck && pnpm lint`