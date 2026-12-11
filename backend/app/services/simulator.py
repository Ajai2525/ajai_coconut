"""
Feature 10: Interactive Business What-If Profit Simulator.
Uses actual PostgreSQL business baseline (from compute_profit_and_loss) and
projects division and combined P&L under user-defined scenario adjustments.
Never fabricates baseline data; clearly distinguishes Baseline vs Simulated Projection.
"""
from datetime import date, timedelta
from .accounting import compute_profit_and_loss


def _clamp(val, lo, hi):
    return max(lo, min(hi, float(val)))


def simulate_what_if_profit(params: dict) -> dict:
    period_days = params.get("period_days", 30)
    start_dt = None
    if period_days not in (None, "all", 0):
        days_int = max(1, min(365, int(period_days)))
        start_dt = date.today() - timedelta(days=days_int - 1)
    else:
        days_int = None

    baseline_pnl = compute_profit_and_loss(start_date=start_dt)
    base_comb = baseline_pnl["combined"]
    base_coco = baseline_pnl["coconut"]
    base_copra = baseline_pnl["copra"]
    base_tr = baseline_pnl["transportation"]

    if base_comb["total_revenue"] == 0 and base_comb["total_expenses"] == 0:
        return {
            "status": "insufficient_data",
            "message": "No actual transactions exist in the selected baseline period to simulate.",
            "period_days": days_int,
            "baseline": base_comb,
            "simulated": None,
        }

    coco_price_pct = _clamp(params.get("coconut_selling_price_pct", 0), -60, 150)
    coco_cost_pct = _clamp(params.get("coconut_purchase_cost_pct", 0), -60, 150)
    coco_vol_pct = _clamp(params.get("coconut_volume_pct", 0), -90, 300)

    copra_price_pct = _clamp(params.get("copra_selling_price_pct", 0), -60, 150)
    copra_cost_pct = _clamp(params.get("copra_purchase_cost_pct", 0), -60, 150)
    copra_vol_pct = _clamp(params.get("copra_volume_pct", 0), -90, 300)
    copra_moisture_loss_pct = _clamp(params.get("copra_moisture_loss_pct", 0), 0, 35)

    transport_pct = _clamp(params.get("transport_cost_pct", 0), -70, 200)
    opex_pct = _clamp(params.get("operating_expense_pct", 0), -70, 200)

    # Coconut simulation
    coco_vol_mult = 1.0 + (coco_vol_pct / 100.0)
    sim_coco_rev = base_coco["revenue"] * coco_vol_mult * (1.0 + coco_price_pct / 100.0)
    sim_coco_cogs = base_coco["cogs"] * coco_vol_mult * (1.0 + coco_cost_pct / 100.0)
    sim_coco_direct_exp = base_coco["direct_expenses"] * (1.0 + opex_pct / 100.0)

    # Copra simulation (moisture shrinkage reduces sellable dry yield for same raw cost)
    copra_vol_mult = 1.0 + (copra_vol_pct / 100.0)
    yield_factor = 1.0 - (copra_moisture_loss_pct / 100.0)
    sim_copra_rev = base_copra["revenue"] * copra_vol_mult * yield_factor * (1.0 + copra_price_pct / 100.0)
    sim_copra_cogs = base_copra["cogs"] * copra_vol_mult * (1.0 + copra_cost_pct / 100.0)
    sim_copra_direct_exp = base_copra["direct_expenses"] * (1.0 + opex_pct / 100.0)

    # General & Transport expenses
    base_general_exp = round(
        base_comb["total_direct_and_general_expenses"] - base_coco["direct_expenses"] - base_copra["direct_expenses"],
        2,
    )
    sim_general_exp = max(0.0, base_general_exp) * (1.0 + opex_pct / 100.0)
    sim_ext_tr_rev = base_comb["external_transport_revenue"]
    sim_transport_exp = base_comb["total_transportation_expenses"] * (1.0 + transport_pct / 100.0)

    sim_total_rev = round(sim_coco_rev + sim_copra_rev + sim_ext_tr_rev, 2)
    sim_total_cogs = round(sim_coco_cogs + sim_copra_cogs, 2)
    sim_direct_general = round(sim_coco_direct_exp + sim_copra_direct_exp + sim_general_exp, 2)
    sim_total_opex = round(sim_direct_general + sim_transport_exp, 2)
    sim_total_exp = round(sim_total_cogs + sim_total_opex, 2)
    sim_net_profit = round(sim_total_rev - sim_total_exp, 2)
    sim_margin = round((sim_net_profit / sim_total_rev) * 100.0, 2) if sim_total_rev > 0 else 0.0

    profit_delta = round(sim_net_profit - base_comb["net_profit"], 2)
    profit_delta_pct = (
        round((profit_delta / abs(base_comb["net_profit"])) * 100.0, 2)
        if base_comb["net_profit"] != 0
        else 0.0
    )

    sim_coco_linked_tr = base_coco["linked_transport_expenses"] * (1.0 + transport_pct / 100.0)
    sim_copra_linked_tr = base_copra["linked_transport_expenses"] * (1.0 + transport_pct / 100.0)

    return {
        "status": "simulated",
        "period_days": days_int,
        "period_label": f"Last {days_int} days" if days_int else "All Recorded History",
        "inputs": {
            "coconut_selling_price_pct": coco_price_pct,
            "coconut_purchase_cost_pct": coco_cost_pct,
            "coconut_volume_pct": coco_vol_pct,
            "copra_selling_price_pct": copra_price_pct,
            "copra_purchase_cost_pct": copra_cost_pct,
            "copra_volume_pct": copra_vol_pct,
            "copra_moisture_loss_pct": copra_moisture_loss_pct,
            "transport_cost_pct": transport_pct,
            "operating_expense_pct": opex_pct,
        },
        "baseline": base_comb,
        "simulated": {
            "coconut_revenue": round(sim_coco_rev, 2),
            "copra_revenue": round(sim_copra_rev, 2),
            "external_transport_revenue": round(sim_ext_tr_rev, 2),
            "total_revenue": sim_total_rev,
            "total_cogs": sim_total_cogs,
            "total_direct_and_general_expenses": sim_direct_general,
            "total_transportation_expenses": round(sim_transport_exp, 2),
            "total_operating_expenses": sim_total_opex,
            "total_expenses": sim_total_exp,
            "net_profit": sim_net_profit,
            "profit_margin_percent": sim_margin,
        },
        "delta": {
            "revenue_change": round(sim_total_rev - base_comb["total_revenue"], 2),
            "expense_change": round(sim_total_exp - base_comb["total_expenses"], 2),
            "net_profit_change": profit_delta,
            "net_profit_change_pct": profit_delta_pct,
            "margin_change_pts": round(sim_margin - base_comb["profit_margin_percent"], 2),
        },
        "division_comparison": [
            {
                "division": "Coconut Business",
                "baseline_revenue": base_coco["revenue"],
                "simulated_revenue": round(sim_coco_rev, 2),
                "baseline_net": base_coco["net_profit_after_linked_transport"],
                "simulated_net": round(sim_coco_rev - sim_coco_cogs - sim_coco_direct_exp - sim_coco_linked_tr, 2),
            },
            {
                "division": "Copra Business",
                "baseline_revenue": base_copra["revenue"],
                "simulated_revenue": round(sim_copra_rev, 2),
                "baseline_net": base_copra["net_profit_after_linked_transport"],
                "simulated_net": round(sim_copra_rev - sim_copra_cogs - sim_copra_direct_exp - sim_copra_linked_tr, 2),
            },
        ],
        "sensitivity_notes": [
            f"Each +5% increase in Coconut selling price adds ~INR {round(base_coco['revenue'] * 0.05, 2):,.2f} directly to Net Profit.",
            f"Each +5% increase in Copra selling price adds ~INR {round(base_copra['revenue'] * 0.05, 2):,.2f} directly to Net Profit.",
            f"Each +10% fuel/transport cost increase reduces Net Profit by ~INR {round(base_tr['total_expenses'] * 0.10, 2):,.2f}.",
        ],
    }
