"""
AI Feature 2: Smart Stock Prediction & Replenishment Intelligence.
Analyses historical sales velocity, stock movements, and current inventory levels.
"""
from datetime import date, timedelta
import math
import numpy as np
import pandas as pd

from ...models import ALL_CATEGORIES
from .data_pipeline import load_daily_sales_df, load_stock_movements_df, load_stocks_dict


def analyze_stock_predictions(horizon_days: int = 14, default_lead_time_days: int = 3) -> dict:
    stocks = load_stocks_dict()
    sales_df = load_daily_sales_df()
    today = pd.Timestamp(date.today())

    predictions = []
    replenishment_needed = []
    slow_moving = []
    shortage_alerts = []

    for code, name in ALL_CATEGORIES.items():
        stk = stocks.get(code)
        if not stk:
            continue

        current_qty = float(stk["current_stock"])
        unit = stk["base_unit"]
        reorder_level = float(stk["reorder_level"])
        cat_lead_time = max(1, int(stk.get("lead_time_days") or default_lead_time_days))
        cat_sales = sales_df[sales_df["category_code"] == code].copy() if not sales_df.empty else pd.DataFrame()

        if cat_sales.empty:
            predictions.append({
                "category_code": code,
                "category_name": name,
                "division": stk["division"],
                "unit": unit,
                "current_stock": current_qty,
                "reorder_level": reorder_level,
                "status": "insufficient_data",
                "shortage_risk": "unknown",
                "avg_daily_demand": 0.0,
                "expected_demand_horizon": 0.0,
                "days_until_stockout": None,
                "recommended_reorder_qty": 0.0,
                "needs_replenishment": current_qty <= reorder_level,
                "is_slow_moving": False,
                "explanation": (
                    f"No historical sales recorded yet for {name}. "
                    + (
                        f"Current stock ({current_qty:g} {unit}) is below reorder threshold ({reorder_level:g} {unit})."
                        if current_qty <= reorder_level
                        else "Insufficient sales history to predict demand velocity."
                    )
                ),
            })
            if current_qty <= reorder_level:
                replenishment_needed.append(code)
            continue

        # Build continuous daily sales series over the active window (up to last 60 days)
        earliest = max(cat_sales["date"].min(), today - pd.Timedelta(days=60))
        window_df = cat_sales[cat_sales["date"] >= earliest]
        date_range = pd.date_range(start=earliest, end=today, freq="D")
        daily_series = (
            window_df.set_index("date")["qty"]
            .reindex(date_range, fill_value=0.0)
            .astype(float)
        )

        last_sale_date = cat_sales["date"].max()
        days_since_last_sale = int((today - last_sale_date).days)
        active_days = len(daily_series)

        # Exponentially weighted recent velocity (more weight to recent 14 days)
        avg_daily = float(daily_series.mean())
        recent_14 = float(daily_series.tail(14).mean())
        ewm_daily = float(daily_series.ewm(span=14, adjust=False).mean().iloc[-1])
        projected_daily = round(0.6 * ewm_daily + 0.4 * avg_daily, 3)
        daily_std = float(daily_series.std()) if active_days > 1 else projected_daily * 0.25

        expected_horizon = round(projected_daily * horizon_days, 2)
        expected_30d = round(projected_daily * 30.0, 2)

        if projected_daily > 0.01:
            days_until_stockout = round(current_qty / projected_daily, 1)
        else:
            days_until_stockout = None

        # Safety stock (95% one-sided service level ~ 1.65 * sigma * sqrt(lead_time))
        safety_stock = 1.65 * daily_std * math.sqrt(cat_lead_time)
        target_cover_qty = (projected_daily * (horizon_days + cat_lead_time)) + safety_stock
        recommended_reorder = round(max(0.0, target_cover_qty - current_qty), 2)

        # Classify shortage risk & replenishment
        if current_qty <= 0 or (days_until_stockout is not None and days_until_stockout <= cat_lead_time):
            shortage_risk = "critical"
        elif (days_until_stockout is not None and days_until_stockout <= cat_lead_time + 4) or current_qty <= reorder_level:
            shortage_risk = "high"
        elif days_until_stockout is not None and days_until_stockout <= horizon_days:
            shortage_risk = "moderate"
        else:
            shortage_risk = "low"

        needs_replenish = shortage_risk in ("critical", "high", "moderate") and recommended_reorder > 0
        is_slow = (days_since_last_sale >= 21 and current_qty > 0) or (
            days_until_stockout is not None and days_until_stockout > 90 and current_qty > reorder_level
        )

        reasons = [
            f"Current stock is {current_qty:g} {unit} against projected demand of {projected_daily:g} {unit}/day (14-day EWM {recent_14:g}/day) with {cat_lead_time}-day supplier lead time."
        ]
        if days_until_stockout is not None:
            reasons.append(f"Estimated {days_until_stockout} days of stock cover remaining.")
        if needs_replenish:
            reasons.append(
                f"Expected {horizon_days}-day demand ({expected_horizon:g} {unit}) + lead-time & safety buffer ({round(safety_stock, 1)} {unit}) exceeds current stock; recommend procuring ~{recommended_reorder:g} {unit}."
            )
        if is_slow:
            reasons.append(
                f"Slow-moving alert: last sale was {days_since_last_sale} day(s) ago with {days_until_stockout or 'high'} days of cover."
            )

        item = {
            "category_code": code,
            "category_name": name,
            "division": stk["division"],
            "unit": unit,
            "current_stock": current_qty,
            "reorder_level": reorder_level,
            "lead_time_days": cat_lead_time,
            "preferred_supplier_id": stk.get("preferred_supplier_id"),
            "status": "analyzed",
            "shortage_risk": shortage_risk,
            "avg_daily_demand": round(projected_daily, 3),
            "expected_demand_horizon": expected_horizon,
            "expected_demand_30d": expected_30d,
            "days_until_stockout": days_until_stockout,
            "safety_stock": round(safety_stock, 2),
            "recommended_reorder_qty": recommended_reorder,
            "days_since_last_sale": days_since_last_sale,
            "needs_replenishment": needs_replenish,
            "is_slow_moving": is_slow,
            "explanation": " ".join(reasons),
        }
        predictions.append(item)
        if needs_replenish:
            replenishment_needed.append(item)
        if shortage_risk in ("critical", "high"):
            shortage_alerts.append(item)
        if is_slow:
            slow_moving.append(item)

    return {
        "horizon_days": horizon_days,
        "default_lead_time_days": default_lead_time_days,
        "categories": predictions,
        "shortage_alerts": shortage_alerts,
        "replenishment_needed": replenishment_needed,
        "slow_moving_inventory": slow_moving,
    }
