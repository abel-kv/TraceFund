# TraceFund — Project Memory File

## Project Identity
- **Name**: TraceFund — Blockchain-based Transparent Fund Disbursement and Fraud Detection System
- **Team**: Group 19 (Abel, Johan, Srilakshmi)
- **Type**: College mini-project

---

## Problem Statement
Public funds (subsidies, disaster relief, welfare) are disbursed as cash or bank transfers. Once money reaches a beneficiary, the government cannot:
- Control how it's spent
- Verify it was used for its intended purpose
- Trace the spending trail

This causes fund leakage, diversion, and corruption.

## Solution
Issue funds as **programmable digital tokens** with spending rules embedded in them. Rules are enforced automatically by **smart contracts** on a blockchain — no manual approval, no discretionary interference.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Smart Contracts | Solidity (Polygon / Ethereum testnet) |
| Backend | Python + FastAPI |
| Blockchain Bridge | Web3.py |
| Frontend | React / Next.js |
| Database (off-chain) | PostgreSQL |
| Fraud Detection | Python (graph-based transaction analysis) |

---

## Features & Module Assignments

### Johan — Backend Modules
1. **Smart Contract & Token Issuance** — Solidity contracts for creating tokens, embedding spending rules
2. **Blockchain Integration Layer** — Web3.py bridge connecting FastAPI to deployed contracts
3. **Rules Engine** — Validates transactions against fund category restrictions and vendor approval
4. **Fraud Detection** — Graph-based analysis for layering, mule accounts, rapid transfers
5. **Database & Backend API** — 7 tables (Users, Wallets, FundTypes, Vendors, Transactions, FraudFlags, AuditLogs) + REST endpoints

### Srilakshmi — Frontend Modules
6. **Wallet Management UI** — Beneficiary dashboard, balance, spend action, history
7. **Government Admin Dashboard UI** — Fund issuance form, disbursement monitoring
8. **Public Transparency Dashboard UI** — Aggregate category-wise utilization (no personal data)

### Abel — Frontend Modules
9. **Vendor Registration UI** — Sign-up form, category selection
10. **Vendor Approval UI** — Admin screen to approve/reject vendors
11. **Auditor Dashboard UI** — Flagged transactions, review-status management

---

## Core Workflow
1. Government issues tokens with spending rules (e.g., "Food only")
2. Beneficiary receives tokens in wallet
3. Beneficiary tries to spend at a vendor
4. Rules Engine + Smart Contract check: Is vendor approved for "Food"?
   - YES → Transaction approved, recorded immutably on blockchain
   - NO → Transaction automatically rejected
5. Fraud Detection continuously analyzes transaction patterns
6. Suspicious patterns flagged for Auditor review
7. Public Dashboard shows aggregate stats

---

## Key Principles
- **Auto-enforcement** — No manual approval, no discretionary interference
- **Immutability** — Every transaction permanently on blockchain
- **Privacy** — Public dashboard shows aggregate data only, never individual details
- **Proactive detection** — Fraud flags in near real-time

---

