from datetime import datetime, date, timezone
from decimal import Decimal
from sqlalchemy import CheckConstraint
from .extensions import db


def utcnow():
    return datetime.now(timezone.utc)


def to_float(val):
    if val is None:
        return 0.0
    if isinstance(val, Decimal):
        return float(val)
    return float(val)


# Canonical 5 product categories across the entire system
COCONUT_CATEGORIES = {
    "green_coconut": "Green Coconut",
    "black_coconut": "Black Coconut",
}

COPRA_CATEGORIES = {
    "full_dry_copra": "Full Dry Copra",
    "half_dry_copra": "Half Dry Copra",
    "without_sulphur_copra": "Without Sulphur Copra",
}

ALL_CATEGORIES = {**COCONUT_CATEGORIES, **COPRA_CATEGORIES}

SUPPORTED_LANGUAGES = [
    "en", "ta", "hi", "te", "ml", "kn", "bn", "mr", "gu", "pa", "ur", "ar"
]


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(120), nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    # Roles: owner, manager, accountant, operator, driver
    role = db.Column(db.String(32), nullable=False, default="operator")
    preferred_language = db.Column(db.String(10), nullable=False, default="en")
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    last_login_at = db.Column(db.DateTime(timezone=True), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role,
            "preferred_language": self.preferred_language,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None,
        }


