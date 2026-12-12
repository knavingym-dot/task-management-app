# Clearlist — Full-Stack Task Management Application

Clearlist is a clean, minimalist full-stack task management web application with private user accounts, server-enforced authorization, shared client/server validation, SQLite persistence, and real-time multi-tab synchronization.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide icons
- **Backend:** Node.js + Express 4 (`server.ts`)
- **Database:** SQLite via Node's built-in `node:sqlite` (`DatabaseSync`) with WAL mode, foreign keys, idempotent migrations, and parameterized queries
- **Validation:** Zod (`src/shared/validation.ts`) shared across client forms and server API routes
- **Authentication & Security:**
  - `scrypt` password hashing with per-user 16-byte random salt and constant-time verification
  - HMAC-SHA256 signed session tokens stored in `HttpOnly` cookies (with `Secure`, `SameSite=None`, and `Partitioned` on HTTPS, plus origin/CSRF header checks on mutating requests)
  - Strict server-side ownership checks (`WHERE id = ? AND user_id = ?`) on every task endpoint
- **Real-Time Sync:** Server-Sent Events (`/api/tasks/stream`) scoped per authenticated user

## Project Structure

```text
├── server.ts                      # Express server + Vite dev middleware / static prod serving
├── server/
│   ├── auth/session.ts            # Signed session tokens & cookie helpers
│   ├── middleware/auth.ts         # Session & CSRF verification middleware
│   ├── realtime/hub.ts            # User-scoped SSE broadcast hub
│   ├── routes/
│   │   ├── auth.ts                # /api/auth/* (signup, signin, signout, me)
│   │   └── tasks.ts               # /api/tasks/* (CRUD, stream, starter seed)
│   └── db/
│       ├── connection.ts          # SQLite connection & pragmas
│       ├── migrations.ts          # Schema migrations
│       ├── migrate.ts             # CLI migration runner
│       ├── securityAndSeeds.ts    # Password hashing & sample task templates
│       ├── seed.ts                # CLI seed script
│       └── repositories.ts        # Parameterized user & task queries
└── src/
    ├── shared/
    │   ├── types.ts               # Shared TypeScript interfaces
    │   └── validation.ts          # Shared Zod validation schemas
    ├── lib/
    │   ├── api.ts                 # Typed fetch wrapper
    │   └── format.ts              # Date, status, and priority formatters
    └── components/
        ├── AuthView.tsx           # Sign In / Create Account interface
        ├── Dashboard.tsx          # Responsive workspace, filters, sorting, SSE sync
        ├── TaskRow.tsx            # Task list row with completion toggle & actions
        ├── TaskFormModal.tsx      # Create / Edit task modal
        └── DeleteConfirmModal.tsx # Confirmation dialog before task deletion
```

## Setup & Running Locally

### 1. Prerequisites

- **Node.js 22.13+** (for built-in `node:sqlite` support)
- **npm 10+**

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and adjust values as needed:

```bash
cp .env.example .env
```

Environment variables:

- `PORT` — HTTP server port (defaults to `3000`)
- `DATABASE_PATH` — Path to the SQLite database file (defaults to `./data/clearlist.db`)
- `SESSION_SECRET` — Optional HMAC signing secret for session tokens (recommended in production; falls back to an ephemeral in-memory key if unset)

### 4. Initialize the Database & Optional Seed Data

Migrations also run automatically on server startup, or you can run them explicitly:

```bash
npm run db:migrate
```

To populate a sample demo account (`alex@clearlist.app` / `DemoPass123!`) with realistic starter tasks:

```bash
npm run db:seed
```

*(You can also sign up directly in the browser and click **Load sample tasks** from the empty dashboard.)*

### 5. Run the Application

**Development mode** (Express API + Vite middleware on port 3000):

```bash
npm run dev
```

**Production build & start:**

```bash
npm run build
NODE_ENV=production npm start
```

Open `http://localhost:3000` in your browser.