## Development Status
- [x] Backend project scaffold (FastAPI)
- [x] Database schema / models (User, Wallet, FundType, Vendor, Transaction, AuditLog)
- [x] Solidity smart contract (`TraceFundLedger.sol`) — on-chain fund issuance, spending enforcement, vendor management
- [x] Web3.py integration (`blockchain/web3_bridge.py`) — bridge with feature flag (`BLOCKCHAIN_ENABLED=false` by default)
- [x] Rules Engine — vendor category must match fund type + vendor approval_status check in `/spend`
- [ ] Fraud Detection module (not required for now)
- [x] Audit logging — auto-logs on register, issue-fund, spend, approve, reject, apply_fund, approve/deny_fund_request, dispute, resolve_dispute
- [x] REST API endpoints — 30+ endpoints
- [x] Frontend project scaffold
- [x] Wallet Management UI (shows real backend data)
- [x] Government Admin Dashboard UI (issue fund form)
- [x] Public Transparency Dashboard UI (wired to real backend — `GET /public/stats` on `/public`)
- [ ] Public Transparency Dashboard UI (mock data only — `/public` page)
- [x] Vendor Registration UI (wired to real backend — creates pending vendor profile)
- [x] Vendor Approval UI (admin page — lists pending/approved/rejected vendors, approve + reject buttons)
- [x] Vendor Dashboard UI (shows real vendor profile + transactions from backend)
- [x] Vendor Receive Payment UI (shows real vendor category from backend)
- [x] Beneficiary Pay UI (wired to real backend — lists approved vendors, calls POST /spend)
- [x] Beneficiary History UI (wired to real backend — GET /transactions)
- [x] Login role-based routing (government→/admin, vendor→/vendor, auditor→/auditor, beneficiary→/beneficiary)
- [x] Auditor Dashboard UI (wired to real backend — `GET /transactions` + client-side fraud heuristics: velocity, high-value, outliers)
- [x] Auditor Transaction Trail UI (wired to real backend — `GET /transactions` + `GET /transactions/{id}` for sender names)
- [x] Auditor Investigate modal (wired to real `GET /transactions/{id}` — shows real vendor/beneficiary/category/amount; freeze/dismiss review-status tracked client-side)
- [x] Vendor Settings UI (wired to real backend — real business name/category/approval-status; contact email persisted to localStorage since backend has no vendor-update endpoint)
- [x] Vendor model: user_id FK, business_name, category, approval_status (pending/approved/rejected)
- [x] Seed script creates vendor users + approved vendor profiles
- [x] Government Fund Types Management UI (`/admin/fund-types` — CRUD table + create/edit/delete inline)
- [x] Government Dashboard Stats UI (`/admin/stats` — user counts, issued/spent totals, fund type breakdown with utilization bars)
- [x] Government Transaction Monitoring UI (`/admin/transactions` — full list with filter, detail modal)
- [x] Auditor Audit Log Viewer UI (`/auditor/logs` — filterable by action type, refresh, color-coded badges)
- [x] Beneficiary Profile/Account UI (`/beneficiary/profile` — user info card, wallet summary, category balances)
- [x] Beneficiary Notifications UI (`/beneficiary/notifications` — transaction-based notification cards with relative timestamps)
- [x] Sidebar nav updated — Government: 5 links, Auditor: 3, Beneficiary: 5
- [x] Landing page cleanup — removed decorative "Portal-line" / "Light-line" badge text from portal cards
- [x] **Fund Request model** (`FundRequest` — user_id, fund_type_id, amount, status pending/approved/denied, reviewed_at)
- [x] **Fund application endpoints** — `POST /fund-requests`, `GET /fund-requests?user_id=&status=`, `POST /fund-requests/{id}/approve` (auto-issues tokens via shared `credit_wallet` helper), `POST /fund-requests/{id}/deny`
- [x] **Spend analytics endpoint** — `GET /analytics/{user_id}` (per-category spent/remaining/issued, monthly trend, totals; excludes Refunded tx)
- [x] **Dispute/Refund** — `POST /transactions/{id}/dispute` (Approved→Disputed), `POST /transactions/{id}/resolve` (action=refund restores wallet balance / clear keeps spent); vs `GET /transactions?status=` filter
- [x] **Beneficiary Apply for Funds UI** (`/beneficiary/apply` — category+amount form, live application status list)
- [x] **Government Fund Request Approval UI** (`/admin/requests` — pending/approved/denied filter tabs, Approve/Deny buttons, auto-issue confirmation)
- [x] **Beneficiary Spend Analytics UI** (`/beneficiary/analytics` — summary cards, hand-rolled conic donut, category utilization bars, monthly trend chart)
- [x] **Auditor Dispute Resolution UI** (`/auditor/disputes` — disputed tx list with Refund/Clear buttons)
- [x] **Beneficiary history Dispute button** — `/beneficiary/history` now has an action column; approved tx can be disputed
- [x] StatusBadge extended — disputed/denied → amber, refunded → cyan
- [x] Sidebar nav updated — Government: 6 links, Auditor: 4, Beneficiary: 7
- [x] **Auditor Investigate modal cleanup** — hardcoded `aiConfidence` and canned "Graph Analysis" removed; modal now shows real computed analysis (vs beneficiary history: mean/σ outlier, velocity, vendor concentration; riskScore capped 95). Scripted Freeze/Dismiss buttons removed.
- [x] **Fraud flag persistence (`FraudFlag` model)** — transaction_id, risk_score, reason, flagged_by, review_status (pending/cleared/confirmed), reviewed_by, review_note, reviewed_at. `POST /transactions/{id}/flag` (auto-dedupe while pending), `GET /fraud-flags?status=`, `POST /fraud-flags/{id}/resolve` (cleared/confirmed + note). Audit actions: `flag_transaction`, `resolve_flag`.
- [x] **Auditor Flags UI** (`/auditor/flags`) — persisted-flag list (status filter, confirm-misuse/clear buttons with review note, reviewer attribution, risk ring, Export CSV)
- [x] **Wallet freeze enforcement** — `Wallet.frozen` column; `GET /wallets`, `POST /wallets/{id}/freeze`, `/unfreeze`; `/spend` rejects frozen wallets ("Wallet frozen by auditor"). `GET /wallet/{user_id}` now returns per-category `frozen` + `wallet_id`. Audit actions: `freeze_wallet`, `unfreeze_wallet`.
- [x] **Auditor Wallets UI** (`/auditor/wallets`) — all wallets w/ beneficiary/category/balance/status, Freeze/Unfreeze buttons, Export CSV
- [x] **Vendor-concentration (mule) heuristic** — dashboard + Investigate modal flag when ≥3 distinct beneficiaries route funds into one vendor (+20 risk)
- [x] **Auto-persist suspicious transactions** — Fraud Dashboard auto-POSTs `/transactions/{id}/flag` for every suspicious tx (deduped server-side); "Flagged" chip shown on persisted alerts
- [x] **Compliance CSV export** — `src/lib/csv.ts` (BOM-prefixed downloads); buttons on Transaction Trail ("Export Compliance Report"), Flags page, Wallets page
- [x] **Audit Log viewer updated** — full action list + colors (apply_fund, approve/deny_fund_request, dispute, resolve_dispute, update_fund_type, flag_transaction, resolve_flag, freeze/unfreeze_wallet)
- [x] Sidebar nav updated — Auditor: 6 links (Fraud Dashboard, Flagged Transactions, Wallets & Freeze, Transaction Trail, Disputes, Audit Logs)
- [x] Fake `.py` test flags cleared from DB; demo data seeds a flagged mule+velocity+high-value cluster (tx 11 ₹4500)
- [x] **Analytics multi-month bug fixed** — `GET /analytics/{user_id}` crashed with `TypeError: '<' not supported between 'dict' and 'dict'` for any user with transactions in 2+ months (sorted a list of dicts); now sorts by `month` string.
- [x] **Programmable spend rules (`SpendRule`)** — supersedes the single-field `FundType.spend_limit` (legacy column decommissioned/nulled). One rule per fund category (`spend_rules` table): `max_amount` (₹ cap per single spend) + optional rolling-window frequency cap (`max_count` spends per `window_days`). `GET/PUT /spend-rules` (upsert; `max_count` and `window_days` must be set together; explicit null clears a restriction; `enabled=false` pauses the rule; audit action `update_spend_rule`). `/spend` auto-enforces both: amount over cap → 400 `"Amount ₹X exceeds the {category} spend cap of ₹Y set by the auditor"`; already at `max_count` spends within `window_days` (non-Refunded) → 400 `"{Category}: only N spend(s) allowed every M days — this beneficiary has already reached the auditor-set rule"`. Dashboard + Investigate flag historical breaches: over-cap (+25) and frequency `sameCat > max_count` (+30, `"{Category} frequency rule — N spends in M days (max X)"`). Auditor **Spend Rules UI** (`/auditor/limits`) — edit cap/count/window + enable toggle per category. Pay page shows rule summary in dropdown + hint. Seeded demo rules: Food ₹1000 cap · max 4/day; Medicine ₹2000 cap · max 2 per 21d; Education ₹30000 cap · max 1 per 120d.
- [x] Sidebar nav updated — Auditor: 7 links (Fraud Dashboard, Flagged Transactions, Spending Limits, Wallets & Freeze, Transaction Trail, Disputes, Audit Logs)

