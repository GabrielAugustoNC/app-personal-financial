# personal-financial-app

> Personal finance management app with transaction tracking, category breakdown and monthly balance overview.

A full-stack application to record income and expenses, categorize transactions and visualize spending patterns over time. The frontend is a single-page React app; the backend is a Go REST API backed by MongoDB.

---

## Why this stack

| Concern | Choice | Reason |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite | Type-safe UI, fast HMR, minimal build config |
| Backend | Go + Gin | Low memory footprint, fast startup, idiomatic REST routing |
| Database | MongoDB | Flexible document model fits variable transaction metadata; no schema migrations |
| Container | Docker Compose | Single command to start the full stack |

---

## Features

- Record income and expense transactions with amount, category, date and description
- Monthly balance overview: total income, total expenses, net balance
- Category breakdown: see where money is going
- Filter transactions by month, category and type
- Persistent storage with MongoDB

---

## Project structure

```
personal-financial-app/
├── frontend/               # React 18 + TypeScript + Vite
│   └── src/
│       ├── components/     # UI components
│       ├── pages/          # route-level views
│       ├── hooks/          # custom React hooks
│       ├── api/            # fetch wrappers
│       └── types/          # shared TypeScript interfaces
├── backend/                # Go + Gin
│   ├── main.go             # server bootstrap
│   ├── handlers/           # HTTP handlers
│   ├── models/             # MongoDB document models
│   ├── repositories/       # database access layer
│   └── routes/             # route registration
└── docker-compose.yml
```

---

## Running locally

**Requirements:** Docker and Docker Compose.

```bash
git clone https://github.com/GabrielAugustoNC/personal-financial-app.git
cd personal-financial-app
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:8080 |
| MongoDB | localhost:27017 |

**Without Docker:**

```bash
# Start MongoDB
docker compose up mongo -d

# Backend
cd backend
go run .

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

---

## API reference

| Method | Route | Description |
|---|---|---|
| `GET` | `/transactions` | List transactions (supports `?month=`, `?category=`, `?type=`) |
| `POST` | `/transactions` | Create a transaction |
| `PUT` | `/transactions/:id` | Update a transaction |
| `DELETE` | `/transactions/:id` | Delete a transaction |
| `GET` | `/summary` | Monthly balance: income, expenses, net |
| `GET` | `/categories` | List available categories |

### POST /transactions

```json
{
  "type": "expense",
  "amount": 150.00,
  "category": "food",
  "description": "Supermarket",
  "date": "2025-01-15"
}
```

**Response `201 Created`:**

```json
{
  "id": "64f1a2b3c4d5e6f7a8b9c0d1",
  "type": "expense",
  "amount": 150.00,
  "category": "food",
  "description": "Supermarket",
  "date": "2025-01-15T00:00:00Z",
  "createdAt": "2025-01-15T10:30:00Z"
}
```
