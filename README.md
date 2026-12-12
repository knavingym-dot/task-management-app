# Clearlist — Minimalist Task Management Workspace

Clearlist is a clean, white-background minimalist task management web application with instant workspace access, topic organization (including **Data Structures**, **Java Programming**, **Algorithms**, **System Design**, and **Databases**), List & Board views, shared client/server validation, SQLite persistence, and real-time multi-tab synchronization.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide icons
- **Backend:** Node.js + Express 4 (`server.ts`)
- **Database:** SQLite via Node's built-in `node:sqlite` (`DatabaseSync`) with WAL mode, idempotent migrations, and parameterized queries
- **Validation:** Zod (`src/shared/validation.ts`) shared across client forms and server API routes
- **Real-Time Sync:** Server-Sent Events (`/api/tasks/stream`)

## Project Structure

```text
├── server.ts                      # Express server + Vite dev middleware / static prod serving
├── server/
│   ├── realtime/hub.ts            # SSE broadcast hub for live multi-tab updates
│   ├── routes/tasks.ts            # /api/tasks/* (CRUD, stream, starter seed)
│   └── db/
│       ├── connection.ts          # SQLite connection & pragmas
│       ├── migrations.ts          # Schema migrations
│       ├── migrate.ts             # CLI migration runner
│       ├── starterTasks.ts        # Preloaded Data Structures, Java, & engineering tasks
│       ├── seed.ts                # CLI seed script
│       └── repositories.ts        # Parameterized SQLite task queries
└── src/
    ├── shared/
    │   ├── types.ts               # Shared TypeScript interfaces
    │   └── validation.ts          # Shared Zod validation schemas
    ├── lib/
    │   ├── api.ts                 # Typed fetch wrapper
    │   └── format.ts              # Date, status, and priority formatters
    └── components/
        ├── Dashboard.tsx          # Responsive workspace, quick-add bar, filters, sorting
        ├── TaskRow.tsx            # List view row with completion toggle & inline status
        ├── TaskBoard.tsx          # 3-column Board view (To Do / In Progress / Completed)
        ├── TaskFormModal.tsx      # Create / Edit task modal with topic & due date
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

- `PORT` — HTTP server port (defaults to `3000`)
- `DATABASE_PATH` — Path to the SQLite database file (defaults to `./data/clearlist.db`)

### 4. Initialize Database & Seed Starter Tasks

Migrations and initial curated starter tasks (**Data Structures**, **Java Programming**, **Algorithms**, **System Design**, **Databases**) run automatically on first startup, or can be invoked manually:

```bash
npm run db:migrate
npm run db:seed
```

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