## Next Up (Priority Order)
1. ~~**Wire remaining mock pages to real backend**~~ — Done
2. ~~**Blockchain integration**~~ — Done (Solidity + Web3.py, feature-flagged)
3. ~~**Auditor: Flag resolution persistence**~~ — Done (FraudFlags table + `POST /transactions/{id}/flag`, `GET /fraud-flags`, `POST /fraud-flags/{id}/resolve`, Auditor Flags UI)
4. Vendor: Transaction detail view, settlement reports UI
5. Government: Bulk fund issuance
6. Auth: JWT / server-side sessions

---

## Reference Files
- **UI_SPEC.md** — UI specification by role (reference only, do not build from without explicit instruction)

## Known Limitations

- **Role provisioning**: Public registration (`POST /register`) is now restricted to **beneficiary** and **vendor** roles only. Government and auditor accounts are created by a government admin via `POST /admin/users` (see "Manage Staff Accounts" on `/admin`). Note: the admin endpoint is not itself authenticated server-side (no JWT/sessions yet) — any caller can call it, though only the government UI surfaces it.
- **No JWT / session tokens**: Auth is localStorage-based. Logout = clearing storage. No server-side session enforcement yet.

## Session Log

### Session 1 (Initial)
- Summarized project from 3 uploaded documents (abstract.pdf, Abstract (2).pdf, 19-week1_doc.pdf)
- Created AGENTS.md (renamed from MEMORY.md) to preserve context across sessions

### Session 2 (Project Skeleton)
- Created project skeleton structure:
  - `backend/` with Python venv + FastAPI + uvicorn installed
  - `backend/main.py` — basic FastAPI entry point with health-check route
  - `backend/models/`, `routes/`, `blockchain/`, `fraud_detection/` — each with `__init__.py`
  - `frontend/` — Next.js 16 App Router scaffolded via `create-next-app`
  - `frontend/vendor/`, `auditor/`, `wallet/`, `admin/`, `public-dashboard/` — placeholder module dirs
  - Root `.gitignore` — excludes node_modules, venv, .env, __pycache__, .next
- No logic written yet — just skeleton structure for Git push

### Session 3 (Core Data Flow + Auth)
- Backend models: `User`, `Wallet`, `FundType` with SQLAlchemy + SQLite
- 5 API endpoints: `POST /register`, `POST /login`, `POST /issue-fund`, `GET /wallet/{id}`, `GET /fund-types`
- Frontend pages: `/`, `/register`, `/login`, `/admin` (issue fund form), `/wallet` (balance view)
- Login stores user info in localStorage; `/admin` redirects non-government users; `/wallet` auto-loads logged-in user
- Added passlib bcrypt password hashing
- Added negative-amount validation on `/issue-fund`
- Added `*.db` to `.gitignore`
- No blockchain, fraud detection, or vendor features yet

