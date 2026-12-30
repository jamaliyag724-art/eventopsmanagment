# Utsav public website polish
- [x] Add consistent public-page transitions, scroll reveals, warm patterned backgrounds, and refined hover states.
- [x] Preserve reduced-motion accessibility and keep the dashboard and Admin Panel unchanged.
- [x] Run TypeScript checks and verify the production build diagnostics.

# Utsav performance and task reliability
- [x] Reduce redundant Better Auth session calls and block duplicate auth submissions without weakening server checks.
- [x] Cache organization-scoped Overview, Events, and Planning data; lazy-load the heavier workspace modules and group overview counts in fewer database calls.
- [x] Share the same organization/user-scoped Events query between Events and Planning after confirming the event appears in the same workspace.
- [ ] Verify real login, signup, logout, task CRUD, and refresh persistence when the preview auth/database endpoint is available; `/api/auth/get-session` currently returns HTTP 500.
- [x] Run the relevant tests, TypeScript checks, and production build; report the remaining verification limitation.
