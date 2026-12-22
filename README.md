# RaatBhore Backend

Backend for RaatBhore BD, an anonymous platform with no login: people create, vote on and discuss polls by day, and chat with strangers at night (Night Owl).

## Features

- Anonymous signed sessions with random display names.
- Single and multiple choice polls with categories, pagination, live results and duplicate vote prevention.
- Poll comments and replies with link blocking.
- Automated poll ranking, Top 20/50 retention, 24-hour expiry and cleanup.
- Scheduled Night Owl chat with category queues, private rooms, typing, skip/leave and reconnect. Chat messages are never written to the database.
- Reports and basic admin moderation.
- Rate limiting, input validation, Helmet, CORS and admin key protection.

**Stack:** Node.js (ES modules), Express, MongoDB/Mongoose, Socket.IO, Zod, node-cron.

## Setup

1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set real values.
4. Run `npm test`, then `npm run dev` (development) or `npm start`.

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default 5000) |
| `NODE_ENV` | Environment name |
| `CLIENT_URLS` | Comma-separated allowed frontend origins |
| `MONGO_URI` | MongoDB connection string |
| `SESSION_HASH_SECRET` | Private random string, 32+ characters. Changing it invalidates all sessions |
| `ADMIN_API_KEY` | Long random key for admin endpoints |

MongoDB must be a replica set (Atlas works) because voting uses transactions. Never commit `.env`.

## Sessions

Call `POST /api/session/init`, store the returned `sessionId` (64 hex characters), and send it as the `x-session-id` header. For Socket.IO, send `auth.sessionId`.

## REST API

| Method | Path | Auth |
|---|---|---|
| GET | `/api/health` | None |
| POST | `/api/session/init` | None |
| GET | `/api/session/me` | Session |
| GET | `/api/polls?category=&page=&limit=` | None |
| GET | `/api/polls/:id` | None |
| POST | `/api/polls` | Session |
| POST | `/api/polls/:id/vote` | Session |
| GET | `/api/polls/:pollId/comments?page=&limit=` | None |
| POST | `/api/polls/:pollId/comments` | Session |
| GET | `/api/nightowl/status` | None |
| POST | `/api/reports` | Session |
| GET | `/api/reports?status=&targetType=&limit=` | Admin |
| POST | `/api/reports/:id/action` | Admin |
| PATCH | `/api/reports/:id/status` | Admin |
| GET | `/api/polls/maintenance/status` | Admin |
| POST | `/api/polls/maintenance/run` | Admin |

Admin requests need the `x-admin-key` header.

### Request bodies

- Create poll: `{ "question", "type": "single" | "multiple", "category", "options": [2-6 strings] }`
- Vote: `{ "optionIds": ["..."] }`
- Comment: `{ "body", "parentId" }` (`parentId` optional)
- Report: `{ "targetType": "poll" | "comment" | "nightowl_room", "targetId", "reason", "details" }`
- Report action: `{ "action": "dismiss" | "hide_poll" | "hide_comment" }`
- Report status: `{ "status": "open" | "reviewed" | "actioned" | "dismissed" }`
- Run maintenance: `{ "retentionLimit": 20 | 50 }`

## Socket.IO events

| Client sends | Payload |
|---|---|
| `poll:join`, `poll:leave` | poll ID string |
| `nightowl:queue:join` | `{ category }` |
| `nightowl:message` | `{ text }` (1-500 characters, 10 per 10 seconds) |
| `nightowl:typing` | boolean |
| `nightowl:skip`, `nightowl:leave` | none |

**Server sends:** `poll:results`, `poll:vote`, `discussion:new`, `nightowl:queued`, `nightowl:matched`, `nightowl:rejoined`, `nightowl:message`, `nightowl:typing`, `nightowl:ended`, `nightowl:phase`, `nightowl:closing`, `nightowl:closed`, `nightowl:error`.

## Schedule (Asia/Dhaka)

- Night Owl countdown: 9:30 PM
- Matching and chat: 10:00 PM to 3:59:50 AM
- Closing: 3:59:50 to 4:00 AM, then chat memory is cleared
- Poll ranking and cleanup: 12:00 AM and 12:00 PM, and also on every server start
- Poll lifetime: 24 hours

## Deployment notes

- Run a single instance: chat rooms, queues, rate limits and the job lock are in memory.
- A restart clears all active chats.

## Known issues

- Startup runs the ranking pass, so a restart can delete polls early.
- A new poll can be removed before it gets a full ranking cycle.
- Polls archived by moderation are never cleaned up.
- `trust proxy` is not set, so users behind a host's proxy may share IP rate limits.
- Replies to replies are saved but not returned.
- Closing one of several tabs can end an active chat.

