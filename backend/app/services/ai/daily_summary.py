"""
Feature 8: Automated Daily AI Business Summaries.
Computes verified daily metrics from PostgreSQL and persists DailySummary snapshots.
"""
from datetime import date, timedelta
from decimal import Decimal
import json

from ...extensions import db
from ...models import (
    CoconutTransaction,
    CopraTransaction,
    DailySummary,
    ProductStock,
    Trip,
    to_float,
)
from ..accounting import compute_profit_and_loss
from .anomaly_detector import detect_all_anomalies
from .stock_predictor import analyze_stock_predictions


def generate_daily_summary(target_date: date | None = None, persist: bool = True) -> dict:
    dt = target_date or date.today()
    pnl = compute_profit_and_loss(start_date=dt, end_date=dt)
    comb = pnl["combined"]

    coco_sales = CoconutTransaction.query.filter_by(tx_date=dt, tx_type="sale").all()
    copra_sales = CopraTransaction.query.filter_by(tx_date=dt, tx_type="sale").all()
    trips = Trip.query.filter_by(trip_date=dt).filter(Trip.delivery_status != "cancelled").all()

    coco_pcs = sum(t.quantity_pieces for t in coco_sales)
    copra_kg = round(sum(to_float(t.quantity_kg) for t in copra_sales), 3)
    anomalies = detect_all_anomalies(include_resolved=False)
    anom_count = anomalies["summary"]["open_count"]
    stock_pred = analyze_stock_predictions(horizon_days=14)
    low_stocks = [s["category_name"] for s in stock_pred["shortage_alerts"]]

    highlights = [
        f"Coconut sales on {dt.isoformat()}: {coco_pcs:,} pieces (INR {pnl['coconut']['revenue']:,.2f}).",
        f"Copra sales on {dt.isoformat()}: {copra_kg:,.2f} kg (INR {pnl['copra']['revenue']:,.2f}).",
        f"Active transportation trips: {len(trips)} (Expenses: INR {pnl['transportation']['total_expenses']:,.2f}).",
        f"Calculated Net Profit for {dt.isoformat()}: INR {comb['net_profit']:,.2f}.",
    ]
    if low_stocks:
        highlights.append(f"Restocking priority categories: {', '.join(low_stocks)}.")
    if anom_count > 0:
        highlights.append(f"Open AI anomaly alerts requiring review: {anom_count}.")

    summary_text = " ".join(highlights)

    if persist:
        existing = DailySummary.query.filter_by(summary_date=dt).first()
        if existing:
            existing.coconut_sold_pieces = coco_pcs
            existing.copra_sold_kg = Decimal(f"{copra_kg:.3f}")
            existing.total_revenue = Decimal(f"{comb['total_revenue']:.2f}")
            existing.total_expenses = Decimal(f"{comb['total_expenses']:.2f}")
            existing.net_profit = Decimal(f"{comb['net_profit']:.2f}")
            existing.trip_count = len(trips)
            existing.anomalies_count = anom_count
            existing.summary_text = summary_text
            existing.highlights_json = json.dumps(highlights)
            row = existing
        else:
            row = DailySummary(
                summary_date=dt,
                coconut_sold_pieces=coco_pcs,
                copra_sold_kg=Decimal(f"{copra_kg:.3f}"),
                total_revenue=Decimal(f"{comb['total_revenue']:.2f}"),
                total_expenses=Decimal(f"{comb['total_expenses']:.2f}"),
                net_profit=Decimal(f"{comb['net_profit']:.2f}"),
                trip_count=len(trips),
                anomalies_count=anom_count,
                summary_text=summary_text,
                highlights_json=json.dumps(highlights),
            )
            db.session.add(row)
        db.session.commit()
        return row.to_dict()

    return {
        "summary_date": dt.isoformat(),
        "coconut_sold_pieces": coco_pcs,
        "copra_sold_kg": copra_kg,
        "total_revenue": comb["total_revenue"],
        "total_expenses": comb["total_expenses"],
        "net_profit": comb["net_profit"],
        "trip_count": len(trips),
        "anomalies_count": anom_count,
        "summary_text": summary_text,
        "highlights": highlights,
    }
