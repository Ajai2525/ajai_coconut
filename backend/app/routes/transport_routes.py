from datetime import date, datetime, timezone
from decimal import Decimal
import uuid
from flask import Blueprint, Response, g, jsonify, request
from ..auth import require_auth
from ..extensions import db
from ..models import CoconutTransaction, CopraTransaction, Driver, Trip, Vehicle, to_float
from ..utils.audit import log_audit
from ..utils.exporters import generate_csv_bytes

transport_bp = Blueprint("transport", __name__, url_prefix="/api/transport")


def _parse_date(val) -> date | None:
    if not val:
        return None
    if isinstance(val, date):
        return val
    return datetime.strptime(str(val)[:10], "%Y-%m-%d").date()


@transport_bp.get("/summary")
@require_auth()
def transport_summary():
    vehicles = [v.to_dict() for v in Vehicle.query.order_by(Vehicle.id.asc()).all()]
    drivers = [d.to_dict() for d in Driver.query.order_by(Driver.id.asc()).all()]
    trips = [t.to_dict() for t in Trip.query.order_by(Trip.trip_date.desc(), Trip.id.desc()).all()]
    active_trips = [t for t in trips if t["delivery_status"] != "cancelled"]

    return jsonify({
        "vehicles": vehicles,
        "drivers": drivers,
        "trips": trips,
        "metrics": {
            "total_vehicles": len(vehicles),
            "maintenance_due_count": sum(1 for v in vehicles if v["maintenance_due"]),
            "total_drivers": len(drivers),
            "total_trips": len(active_trips),
            "delivered_trips": sum(1 for t in active_trips if t["delivery_status"] == "delivered"),
            "in_transit_trips": sum(1 for t in active_trips if t["delivery_status"] == "in_transit"),
            "total_fuel_expense": round(sum(t["fuel_expense"] for t in active_trips), 2),
            "total_toll_expense": round(sum(t["toll_expense"] for t in active_trips), 2),
            "total_maintenance_expense": round(sum(t["maintenance_expense"] for t in active_trips), 2),
            "total_trip_expense": round(sum(t["total_trip_expense"] for t in active_trips), 2),
            "total_transport_charges": round(sum(t["transport_charge"] for t in active_trips), 2),
            "total_weight_kg": round(sum(t["loading_weight_kg"] for t in active_trips), 2),
        },
    })


@transport_bp.get("/vehicles")
@require_auth()
def list_vehicles():
    return jsonify({"vehicles": [v.to_dict() for v in Vehicle.query.order_by(Vehicle.id.asc()).all()]})


@transport_bp.post("/vehicles")
@require_auth(permission="manage_transport")
def create_vehicle():
    data = request.get_json(silent=True) or {}
    reg = (data.get("registration_number") or "").strip().upper()
    if not reg:
        return jsonify({"error": "Vehicle registration number is required"}), 400
    if Vehicle.query.filter_by(registration_number=reg).first():
        return jsonify({"error": f"Vehicle {reg} already exists"}), 400

    v = Vehicle(
        registration_number=reg,
        vehicle_type=(data.get("vehicle_type") or "Truck").strip(),
        model_name=(data.get("model_name") or "").strip(),
        capacity_kg=Decimal(f"{max(100.0, float(data.get('capacity_kg') or 5000)):.2f}"),
        fuel_type=(data.get("fuel_type") or "Diesel").strip(),
        odometer_km=Decimal(f"{max(0.0, float(data.get('odometer_km') or 0)):.2f}"),
        next_maintenance_km=Decimal(f"{float(data['next_maintenance_km']):.2f}") if data.get("next_maintenance_km") else None,
        next_maintenance_date=_parse_date(data.get("next_maintenance_date")),
        insurance_expiry=_parse_date(data.get("insurance_expiry")),
        status=(data.get("status") or "available").strip(),
        notes=(data.get("notes") or "").strip(),
    )
    db.session.add(v)
    db.session.flush()
    log_audit("create_vehicle", "vehicle", v.id, {"registration_number": reg})
    db.session.commit()
    return jsonify({"vehicle": v.to_dict()}), 201


@transport_bp.get("/drivers")
@require_auth()
def list_drivers():
    return jsonify({"drivers": [d.to_dict() for d in Driver.query.order_by(Driver.id.asc()).all()]})


@transport_bp.post("/drivers")
@require_auth(permission="manage_transport")
def create_driver():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    phone = (data.get("phone") or "").strip()
    lic = (data.get("license_number") or "").strip().upper()
    if not name or not phone or not lic:
        return jsonify({"error": "Driver name, phone, and license_number are required"}), 400
    if Driver.query.filter_by(license_number=lic).first():
        return jsonify({"error": f"License {lic} already exists"}), 400

    d = Driver(
        name=name,
        phone=phone,
        license_number=lic,
        license_expiry=_parse_date(data.get("license_expiry")),
        status=(data.get("status") or "available").strip(),
        monthly_salary=Decimal(f"{max(0.0, float(data.get('monthly_salary') or 0)):.2f}"),
    )
    db.session.add(d)
    db.session.flush()
    log_audit("create_driver", "driver", d.id, {"name": name, "license_number": lic})
    db.session.commit()
    return jsonify({"driver": d.to_dict()}), 201


