import logging
import os
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func
from passlib.context import CryptContext
from database import engine, get_db, Base
from models import User, FundType, Wallet, Vendor, Transaction, FundRequest, AuditLog, FraudFlag, SpendRule
from datetime import datetime, timezone, timedelta
from blockchain import TraceFundBridge, BLOCKCHAIN_ENABLED

Base.metadata.create_all(bind=engine)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("tracefund")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app = FastAPI(title="TraceFund API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──── Blockchain Bridge (lazy init — connects on first use) ────
bridge = TraceFundBridge()

@app.on_event("startup")
def startup():
    if BLOCKCHAIN_ENABLED:
        if bridge.is_connected():
            logger.info("Blockchain integration ACTIVE")
        else:
            logger.warning("Blockchain enabled but not connected — check RPC_URL and CONTRACT_ADDRESS")
    else:
        logger.info("Blockchain integration DISABLED (SQLite only)")


def log_audit(db: Session, user_id: int | None, action: str, target_type: str, target_id: int | None = None, details: str = ""):
    entry = AuditLog(user_id=user_id, action=action, target_type=target_type, target_id=target_id, details=details)
    db.add(entry)
    db.commit()


def credit_wallet(db: Session, beneficiary_id: int, fund_type_id: int, amount: float):
    """Add funds to a beneficiary's wallet for a fund type, creating the row if needed."""
    wallet = db.query(Wallet).filter(
        Wallet.user_id == beneficiary_id,
        Wallet.fund_type_id == fund_type_id,
    ).first()
    if wallet:
        wallet.balance += amount
    else:
        wallet = Wallet(user_id=beneficiary_id, fund_type_id=fund_type_id, balance=amount)
        db.add(wallet)
    db.commit()
    db.refresh(wallet)
    bridge.issue_fund(beneficiary_id, fund_type_id, amount)
    return wallet


class RegisterPayload(BaseModel):
    name: str
    email: str
    password: str
    role: str


class LoginPayload(BaseModel):
    email: str
    password: str


class CreateStaffPayload(BaseModel):
    """Payload for a government admin creating another government/auditor account."""
    name: str
    email: str
    password: str
    role: str


class IssueFundPayload(BaseModel):
    beneficiary_id: int
    fund_type_id: int
    amount: float


class SpendPayload(BaseModel):
    sender_id: int
    vendor_id: int
    fund_type_id: int
    amount: float


class VendorPayload(BaseModel):
    user_id: int
    business_name: str
    category: str


class FundTypePayload(BaseModel):
    name: str
    description: str = ""


class UpdateFundTypePayload(BaseModel):
    name: str | None = None
    description: str | None = None


class SpendRulePayload(BaseModel):
    """Programmable spending rule for a fund category. Both max_count and
    window_days must be set together — max_count without a window (or vice
    versa) is rejected. Explicit null clears the corresponding restriction."""
    max_amount: float | None = None
    max_count: int | None = None
    window_days: int | None = None
    description: str | None = None
    enabled: bool | None = None


class FundRequestPayload(BaseModel):
    user_id: int
    fund_type_id: int
    amount: float


class DisputePayload(BaseModel):
    reason: str = ""


class ReviewNotePayload(BaseModel):
    note: str = ""


class ResolvePayload(BaseModel):
    action: str  # "refund" or "clear"
    reason: str = ""


class FlagPayload(BaseModel):
    risk_score: float
    reason: str = ""
    flagged_by: int | None = None


class ResolveFlagPayload(BaseModel):
    action: str  # "cleared" or "confirmed"
    reviewer_id: int | None = None
    reason: str = ""


@app.get("/")
def root():
    return {"message": "TraceFund API is running"}


VALID_ROLES = {"government", "beneficiary", "vendor", "auditor"}
# Roles that can self-register publicly. Government and auditor accounts are
# created only by an existing government admin (see POST /admin/users).
SELF_REGISTER_ROLES = {"beneficiary", "vendor"}

@app.post("/register")
def register(payload: RegisterPayload, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    if payload.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="Invalid role")
    if payload.role not in SELF_REGISTER_ROLES:
        raise HTTPException(status_code=400, detail="Self-registration is only available for beneficiaries and vendors")
    if len(payload.password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters")

    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=pwd_context.hash(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Register user on-chain
    bridge.register_user(user.id)

    # Audit log
    log_audit(db, user.id, "register", "user", user.id, f"role={user.role}")

    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}


# Staff roles that a government admin may provision. Beneficiaries and vendors
# self-register via POST /register instead.
STAFF_ROLES = {"government", "auditor"}


@app.post("/admin/users")
def create_staff_user(payload: CreateStaffPayload, db: Session = Depends(get_db)):
    """Allow a government admin to create additional government and auditor accounts."""
    if payload.role not in STAFF_ROLES:
        raise HTTPException(status_code=400, detail="Admin can only create government or auditor accounts")

    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    if len(payload.password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters")

    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=pwd_context.hash(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    bridge.register_user(user.id)
    log_audit(db, user.id, "admin_create_user", "user", user.id, f"role={user.role}")

    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}


@app.post("/login")
def login(payload: LoginPayload, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not pwd_context.verify(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}


@app.post("/issue-fund")
def issue_fund(payload: IssueFundPayload, db: Session = Depends(get_db)):
    beneficiary = db.query(User).filter(User.id == payload.beneficiary_id).first()
    if not beneficiary:
        raise HTTPException(status_code=404, detail="Beneficiary not found")
    if beneficiary.role != "beneficiary":
        raise HTTPException(status_code=400, detail="Can only issue funds to beneficiary role")

    fund_type = db.query(FundType).filter(FundType.id == payload.fund_type_id).first()
    if not fund_type:
        raise HTTPException(status_code=404, detail="Fund type not found")

    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    wallet = credit_wallet(db, payload.beneficiary_id, payload.fund_type_id, payload.amount)

    # Audit log
    log_audit(db, payload.beneficiary_id, "issue_fund", "fund", wallet.id, f"type={fund_type.name}, amount={payload.amount}")

    return {"wallet_id": wallet.id, "user_id": wallet.user_id, "fund_type": fund_type.name, "balance": wallet.balance}


@app.post("/fund-requests")
def create_fund_request(payload: FundRequestPayload, db: Session = Depends(get_db)):
    """Beneficiary applies for a welfare/disaster subsidy (apply → pending)."""
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role != "beneficiary":
        raise HTTPException(status_code=400, detail="Only beneficiaries can apply for funds")

    fund_type = db.query(FundType).filter(FundType.id == payload.fund_type_id).first()
    if not fund_type:
        raise HTTPException(status_code=404, detail="Fund type not found")
    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    req = FundRequest(
        user_id=payload.user_id,
        fund_type_id=payload.fund_type_id,
        amount=payload.amount,
        status="pending",
    )
    db.add(req)
    db.commit()
    db.refresh(req)

    log_audit(db, payload.user_id, "apply_fund", "fund_request", req.id, f"type={fund_type.name}, amount={payload.amount}")

    return {
        "id": req.id,
        "user_id": req.user_id,
        "fund_type": fund_type.name,
        "amount": req.amount,
        "status": req.status,
        "review_note": "",
        "date": req.created_at.isoformat() if req.created_at else "",
    }


@app.get("/fund-requests")
def list_fund_requests(user_id: int | None = None, status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(FundRequest)
    if user_id:
        q = q.filter(FundRequest.user_id == user_id)
    if status:
        q = q.filter(FundRequest.status == status)
    requests = q.order_by(FundRequest.created_at.desc()).all()

    result = []
    for r in requests:
        ft = db.query(FundType).filter(FundType.id == r.fund_type_id).first()
        u = db.query(User).filter(User.id == r.user_id).first()
        result.append({
            "id": r.id,
            "user_id": r.user_id,
            "user_name": u.name if u else "Unknown",
            "fund_type": ft.name if ft else "Unknown",
            "fund_type_id": r.fund_type_id,
            "amount": r.amount,
            "status": r.status,
            "review_note": r.review_note or "",
            "date": r.created_at.isoformat() if r.created_at else "",
        })
    return result


@app.post("/fund-requests/{request_id}/approve")
def approve_fund_request(request_id: int, payload: ReviewNotePayload | None = None, db: Session = Depends(get_db)):
    """Government approves an application and auto-issues the funds."""
    req = db.query(FundRequest).filter(FundRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Fund request not found")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail=f"Request is already {req.status}")

    note = (payload.note if payload else "").strip()
    req.status = "approved"
    req.review_note = note
    req.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(req)

    wallet = credit_wallet(db, req.user_id, req.fund_type_id, req.amount)

    fund_type = db.query(FundType).filter(FundType.id == req.fund_type_id).first()
    log_audit(db, req.user_id, "approve_fund_request", "fund_request", req.id,
              f"type={fund_type.name if fund_type else '?'}, amount={req.amount}, note={note}")

    return {
        "id": req.id,
        "status": req.status,
        "review_note": note,
        "wallet_id": wallet.id,
        "balance": wallet.balance,
    }


@app.post("/fund-requests/{request_id}/deny")
def deny_fund_request(request_id: int, payload: ReviewNotePayload | None = None, db: Session = Depends(get_db)):
    """Government denies an application — no funds are issued."""
    req = db.query(FundRequest).filter(FundRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Fund request not found")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail=f"Request is already {req.status}")

    note = (payload.note if payload else "").strip()
    req.status = "denied"
    req.review_note = note
    req.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(req)

    log_audit(db, req.user_id, "deny_fund_request", "fund_request", req.id, f"amount={req.amount}, note={note}")

    return {"id": req.id, "status": req.status, "review_note": note}


@app.get("/fund-types")
def list_fund_types(db: Session = Depends(get_db)):
    types = db.query(FundType).all()
    return [{"id": t.id, "name": t.name, "description": t.description} for t in types]


@app.post("/fund-types")
def create_fund_type(payload: FundTypePayload, db: Session = Depends(get_db)):
    existing = db.query(FundType).filter(FundType.name == payload.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Fund type already exists")

    ft = FundType(name=payload.name, description=payload.description)
    db.add(ft)
    db.commit()
    db.refresh(ft)

    # Add on-chain
    bridge.add_fund_type(ft.id, ft.name)

    log_audit(db, None, "create_fund_type", "fund_type", ft.id, f"name={ft.name}")

    return {"id": ft.id, "name": ft.name, "description": ft.description}


@app.put("/fund-types/{fund_type_id}")
def update_fund_type(fund_type_id: int, payload: UpdateFundTypePayload, db: Session = Depends(get_db)):
    ft = db.query(FundType).filter(FundType.id == fund_type_id).first()
    if not ft:
        raise HTTPException(status_code=404, detail="Fund type not found")

    if payload.name is not None:
        duplicate = db.query(FundType).filter(FundType.name == payload.name, FundType.id != fund_type_id).first()
        if duplicate:
            raise HTTPException(status_code=400, detail="Fund type name already taken")
        ft.name = payload.name
    if payload.description is not None:
        ft.description = payload.description

    changes = [f for f in ["name", "description"] if f in payload.model_dump(exclude_unset=True)]
    db.commit()
    db.refresh(ft)

    log_audit(db, None, "update_fund_type", "fund_type", ft.id, f"fields={','.join(changes)}")

    return {"id": ft.id, "name": ft.name, "description": ft.description}


@app.delete("/fund-types/{fund_type_id}")
def delete_fund_type(fund_type_id: int, db: Session = Depends(get_db)):
    ft = db.query(FundType).filter(FundType.id == fund_type_id).first()
    if not ft:
        raise HTTPException(status_code=404, detail="Fund type not found")

    # Check if any wallets or transactions use this fund type
    wallet_count = db.query(Wallet).filter(Wallet.fund_type_id == fund_type_id).count()
    tx_count = db.query(Transaction).filter(Transaction.fund_type_id == fund_type_id).count()
    if wallet_count > 0 or tx_count > 0:
        raise HTTPException(status_code=400, detail="Cannot delete — fund type is in use by wallets or transactions")

    db.delete(ft)
    db.commit()

    log_audit(db, None, "delete_fund_type", "fund_type", fund_type_id, f"name={ft.name}")

    return {"detail": f"Fund type '{ft.name}' deleted"}


@app.get("/spend-rules")
def list_spend_rules(db: Session = Depends(get_db)):
    """All auditor-set spending rules, one per fund category (linked by fund_type)."""
    rules = db.query(SpendRule).order_by(SpendRule.id).all()
    ft_names = {ft.id: ft.name for ft in db.query(FundType).all()}
    return [
        {
            "id": rule.id,
            "fund_type_id": rule.fund_type_id,
            "fund_type": ft_names.get(rule.fund_type_id, "Unknown"),
            "max_amount": rule.max_amount,
            "max_count": rule.max_count,
            "window_days": rule.window_days,
            "description": rule.description,
            "enabled": rule.enabled,
        }
        for rule in rules
    ]


@app.put("/spend-rules/{fund_type_id}")
def update_spend_rule(fund_type_id: int, payload: SpendRulePayload, db: Session = Depends(get_db)):
    """Create or update the programmable spending rule for a fund category.
    max_count and window_days must be provided together (both set or both null)."""
    ft = db.query(FundType).filter(FundType.id == fund_type_id).first()
    if not ft:
        raise HTTPException(status_code=404, detail="Fund type not found")

    updates = payload.model_dump(exclude_unset=True)

    if "max_count" in updates and "window_days" not in updates:
        raise HTTPException(status_code=400, detail="max_count and window_days must be set together")
    if "window_days" in updates and "max_count" not in updates:
        raise HTTPException(status_code=400, detail="max_count and window_days must be set together")

    if updates.get("max_amount") is not None and updates["max_amount"] <= 0:
        raise HTTPException(status_code=400, detail="max_amount must be positive (or null for no cap)")
    if updates.get("max_count") is not None and updates["max_count"] < 1:
        raise HTTPException(status_code=400, detail="max_count must be at least 1 (or null for no frequency cap)")
    if updates.get("window_days") is not None and updates["window_days"] < 1:
        raise HTTPException(status_code=400, detail="window_days must be at least 1 (or null for no window)")

    rule = db.query(SpendRule).filter(SpendRule.fund_type_id == fund_type_id).first()
    if not rule:
        rule = SpendRule(fund_type_id=fund_type_id)
        db.add(rule)

    for field in ["max_amount", "max_count", "window_days", "description", "enabled"]:
        if field in updates:
            setattr(rule, field, updates[field])

    db.commit()
    db.refresh(rule)

    log_audit(db, None, "update_spend_rule", "fund_type", fund_type_id,
              f"name={ft.name}, max_amount={rule.max_amount}, max_count={rule.max_count}, window_days={rule.window_days}, enabled={rule.enabled}")

    return {
        "id": rule.id,
        "fund_type_id": rule.fund_type_id,
        "fund_type": ft.name,
        "max_amount": rule.max_amount,
        "max_count": rule.max_count,
        "window_days": rule.window_days,
        "description": rule.description,
        "enabled": rule.enabled,
    }


@app.get("/users")
def list_users(role: str | None = None, db: Session = Depends(get_db)):
    q = db.query(User)
    if role:
        q = q.filter(User.role == role)
    users = q.all()
    return [{"id": u.id, "name": u.name, "email": u.email, "role": u.role} for u in users]


@app.get("/wallet/{user_id}")
def get_wallet(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    wallets = db.query(Wallet).filter(Wallet.user_id == user_id).all()
    balances = []
    for w in wallets:
        ft = db.query(FundType).filter(FundType.id == w.fund_type_id).first()
        balances.append({
            "fund_type": ft.name if ft else "Unknown",
            "balance": w.balance,
            "frozen": w.frozen,
            "wallet_id": w.id,
        })

    return {"user_id": user.id, "user_name": user.name, "balances": balances}


@app.get("/wallets")
def list_wallets(db: Session = Depends(get_db)):
    """All wallets across beneficiaries (auditor screen) — user, fund type, balance, frozen state."""
    wallets = db.query(Wallet).order_by(Wallet.user_id).all()
    result = []
    for w in wallets:
        u = db.query(User).filter(User.id == w.user_id).first()
        ft = db.query(FundType).filter(FundType.id == w.fund_type_id).first()
        result.append({
            "wallet_id": w.id,
            "user_id": w.user_id,
            "user_name": u.name if u else "Unknown",
            "fund_type": ft.name if ft else "Unknown",
            "balance": w.balance,
            "frozen": w.frozen,
        })
    return result


@app.post("/wallets/{wallet_id}/freeze")
def freeze_wallet(wallet_id: int, db: Session = Depends(get_db)):
    """Auditor freezes a wallet — future spends are rejected until unfrozen."""
    wallet = db.query(Wallet).filter(Wallet.id == wallet_id).first()
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found")
    if wallet.frozen:
        raise HTTPException(status_code=400, detail="Wallet already frozen")

    wallet.frozen = True
    db.commit()

    log_audit(db, None, "freeze_wallet", "wallet", wallet.id,
              f"user={wallet.user_id}, fund_type={wallet.fund_type_id}, balance={wallet.balance}")

    return {"wallet_id": wallet.id, "frozen": True}


@app.post("/wallets/{wallet_id}/unfreeze")
def unfreeze_wallet(wallet_id: int, db: Session = Depends(get_db)):
    wallet = db.query(Wallet).filter(Wallet.id == wallet_id).first()
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found")
    if not wallet.frozen:
        raise HTTPException(status_code=400, detail="Wallet is not frozen")

    wallet.frozen = False
    db.commit()

    log_audit(db, None, "unfreeze_wallet", "wallet", wallet.id,
              f"user={wallet.user_id}, fund_type={wallet.fund_type_id}")

    return {"wallet_id": wallet.id, "frozen": False}


@app.get("/analytics/{user_id}")
def spend_analytics(user_id: int, db: Session = Depends(get_db)):
    """Per-category spend, remaining balances and monthly trend for a beneficiary."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    wallets = db.query(Wallet).filter(Wallet.user_id == user_id).all()
    txs = db.query(Transaction).filter(Transaction.sender_id == user_id).all()

    active_statuses = {"Approved", "Disputed"}  # exclude Refunded from spend totals
    spendable_txs = [t for t in txs if t.status in active_statuses]

    by_type: dict[int, float] = {}
    by_month: dict[str, float] = {}
    for t in spendable_txs:
        by_type[t.fund_type_id] = by_type.get(t.fund_type_id, 0.0) + t.amount
        month = t.created_at.strftime("%Y-%m") if t.created_at else "unknown"
        by_month[month] = by_month.get(month, 0.0) + t.amount

    ft_names = {ft.id: ft.name for ft in db.query(FundType).all()}
    remaining_by_type = {}
    for w in wallets:
        remaining_by_type[w.fund_type_id] = remaining_by_type.get(w.fund_type_id, 0.0) + w.balance

    all_type_ids = set(remaining_by_type.keys()) | set(by_type.keys())
    category_spend = []
    for tid in all_type_ids:
        name = ft_names.get(tid, "Unknown")
        spent = round(by_type.get(tid, 0.0), 2)
        remaining = round(remaining_by_type.get(tid, 0.0), 2)
        category_spend.append({
            "fund_type": name,
            "spent": spent,
            "remaining": remaining,
            "issued": round(spent + remaining, 2),
        })
    category_spend.sort(key=lambda c: c["spent"], reverse=True)

    monthly_trend = sorted(
        [{"month": m, "spent": round(v, 2)} for m, v in by_month.items()],
        key=lambda x: x["month"],  # sort by month string, not by dict
    )

    return {
        "user_id": user.id,
        "user_name": user.name,
        "category_spend": category_spend,
        "monthly_trend": monthly_trend,
        "total_spent": round(sum(v for v in by_type.values()), 2),
        "total_remaining": round(sum(remaining_by_type.values()), 2),
        "total_issued": round(sum(by_type.values(), 0.0) + sum(remaining_by_type.values()), 2),
        "transaction_count": len(spendable_txs),
    }


@app.post("/vendors")
def register_vendor(payload: VendorPayload, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    existing = db.query(Vendor).filter(Vendor.user_id == payload.user_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="User already has a vendor profile")

    vendor = Vendor(
        user_id=payload.user_id,
        business_name=payload.business_name,
        category=payload.category,
        approval_status="pending",
    )
    db.add(vendor)
    db.commit()
    db.refresh(vendor)

    # Register vendor on-chain
    bridge.register_vendor(vendor.id, payload.user_id, payload.business_name, payload.category)

    # Audit log
    log_audit(db, payload.user_id, "register_vendor", "vendor", vendor.id, f"business={payload.business_name}, category={payload.category}")

    return {"id": vendor.id, "user_id": vendor.user_id, "business_name": vendor.business_name, "category": vendor.category, "approval_status": vendor.approval_status}


@app.get("/vendors")
def list_vendors(category: str | None = None, status: str | None = None, user_id: int | None = None, db: Session = Depends(get_db)):
    q = db.query(Vendor)
    if user_id:
        q = q.filter(Vendor.user_id == user_id)
    if category:
        q = q.filter(Vendor.category == category)
    if status:
        q = q.filter(Vendor.approval_status == status)
    elif not user_id:
        q = q.filter(Vendor.approval_status == "approved")
    vendors = q.all()
    return [{"id": v.id, "user_id": v.user_id, "business_name": v.business_name, "category": v.category, "approval_status": v.approval_status} for v in vendors]


@app.post("/vendors/{vendor_id}/approve")
def approve_vendor(vendor_id: int, db: Session = Depends(get_db)):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    if vendor.approval_status != "pending":
        raise HTTPException(status_code=400, detail=f"Vendor is already {vendor.approval_status}")

    vendor.approval_status = "approved"
    db.commit()
    db.refresh(vendor)

    # Approve vendor on-chain
    bridge.approve_vendor(vendor.id)

    # Audit log
    log_audit(db, vendor.user_id, "approve_vendor", "vendor", vendor.id, f"business={vendor.business_name}")

    return {"id": vendor.id, "business_name": vendor.business_name, "approval_status": vendor.approval_status}


@app.post("/vendors/{vendor_id}/reject")
def reject_vendor(vendor_id: int, db: Session = Depends(get_db)):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    if vendor.approval_status != "pending":
        raise HTTPException(status_code=400, detail=f"Vendor is already {vendor.approval_status}")

    vendor.approval_status = "rejected"
    db.commit()
    db.refresh(vendor)

    # Audit log
    log_audit(db, vendor.user_id, "reject_vendor", "vendor", vendor.id, f"business={vendor.business_name}")

    return {"id": vendor.id, "business_name": vendor.business_name, "approval_status": vendor.approval_status}


@app.post("/spend")
def spend(payload: SpendPayload, db: Session = Depends(get_db)):
    sender = db.query(User).filter(User.id == payload.sender_id).first()
    if not sender or sender.role != "beneficiary":
        raise HTTPException(status_code=400, detail="Invalid sender")

    vendor = db.query(Vendor).filter(Vendor.id == payload.vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")

    fund_type = db.query(FundType).filter(FundType.id == payload.fund_type_id).first()
    if not fund_type:
        raise HTTPException(status_code=404, detail="Fund type not found")

    if vendor.approval_status != "approved":
        raise HTTPException(status_code=400, detail="Vendor not approved")

    if vendor.category != fund_type.name:
        raise HTTPException(status_code=400, detail=f"Vendor not approved for {fund_type.name}")

    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    # ── Auditor-set programmable spending rules (auto-enforced, no manual approval) ──
    rule = db.query(SpendRule).filter(
        SpendRule.fund_type_id == payload.fund_type_id,
        SpendRule.enabled == True,
    ).first()

    if rule and rule.max_amount is not None and payload.amount > rule.max_amount:
        raise HTTPException(
            status_code=400,
            detail=f"Amount ₹{payload.amount:g} exceeds the {fund_type.name} spend cap of ₹{rule.max_amount:g} set by the auditor",
        )

    if rule and rule.max_count is not None and rule.window_days is not None:
        since = datetime.now(timezone.utc) - timedelta(days=rule.window_days)
        window_count = db.query(Transaction).filter(
            Transaction.sender_id == payload.sender_id,
            Transaction.fund_type_id == payload.fund_type_id,
            Transaction.status.in_(["Approved", "Disputed"]),
            Transaction.created_at >= since,
        ).count()
        if window_count >= rule.max_count:
            raise HTTPException(
                status_code=400,
                detail=f"{fund_type.name}: only {rule.max_count} spend(s) allowed every {rule.window_days} days — this beneficiary has already reached the auditor-set rule",
            )

    wallet = db.query(Wallet).filter(
        Wallet.user_id == payload.sender_id,
        Wallet.fund_type_id == payload.fund_type_id,
    ).first()

    if not wallet or wallet.balance < payload.amount:
        raise HTTPException(status_code=400, detail="Insufficient balance")

    if wallet.frozen:
        raise HTTPException(status_code=400, detail="Wallet frozen by auditor - spending blocked")

    # Execute spend on-chain (contract enforces category match + vendor approval + balance)
    chain_result = bridge.spend(payload.sender_id, payload.vendor_id, payload.fund_type_id, payload.amount)

    wallet.balance -= payload.amount
    tx = Transaction(
        sender_id=payload.sender_id,
        vendor_id=payload.vendor_id,
        fund_type_id=payload.fund_type_id,
        amount=payload.amount,
        status="Approved",
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)

    # Audit log
    log_audit(db, payload.sender_id, "spend", "transaction", tx.id, f"vendor={vendor.business_name}, type={fund_type.name}, amount={payload.amount}")

    return {
        "transaction_id": tx.id,
        "amount": tx.amount,
        "fund_type": fund_type.name,
        "vendor": vendor.business_name,
        "status": tx.status,
        "remaining_balance": wallet.balance,
        "chain_tx": chain_result,
    }


@app.get("/transactions")
def list_transactions(user_id: int | None = None, vendor_id: int | None = None, status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(Transaction)
    if user_id:
        q = q.filter(Transaction.sender_id == user_id)
    if vendor_id:
        q = q.filter(Transaction.vendor_id == vendor_id)
    if status:
        q = q.filter(Transaction.status == status)
    txs = q.order_by(Transaction.created_at.desc()).all()
    result = []
    for t in txs:
        ft = db.query(FundType).filter(FundType.id == t.fund_type_id).first()
        v = db.query(Vendor).filter(Vendor.id == t.vendor_id).first()
        result.append({
            "id": t.id,
            "amount": t.amount,
            "fund_type": ft.name if ft else "Unknown",
            "vendor_name": v.business_name if v else "Unknown",
            "status": t.status,
            "date": t.created_at.isoformat() if t.created_at else "",
        })
    return result


@app.get("/transactions/{transaction_id}")
def get_transaction(transaction_id: int, db: Session = Depends(get_db)):
    tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")

    ft = db.query(FundType).filter(FundType.id == tx.fund_type_id).first()
    v = db.query(Vendor).filter(Vendor.id == tx.vendor_id).first()
    sender = db.query(User).filter(User.id == tx.sender_id).first()

    return {
        "id": tx.id,
        "sender_id": tx.sender_id,
        "sender_name": sender.name if sender else "Unknown",
        "vendor_id": tx.vendor_id,
        "vendor_name": v.business_name if v else "Unknown",
        "fund_type": ft.name if ft else "Unknown",
        "amount": tx.amount,
        "status": tx.status,
        "date": tx.created_at.isoformat() if tx.created_at else "",
    }


@app.post("/transactions/{transaction_id}/dispute")
def dispute_transaction(transaction_id: int, payload: DisputePayload, db: Session = Depends(get_db)):
    """Beneficiary flags a wrong charge — status moves to Disputed for auditor review."""
    tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if tx.status != "Approved":
        raise HTTPException(status_code=400, detail=f"Cannot dispute transaction with status '{tx.status}'")

    tx.status = "Disputed"
    db.commit()
    db.refresh(tx)

    log_audit(db, tx.sender_id, "dispute", "transaction", tx.id,
              f"amount={tx.amount}, reason={payload.reason or 'not specified'}")

    return {"id": tx.id, "status": tx.status}


@app.post("/transactions/{transaction_id}/resolve")
def resolve_dispute(transaction_id: int, payload: ResolvePayload, db: Session = Depends(get_db)):
    """Auditor resolves a dispute. action='refund' restores the wallet balance; action='clear' keeps it spent."""
    tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if tx.status != "Disputed":
        raise HTTPException(status_code=400, detail=f"Cannot resolve transaction with status '{tx.status}'")

    if payload.action not in {"refund", "clear"}:
        raise HTTPException(status_code=400, detail="action must be 'refund' or 'clear'")

    if payload.action == "refund":
        wallet = db.query(Wallet).filter(
            Wallet.user_id == tx.sender_id,
            Wallet.fund_type_id == tx.fund_type_id,
        ).first()
        if not wallet:
            raise HTTPException(status_code=400, detail="Sender wallet missing — cannot refund")
        wallet.balance += tx.amount
        db.commit()
        tx.status = "Refunded"
    else:
        tx.status = "Approved"

    db.commit()
    db.refresh(tx)

    log_audit(db, tx.sender_id, "resolve_dispute", "transaction", tx.id,
              f"action={payload.action}, reason={payload.reason or 'not specified'}")

    return {"id": tx.id, "status": tx.status, "action": payload.action}


@app.post("/transactions/{transaction_id}/flag")
def flag_transaction(transaction_id: int, payload: FlagPayload, db: Session = Depends(get_db)):
    """Auditor tooling creates a persistent fraud flag for a transaction. Avoids duplicates while a flag is pending."""
    tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")

    existing = db.query(FraudFlag).filter(
        FraudFlag.transaction_id == transaction_id,
        FraudFlag.review_status == "pending",
    ).first()
    if existing:
        return {
            "id": existing.id,
            "transaction_id": existing.transaction_id,
            "risk_score": existing.risk_score,
            "reason": existing.reason,
            "review_status": existing.review_status,
            "duplicate": True,
        }

    flag = FraudFlag(
        transaction_id=transaction_id,
        risk_score=payload.risk_score,
        reason=payload.reason or "",
        flagged_by=payload.flagged_by,
        review_status="pending",
    )
    db.add(flag)
    db.commit()
    db.refresh(flag)

    log_audit(db, payload.flagged_by, "flag_transaction", "transaction", tx.id,
              f"risk_score={payload.risk_score}, reason={payload.reason or 'not specified'}")

    return {
        "id": flag.id,
        "transaction_id": flag.transaction_id,
        "risk_score": flag.risk_score,
        "reason": flag.reason,
        "review_status": flag.review_status,
    }


@app.get("/fraud-flags")
def list_fraud_flags(status: str | None = None, transaction_id: int | None = None, db: Session = Depends(get_db)):
    q = db.query(FraudFlag)
    if status:
        q = q.filter(FraudFlag.review_status == status)
    if transaction_id:
        q = q.filter(FraudFlag.transaction_id == transaction_id)
    flags = q.order_by(FraudFlag.created_at.desc()).all()
    result = []
    for f in flags:
        tx = db.query(Transaction).filter(Transaction.id == f.transaction_id).first()
        v = db.query(Vendor).filter(Vendor.id == tx.vendor_id).first() if tx else None
        ft = db.query(FundType).filter(FundType.id == tx.fund_type_id).first() if tx else None
        sender = db.query(User).filter(User.id == tx.sender_id).first() if tx else None
        reviewer = db.query(User).filter(User.id == f.reviewed_by).first()
        result.append({
            "id": f.id,
            "transaction_id": f.transaction_id,
            "risk_score": f.risk_score,
            "reason": f.reason,
            "review_status": f.review_status,
            "review_note": f.review_note,
            "created_at": f.created_at.isoformat() if f.created_at else "",
            "reviewed_at": f.reviewed_at.isoformat() if f.reviewed_at else "",
            "tx_amount": tx.amount if tx else None,
            "tx_status": tx.status if tx else None,
            "tx_date": tx.created_at.isoformat() if tx and tx.created_at else "",
            "vendor_name": v.business_name if v else "Unknown",
            "fund_type": ft.name if ft else "Unknown",
            "sender_name": sender.name if sender else "Unknown",
            "reviewer_name": reviewer.name if reviewer else None,
        })
    return result


@app.post("/fraud-flags/{flag_id}/resolve")
def resolve_flag(flag_id: int, payload: ResolveFlagPayload, db: Session = Depends(get_db)):
    """Auditor marks a flag as 'confirmed' (misuse) or 'cleared' (false positive)."""
    flag = db.query(FraudFlag).filter(FraudFlag.id == flag_id).first()
    if not flag:
        raise HTTPException(status_code=404, detail="Flag not found")
    if flag.review_status != "pending":
        raise HTTPException(status_code=400, detail=f"Flag already {flag.review_status}")

    if payload.action not in {"cleared", "confirmed"}:
        raise HTTPException(status_code=400, detail="action must be 'cleared' or 'confirmed'")

    flag.review_status = payload.action
    flag.reviewed_by = payload.reviewer_id
    flag.review_note = payload.reason or ""
    flag.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(flag)

    log_audit(db, payload.reviewer_id, "resolve_flag", "fraud_flag", flag.id,
              f"transaction={flag.transaction_id}, verdict={payload.action}, reason={payload.reason or 'not specified'}")

    return {
        "id": flag.id,
        "transaction_id": flag.transaction_id,
        "review_status": flag.review_status,
        "review_note": flag.review_note,
    }


@app.get("/vendors/{vendor_id}/settlement")
def vendor_settlement(vendor_id: int, db: Session = Depends(get_db)):
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")

    txs = db.query(Transaction).filter(Transaction.vendor_id == vendor_id).all()
    total_received = sum(t.amount for t in txs)
    tx_count = len(txs)

    # Breakdown by fund type
    category_breakdown = {}
    for t in txs:
        ft = db.query(FundType).filter(FundType.id == t.fund_type_id).first()
        cat = ft.name if ft else "Unknown"
        category_breakdown[cat] = category_breakdown.get(cat, 0) + t.amount

    return {
        "vendor_id": vendor.id,
        "business_name": vendor.business_name,
        "category": vendor.category,
        "approval_status": vendor.approval_status,
        "total_received": total_received,
        "transaction_count": tx_count,
        "category_breakdown": category_breakdown,
    }


@app.get("/blockchain/status")
def blockchain_status():
    """Check blockchain integration status."""
    return {
        "enabled": BLOCKCHAIN_ENABLED,
        "connected": bridge.is_connected(),
        "contract_address": bridge.contract.address if bridge.contract else None,
    }


@app.get("/blockchain/balance/{user_id}/{fund_type_id}")
def blockchain_balance(user_id: int, fund_type_id: int):
    """Get on-chain balance for a user + fund type."""
    balance = bridge.get_balance(user_id, fund_type_id)
    if balance is None:
        raise HTTPException(status_code=503, detail="Blockchain not available")
    return {"user_id": user_id, "fund_type_id": fund_type_id, "on_chain_balance": balance}


@app.get("/blockchain/transaction/{tx_id}")
def blockchain_transaction(tx_id: int):
    """Get an on-chain transaction record."""
    tx = bridge.get_transaction(tx_id)
    if tx is None:
        raise HTTPException(status_code=503, detail="Blockchain not available")
    return tx


@app.get("/audit-logs")
def list_audit_logs(user_id: int | None = None, action: str | None = None, limit: int = 50, db: Session = Depends(get_db)):
    q = db.query(AuditLog)
    if user_id:
        q = q.filter(AuditLog.user_id == user_id)
    if action:
        q = q.filter(AuditLog.action == action)
    logs = q.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": log.id,
            "user_id": log.user_id,
            "action": log.action,
            "target_type": log.target_type,
            "target_id": log.target_id,
            "details": log.details,
            "date": log.created_at.isoformat() if log.created_at else "",
        }
        for log in logs
    ]


@app.get("/stats")
def dashboard_stats(db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    beneficiaries = db.query(User).filter(User.role == "beneficiary").count()
    vendors_registered = db.query(Vendor).count()
    vendors_approved = db.query(Vendor).filter(Vendor.approval_status == "approved").count()
    vendors_pending = db.query(Vendor).filter(Vendor.approval_status == "pending").count()

    total_issued = db.query(func.coalesce(func.sum(Wallet.balance), 0)).scalar()
    total_spent = db.query(func.coalesce(func.sum(Transaction.amount), 0)).scalar()
    total_transactions = db.query(Transaction).count()

    # Breakdown by fund type
    fund_type_breakdown = []
    for ft in db.query(FundType).all():
        issued = db.query(func.coalesce(func.sum(Wallet.balance), 0)).filter(Wallet.fund_type_id == ft.id).scalar()
        spent = db.query(func.coalesce(func.sum(Transaction.amount), 0)).filter(Transaction.fund_type_id == ft.id).scalar()
        fund_type_breakdown.append({"name": ft.name, "issued": issued, "spent": spent})

    return {
        "total_users": total_users,
        "beneficiaries": beneficiaries,
        "vendors_registered": vendors_registered,
        "vendors_approved": vendors_approved,
        "vendors_pending": vendors_pending,
        "total_issued": total_issued,
        "total_spent": total_spent,
        "total_transactions": total_transactions,
        "fund_type_breakdown": fund_type_breakdown,
    }


@app.get("/public/stats")
def public_stats(db: Session = Depends(get_db)):
    """Aggregate stats for the public transparency dashboard — no personal data."""
    total_issued = db.query(func.coalesce(func.sum(Wallet.balance), 0)).scalar()
    total_spent = db.query(func.coalesce(func.sum(Transaction.amount), 0)).scalar()
    total_transactions = db.query(Transaction).count()
    vendors_approved = db.query(Vendor).filter(Vendor.approval_status == "approved").count()

    # Category-wise utilization
    categories = []
    for ft in db.query(FundType).all():
        spent = db.query(func.coalesce(func.sum(Transaction.amount), 0)).filter(Transaction.fund_type_id == ft.id).scalar()
        tx_count = db.query(Transaction).filter(Transaction.fund_type_id == ft.id).count()
        categories.append({"category": ft.name, "total_spent": spent, "transaction_count": tx_count})

    return {
        "total_issued": total_issued,
        "total_spent": total_spent,
        "total_transactions": total_transactions,
        "active_vendors": vendors_approved,
        "categories": categories,
    }
