# FinPulse — Real-Time MERN Expense Tracker

A full-stack, real-time expense management web application built on the **MERN stack** (MongoDB, Express.js, React, Node.js) with JWT authentication, strict per-user data isolation, Socket.IO real-time synchronization, interactive analytics, budgeting alerts, recurring transactions, savings goals, and CSV export.

---

## Features

1. **JWT Authentication & Strict User Isolation**: Register, Login, Logout, and `/auth/me` session verification. Passwords hashed with `bcryptjs` (cost factor 12). Every resource is scoped to `req.user._id` on the server so users can never read or modify another user's records even by guessing IDs.
2. **Real-Time Dashboard**: Displays Current Balance (`Total Income - Total Expenses`), Total Income, Total Expenses, Monthly Budget, Remaining Budget, Percentage Used, budget threshold alerts, Income-vs-Expense chart, most recent 8 transactions, and a quick **Add Transaction** modal. Updates live across open sessions via authenticated Socket.IO rooms.
3. **Transactions (Add / Edit / Delete)**: Supports Amount, Type (`Income`/`Expense`), Category (default + custom), Account/Wallet, Note, Date (defaults to today), optional attachment (`PNG/JPEG/WEBP/PDF` up to 2MB persisted in MongoDB), and recurring toggle with recurrence frequency.
4. **Transaction History**: Backend-paginated list (`page`, `limit`) with combinable filters (Type, Category, Account, Date Range, Amount Range) and search (by note, category name, or amount).
5. **Analytics**: Computed directly from stored MongoDB transactions via aggregation pipelines — Monthly Income, Monthly Expenses, Net Savings, Category-wise Donut Breakdown, and Spending Trends over time (Bar/Line toggle) switchable between `Week | Month | 3 Months | Year`.
6. **Accounts & Wallets**: Supports `Cash`, `Bank Account`, `Credit Card`, `Wallet`, and `Savings` (plus custom accounts), showing individual account balances and combined balance.
7. **Budgets**: Monthly overall budget and independent per-category budgets with progress indicators and automated alerts at **50%**, **75%**, **90%**, and **100%+** (e.g., `"You have used 90% of your November budget."`, `"Budget exceeded by $125."`).
8. **Recurring Transactions**: Automated `Daily`, `Weekly`, `Monthly`, and `Yearly` schedules processed idempotently on login, API access, and via a background hourly scheduler.
9. **Savings Goals**: Track target amount, current saved amount, target date, progress percentage, and quick contributions.
10. **CSV Export**: Exports filtered transaction history using the exact format `Date,Type,Category,Account,Amount,Note` with formula-injection protection.

---

## Architecture

### Backend (`server/`)
Structured following **MVC + Services + Validators**:
- `src/models/`: Mongoose schemas (`User`, `Account`, `Category`, `Transaction`, `Budget`, `RecurringTransaction`, `SavingsGoal`) with compound indexes.
- `src/validators/`: Strict Zod schemas validating `body`, `query`, and `params`.
- `src/middleware/`: JWT `protect` guard, recursive NoSQL operator sanitizer (`$` / `.` key stripping), rate limiters (`authRateLimiter`, `apiRateLimiter`), and centralized `errorHandler`.
- `src/services/`: MongoDB aggregations (`analyticsService`), idempotent recurring generator (`recurringService`), CSV serializer (`csvService`), default account/category seeder (`seedDefaults`), and Socket.IO room emitter (`realtimeService`).
- `src/controllers/` & `src/routes/`: REST controllers and route definitions.

### Frontend (`client/`)
- **React 18** functional components and hooks + **React Router v6** (`ProtectedRoute` & `PublicRoute` guards).
- **Context API** (`AuthContext`, `RealtimeContext`) + Axios interceptors for automatic Bearer token injection and 401 expiry handling.
- **Tailwind CSS** responsive mobile-first layout + **Recharts** visualizations + **Lucide** icons.

---

## API Endpoints

