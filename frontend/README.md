# SCMS frontend

Next.js (App Router) + TypeScript + Tailwind CSS.

```bash
npm install
cp .env.example .env.local   # BACKEND_URL points at the Express API
npm run dev                  # http://localhost:3000
npm run build                # production build
npm test                     # Vitest + Testing Library
npm run lint
```

- `src/app/(app)/` pages for logged-in users; `src/app/admin/` admin pages.
- `src/proxy.ts` redirects visitors without a login cookie to `/login`.
  The Express API still checks the token and role on every request.
- `src/lib/api.ts` calls `/api/*`, which `next.config.ts` forwards to `BACKEND_URL`.
