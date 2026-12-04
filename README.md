# Project Planner

A full-stack project & task management SaaS-style application. Users can create projects,
manage tasks on a drag-and-drop Kanban board, track progress, collaborate with team
members, comment, receive notifications, and view dashboard analytics.

## Tech stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 18, Vite, React Router 6, Tailwind CSS, Recharts, Axios, Lucide icons |
| Backend   | Node.js, Express |
| Database  | MongoDB + Mongoose |
| Auth      | JWT (jsonwebtoken) + bcryptjs |
| Charts    | Recharts (bar, pie) |

## Features

- **Authentication** — register, login, logout, JWT, bcrypt hashing, protected routes, persistent login, profile editing, password change
- **Dashboard** — KPI cards (total/active/completed projects, overdue tasks, weekly completions), overall progress, weekly productivity chart, projects-by-status pie, tasks-by-status pie, tasks-by-priority bars, upcoming deadlines, recent projects/tasks
- **Projects** — CRUD, search, filter (status/priority), sort (newest/oldest/deadline/title), color coding, progress tracking, deadline
- **Tasks** — CRUD, Kanban board (To Do / In Progress / Review / Completed) with HTML5 drag-and-drop that updates the DB, priority, due dates, assignment, overdue warnings
- **Project details** — stats (total/completed/pending/overdue), auto progress from completed tasks, team members, activity log, comments
- **Team** — add/remove members by email, roles (Owner / Manager / Member), role-based permissions enforced on both client and API
- **Calendar** — month view, events with Task/Project/Personal color coding, add/delete events
- **Notifications** — task assigned, task completed, comments, added-to-project; dropdown with unread badge, auto-refresh
- **Activity log** — project created/updated, task created/moved/deleted, member changes
- **UI/UX** — responsive (mobile sidebar), dark/light mode, modals, confirmation dialogs, toast notifications, loading & empty states
- **Security** — hashed passwords, JWT auth middleware, ownership/membership authorization, input validation, centralized error handling, CORS, env variables

## Project structure

```
project-planner/
├── server/                  # Express backend
│   ├── config/db.js         # MongoDB connection
│   ├── controllers/         # Route logic (auth, users, projects, tasks,
│   │                        #   events, comments, notifications, dashboard)
│   ├── middleware/          # auth (JWT), asyncHandler, errorHandler
│   ├── models/              # Mongoose models (User, Project, Task, Event,
│   │                        #   Comment, Notification, Activity)
│   ├── routes/              # Express routers per resource
│   ├── utils/helpers.js     # notifications, activity log, progress recalc
│   ├── seed.js              # optional demo data
│   ├── server.js            # entry point
│   └── .env.example
└── client/                  # React frontend
    ├── src/
    │   ├── components/      # Layout, KanbanBoard, TaskCard, ProjectCard,
    │   │                    #   Modals, Notifications, Toast, Avatar…
    │   ├── context/AuthContext.jsx
    │   ├── pages/           # Login, Register, Dashboard, Projects,
    │   │                    #   ProjectDetails, Tasks, Calendar, Profile
    │   ├── services/api.js  # axios instance + JWT interceptor
    │   ├── utils/constants.js
    │   ├── App.jsx / main.jsx
    └── vite.config.js       # dev proxy /api → :5000
```

## Requirements

- Node.js ≥ 18
- MongoDB running locally (or a MongoDB Atlas URI)

## Setup

```bash
# 1. Backend
cd server
cp .env.example .env          # fill in MONGO_URI and JWT_SECRET
npm install
npm run seed                  # optional: demo data (alice@demo.com / password123)
npm run dev                   # starts on http://localhost:5000

# 2. Frontend (new terminal)
cd client
npm install
npm run dev                   # starts on http://localhost:5173
```

Open http://localhost:5173 — Vite proxies `/api` calls to the backend.

## Environment variables (server/.env)

| Variable        | Description                    |
|-----------------|--------------------------------|
| `PORT`          | API port (default 5000)        |
| `MONGO_URI`     | MongoDB connection string      |
| `JWT_SECRET`    | Secret key for signing tokens  |
| `JWT_EXPIRES_IN`| Token lifetime (default 7d)    |
| `CLIENT_URL`    | Frontend origin for CORS       |

