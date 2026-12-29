import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.chdir(os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal, engine, Base
from models import FundType, User, Vendor, SpendRule
from passlib.context import CryptContext

Base.metadata.create_all(bind=engine)
db = SessionLocal()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

existing_ft = {ft.name for ft in db.query(FundType).all()}
expected = {"Food": "For food and groceries", "Medicine": "For medical expenses", "Education": "For educational expenses"}
for name, desc in expected.items():
    if name not in existing_ft:
        db.add(FundType(name=name, description=desc))
        print(f"Added fund type: {name}")

# ── Spend rules (supersede the old fund_types.spend_limit single-field limit) ──
# Rules are programmable per category: an amount cap and/or a rolling-window
# frequency cap. Both are auto-enforced by the spend endpoint.
DEMO_RULES = {
    "Food": {
        "max_amount": 1000, "max_count": 4, "window_days": 1,
        "description": "No more than ₹1,000 per spend · max 4 Food spends per day",
        "enabled": True,
    },
    "Medicine": {
        "max_amount": 2000, "max_count": 2, "window_days": 21,
        "description": "No more than ₹2,000 per spend · max 2 Medicine spends per 21 days",
        "enabled": True,
    },
    "Education": {
        "max_amount": 30000, "max_count": 1, "window_days": 120,
        "description": "No more than ₹30,000 per spend · max 1 Education spend per 120 days",
        "enabled": True,
    },
}

for ft in db.query(FundType).all():
    # fetch/create the rule ONCE per category (no read-after-add → no autoflush double-insert)
    rule = db.query(SpendRule).filter(SpendRule.fund_type_id == ft.id).first()
    if rule is None:
        rule = SpendRule(fund_type_id=ft.id)
        db.add(rule)

    changed = False
    # carry any older single-spend limit forward as rule max_amount once
    if ft.spend_limit is not None and rule.max_amount is None:
        rule.max_amount = ft.spend_limit
        changed = True
    ft.spend_limit = None  # decommissioned in favour of spend_rules

    if demo := DEMO_RULES.get(ft.name):
        rule.max_amount = demo["max_amount"]
        rule.max_count = demo["max_count"]
        rule.window_days = demo["window_days"]
        rule.description = demo["description"]
        rule.enabled = demo["enabled"]
        changed = True

    if changed:
        print(f"Spend rule set: {ft.name} → {rule.description or 'carried forward'}")

db.commit()

gov_email = "gov@tracefund.gov"
if not db.query(User).filter(User.email == gov_email).first():
    db.add(User(
        name="Government Admin",
        email=gov_email,
        hashed_password=pwd_context.hash("admin123"),
        role="government",
    ))
    print(f"Created government user: {gov_email} / admin123")

if db.query(Vendor).count() == 0:
    vendor_users = [
        ("Fresh Grocers", "vendor1@tracefund.gov", "Food"),
        ("City Pharmacy", "vendor2@tracefund.gov", "Medicine"),
        ("PharmaCorp", "vendor3@tracefund.gov", "Medicine"),
        ("National Bookstore", "vendor4@tracefund.gov", "Education"),
        ("GreenMart", "vendor5@tracefund.gov", "Food"),
    ]
    for vname, vemail, vcat in vendor_users:
        if not db.query(User).filter(User.email == vemail).first():
            db.add(User(
                name=vname,
                email=vemail,
                hashed_password=pwd_context.hash("vendor123"),
                role="vendor",
            ))
    db.commit()

    vendors = [
        Vendor(user_id=db.query(User).filter(User.email == "vendor1@tracefund.gov").first().id, business_name="Fresh Grocers", category="Food", approval_status="approved"),
        Vendor(user_id=db.query(User).filter(User.email == "vendor2@tracefund.gov").first().id, business_name="City Pharmacy", category="Medicine", approval_status="approved"),
        Vendor(user_id=db.query(User).filter(User.email == "vendor3@tracefund.gov").first().id, business_name="PharmaCorp", category="Medicine", approval_status="approved"),
        Vendor(user_id=db.query(User).filter(User.email == "vendor4@tracefund.gov").first().id, business_name="National Bookstore", category="Education", approval_status="approved"),
        Vendor(user_id=db.query(User).filter(User.email == "vendor5@tracefund.gov").first().id, business_name="GreenMart", category="Food", approval_status="approved"),
    ]
    db.add_all(vendors)
    print(f"Added {len(vendors)} vendors")

db.commit()
db.close()
print("Done")
