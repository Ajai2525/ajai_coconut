"""
Seed realistic CocoSmart business records into PostgreSQL.
Creates users (owner, manager, accountant, operator, driver), parties,
45 days of Coconut & Copra purchases/sales, batches with moisture readings,
vehicles, drivers, linked trips, payments, expenses, and trains AI models.

Safe to run multiple times (skips if transactions already exist unless --reset is passed).
"""
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import random
import sys
import uuid

from app import create_app
from app.auth import hash_password
from app.extensions import db
from app.models import (
    Batch,
    CoconutTransaction,
    CopraTransaction,
    Driver,
    Expense,
    Party,
    Payment,
    ProductStock,
    StockMovement,
    Trip,
    User,
    Vehicle,
    to_float,
)
from app.services.ai.manager import retrain_all_models
from app.services.inventory import apply_stock_purchase, apply_stock_sale, ensure_product_stocks_seeded


def seed(reset: bool = False):
    app = create_app()
    with app.app_context():
        if reset:
            db.drop_all()
            db.create_all()
            ensure_product_stocks_seeded()

        # 1. Seed Users (always ensure demo accounts exist)
        demo_users = [
            ("owner", "owner@cocosmart.in", "Arjun Sundaram (Owner)", "owner123", "owner"),
            ("manager", "manager@cocosmart.in", "Kavitha Nair (Manager)", "manager123", "manager"),
            ("accountant", "accounts@cocosmart.in", "Ramesh Iyer (Accountant)", "account123", "accountant"),
            ("operator", "ops@cocosmart.in", "Murugan K (Yard Operator)", "operator123", "operator"),
            ("driver", "driver@cocosmart.in", "Selvam P (Fleet Driver)", "driver123", "driver"),
        ]
        for uname, email, full_name, pw, role in demo_users:
            if not User.query.filter_by(username=uname).first():
                db.session.add(User(
                    username=uname,
                    email=email,
                    full_name=full_name,
                    password_hash=hash_password(pw),
                    role=role,
                    preferred_language="en",
                ))
        db.session.commit()

        if CoconutTransaction.query.count() > 0 or CopraTransaction.query.count() > 0:
            print("Database already contains transactions. Skipping demo seed (pass --reset to recreate).")
            return

        owner = User.query.filter_by(username="owner").first()

        # 2. Seed Customers & Suppliers
        parties_data = [
            ("Pollachi Green Farms Co-op", "supplier", "coconut", "9842211001", "Pollachi", "Tamil Nadu"),
            ("Udumalpet Coconut Growers", "supplier", "coconut", "9842211002", "Udumalpet", "Tamil Nadu"),
            ("Kangeyam Copra Mills & Dryers", "supplier", "copra", "9842211003", "Kangeyam", "Tamil Nadu"),
            ("Kozhikode Heritage Copra Traders", "supplier", "copra", "9842211004", "Kozhikode", "Kerala"),
            ("Chennai Fresh Tender Mart", "customer", "coconut", "9840122001", "Chennai", "Tamil Nadu"),
            ("Bengaluru Agro Wholesalers", "customer", "both", "9845022002", "Bengaluru", "Karnataka"),
            ("Coimbatore Pure Oil Mill", "customer", "copra", "9842222003", "Coimbatore", "Tamil Nadu"),
            ("Madurai Sri Lakshmi Oils", "customer", "copra", "9842122004", "Madurai", "Tamil Nadu"),
            ("Hyderabad Tropical Distributors", "customer", "coconut", "9849022005", "Hyderabad", "Telangana"),
        ]
        suppliers_coco, suppliers_copra, custs_coco, custs_copra = [], [], [], []
        for name, ptype, div, phone, city, state in parties_data:
            p = Party(
                name=name,
                party_type=ptype,
                division_focus=div,
                phone=phone,
                email=f"{name.lower().split()[0]}@example.in",
                city=city,
                state=state,
                credit_limit=Decimal("250000.00"),
            )
            db.session.add(p)
            db.session.flush()
            if ptype == "supplier":
                if div in ("coconut", "both"):
                    suppliers_coco.append(p)
                if div in ("copra", "both"):
                    suppliers_copra.append(p)
            else:
                if div in ("coconut", "both"):
                    custs_coco.append(p)
                if div in ("copra", "both"):
                    custs_copra.append(p)

        # 3. Vehicles & Drivers
        v1 = Vehicle(registration_number="TN-41-AB-4521", vehicle_type="Truck", model_name="Ashok Leyland Ecomet", capacity_kg=10000, fuel_type="Diesel", odometer_km=64200, next_maintenance_km=65000, next_maintenance_date=date.today() + timedelta(days=12), status="available")
        v2 = Vehicle(registration_number="TN-38-CD-8890", vehicle_type="Mini Lorry", model_name="Tata 407", capacity_kg=4500, fuel_type="Diesel", odometer_km=48900, next_maintenance_km=48500, next_maintenance_date=date.today() - timedelta(days=3), status="available")
        v3 = Vehicle(registration_number="KL-11-EF-2034", vehicle_type="Pickup", model_name="Mahindra Bolero Pik-Up", capacity_kg=2200, fuel_type="Diesel", odometer_km=31200, next_maintenance_km=35000, next_maintenance_date=date.today() + timedelta(days=45), status="available")
        db.session.add_all([v1, v2, v3])

        d1 = Driver(name="Selvam Palanisamy", phone="9842255101", license_number="TN4120180004512", license_expiry=date.today() + timedelta(days=400), monthly_salary=22000)
        d2 = Driver(name="Karthik Raja", phone="9842255102", license_number="TN3820190009123", license_expiry=date.today() + timedelta(days=280), monthly_salary=20000)
        d3 = Driver(name="Babu George", phone="9847055103", license_number="KL1120200003381", license_expiry=date.today() + timedelta(days=520), monthly_salary=21000)
        db.session.add_all([d1, d2, d3])
        db.session.flush()

        rng = random.Random(42)
        today = date.today()
        vehicles = [v1, v2, v3]
        drivers = [d1, d2, d3]

        # 4. Generate 45 days of chronological purchases & sales across all 5 categories
        for day_offset in range(44, -1, -1):
            tx_dt = today - timedelta(days=day_offset)
            trend_factor = (44 - day_offset) * 0.04  # gentle upward price drift

            # --- Coconut Purchases (every 2 days) ---
            if day_offset % 2 == 0:
                for cat, base_p, qty_range in [
                    ("green_coconut", 21.5, (700, 1100)),
                    ("black_coconut", 24.5, (500, 850)),
                ]:
                    sup = rng.choice(suppliers_coco)
                    qty = rng.randint(*qty_range)
                    price = round(base_p + trend_factor * 0.6 + rng.uniform(-0.8, 0.9), 2)
                    total = round(qty * price, 2)
                    paid = total if day_offset > 6 else round(total * 0.7, 2)
                    status = "paid" if paid >= total else "partial"

                    b = Batch(
                        batch_code=f"BAT-CC-{tx_dt.strftime('%m%d')}-{cat[:2].upper()}-{rng.randint(10,99)}",
                        division="coconut",
                        category_code=cat,
                        supplier_id=sup.id,
                        initial_qty=Decimal(qty),
                        remaining_qty=Decimal(qty),
                        unit="pieces",
                        quality_grade="A",
                    )
                    db.session.add(b)
                    db.session.flush()

                    tx = CoconutTransaction(
                        invoice_number=f"CC-PUR-{tx_dt.strftime('%Y%m%d')}-{cat[:2].upper()}{day_offset:02d}",
                        tx_type="purchase",
                        category_code=cat,
                        tx_date=tx_dt,
                        party_id=sup.id,
                        batch_id=b.id,
                        quantity_pieces=qty,
                        unit_price=Decimal(f"{price:.2f}"),
                        subtotal=Decimal(f"{total:.2f}"),
                        total_amount=Decimal(f"{total:.2f}"),
                        paid_amount=Decimal(f"{paid:.2f}"),
                        payment_status=status,
                        created_by=owner.id,
                    )
                    db.session.add(tx)
                    db.session.flush()
                    apply_stock_purchase(cat, qty, price, movement_date=tx_dt, reference_type="coconut_purchase", reference_id=tx.id, user_id=owner.id)
                    sup.payable_balance = Decimal(f"{to_float(sup.payable_balance) + (total - paid):.2f}")

            # --- Coconut Sales (almost every day, including today!) ---
            if day_offset % 1 == 0:
                for cat, base_s, qty_range in [
                    ("green_coconut", 31.0, (250, 480)),
                    ("black_coconut", 35.0, (180, 350)),
                ]:
                    stk = ProductStock.query.filter_by(category_code=cat).first()
                    qty = min(rng.randint(*qty_range), max(0, int(float(stk.current_stock) - 50)))
                    if qty <= 0:
                        continue
                    cust = rng.choice(custs_coco)
                    price = round(base_s + trend_factor + rng.uniform(-1.0, 1.2), 2)
                    total = round(qty * price, 2)
                    paid = total if day_offset > 10 else round(total * 0.55, 2)
                    status = "paid" if paid >= total else "partial"

                    tx = CoconutTransaction(
                        invoice_number=f"CC-SAL-{tx_dt.strftime('%Y%m%d')}-{cat[:2].upper()}{day_offset:02d}",
                        tx_type="sale",
                        category_code=cat,
                        tx_date=tx_dt,
                        party_id=cust.id,
                        quantity_pieces=qty,
                        unit_price=Decimal(f"{price:.2f}"),
                        subtotal=Decimal(f"{total:.2f}"),
                        total_amount=Decimal(f"{total:.2f}"),
                        paid_amount=Decimal(f"{paid:.2f}"),
                        payment_status=status,
                        created_by=owner.id,
                    )
                    db.session.add(tx)
                    db.session.flush()
                    _, cogs = apply_stock_sale(cat, qty, movement_date=tx_dt, reference_type="coconut_sale", reference_id=tx.id, user_id=owner.id)
                    tx.cogs_amount = Decimal(f"{cogs:.2f}")
                    cust.receivable_balance = Decimal(f"{to_float(cust.receivable_balance) + (total - paid):.2f}")

                    # Link a transport trip every 5 days for Coconut
                    if day_offset % 5 == 0 and cat == "green_coconut":
                        veh = vehicles[day_offset % len(vehicles)]
                        drv = drivers[day_offset % len(drivers)]
                        dist = rng.choice([65, 110, 145, 220])
                        fuel = round(dist * 14.5 + rng.uniform(-100, 150), 2)
                        toll = round(dist * 2.0, 2)
                        maint = 4200.0 if day_offset == 15 else 0.0  # creates one unusual trip expense for AI!
                        tot_exp = round(fuel + toll + maint, 2)
                        db.session.add(Trip(
                            trip_code=f"TRP-CC-{tx_dt.strftime('%m%d')}-{day_offset:02d}",
                            trip_date=tx_dt,
                            vehicle_id=veh.id,
                            driver_id=drv.id,
                            division="coconut",
                            linked_tx_type="coconut_sale",
                            linked_tx_id=tx.id,
                            pickup_location="Pollachi Main Yard",
                            delivery_location=f"{cust.city} Market",
                            distance_km=Decimal(f"{dist:.2f}"),
                            loading_weight_kg=Decimal(f"{qty * 1.15:.2f}"),
                            unloading_weight_kg=Decimal(f"{qty * 1.13:.2f}"),
                            fuel_expense=Decimal(f"{fuel:.2f}"),
                            toll_expense=Decimal(f"{toll:.2f}"),
                            maintenance_expense=Decimal(f"{maint:.2f}"),
                            total_trip_expense=Decimal(f"{tot_exp:.2f}"),
                            transport_charge=Decimal(f"{tot_exp + 900:.2f}"),
                            is_external_revenue=False,
                            delivery_status="delivered" if day_offset > 0 else "in_transit",
                            created_by=owner.id,
                        ))

            # --- Copra Purchases (every 3 days across the 3 exact categories) ---
            if day_offset % 3 == 0:
                for cat, base_p, kg_range, moist_range in [
                    ("full_dry_copra", 116.0, (900, 1500), (5.2, 6.8)),
                    ("half_dry_copra", 90.0, (700, 1200), (11.5, 16.0)),
                    ("without_sulphur_copra", 126.0, (600, 1100), (5.5, 8.2)),
                ]:
                    sup = rng.choice(suppliers_copra)
                    kg = round(rng.uniform(*kg_range), 1)
                    bags = max(1, round(kg / 50.0))
                    price = round(base_p + trend_factor * 1.8 + rng.uniform(-2.0, 2.5), 2)
                    moist = round(rng.uniform(*moist_range), 2)
                    total = round(kg * price, 2)
                    paid = total if day_offset > 8 else round(total * 0.65, 2)
                    status = "paid" if paid >= total else "partial"

                    b = Batch(
                        batch_code=f"BAT-CP-{tx_dt.strftime('%m%d')}-{cat[:2].upper()}-{rng.randint(10,99)}",
                        division="copra",
                        category_code=cat,
                        supplier_id=sup.id,
                        initial_qty=Decimal(f"{kg:.3f}"),
                        remaining_qty=Decimal(f"{kg:.3f}"),
                        unit="kg",
                        bag_count=bags,
                        moisture_meter_percent=Decimal(f"{moist:.2f}"),
                        moisture_device="Digital Capacitance Meter",
                        moisture_measured_at=datetime.now(timezone.utc),
                        quality_grade="A" if moist < 7.0 else "B",
                    )
                    db.session.add(b)
                    db.session.flush()

                    tx = CopraTransaction(
                        invoice_number=f"CP-PUR-{tx_dt.strftime('%Y%m%d')}-{cat[:2].upper()}{day_offset:02d}",
                        tx_type="purchase",
                        category_code=cat,
                        tx_date=tx_dt,
                        party_id=sup.id,
                        batch_id=b.id,
                        quantity_kg=Decimal(f"{kg:.3f}"),
                        bag_count=bags,
                        bag_weight_kg=Decimal("50.00"),
                        price_per_kg=Decimal(f"{price:.2f}"),
                        moisture_meter_percent=Decimal(f"{moist:.2f}"),
                        quality_grade=b.quality_grade,
                        subtotal=Decimal(f"{total:.2f}"),
                        total_amount=Decimal(f"{total:.2f}"),
                        paid_amount=Decimal(f"{paid:.2f}"),
                        payment_status=status,
                        created_by=owner.id,
                    )
                    db.session.add(tx)
                    db.session.flush()
                    apply_stock_purchase(cat, kg, price, bags_delta=bags, movement_date=tx_dt, reference_type="copra_purchase", reference_id=tx.id, user_id=owner.id)
                    sup.payable_balance = Decimal(f"{to_float(sup.payable_balance) + (total - paid):.2f}")

            # --- Copra Sales (every 2 days, plus today) ---
            if day_offset % 2 == 0 or day_offset == 0:
                for cat, base_s, kg_range in [
                    ("full_dry_copra", 136.0, (400, 750)),
                    ("half_dry_copra", 108.0, (300, 550)),
                    ("without_sulphur_copra", 148.0, (250, 500)),
                ]:
                    stk = ProductStock.query.filter_by(category_code=cat).first()
                    avail = float(stk.current_stock)
                    kg = round(min(rng.uniform(*kg_range), max(0.0, avail - 80.0)), 1)
                    if kg <= 20:
                        continue
                    bags = max(1, round(kg / 50.0))
                    cust = rng.choice(custs_copra)
                    price = round(base_s + trend_factor * 2.1 + rng.uniform(-2.5, 3.0), 2)
                    total = round(kg * price, 2)
                    paid = total if day_offset > 9 else round(total * 0.6, 2)
                    status = "paid" if paid >= total else "partial"

                    tx = CopraTransaction(
                        invoice_number=f"CP-SAL-{tx_dt.strftime('%Y%m%d')}-{cat[:2].upper()}{day_offset:02d}",
                        tx_type="sale",
                        category_code=cat,
                        tx_date=tx_dt,
                        party_id=cust.id,
                        quantity_kg=Decimal(f"{kg:.3f}"),
                        bag_count=bags,
                        bag_weight_kg=Decimal("50.00"),
                        price_per_kg=Decimal(f"{price:.2f}"),
                        subtotal=Decimal(f"{total:.2f}"),
                        total_amount=Decimal(f"{total:.2f}"),
                        paid_amount=Decimal(f"{paid:.2f}"),
                        payment_status=status,
                        created_by=owner.id,
                    )
                    db.session.add(tx)
                    db.session.flush()
                    _, cogs = apply_stock_sale(cat, kg, bags_delta=bags, movement_date=tx_dt, reference_type="copra_sale", reference_id=tx.id, user_id=owner.id)
                    tx.cogs_amount = Decimal(f"{cogs:.2f}")
                    cust.receivable_balance = Decimal(f"{to_float(cust.receivable_balance) + (total - paid):.2f}")

                    if day_offset % 6 == 0 and cat == "full_dry_copra":
                        veh = vehicles[(day_offset + 1) % len(vehicles)]
                        drv = drivers[(day_offset + 1) % len(drivers)]
                        dist = rng.choice([90, 140, 185])
                        fuel = round(dist * 15.0, 2)
                        toll = round(dist * 2.2, 2)
                        tot_exp = round(fuel + toll, 2)
                        db.session.add(Trip(
                            trip_code=f"TRP-CP-{tx_dt.strftime('%m%d')}-{day_offset:02d}",
                            trip_date=tx_dt,
                            vehicle_id=veh.id,
                            driver_id=drv.id,
                            division="copra",
                            linked_tx_type="copra_sale",
                            linked_tx_id=tx.id,
                            pickup_location="Kangeyam Copra Godown",
                            delivery_location=f"{cust.city} Oil Mill",
                            distance_km=Decimal(f"{dist:.2f}"),
                            loading_weight_kg=Decimal(f"{kg:.3f}"),
                            unloading_weight_kg=Decimal(f"{round(kg * 0.992, 2):.3f}"),
                            fuel_expense=Decimal(f"{fuel:.2f}"),
                            toll_expense=Decimal(f"{toll:.2f}"),
                            maintenance_expense=Decimal("0.00"),
                            total_trip_expense=Decimal(f"{tot_exp:.2f}"),
                            transport_charge=Decimal(f"{tot_exp + 1100:.2f}"),
                            is_external_revenue=False,
                            delivery_status="delivered",
                            created_by=owner.id,
                        ))

        # 5. Seed Operating Expenses (including a rising trend + one anomalous expense for AI Profit Insights)
        expenses_seed = [
            (today - timedelta(days=38), "coconut", "labor", "Dehusking & sorting yard labor", 14500),
            (today - timedelta(days=35), "copra", "electricity", "Copra dryer kiln power bill", 11200),
            (today - timedelta(days=28), "coconut", "loading_unloading", "Warehouse loading crew", 9200),
            (today - timedelta(days=24), "copra", "packaging", "50kg jute & PP copra bags", 12800),
            (today - timedelta(days=19), "coconut", "labor", "Yard sorting & grading wages", 16800),
            (today - timedelta(days=14), "copra", "electricity", "Kiln & moisture lab electricity", 14900),
            (today - timedelta(days=10), "general", "rent", "Godown & office lease", 24000),
            (today - timedelta(days=7), "transport", "vehicle_maintenance", "TN-38-CD-8890 brake & clutch overhaul", 18500),
            (today - timedelta(days=4), "copra", "labor", "Copra drying yard wages", 19500),
            (today - timedelta(days=2), "general", "misc", "Emergency cold-storage generator rental (unusual)", 58500),
        ]
        for edt, div, cat, desc, amt in expenses_seed:
            db.session.add(Expense(
                expense_date=edt,
                division=div,
                category=cat,
                description=desc,
                amount=Decimal(f"{amt:.2f}"),
                payment_mode="bank_transfer",
                created_by=owner.id,
            ))

        db.session.commit()

        # 6. Train AI models on real seeded DB records
        retrain_res = retrain_all_models(horizon_days=14)
        print(f"Seeded CocoSmart database successfully! AI model runs trained: {retrain_res['retrained_count']}")


if __name__ == "__main__":
    seed(reset="--reset" in sys.argv)
