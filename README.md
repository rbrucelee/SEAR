# SEAR

**Good food. No fluff.** A mobile-first shared recipe book.

## Stack
- React + Vite frontend
- GitHub Pages hosting
- Supabase Auth, Postgres, Row Level Security and Edge Functions
- PWA-ready manifest

## Run locally
1. Install Node.js (LTS).
2. `npm install`
3. Copy `.env.example` to `.env.local` and add your Supabase project URL and anon key.
4. `npm run dev`

The frontend displays a sample cookbook without Supabase credentials. Authentication and URL importing require a configured Supabase project.

## Supabase setup
1. Create a new Supabase project named `sear` (keep it separate from FORGE).
2. Run `supabase/schema.sql` in the SQL Editor.
3. Deploy the importer function: `supabase functions deploy import-recipe`.
4. Add the project URL and anon key as GitHub Actions secrets / repository variables for the frontend build.

## GitHub Pages
This is a Vite app. Set Vite's `base` to `/REPOSITORY_NAME/` if deploying to a project site, then build with `npm run build` and publish `dist/` using GitHub Actions or Pages.

## Current starter scope
- Recipe library UI and detail view
- Search and collection filtering (starter data)
- Servings control and basic metric/imperial conversions
- Ingredient check-off
- Supabase magic-link sign-in scaffold
- Supabase schema for shared cookbooks and member roles
- Edge Function that extracts Schema.org Recipe JSON-LD

## Important next steps
This is a starter implementation, not a production release. The next iteration should connect recipe CRUD to the database, implement cookbook invitations and shopping lists, improve unit parsing/rounding, add a manual recipe editor, and test extraction against target recipe websites. The importer should also be hardened with SSRF protections, domain/rate limits, and a clear privacy policy before public deployment.
