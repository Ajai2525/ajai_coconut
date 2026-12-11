"""
AI Feature 8: Smart Business Recommendations.
Every recommendation is directly backed by real database metrics and reasons.
"""
from datetime import date
from ...models import Batch, Vehicle, to_float
from ..accounting import get_pending_balances_summary
from .profit_insights import generate_profit_insights
from .stock_predictor import analyze_stock_predictions
from .transport_intel import analyze_transportation_intelligence


def generate_smart_recommendations() -> dict:
    stock_intel = analyze_stock_predictions()
    profit_intel = generate_profit_insights()
    transport_intel = analyze_transportation_intelligence()
    balances = get_pending_balances_summary()

    recommendations = []

    # 1. Replenishment & shortage alerts
    for item in stock_intel["categories"]:
        if item.get("needs_replenishment"):
            prio = "high" if item["shortage_risk"] in ("critical", "high") else "medium"
            recommendations.append({
                "id": f"restock-{item['category_code']}",
                "category": "inventory",
                "priority": prio,
                "title": f"Replenish {item['category_name']}",
                "reason": item["explanation"],
                "evidence": {
                    "current_stock": item["current_stock"],
                    "unit": item["unit"],
                    "avg_daily_demand": item["avg_daily_demand"],
                    "days_until_stockout": item["days_until_stockout"],
                    "recommended_reorder_qty": item["recommended_reorder_qty"],
                },
            })
        elif item.get("is_slow_moving"):
            recommendations.append({
                "id": f"slow-{item['category_code']}",
                "category": "inventory",
                "priority": "medium",
                "title": f"Review Slow-Moving Stock: {item['category_name']}",
                "reason": item["explanation"],
                "evidence": {
                    "current_stock": item["current_stock"],
                    "unit": item["unit"],
                    "days_since_last_sale": item.get("days_since_last_sale"),
                },
            })

    # 2. Overdue / pending customer payments
    for cust in balances["pending_customers"][:5]:
        if cust["receivable_balance"] >= 5000:
            recommendations.append({
                "id": f"receivable-{cust['party_id']}",
                "category": "finance",
                "priority": "high" if cust["receivable_balance"] >= 25000 else "medium",
                "title": f"Follow up on pending payment from {cust['name']}",
                "reason": f"Customer owes INR {cust['receivable_balance']:,.2f} in unpaid receivables.",
                "evidence": cust,
            })

    # 3. Unusual or increasing expenses
    for exp in profit_intel["unusual_expenses"][:3]:
        recommendations.append({
            "id": f"expense-outlier-{exp['id']}",
            "category": "finance",
            "priority": "high",
            "title": f"Investigate Unusual {exp['division'].title()} Expense ({exp['category']})",
            "reason": exp["reason"],
            "evidence": exp,
        })

    # 4. Inefficient or high-cost trips
    for tr in transport_intel.get("unusual_or_inefficient_trips", [])[:4]:
        recommendations.append({
            "id": f"trip-{tr['trip_id']}",
            "category": "transport",
            "priority": "medium",
            "title": f"Review High-Cost / Inefficient Trip {tr['trip_code']}",
            "reason": " ".join(tr["reasons"]),
            "evidence": tr,
        })

    # 5. Vehicle maintenance reminders
    for v in transport_intel.get("maintenance_alerts", []):
        recommendations.append({
            "id": f"maint-{v['id']}",
            "category": "transport",
            "priority": "high",
            "title": f"Schedule Maintenance for {v['registration_number']}",
            "reason": (
                f"Vehicle odometer ({v['odometer_km']:,.0f} km) or scheduled service date "
                f"({v.get('next_maintenance_date') or 'N/A'}) has reached maintenance threshold."
            ),
            "evidence": v,
        })

    # 6. High-moisture copra batch alert (> 7.5% for Full Dry / Without Sulphur)
    high_moisture_batches = (
        Batch.query.filter(
            Batch.division == "copra",
            Batch.category_code.in_(["full_dry_copra", "without_sulphur_copra"]),
            Batch.moisture_meter_percent.isnot(None),
            Batch.moisture_meter_percent > 7.5,
        )
        .order_by(Batch.id.desc())
        .limit(5)
        .all()
    )
    for b in high_moisture_batches:
        recommendations.append({
            "id": f"moisture-{b.id}",
            "category": "quality",
            "priority": "high",
            "title": f"Re-dry or Inspect High-Moisture Batch {b.batch_code}",
            "reason": (
                f"Actual moisture-meter reading is {to_float(b.moisture_meter_percent)}% for "
                f"{b.category_code.replace('_', ' ').title()}, above recommended 7.5% safe storage threshold."
            ),
            "evidence": b.to_dict(),
        })

    prio_rank = {"high": 0, "medium": 1, "low": 2}
    recommendations.sort(key=lambda r: prio_rank.get(r["priority"], 3))

    return {
        "total_recommendations": len(recommendations),
        "recommendations": recommendations,
    }