### Session 4 (UI Overhaul + Auth Improvements)
- Imported polished dark-theme UI from external sample (glassmorphism, sidebar layout, floating cards)
- New pages from sample: `/beneficiary` (wallet), `/beneficiary/pay`, `/beneficiary/history`, `/vendor/*` (4 pages), `/auditor/*` (2 pages), `/public` (transparency dashboard)
- Reusable components: Button, Card, Input, Table, StatusBadge, DashboardLayout
- Kept our custom pages (login, register, admin) restyled to match dark theme
- Login redirects to `/beneficiary` instead of `/wallet`; `/wallet` route removed
- DashboardLayout now reads user from localStorage (not hardcoded)
- Landing page Government card now links to `/admin`
- Fixed: wallet page shows **real backend data** instead of mockData.ts
- Fixed: logout uses button (not Link) so localStorage clears reliably
- Fixed: register validates role + minimum password length (4 chars)
- Fixed: issue-fund rejects if recipient isn't a "beneficiary" role
- Created `src/lib/api.ts` — single API_URL config instead of hardcoded per page
- Added loading states to admin and wallet pages
- Cleaned mock data categories to match backend (Food, Medicine, Education only)
- Removed unused default Next.js SVGs from public/
- Updated favicon from Next.js default to custom emoji icon
- Pushed to GitHub (https://github.com/johanr-8/TraceFund)

### Session 5 (Vendor Registration + Approval + Mock Cleanup)
- **Vendor model reworked**: `user_id` FK → users, `business_name` (was `name`), `approval_status` string (was `approved` bool), removed `address` field
- **Backend endpoints**:
  - `POST /vendors` — creates vendor with `approval_status='pending'`, validates user exists, prevents duplicate profiles
  - `POST /vendors/{id}/approve` — changes pending → approved
  - `GET /vendors` — now accepts `?status=`, `?user_id=`, `?category=` filters; defaults to approved only when no user_id
  - `POST /spend` — added approval_status check before allowing transaction
  - `/transactions` response uses `business_name`
- **Vendor Approval UI** (`/admin/vendors`) — admin page lists pending vendors with Approve button, shows approved list
- **Login routing fixed** — role-based redirects: government→/admin, vendor→/vendor, auditor→/auditor, beneficiary→/beneficiary
- **Vendor Dashboard wired to real backend** — fetches vendor profile via `GET /vendors?user_id=X`, transactions via `GET /transactions?vendor_id=X`, shows real total settled + registration status + payment history
- **Vendor Receive Payment wired to real backend** — fetches real business name + category
- **Seed script updated** — creates vendor user accounts with FK-linked vendor profiles, all pre-approved
- **Removed mock data** from vendor dashboard and receive pages (MOCK_VENDOR_TXS, MOCK_VENDORS no longer imported)
- Old DB deleted and re-seeded with new schema

### Session 6 (Blockchain + Backend Logic Complete)
- **Solidity Smart Contract** (`blockchain/contracts/TraceFundLedger.sol`):
  - On-chain user/vendor registration
  - Fund issuance (government → beneficiary wallet)
  - Spending with auto-enforcement: category match + vendor approval + balance check
  - All transactions immutably logged with timestamps
  - Role-based access (only owner/backend can call write functions)
- **Web3.py Bridge** (`blockchain/web3_bridge.py`):
  - Wraps all contract calls: `register_user`, `add_fund_type`, `register_vendor`, `approve_vendor`, `issue_fund`, `spend`, `get_balance`, `get_transaction`
  - Graceful no-ops when `BLOCKCHAIN_ENABLED=false` (returns `None`)
  - Config via `.env` — RPC URL, private key, contract address, chain ID
- **Blockchain config** (`blockchain/config.py`, `blockchain/.env.example`, `blockchain/abis/TraceFundLedger.json`)
- **AuditLog model** — `user_id`, `action`, `target_type`, `target_id`, `details`, `created_at`
- **Auto audit logging** on: register, issue-fund, spend, register-vendor, approve-vendor, reject-vendor
- **Vendor reject endpoint** — `POST /vendors/{vendor_id}/reject` (pending → rejected)
- **Fund type CRUD** — `POST /fund-types`, `PUT /fund-types/{id}`, `DELETE /fund-types/{id}` (blocked if in use)
- **Dashboard stats** — `GET /stats` (user counts, issued/spent totals, fund type breakdown)
- **Public transparency** — `GET /public/stats` (aggregate category-wise utilization, no personal data)
- **Single transaction detail** — `GET /transactions/{id}` (with sender + vendor names)
- **Vendor settlement** — `GET /vendors/{id}/settlement` (total received, tx count, category breakdown)
- **Blockchain status endpoints** — `GET /blockchain/status`, `/blockchain/balance/{user_id}/{fund_type_id}`, `/blockchain/transaction/{tx_id}`
- **requirements.txt updated** — added `web3==7.12.0`
- **main.py updated** — 343 lines, 20+ endpoints, blockchain bridge integration

### Session 7 (UI Completion — Mock Cleanup)
- **`/public` wired to real backend** — replaced `MOCK_AGGREGATE_DATA` with `GET /public/stats`; shows real totals (issued/spent, tx count, active vendors) + category breakdown
- **`/auditor` wired to real backend** — fetches `GET /transactions` + per-tx `/transactions/{id}`; implements a **client-side fraud heuristic** (high-value outliers vs mean/stddev, velocity/rapid successive transfers, large single transfers) to compute risk scores + flag suspicious tx
- **`/auditor/trail` wired to real backend** — fetches `GET /transactions` and enriches with sender names via `/transactions/{id}`
- **Auditor Investigate modal uses real backend** — `investigateTransaction` server action now calls `GET /transactions/{id}` and computes flags from real data; modal shows real vendor/beneficiary/category/amount; freeze/dismiss review-status tracked client-side (no backend fraud-flag persistence yet)
- **`/vendor/settings` wired to real backend** — fetches real business name/category/approval-status from `GET /vendors?user_id=`; contact email persisted to localStorage (backend has no vendor-update endpoint)
- **Vendor reject added** — `/admin/vendors` pending list now has a **Reject** button calling `POST /vendors/{id}/reject`; added a "Rejected Vendors" section
- All mock-data imports for these pages removed; the DB currently has 0 transactions, so auditor/public empty states are correct until funds are issued/spent

### Session 8 (Role Provisioning — Public Self-Reg vs Admin Staff)
- **Public `/register` restricted** — frontend role dropdown now only offers **Beneficiary** and **Vendor** (government/auditor removed)
- **Backend `/register` enforced** — added `SELF_REGISTER_ROLES = {"beneficiary", "vendor"}`; self-registering as government/auditor now returns 400 `"Self-registration is only available for beneficiaries and vendors"`
- **New staff-provisioning endpoint** — `POST /admin/users` accepts only `government`/`auditor` roles (returns 400 otherwise); creates hashed-passwd user, calls `bridge.register_user`, logs `admin_create_user` audit entry. `STAFF_ROLES = {"government", "auditor"}`
- **Admin dashboard "Manage Staff Accounts"** — `/admin` now has a form (name/email/password/role) to create government or auditor accounts via `POST /admin/users`, plus a table listing existing government + auditor users (fetched via `GET /users?role=government` and `?role=auditor`)
- Tested live: self-reg auditor/gov rejected; self-reg beneficiary OK; admin create auditor/gov OK; admin create beneficiary/vendor rejected

### Session 9 (Login Page UI Redesign)
- **Redesigned Login Page (`/login`)**: Replaced standard login card with a split-screen design matching user reference image.
- **Hero Section**: Added `TraceFund` gradient header, tagline, 3D isometric cube network vector with glowing nodes & central core cube (`@keyframes float`), and `Create Account` link.
- **Glassmorphic Portal Card**: Added dark glass container, top circular node badge, `Access your Portal` header, custom cyan SVG bracket connector line, and interactive `Login As:` dropdown (*Beneficiary*, *Government*, *Vendor*, *Auditor*).
- **Interactive Role Controls**: Portal selection dynamically updates button text (`Login as Beneficiary`, `Login as Government`, etc.) and pre-configures portal context. Added `Alternative Portal Logins` quick-switch pills (`Vendor/Auditor`, `Government`, `Beneficiary`) and a bottom-right glowing sparkle accent.
- **Backend Connectivity**: Fully wired to `POST /login` (`API_URL/login`), persists user context in `localStorage`, and handles automatic role-based navigation (`/admin`, `/vendor`, `/auditor`, `/beneficiary`).

### Session 10 (Register Page UI Redesign)
- **Redesigned Register Page (`/register`)**: Replaced standard card with a split-screen design matching user reference image.
- **Hero Section**: Added `TraceFund` gradient header, tagline, 3D isometric cube network vector (`@keyframes float`), and `Create Your TraceFund Account` / `Join the transparent ecosystem` hero footer.
- **Glassmorphic Registration Card**: Added dark glass panel with electric cyan border glow, top circular badge with "T" logo inside node network, and `Complete Your Registration` header.
- **Form Fields & Validation**: Fields for `Full Name`, `Email Address`, `Account Role` (*Beneficiary* / *Vendor*), `Create Password`, and `Confirm Password`. Added client-side password matching and minimum length validation.
- **Backend Connectivity**: Fully wired to `POST /register` (`API_URL/register`), shows smooth success notification, and automatically redirects user to `/login`.

### Session 11 (System Orchestration Landing Page Redesign)
- **Redesigned Root Landing Page (`/`)**: Replaced basic card list with a System Orchestration layout matching user reference image.
- **Hero Section ("Transparency in Motion")**: Added `TRANSPARENCY IN MOTION` backdrop watermark typography, `TraceFund` gradient title, tagline, 3D isometric translucent cube matrix vector with radiating horizontal cyan energy streams, and `THE SECURE FOUNDATION OF MODERN FUNDING` baseline text.
- **System Orchestration Hub Card**: Added dark glass container with electric cyan border glow, `System Orchestration` header, and central glowing core node badge with "T" logo sending SVG connector lines (`Portal-line`, `Light-line`) to 4 interactive portal cards (*Beneficiary*, *Vendor*, *Auditor*, *Public Transparency*).
- **Integrated Analytics Widgets & Actions**: Added mini progress donut chart (`75%`, `$25,234`), live bar graph (`Data Chart`), primary `Enter Platform` button (links to `/login`), secondary `View Public Records` button (links to `/public`), and a glowing 4-point sparkle star accent.

### Session 12 (Public Transparency Dashboard UI Redesign)
- **Redesigned Public Transparency Dashboard (`/public`)**: Updated layout to match user reference image.
- **Header Section**: Added electric cyan `TraceFund Public Transparency` title and `Back to Home` pill glass button.
- **Total Network Utilization Main Card**: Added dark glass card container with background isometric grid mesh, `₹50 / ₹150` spend utilization metric, `✔ 33.3% Verified` green badge, dynamic narrative summary, and an interactive SVG Area Line Chart displaying *Total Allocated*, *Verified Spent*, and *Remaining* trends with data point tooltips (`Nov: 521 Verified`, `Dec: 521 Remaining`).
- **Category Breakdown Section**: Added category cards (*Food*, *Medicine*, *Education*) featuring auditor status badges (`✔ Auditor Verified` / `Awaiting Disbursement`), transaction counts, and segmented glowing cyan progress bars with `Food Audit Status: High` indicators.
- **Backend Connectivity**: Connected to `GET /public/stats` (`API_URL/public/stats`) with fallback category merging.

### Session 13 (Beneficiary Dashboard UI Redesign)
- **Redesigned Beneficiary Digital Wallet (`/beneficiary`)**: Updated layout to match user reference image while strictly enforcing constraints (omitted deposit/withdraw buttons and bottom glowing star accent).
- **Sidebar & Top Header (`DashboardLayout.tsx`)**: Added `$ TraceFund` logo, active `Wallet` cyan pill tab, `Notifications`, `Help`, user profile pill (`New Ben (beneficiary) NB`), and `Logout` button.
- **Main Wallet Banner Card**: Added `TraceFund Digital Wallet` header, `Total Available Balance` with `₹145,230.75` / real balance display, green trend circle indicator `↗`, user name label, and node network background mesh.
- **Category Balances Section**: Added 4-column responsive grid featuring category cards (*Fuel*, *Meals*, *Groceries*, *Office Supplies*, *Computing*, *Tuition*, *Retail*, *Services*, *Others*) with custom icons, formatted balances, and `Pay Vendor` action buttons.
- **Backend Connectivity**: Connected to `GET /wallet/{user_id}` (`API_URL/wallet/${user.id}`).

### Session 14 (Strict Backend Wallet Integration)
- **Strict Allocated Categories Display**: Updated `src/app/beneficiary/page.tsx` to render category cards strictly from `wallet.balances` returned by `GET /wallet/{user_id}`.
- **Removed Hardcoded Fallbacks**: Completely removed mock category fallbacks (*Fuel*, *Meals*, *Groceries*, etc.) so only real allocated fund types are shown.
- **Empty Wallet State**: Added clean notification panel for users without allocated funds.
- **Verified Build**: Successfully compiled with Next.js Turbopack (`npm run build`).

### Session 15 (Sparkle Star Accent Removal & Polish)
- **Global Polish**: Removed the glowing 4-point sparkle star SVG accent across the Landing Page (`/`), Login Page (`/login`), Register Page (`/register`), and Beneficiary Dashboard (`/beneficiary`).
- **Verified Build**: Successfully compiled with Next.js Turbopack (`npm run build`).

### Session 16 (Beneficiary Sidebar Navigation Update)
- **Sidebar Cleanup**: Removed `Dashboard` and `Settings` navigation items from the beneficiary sidebar menu in `DashboardLayout.tsx`.
- **Retained Beneficiary Nav Links**: `Wallet` (`/beneficiary`), `Transactions` (`/beneficiary/history`), `Pay Vendors` (`/beneficiary/pay`).
- **Verified Build**: Successfully compiled with Next.js Turbopack (`npm run build`).

### Session 17 (6 New Pages + Landing Page Cleanup)
- **Government Fund Types Management** (`/admin/fund-types`): CRUD table with inline create form, edit, and delete. Backend validation (blocks delete if in use). Uses `GET/POST/PUT/DELETE /fund-types`.
- **Government Dashboard Stats** (`/admin/stats`): 6 stat cards (total users, beneficiaries, vendors, issued/spent, transactions), fund type breakdown table with utilization progress bars. Uses `GET /stats`.
- **Government Transaction Monitoring** (`/admin/transactions`): Full transaction list with filter by category/status, View detail modal showing beneficiary/vendor/category/amount/status/date. Uses `GET /transactions` + `GET /transactions/{id}`.
- **Auditor Audit Log Viewer** (`/auditor/logs`): Filterable by action type, refresh button, color-coded action badges, timestamped entries. Uses `GET /audit-logs?action=`.
- **Beneficiary Profile/Account** (`/beneficiary/profile`): User info card with avatar initials, total wallet balance, category balances list, account details grid. Uses `GET /wallet/{user_id}` + localStorage.
- **Beneficiary Notifications** (`/beneficiary/notifications`): Transaction-based notification cards with relative timestamps ("2h ago"), status badges, empty state with bell icon. Uses `GET /transactions?user_id=`.
- **Sidebar Navigation Updated**: Government now has 5 links (Issue Fund, Vendor Approval, Fund Types, Transactions, Dashboard Stats), Auditor 3 (Fraud Dashboard, Transaction Trail, Audit Logs), Beneficiary 5 (Wallet, Transactions, Pay Vendors, Notifications, Profile).
- **Landing Page Cleanup**: Removed decorative "Portal-line" / "Light-line" badge text and label rows from all 4 portal cards (Beneficiary, Vendor, Auditor, Public Transparency).
- **Verified Build**: Successfully compiled with Next.js Turbopack (`npm run build`) — 24 routes total.

### Session 18 (Fund Lifecycle Completion — Apply → Approve → Issue → Analyze → Dispute)
- **`FundRequest` model**: user_id FK, fund_type_id FK, amount, status (pending/approved/denied), created_at, reviewed_at. Table auto-created via `Base.metadata.create_all`.
- **Shared `credit_wallet` helper** in `main.py` — single source of truth for issue-fund and fund-request approval (both call `bridge.issue_fund`); `issue_fund` refactored to use it.
- **Fund application endpoints**: `POST /fund-requests` (beneficiary-only), `GET /fund-requests?user_id=&status=`, `POST /fund-requests/{id}/approve` (auto-issues tokens + logs `approve_fund_request` + consumes request), `POST /fund-requests/{id}/deny` (logs `deny_fund_request`). Guard against double decisions.
- **Spend analytics endpoint**: `GET /analytics/{user_id}` returns per-category `spent/remaining/issued`, monthly trend array, totals, transaction count. Excludes `Refunded` transactions from spend totals and trend.
- **Dispute resolution**: `POST /transactions/{id}/dispute` (Approved→Disputed, logs `dispute`), `POST /transactions/{id}/resolve` with `action=refund` (restores sender wallet balance, →Refunded) or `action=clear` (→Approved). Adds `status` filter to `GET /transactions`.
- **New pages**: Beneficiary Apply (`/beneficiary/apply`), Government approvals (`/admin/requests` with pending/approved/denied tabs), Beneficiary Analytics (`/beneficiary/analytics` — summary cards, conic-gradient donut, utilization bars, monthly bar chart), Auditor Disputes (`/auditor/disputes` with Refund/Clear).
- **Beneficiary history** now shows a Dispute button on Approved transactions.
- **StatusBadge** extended — disputed/denied → amber, refunded → cyan.
- **Sidebar updated**: Government 6 links, Auditor 4, Beneficiary 7.
- **Verified**: all new endpoints exercised via API (create→approve→issue→spend→dispute→refund restores balance; deny + clear paths). `npm run build` passed — 28 routes total.








### Session 19 (Auditor Enforcement Loop — Flags, Freeze, Mule Heuristic, CSV)
- **FraudFlag model + persistence**: `FraudFlag` (transaction_id, risk_score, reason, flagged_by, review_status pending/cleared/confirmed, reviewed_by, review_note, reviewed_at). Endpoints: `POST /transactions/{id}/flag` (dedupes while pending), `GET /fraud-flags?status=`, `POST /fraud-flags/{id}/resolve` (cleared/confirmed + note + reviewer). Auto-audits `flag_transaction` / `resolve_flag`.
- **Wallet freeze**: `Wallet.frozen` column (ALTER TABLE migration); `POST /wallets/{id}/freeze|unfreeze`; `/spend` returns 400 "Wallet frozen by auditor" when frozen. `GET /wallet/{user_id}` + `GET /wallets` expose `frozen`/`wallet_id`. Auto-audits `freeze_wallet`/`unfreeze_wallet`.
- **Auditor Flags UI** (`/auditor/flags`): persisted flag list, status filter, review-note input, Confirm Misuse / Clear buttons, reviewer attribution, summary cards, Export CSV.
- **Auditor Wallets UI** (`/auditor/wallets`): all wallets with Freeze/Unfreeze enforcement, Active/Frozen chips, Export CSV.
- **Mule heuristic**: dashboard + Investigate modal flag any vendor receiving from ≥3 distinct beneficiaries (+20 risk) — "vendors concentration - potential mule staging".
- **Auto-persist**: Fraud Dashboard POSTs `/transactions/{id}/flag` for every suspicious tx on load (server dedupes); "Flagged" chip on persisted alerts; reviewer resolves them on `/auditor/flags`.
- **Compliance export**: `src/lib/csv.ts` BOM-prefixed `downloadCsv`; buttons on Trail ("Export Compliance Report"), Flags, Wallets pages.
- **Audit Log viewer**: full action list + colors (apply_fund, approve/deny_fund_request, dispute, resolve_dispute, update_fund_type, flag_transaction, resolve_flag, freeze/unfreeze_wallet). Auditor sidebar now 6 links.
- **Demo data**: cleared fake flags; seeded a defensible cluster — mule pattern (3 beneficiaries → Fresh Grocers) + ben's Education velocity spike ₹100/₹150/₹4500 (tx 11 auto-flag 80, pending). Entire happy path verified live (freeze blocks spend → unfreeze restores). `npm run build` passes — 30 routes.

### Session 20 (Category Spending Limits + Analytics Multi-Month Fix)
- **Bug fix**: `/analytics/{user_id}` crashed with `TypeError: '<' not supported between instances of 'dict' and 'dict'` when a user had transactions across two or more months — `monthly_trend` sorted a list of dicts. Reproduced exactly as "analytics failed to load" after user1 (id 16) made a second-month spend. Fixed with `key=lambda x: x["month"]`.
- **Per-category spend limits (`FundType.spend_limit`)**: nullable column (ALTER TABLE migration). `GET/POST/PUT /fund-types` carry it; PUT updated to `UpdateFundTypePayload` with `exclude_unset`, so sending `spend_limit: null` clears a limit without touching name/description.
- **Rules-engine enforcement in `/spend`**: amount above the category limit is rejected automatically — `400 "Amount ₹X exceeds the {category} spending limit of ₹Y set by the auditor"`. Auto-enforced, no manual approval.
- **Auditor Spending Limits UI** (`/auditor/limits`): per-category table, live edit/save/clear, explainer card, status chips. Auditor sidebar now 7 links.
- **Fraud heuristic upgraded**: dashboard + Investigate modal now compare each tx against its category spending limit (+25 risk, "Exceeds {category} spending limit") instead of the flat ₹5,000 rule alone (₹5,000 still used as fallback when no limit set).
- **Pay page transparency**: beneficiary category dropdown + inline hint now show the auditor-set single-spend limit for that category.
- **Demo data**: seeded limits Food 1000 / Medicine 1500 / Education 3000, which surfaces user16's historical ₹32,500 Education spend + ben's ₹4,500 as over-limit flags (tx 13 + tx 11, both pending).
- Also killed a lingering duplicate uvicorn leftover listening on port 8000 (stale process serving old code — restart flakiness from the `ChildProcess.kill` quirk). Verified: analytics 200 for multi-month users, over-limit spend rejected live, limit edits round-trip. `npm run build` passed — 31 routes.

### Session 21 (Programmable Spend Rules — Amount Caps + Rolling Frequency Caps)
- **`SpendRule` model** (`spend_rules` table, one per fund_type, fund_type_id UNIQUE): `max_amount` (₹ single-spend cap, nullable), `max_count` (spends allowed within window, nullable), `window_days` (rolling window, nullable), `description`, `enabled`. **Supersedes `FundType.spend_limit`** — migration carried old values forward into `max_amount` once, then nulled the legacy column. `spend_limit` removed from `/fund-types` request/response payloads entirely.
- **Endpoints**: `GET /spend-rules` (joined w/ fund-type name), `PUT /spend-rules/{fund_type_id}` (upsert). Validation: `max_count` and `window_days` must be set together (400 otherwise); positive-value checks on cap/count/window; `exclude_unset` so explicit null clears a restriction. Audit action `update_spend_rule`.
- **`/spend` enforcement (auto, no manual approval)**: amount > `max_amount` → 400 `"Amount ₹X exceeds the {category} spend cap of ₹Y set by the auditor"`; sender already at `max_count` **non-Refunded** same-category spends within `window_days` → 400 `"{Category}: only N spend(s) allowed every M days — this beneficiary has already reached the auditor-set rule"`. Both checks gated on `enabled=True`.
- **Fraud heuristics upgraded** (dashboard + Investigate modal): each tx compared to its category rule — over-cap (+25, "Exceeds {category} spend cap (₹X)") and frequency breach `sameCat > max_count` within the rolling window (+30, "{Category} frequency rule — N spends in M days (max X)"); ₹5,000 kept as fallback for no-cap categories. Velocity check now filtered to active (Approved/Disputed) statuses; **removed a duplicated vendor-concentration block** (was adding +40 instead of +20).
- **Auditor Spend Rules UI** (`/auditor/limits`): per-category editor with Spend Cap ₹ + Max Spends + Within (days) + Enabled toggle, auto-generated rule summary, "No restriction"/"Paused" chips. Sidebar label renamed "Spending Limits" → "Spend Rules".
- **Pay page**: category dropdown + inline hint now show the full rule summary (e.g. "Max ₹30,000 per spend · max 1 Education spend per 120 days").
- **Demo rules seeded**: Food ₹1,000 cap · max 4/day; Medicine ₹2,000 cap · max 2 per 21d; Education ₹30,000 cap · max 1 per 120d. Live-verified: Education ± frequency rejections (ben + user16), Medicine rejection (user16 at 3/21d), Food cap rejection (₹1,500 > ₹1,000), null-clear + enable-toggle round-trips.
- **Demo data impact**: with Education "1 per 120 days", ben's tx10/11 (2–3 Education buys in minutes) now flag via frequency (+30) → dashboard flags: tx10 (65), tx11 (65 Velocity+frequency), tx13 (70 high-value+over-cap); tx13 + tx11 stayed pending flags, tx10 auto-persists new.
- **Cleanup**: test-artifact vendors "Test Vendor Biz" + "Max Foods" (no transactions) flipped approved → rejected so they no longer clutter the pay page / approved lists. Backend restarted fresh (was serving pre-rules code). `npm run build` passed — 31 routes.