@transport_bp.get("/linkable-transactions")
@require_auth()
def linkable_transactions():
    """Return recent Coconut & Copra transactions so trips can link directly to them."""
    coco = [
        {
            "linked_tx_type": f"coconut_{t.tx_type}",
            "linked_tx_id": t.id,
            "batch_id": t.batch_id,
            "batch_code": t.batch.batch_code if t.batch else None,
            "division": "coconut",
            "label": f"{t.invoice_number} | {t.category_code} | {t.party.name if t.party else ''} ({t.tx_date})",
        }
        for t in CoconutTransaction.query.order_by(CoconutTransaction.tx_date.desc()).limit(40).all()
    ]
    copra = [
        {
            "linked_tx_type": f"copra_{t.tx_type}",
            "linked_tx_id": t.id,
            "batch_id": t.batch_id,
            "batch_code": t.batch.batch_code if t.batch else None,
            "division": "copra",
            "label": f"{t.invoice_number} | {t.category_code} | {t.party.name if t.party else ''} ({t.tx_date})",
        }
        for t in CopraTransaction.query.order_by(CopraTransaction.tx_date.desc()).limit(40).all()
    ]
    return jsonify({"transactions": coco + copra})


@transport_bp.get("/trips")
@require_auth()
def list_trips():
    division = request.args.get("division")
    status = request.args.get("delivery_status")
    q = Trip.query
    if division in ("coconut", "copra", "general"):
        q = q.filter_by(division=division)
    if status in ("planned", "in_transit", "delivered", "cancelled"):
        q = q.filter_by(delivery_status=status)
    return jsonify({"trips": [t.to_dict() for t in q.order_by(Trip.trip_date.desc(), Trip.id.desc()).all()]})


