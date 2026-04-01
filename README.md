# Traceable To-Do App

A full-stack observability-first To-Do application demonstrating **end-to-end async span tracing** across an HTTP request, NeonDB query, Cloudflare Queue producer, and Queue consumer — all visible as a linked trace waterfall in Better Stack.

**Stack:** Hono + Cloudflare Workers + Cloudflare Queues + NeonDB + React + Vite + Tailwind + Better Stack (Logs + Tracing + Uptime)

---

## Quick Start

### Prerequisites
- [pnpm](https://pnpm.io) ≥ 9
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) — `pnpm add -g wrangler`
- Node.js ≥ 20

### Install
```bash
pnpm install
```

### Set up environment variables

```bash
cp backend/.env.example backend/.dev.vars
cp frontend/.env.example frontend/.env.local
```

Fill in `backend/.dev.vars`:
```env
DATABASE_URL=          # NeonDB connection string (see setup below)
JWT_SECRET=            # Any random secret: openssl rand -hex 32
BETTER_STACK_SOURCE_TOKEN=  # From Better Stack → Logs → Sources
OTEL_EXPORTER_OTLP_ENDPOINT=https://otel.better-stack.com
OTEL_SERVICE_NAME=traceable-todo-api
```

Fill in `frontend/.env.local`:
```env
VITE_API_URL=http://localhost:8787
```

### Run locally
```bash
# Terminal 1 — Backend (Cloudflare Workers via Wrangler)
pnpm dev:backend

# Terminal 2 — Frontend (Vite dev server)
pnpm dev:frontend
```

- Frontend: http://localhost:5173
- Backend:  http://localhost:8787
- Health:   http://localhost:8787/health

---

## External Services Setup

### 1. NeonDB (PostgreSQL database)
1. Sign up at https://neon.tech → **Create project** → **Create database**
2. Copy the **connection string** (postgres://...) → paste into `DATABASE_URL`
3. Run database migrations:
   ```bash
   cd backend && pnpm db:generate && pnpm db:migrate
   ```
4. Seed demo accounts:
   ```bash
   cd backend && pnpm db:seed
   ```

### 2. Better Stack (Logs + Tracing)
1. Sign up at https://betterstack.com
2. **Logs:** Go to **Logs → Sources → Create source** → Copy the **Source token** → paste into `BETTER_STACK_SOURCE_TOKEN`
3. **Tracing:** Go to **Tracing** → get your OTLP endpoint URL → paste into `OTEL_EXPORTER_OTLP_ENDPOINT`
4. **Uptime:** Go to **Uptime → Create monitor** → set URL to `https://your-worker.workers.dev/health`

### 3. Cloudflare Workers + Queues
1. Log in: `wrangler login`
2. Create the queue:
   ```bash
   wrangler queues create task-queue
   ```
3. Deploy:
   ```bash
   pnpm deploy:backend
   ```

### 4. Vercel (Frontend deployment)
1. Push this repo to GitHub
2. Import in [Vercel](https://vercel.com) → set **Root Directory** to `frontend/`
3. Add environment variable: `VITE_API_URL=https://your-worker.workers.dev`
4. Deploy
x
---

## Demo Accounts

After running `pnpm db:seed`, these accounts are available:

| Email | Password |
|---|---|
| `demo@traceable.app` | `demo1234` |
| `admin@traceable.app` | `admin1234` |

The login page has a **"Use demo credentials"** button that prefills these.

---

## Running Tests

```bash
# Unit tests (service layer)
pnpm test

# API smoke tests (requires backend running on :8787)
bash backend/tests/smoke/api.sh
```

---

## Observability Guide

### What is a trace?
A trace is the complete journey of a single request through your system — from the HTTP call, through the database, into the queue, and through the async consumer. Each step is a **span**.

### What is a span?
A span is one unit of work within a trace. It has a name, start time, duration, and key-value attributes. Spans nest (parent → child) to show causality.

### How async queue tracing works in this app

When you call `POST /api/tasks`:

```
1. HTTP handler creates the root span
2. db.insert creates a child span
3. queue.send creates a child span
   └─ active trace context is serialized into the queue message body
4. HTTP 201 response returns ← root span ends here

   ... later, in a separate Worker invocation ...

5. Queue consumer extracts trace context from the message body
6. Restores it as the parent context
7. queue.consume span created ← appears as a child of step 1 in Better Stack
```

This gives you a **complete async waterfall** in Better Stack even though the consumer ran in a different execution context.

### How logs connect to traces

Every log line emitted via `createLogger()` is enriched with the active `traceId` and `spanId`. In Better Stack:

1. Open **Logs** → find a log line → click its `traceId`
2. Jump directly to the matching trace in **Tracing**
3. Use the span timeline to identify slow DB queries or failed queue jobs

### Endpoints monitored by Better Stack Uptime

| Endpoint | Purpose |
|---|---|
| `GET /health` | Returns `{ status: "ok", timestamp, service }` — uptime check |

---

## Project Structure

```
/
├── packages/shared/        TypeScript types shared between frontend and backend
├── frontend/               React + Vite + Tailwind CSS
│   └── src/
│       ├── components/     TaskCard, TaskModal, Badge, Header
│       ├── pages/          LoginPage, RegisterPage, TasksPage
│       ├── context/        AuthContext, TaskContext
│       └── services/       api.ts (typed fetch wrapper)
└── backend/                Hono + Cloudflare Workers
    └── src/
        ├── observability/  OTel config, structured logger, metrics helpers
        ├── services/       AuthService, TasksService, queue consumer
        ├── controllers/    Request parsing → service calls
        ├── routes/         Hono route definitions
        ├── models/         Drizzle ORM schema
        ├── middlewares/    JWT auth, global error handler
        └── utils/          Web Crypto password hashing
```

Full architecture spec: `docs/superpowers/specs/2026-03-31-traceable-todo-app-design.md`
