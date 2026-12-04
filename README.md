# StudyMate – Smart Student Study Planner

StudyMate is a full-stack student study planner designed to help college students organize daily study sessions, manage assignments, monitor upcoming and overdue deadlines, and track weekly academic productivity.

## Key Features

- **Student Authentication**: Registration with name, email, and password; secure sign-in/logout; form validation; and a personalized student dashboard.
- **Interactive Dashboard**: Personalized greeting, total/pending/completed/overdue task counts, chronological Today's Study Schedule, overall completion progress ring, and a 7-day weekly productivity overview.
- **Full Task CRUD**: Create, inspect, edit, mark complete/pending, and delete study tasks (with confirmation prompts) including title, description, subject, due date, scheduled time, estimated duration, and priority (`High`, `Medium`, `Low`).
- **Search, Filter & Sort**: Live search by title, filter by subject, priority, and status (`Pending`, `Completed`, `Overdue`), and sort by due date or priority.
- **Study Calendar**: Monthly calendar view highlighting scheduled tasks and overdue dates, paired with a selected-day agenda panel and quick date-prefilled task creation.
- **Subjects & Productivity**: Manage enrolled courses with weekly target hours and inspect completion rates by day, course, and priority.
- **Light & Dark Mode + Persistence**: Toggleable light/dark theme and persistent data storage via MongoDB (when `MONGODB_URI` is configured) or Express file persistence + browser `localStorage` sync.

## Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js, Express.js
- **Database & Persistence**: MongoDB (`mongodb` driver when `MONGODB_URI` is provided) with automatic persistent JSON store (`backend/data/`) and client `localStorage` sync

## Project Structure

```text
├── backend/
│   ├── app.ts                # Express app setup and API routing
│   ├── config/db.ts          # MongoDB + persistent local store abstraction
│   ├── models/types.ts       # Backend domain types
│   ├── routes/               # Auth, Tasks, and Subjects REST endpoints
│   └── utils/auth.ts         # Password hashing (scrypt) and signed sessions
├── src/
│   ├── App.tsx               # Main React application shell
│   ├── index.css             # Tailwind CSS v4 + theme/typography tokens
│   └── frontend/
│       ├── components/       # Auth, Sidebar, Dashboard, Tasks, Calendar, Subjects, Productivity, Settings
│       ├── context/          # Global React state and CRUD actions
│       ├── services/         # API client + localStorage workspace sync
│       ├── types/            # Frontend TypeScript interfaces
│       └── utils/            # Date, duration, and overdue utilities
├── server.ts                 # Unified Express + Vite dev/production server
└── package.json
```

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Environment configuration (optional)**:
   Copy `.env.example` to `.env` if you want to connect your own MongoDB instance:
   ```env
   MONGODB_URI=mongodb://localhost:27017/studymate
   ```
   If `MONGODB_URI` is omitted, StudyMate runs immediately using persistent Express server storage and `localStorage` sync.

3. **Run in development**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Build and run in production**:
   ```bash
   npm run build
   npm start
   ```
