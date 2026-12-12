# CertKraft Authoring Tool

Web-based e-learning authoring application (React 19 + Express + MySQL 8 + Prisma) in a `pnpm` monorepo.

## Prerequisites

- **Node.js** >= 22
- **pnpm** >= 10 (currently `12.29.0`)
- **Docker** with Docker Compose

## Setup

1. **Install dependencies**

   ```bash
   pnpm install
   ```

2. **Configure environment variables**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` with your local MySQL credentials if needed (never commit `.env`).

3. **Start MySQL 8 with Docker**

   ```bash
   docker compose up -d
   ```

4. **Run database migrations**

   ```bash
   pnpm db:migrate
   ```

5. **Create the first user (and optional sample courses)**

   There is no public sign-up. Create an `admin` or `author` account interactively in the terminal:

   ```bash
   pnpm create-user
   ```

   The script prompts for email, name, password (minimum 8 characters), and role (`admin` or `author`).

   To populate 6 sample courses for the first `admin` user in development:

   ```bash
   pnpm db:seed
   ```

6. **Run the development servers (web + api)**

   ```bash
   pnpm dev
   ```

   - Web UI: `http://127.0.0.1:5173` (proxies `/api/*` to `http://127.0.0.1:4000`)
   - API health: `http://127.0.0.1:4000/api/health`

   **Optional (`ffprobe` for video/audio durations):**

   Install FFmpeg (`ffprobe`) on Ubuntu/Debian so uploaded video and audio files automatically record `durationSec`:

   ```bash
   sudo apt install ffmpeg
   ```

   After installing `ffmpeg`, backfill durations for existing media items where `durationSec` is `null`:

   ```bash
   pnpm media:backfill
   ```

   To open the app from another machine on your LAN:

   ```bash
   pnpm dev:lan
   ```

   - Find the VM IP address with `hostname -I` and open `http://<VM-IP>:5173`.
   - The API stays bound to `127.0.0.1:4000` and is reached only through the Vite `/api` proxy.
   - If your firewall blocks port `5173`, allow it with:

     ```bash
     sudo ufw allow 5173/tcp
     ```

## Common Commands

- `pnpm dev` — Start `apps/web` and `apps/api` concurrently
- `pnpm dev:lan` — Start dev servers and print LAN URLs (`http://<VM-IP>:5173`)
- `pnpm build` — Build all workspaces
- `pnpm typecheck` — Run TypeScript type checking across all workspaces
- `pnpm lint` — Run ESLint and Prettier checks
- `pnpm test` — Run Vitest suites across all workspaces
- `pnpm db:migrate` — Apply Prisma migrations in development
- `pnpm db:studio` — Open Prisma Studio
- `pnpm db:generate` — Regenerate Prisma Client
- `pnpm db:seed` — Seed 6 sample courses for the first admin user (dev only)
- `pnpm create-user` — Create a new user interactively (`admin` or `author`)
- `pnpm media:backfill` — Probe and save `durationSec` for existing video/audio files using `ffprobe`
