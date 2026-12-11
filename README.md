# CocoSmart – AI-Powered Coconut & Copra Business Management System

CocoSmart is a full-stack commercial SaaS application for managing **Coconut Business**, **Coconut Copra Business**, and **Transportation & Fleet Operations**, powered by a dedicated **CocoSmart AI Intelligence Center** connected directly to a PostgreSQL database.

---

## 1. Architecture & Technology Stack

```
PostgreSQL Database
   └──▶ Pandas & NumPy Preprocessing Pipeline
          └──▶ Scikit-learn & OpenCV AI/ML Models
                 └──▶ Flask REST API (JWT + RBAC + Accounting + PDF/Excel/QR)
                        └──▶ React + Vite + Tailwind CSS + Recharts + i18next (12 Languages)
```

- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, Lucide React, i18next / react-i18next
- **Backend:** Python 3.13, Flask, SQLAlchemy, PyJWT, APScheduler
- **Database:** PostgreSQL (`pg8000` pure-Python driver; `psycopg` compatible)
- **AI / ML / CV:** Pandas, NumPy, SciPy, Scikit-learn (`Ridge`, `GradientBoostingRegressor`, `IsolationForest`), OpenCV (`opencv-python-headless`)
- **Exports:** ReportLab (PDF Invoices & P&L), OpenPyXL (Multi-sheet Excel), CSV, QR Code PNGs

---

## 2. Core Business Modules

1. **Coconut Business (`green_coconut`, `black_coconut`)**
   - Purchases, sales, weighted-average COGS, inventory in pieces (strict non-negative stock constraint), customer/supplier balances, PDF invoices, and division P&L.
2. **Coconut Copra Business (`full_dry_copra`, `half_dry_copra`, `without_sulphur_copra`)**
   - Strictly limited to these three categories.
   - Multi-unit inventory & transactions in **kg**, **tonnes**, and **bags**, plus a **Smart Weight Calculator** with moisture-adjusted dry-weight equivalence.
   - Separate storage for **actual moisture-meter readings** and quality grades.
3. **Transportation Management**
   - Vehicles, drivers, loading/unloading weight tracking, fuel/toll/maintenance expenses, delivery status workflow, and direct linking to Coconut/Copra transactions.
   - **No Double-Counting Accounting:** Internal delivery trips are allocated to division views without inflating combined revenue or double-counting expenses in company Net Profit.

---

## 3. CocoSmart AI Intelligence Center & Advanced Features (12 Enhanced Modules)