| Method | Path | Purpose | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check | No |
| `POST` | `/api/auth/register` | Register user & seed default accounts/categories | No |
| `POST` | `/api/auth/login` | Authenticate user, process due recurring, issue JWT | No |
| `POST` | `/api/auth/logout` | Logout endpoint | Yes |
| `GET` | `/api/auth/me` | Fetch current authenticated user profile | Yes |
| `GET` | `/api/dashboard` | Summary metrics, budget alerts, recent transactions, chart | Yes |
| `GET` | `/api/transactions` | Paginated, filtered, searchable transaction list | Yes |
| `GET` | `/api/transactions/export/csv` | Export filtered transactions as CSV | Yes |
| `GET` | `/api/transactions/:id` | Get single user-owned transaction | Yes |
| `POST` | `/api/transactions` | Create transaction (optional attachment & recurring rule) | Yes |
| `PUT` | `/api/transactions/:id` | Update user-owned transaction | Yes |
| `DELETE` | `/api/transactions/:id` | Delete user-owned transaction | Yes |
| `GET` | `/api/accounts` | List user accounts with computed balances & combined total | Yes |
| `POST` | `/api/accounts` | Create custom account/wallet | Yes |
| `PUT` | `/api/accounts/:id` | Update account | Yes |
| `DELETE` | `/api/accounts/:id` | Delete account (if no transactions reference it) | Yes |
| `GET` | `/api/categories` | List default + custom categories | Yes |
| `POST` | `/api/categories` | Create custom category | Yes |
| `PUT` | `/api/categories/:id` | Update category | Yes |
| `DELETE` | `/api/categories/:id` | Delete custom category (if unused) | Yes |
| `GET` | `/api/budgets` | Get monthly overall & per-category budgets + warnings | Yes |
| `PUT` | `/api/budgets` | Create or update monthly overall or category budget | Yes |
| `DELETE` | `/api/budgets/:id` | Remove budget | Yes |
| `GET` | `/api/recurring` | List recurring rules & trigger due check | Yes |
| `POST` | `/api/recurring` | Create recurring rule | Yes |
| `POST` | `/api/recurring/process` | Manually check and generate due occurrences | Yes |
| `PUT` | `/api/recurring/:id` | Update/pause/resume recurring rule | Yes |
| `DELETE` | `/api/recurring/:id` | Delete recurring rule | Yes |
| `GET` | `/api/goals` | List savings goals with computed progress | Yes |
| `POST` | `/api/goals` | Create savings goal | Yes |
| `PUT` | `/api/goals/:id` | Update savings goal | Yes |
| `POST` | `/api/goals/:id/contribute` | Add contribution to a savings goal | Yes |
| `DELETE` | `/api/goals/:id` | Delete savings goal | Yes |
| `GET` | `/api/analytics` | Period analytics (`?range=week\|month\|3months\|year`) | Yes |

---

## Environment Variables

### Backend (`server/.env`) — see `server/.env.example`
| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | Runtime environment (`development` \| `production` \| `test`) | `development` |
| `MONGO_URI` | MongoDB / MongoDB Atlas connection URI | `mongodb+srv://...` |
| `JWT_SECRET` | Secret key used to sign JWT tokens (32+ chars) | `super-long-random-secret` |
| `JWT_EXPIRES_IN` | JWT expiration duration | `7d` |
| `CLIENT_ORIGIN` | Comma-separated allowed frontend origins for CORS | `http://localhost:5173` |

### Frontend (`client/.env`) — see `client/.env.example`
| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Backend REST API base URL | `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | Backend Socket.IO server origin | `http://localhost:5000` |

---

## Local Setup Instructions

1. **Install dependencies**:
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
2. **Configure environment files**:
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
   Set `MONGO_URI` (local MongoDB or MongoDB Atlas) and `JWT_SECRET` in `server/.env`.
3. **Run development servers**:
   ```bash
   # Terminal 1 (Backend + Socket.IO)
   cd server && npm run dev

   # Terminal 2 (Frontend Vite dev server)
   cd client && npm run dev
   ```
   Open `http://localhost:5173`.

---

## Testing Instructions

### Backend Tests (Jest + Supertest + MongoDB Memory Server)
Covers registration, login, JWT expiry/rejection, NoSQL injection rejection, transaction CRUD, backend pagination, combinable filters, CSV export, strict cross-user isolation, budget threshold warnings, recurring generation, and savings goals:
```bash
cd server
npm test
```

### Frontend Tests (Vitest + React Testing Library)
Covers `LoginForm`, `TransactionFormModal`, and `TransactionList`:
```bash
cd client
npm test
```

---

## Deployment Guide

1. **Database**: Create a free M0 cluster on **MongoDB Atlas**, create a database user, allow network access (`0.0.0.0/0` or Render outbound IPs), and copy the connection URI.
2. **Backend (Render / Railway)**:
   - Deploy `server/` as a Node web service (or use `render.yaml` Blueprint).
   - Set `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `NODE_ENV=production`, and `CLIENT_ORIGIN=https://your-frontend.vercel.app`.
3. **Frontend (Vercel / Netlify)**:
   - Deploy `client/` with build command `npm run build` and output directory `dist`.
   - `client/vercel.json` and `client/netlify.toml` include SPA fallback rewrites so client routes work on refresh.
   - Set `VITE_API_URL=https://your-backend.onrender.com/api` and `VITE_SOCKET_URL=https://your-backend.onrender.com`.

---

## Known Limitations

- Attachments are stored as Base64 payloads directly inside MongoDB documents with a 2 MB per-file cap to stay compatible with ephemeral container filesystems (e.g., Render free tier); very high-volume receipt storage would benefit from object storage (S3/R2) or GridFS.
- Budgets are configured per calendar month (`YYYY-MM`) rather than auto-copying across months unless explicitly set.
- Free-tier Render instances spin down after inactivity, which pauses the in-process hourly recurring timer until the next login or API request (due occurrences are caught up automatically upon login/API access).

