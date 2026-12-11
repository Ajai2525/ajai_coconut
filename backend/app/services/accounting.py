"""
Reliable accounting & P&L engine for CocoSmart.

Key anti-double-counting rules:
1. Coconut revenue = SUM(coconut_transactions WHERE tx_type='sale')
2. Copra revenue   = SUM(copra_transactions WHERE tx_type='sale')
3. External Transport revenue = SUM(trips WHERE is_external_revenue=True AND delivery_status!='cancelled')
   (Internal delivery trips linked to our own Coconut/Copra sales do NOT inflate combined revenue.)
4. Combined Business Revenue = Coconut Revenue + Copra Revenue + External Transport Revenue.
5. COGS (Cost of Goods Sold) uses transaction-time weighted-average COGS on sales,
   while total purchases cash outflow is reported separately for cashflow clarity.
6. Transportation Expenses = SUM(trips.total_trip_expense WHERE delivery_status!='cancelled')
                           + SUM(expenses.amount WHERE division='transport')
   (Each trip or standalone transport expense is counted ONCE.)
7. Division direct operating expenses = SUM(expenses.amount WHERE division IN ('coconut', 'copra')).
8. General overhead expenses = SUM(expenses.amount WHERE division='general').
9. Combined Net Profit = Combined Revenue - Combined COGS - Total Direct & General Expenses - Total Transportation Expenses.
   Division reports also display "Linked Trip Expenses" as an informational allocation so owners see
   division profitability both before and after transport, without double-counting in company Net Profit.
"""
from datetime import date, timedelta
from sqlalchemy import func
from ..extensions import db
from ..models import (
    ALL_CATEGORIES,
    COCONUT_CATEGORIES,
    COPRA_CATEGORIES,
    CoconutTransaction,
    CopraTransaction,
    Expense,
    Party,
    ProductStock,
    Trip,
    to_float,
)


