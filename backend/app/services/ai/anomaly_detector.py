"""
Feature 12: AI Anomaly Detection for:
1. Unusual Expenses (IsolationForest + Robust MAD Z-score on Expenses & Trips)
2. Stock Discrepancies (Ledger vs ProductStock reconciliation, Batch drift, Transit weight loss)
3. Duplicate Transactions (Same party, category, quantity, amount within 0-1 days; duplicate expenses & payments)
"""
from collections import defaultdict
import numpy as np
from sklearn.ensemble import IsolationForest

from ...models import (
    ALL_CATEGORIES,
    AnomalyResolution,
    Batch,
    CoconutTransaction,
    CopraTransaction,
    Expense,
    Payment,
    ProductStock,
    StockMovement,
    Trip,
    to_float,
)


def detect_all_anomalies(include_resolved: bool = True) -> dict:
    resolutions = {
        r.anomaly_key: r.to_dict()
        for r in AnomalyResolution.query.all()
    }

    expense_anomalies = []
    stock_discrepancies = []
    duplicate_transactions = []

    # 1. UNUSUAL EXPENSES (IsolationForest + Robust MAD Z-score)
    expenses = Expense.query.order_by(Expense.expense_date.desc()).all()
    if len(expenses) >= 5:
        amounts = np.array([to_float(e.amount) for e in expenses], dtype=float)
        med = float(np.median(amounts))
        mad = float(np.median(np.abs(amounts - med))) or float(np.std(amounts)) or 1.0
        iso = IsolationForest(contamination=0.12, random_state=42)
        preds = iso.fit_predict(amounts.reshape(-1, 1))

        for idx, e in enumerate(expenses):
            amt = to_float(e.amount)
            z = (amt - med) / (1.4826 * mad if mad > 0 else 1.0)
            if preds[idx] == -1 and z >= 2.0:
                key = f"exp:{e.id}"
                conf = min(98.0, round(60.0 + z * 6.5, 1))
                expense_anomalies.append({
                    "anomaly_key": key,
                    "anomaly_type": "expense",
                    "severity": "high" if z >= 4.0 else "medium",
                    "confidence_percent": conf,
                    "title": f"Unusual {e.division.title()} Expense ({e.category})",
                    "date": e.expense_date.isoformat(),
                    "amount": amt,
                    "reason": f"'{e.description}' (INR {amt:,.2f}) is {z:.1f}x MAD above typical expense median (INR {med:,.2f}).",
                    "entity": {"type": "expense", "id": e.id, "division": e.division, "category": e.category},
                })

    # Also detect unusual trip expenses (cost per km / maintenance spikes)
    trips = Trip.query.filter(Trip.delivery_status != "cancelled").all()
    trips_with_dist = [t for t in trips if to_float(t.distance_km) > 0 and to_float(t.total_trip_expense) > 0]
    if len(trips_with_dist) >= 4:
        cpkm = np.array([to_float(t.total_trip_expense) / to_float(t.distance_km) for t in trips_with_dist], dtype=float)
        med_k = float(np.median(cpkm))
        mad_k = float(np.median(np.abs(cpkm - med_k))) or float(np.std(cpkm)) or 1.0
        for idx, tr in enumerate(trips_with_dist):
            z = (float(cpkm[idx]) - med_k) / (1.4826 * mad_k if mad_k > 0 else 1.0)
            if z >= 2.2 or float(cpkm[idx]) > med_k * 1.55:
                key = f"trip_exp:{tr.id}"
                expense_anomalies.append({
                    "anomaly_key": key,
                    "anomaly_type": "expense",
                    "severity": "high" if z >= 3.5 else "medium",
                    "confidence_percent": min(96.0, round(62.0 + max(z, 1.5) * 6.0, 1)),
                    "title": f"Unusual Trip Cost on {tr.trip_code}",
                    "date": tr.trip_date.isoformat(),
                    "amount": to_float(tr.total_trip_expense),
                    "reason": f"Trip cost INR {cpkm[idx]:.1f}/km (total INR {to_float(tr.total_trip_expense):,.2f}) vs fleet median INR {med_k:.1f}/km.",
                    "entity": {"type": "trip", "id": tr.id, "trip_code": tr.trip_code},
                })

    # 2. STOCK DISCREPANCIES
    # 2a. Reconcile ProductStock.current_stock vs SUM(StockMovement.quantity_delta)
    stocks = ProductStock.query.all()
    for stk in stocks:
        movements = StockMovement.query.filter_by(category_code=stk.category_code).all()
        ledger_sum = round(sum(to_float(m.quantity_delta) for m in movements), 3)
        cur = round(to_float(stk.current_stock), 3)
        diff = round(cur - ledger_sum, 3)
        if abs(diff) > 0.05:
            key = f"stk_ledger:{stk.category_code}"
            stock_discrepancies.append({
                "anomaly_key": key,
                "anomaly_type": "stock_discrepancy",
                "severity": "high",
                "confidence_percent": 99.0,
                "title": f"Stock Ledger Mismatch: {stk.display_name}",
                "date": stk.updated_at.date().isoformat() if stk.updated_at else None,
                "reason": f"Current stock ({cur:g} {stk.base_unit}) differs from movement ledger sum ({ledger_sum:g} {stk.base_unit}) by {diff:+g} {stk.base_unit}.",
                "entity": {"type": "product_stock", "category_code": stk.category_code, "diff": diff},
            })

        # 2b. Reconcile transaction net (purchases - sales) vs current_stock
        if stk.division == "coconut":
            txs = CoconutTransaction.query.filter_by(category_code=stk.category_code).all()
            net_tx = sum(t.quantity_pieces if t.tx_type == "purchase" else -t.quantity_pieces for t in txs)
        else:
            txs = CopraTransaction.query.filter_by(category_code=stk.category_code).all()
            net_tx = round(sum(to_float(t.quantity_kg) if t.tx_type == "purchase" else -to_float(t.quantity_kg) for t in txs), 3)
        tx_diff = round(cur - float(net_tx), 3)
        if abs(tx_diff) > 0.5 and abs(diff) <= 0.05:
            key = f"stk_tx:{stk.category_code}"
            stock_discrepancies.append({
                "anomaly_key": key,
                "anomaly_type": "stock_discrepancy",
                "severity": "medium",
                "confidence_percent": 95.0,
                "title": f"Transaction vs Stock Drift: {stk.display_name}",
                "date": stk.updated_at.date().isoformat() if stk.updated_at else None,
                "reason": f"Stock ({cur:g} {stk.base_unit}) differs from net Purchases-Sales ({net_tx:g} {stk.base_unit}) by {tx_diff:+g}.",
                "entity": {"type": "product_stock", "category_code": stk.category_code, "diff": tx_diff},
            })

    # 2c. Transit Weight Shrinkage (> 3% loading vs unloading discrepancy)
    for tr in trips:
        load_kg = to_float(tr.loading_weight_kg)
        unload_kg = to_float(tr.unloading_weight_kg)
        if load_kg > 0 and unload_kg > 0:
            loss_kg = round(load_kg - unload_kg, 2)
            loss_pct = (loss_kg / load_kg) * 100.0
            if loss_pct > 3.0 or loss_kg < -10.0:
                key = f"transit_wt:{tr.id}"
                stock_discrepancies.append({
                    "anomaly_key": key,
                    "anomaly_type": "stock_discrepancy",
                    "severity": "high" if loss_pct > 5.0 else "medium",
                    "confidence_percent": 92.0,
                    "title": f"Transit Weight Discrepancy on {tr.trip_code}",
                    "date": tr.trip_date.isoformat(),
                    "reason": f"Loaded {load_kg:g} kg vs unloaded {unload_kg:g} kg ({loss_kg:+g} kg / {loss_pct:.1f}% difference).",
                    "entity": {"type": "trip", "id": tr.id, "trip_code": tr.trip_code},
                })

    # 3. DUPLICATE TRANSACTIONS
    # 3a. Coconut Transactions (same party, category, type, qty, total within <= 1 day)
    coco_all = CoconutTransaction.query.order_by(CoconutTransaction.tx_date.asc(), CoconutTransaction.id.asc()).all()
    coco_groups = defaultdict(list)
    for t in coco_all:
        coco_groups[(t.party_id, t.category_code, t.tx_type, t.quantity_pieces, round(to_float(t.total_amount), 2))].append(t)
    for sig, grp in coco_groups.items():
        for i in range(1, len(grp)):
            prev_t, cur_t = grp[i - 1], grp[i]
            day_gap = abs((cur_t.tx_date - prev_t.tx_date).days)
            if day_gap <= 1:
                key = f"dup_coco:{prev_t.id}:{cur_t.id}"
                duplicate_transactions.append({
                    "anomaly_key": key,
                    "anomaly_type": "duplicate_tx",
                    "severity": "high" if day_gap == 0 else "medium",
                    "confidence_percent": 95.0 if day_gap == 0 else 82.0,
                    "title": f"Potential Duplicate Coconut {cur_t.tx_type.title()}",
                    "date": cur_t.tx_date.isoformat(),
                    "amount": to_float(cur_t.total_amount),
                    "reason": (
                        f"Invoices {prev_t.invoice_number} and {cur_t.invoice_number} have identical party, "
                        f"category ({ALL_CATEGORIES.get(cur_t.category_code)}), qty ({cur_t.quantity_pieces} pcs), "
                        f"and amount (INR {to_float(cur_t.total_amount):,.2f}) within {day_gap} day(s)."
                    ),
                    "entity": {"type": "coconut_transaction", "ids": [prev_t.id, cur_t.id], "invoices": [prev_t.invoice_number, cur_t.invoice_number]},
                })

    # 3b. Copra Transactions
    copra_all = CopraTransaction.query.order_by(CopraTransaction.tx_date.asc(), CopraTransaction.id.asc()).all()
    copra_groups = defaultdict(list)
    for t in copra_all:
        copra_groups[(t.party_id, t.category_code, t.tx_type, round(to_float(t.quantity_kg), 2), round(to_float(t.total_amount), 2))].append(t)
    for sig, grp in copra_groups.items():
        for i in range(1, len(grp)):
            prev_t, cur_t = grp[i - 1], grp[i]
            day_gap = abs((cur_t.tx_date - prev_t.tx_date).days)
            if day_gap <= 1:
                key = f"dup_copra:{prev_t.id}:{cur_t.id}"
                duplicate_transactions.append({
                    "anomaly_key": key,
                    "anomaly_type": "duplicate_tx",
                    "severity": "high" if day_gap == 0 else "medium",
                    "confidence_percent": 95.0 if day_gap == 0 else 82.0,
                    "title": f"Potential Duplicate Copra {cur_t.tx_type.title()}",
                    "date": cur_t.tx_date.isoformat(),
                    "amount": to_float(cur_t.total_amount),
                    "reason": (
                        f"Invoices {prev_t.invoice_number} and {cur_t.invoice_number} have identical party, "
                        f"category ({ALL_CATEGORIES.get(cur_t.category_code)}), weight ({to_float(cur_t.quantity_kg)} kg), "
                        f"and amount (INR {to_float(cur_t.total_amount):,.2f}) within {day_gap} day(s)."
                    ),
                    "entity": {"type": "copra_transaction", "ids": [prev_t.id, cur_t.id], "invoices": [prev_t.invoice_number, cur_t.invoice_number]},
                })

    # 3c. Duplicate Expenses (same date, division, category, amount)
    exp_groups = defaultdict(list)
    for e in expenses:
        exp_groups[(e.expense_date, e.division, e.category, round(to_float(e.amount), 2))].append(e)
    for sig, grp in exp_groups.items():
        if len(grp) > 1:
            ids = [x.id for x in grp]
            key = f"dup_exp:{':'.join(map(str, sorted(ids)))}"
            duplicate_transactions.append({
                "anomaly_key": key,
                "anomaly_type": "duplicate_tx",
                "severity": "high",
                "confidence_percent": 92.0,
                "title": f"Potential Duplicate {grp[0].division.title()} Expense",
                "date": grp[0].expense_date.isoformat(),
                "amount": to_float(grp[0].amount),
                "reason": f"{len(grp)} identical expense entries for '{grp[0].category}' of INR {to_float(grp[0].amount):,.2f} on {grp[0].expense_date.isoformat()}.",
                "entity": {"type": "expense", "ids": ids},
            })

    # 3d. Duplicate Payments (same date, party, direction, amount)
    payments = Payment.query.all()
    pay_groups = defaultdict(list)
    for p in payments:
        pay_groups[(p.payment_date, p.party_id, p.direction, round(to_float(p.amount), 2))].append(p)
    for sig, grp in pay_groups.items():
        if len(grp) > 1:
            ids = [x.id for x in grp]
            key = f"dup_pay:{':'.join(map(str, sorted(ids)))}"
            duplicate_transactions.append({
                "anomaly_key": key,
                "anomaly_type": "duplicate_tx",
                "severity": "high",
                "confidence_percent": 90.0,
                "title": f"Potential Duplicate Payment ({grp[0].direction})",
                "date": grp[0].payment_date.isoformat(),
                "amount": to_float(grp[0].amount),
                "reason": f"{len(grp)} identical payments of INR {to_float(grp[0].amount):,.2f} on {grp[0].payment_date.isoformat()}.",
                "entity": {"type": "payment", "ids": ids},
            })

    all_items = expense_anomalies + stock_discrepancies + duplicate_transactions
    for item in all_items:
        res = resolutions.get(item["anomaly_key"])
        item["status"] = res["status"] if res else "open"
        item["resolution_note"] = res["resolution_note"] if res else None
        item["resolved_at"] = res["resolved_at"] if res else None

    if not include_resolved:
        expense_anomalies = [x for x in expense_anomalies if x["status"] == "open"]
        stock_discrepancies = [x for x in stock_discrepancies if x["status"] == "open"]
        duplicate_transactions = [x for x in duplicate_transactions if x["status"] == "open"]
        all_items = [x for x in all_items if x["status"] == "open"]

    return {
        "summary": {
            "total_anomalies": len(all_items),
            "open_count": sum(1 for x in all_items if x["status"] == "open"),
            "expense_anomaly_count": len(expense_anomalies),
            "stock_discrepancy_count": len(stock_discrepancies),
            "duplicate_tx_count": len(duplicate_transactions),
        },
        "unusual_expenses": expense_anomalies,
        "stock_discrepancies": stock_discrepancies,
        "duplicate_transactions": duplicate_transactions,
    }