1. **AI Market Price Intelligence:** Separate time-series `Ridge` regression with cyclical seasonal & lag features and `TimeSeriesSplit` walk-forward CV for all 5 categories (`"Insufficient data for reliable prediction"` if `< 10` observations or `< 14` days span), paired with **Verified External Market Benchmarks** (`external_market_prices` + optional `AGMARKNET_API_KEY` integration—never invents external prices).
2. **Visible-Defect Image Classification (OpenCV):** Analyses uploaded photographs for colour (HSV), contour size/shape, surface roughness (Laplacian variance), visible blemish area %, and classifies visible condition (`healthy_intact`, `surface_blemish_spot`, `cracked_or_split`, `mold_or_discoloration`) with calibrated confidence % and per-class probability bars, paired with an explicit scientific limitation notice and separate moisture-meter storage.
3. **End-to-End QR Batch Traceability:** Traces batches chronologically from **Purchase → Inventory & Quality → Transportation → Customer Sale** (`batches`, `stock_movements.batch_id`, `trips.batch_id`, FIFO/explicit batch deduction on sales, and downloadable QR PNGs).
4. **Smart Inventory Reorder Recommendations:** Exponentially weighted daily demand velocity, configurable per-category supplier lead times (`lead_time_days`), days-to-stockout, safety-stock reorder quantities, and slow-moving alerts.
5. **Customer Payment Reminders & Late-Payment Analysis:** Computes historical `avg_days_to_pay`, late-payment rate %, overdue invoice counts & amounts, customer risk levels, and logs reminders (`payment_reminder_logs`).
6. **AI Transportation Cost Optimisation:** Tracks trip distance, fuel litres, load utilization vs vehicle capacity, cost/kg, transit weight shrinkage, and flags under-loaded trips & fleet-rebalancing savings.
7. **Tamil & English Voice-Enabled Business Assistant:** Supports English (`en-IN`) and Tamil (`ta-IN`) voice input (Web Speech API) and spoken replies, strictly grounded in authorized PostgreSQL records with RBAC enforcement and optional `OPENAI_API_KEY` / `GEMINI_API_KEY`.
8. **Automated Daily AI Business Summaries:** Scheduled & on-demand `daily_summaries` snapshots summarizing Coconut/Copra sales, revenue, net profit, trips, and open anomalies.
9. **Smart Weight, Bag Tare & Copra Yield Calculator:** Converts `kg` / `tonnes` / `bags`, deducts per-bag tare weight (`gross_kg - total_tare_kg = net_kg`), calculates moisture-adjusted dry weight, and estimates dry copra yield from coconut counts.
10. **Interactive Business What-If Profit Simulator:** Projects Coconut, Copra, Moisture Loss, Transport, and Operating Expense scenarios anchored strictly to actual PostgreSQL baseline data.
11. **Offline-Ready Mobile Data Entry & Safe Synchronisation:** Queues Coconut/Copra transactions and field expenses offline in `localStorage` with unique `client_tx_uuid` idempotency keys and syncs atomically via `POST /api/sync/batch`.
12. **AI Anomaly Detection:** Detects unusual expenses (`IsolationForest` + MAD Z-score), stock/ledger/transit weight discrepancies, and potential duplicate transactions with persisted resolution tracking (`anomaly_resolutions`).

---

## 4. Multilingual Support (12 Languages + RTL)

Supports **English** (default), **Tamil**, **Hindi**, **Telugu**, **Malayalam**, **Kannada**, **Bengali**, **Marathi**, **Gujarati**, **Punjabi**, **Urdu (RTL)**, and **Arabic (RTL)**. Language preference is saved in `localStorage` and user profile while preserving INR currency and business numbers.

---

## 5. Setup & Environment Variables

### A. Create `.env`
Copy `.env.example` to `.env` in `c:\coconut\.env` and configure your PostgreSQL credentials:

```env
FLASK_ENV=development
SECRET_KEY=replace-with-strong-secret
JWT_SECRET_KEY=replace-with-strong-jwt-secret
DATABASE_URL=postgresql+pg8000://<pg_user>:<pg_password>@127.0.0.1:5432/cocosmart
AI_RETRAIN_INTERVAL_HOURS=12
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### B. PostgreSQL Database Setup
Create the `cocosmart` database in PostgreSQL:
```sql
CREATE DATABASE cocosmart;
```

### C. Backend Setup & Seed Data
```powershell
cd c:\coconut\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Create tables, seed 45 days of Coconut/Copra/Transport records, and train AI models
.\.venv\Scripts\python.exe seed_data.py

# Start Flask API server (http://127.0.0.1:5000)
.\.venv\Scripts\python.exe run.py
```

### D. Frontend Setup
```powershell
cd c:\coconut\frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### E. Demo User Accounts (after running `seed_data.py`)
| Role | Username | Password | Access |
| :--- | :--- | :--- | :--- |
| Owner | `owner` | `owner123` | Full access (Finance, AI, Users, Backup) |
| Manager | `manager` | `manager123` | Operations, Finance, AI, Audit |
| Accountant | `accountant` | `account123` | Finance, P&L, Parties, AI |
| Operator | `operator` | `operator123` | Coconut, Copra, Transport, Parties |
| Driver | `driver` | `driver123` | Transport & Trip Status (Financials restricted) |

