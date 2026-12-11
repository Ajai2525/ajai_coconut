"""
AI Feature 6: AI Transportation Intelligence.
Analyses trip-wise costs, fuel & maintenance expenses, driver & vehicle efficiency,
cost per trip, cost per kg, weight shrinkage, and highlights inefficient/anomalous trips.
"""
import numpy as np
import pandas as pd

from ...models import Driver, Expense, Trip, Vehicle, to_float
from .data_pipeline import load_trips_df


def analyze_transportation_intelligence() -> dict:
    df = load_trips_df()
    vehicles = {v.id: v.to_dict() for v in Vehicle.query.all()}
    drivers = {d.id: d.to_dict() for d in Driver.query.all()}
    direct_maint_exp = [
        e.to_dict()
        for e in Expense.query.filter_by(division="transport").order_by(Expense.expense_date.desc()).all()
    ]

    if df.empty:
        return {
            "status": "empty",
            "message": "No trip records available yet for transportation AI analysis.",
            "summary": {
                "total_trips": 0,
                "avg_cost_per_trip": 0.0,
                "avg_cost_per_kg": 0.0,
                "delivery_completion_rate": 0.0,
                "total_fuel_expense": 0.0,
                "total_maintenance_expense": sum(e["amount"] for e in direct_maint_exp),
            },
            "vehicle_performance": [],
            "driver_performance": [],
            "unusual_or_inefficient_trips": [],
            "maintenance_alerts": [v for v in vehicles.values() if v["maintenance_due"]],
        }

    df["cost_per_kg"] = np.where(df["loading_weight_kg"] > 0, df["total_trip_expense"] / df["loading_weight_kg"], np.nan)
    df["cost_per_km"] = np.where(df["distance_km"] > 0, df["total_trip_expense"] / df["distance_km"], np.nan)
    df["fuel_per_km"] = np.where(df["distance_km"] > 0, df["fuel_expense"] / df["distance_km"], np.nan)
    df["shrinkage_pct"] = np.where(
        (df["loading_weight_kg"] > 0) & (df["unloading_weight_kg"] > 0),
        ((df["loading_weight_kg"] - df["unloading_weight_kg"]) / df["loading_weight_kg"]) * 100.0,
        0.0,
    )

    total_trips = len(df)
    delivered_count = int((df["delivery_status"] == "delivered").sum())
    total_trip_exp = float(df["total_trip_expense"].sum())
    total_load_kg = float(df["loading_weight_kg"].sum())
    avg_cost_trip = round(total_trip_exp / total_trips, 2)
    avg_cost_kg = round(total_trip_exp / total_load_kg, 2) if total_load_kg > 0 else 0.0

    # Vehicle performance summary
    veh_perf = []
    for vid, grp in df.groupby("vehicle_id"):
        v_info = vehicles.get(int(vid), {})
        direct_v_maint = sum(e["amount"] for e in direct_maint_exp if e.get("vehicle_id") == int(vid))
        total_v_cost = float(grp["total_trip_expense"].sum()) + direct_v_maint
        v_kg = float(grp["loading_weight_kg"].sum())
        v_dist = float(grp["distance_km"].sum())
        v_cap = float(v_info.get("capacity_kg") or 0)
        avg_util_pct = round((float(grp["loading_weight_kg"].mean()) / v_cap) * 100.0, 1) if v_cap > 0 else None
        v_liters = float(grp["fuel_liters"].dropna().sum()) if "fuel_liters" in grp and grp["fuel_liters"].notna().any() else 0.0
        km_per_liter = round(v_dist / v_liters, 2) if v_liters > 0 else None
        veh_perf.append({
            "vehicle_id": int(vid),
            "registration_number": v_info.get("registration_number", f"Vehicle #{vid}"),
            "vehicle_type": v_info.get("vehicle_type", "-"),
            "capacity_kg": v_cap,
            "trip_count": int(len(grp)),
            "total_distance_km": round(v_dist, 1),
            "total_weight_kg": round(v_kg, 1),
            "avg_load_utilization_pct": avg_util_pct,
            "fuel_liters": round(v_liters, 1) if v_liters > 0 else None,
            "km_per_liter": km_per_liter,
            "fuel_expense": round(float(grp["fuel_expense"].sum()), 2),
            "maintenance_expense": round(float(grp["maintenance_expense"].sum()) + direct_v_maint, 2),
            "total_cost": round(total_v_cost, 2),
            "avg_cost_per_kg": round(total_v_cost / v_kg, 2) if v_kg > 0 else None,
            "avg_cost_per_km": round(total_v_cost / v_dist, 2) if v_dist > 0 else None,
            "maintenance_due": v_info.get("maintenance_due", False),
        })

    # Driver performance summary
    drv_perf = []
    for did, grp in df.groupby("driver_id"):
        d_info = drivers.get(int(did), {})
        deliv = int((grp["delivery_status"] == "delivered").sum())
        d_kg = float(grp["loading_weight_kg"].sum())
        d_exp = float(grp["total_trip_expense"].sum())
        drv_perf.append({
            "driver_id": int(did),
            "driver_name": d_info.get("name", f"Driver #{did}"),
            "trip_count": int(len(grp)),
            "delivered_count": deliv,
            "delivery_rate_pct": round((deliv / len(grp)) * 100.0, 1),
            "avg_cost_per_kg": round(d_exp / d_kg, 2) if d_kg > 0 else None,
            "avg_shrinkage_pct": round(float(grp["shrinkage_pct"].mean()), 2),
        })

    # Flag unusual / inefficient trips via robust statistical thresholds
    flagged = []
    valid_ckm = df["cost_per_km"].dropna()
    ckm_med = float(valid_ckm.median()) if not valid_ckm.empty else 0.0
    ckm_mad = float(np.median(np.abs(valid_ckm - ckm_med))) if len(valid_ckm) >= 3 else 0.0

    valid_ckg = df["cost_per_kg"].dropna()
    ckg_med = float(valid_ckg.median()) if not valid_ckg.empty else 0.0

    for _, row in df.iterrows():
        reasons = []
        if pd.notna(row["cost_per_km"]) and ckm_med > 0:
            threshold = max(ckm_med * 1.45, ckm_med + 2.2 * (1.4826 * ckm_mad))
            if float(row["cost_per_km"]) > threshold:
                reasons.append(f"Cost/km (INR {row['cost_per_km']:.1f}/km) exceeds fleet median (INR {ckm_med:.1f}/km).")
        if pd.notna(row["cost_per_kg"]) and ckg_med > 0 and float(row["cost_per_kg"]) > ckg_med * 1.6:
            reasons.append(f"High cost/kg (INR {row['cost_per_kg']:.2f}/kg vs median INR {ckg_med:.2f}/kg) — possible under-utilized load.")
        if float(row["shrinkage_pct"]) > 3.5:
            reasons.append(f"High transit weight loss ({row['shrinkage_pct']:.1f}% between loading and unloading).")
        if float(row["maintenance_expense"]) > float(row["fuel_expense"]) and float(row["maintenance_expense"]) > 1500:
            reasons.append(f"En-route maintenance (INR {row['maintenance_expense']:,.0f}) exceeded fuel expense.")

        if reasons:
            flagged.append({
                "trip_id": int(row["id"]),
                "trip_code": row["trip_code"],
                "trip_date": row["trip_date"].strftime("%Y-%m-%d"),
                "route": f"{row['pickup_location']} → {row['delivery_location']}",
                "vehicle_reg": row["vehicle_reg"],
                "driver_name": row["driver_name"],
                "total_trip_expense": round(float(row["total_trip_expense"]), 2),
                "cost_per_kg": round(float(row["cost_per_kg"]), 2) if pd.notna(row["cost_per_kg"]) else None,
                "cost_per_km": round(float(row["cost_per_km"]), 2) if pd.notna(row["cost_per_km"]) else None,
                "reasons": reasons,
            })

    # AI Cost Optimisation Suggestions (Load Consolidation + Vehicle Efficiency)
    optimizations = []
    underloaded = []
    for _, row in df.iterrows():
        v_info = vehicles.get(int(row["vehicle_id"]), {})
        cap = float(v_info.get("capacity_kg") or 0)
        load_kg = float(row["loading_weight_kg"])
        if cap > 0 and 0 < load_kg < cap * 0.55:
            util = round((load_kg / cap) * 100.0, 1)
            est_saving = round(float(row["total_trip_expense"]) * 0.28, 2)
            underloaded.append({
                "trip_code": row["trip_code"],
                "vehicle_reg": row["vehicle_reg"],
                "utilization_pct": util,
                "load_kg": load_kg,
                "capacity_kg": cap,
                "est_saving": est_saving,
            })

    if underloaded:
        total_cons_saving = round(sum(u["est_saving"] for u in underloaded), 2)
        optimizations.append({
            "type": "load_consolidation",
            "title": f"Consolidate {len(underloaded)} Under-Loaded Trip(s) (<55% Capacity)",
            "estimated_savings_inr": total_cons_saving,
            "reason": (
                f"{len(underloaded)} trip(s) carried less than 55% of vehicle capacity "
                f"(e.g. {underloaded[0]['trip_code']} at {underloaded[0]['utilization_pct']}%). "
                f"Assigning a smaller Pickup/Mini-Lorry or consolidating dispatches can save ~INR {total_cons_saving:,.2f}."
            ),
            "affected_trips": underloaded[:5],
        })

    # Compare vehicles with valid cost/kg to suggest routing best-efficiency vehicle
    v_with_ckg = [v for v in veh_perf if v["avg_cost_per_kg"] is not None and v["trip_count"] >= 1]
    if len(v_with_ckg) >= 2:
        best_v = min(v_with_ckg, key=lambda x: x["avg_cost_per_kg"])
        worst_v = max(v_with_ckg, key=lambda x: x["avg_cost_per_kg"])
        if worst_v["avg_cost_per_kg"] > best_v["avg_cost_per_kg"] * 1.25:
            potential_save = round((worst_v["avg_cost_per_kg"] - best_v["avg_cost_per_kg"]) * worst_v["total_weight_kg"] * 0.5, 2)
            optimizations.append({
                "type": "fleet_allocation",
                "title": f"Shift High-Tonnage Routes from {worst_v['registration_number']} to {best_v['registration_number']}",
                "estimated_savings_inr": potential_save,
                "reason": (
                    f"{best_v['registration_number']} achieves INR {best_v['avg_cost_per_kg']:.2f}/kg vs "
                    f"{worst_v['registration_number']} at INR {worst_v['avg_cost_per_kg']:.2f}/kg. "
                    f"Rebalancing 50% of load volume yields ~INR {potential_save:,.2f} savings."
                ),
            })

    return {
        "status": "analyzed",
        "summary": {
            "total_trips": total_trips,
            "delivered_trips": delivered_count,
            "delivery_completion_rate": round((delivered_count / total_trips) * 100.0, 1),
            "avg_cost_per_trip": avg_cost_trip,
            "avg_cost_per_kg": avg_cost_kg,
            "total_fuel_expense": round(float(df["fuel_expense"].sum()), 2),
            "total_toll_expense": round(float(df["toll_expense"].sum()), 2),
            "total_maintenance_expense": round(float(df["maintenance_expense"].sum()) + sum(e["amount"] for e in direct_maint_exp), 2),
            "total_trip_expense": round(total_trip_exp, 2),
            "estimated_optimization_savings": round(sum(o["estimated_savings_inr"] for o in optimizations), 2),
        },
        "vehicle_performance": sorted(veh_perf, key=lambda x: x["total_cost"], reverse=True),
        "driver_performance": sorted(drv_perf, key=lambda x: x["trip_count"], reverse=True),
        "unusual_or_inefficient_trips": flagged,
        "cost_optimizations": optimizations,
        "maintenance_alerts": [v for v in vehicles.values() if v["maintenance_due"]],
    }
