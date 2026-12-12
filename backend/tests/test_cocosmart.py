import io
import json
from datetime import date, timedelta
import numpy as np
import cv2
import pytest

from app import create_app
from app.auth import hash_password
from app.config import TestConfig
from app.extensions import db
from app.models import User
from app.services.inventory import ensure_product_stocks_seeded


@pytest.fixture()
def client():
    app = create_app(TestConfig)
    with app.app_context():
        db.drop_all()
        db.create_all()
        ensure_product_stocks_seeded()
        db.session.add(User(
            username="owner",
            email="owner@test.in",
            full_name="Test Owner",
            password_hash=hash_password("owner123"),
            role="owner",
        ))
        db.session.add(User(
            username="driver",
            email="driver@test.in",
            full_name="Test Driver",
            password_hash=hash_password("driver123"),
            role="driver",
        ))
        db.session.commit()
    with app.test_client() as c:
        yield c


def _login(client, username="owner", password="owner123"):
    resp = client.post("/api/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200
    return resp.get_json()["access_token"]


def test_negative_stock_and_category_validation(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}

    p_resp = client.post("/api/parties", json={"name": "Test Farm", "party_type": "both", "division_focus": "both"}, headers=hdrs)
    assert p_resp.status_code == 201
    party_id = p_resp.get_json()["party"]["id"]

    # Selling without stock -> must block negative stock
    sale_fail = client.post("/api/coconut/transactions", json={
        "tx_type": "sale",
        "category_code": "green_coconut",
        "party_id": party_id,
        "quantity_pieces": 50,
        "unit_price": 30,
    }, headers=hdrs)
    assert sale_fail.status_code == 400
    assert "Insufficient stock" in sale_fail.get_json()["error"]

    # Reject invented copra category
    bad_copra = client.post("/api/copra/transactions", json={
        "tx_type": "purchase",
        "category_code": "extra_special_copra",
        "party_id": party_id,
        "quantity_kg": 100,
        "price_per_kg": 120,
    }, headers=hdrs)
    assert bad_copra.status_code == 400

    # Purchase 200 green coconuts, sell 50
    pur = client.post("/api/coconut/transactions", json={
        "tx_type": "purchase",
        "category_code": "green_coconut",
        "party_id": party_id,
        "quantity_pieces": 200,
        "unit_price": 20,
        "paid_amount": 4000,
    }, headers=hdrs)
    assert pur.status_code == 201
    batch_code = pur.get_json()["transaction"]["batch_code"]

    sal = client.post("/api/coconut/transactions", json={
        "tx_type": "sale",
        "category_code": "green_coconut",
        "party_id": party_id,
        "quantity_pieces": 50,
        "unit_price": 32,
        "paid_amount": 1000,
    }, headers=hdrs)
    assert sal.status_code == 201
    assert sal.get_json()["transaction"]["cogs_amount"] == 1000.0

    # PDF invoice + QR batch traceability
    tx_id = sal.get_json()["transaction"]["id"]
    pdf_resp = client.get(f"/api/coconut/transactions/{tx_id}/invoice.pdf", headers=hdrs)
    assert pdf_resp.status_code == 200
    assert pdf_resp.data.startswith(b"%PDF")

    qr_resp = client.get(f"/api/admin/batches/{batch_code}/qr.png", headers=hdrs)
    assert qr_resp.status_code == 200
    assert qr_resp.data[:8] == b"\x89PNG\r\n\x1a\n"


def test_copra_units_weight_calculator_and_exports(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}
    pid = client.post("/api/parties", json={"name": "Kangeyam Dryer", "party_type": "both"}, headers=hdrs).get_json()["party"]["id"]

    # Purchase 2 tonnes of Without Sulphur Copra (2000 kg, 40 bags @ 50 kg)
    pur = client.post("/api/copra/transactions", json={
        "tx_type": "purchase",
        "category_code": "without_sulphur_copra",
        "party_id": pid,
        "input_unit": "tonnes",
        "quantity_value": 2,
        "bag_weight_kg": 50,
        "price_per_kg": 130,
        "moisture_meter_percent": 6.5,
        "paid_amount": 100000,
    }, headers=hdrs)
    assert pur.status_code == 201
    tx = pur.get_json()["transaction"]
    assert tx["quantity_kg"] == 2000.0
    assert tx["quantity_tonnes"] == 2.0
    assert tx["bag_count"] == 40
    assert tx["moisture_meter_percent"] == 6.5

    # Smart Weight Calculator
    calc = client.post("/api/copra/weight-calculator", json={
        "value": 2, "unit": "tonnes", "bag_weight_kg": 50, "moisture_percent": 12, "target_moisture_percent": 6
    }, headers=hdrs)
    assert calc.status_code == 200
    assert calc.get_json()["kg"] == 2000.0
    assert calc.get_json()["bags"] == 40.0
    assert calc.get_json()["moisture_adjustment"]["expected_shrinkage_kg"] > 0

    # Record payment and verify Excel + PDF P&L exports
    pay = client.post("/api/finance/payments", json={
        "direction": "paid_to_supplier", "party_id": pid, "amount": 50000, "linked_tx_type": "copra", "linked_tx_id": tx["id"]
    }, headers=hdrs)
    assert pay.status_code == 201

    assert client.get("/api/finance/report.pdf", headers=hdrs).data.startswith(b"%PDF")
    xlsx = client.get("/api/finance/report.xlsx", headers=hdrs)
    assert xlsx.status_code == 200
    assert xlsx.data[:2] == b"PK"


def test_ai_insufficient_data_guard_and_rbac_assistant(client):
    owner_token = _login(client, "owner", "owner123")
    driver_token = _login(client, "driver", "driver123")

    # Empty DB -> Price prediction MUST report Insufficient data
    pred = client.get("/api/ai/price-prediction", headers={"Authorization": f"Bearer {owner_token}"})
    assert pred.status_code == 200
    cats = pred.get_json()["categories"]
    assert len(cats) == 5
    for c in cats:
        assert c["status"] == "insufficient_data"
        assert c["message"] == "Insufficient data for reliable prediction"
        assert c["forecast"] == []

    # RBAC test: driver cannot query profit via AI assistant
    drv_ask = client.post(
        "/api/ai/assistant",
        json={"question": "What was this month's profit?"},
        headers={"Authorization": f"Bearer {driver_token}"},
    )
    assert drv_ask.status_code == 200
    assert drv_ask.get_json()["authorized"] is False

    own_ask = client.post(
        "/api/ai/assistant",
        json={"question": "What was this month's profit?"},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert own_ask.status_code == 200
    assert own_ask.get_json()["authorized"] is True


def test_ai_trained_price_and_demand_with_sufficient_history(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}
    pid = client.post("/api/parties", json={"name": "Pollachi Trader", "party_type": "both"}, headers=hdrs).get_json()["party"]["id"]

    # Seed 16 dated green_coconut sales across 25 days
    start = date.today() - timedelta(days=25)
    client.post("/api/coconut/transactions", json={
        "tx_type": "purchase", "category_code": "green_coconut", "party_id": pid,
        "tx_date": start.isoformat(), "quantity_pieces": 5000, "unit_price": 20, "paid_amount": 100000
    }, headers=hdrs)
    for i in range(15):
        dt = start + timedelta(days=i + 1 if i < 10 else i + 5)
        res = client.post("/api/coconut/transactions", json={
            "tx_type": "sale", "category_code": "green_coconut", "party_id": pid,
            "tx_date": dt.isoformat(), "quantity_pieces": 100 + i * 5, "unit_price": 30 + i * 0.3, "paid_amount": 1000
        }, headers=hdrs)
        assert res.status_code == 201

    retrain = client.post("/api/ai/retrain", json={"horizon_days": 7}, headers=hdrs)
    assert retrain.status_code == 200

    overview = client.get("/api/ai/overview?horizon_days=7", headers=hdrs).get_json()
    green_price = next(c for c in overview["price_predictions"]["categories"] if c["category_code"] == "green_coconut")
    assert green_price["status"] == "trained"
    assert len(green_price["forecast"]) == 7
    assert green_price["metrics"]["mae"] >= 0

    green_demand = next(c for c in overview["demand_forecast"]["categories"] if c["category_code"] == "green_coconut")
    assert green_demand["status"] == "trained"
    assert len(green_demand["forecast"]) == 7


def test_opencv_quality_analysis_and_moisture_separation(client):
    token = _login(client)
    img = np.full((240, 240, 3), 245, dtype=np.uint8)
    cv2.circle(img, (120, 120), 70, (40, 150, 55), -1)
    ok, buf = cv2.imencode(".png", img)
    assert ok

    resp = client.post(
        "/api/ai/quality-analysis",
        data={
            "category_code": "green_coconut",
            "moisture_meter_percent": "6.4",
            "moisture_device": "Meter-X1",
            "image": (io.BytesIO(buf.tobytes()), "test_green.png"),
        },
        content_type="multipart/form-data",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201
    analysis = resp.get_json()["analysis"]
    assert analysis["dominant_color_label"] == "Green / Fresh Husk"
    assert analysis["moisture_meter_percent"] == 6.4
    assert "cannot accurately determine internal" in analysis["scientific_disclaimer"].lower()


def test_no_double_counting_transport_and_backup_restore(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}

    pid = client.post("/api/parties", json={"name": "Oil Mill", "party_type": "both"}, headers=hdrs).get_json()["party"]["id"]
    vid = client.post("/api/transport/vehicles", json={"registration_number": "TN-99-AA-1111", "vehicle_type": "Truck"}, headers=hdrs).get_json()["vehicle"]["id"]
    did = client.post("/api/transport/drivers", json={"name": "Driver A", "phone": "9999999999", "license_number": "LIC123"}, headers=hdrs).get_json()["driver"]["id"]

    client.post("/api/copra/transactions", json={"tx_type": "purchase", "category_code": "full_dry_copra", "party_id": pid, "quantity_kg": 100, "price_per_kg": 100}, headers=hdrs)
    sal_id = client.post("/api/copra/transactions", json={"tx_type": "sale", "category_code": "full_dry_copra", "party_id": pid, "quantity_kg": 100, "price_per_kg": 140}, headers=hdrs).get_json()["transaction"]["id"]

    client.post("/api/transport/trips", json={
        "vehicle_id": vid, "driver_id": did, "division": "copra",
        "linked_tx_type": "copra_sale", "linked_tx_id": sal_id,
        "pickup_location": "Yard", "delivery_location": "Mill",
        "loading_weight_kg": 100, "fuel_expense": 1000, "transport_charge": 1500,
        "is_external_revenue": False, "delivery_status": "delivered",
    }, headers=hdrs)

    pnl = client.get("/api/finance/pnl", headers=hdrs).get_json()["combined"]
    assert pnl["total_revenue"] == 14000.0
    assert pnl["total_transportation_expenses"] == 1000.0
    assert pnl["net_profit"] == 3000.0

    backup = client.get("/api/admin/backup", headers=hdrs)
    assert backup.status_code == 200
    backup_json = json.loads(backup.data.decode("utf-8"))
    assert backup_json["system"] == "CocoSmart"
    restore = client.post("/api/admin/restore", json=backup_json, headers=hdrs)
    assert restore.status_code == 200


def test_qr_end_to_end_batch_traceability(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}

    pid = client.post("/api/parties", json={"name": "Batch Farm", "party_type": "both"}, headers=hdrs).get_json()["party"]["id"]
    vid = client.post("/api/transport/vehicles", json={"registration_number": "TN-41-TR-9001", "vehicle_type": "Truck"}, headers=hdrs).get_json()["vehicle"]["id"]
    did = client.post("/api/transport/drivers", json={"name": "Batch Driver", "phone": "9998887776", "license_number": "LIC-BT-1"}, headers=hdrs).get_json()["driver"]["id"]

    # 1. Purchase creates batch
    pur = client.post("/api/copra/transactions", json={
        "tx_type": "purchase", "category_code": "full_dry_copra", "party_id": pid,
        "quantity_kg": 500, "price_per_kg": 110, "moisture_meter_percent": 6.1,
    }, headers=hdrs).get_json()["transaction"]
    batch_id = pur["batch_id"]
    batch_code = pur["batch_code"]

    # 2. Sale linked explicitly to batch reduces remaining_qty
    sal = client.post("/api/copra/transactions", json={
        "tx_type": "sale", "category_code": "full_dry_copra", "party_id": pid,
        "batch_id": batch_id, "quantity_kg": 200, "price_per_kg": 140,
    }, headers=hdrs).get_json()["transaction"]
    assert sal["batch_id"] == batch_id

    # 3. Trip linked to sale inherits batch_id
    tr = client.post("/api/transport/trips", json={
        "vehicle_id": vid, "driver_id": did, "division": "copra",
        "linked_tx_type": "copra_sale", "linked_tx_id": sal["id"],
        "pickup_location": "Godown", "delivery_location": "Oil Mill",
        "loading_weight_kg": 200, "unloading_weight_kg": 199, "fuel_expense": 800, "delivery_status": "delivered",
    }, headers=hdrs).get_json()["trip"]
    assert tr["batch_id"] == batch_id

    # 4. Trace full 4-stage timeline
    trace = client.get(f"/api/admin/batches/{batch_code}", headers=hdrs).get_json()
    assert trace["batch"]["remaining_qty"] == 300.0
    stages = {ev["stage"] for ev in trace["timeline"]}
    assert stages == {"purchase", "inventory", "transportation", "sale"}


def test_what_if_profit_simulator_and_anomaly_detection(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}

    # Empty DB -> simulator returns insufficient_data without inventing numbers
    empty_sim = client.post("/api/finance/what-if", json={"copra_selling_price_pct": 10}, headers=hdrs).get_json()
    assert empty_sim["status"] == "insufficient_data"

    pid = client.post("/api/parties", json={"name": "Sim Party", "party_type": "both"}, headers=hdrs).get_json()["party"]["id"]
    vid = client.post("/api/transport/vehicles", json={"registration_number": "TN-55-SM-1000", "vehicle_type": "Truck"}, headers=hdrs).get_json()["vehicle"]["id"]
    did = client.post("/api/transport/drivers", json={"name": "Sim Driver", "phone": "9997776665", "license_number": "LIC-SM-1"}, headers=hdrs).get_json()["driver"]["id"]

    client.post("/api/coconut/transactions", json={
        "tx_type": "purchase", "category_code": "green_coconut", "party_id": pid,
        "quantity_pieces": 1000, "unit_price": 20, "paid_amount": 20000,
    }, headers=hdrs)
    # Create two identical duplicate sales on same day
    for _ in range(2):
        client.post("/api/coconut/transactions", json={
            "tx_type": "sale", "category_code": "green_coconut", "party_id": pid,
            "quantity_pieces": 100, "unit_price": 30, "paid_amount": 3000,
        }, headers=hdrs)

    # Normal expenses + 1 extreme outlier expense
    for amt in [1000, 1100, 1050, 980, 1020, 45000]:
        client.post("/api/finance/expenses", json={
            "division": "general", "category": "misc", "description": f"Expense {amt}", "amount": amt,
        }, headers=hdrs)

    # Transit weight discrepancy trip (1000 kg -> 850 kg = 15% loss)
    client.post("/api/transport/trips", json={
        "vehicle_id": vid, "driver_id": did, "division": "coconut",
        "pickup_location": "Yard", "delivery_location": "Market",
        "loading_weight_kg": 1000, "unloading_weight_kg": 850, "fuel_expense": 500, "delivery_status": "delivered",
    }, headers=hdrs)

    # Verify What-If Simulator math
    sim = client.post("/api/finance/what-if", json={
        "period_days": 30, "coconut_selling_price_pct": 10, "transport_cost_pct": 20,
    }, headers=hdrs).get_json()
    assert sim["status"] == "simulated"
    assert sim["baseline"]["total_revenue"] == 6000.0
    assert sim["simulated"]["total_revenue"] == 6600.0
    assert sim["simulated"]["total_transportation_expenses"] == 600.0

    # Verify AI Anomaly Detection catches expense outlier, transit weight discrepancy, and duplicate tx
    anom = client.get("/api/ai/anomalies", headers=hdrs).get_json()
    assert anom["summary"]["expense_anomaly_count"] >= 1
    assert anom["summary"]["stock_discrepancy_count"] >= 1
    assert anom["summary"]["duplicate_tx_count"] >= 1

    first_key = anom["duplicate_transactions"][0]["anomaly_key"]
    res_resp = client.post("/api/ai/anomalies/resolve", json={
        "anomaly_key": first_key, "anomaly_type": "duplicate_tx", "status": "resolved", "resolution_note": "Verified two separate trucks"
    }, headers=hdrs)
    assert res_resp.status_code == 200
    anom_open = client.get("/api/ai/anomalies?include_resolved=false", headers=hdrs).get_json()
    assert all(x["anomaly_key"] != first_key for x in anom_open["duplicate_transactions"])


def test_stage2_lead_time_payment_reminders_transport_opt_and_tare_yield(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}

    # 1. Lead-time configuration updates stock reorder recommendation
    lt_res = client.patch("/api/ai/stock-settings/green_coconut", json={"lead_time_days": 10}, headers=hdrs)
    assert lt_res.status_code == 200
    assert lt_res.get_json()["stock"]["lead_time_days"] == 10

    # 2. Bag tare & copra yield calculator
    calc = client.post("/api/copra/weight-calculator", json={
        "value": 1000, "unit": "kg", "bag_weight_kg": 50, "bag_count": 20, "tare_per_bag_kg": 0.5,
        "moisture_percent": 12, "target_moisture_percent": 6, "coconut_count": 5000, "avg_copra_grams_per_nut": 160,
    }, headers=hdrs).get_json()
    assert calc["total_tare_kg"] == 10.0
    assert calc["kg"] == 990.0
    assert calc["copra_yield"]["expected_dry_copra_kg"] == 800.0

    # 3. Historical late-payment & overdue reminder
    pid = client.post("/api/parties", json={"name": "Late Buyer", "party_type": "customer"}, headers=hdrs).get_json()["party"]["id"]
    sup_id = client.post("/api/parties", json={"name": "Coco Supplier", "party_type": "supplier"}, headers=hdrs).get_json()["party"]["id"]
    client.post("/api/coconut/transactions", json={
        "tx_type": "purchase", "category_code": "green_coconut", "party_id": sup_id,
        "tx_date": (date.today() - timedelta(days=30)).isoformat(), "quantity_pieces": 1000, "unit_price": 20, "paid_amount": 20000,
    }, headers=hdrs)
    client.post("/api/coconut/transactions", json={
        "tx_type": "sale", "category_code": "green_coconut", "party_id": pid,
        "tx_date": (date.today() - timedelta(days=25)).isoformat(),
        "due_date": (date.today() - timedelta(days=10)).isoformat(),
        "quantity_pieces": 200, "unit_price": 35, "paid_amount": 0,
    }, headers=hdrs)

    p_intel = client.get("/api/finance/payment-intelligence", headers=hdrs).get_json()
    assert p_intel["summary"]["overdue_invoice_count"] >= 1
    assert p_intel["customer_profiles"][0]["max_days_overdue"] >= 10
    rem = client.post("/api/finance/payment-reminders", json={
        "party_id": pid, "channel": "whatsapp", "message": p_intel["customer_profiles"][0]["suggested_reminder"],
    }, headers=hdrs)
    assert rem.status_code == 201

    # 4. Transportation cost optimisation (under-loaded heavy truck + fuel_liters)
    vid1 = client.post("/api/transport/vehicles", json={"registration_number": "TN-41-OPT-1", "vehicle_type": "Truck", "capacity_kg": 10000}, headers=hdrs).get_json()["vehicle"]["id"]
    vid2 = client.post("/api/transport/vehicles", json={"registration_number": "TN-41-OPT-2", "vehicle_type": "Pickup", "capacity_kg": 2000}, headers=hdrs).get_json()["vehicle"]["id"]
    did = client.post("/api/transport/drivers", json={"name": "Opt Driver", "phone": "9991112223", "license_number": "LIC-OPT-1"}, headers=hdrs).get_json()["driver"]["id"]
    client.post("/api/transport/trips", json={
        "vehicle_id": vid1, "driver_id": did, "division": "coconut",
        "pickup_location": "Yard", "delivery_location": "City",
        "distance_km": 100, "loading_weight_kg": 1500, "fuel_liters": 25, "fuel_expense": 2500, "delivery_status": "delivered",
    }, headers=hdrs)
    client.post("/api/transport/trips", json={
        "vehicle_id": vid2, "driver_id": did, "division": "coconut",
        "pickup_location": "Yard", "delivery_location": "City",
        "distance_km": 100, "loading_weight_kg": 1800, "fuel_liters": 12, "fuel_expense": 1200, "delivery_status": "delivered",
    }, headers=hdrs)

    t_intel = client.get("/api/ai/transport-intelligence", headers=hdrs).get_json()
    assert t_intel["summary"]["estimated_optimization_savings"] > 0
    assert len(t_intel["cost_optimizations"]) >= 1


def test_stage3_market_intel_defect_classifier_tamil_voice_summary_and_offline_sync(client):
    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}

    # 1. Verified external market price intelligence (no invented prices)
    mkt_empty = client.get("/api/ai/market-intelligence", headers=hdrs).get_json()
    assert mkt_empty["total_verified_external_records"] == 0
    assert mkt_empty["categories"][0]["market_position"] == "no_external_benchmark"

    add_ext = client.post("/api/ai/market-prices", json={
        "category_code": "green_coconut", "market_name": "Pollachi APMC",
        "source_name": "AGMARKNET", "source_url": "https://agmarknet.gov.in", "modal_price": 29.5,
    }, headers=hdrs)
    assert add_ext.status_code == 201
    mkt = client.get("/api/ai/market-intelligence", headers=hdrs).get_json()
    assert mkt["total_verified_external_records"] == 1

    # 2. Visible-defect classification + confidence score
    img = np.full((240, 240, 3), 240, dtype=np.uint8)
    cv2.circle(img, (120, 120), 70, (40, 150, 55), -1)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    qa = client.post(
        "/api/ai/quality-analysis",
        data={"category_code": "green_coconut", "image": (io.BytesIO(buf.tobytes()), "clean.png")},
        content_type="multipart/form-data",
        headers=hdrs,
    ).get_json()["analysis"]
    assert qa["defect_class"] in ("healthy_intact", "surface_blemish_spot", "cracked_or_split", "mold_or_discoloration")
    assert 0 < qa["defect_confidence_percent"] <= 100
    assert abs(sum(qa["class_probabilities"].values()) - 100.0) < 1.0

    # 3. Offline sync batch with idempotency
    pid = client.post("/api/parties", json={"name": "Field Party", "party_type": "both"}, headers=hdrs).get_json()["party"]["id"]
    sync_payload = {
        "items": [
            {
                "client_tx_uuid": "uuid-offline-1",
                "entity_type": "coconut_tx",
                "payload": {"tx_type": "purchase", "category_code": "green_coconut", "party_id": pid, "quantity_pieces": 100, "unit_price": 21},
            },
            {
                "client_tx_uuid": "uuid-offline-2",
                "entity_type": "expense",
                "payload": {"division": "general", "category": "misc", "description": "Field tea", "amount": 250},
            },
        ]
    }
    s1 = client.post("/api/sync/batch", json=sync_payload, headers=hdrs).get_json()
    assert s1["synced_count"] == 2
    assert s1["failed_count"] == 0
    # Re-sending same UUIDs must be idempotent (already_synced, no duplicate rows)
    s2 = client.post("/api/sync/batch", json=sync_payload, headers=hdrs).get_json()
    assert s2["results"][0]["status"] == "already_synced"

    # 4. Tamil voice/text assistant query grounded in DB
    ta_ask = client.post("/api/ai/assistant", json={
        "question": "தற்போதைய பச்சை தேங்காய் இருப்பு என்ன?",
        "language": "ta",
    }, headers=hdrs).get_json()
    assert ta_ask["authorized"] is True
    assert ta_ask["language"] == "ta"
    assert "100" in ta_ask["answer"]

    # 5. Automated daily AI business summary
    ds = client.post("/api/ai/daily-summaries/generate", json={}, headers=hdrs)
    assert ds.status_code == 201
    assert "Net Profit" in ds.get_json()["summary"]["summary_text"]


def test_public_corporate_website_apis(client):
    # Public catalog exposes all 5 strict categories without requiring login or leaking financials
    cat_resp = client.get("/api/public/catalog")
    assert cat_resp.status_code == 200
    cat_data = cat_resp.get_json()
    assert len(cat_data["products"]) == 5
    codes = {p["category_code"] for p in cat_data["products"]}
    assert codes == {"green_coconut", "black_coconut", "full_dry_copra", "half_dry_copra", "without_sulphur_copra"}

    # Public AI overview states insufficient-data/protection cleanly without fake numbers
    ai_ov = client.get("/api/public/ai-overview")
    assert ai_ov.status_code == 200
    assert "insufficient_data_message" in ai_ov.get_json()

    # Public OpenCV quality preview analyzes uploaded photo cleanly
    img = np.full((240, 240, 3), 245, dtype=np.uint8)
    cv2.circle(img, (120, 120), 70, (40, 150, 55), -1)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    cv_resp = client.post(
        "/api/public/ai-quality-preview",
        data={"image": (io.BytesIO(buf.tobytes()), "public_green.png"), "category_code": "green_coconut"},
        content_type="multipart/form-data",
    )
    assert cv_resp.status_code == 200
    assert "CANNOT" in cv_resp.get_json()["scientific_disclaimer"]

    # Enquiry validation + persistence + authorized portal view
    bad_enq = client.post("/api/public/enquiries", json={"name": "A", "email": "bad", "phone": "12", "message": "hi"})
    assert bad_enq.status_code == 400

    good_enq = client.post("/api/public/enquiries", json={
        "name": "Meenakshi Traders",
        "company_name": "Meenakshi Mills",
        "email": "trade@meenakshi.example",
        "phone": "+91 9876543210",
        "inquiry_type": "product",
        "product_category": "without_sulphur_copra",
        "quantity_interest": "5 Tonnes",
        "message": "Interested in regular without sulphur copra supply batches.",
        "source_page": "product:without-sulphur-copra",
    })
    assert good_enq.status_code == 201
    enq_id = good_enq.get_json()["enquiry"]["id"]

    # Unauthorized caller cannot read private enquiries list
    assert client.get("/api/public/enquiries").status_code == 401

    token = _login(client)
    hdrs = {"Authorization": f"Bearer {token}"}
    listed = client.get("/api/public/enquiries", headers=hdrs).get_json()["enquiries"]
    assert any(e["id"] == enq_id and e["status"] == "new" for e in listed)
    patched = client.patch(f"/api/public/enquiries/{enq_id}", json={"status": "contacted"}, headers=hdrs)
    assert patched.status_code == 200
    assert patched.get_json()["enquiry"]["status"] == "contacted"

    # Owner Website CMS endpoints + RBAC enforcement + media upload
    site_get = client.get("/api/public/site-content")
    assert site_get.status_code == 200
    assert site_get.get_json()["content"]["brand"]["brand_name"] == "Ajai Coconuts"

    # Unauthenticated and non-owner callers cannot edit website content
    assert client.put("/api/public/site-content", json={"home": {"hero_heading": "Hack"}}).status_code == 401
    drv_token = _login(client, "driver", "driver123")
    assert client.put(
        "/api/public/site-content",
        json={"home": {"hero_heading": "Driver Edit"}},
        headers={"Authorization": f"Bearer {drv_token}"},
    ).status_code == 403

    # Owner can upload site media and edit hero + product descriptions
    up_resp = client.post(
        "/api/public/site-media",
        data={"image": (io.BytesIO(buf.tobytes()), "hero_custom.png")},
        content_type="multipart/form-data",
        headers=hdrs,
    )
    assert up_resp.status_code == 201
    media_url = up_resp.get_json()["url"]
    assert client.get(media_url).status_code == 200

    cms_put = client.put(
        "/api/public/site-content",
        json={
            "home": {"hero_heading": "Fresh Pollachi Coconuts Daily", "hero_image": media_url},
            "products": {"green_coconut": {"short_desc": "Updated farm-direct description."}},
        },
        headers=hdrs,
    )
    assert cms_put.status_code == 200
    assert cms_put.get_json()["content"]["home"]["hero_heading"] == "Fresh Pollachi Coconuts Daily"

    # Catalog reflects updated product description
    updated_cat = client.get("/api/public/catalog").get_json()["products"]
    green_item = next(p for p in updated_cat if p["category_code"] == "green_coconut")
    assert green_item["short_desc"] == "Updated farm-direct description."

    # Reset restores defaults
    rst = client.post("/api/public/site-content/reset", json={}, headers=hdrs)
    assert rst.status_code == 200
    assert rst.get_json()["content"]["home"]["hero_heading"] == "Growing the Future of Coconut Business"

    # Owner can delete non-self user & enquiries, but cannot delete own logged-in account
    users_list = client.get("/api/admin/users", headers=hdrs).get_json()["users"]
    own_id = next(u["id"] for u in users_list if u["username"] == "owner")
    drv_id = next(u["id"] for u in users_list if u["username"] == "driver")
    assert client.delete(f"/api/admin/users/{own_id}", headers=hdrs).status_code == 400
    del_drv = client.delete(f"/api/admin/users/{drv_id}", headers=hdrs)
    assert del_drv.status_code == 200
    assert del_drv.get_json()["deleted"] is True

    del_enq = client.delete(f"/api/public/enquiries/{enq_id}", headers=hdrs)
    assert del_enq.status_code == 200
    assert del_enq.get_json()["deleted"] is True
