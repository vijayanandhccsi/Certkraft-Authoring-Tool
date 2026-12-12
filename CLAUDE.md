# CLAUDE.md

## Project Summary

**CertKraft Authoring Tool** (CertKraft Studio) is a web-based e-learning authoring tool supporting both interactive slide-based video lessons and block-based scrolling content pages, backed by a unified JSON course model. See `docs/preview-app-features-and-implementation-plan.md` for product scope and `docs/design.md` for visual rules.

## Stack

- **Monorepo**: `pnpm` workspaces (`apps/*`, `packages/*`)
- **Frontend (`apps/web`)**: React 19, Vite, TypeScript (`strict`), Tailwind CSS v4 (`@theme` tokens in `src/styles/tokens.css`), `lucide-react`, Inter + JetBrains Mono (Google Fonts)
- **Blocks (`packages/blocks`)**: Shared Zod v4 block schemas, defaults, learner renderers (with Tailwind container queries `@container`), and editor forms for all content blocks
- **Slides (`packages/slides`)**: Shared Zod v4 slide & object schemas (`1280 × 720` stage), defaults, renderers, media validation helpers, and properties forms for interactive slide lessons
- **Backend (`apps/api`)**: Node 22+, Express 5, TypeScript (`strict`), `zod` v4 (schemas in `apps/api/src/schemas/`), `multer` uploads, `bcrypt` (cost 12)
- **Database**: MySQL 8 with Prisma ORM (`prisma/schema.prisma`)
- **Tooling & Tests**: ESLint, Prettier, Vitest with V8 coverage (`@vitest/coverage-v8`), `vitest-axe` + `axe-core` (Web/Blocks: `@testing-library/react`; API: `supertest`)

## Folder Structure

```text
certkraft-authoring/
├── apps/
│   ├── api/
│   │   └── src/
│   │       ├── auth/        # Crypto, cleanup, session middleware, rate limiter
│   │       ├── media/       # Storage, magic-byte validation, ffprobe helper
│   │       ├── middleware/  # Central error-handler middleware
│   │       ├── routes/      # Modular Express routers (health, auth, courses, lessons, media)
│   │       ├── schemas/     # Zod input & validation error formatters
│   │       ├── scripts/     # CLI utilities (create-user, seed, media-backfill)
│   │       └── test/        # Shared stateful transactional mock DB helpers
│   └── web/
│       └── src/
│           ├── auth/        # Auth context and provider
│           ├── components/  # UI dialogs, outline panel, ribbon, overlay, media library
│           ├── hooks/       # Editor state hooks (useCourse, useLessonContent, useAutosave, useUndoRedo)
│           ├── lib/         # API response guards, formatting, router utilities
│           ├── pages/       # Route pages (LoginPage, HomePage, CourseEditorPage, MediaPage)
│           ├── styles/      # tokens.css (@theme tokens)
│           └── test/        # Shared render helpers, mock fixtures, and axe runner
├── packages/
│   ├── blocks/
│   │   └── src/
│   │       ├── blocks/      # One file per block type (schema, default, render, editor form)
│   │       ├── index.ts     # Public block exports
│   │       ├── inline-format.tsx
│   │       ├── page-schema.ts
│   │       └── types.ts
│   └── slides/
│       └── src/
│           ├── objects/     # One file per slide object type (text, shape, image, button)
│           ├── index.ts     # Public slide exports
│           ├── inline-format.tsx
│           ├── slide-schema.ts
│           └── types.ts
├── docs/                    # Product plan and design.md specification
├── prisma/                  # Prisma schema and migrations
├── docker/                  # Docker init scripts (MySQL shadow DB grants)
├── docker-compose.yml       # Local MySQL 8 container
├── .env.example             # Environment variable template (never commit .env)
├── package.json             # Root scripts and lint/tooling devDependencies
└── pnpm-workspace.yaml      # pnpm workspace definition
```

## Commands

