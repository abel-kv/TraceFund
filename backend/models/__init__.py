from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, UniqueConstraint, Boolean
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    role = Column(String, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    wallets = relationship("Wallet", back_populates="user")


class FundType(Base):
    __tablename__ = "fund_types"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    description = Column(String, default="")
    spend_limit = Column(Float, nullable=True)  # max ₹ a single spend may be per category; None = unrestricted
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class SpendRule(Base):
    """Auditor-set programmable spending rule attached to a fund category.
    Supersedes FundType.spend_limit (kept only as a legacy, now-null column).
    A rule can carry an amount cap and/or a rolling-window frequency cap."""
    __tablename__ = "spend_rules"

    id = Column(Integer, primary_key=True, index=True)
    fund_type_id = Column(Integer, ForeignKey("fund_types.id"), nullable=False, unique=True)
    max_amount = Column(Float, nullable=True)    # max ₹ per single spend; None = no amount cap
    max_count = Column(Integer, nullable=True)   # max spends allowed within the rolling window; None = no frequency cap
    window_days = Column(Integer, nullable=True) # rolling window length (days) for max_count
    description = Column(String, default="")
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    fund_type = relationship("FundType")


class Wallet(Base):
    __tablename__ = "wallets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    fund_type_id = Column(Integer, ForeignKey("fund_types.id"), nullable=False)
    balance = Column(Float, default=0.0)
    frozen = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="wallets")
    fund_type = relationship("FundType")

    __table_args__ = (UniqueConstraint("user_id", "fund_type_id", name="uq_user_fund_type"),)


class Vendor(Base):
    __tablename__ = "vendors"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    business_name = Column(String, nullable=False)
    category = Column(String, nullable=False)
    approval_status = Column(String, default="pending")  # pending, approved, rejected
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)
    fund_type_id = Column(Integer, ForeignKey("fund_types.id"), nullable=False)
    amount = Column(Float, nullable=False)
    status = Column(String, default="Approved")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class FundRequest(Base):
    __tablename__ = "fund_requests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    fund_type_id = Column(Integer, ForeignKey("fund_types.id"), nullable=False)
    amount = Column(Float, nullable=False)
    status = Column(String, default="pending")  # pending, approved, denied
    review_note = Column(String, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    reviewed_at = Column(DateTime, nullable=True)

    user = relationship("User")
    fund_type = relationship("FundType")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String, nullable=False)
    target_type = Column(String, nullable=False)  # user, vendor, fund, transaction
    target_id = Column(Integer, nullable=True)
    details = Column(String, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User")


class FraudFlag(Base):
    __tablename__ = "fraud_flags"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(Integer, ForeignKey("transactions.id"), nullable=False)
    risk_score = Column(Float, default=0.0)
    reason = Column(String, default="")
    flagged_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    review_status = Column(String, default="pending")  # pending, cleared, confirmed
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    review_note = Column(String, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    reviewed_at = Column(DateTime, nullable=True)

    transaction = relationship("Transaction")
    flagger = relationship("User", foreign_keys=[flagged_by])
    reviewer = relationship("User", foreign_keys=[reviewed_by])