def compute_profit_and_loss(start_date: date | None = None, end_date: date | None = None) -> dict:
    coco_q = CoconutTransaction.query
    copra_q = CopraTransaction.query
    trip_q = Trip.query.filter(Trip.delivery_status != "cancelled")
    exp_q = Expense.query

    if start_date:
        coco_q = coco_q.filter(CoconutTransaction.tx_date >= start_date)
        copra_q = copra_q.filter(CopraTransaction.tx_date >= start_date)
        trip_q = trip_q.filter(Trip.trip_date >= start_date)
        exp_q = exp_q.filter(Expense.expense_date >= start_date)
    if end_date:
        coco_q = coco_q.filter(CoconutTransaction.tx_date <= end_date)
        copra_q = copra_q.filter(CopraTransaction.tx_date <= end_date)
        trip_q = trip_q.filter(Trip.trip_date <= end_date)
        exp_q = exp_q.filter(Expense.expense_date <= end_date)

    coco_rows = coco_q.all()
    copra_rows = copra_q.all()
    trips = trip_q.all()
    expenses = exp_q.all()

    coco_sales_rev = sum(to_float(t.total_amount) for t in coco_rows if t.tx_type == "sale")
    coco_sales_cogs = sum(to_float(t.cogs_amount) for t in coco_rows if t.tx_type == "sale")
    coco_purchases = sum(to_float(t.total_amount) for t in coco_rows if t.tx_type == "purchase")

    copra_sales_rev = sum(to_float(t.total_amount) for t in copra_rows if t.tx_type == "sale")
    copra_sales_cogs = sum(to_float(t.cogs_amount) for t in copra_rows if t.tx_type == "sale")
    copra_purchases = sum(to_float(t.total_amount) for t in copra_rows if t.tx_type == "purchase")

    coco_direct_exp = sum(to_float(e.amount) for e in expenses if e.division == "coconut")
    copra_direct_exp = sum(to_float(e.amount) for e in expenses if e.division == "copra")
    transport_direct_exp = sum(to_float(e.amount) for e in expenses if e.division == "transport")
    general_exp = sum(to_float(e.amount) for e in expenses if e.division == "general")

    trip_expenses_total = sum(to_float(tr.total_trip_expense) for tr in trips)
    coco_linked_trip_exp = sum(to_float(tr.total_trip_expense) for tr in trips if tr.division == "coconut")
    copra_linked_trip_exp = sum(to_float(tr.total_trip_expense) for tr in trips if tr.division == "copra")
    ext_transport_rev = sum(to_float(tr.transport_charge) for tr in trips if tr.is_external_revenue)
    all_transport_charges = sum(to_float(tr.transport_charge) for tr in trips)

    total_transport_expense = trip_expenses_total + transport_direct_exp
    total_revenue = coco_sales_rev + copra_sales_rev + ext_transport_rev
    total_cogs = coco_sales_cogs + copra_sales_cogs
    total_operating_expenses = coco_direct_exp + copra_direct_exp + total_transport_expense + general_exp
    total_expenses_and_cogs = total_cogs + total_operating_expenses
    net_profit = total_revenue - total_expenses_and_cogs

    # Category-level revenue & gross margin breakdown
    category_breakdown = {}
    for code, name in COCONUT_CATEGORIES.items():
        s_rows = [t for t in coco_rows if t.category_code == code and t.tx_type == "sale"]
        p_rows = [t for t in coco_rows if t.category_code == code and t.tx_type == "purchase"]
        rev = sum(to_float(t.total_amount) for t in s_rows)
        cogs = sum(to_float(t.cogs_amount) for t in s_rows)
        category_breakdown[code] = {
            "category_code": code,
            "category_name": name,
            "division": "coconut",
            "unit": "pieces",
            "sold_qty": sum(t.quantity_pieces for t in s_rows),
            "purchased_qty": sum(t.quantity_pieces for t in p_rows),
            "sales_revenue": round(rev, 2),
            "purchase_spend": round(sum(to_float(t.total_amount) for t in p_rows), 2),
            "cogs": round(cogs, 2),
            "gross_profit": round(rev - cogs, 2),
        }
    for code, name in COPRA_CATEGORIES.items():
        s_rows = [t for t in copra_rows if t.category_code == code and t.tx_type == "sale"]
        p_rows = [t for t in copra_rows if t.category_code == code and t.tx_type == "purchase"]
        rev = sum(to_float(t.total_amount) for t in s_rows)
        cogs = sum(to_float(t.cogs_amount) for t in s_rows)
        category_breakdown[code] = {
            "category_code": code,
            "category_name": name,
            "division": "copra",
            "unit": "kg",
            "sold_qty": round(sum(to_float(t.quantity_kg) for t in s_rows), 3),
            "purchased_qty": round(sum(to_float(t.quantity_kg) for t in p_rows), 3),
            "sales_revenue": round(rev, 2),
            "purchase_spend": round(sum(to_float(t.total_amount) for t in p_rows), 2),
            "cogs": round(cogs, 2),
            "gross_profit": round(rev - cogs, 2),
        }

    return {
        "period": {
            "start_date": start_date.isoformat() if start_date else None,
            "end_date": end_date.isoformat() if end_date else None,
        },
        "coconut": {
            "revenue": round(coco_sales_rev, 2),
            "cogs": round(coco_sales_cogs, 2),
            "purchases": round(coco_purchases, 2),
            "direct_expenses": round(coco_direct_exp, 2),
            "linked_transport_expenses": round(coco_linked_trip_exp, 2),
            "gross_profit": round(coco_sales_rev - coco_sales_cogs, 2),
            "net_profit_before_transport": round(coco_sales_rev - coco_sales_cogs - coco_direct_exp, 2),
            "net_profit_after_linked_transport": round(
                coco_sales_rev - coco_sales_cogs - coco_direct_exp - coco_linked_trip_exp, 2
            ),
        },
        "copra": {
            "revenue": round(copra_sales_rev, 2),
            "cogs": round(copra_sales_cogs, 2),
            "purchases": round(copra_purchases, 2),
            "direct_expenses": round(copra_direct_exp, 2),
            "linked_transport_expenses": round(copra_linked_trip_exp, 2),
            "gross_profit": round(copra_sales_rev - copra_sales_cogs, 2),
            "net_profit_before_transport": round(copra_sales_rev - copra_sales_cogs - copra_direct_exp, 2),
            "net_profit_after_linked_transport": round(
                copra_sales_rev - copra_sales_cogs - copra_direct_exp - copra_linked_trip_exp, 2
            ),
        },
        "transportation": {
            "trip_expenses": round(trip_expenses_total, 2),
            "direct_transport_expenses": round(transport_direct_exp, 2),
            "total_expenses": round(total_transport_expense, 2),
            "external_revenue": round(ext_transport_rev, 2),
            "total_billed_charges": round(all_transport_charges, 2),
            "trip_count": len(trips),
        },
        "combined": {
            "coconut_revenue": round(coco_sales_rev, 2),
            "copra_revenue": round(copra_sales_rev, 2),
            "external_transport_revenue": round(ext_transport_rev, 2),
            "total_revenue": round(total_revenue, 2),
            "total_cogs": round(total_cogs, 2),
            "total_purchases": round(coco_purchases + copra_purchases, 2),
            "total_direct_and_general_expenses": round(coco_direct_exp + copra_direct_exp + general_exp, 2),
            "total_transportation_expenses": round(total_transport_expense, 2),
            "total_operating_expenses": round(total_operating_expenses, 2),
            "total_expenses": round(total_expenses_and_cogs, 2),
            "net_profit": round(net_profit, 2),
            "profit_margin_percent": round((net_profit / total_revenue) * 100.0, 2) if total_revenue > 0 else 0.0,
        },
        "categories": list(category_breakdown.values()),
    }


