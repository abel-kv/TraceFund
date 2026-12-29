# TraceFund — Transparent Fund Disbursement & Fraud Detection

TraceFund replaces leak-prone cash subsidies with **programmable digital tokens** that carry embedded spending rules. Category restrictions, vendor verification, spend caps, rolling frequency limits, and fraud detection are enforced automatically before funds leave the ledger.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python 3.13, FastAPI, SQLAlchemy (SQLite locally / PostgreSQL in production), Passlib + bcrypt |
| **Frontend** | Next.js 16 (App Router, TypeScript), React 19 |
| **Blockchain (Optional)** | Solidity (`TraceFundLedger.sol`) + Web3.py (`BLOCKCHAIN_ENABLED=false` by default) |
| **Deployment** | Docker Compose (`docker-compose.yml`) & Render Blueprint (`render.yaml`) |

---

## Prerequisites

- **Python 3.10+** (3.13 recommended)
- **Node.js 18+** (20 recommended)
- **Docker & Docker Compose** *(optional, for containerized runs)*

---

## 1. Local Development Setup

### Backend (FastAPI)

```powershell
cd backend

# First-time setup (skip if venv and tracefund.db already exist)
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python seed.py

# Start the API server
uvicorn main:app --reload
```

- **API:** `http://localhost:8000`
- **Interactive Docs:** `http://localhost:8000/docs`

### Frontend (Next.js)

```powershell
cd frontend

# First-time setup (skip if node_modules already exists)
npm install

# Start the dev server
npm run dev
```

- **Frontend:** `http://localhost:3000`

---

## 2. Running with Docker Compose

Build and start both containers (`tracefund-backend` on `:8000` and `tracefund-frontend` on `:3000`) with a persistent `tracefund_data` SQLite volume:

```powershell
# Build and start
docker compose up --build -d

# View logs
docker compose logs -f

# Stop containers
docker compose down
```

On startup, the backend container automatically runs `python seed.py` (idempotent) before starting Uvicorn.

---

## 3. Deploying to Render

The repository includes a [render.yaml](render.yaml) Blueprint that provisions:
- `tracefund-db` (Managed PostgreSQL)
- `tracefund-backend` (Python Web Service running `python seed.py && uvicorn main:app --host 0.0.0.0 --port $PORT`)
- `tracefund-frontend` (Node Web Service running Next.js standalone)

After creating the Blueprint on Render, configure these environment variables:
- **`tracefund-backend`**:
  - `CORS_ORIGINS` = `https://<your-frontend-service>.onrender.com`
- **`tracefund-frontend`**:
  - `NEXT_PUBLIC_API_URL` = `https://<your-backend-service>.onrender.com`
  - `INTERNAL_API_URL` = `https://<your-backend-service>.onrender.com`

*(Trigger a manual deploy of `tracefund-frontend` after setting `NEXT_PUBLIC_API_URL` so it is baked into the client bundle.)*

---

## 4. Default Seeded Accounts

`backend/seed.py` seeds the following accounts on a fresh database:

| Role | Email | Password | Details |
|---|---|---|---|
| **Government Admin** | `gov@tracefund.gov` | `admin123` | Full admin & fund issuance access |
| **Vendor (Food)** | `vendor1@tracefund.gov` | `vendor123` | Fresh Grocers (approved) |
| **Vendor (Medicine)** | `vendor2@tracefund.gov` | `vendor123` | City Pharmacy (approved) |
| **Vendor (Medicine)** | `vendor3@tracefund.gov` | `vendor123` | PharmaCorp (approved) |
| **Vendor (Education)** | `vendor4@tracefund.gov` | `vendor123` | National Bookstore (approved) |
| **Vendor (Food)** | `vendor5@tracefund.gov` | `vendor123` | GreenMart (approved) |

### Creating Beneficiary & Auditor Accounts
- **Beneficiary:** Self-register at `/register`.
- **Auditor:** Log in as Government (`gov@tracefund.gov` / `admin123`), open `/admin`, and create an **Auditor** account under **Provision Staff Account**.

---

## 5. Portal Routes

| Portal | Routes |
|---|---|
| **Public** | `/` (Landing + Rules Simulator), `/public` (Aggregate Transparency), `/login`, `/register` |
| **Beneficiary** | `/beneficiary` (Wallet), `/beneficiary/pay`, `/beneficiary/history`, `/beneficiary/apply`, `/beneficiary/analytics`, `/beneficiary/notifications`, `/beneficiary/profile` |
| **Vendor** | `/vendor` (Dashboard), `/vendor/receive` (QR Terminal), `/vendor/register` (KYC Onboarding), `/vendor/settings` |
| **Government** | `/admin` (Issue Funds & Staff), `/admin/requests`, `/admin/vendors`, `/admin/fund-types`, `/admin/stats`, `/admin/transactions` |
| **Auditor** | `/auditor` (Fraud Engine), `/auditor/flags`, `/auditor/limits`, `/auditor/wallets`, `/auditor/trail`, `/auditor/disputes`, `/auditor/logs` |