---

## 6. REST API Endpoints Overview

- `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/language`
- `GET /api/dashboard/overview`
- `GET/POST /api/parties`, `GET /api/parties/<id>/ledger`
- `GET /api/coconut/summary`, `GET/POST /api/coconut/transactions`, `GET /api/coconut/transactions/<id>/invoice.pdf`, `GET /api/coconut/export.csv`
- `GET /api/copra/summary`, `GET/POST /api/copra/transactions`, `POST /api/copra/weight-calculator`, `PATCH /api/copra/batches/<id>/moisture`, `GET /api/copra/transactions/<id>/invoice.pdf`, `GET /api/copra/export.csv`
- `GET /api/transport/summary`, `GET/POST /api/transport/vehicles`, `GET/POST /api/transport/drivers`, `GET/POST /api/transport/trips`, `PATCH /api/transport/trips/<id>/status`
- `GET /api/finance/pnl`, `POST /api/finance/what-if`, `GET/POST /api/finance/payments`, `GET /api/finance/payment-intelligence`, `POST /api/finance/payment-reminders`, `GET/POST /api/finance/expenses`, `GET /api/finance/report.pdf`, `GET /api/finance/report.xlsx`
- `GET /api/ai/overview`, `GET /api/ai/price-prediction`, `GET /api/ai/market-intelligence`, `POST /api/ai/market-prices`, `GET /api/ai/stock-prediction`, `PATCH /api/ai/stock-settings/<category>`, `GET /api/ai/demand-forecast`, `GET/POST /api/ai/quality-analysis`, `GET /api/ai/profit-insights`, `GET /api/ai/transport-intelligence`, `GET /api/ai/anomalies`, `POST /api/ai/anomalies/resolve`, `POST /api/ai/assistant`, `GET /api/ai/daily-summaries`, `POST /api/ai/daily-summaries/generate`, `GET /api/ai/recommendations`, `POST /api/ai/retrain`, `GET /api/ai/models`
- `POST /api/sync/batch`, `GET /api/sync/history`
- `GET /api/public/catalog`, `GET /api/public/ai-overview`, `POST /api/public/ai-quality-preview`, `POST /api/public/enquiries`, `GET/PATCH /api/public/enquiries`
- `GET/POST /api/admin/users`, `GET /api/admin/audit-logs`, `GET /api/admin/batches`, `GET /api/admin/batches/<code>`, `GET /api/admin/batches/<code>/qr.png`, `GET /api/admin/backup`, `POST /api/admin/restore`

---

## 7. Running Automated Tests
```powershell
cd c:\coconut\backend
.\.venv\Scripts\python.exe -m pytest -v
```
```powershell
cd c:\coconut\frontend
npm run build
```

---

## 8. Production & Vercel Deployment Notes
1. Set `FLASK_ENV=production`, strong random `SECRET_KEY` and `JWT_SECRET_KEY`, and a managed PostgreSQL `DATABASE_URL` (e.g., Neon, Supabase, or Render Postgres).
2. **Frontend on Vercel**: Import the GitHub repository in Vercel, set **Root Directory** to `frontend`, keep Framework Preset as **Vite** (`frontend/vercel.json` configures SPA rewrites cleanly), and set `VITE_API_BASE` to your hosted Flask backend API URL (e.g., `https://your-cocosmart-api.onrender.com/api`).
3. **Backend + ML Hosting**: Because the Flask API bundles `scikit-learn`, `scipy`, `pandas`, `numpy`, `opencv-python-headless`, and `reportlab` (exceeding Vercel's 250 MB serverless function bundle cap), deploy `backend/` on a Python web host (Render, Railway, Fly.io, or Docker/Linux VM with `gunicorn` / `waitress`) and set `CORS_ORIGINS` to your Vercel URL.
4. Schedule periodic `GET /api/admin/backup` or PostgreSQL `pg_dump` backups.