- `pnpm dev` — Run `apps/web` and `apps/api` concurrently
- `pnpm dev:lan` — Run `apps/web` (`0.0.0.0:5173`) + `apps/api` and print LAN URLs
- `pnpm build` — Build all packages and apps
- `pnpm typecheck` — Typecheck all packages and apps (`tsc --noEmit`)
- `pnpm lint` — Run ESLint and Prettier check across the repo
- `pnpm test` — Run Vitest suites with V8 coverage across all packages and apps
- `pnpm db:migrate` — Run `prisma migrate dev`
- `pnpm db:studio` — Launch Prisma Studio
- `pnpm db:generate` — Generate Prisma Client
- `pnpm db:seed` — Seed 6 sample courses for the first admin user (dev only)
- `pnpm create-user` — Create a user interactively in the terminal
- `pnpm media:backfill` — Backfill missing media durations using `ffprobe`

## Rules

1. **Design tokens only**: Use tokens from `docs/design.md` (defined in `apps/web/src/styles/tokens.css`) exclusively. Do not hard-code hex colours, pixel sizes, or radii inside components. Use `@container` queries inside shared blocks so Preview device widths render accurately.
2. **Lucide icons only**: Use `lucide-react` icons exclusively. Never use emojis or other icon libraries as UI icons.
3. **Strict TypeScript, no `any`**: Keep `strict: true` enabled across all projects and never use `any` (enforced by ESLint `@typescript-eslint/no-explicit-any`).
4. **Verify before completion**: Always run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` and confirm all pass before reporting any task as done.
5. **Ask before adding dependencies**: Ask the user before installing any new npm package or external dependency.
6. **One step at a time**: Follow the implementation plan incrementally; implement only the requested step without jumping ahead.

## Testing Rules

1. **Focused test files per feature**: Add tests alongside or per feature/screen/router (`apps/api/src/routes/*.test.ts`, co-located `*.test.tsx` in `apps/web/src/`, and `packages/blocks/src/*.test.tsx`) rather than growing a single monolithic test file.
2. **Shared test helpers**: Put reusable mock DB helpers in `apps/api/src/test/` and web render/fixture/fetch helpers in `apps/web/src/test/`.
3. **Coverage thresholds**: `pnpm test` runs Vitest with `@vitest/coverage-v8` (`thresholds.lines`). Coverage must not drop below package minimums (`80%` lines for `apps/api`, `packages/blocks`, and `packages/slides`; `70%` lines for `apps/web`).
4. **Accessibility checks**: Maintain automated `vitest-axe` checks across every block type and major screen (login, home, new-course dialog, editor, media library, preview) and fail on serious or critical accessibility violations.

## API Error Format

1. **Validation & client errors (`400`)**: Return `{ error: "<plain English message>", fields?: { "<field>": "<message>" } }`. Route handlers and Zod validation pass through `formatZodError` and the central `errorHandler` middleware (`apps/api/src/middleware/error-handler.ts`), which also converts malformed JSON bodies (`SyntaxError`) into `400 { error: "Invalid JSON request body." }`.
2. **Unexpected server errors (`500`)**: Log the real error on the server in `errorHandler` and return `{ error: "Internal server error." }` — never send stack traces or internal details to clients.

## Auth Rules

1. **No public sign-up**: Users are provisioned solely via `pnpm create-user` (`admin` or `author`).
2. **Session storage**: Generate 32 random bytes per session (`rawToken`), set it in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production, 30-day maxAge), and store only `SHA-256(rawToken)` as `Session.id` in MySQL. Clean up expired sessions on startup and daily.
3. **Password hashing**: Always use `bcrypt` with cost factor `12` (`BCRYPT_COST = 12`). Never return `passwordHash` in any API response.
4. **Uniform login error & rate limit**: Always return `"Invalid email or password"` (HTTP `401`) for both unknown emails and wrong passwords. Rate-limit failed logins to 5 attempts per `email + IP` per 15 minutes (`429`).
5. **Default-deny API**: `requireAuth` protects every `/api/*` route except `GET /api/health` and `POST /api/auth/login`.
6. **Safe client redirects**: Signed-out routes redirect to `/login?next=<path>`. After sign-in, only redirect to `next` if it passes `isSafeInAppPath` (same-origin relative path, not `//`, not `/login`); otherwise redirect to `/`.