## API overview

All routes (except auth) require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register · /login · /logout | Authentication |
| GET/PUT | /api/auth/me · /profile · /password | Profile & password |
| GET/POST | /api/projects | List (search/filter/sort) / create |
| GET/PUT/DELETE | /api/projects/:id | Details / update / delete |
| POST/DELETE | /api/projects/:id/members[/:userId] | Team management |
| GET/POST | /api/tasks | List (filter by project/status/priority/assignee) / create |
| PUT/DELETE | /api/tasks/:id | Update (status → recalculates progress) / delete |
| GET/POST/PUT/DELETE | /api/events[/:id] | Calendar events |
| GET/POST/DELETE | /api/comments[/:id] | Comments on projects/tasks |
| GET/PUT/DELETE | /api/notifications[/:id] | Notifications (read-all, mark read) |
| GET | /api/dashboard/stats | Aggregated dashboard analytics |
| GET | /api/users?q= | User search (for adding members) |

All responses use the shape `{ success: boolean, ... }` with consistent error messages.

## Key implementation decisions

- **Progress is derived, not stored manually** — `utils/recalcProgress()` recomputes
  `Project.progress = completed/total × 100` after every task create/update/delete,
  so the progress bar can never drift from reality.
- **Role-based authorization is enforced server-side** via `getRole()` — Owner can
  delete, Owner/Manager can edit and manage members, Members can view and work on tasks.
- **JWT is stateless** — logout clears the token client-side; a 401 response from any
  API call automatically redirects to /login.
- **Notifications & activity are fire-and-forget** — they're created as side effects but
  never block the main request.

## Testing

- Backend: run the server and test endpoints with curl/Postman, e.g.:
  `curl -X POST localhost:5000/api/auth/register -H "Content-Type: application/json" -d '{"name":"Test","email":"t@t.com","password":"secret1"}'`
- Frontend: `npm run build` in `client/` to verify a production build compiles.
- Seed data: `npm run seed` in `server/`, then login with `alice@demo.com / password123`.

## Smart Planner (AI integration)

Page `/smart-planner` — an AI engine that reads your **emploi du temps** and finds the
best time slots to work on your tasks:

- **Schedule input**: paste your timetable as plain text (one line per class, e.g.
  `Lundi 08:00-10:00 Math`, `ethnin 10h15-12h00 Physique` — French, English and
  Tunisian Arabic day names are recognized) and the parser extracts the courses
  automatically; or add them manually via the weekly grid.
- **Smart plan generation** (`POST /api/schedule/generate`): computes free time from
  your sleep hours and classes, scores every open task
  (`priority weight x deadline urgency`, with a boost for *révision* tasks), then
  greedily fills free slots over the next 7 days. Each task gets at most one session
  per day (spaced repetition) and each session includes a human-readable reason.
- **Adjustable settings**: session length, max sessions/day, sleep window, weekends on/off.
- **AI chat assistant** (`POST /api/schedule/chat`): if `OPENAI_API_KEY` is set in
  `server/.env`, questions are answered by GPT with your schedule as context;
  otherwise a built-in rule-based fallback answers (next free slot, study tips…).

New API endpoints: `GET/PUT /api/schedule`, `PUT /api/schedule/slots`,
`POST /api/schedule/parse`, `PUT /api/schedule/settings`, `POST /api/schedule/generate`,
`POST /api/schedule/chat`. Tasks gained an optional `estimatedHours` field used by
the planner to size each task's workload.

## Future improvements

- Real-time updates with Socket.IO (Kanban sync, live notifications)
- File attachments on tasks/projects (S3/GridFS)
- Recurring tasks and automated deadline reminder cron job
- Subtasks and task dependencies (Gantt view)
- Email notifications (Nodemailer)
- Refresh-token rotation & httpOnly cookie auth
- Unit/integration tests (Jest, Supertest, React Testing Library)