def compute_monthly_performance(months: int = 6) -> list[dict]:
    """Aggregate monthly revenue, expenses, and net profit from actual database records."""
    today = date.today()
    # Build month buckets chronologically
    buckets = {}
    y, m = today.year, today.month
    month_keys = []
    for _ in range(months):
        key = f"{y:04d}-{m:02d}"
        month_keys.append(key)
        buckets[key] = {
            "month": key,
            "coconut_revenue": 0.0,
            "copra_revenue": 0.0,
            "external_transport_revenue": 0.0,
            "total_revenue": 0.0,
            "cogs": 0.0,
            "transport_expenses": 0.0,
            "operating_expenses": 0.0,
            "total_expenses": 0.0,
            "net_profit": 0.0,
        }
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    month_keys.reverse()
    earliest_year, earliest_month = map(int, month_keys[0].split("-"))
    start_dt = date(earliest_year, earliest_month, 1)

    for tx in CoconutTransaction.query.filter(CoconutTransaction.tx_date >= start_dt, CoconutTransaction.tx_type == "sale").all():
        k = tx.tx_date.strftime("%Y-%m")
        if k in buckets:
            buckets[k]["coconut_revenue"] += to_float(tx.total_amount)
            buckets[k]["cogs"] += to_float(tx.cogs_amount)

    for tx in CopraTransaction.query.filter(CopraTransaction.tx_date >= start_dt, CopraTransaction.tx_type == "sale").all():
        k = tx.tx_date.strftime("%Y-%m")
        if k in buckets:
            buckets[k]["copra_revenue"] += to_float(tx.total_amount)
            buckets[k]["cogs"] += to_float(tx.cogs_amount)

    for tr in Trip.query.filter(Trip.trip_date >= start_dt, Trip.delivery_status != "cancelled").all():
        k = tr.trip_date.strftime("%Y-%m")
        if k in buckets:
            buckets[k]["transport_expenses"] += to_float(tr.total_trip_expense)
            if tr.is_external_revenue:
                buckets[k]["external_transport_revenue"] += to_float(tr.transport_charge)

    for exp in Expense.query.filter(Expense.expense_date >= start_dt).all():
        k = exp.expense_date.strftime("%Y-%m")
        if k in buckets:
            if exp.division == "transport":
                buckets[k]["transport_expenses"] += to_float(exp.amount)
            else:
                buckets[k]["operating_expenses"] += to_float(exp.amount)

    result = []
    for k in month_keys:
        b = buckets[k]
        b["total_revenue"] = round(b["coconut_revenue"] + b["copra_revenue"] + b["external_transport_revenue"], 2)
        b["total_expenses"] = round(b["cogs"] + b["transport_expenses"] + b["operating_expenses"], 2)
        b["net_profit"] = round(b["total_revenue"] - b["total_expenses"], 2)
        for fld in ("coconut_revenue", "copra_revenue", "external_transport_revenue", "cogs", "transport_expenses", "operating_expenses"):
            b[fld] = round(b[fld], 2)
        result.append(b)
    return result


def get_pending_balances_summary() -> dict:
    parties = Party.query.filter_by(is_active=True).all()
    pending_customers = [
        {
            "party_id": p.id,
            "name": p.name,
            "phone": p.phone,
            "division_focus": p.division_focus,
            "receivable_balance": round(to_float(p.receivable_balance), 2),
        }
        for p in parties
        if to_float(p.receivable_balance) > 0
    ]
    pending_suppliers = [
        {
            "party_id": p.id,
            "name": p.name,
            "phone": p.phone,
            "division_focus": p.division_focus,
            "payable_balance": round(to_float(p.payable_balance), 2),
        }
        for p in parties
        if to_float(p.payable_balance) > 0
    ]
    pending_customers.sort(key=lambda x: x["receivable_balance"], reverse=True)
    pending_suppliers.sort(key=lambda x: x["payable_balance"], reverse=True)

    return {
        "total_receivable": round(sum(x["receivable_balance"] for x in pending_customers), 2),
        "total_payable": round(sum(x["payable_balance"] for x in pending_suppliers), 2),
        "pending_customers": pending_customers,
        "pending_suppliers": pending_suppliers,
    }


def get_stock_summary() -> dict:
    stocks = ProductStock.query.order_by(ProductStock.id.asc()).all()
    coconut_stocks = [s.to_dict() for s in stocks if s.division == "coconut"]
    copra_stocks = [s.to_dict() for s in stocks if s.division == "copra"]
    return {
        "coconut_total_pieces": sum(int(s["current_stock"]) for s in coconut_stocks),
        "copra_total_kg": round(sum(s["current_stock"] for s in copra_stocks), 3),
        "copra_total_tonnes": round(sum(s["current_stock"] for s in copra_stocks) / 1000.0, 4),
        "copra_total_bags": sum(s["current_bags"] or 0 for s in copra_stocks),
        "coconut_categories": coconut_stocks,
        "copra_categories": copra_stocks,
        "low_stock_alerts": [s.to_dict() for s in stocks if to_float(s.current_stock) <= to_float(s.reorder_level)],
    }