class Party(db.Model):
    """Customers and suppliers for Coconut, Copra, and Transport."""
    __tablename__ = "parties"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), nullable=False, index=True)
    party_type = db.Column(db.String(20), nullable=False)  # customer, supplier, both
    division_focus = db.Column(db.String(20), nullable=False, default="both")  # coconut, copra, both
    phone = db.Column(db.String(32), nullable=True)
    email = db.Column(db.String(120), nullable=True)
    gst_number = db.Column(db.String(32), nullable=True)
    address = db.Column(db.Text, nullable=True)
    city = db.Column(db.String(80), nullable=True)
    state = db.Column(db.String(80), nullable=True)
    opening_receivable = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    opening_payable = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    receivable_balance = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    payable_balance = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    credit_limit = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    credit_days = db.Column(db.Integer, nullable=False, default=15)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "party_type": self.party_type,
            "division_focus": self.division_focus,
            "phone": self.phone,
            "email": self.email,
            "gst_number": self.gst_number,
            "address": self.address,
            "city": self.city,
            "state": self.state,
            "opening_receivable": to_float(self.opening_receivable),
            "opening_payable": to_float(self.opening_payable),
            "receivable_balance": to_float(self.receivable_balance),
            "payable_balance": to_float(self.payable_balance),
            "credit_limit": to_float(self.credit_limit),
            "credit_days": self.credit_days,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ProductStock(db.Model):
    """Inventory state for the 5 strict product categories."""
    __tablename__ = "product_stocks"
    __table_args__ = (
        CheckConstraint("current_stock >= 0", name="ck_product_stock_non_negative"),
        CheckConstraint("current_bags >= 0", name="ck_product_bags_non_negative"),
    )

    id = db.Column(db.Integer, primary_key=True)
    category_code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    division = db.Column(db.String(20), nullable=False)  # coconut | copra
    display_name = db.Column(db.String(80), nullable=False)
    base_unit = db.Column(db.String(16), nullable=False)  # pieces | kg
    current_stock = db.Column(db.Numeric(14, 3), nullable=False, default=0)
    bag_weight_kg = db.Column(db.Numeric(10, 2), nullable=True, default=50)
    current_bags = db.Column(db.Integer, nullable=False, default=0)
    reorder_level = db.Column(db.Numeric(14, 3), nullable=False, default=100)
    lead_time_days = db.Column(db.Integer, nullable=False, default=3)
    preferred_supplier_id = db.Column(db.Integer, db.ForeignKey("parties.id"), nullable=True)
    avg_cost_price = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    default_selling_price = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    def to_dict(self):
        stock = to_float(self.current_stock)
        bag_wt = to_float(self.bag_weight_kg) if self.bag_weight_kg else 50.0
        tonnes = round(stock / 1000.0, 4) if self.base_unit == "kg" else None
        est_bags = round(stock / bag_wt, 2) if self.base_unit == "kg" and bag_wt > 0 else None
        return {
            "id": self.id,
            "category_code": self.category_code,
            "division": self.division,
            "display_name": self.display_name,
            "base_unit": self.base_unit,
            "current_stock": stock,
            "current_tonnes": tonnes,
            "current_bags": self.current_bags if self.base_unit == "kg" else None,
            "estimated_bags": est_bags,
            "bag_weight_kg": bag_wt if self.base_unit == "kg" else None,
            "reorder_level": to_float(self.reorder_level),
            "lead_time_days": self.lead_time_days,
            "preferred_supplier_id": self.preferred_supplier_id,
            "is_low_stock": stock <= to_float(self.reorder_level),
            "avg_cost_price": to_float(self.avg_cost_price),
            "default_selling_price": to_float(self.default_selling_price),
            "stock_value": round(stock * to_float(self.avg_cost_price), 2),
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Batch(db.Model):
    """Traceable batch records with QR code support and moisture-meter logs."""
    __tablename__ = "batches"
    __table_args__ = (
        CheckConstraint("remaining_qty >= 0", name="ck_batch_remaining_non_negative"),
    )

    id = db.Column(db.Integer, primary_key=True)
    batch_code = db.Column(db.String(64), unique=True, nullable=False, index=True)
    division = db.Column(db.String(20), nullable=False)
    category_code = db.Column(db.String(40), nullable=False, index=True)
    supplier_id = db.Column(db.Integer, db.ForeignKey("parties.id"), nullable=True)
    initial_qty = db.Column(db.Numeric(14, 3), nullable=False)
    remaining_qty = db.Column(db.Numeric(14, 3), nullable=False)
    unit = db.Column(db.String(16), nullable=False)
    bag_count = db.Column(db.Integer, nullable=False, default=0)
    moisture_meter_percent = db.Column(db.Numeric(5, 2), nullable=True)
    moisture_device = db.Column(db.String(80), nullable=True)
    moisture_measured_at = db.Column(db.DateTime(timezone=True), nullable=True)
    quality_grade = db.Column(db.String(16), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    supplier = db.relationship("Party", foreign_keys=[supplier_id])

    def to_dict(self):
        return {
            "id": self.id,
            "batch_code": self.batch_code,
            "division": self.division,
            "category_code": self.category_code,
            "category_name": ALL_CATEGORIES.get(self.category_code, self.category_code),
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "initial_qty": to_float(self.initial_qty),
            "remaining_qty": to_float(self.remaining_qty),
            "unit": self.unit,
            "bag_count": self.bag_count,
            "moisture_meter_percent": to_float(self.moisture_meter_percent) if self.moisture_meter_percent is not None else None,
            "moisture_device": self.moisture_device,
            "moisture_measured_at": self.moisture_measured_at.isoformat() if self.moisture_measured_at else None,
            "quality_grade": self.quality_grade,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class CoconutTransaction(db.Model):
    __tablename__ = "coconut_transactions"
    __table_args__ = (
        CheckConstraint("quantity_pieces > 0", name="ck_coconut_qty_positive"),
        CheckConstraint("total_amount >= 0", name="ck_coconut_total_non_negative"),
    )

    id = db.Column(db.Integer, primary_key=True)
    invoice_number = db.Column(db.String(64), unique=True, nullable=False, index=True)
    tx_type = db.Column(db.String(16), nullable=False, index=True)  # purchase | sale
    category_code = db.Column(db.String(40), nullable=False, index=True)  # green_coconut | black_coconut
    tx_date = db.Column(db.Date, nullable=False, default=date.today, index=True)
    party_id = db.Column(db.Integer, db.ForeignKey("parties.id"), nullable=False, index=True)
    batch_id = db.Column(db.Integer, db.ForeignKey("batches.id"), nullable=True)
    quantity_pieces = db.Column(db.Integer, nullable=False)
    unit_price = db.Column(db.Numeric(12, 2), nullable=False)
    subtotal = db.Column(db.Numeric(14, 2), nullable=False)
    tax_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    discount_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    total_amount = db.Column(db.Numeric(14, 2), nullable=False)
    paid_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    payment_status = db.Column(db.String(16), nullable=False, default="unpaid")  # unpaid | partial | paid
    due_date = db.Column(db.Date, nullable=True)
    cogs_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    notes = db.Column(db.Text, nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    party = db.relationship("Party", foreign_keys=[party_id])
    batch = db.relationship("Batch", foreign_keys=[batch_id])

    def to_dict(self):
        total = to_float(self.total_amount)
        paid = to_float(self.paid_amount)
        return {
            "id": self.id,
            "division": "coconut",
            "invoice_number": self.invoice_number,
            "tx_type": self.tx_type,
            "category_code": self.category_code,
            "category_name": COCONUT_CATEGORIES.get(self.category_code, self.category_code),
            "tx_date": self.tx_date.isoformat() if self.tx_date else None,
            "party_id": self.party_id,
            "party_name": self.party.name if self.party else None,
            "batch_id": self.batch_id,
            "batch_code": self.batch.batch_code if self.batch else None,
            "quantity_pieces": self.quantity_pieces,
            "unit_price": to_float(self.unit_price),
            "subtotal": to_float(self.subtotal),
            "tax_amount": to_float(self.tax_amount),
            "discount_amount": to_float(self.discount_amount),
            "total_amount": total,
            "paid_amount": paid,
            "pending_amount": round(max(total - paid, 0.0), 2),
            "payment_status": self.payment_status,
            "due_date": self.due_date.isoformat() if self.due_date else None,
            "cogs_amount": to_float(self.cogs_amount),
            "notes": self.notes,
            "created_by": self.created_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class CopraTransaction(db.Model):
    __tablename__ = "copra_transactions"
    __table_args__ = (
        CheckConstraint("quantity_kg > 0", name="ck_copra_qty_positive"),
        CheckConstraint("total_amount >= 0", name="ck_copra_total_non_negative"),
    )

    id = db.Column(db.Integer, primary_key=True)
    invoice_number = db.Column(db.String(64), unique=True, nullable=False, index=True)
    tx_type = db.Column(db.String(16), nullable=False, index=True)  # purchase | sale
    category_code = db.Column(db.String(40), nullable=False, index=True)
    tx_date = db.Column(db.Date, nullable=False, default=date.today, index=True)
    party_id = db.Column(db.Integer, db.ForeignKey("parties.id"), nullable=False, index=True)
    batch_id = db.Column(db.Integer, db.ForeignKey("batches.id"), nullable=True)
    quantity_kg = db.Column(db.Numeric(14, 3), nullable=False)
    bag_count = db.Column(db.Integer, nullable=False, default=0)
    bag_weight_kg = db.Column(db.Numeric(10, 2), nullable=False, default=50)
    price_per_kg = db.Column(db.Numeric(12, 2), nullable=False)
    moisture_meter_percent = db.Column(db.Numeric(5, 2), nullable=True)
    quality_grade = db.Column(db.String(16), nullable=True)
    subtotal = db.Column(db.Numeric(14, 2), nullable=False)
    tax_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    discount_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    total_amount = db.Column(db.Numeric(14, 2), nullable=False)
    paid_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    payment_status = db.Column(db.String(16), nullable=False, default="unpaid")
    due_date = db.Column(db.Date, nullable=True)
    cogs_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    notes = db.Column(db.Text, nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    party = db.relationship("Party", foreign_keys=[party_id])
    batch = db.relationship("Batch", foreign_keys=[batch_id])

    def to_dict(self):
        qty_kg = to_float(self.quantity_kg)
        total = to_float(self.total_amount)
        paid = to_float(self.paid_amount)
        return {
            "id": self.id,
            "division": "copra",
            "invoice_number": self.invoice_number,
            "tx_type": self.tx_type,
            "category_code": self.category_code,
            "category_name": COPRA_CATEGORIES.get(self.category_code, self.category_code),
            "tx_date": self.tx_date.isoformat() if self.tx_date else None,
            "party_id": self.party_id,
            "party_name": self.party.name if self.party else None,
            "batch_id": self.batch_id,
            "batch_code": self.batch.batch_code if self.batch else None,
            "quantity_kg": qty_kg,
            "quantity_tonnes": round(qty_kg / 1000.0, 4),
            "bag_count": self.bag_count,
            "bag_weight_kg": to_float(self.bag_weight_kg),
            "price_per_kg": to_float(self.price_per_kg),
            "moisture_meter_percent": to_float(self.moisture_meter_percent) if self.moisture_meter_percent is not None else None,
            "quality_grade": self.quality_grade,
            "subtotal": to_float(self.subtotal),
            "tax_amount": to_float(self.tax_amount),
            "discount_amount": to_float(self.discount_amount),
            "total_amount": total,
            "paid_amount": paid,
            "pending_amount": round(max(total - paid, 0.0), 2),
            "payment_status": self.payment_status,
            "due_date": self.due_date.isoformat() if self.due_date else None,
            "cogs_amount": to_float(self.cogs_amount),
            "notes": self.notes,
            "created_by": self.created_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class StockMovement(db.Model):
    __tablename__ = "stock_movements"

    id = db.Column(db.Integer, primary_key=True)
    category_code = db.Column(db.String(40), nullable=False, index=True)
    division = db.Column(db.String(20), nullable=False, index=True)
    movement_type = db.Column(db.String(24), nullable=False)  # purchase | sale | adjustment
    quantity_delta = db.Column(db.Numeric(14, 3), nullable=False)
    balance_after = db.Column(db.Numeric(14, 3), nullable=False)
    unit = db.Column(db.String(16), nullable=False)
    reference_type = db.Column(db.String(40), nullable=True)
    reference_id = db.Column(db.Integer, nullable=True)
    batch_id = db.Column(db.Integer, db.ForeignKey("batches.id"), nullable=True, index=True)
    movement_date = db.Column(db.Date, nullable=False, default=date.today, index=True)
    notes = db.Column(db.Text, nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    batch = db.relationship("Batch", foreign_keys=[batch_id])

    def to_dict(self):
        return {
            "id": self.id,
            "category_code": self.category_code,
            "division": self.division,
            "movement_type": self.movement_type,
            "quantity_delta": to_float(self.quantity_delta),
            "balance_after": to_float(self.balance_after),
            "unit": self.unit,
            "reference_type": self.reference_type,
            "reference_id": self.reference_id,
            "batch_id": self.batch_id,
            "batch_code": self.batch.batch_code if self.batch else None,
            "movement_date": self.movement_date.isoformat() if self.movement_date else None,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Vehicle(db.Model):
    __tablename__ = "vehicles"

    id = db.Column(db.Integer, primary_key=True)
    registration_number = db.Column(db.String(32), unique=True, nullable=False, index=True)
    vehicle_type = db.Column(db.String(40), nullable=False)  # Truck, Mini Lorry, Pickup, Trailer
    model_name = db.Column(db.String(80), nullable=True)
    capacity_kg = db.Column(db.Numeric(12, 2), nullable=False, default=5000)
    fuel_type = db.Column(db.String(24), nullable=False, default="Diesel")
    odometer_km = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    next_maintenance_km = db.Column(db.Numeric(12, 2), nullable=True)
    next_maintenance_date = db.Column(db.Date, nullable=True)
    insurance_expiry = db.Column(db.Date, nullable=True)
    status = db.Column(db.String(24), nullable=False, default="available")
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        today = date.today()
        maint_due = False
        if self.next_maintenance_date and self.next_maintenance_date <= today:
            maint_due = True
        if self.next_maintenance_km and to_float(self.odometer_km) >= to_float(self.next_maintenance_km):
            maint_due = True
        return {
            "id": self.id,
            "registration_number": self.registration_number,
            "vehicle_type": self.vehicle_type,
            "model_name": self.model_name,
            "capacity_kg": to_float(self.capacity_kg),
            "fuel_type": self.fuel_type,
            "odometer_km": to_float(self.odometer_km),
            "next_maintenance_km": to_float(self.next_maintenance_km) if self.next_maintenance_km is not None else None,
            "next_maintenance_date": self.next_maintenance_date.isoformat() if self.next_maintenance_date else None,
            "insurance_expiry": self.insurance_expiry.isoformat() if self.insurance_expiry else None,
            "maintenance_due": maint_due,
            "status": self.status,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Driver(db.Model):
    __tablename__ = "drivers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(32), nullable=False)
    license_number = db.Column(db.String(64), unique=True, nullable=False)
    license_expiry = db.Column(db.Date, nullable=True)
    status = db.Column(db.String(24), nullable=False, default="available")
    monthly_salary = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "phone": self.phone,
            "license_number": self.license_number,
            "license_expiry": self.license_expiry.isoformat() if self.license_expiry else None,
            "status": self.status,
            "monthly_salary": to_float(self.monthly_salary),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Trip(db.Model):
    __tablename__ = "trips"

    id = db.Column(db.Integer, primary_key=True)
    trip_code = db.Column(db.String(64), unique=True, nullable=False, index=True)
    trip_date = db.Column(db.Date, nullable=False, default=date.today, index=True)
    vehicle_id = db.Column(db.Integer, db.ForeignKey("vehicles.id"), nullable=False, index=True)
    driver_id = db.Column(db.Integer, db.ForeignKey("drivers.id"), nullable=False, index=True)
    division = db.Column(db.String(20), nullable=False, default="coconut")  # coconut | copra | general
    linked_tx_type = db.Column(db.String(32), nullable=True)  # coconut_purchase | coconut_sale | copra_purchase | copra_sale | external
    linked_tx_id = db.Column(db.Integer, nullable=True)
    batch_id = db.Column(db.Integer, db.ForeignKey("batches.id"), nullable=True, index=True)
    pickup_location = db.Column(db.String(150), nullable=False)
    delivery_location = db.Column(db.String(150), nullable=False)
    distance_km = db.Column(db.Numeric(10, 2), nullable=False, default=0)
    loading_weight_kg = db.Column(db.Numeric(12, 3), nullable=False, default=0)
    unloading_weight_kg = db.Column(db.Numeric(12, 3), nullable=False, default=0)
    fuel_liters = db.Column(db.Numeric(10, 2), nullable=True)
    fuel_expense = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    toll_expense = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    maintenance_expense = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    other_expense = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    total_trip_expense = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    transport_charge = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    is_external_revenue = db.Column(db.Boolean, nullable=False, default=False)
    delivery_status = db.Column(db.String(24), nullable=False, default="planned")  # planned | in_transit | delivered | cancelled
    delivered_at = db.Column(db.DateTime(timezone=True), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    vehicle = db.relationship("Vehicle", foreign_keys=[vehicle_id])
    driver = db.relationship("Driver", foreign_keys=[driver_id])
    batch = db.relationship("Batch", foreign_keys=[batch_id])

    def to_dict(self):
        load_kg = to_float(self.loading_weight_kg)
        unload_kg = to_float(self.unloading_weight_kg)
        expense = to_float(self.total_trip_expense)
        charge = to_float(self.transport_charge)
        weight_diff = round(load_kg - unload_kg, 3) if load_kg > 0 and unload_kg > 0 else 0.0
        cost_per_kg = round(expense / load_kg, 2) if load_kg > 0 else None
        return {
            "id": self.id,
            "trip_code": self.trip_code,
            "trip_date": self.trip_date.isoformat() if self.trip_date else None,
            "vehicle_id": self.vehicle_id,
            "vehicle_reg": self.vehicle.registration_number if self.vehicle else None,
            "driver_id": self.driver_id,
            "driver_name": self.driver.name if self.driver else None,
            "division": self.division,
            "linked_tx_type": self.linked_tx_type,
            "linked_tx_id": self.linked_tx_id,
            "batch_id": self.batch_id,
            "batch_code": self.batch.batch_code if self.batch else None,
            "pickup_location": self.pickup_location,
            "delivery_location": self.delivery_location,
            "distance_km": to_float(self.distance_km),
            "loading_weight_kg": load_kg,
            "unloading_weight_kg": unload_kg,
            "weight_loss_kg": weight_diff,
            "fuel_liters": to_float(self.fuel_liters) if self.fuel_liters is not None else None,
            "fuel_expense": to_float(self.fuel_expense),
            "toll_expense": to_float(self.toll_expense),
            "maintenance_expense": to_float(self.maintenance_expense),
            "other_expense": to_float(self.other_expense),
            "total_trip_expense": expense,
            "transport_charge": charge,
            "is_external_revenue": self.is_external_revenue,
            "trip_net_margin": round(charge - expense, 2),
            "cost_per_kg": cost_per_kg,
            "delivery_status": self.delivery_status,
            "delivered_at": self.delivered_at.isoformat() if self.delivered_at else None,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Payment(db.Model):
    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_payment_amount_positive"),
    )

    id = db.Column(db.Integer, primary_key=True)
    payment_number = db.Column(db.String(64), unique=True, nullable=False, index=True)
    payment_date = db.Column(db.Date, nullable=False, default=date.today, index=True)
    direction = db.Column(db.String(32), nullable=False)  # received_from_customer | paid_to_supplier
    party_id = db.Column(db.Integer, db.ForeignKey("parties.id"), nullable=False, index=True)
    division = db.Column(db.String(20), nullable=False, default="general")
    linked_tx_type = db.Column(db.String(20), nullable=True)  # coconut | copra
    linked_tx_id = db.Column(db.Integer, nullable=True)
    amount = db.Column(db.Numeric(14, 2), nullable=False)
    payment_mode = db.Column(db.String(24), nullable=False, default="bank_transfer")
    reference_no = db.Column(db.String(80), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    party = db.relationship("Party", foreign_keys=[party_id])

    def to_dict(self):
        return {
            "id": self.id,
            "payment_number": self.payment_number,
            "payment_date": self.payment_date.isoformat() if self.payment_date else None,
            "direction": self.direction,
            "party_id": self.party_id,
            "party_name": self.party.name if self.party else None,
            "division": self.division,
            "linked_tx_type": self.linked_tx_type,
            "linked_tx_id": self.linked_tx_id,
            "amount": to_float(self.amount),
            "payment_mode": self.payment_mode,
            "reference_no": self.reference_no,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Expense(db.Model):
    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_expense_amount_positive"),
    )

    id = db.Column(db.Integer, primary_key=True)
    expense_date = db.Column(db.Date, nullable=False, default=date.today, index=True)
    division = db.Column(db.String(20), nullable=False, index=True)  # coconut | copra | transport | general
    category = db.Column(db.String(40), nullable=False)
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Numeric(14, 2), nullable=False)
    vehicle_id = db.Column(db.Integer, db.ForeignKey("vehicles.id"), nullable=True)
    payment_mode = db.Column(db.String(24), nullable=False, default="cash")
    vendor_name = db.Column(db.String(120), nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    vehicle = db.relationship("Vehicle", foreign_keys=[vehicle_id])

    def to_dict(self):
        return {
            "id": self.id,
            "expense_date": self.expense_date.isoformat() if self.expense_date else None,
            "division": self.division,
            "category": self.category,
            "description": self.description,
            "amount": to_float(self.amount),
            "vehicle_id": self.vehicle_id,
            "vehicle_reg": self.vehicle.registration_number if self.vehicle else None,
            "payment_mode": self.payment_mode,
            "vendor_name": self.vendor_name,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class QualityAnalysis(db.Model):
    """OpenCV visual image analysis + separate actual moisture-meter reading."""
    __tablename__ = "quality_analyses"

    id = db.Column(db.Integer, primary_key=True)
    division = db.Column(db.String(20), nullable=False)
    category_code = db.Column(db.String(40), nullable=False, index=True)
    batch_id = db.Column(db.Integer, db.ForeignKey("batches.id"), nullable=True)
    image_filename = db.Column(db.String(255), nullable=False)
    dominant_color_label = db.Column(db.String(64), nullable=False)
    hsv_stats_json = db.Column(db.Text, nullable=False)
    contour_count = db.Column(db.Integer, nullable=False, default=0)
    estimated_size_px = db.Column(db.Float, nullable=False, default=0.0)
    aspect_ratio = db.Column(db.Float, nullable=False, default=1.0)
    circularity = db.Column(db.Float, nullable=False, default=0.0)
    damage_area_percent = db.Column(db.Float, nullable=False, default=0.0)
    surface_roughness_score = db.Column(db.Float, nullable=False, default=0.0)
    brightness_uniformity = db.Column(db.Float, nullable=False, default=0.0)
    visual_grade_estimate = db.Column(db.String(32), nullable=False)
    defect_class = db.Column(db.String(48), nullable=False, default="healthy_intact")
    defect_confidence_percent = db.Column(db.Float, nullable=False, default=0.0)
    class_probabilities_json = db.Column(db.Text, nullable=True)
    visual_summary = db.Column(db.Text, nullable=False)
    scientific_disclaimer = db.Column(db.Text, nullable=False)
    moisture_meter_percent = db.Column(db.Numeric(5, 2), nullable=True)
    moisture_device = db.Column(db.String(80), nullable=True)
    analyzed_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    batch = db.relationship("Batch", foreign_keys=[batch_id])

    def to_dict(self):
        import json
        return {
            "id": self.id,
            "division": self.division,
            "category_code": self.category_code,
            "category_name": ALL_CATEGORIES.get(self.category_code, self.category_code),
            "batch_id": self.batch_id,
            "batch_code": self.batch.batch_code if self.batch else None,
            "image_filename": self.image_filename,
            "dominant_color_label": self.dominant_color_label,
            "hsv_stats": json.loads(self.hsv_stats_json) if self.hsv_stats_json else {},
            "contour_count": self.contour_count,
            "estimated_size_px": self.estimated_size_px,
            "aspect_ratio": self.aspect_ratio,
            "circularity": self.circularity,
            "damage_area_percent": self.damage_area_percent,
            "surface_roughness_score": self.surface_roughness_score,
            "brightness_uniformity": self.brightness_uniformity,
            "visual_grade_estimate": self.visual_grade_estimate,
            "defect_class": self.defect_class,
            "defect_confidence_percent": self.defect_confidence_percent,
            "class_probabilities": json.loads(self.class_probabilities_json) if self.class_probabilities_json else {},
            "visual_summary": self.visual_summary,
            "scientific_disclaimer": self.scientific_disclaimer,
            "moisture_meter_percent": to_float(self.moisture_meter_percent) if self.moisture_meter_percent is not None else None,
            "moisture_device": self.moisture_device,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AIModelRun(db.Model):
    __tablename__ = "ai_model_runs"

    id = db.Column(db.Integer, primary_key=True)
    model_type = db.Column(db.String(40), nullable=False, index=True)  # price_prediction | demand_forecast
    category_code = db.Column(db.String(40), nullable=False, index=True)
    algorithm = db.Column(db.String(80), nullable=False)
    training_samples = db.Column(db.Integer, nullable=False, default=0)
    mae = db.Column(db.Float, nullable=True)
    rmse = db.Column(db.Float, nullable=True)
    mape = db.Column(db.Float, nullable=True)
    r2_score = db.Column(db.Float, nullable=True)
    status = db.Column(db.String(32), nullable=False)  # trained | insufficient_data | error
    details_json = db.Column(db.Text, nullable=True)
    trained_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        import json
        return {
            "id": self.id,
            "model_type": self.model_type,
            "category_code": self.category_code,
            "category_name": ALL_CATEGORIES.get(self.category_code, self.category_code),
            "algorithm": self.algorithm,
            "training_samples": self.training_samples,
            "mae": self.mae,
            "rmse": self.rmse,
            "mape": self.mape,
            "r2_score": self.r2_score,
            "status": self.status,
            "details": json.loads(self.details_json) if self.details_json else {},
            "trained_at": self.trained_at.isoformat() if self.trained_at else None,
        }


class AIPrediction(db.Model):
    __tablename__ = "ai_predictions"

    id = db.Column(db.Integer, primary_key=True)
    prediction_type = db.Column(db.String(32), nullable=False, index=True)  # price | demand
    category_code = db.Column(db.String(40), nullable=False, index=True)
    target_date = db.Column(db.Date, nullable=False, index=True)
    horizon_days = db.Column(db.Integer, nullable=False, default=7)
    predicted_value = db.Column(db.Numeric(14, 3), nullable=False)
    lower_bound = db.Column(db.Numeric(14, 3), nullable=True)
    upper_bound = db.Column(db.Numeric(14, 3), nullable=True)
    confidence_level = db.Column(db.Numeric(5, 2), nullable=True)
    model_run_id = db.Column(db.Integer, db.ForeignKey("ai_model_runs.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "prediction_type": self.prediction_type,
            "category_code": self.category_code,
            "category_name": ALL_CATEGORIES.get(self.category_code, self.category_code),
            "target_date": self.target_date.isoformat() if self.target_date else None,
            "horizon_days": self.horizon_days,
            "predicted_value": to_float(self.predicted_value),
            "lower_bound": to_float(self.lower_bound) if self.lower_bound is not None else None,
            "upper_bound": to_float(self.upper_bound) if self.upper_bound is not None else None,
            "confidence_level": to_float(self.confidence_level) if self.confidence_level is not None else None,
            "model_run_id": self.model_run_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, nullable=True, index=True)
    username = db.Column(db.String(64), nullable=True)
    action = db.Column(db.String(64), nullable=False, index=True)
    entity_type = db.Column(db.String(64), nullable=False)
    entity_id = db.Column(db.String(64), nullable=True)
    details_json = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(64), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    def to_dict(self):
        import json
        return {
            "id": self.id,
            "user_id": self.user_id,
            "username": self.username,
            "action": self.action,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "details": json.loads(self.details_json) if self.details_json else {},
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AnomalyResolution(db.Model):
    """Persisted review/resolution state for AI-detected anomalies."""
    __tablename__ = "anomaly_resolutions"

    id = db.Column(db.Integer, primary_key=True)
    anomaly_key = db.Column(db.String(120), unique=True, nullable=False, index=True)
    anomaly_type = db.Column(db.String(40), nullable=False)  # expense | stock_discrepancy | duplicate_tx
    status = db.Column(db.String(24), nullable=False, default="resolved")  # resolved | dismissed
    resolution_note = db.Column(db.Text, nullable=True)
    resolved_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    resolved_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "anomaly_key": self.anomaly_key,
            "anomaly_type": self.anomaly_type,
            "status": self.status,
            "resolution_note": self.resolution_note,
            "resolved_by": self.resolved_by,
            "resolved_at": self.resolved_at.isoformat() if self.resolved_at else None,
        }


class PaymentReminderLog(db.Model):
    """Persisted customer payment reminder records."""
    __tablename__ = "payment_reminder_logs"

    id = db.Column(db.Integer, primary_key=True)
    party_id = db.Column(db.Integer, db.ForeignKey("parties.id"), nullable=False, index=True)
    channel = db.Column(db.String(24), nullable=False, default="whatsapp")  # whatsapp | sms | email | call
    amount_due = db.Column(db.Numeric(14, 2), nullable=False)
    message = db.Column(db.Text, nullable=False)
    sent_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    party = db.relationship("Party", foreign_keys=[party_id])

    def to_dict(self):
        return {
            "id": self.id,
            "party_id": self.party_id,
            "party_name": self.party.name if self.party else None,
            "channel": self.channel,
            "amount_due": to_float(self.amount_due),
            "message": self.message,
            "sent_by": self.sent_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ExternalMarketPrice(db.Model):
    """Verified external mandi / market benchmark prices (never invented)."""
    __tablename__ = "external_market_prices"

    id = db.Column(db.Integer, primary_key=True)
    category_code = db.Column(db.String(40), nullable=False, index=True)
    price_date = db.Column(db.Date, nullable=False, default=date.today, index=True)
    market_name = db.Column(db.String(120), nullable=False)  # e.g., Pollachi APMC, Kangeyam Mandi
    source_name = db.Column(db.String(120), nullable=False)  # e.g., AGMARKNET, Coconut Development Board
    source_url = db.Column(db.String(300), nullable=True)
    modal_price = db.Column(db.Numeric(12, 2), nullable=False)
    min_price = db.Column(db.Numeric(12, 2), nullable=True)
    max_price = db.Column(db.Numeric(12, 2), nullable=True)
    unit = db.Column(db.String(24), nullable=False)  # INR/piece | INR/kg
    verified_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "category_code": self.category_code,
            "category_name": ALL_CATEGORIES.get(self.category_code, self.category_code),
            "price_date": self.price_date.isoformat() if self.price_date else None,
            "market_name": self.market_name,
            "source_name": self.source_name,
            "source_url": self.source_url,
            "modal_price": to_float(self.modal_price),
            "min_price": to_float(self.min_price) if self.min_price is not None else None,
            "max_price": to_float(self.max_price) if self.max_price is not None else None,
            "unit": self.unit,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class DailySummary(db.Model):
    """Automated daily AI business summary snapshots."""
    __tablename__ = "daily_summaries"

    id = db.Column(db.Integer, primary_key=True)
    summary_date = db.Column(db.Date, unique=True, nullable=False, index=True)
    coconut_sold_pieces = db.Column(db.Integer, nullable=False, default=0)
    copra_sold_kg = db.Column(db.Numeric(14, 3), nullable=False, default=0)
    total_revenue = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    total_expenses = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    net_profit = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    trip_count = db.Column(db.Integer, nullable=False, default=0)
    anomalies_count = db.Column(db.Integer, nullable=False, default=0)
    summary_text = db.Column(db.Text, nullable=False)
    highlights_json = db.Column(db.Text, nullable=True)
    generated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        import json
        return {
            "id": self.id,
            "summary_date": self.summary_date.isoformat() if self.summary_date else None,
            "coconut_sold_pieces": self.coconut_sold_pieces,
            "copra_sold_kg": to_float(self.copra_sold_kg),
            "total_revenue": to_float(self.total_revenue),
            "total_expenses": to_float(self.total_expenses),
            "net_profit": to_float(self.net_profit),
            "trip_count": self.trip_count,
            "anomalies_count": self.anomalies_count,
            "summary_text": self.summary_text,
            "highlights": json.loads(self.highlights_json) if self.highlights_json else [],
            "generated_at": self.generated_at.isoformat() if self.generated_at else None,
        }


class OfflineSyncLog(db.Model):
    """Idempotency & audit tracking for offline mobile data synchronization."""
    __tablename__ = "offline_sync_logs"

    id = db.Column(db.Integer, primary_key=True)
    client_tx_uuid = db.Column(db.String(80), unique=True, nullable=False, index=True)
    entity_type = db.Column(db.String(32), nullable=False)  # coconut_tx | copra_tx | expense
    payload_json = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(24), nullable=False, default="synced")  # synced | failed
    created_entity_id = db.Column(db.Integer, nullable=True)
    error_message = db.Column(db.Text, nullable=True)
    synced_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    synced_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "client_tx_uuid": self.client_tx_uuid,
            "entity_type": self.entity_type,
            "status": self.status,
            "created_entity_id": self.created_entity_id,
            "error_message": self.error_message,
            "synced_at": self.synced_at.isoformat() if self.synced_at else None,
        }


class PublicEnquiry(db.Model):
    """Incoming enquiries submitted via the public corporate website or product pages."""
    __tablename__ = "public_enquiries"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    company_name = db.Column(db.String(140), nullable=True)
    email = db.Column(db.String(160), nullable=False, index=True)
    phone = db.Column(db.String(40), nullable=False)
    inquiry_type = db.Column(db.String(32), nullable=False, default="general")  # general | product | transport | ai_demo
    product_category = db.Column(db.String(40), nullable=True)
    quantity_interest = db.Column(db.String(80), nullable=True)
    message = db.Column(db.Text, nullable=False)
    source_page = db.Column(db.String(64), nullable=True)
    status = db.Column(db.String(24), nullable=False, default="new")  # new | contacted | closed
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    def to_dict(self):
        return {
            "id": self.id,
            "reference_code": f"ENQ-{self.id:04d}",
            "name": self.name,
            "company_name": self.company_name,
            "email": self.email,
            "phone": self.phone,
            "inquiry_type": self.inquiry_type,
            "product_category": self.product_category,
            "product_name": ALL_CATEGORIES.get(self.product_category) if self.product_category else None,
            "quantity_interest": self.quantity_interest,
            "message": self.message,
            "source_page": self.source_page,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class WebsiteContent(db.Model):
    """Owner-editable corporate website configuration (brand, pages, products, services, media)."""
    __tablename__ = "website_contents"

    id = db.Column(db.Integer, primary_key=True)
    content_json = db.Column(db.Text, nullable=False)
    updated_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    def to_dict(self):
        import json
        return {
            "id": self.id,
            "content": json.loads(self.content_json) if self.content_json else {},
            "updated_by": self.updated_by,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
