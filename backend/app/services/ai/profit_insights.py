"""
AI Feature 5: AI Business Profit Insights.
Uses actual accounting P&L + Scikit-learn IsolationForest & linear trend analysis
to detect expense anomalies, increasing cost categories, slow-moving stock, and overdue receivables.
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from ..accounting import compute_monthly_performance, compute_profit_and_loss, get_pending_balances_summary
from .data_pipeline import load_expenses_df
from .stock_predictor import analyze_stock_predictions


def generate_profit_insights() -> dict:
    pnl = compute_profit_and_loss()
    monthly = compute_monthly_performance(months=6)
    balances = get_pending_balances_summary()
    exp_df = load_expenses_df()
    stock_intel = analyze_stock_predictions()

    # 1. Most profitable business division (verified accounting)
    coco_net = pnl["coconut"]["net_profit_after_linked_transport"]
    copra_net = pnl["copra"]["net_profit_after_linked_transport"]
    if pnl["combined"]["total_revenue"] == 0:
        top_division = None
    elif coco_net >= copra_net:
        top_division = {"division": "Coconut Business", "net_profit_after_transport": coco_net, "revenue": pnl["coconut"]["revenue"]}
    else:
        top_division = {"division": "Copra Business", "net_profit_after_transport": copra_net, "revenue": pnl["copra"]["revenue"]}

    # 2. Best performing category
    cats_sorted = sorted(pnl["categories"], key=lambda c: c["gross_profit"], reverse=True)
    best_category = cats_sorted[0] if cats_sorted and cats_sorted[0]["sales_revenue"] > 0 else None

    # 3. Unusual expenses via IsolationForest + robust MAD Z-score
    unusual_expenses = []
    increasing_expenses = []
    if not exp_df.empty and len(exp_df) >= 5:
        amounts = exp_df["amount"].values.reshape(-1, 1)
        iso = IsolationForest(contamination=0.12, random_state=42)
        preds = iso.fit_predict(amounts)
        med = float(np.median(amounts))
        mad = float(np.median(np.abs(amounts - med))) or float(np.std(amounts)) or 1.0

        for idx, row in exp_df.iterrows():
            z = (float(row["amount"]) - med) / (1.4826 * mad if mad > 0 else 1.0)
            if preds[exp_df.index.get_loc(idx)] == -1 and z > 2.0:
                unusual_expenses.append({
                    "id": int(row["id"]),
                    "expense_date": row["expense_date"].strftime("%Y-%m-%d"),
                    "division": row["division"],
                    "category": row["category"],
                    "description": row["description"],
                    "amount": round(float(row["amount"]), 2),
                    "robust_z_score": round(float(z), 2),
                    "reason": f"Expense INR {row['amount']:,.2f} is {round(z, 1)}x MAD above typical expense median (INR {med:,.2f}).",
                })

        # Monthly expense trend per category
        exp_df["month"] = exp_df["expense_date"].dt.strftime("%Y-%m")
        cat_month = exp_df.groupby(["category", "month"], as_index=False)["amount"].sum()
        for cat, grp in cat_month.groupby("category"):
            grp = grp.sort_values("month")
            if len(grp) >= 2:
                vals = grp["amount"].values.astype(float)
                slope = float(np.polyfit(np.arange(len(vals)), vals, 1)[0])
                pct_growth = ((vals[-1] - vals[0]) / max(vals[0], 1.0)) * 100.0
                if slope > 0 and pct_growth >= 12.0:
                    increasing_expenses.append({
                        "category": cat,
                        "earliest_month": grp["month"].iloc[0],
                        "latest_month": grp["month"].iloc[-1],
                        "earliest_amount": round(float(vals[0]), 2),
                        "latest_amount": round(float(vals[-1]), 2),
                        "growth_percent": round(pct_growth, 1),
                    })

    # 4. Profit trend across active months
    active_months = [m for m in monthly if m["total_revenue"] > 0 or m["total_expenses"] > 0]
    profit_trend = "insufficient_data"
    if len(active_months) >= 2:
        profits = np.array([m["net_profit"] for m in active_months], dtype=float)
        slope = float(np.polyfit(np.arange(len(profits)), profits, 1)[0])
        profit_trend = "improving" if slope > 500 else ("declining" if slope < -500 else "stable")

    # 5. Plain-English AI narrative grounded strictly in calculated figures
    insights_text = []
    if top_division:
        insights_text.append(
            f"{top_division['division']} is currently the most profitable division with INR {top_division['net_profit_after_transport']:,.2f} net profit after linked transport costs."
        )
    if best_category:
        insights_text.append(
            f"Top-performing category is {best_category['category_name']} generating INR {best_category['sales_revenue']:,.2f} revenue and INR {best_category['gross_profit']:,.2f} gross margin."
        )
    if unusual_expenses:
        insights_text.append(
            f"Detected {len(unusual_expenses)} statistically unusual expense entry(ies) flagged by IsolationForest outlier analysis."
        )
    if increasing_expenses:
        cats = ", ".join(x["category"] for x in increasing_expenses)
        insights_text.append(f"Rising expense categories detected: {cats}.")
    if balances["total_receivable"] > 0:
        insights_text.append(
            f"Pending customer receivables total INR {balances['total_receivable']:,.2f} across {len(balances['pending_customers'])} customer(s)."
        )
    if stock_intel["slow_moving_inventory"]:
        sm_names = ", ".join(s["category_name"] for s in stock_intel["slow_moving_inventory"])
        insights_text.append(f"Slow-moving capital tied up in: {sm_names}.")

    return {
        "accounting_summary": pnl["combined"],
        "most_profitable_division": top_division,
        "best_performing_category": best_category,
        "profit_trend": profit_trend,
        "monthly_trends": monthly,
        "increasing_expenses": increasing_expenses,
        "unusual_expenses": unusual_expenses,
        "slow_moving_stock": stock_intel["slow_moving_inventory"],
        "pending_customer_payments": balances["pending_customers"],
        "total_receivable": balances["total_receivable"],
        "narrative_insights": insights_text,
    }
