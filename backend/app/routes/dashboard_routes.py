from datetime import date, timedelta
from flask import Blueprint, g, jsonify, request
from ..auth import has_permission, require_auth
from ..models import (
    CoconutTransaction,
    CopraTransaction,
    Party,
    Trip,
    Vehicle,
    to_float,
)
from ..services.accounting import (
    compute_monthly_performance,
    compute_profit_and_loss,
    get_pending_balances_summary,
    get_stock_summary,
)

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("/overview")
@require_auth(permission="view_dashboard")
def overview():
    days = request.args.get("days", type=int)
    start_dt = date.today() - timedelta(days=days) if days and days > 0 else None

    pnl = compute_profit_and_loss(start_date=start_dt)
    stocks = get_stock_summary()
    balances = get_pending_balances_summary()
    monthly = compute_monthly_performance(months=6)

    can_view_finance = has_permission(g.current_user, "view_finance")

    # Alerts: low stock, overdue receivables, vehicle maintenance due
    today = date.today()
    vehicles_due = [
        v.to_dict()
        for v in Vehicle.query.all()
        if (v.next_maintenance_date and v.next_maintenance_date <= today)
        or (v.next_maintenance_km and to_float(v.odometer_km) >= to_float(v.next_maintenance_km))
    ]

    # Daily business summary (today)
    today_coco_sales = CoconutTransaction.query.filter_by(tx_type="sale", tx_date=today).all()
    today_copra_sales = CopraTransaction.query.filter_by(tx_type="sale", tx_date=today).all()
    today_trips = Trip.query.filter_by(trip_date=today).filter(Trip.delivery_status != "cancelled").all()

    daily_summary = {
        "date": today.isoformat(),
        "coconut_sold_pieces": sum(t.quantity_pieces for t in today_coco_sales),
        "copra_sold_kg": round(sum(to_float(t.quantity_kg) for t in today_copra_sales), 3),
        "today_trips": len(today_trips),
        "today_revenue": round(
            sum(to_float(t.total_amount) for t in today_coco_sales)
            + sum(to_float(t.total_amount) for t in today_copra_sales),
            2,
        ) if can_view_finance else None,
    }

    payload = {
        "has_data": (
            CoconutTransaction.query.count() > 0
            or CopraTransaction.query.count() > 0
            or Trip.query.count() > 0
        ),
        "stocks": stocks,
        "daily_summary": daily_summary,
        "alerts": {
            "low_stock": stocks["low_stock_alerts"],
            "vehicle_maintenance_due": vehicles_due,
            "pending_customer_reminders": balances["pending_customers"][:10] if can_view_finance else [],
        },
    }

    if can_view_finance:
        payload["financials"] = pnl
        payload["balances"] = balances
        payload["monthly_performance"] = monthly
    else:
        payload["financials"] = None
        payload["balances"] = None
        payload["monthly_performance"] = []

    return jsonify(payload)
