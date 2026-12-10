# Cornerstore

An online shop: an Express API with Prisma and PostgreSQL, a React admin and shop (Vite), a Next.js storefront and a Flutter app.

## Folders
- apps/api: the API. Routes, controllers and services are separate files.
- apps/web: the React app. apps/storefront: Next.js. apps/mobile: Flutter.

## Commands
- API: cd apps/api && npm run dev
- Web: cd apps/web && npm run dev, npm run lint, npm run typecheck
- Migrations: cd apps/api && npx prisma migrate dev --name <name>

## Rules
- Money is whole cents everywhere. Never floats: rounding errors become wrong totals.
- Errors: throw HttpError; the client always gets { error: { code, message } }.
- Validate input with our validate middleware and a Zod schema in src/schemas.
- Products leave the API through toPublicProduct, so internal columns stay private.
- ES modules only: import, never require.
- Every query for a signed-in customer is scoped to req.user.id.
- No secrets in code, logs or this file. They live in .env.
- Web: shared state in Zustand, styles with Tailwind and our tokens, ui/Field and ui/Button.

## Read first
- apps/api/docs/api.md for every endpoint, apps/api/docs/errors.md for error codes.

## Ask before you
- add a package, change the schema, or edit a migration that's already committed.
- run anything that deletes data.