@transport_bp.post("/trips")
@require_auth(permission="manage_transport")
def create_trip():
    data = request.get_json(silent=True) or {}
    vehicle = db.session.get(Vehicle, data.get("vehicle_id"))
    driver = db.session.get(Driver, data.get("driver_id"))
    if not vehicle:
        return jsonify({"error": "Vehicle not found"}), 404
    if not driver:
        return jsonify({"error": "Driver not found"}), 404

    pickup = (data.get("pickup_location") or "").strip()
    delivery = (data.get("delivery_location") or "").strip()
    if not pickup or not delivery:
        return jsonify({"error": "Pickup and delivery locations are required"}), 400

    division = (data.get("division") or "coconut").strip().lower()
    if division not in ("coconut", "copra", "general"):
        return jsonify({"error": "Invalid division"}), 400

    try:
        distance_km = max(0.0, float(data.get("distance_km") or 0))
        loading_kg = max(0.0, float(data.get("loading_weight_kg") or 0))
        unloading_kg = max(0.0, float(data.get("unloading_weight_kg") or 0))
        fuel_liters = max(0.0, float(data["fuel_liters"])) if data.get("fuel_liters") not in (None, "") else None
        fuel_exp = max(0.0, float(data.get("fuel_expense") or 0))
        toll_exp = max(0.0, float(data.get("toll_expense") or 0))
        maint_exp = max(0.0, float(data.get("maintenance_expense") or 0))
        other_exp = max(0.0, float(data.get("other_expense") or 0))
        charge = max(0.0, float(data.get("transport_charge") or 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric values in trip details"}), 400

    total_exp = round(fuel_exp + toll_exp + maint_exp + other_exp, 2)
    trip_date = _parse_date(data.get("trip_date")) or date.today()
    status = (data.get("delivery_status") or "planned").strip().lower()
    if status not in ("planned", "in_transit", "delivered", "cancelled"):
        status = "planned"

    batch_id = data.get("batch_id") or None
    linked_tx_type = data.get("linked_tx_type")
    linked_tx_id = data.get("linked_tx_id") or None
    if not batch_id and linked_tx_type and linked_tx_id:
        if linked_tx_type.startswith("coconut_"):
            linked_obj = db.session.get(CoconutTransaction, int(linked_tx_id))
            if linked_obj:
                batch_id = linked_obj.batch_id
        elif linked_tx_type.startswith("copra_"):
            linked_obj = db.session.get(CopraTransaction, int(linked_tx_id))
            if linked_obj:
                batch_id = linked_obj.batch_id

    trip_code = (data.get("trip_code") or "").strip() or f"TRP-{trip_date.strftime('%Y%m%d')}-{uuid.uuid4().hex[:5].upper()}"
    trip = Trip(
        trip_code=trip_code,
        trip_date=trip_date,
        vehicle_id=vehicle.id,
        driver_id=driver.id,
        division=division,
        linked_tx_type=linked_tx_type,
        linked_tx_id=linked_tx_id,
        batch_id=int(batch_id) if batch_id else None,
        pickup_location=pickup,
        delivery_location=delivery,
        distance_km=Decimal(f"{distance_km:.2f}"),
        loading_weight_kg=Decimal(f"{loading_kg:.3f}"),
        unloading_weight_kg=Decimal(f"{unloading_kg:.3f}"),
        fuel_liters=Decimal(f"{fuel_liters:.2f}") if fuel_liters is not None else None,
        fuel_expense=Decimal(f"{fuel_exp:.2f}"),
        toll_expense=Decimal(f"{toll_exp:.2f}"),
        maintenance_expense=Decimal(f"{maint_exp:.2f}"),
        other_expense=Decimal(f"{other_exp:.2f}"),
        total_trip_expense=Decimal(f"{total_exp:.2f}"),
        transport_charge=Decimal(f"{charge:.2f}"),
        is_external_revenue=bool(data.get("is_external_revenue", False)),
        delivery_status=status,
        delivered_at=datetime.now(timezone.utc) if status == "delivered" else None,
        notes=(data.get("notes") or "").strip(),
        created_by=g.current_user.id,
    )

    if status == "in_transit":
        vehicle.status = "on_trip"
        driver.status = "on_trip"
    elif status == "delivered" and distance_km > 0:
        vehicle.odometer_km = Decimal(f"{to_float(vehicle.odometer_km) + distance_km:.2f}")

    db.session.add(trip)
    db.session.flush()
    log_audit("create_trip", "trip", trip.id, {
        "trip_code": trip_code,
        "division": division,
        "total_trip_expense": total_exp,
    })
    db.session.commit()
    return jsonify({"trip": trip.to_dict()}), 201


@transport_bp.patch("/trips/<int:trip_id>/status")
@require_auth()
def update_trip_status(trip_id):
    # Drivers and transport managers can update trip delivery status
    if g.current_user.role not in ("owner", "manager", "operator", "driver"):
        return jsonify({"error": "Insufficient permissions"}), 403
    trip = db.session.get(Trip, trip_id)
    if not trip:
        return jsonify({"error": "Trip not found"}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get("delivery_status") or "").strip().lower()
    if new_status not in ("planned", "in_transit", "delivered", "cancelled"):
        return jsonify({"error": "Invalid delivery_status"}), 400

    if data.get("unloading_weight_kg") not in (None, ""):
        trip.unloading_weight_kg = Decimal(f"{max(0.0, float(data['unloading_weight_kg'])):.3f}")

    prev_status = trip.delivery_status
    trip.delivery_status = new_status
    if new_status == "in_transit":
        trip.vehicle.status = "on_trip"
        trip.driver.status = "on_trip"
    elif new_status == "delivered":
        trip.delivered_at = datetime.now(timezone.utc)
        trip.vehicle.status = "available"
        trip.driver.status = "available"
        if prev_status != "delivered" and to_float(trip.distance_km) > 0:
            trip.vehicle.odometer_km = Decimal(f"{to_float(trip.vehicle.odometer_km) + to_float(trip.distance_km):.2f}")
    elif new_status == "cancelled":
        trip.vehicle.status = "available"
        trip.driver.status = "available"

    log_audit("update_trip_status", "trip", trip.id, {"from": prev_status, "to": new_status})
    db.session.commit()
    return jsonify({"trip": trip.to_dict()})


@transport_bp.get("/export.csv")
@require_auth()
def export_csv():
    trips = Trip.query.order_by(Trip.trip_date.desc()).all()
    data = [
        [
            t.trip_code, t.trip_date.isoformat(), t.division,
            t.vehicle.registration_number if t.vehicle else "",
            t.driver.name if t.driver else "",
            t.pickup_location, t.delivery_location,
            to_float(t.loading_weight_kg), to_float(t.unloading_weight_kg),
            to_float(t.fuel_expense), to_float(t.toll_expense),
            to_float(t.maintenance_expense), to_float(t.total_trip_expense),
            to_float(t.transport_charge), t.delivery_status,
        ]
        for t in trips
    ]
    csv_bytes = generate_csv_bytes(
        ["Trip Code", "Date", "Division", "Vehicle", "Driver", "Pickup", "Delivery", "Load Kg", "Unload Kg", "Fuel", "Toll", "Maint", "Total Expense", "Charge", "Status"],
        data,
    )
    return Response(
        csv_bytes,
        mimetype="text/csv",
        headers={"Content-Disposition": 'attachment; filename="transport_trips.csv"'},
    )
