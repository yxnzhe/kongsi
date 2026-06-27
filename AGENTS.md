# Kongsi - Project Notes

## Build & Verification

```bash
npm run build    # TypeScript check + Vite production build
npm run dev      # Development server on port 5173
npm run lint     # Run oxlint
npm run format   # Run prettier
```

## Architecture

- Feature-based organization under `src/features/`
- All Supabase calls go through `src/services/` — never query Supabase directly in components
- UI components in `src/components/ui/` — reusable primitives
- Zustand stores in `src/stores/` — auth state, UI state
- TanStack Query for server state — caching, invalidation, optimistic updates
- React Router v7 with lazy loading for all route pages
- Zod v4 for form validation (import from `zod/v4`)
- TypeScript 6 with `verbatimModuleSyntax: true` — use `import type` for type-only imports

## Environment

- Requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`
- Database schema in `supabase/migrations/001_initial_schema.sql`
