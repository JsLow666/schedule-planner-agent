# Schedulo — AI Schedule Planner Agent

> Say goodbye to group-chat polls. Let AI find the best meeting time for everyone.

Schedulo is an AI-powered meeting scheduling platform that analyzes team members' calendars, finds optimal meeting slots, and intelligently handles scheduling conflicts based on participant roles and priorities.

Built for the **AI Tinkerers x Tencent Cloud Hackathon: Agent Development Challenge**.

---

## Table of Contents

* [Overview](#overview)
* [Core Features](#core-features)
* [How the Agent Works](#how-the-agent-works)
* [Tech Stack](#tech-stack)
* [System Architecture](#system-architecture)
* [Quick Start](#quick-start)
* [Environment Configuration](#environment-configuration)
* [Role-Based Priority System](#role-based-priority-system)
* [Demo Data](#demo-data)
* [API Documentation](#api-documentation)
* [Project Structure](#project-structure)
* [Development Notes](#development-notes)

---

## Overview

Scheduling a meeting across multiple people often becomes surprisingly complicated.

Someone is unavailable. Someone has another meeting. A key client cannot attend. The team starts another round of group-chat polls.

**Schedulo turns this manual coordination process into an AI agent workflow.**

Instead of asking everyone to vote on a time, the user simply provides the meeting requirements. Schedulo collects availability information, analyzes scheduling constraints, ranks possible time slots, and recommends the best options.

The agent can also respond to last-minute conflicts. When a participant reports that they can no longer attend, Schedulo evaluates their role and priority and decides whether the meeting should be rescheduled or continue without them.

---

# Core Features

## Phase 1 — MVP

| Feature                         | Description                                                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **One-Click AI Scheduling**     | Click "Schedule Meeting" and Gemini analyzes participant availability, returning the Top 3 recommended time slots with explanations.     |
| **Intelligent Priority System** | Higher-priority participants such as clients and managers can trigger automatic rescheduling when unavailable.                           |
| **Google Calendar Integration** | OAuth allows Schedulo to read real user calendar availability and create calendar events.                                                |
| **Gmail Notifications**         | Meeting invitations, schedule changes, and absence notifications can be generated and sent through Gmail.                                |
| **Real-Time WebSocket Updates** | Meeting status changes and conflict-resolution results are pushed to the frontend in real time.                                          |
| **Conflict Resolution**         | Participants can report scheduling conflicts, and the agent determines whether the meeting should be rescheduled based on role priority. |

---

## Phase 2 — Intelligent Features

| Feature                         | Description                                                                                                     |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Natural Language Scheduling** | Users can describe a meeting naturally, such as "Find a one-hour product meeting with Alice and Bob next week." |
| **Meeting Summary Generation**  | Meeting notes can be summarized into key points and action items and distributed to participants.               |
| **Team Meeting Health**         | Analyze weekly meeting hours, meeting distribution, and configurable "No Meeting Zones."                        |

---

# How the Agent Works

The scheduling workflow consists of several stages:

```text
User Request
     │
     ▼
FastAPI Backend
     │
     ├── Google Calendar API
     │       └── Real participant availability
     │
     ├── Mock Team Data
     │       └── Demo participant availability
     │
     ▼
AI Scheduling Agent
     │
     ├── Analyze availability
     ├── Identify scheduling constraints
     ├── Rank possible time slots
     └── Explain recommendations
     │
     ▼
Meeting Creation
     │
     ├── Google Calendar Event
     ├── Gmail Notification
     └── WebSocket Update
```

### Conflict Resolution

When a participant reports a conflict:

```text
Participant Reports Conflict
          │
          ▼
Priority Evaluation
          │
          ├── Priority ≥ 70
          │       └── Reschedule Meeting
          │
          └── Priority < 70
                  └── Keep Meeting
                      + Send Absence Notification
```

This allows Schedulo to make decisions based on **meeting context and participant importance**, rather than simply treating every participant equally.

---

# Tech Stack

| Layer                       | Technology                             |
| --------------------------- | -------------------------------------- |
| **Frontend**                | React 18 + Vite + TypeScript           |
| **UI**                      | Tailwind CSS                           |
| **Calendar UI**             | FullCalendar                           |
| **State Management**        | Zustand                                |
| **HTTP Client**             | Axios                                  |
| **Backend**                 | Python 3.11+ + FastAPI + Uvicorn       |
| **Database**                | SQLite + SQLAlchemy Async + aiosqlite  |
| **AI**                      | Google Gemini API (`gemini-2.5-flash`) |
| **Calendar Integration**    | Google Calendar API                    |
| **Email Integration**       | Gmail API                              |
| **Authentication**          | Google OAuth 2.0 + JWT                 |
| **Real-Time Communication** | WebSocket                              |

---

# System Architecture

```text
                         ┌──────────────────────┐
                         │       React UI       │
                         │  Dashboard / Calendar│
                         └──────────┬───────────┘
                                    │
                                    ▼
                         ┌──────────────────────┐
                         │      FastAPI         │
                         │       Backend        │
                         └──────────┬───────────┘
                                    │
                  ┌─────────────────┼─────────────────┐
                  │                 │                 │
                  ▼                 ▼                 ▼
        ┌─────────────────┐ ┌───────────────┐ ┌───────────────┐
        │ Google Calendar │ │ Mock Members  │ │   Database    │
        │      API        │ │     Data      │ │    SQLite     │
        └────────┬────────┘ └───────┬───────┘ └───────────────┘
                 │                  │
                 └────────┬─────────┘
                          ▼
                 ┌─────────────────────┐
                 │  AI Scheduling      │
                 │      Agent          │
                 │                     │
                 │ • Availability      │
                 │ • Constraints       │
                 │ • Ranking           │
                 │ • Explanation       │
                 └──────────┬──────────┘
                            │
             ┌──────────────┼──────────────┐
             ▼              ▼              ▼
      ┌─────────────┐ ┌────────────┐ ┌─────────────┐
      │   Calendar  │ │   Gmail    │ │ WebSocket   │
      │    Event    │ │Notification│ │   Updates   │
      └─────────────┘ └────────────┘ └─────────────┘
```

---

# Quick Start

## Prerequisites

* Python 3.11+
* Node.js 18+
* Google account
* Gemini API key

---

## 1. Clone the Repository

```powershell
git clone <repo-url>
cd schedule-planner-agent
```

---

## 2. Configure Environment Variables

Copy the example environment file:

```powershell
copy backend\.env.example backend\.env
```

Then edit `backend/.env` with your credentials.

See [Environment Configuration](#environment-configuration) for details.

---

## 3. Start the Backend

```powershell
cd backend

python -m venv venv
.\venv\Scripts\activate

pip install -r requirements.txt

python run.py
```

Backend:

```text
http://localhost:8000
```

Swagger API documentation:

```text
http://localhost:8000/docs
```

---

## 4. Start the Frontend

Open another terminal:

```powershell
cd frontend

npm install
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

## 5. Sign In

Open the frontend and click:

**Sign in with Google**

After authentication, Schedulo can access the user's authorized Google Calendar data.

---

# Environment Configuration

Create `backend/.env`:

```env
# Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback

# JWT
SECRET_KEY=your_random_secret_key_here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=10080

# Application
APP_URL=http://localhost:5173
DEBUG=true
```

---

# Google Cloud Configuration

To enable Google Calendar and Gmail integration:

1. Open Google Cloud Console.
2. Create a new project.
3. Enable:

   * Google Calendar API
   * Gmail API
   * People API
4. Go to **APIs & Services → Credentials**.
5. Create an **OAuth 2.0 Client ID**.
6. Select **Web Application**.
7. Add the following redirect URI:

```text
http://localhost:8000/api/auth/google/callback
```

8. Configure the OAuth consent screen.
9. Add your Google account as a test user.
10. Copy the Client ID and Client Secret into `.env`.

---

# Role-Based Priority System

Schedulo uses a role-based priority system to determine how important each participant is to a meeting.

| Role         | Priority | Conflict Handling      |
| ------------ | -------: | ---------------------- |
| **Client**   |      100 | Force rescheduling     |
| **CEO**      |       95 | Force rescheduling     |
| **Manager**  |       80 | Force rescheduling     |
| **Lead**     |       60 | Recommend rescheduling |
| **Senior**   |       40 | Keep meeting           |
| **Employee** |       20 | Keep meeting           |
| **Intern**   |       10 | Keep meeting           |

### Default Threshold

```text
Priority ≥ 70
        ↓
Reschedule

Priority < 70
        ↓
Keep Meeting
```

The threshold and role priorities can be configured from the Settings page.

---

# Demo Data

To make the project easy to demonstrate with a single user, Schedulo includes predefined mock team members.

| Name          | Role             | Priority | Availability                                |
| ------------- | ---------------- | -------: | ------------------------------------------- |
| Sarah Chen    | Manager          |       80 | Busy Monday; busy 09:00–10:00 daily         |
| David Lim     | Senior Developer |       40 | Busy Tuesday afternoon and Thursday morning |
| Emily Wong    | Designer         |       20 | Busy Wednesday 14:00–16:00                  |
| Michael Tan   | Intern           |       10 | Flexible                                    |
| TechCo Client | Client           |      100 | Available only Friday morning               |

The demonstrator's own Google Calendar can be read in real time.

The remaining participants use mock availability data.

This creates a realistic multi-person scheduling scenario without requiring every participant to have a Google account.

---

# API Documentation

After starting the backend, open:

```text
http://localhost:8000/docs
```

Main endpoints:

```text
POST   /api/auth/google/login
GET    /api/auth/google/callback

GET    /api/meetings
POST   /api/meetings/schedule
POST   /api/meetings/{id}/conflict
PUT    /api/meetings/{id}

GET    /api/users/me
GET    /api/users/team

GET    /api/schedules
POST   /api/schedules

WS     /ws/{user_id}
```

---

# Project Structure

```text
schedule-planner-agent/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   │
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   └── meeting.py
│   │   │
│   │   ├── schemas/
│   │   │   ├── user.py
│   │   │   └── meeting.py
│   │   │
│   │   ├── api/
│   │   │   ├── auth.py
│   │   │   ├── deps.py
│   │   │   ├── users.py
│   │   │   ├── meetings.py
│   │   │   ├── schedules.py
│   │   │   └── ws.py
│   │   │
│   │   ├── agent/
│   │   │   ├── gemini_assistant.py
│   │   │   ├── scheduler.py
│   │   │   └── conflict_resolver.py
│   │   │
│   │   └── services/
│   │       ├── calendar_service.py
│   │       └── gmail_service.py
│   │
│   ├── .env
│   ├── requirements.txt
│   └── run.py
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   │
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx
│   │   │   ├── AuthCallbackPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── CalendarPage.tsx
│   │   │   ├── MeetingsPage.tsx
│   │   │   ├── TeamPage.tsx
│   │   │   └── SettingsPage.tsx
│   │   │
│   │   ├── components/
│   │   │   ├── Layout.tsx
│   │   │   ├── Meeting/
│   │   │   │   ├── ScheduleMeetingModal.tsx
│   │   │   │   └── ConflictModal.tsx
│   │   │   └── Notifications/
│   │   │       └── NotificationPanel.tsx
│   │   │
│   │   ├── store/
│   │   │   ├── authStore.ts
│   │   │   └── meetingStore.ts
│   │   │
│   │   ├── api/
│   │   │   └── client.ts
│   │   │
│   │   └── types/
│   │       └── index.ts
│   │
│   ├── package.json
│   └── vite.config.ts
│
├── .gitignore
└── README.md
```

---

# Development Notes

* The backend runs with Uvicorn and supports hot reload during development.
* SQLite database tables are created automatically on startup.
* Mock team members are configured in `backend/app/config.py`.
* Google Calendar and Gmail integrations can be enabled through OAuth.
* WebSocket connections provide real-time updates to the frontend.
* The AI scheduling layer is separated from the API and integration services, making the agent logic easier to test and extend.

---

# Future Improvements

Potential future extensions include:

* Natural language meeting requests
* More sophisticated constraint optimization
* Recurring meeting optimization
* Meeting duration recommendations
* Automatic meeting summaries
* Action-item extraction
* Team meeting analytics
* No-Meeting-Zone optimization
* Multi-agent scheduling workflows
* Integration with Slack and Microsoft Teams

---

## Hackathon

Built for the **AI Tinkerers x Tencent Cloud Hackathon: Agent Development Challenge**.

Schedulo explores how AI agents can move beyond generating text and instead **observe context, reason about constraints, make decisions, and take actions on behalf of users.**
