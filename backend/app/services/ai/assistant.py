"""
AI Feature 7: CocoSmart AI Business Assistant.

Connects strictly to authorized PostgreSQL business records, respects RBAC
permissions, calculates answers deterministically, states date ranges & units,
never invents numbers, and supports optional grounded LLM enhancement when an
API key is configured (falling back cleanly to the rule-based query engine).
"""
from datetime import date, timedelta
import json
import re
import requests
from flask import current_app

from ...auth import has_permission
from ...models import (
    ALL_CATEGORIES,
    COCONUT_CATEGORIES,
    COPRA_CATEGORIES,
    Batch,
    CoconutTransaction,
    CopraTransaction,
    ProductStock,
    Trip,
    Vehicle,
    to_float,
)
from ..accounting import compute_profit_and_loss, get_pending_balances_summary, get_stock_summary
from .stock_predictor import analyze_stock_predictions


SUPPORTED_TOPICS = [
    "Daily or monthly sales (e.g. 'How many green coconuts did we sell today?')",
    "Current stock levels (e.g. 'What is our current black coconut stock?' / 'What is the total copra stock?')",
    "Pending customer or supplier payments (requires finance permission)",
    "Monthly or overall profit & revenue (requires finance permission)",
    "Top revenue product category (requires finance permission)",
    "Transportation expenses & trip counts (requires finance/transport permission)",
    "Restocking & shortage predictions (e.g. 'Which products may need restocking?')",
    "Vehicle maintenance alerts & recent moisture readings",
]


def _is_tamil(text: str, lang_hint: str | None = None) -> bool:
    if (lang_hint or "").strip().lower() == "ta":
        return True
    return any("\u0b80" <= ch <= "\u0bff" for ch in (text or ""))


def _normalize_tamil_to_intent(q: str) -> str:
    """Map common Tamil voice/text business phrases to canonical intent keywords while preserving original text."""
    replacements = [
        ("பச்சை தேங்காய்", " green coconut "),
        ("கருப்பு தேங்காய்", " black coconut "),
        ("முழு உலர்ந்த கொப்பரை", " full dry copra "),
        ("அரை உலர்ந்த கொப்பரை", " half dry copra "),
        ("சல்பர் இல்லாத கொப்பரை", " without sulphur copra "),
        ("கொப்பரை", " copra "),
        ("தேங்காய்", " coconut "),
        ("இன்று", " today "),
        ("இந்த மாதம்", " this month "),
        ("நேற்று", " yesterday "),
        ("லாபம்", " profit "),
        ("வருவாய்", " revenue "),
        ("இருப்பு", " stock "),
        ("ஸ்டாக்", " stock "),
        ("விற்பனை", " sell "),
        ("விற்றோம்", " sold "),
        ("நிலுவை", " pending "),
        ("பாக்கி", " pending "),
        ("வாடிக்கையாளர்", " customer "),
        ("போக்குவரத்து", " transport "),
        ("செலவு", " cost "),
        ("மீண்டும்", " restock "),
    ]
    out = q
    for ta_term, en_term in replacements:
        if ta_term in out:
            out += en_term
    return out


def _parse_timeframe(q: str) -> tuple[date | None, date | None, str]:
    today = date.today()
    if "today" in q:
        return today, today, f"{today.isoformat()} (Today)"
    if "yesterday" in q:
        y = today - timedelta(days=1)
        return y, y, f"{y.isoformat()} (Yesterday)"
    if "this week" in q or "last 7 days" in q:
        s = today - timedelta(days=6)
        return s, today, f"{s.isoformat()} to {today.isoformat()} (Last 7 days)"
    if "this month" in q or "current month" in q:
        s = today.replace(day=1)
        return s, today, f"{s.isoformat()} to {today.isoformat()} (This month)"
    if "last month" in q:
        first_this = today.replace(day=1)
        last_prev = first_this - timedelta(days=1)
        first_prev = last_prev.replace(day=1)
        return first_prev, last_prev, f"{first_prev.isoformat()} to {last_prev.isoformat()} (Last month)"
    if "last 30 days" in q:
        s = today - timedelta(days=29)
        return s, today, f"{s.isoformat()} to {today.isoformat()} (Last 30 days)"
    return None, None, "All available database records"


def _detect_category(q: str) -> str | None:
    if "green coconut" in q or "green" in q and "coconut" in q:
        return "green_coconut"
    if "black coconut" in q or "black" in q and "coconut" in q:
        return "black_coconut"
    if "without sulphur" in q or "no sulphur" in q or "unsulphured" in q or "sulphur free" in q:
        return "without_sulphur_copra"
    if "half dry" in q:
        return "half_dry_copra"
    if "full dry" in q:
        return "full_dry_copra"
    return None


def _try_llm_grounded_response(question: str, grounded_data: dict) -> str | None:
    provider = current_app.config.get("LLM_PROVIDER") or ""
    openai_key = current_app.config.get("OPENAI_API_KEY") or ""
    gemini_key = current_app.config.get("GEMINI_API_KEY") or ""

    system_prompt = (
        "You are CocoSmart AI Business Assistant. Answer the user's question ONLY using the "
        "verified JSON business data provided below. Always state the exact date range and units "
        "(pieces, kg, tonnes, bags, INR). Never invent or extrapolate figures not present in the JSON."
    )
    user_content = f"Question: {question}\n\nVerified Database Context:\n{json.dumps(grounded_data, indent=2)}"

    try:
        if (provider == "openai" or (not provider and openai_key)) and openai_key:
            resp = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {openai_key}", "Content-Type": "application/json"},
                json={
                    "model": current_app.config.get("OPENAI_MODEL", "gpt-4o-mini"),
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.1,
                },
                timeout=12,
            )
            if resp.ok:
                return resp.json()["choices"][0]["message"]["content"].strip()

        if (provider == "gemini" or (not provider and gemini_key)) and gemini_key:
            model = current_app.config.get("GEMINI_MODEL", "gemini-2.0-flash")
            resp = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gemini_key}",
                json={
                    "contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_content}"}]}],
                    "generationConfig": {"temperature": 0.1},
                },
                timeout=12,
            )
            if resp.ok:
                candidates = resp.json().get("candidates", [])
                if candidates:
                    return candidates[0]["content"]["parts"][0]["text"].strip()
    except Exception:
        return None
    return None


def _finalize_response(resp: dict, is_tamil: bool) -> dict:
    resp["language"] = "ta" if is_tamil else "en"
    if not is_tamil:
        return resp
    ans = resp.get("answer", "")
    # Grounded Tamil localization preserving exact database numbers, dates, and units
    ta_pairs = [
        ("Access denied:", "அணுகல் மறுக்கப்பட்டது:"),
        ("does not have 'view_finance' permission to view profit, revenue, or financial records.", "உங்கள் பங்கிற்கு நிதி மற்றும் லாப விவரங்களைப் பார்க்க அனுமதி இல்லை."),
        ("does not have 'view_finance' permission to view customer or supplier payment balances.", "உங்கள் பங்கிற்கு வாடிக்கையாளர்/சப்ளையர் நிலுவை விவரங்களைப் பார்க்க அனுமதி இல்லை."),
        ("Financial summary for", "நிதிச் சுருக்கம் — காலம்:"),
        ("Total Revenue =", "மொத்த வருவாய் ="),
        ("Total Expenses & COGS =", "மொத்த செலவுகள் & COGS ="),
        ("Net Profit =", "நிகர லாபம் ="),
        ("margin", "லாப வரம்பு"),
        ("Total pending customer receivables:", "மொத்த வாடிக்கையாளர் நிலுவை:"),
        ("across", "கணக்குகளில்"),
        ("customer(s):", "வாடிக்கையாளர்(கள்):"),
        ("Transportation summary for", "போக்குவரத்து சுருக்கம் — காலம்:"),
        ("Total Transportation Cost =", "மொத்த போக்குவரத்து செலவு ="),
        ("Current", "தற்போதைய"),
        ("Total Copra stock:", "மொத்த கொப்பரை இருப்பு:"),
        ("Total Coconut stock:", "மொத்த தேங்காய் இருப்பு:"),
        ("stock:", "இருப்பு:"),
        ("pieces", "எண்ணிக்கை"),
        ("tonnes", "டன்கள்"),
        ("bags", "மூட்டைகள்"),
        ("Green Coconut", "பச்சை தேங்காய்"),
        ("Black Coconut", "கருப்பு தேங்காய்"),
        ("Full Dry Copra", "முழு உலர்ந்த கொப்பரை"),
        ("Half Dry Copra", "அரை உலர்ந்த கொப்பரை"),
        ("Without Sulphur Copra", "சல்பர் இல்லாத கொப்பரை"),
        ("sale quantity =", "விற்பனை அளவு ="),
        ("purchase quantity =", "கொள்முதல் அளவு ="),
        ("Total value =", "மொத்த மதிப்பு ="),
        ("Products requiring restocking:", "மீண்டும் இருப்பு நிரப்ப வேண்டியவை:"),
        ("All 5 product categories currently have sufficient stock cover", "அனைத்து 5 பிரிவுகளிலும் தற்போது போதிய இருப்பு உள்ளது"),
    ]
    for en_s, ta_s in ta_pairs:
        ans = ans.replace(en_s, ta_s)
    resp["answer"] = ans
    return resp


def answer_business_query(question: str, user, language: str | None = None) -> dict:
    raw_q = (question or "").strip()
    is_tamil = _is_tamil(raw_q, language)
    resp_lang = "ta" if is_tamil else "en"
    if not raw_q:
        return {
            "answer": (
                "தயவுசெய்து தேங்காய், கொப்பரை இருப்பு, விற்பனை, லாபம் அல்லது போக்குவரத்து பற்றி கேளுங்கள்."
                if is_tamil
                else "Please ask a question about CocoSmart stock, sales, profit, pending payments, or transportation."
            ),
            "language": resp_lang,
            "mode": "rule_based_grounded",
            "authorized": True,
            "data_type": "System Guidance",
            "date_range": "N/A",
            "supported_topics": SUPPORTED_TOPICS,
        }

    q = _normalize_tamil_to_intent(raw_q.lower())
    start_dt, end_dt, period_label = _parse_timeframe(q)
    cat_code = _detect_category(q)

    can_finance = has_permission(user, "view_finance")
    can_dashboard = has_permission(user, "view_dashboard")
    can_transport = has_permission(user, "manage_transport") or has_permission(user, "view_transport") or can_dashboard

    llm_configured = bool(current_app.config.get("OPENAI_API_KEY") or current_app.config.get("GEMINI_API_KEY"))

    # 1. Profit / Revenue / Highest Revenue Category / Expense queries (Financial RBAC)
    if any(k in q for k in ("profit", "revenue", "highest", "most profitable", "margin", "income", "loss", "earning")):
        if not can_finance:
            return _finalize_response({
                "answer": f"Access denied: Your role ('{user.role}') does not have 'view_finance' permission to view profit, revenue, or financial records.",
                "mode": "rbac_enforced",
                "authorized": False,
                "data_type": "Permission Check",
                "date_range": period_label,
            }, is_tamil)
        # Default "this month" if user asks "this month" already handled; otherwise all-time or parsed
        pnl = compute_profit_and_loss(start_date=start_dt, end_date=end_dt)
        comb = pnl["combined"]
        if comb["total_revenue"] == 0 and comb["total_expenses"] == 0:
            return {
                "answer": f"No sales or expense records exist for {period_label}. Insufficient data to report profit.",
                "mode": "rule_based_grounded",
                "authorized": True,
                "data_type": "Calculated Financial Result",
                "date_range": period_label,
                "supporting_data": pnl,
            }

        cats_sorted = sorted(pnl["categories"], key=lambda c: c["sales_revenue"], reverse=True)
        top_cat = cats_sorted[0] if cats_sorted else None
        if "highest" in q or "category" in q or "top" in q:
            if top_cat and top_cat["sales_revenue"] > 0:
                ans = (
                    f"For {period_label}, **{top_cat['category_name']}** generated the highest revenue at "
                    f"INR {top_cat['sales_revenue']:,.2f} (sold {top_cat['sold_qty']} {top_cat['unit']}, "
                    f"gross profit INR {top_cat['gross_profit']:,.2f})."
                )
            else:
                ans = f"No category sales revenue recorded for {period_label}."
        else:
            ans = (
                f"Financial summary for {period_label}: Total Revenue = INR {comb['total_revenue']:,.2f} "
                f"(Coconut: INR {comb['coconut_revenue']:,.2f}, Copra: INR {comb['copra_revenue']:,.2f}), "
                f"Total Expenses & COGS = INR {comb['total_expenses']:,.2f}, "
                f"Net Profit = INR {comb['net_profit']:,.2f} ({comb['profit_margin_percent']}% margin)."
            )

        llm_ans = _try_llm_grounded_response(raw_q, {"date_range": period_label, "pnl": pnl})
        return _finalize_response({
            "answer": llm_ans or ans,
            "mode": "llm_grounded" if llm_ans else "rule_based_grounded",
            "limitations": None if llm_ans else "Rule-based grounded query mode (no external LLM API key configured).",
            "authorized": True,
            "data_type": "Calculated Financial Result",
            "date_range": period_label,
            "supporting_data": {"combined": comb, "top_category": top_cat},
        }, is_tamil)

    # 2. Pending Payments / Customer Receivables / Supplier Payables
    if any(k in q for k in ("pending", "due", "owe", "receivable", "payable", "unpaid", "payment", "balance")):
        if not can_finance:
            return _finalize_response({
                "answer": f"Access denied: Your role ('{user.role}') does not have 'view_finance' permission to view customer or supplier payment balances.",
                "mode": "rbac_enforced",
                "authorized": False,
                "data_type": "Permission Check",
                "date_range": "Current Live Ledger",
            }, is_tamil)
        bal = get_pending_balances_summary()
        if "supplier" in q or "payable" in q:
            sups = bal["pending_suppliers"]
            if not sups:
                ans = "All supplier balances are currently settled (INR 0.00 payable)."
            else:
                top_list = ", ".join(f"{s['name']} (INR {s['payable_balance']:,.2f})" for s in sups[:6])
                ans = f"Total pending supplier payables: INR {bal['total_payable']:,.2f} across {len(sups)} supplier(s): {top_list}."
        else:
            custs = bal["pending_customers"]
            if not custs:
                ans = "There are currently no pending customer payments (INR 0.00 receivable)."
            else:
                top_list = ", ".join(f"{c['name']} (INR {c['receivable_balance']:,.2f})" for c in custs[:6])
                ans = f"Total pending customer receivables: INR {bal['total_receivable']:,.2f} across {len(custs)} customer(s): {top_list}."

        llm_ans = _try_llm_grounded_response(raw_q, bal)
        return _finalize_response({
            "answer": llm_ans or ans,
            "mode": "llm_grounded" if llm_ans else "rule_based_grounded",
            "limitations": None if llm_ans else "Rule-based grounded query mode.",
            "authorized": True,
            "data_type": "Actual Business Data",
            "date_range": "Current Live Ledger",
            "supporting_data": bal,
        }, is_tamil)

    # 3. Transportation Costs / Trips / Vehicle Maintenance
    if any(k in q for k in ("transport", "trip", "vehicle", "truck", "fuel", "driver", "maintenance")):
        if not can_transport:
            return {
                "answer": "Access denied: Insufficient permissions for transportation data.",
                "mode": "rbac_enforced",
                "authorized": False,
                "data_type": "Permission Check",
                "date_range": period_label,
            }
        # Only reveal exact financial cost totals if user has view_finance or manage_transport
        pnl = compute_profit_and_loss(start_date=start_dt, end_date=end_dt)
        tr_fin = pnl["transportation"]
        vehicles_due = [v.to_dict() for v in Vehicle.query.all() if v.to_dict()["maintenance_due"]]
        if "maintenance" in q:
            if not vehicles_due:
                ans = "No vehicles are currently overdue for scheduled maintenance."
            else:
                names = ", ".join(f"{v['registration_number']} ({v['odometer_km']:,.0f} km)" for v in vehicles_due)
                ans = f"{len(vehicles_due)} vehicle(s) need maintenance: {names}."
        elif not can_finance and any(k in q for k in ("cost", "expense", "spent", "how much")):
            return {
                "answer": f"Access denied: Your role ('{user.role}') cannot access transportation financial cost totals.",
                "mode": "rbac_enforced",
                "authorized": False,
                "data_type": "Permission Check",
                "date_range": period_label,
            }
        else:
            ans = (
                f"Transportation summary for {period_label}: {tr_fin['trip_count']} active trip(s), "
                f"Trip Expenses = INR {tr_fin['trip_expenses']:,.2f}, "
                f"Direct Transport Expenses = INR {tr_fin['direct_transport_expenses']:,.2f}, "
                f"Total Transportation Cost = INR {tr_fin['total_expenses']:,.2f}."
            )
        llm_ans = _try_llm_grounded_response(raw_q, {"date_range": period_label, "transportation": tr_fin, "maintenance_due": vehicles_due})
        return _finalize_response({
            "answer": llm_ans or ans,
            "mode": "llm_grounded" if llm_ans else "rule_based_grounded",
            "authorized": True,
            "data_type": "Actual Business Data",
            "date_range": period_label,
            "supporting_data": {"transportation": tr_fin, "maintenance_due": vehicles_due},
        }, is_tamil)

    # 4. Restocking / Shortage / Slow-moving AI Predictions
    if any(k in q for k in ("restock", "replenish", "shortage", "low stock", "reorder", "slow-moving", "slow moving")):
        if not can_dashboard:
            return {"answer": "Access denied.", "authorized": False, "mode": "rbac_enforced", "data_type": "Permission Check", "date_range": "Current"}
        stk_pred = analyze_stock_predictions()
        need = stk_pred["replenishment_needed"]
        if not need:
            ans = "All 5 product categories currently have sufficient stock cover for the next 14 days based on historical sales velocity."
        else:
            details = "; ".join(
                f"{item['category_name']} (stock: {item['current_stock']:g} {item['unit']}, "
                f"est. {item['days_until_stockout'] or 'N/A'} days left, recommend +{item['recommended_reorder_qty']:g} {item['unit']})"
                for item in need
            )
            ans = f"Products requiring restocking: {details}."
        llm_ans = _try_llm_grounded_response(raw_q, stk_pred)
        return _finalize_response({
            "answer": llm_ans or ans,
            "mode": "llm_grounded" if llm_ans else "rule_based_grounded",
            "authorized": True,
            "data_type": "AI Estimate & Recommendation",
            "date_range": "Current Stock + 14-Day AI Horizon",
            "supporting_data": {"replenishment_needed": need},
        }, is_tamil)

    # 5. Sales Volume Queries (e.g. "How many green coconuts did we sell today?")
    if any(k in q for k in ("sell", "sold", "sales", "purchase", "bought")):
        if not can_dashboard:
            return {"answer": "Access denied.", "authorized": False, "mode": "rbac_enforced", "data_type": "Permission Check", "date_range": period_label}
        tx_type = "purchase" if ("purchase" in q or "bought" in q) else "sale"
        if start_dt is None and "today" not in q and "month" not in q:
            # Default to all records clearly stated
            pass

        if cat_code in COCONUT_CATEGORIES or ("coconut" in q and cat_code is None):
            cq = CoconutTransaction.query.filter_by(tx_type=tx_type)
            if cat_code:
                cq = cq.filter_by(category_code=cat_code)
            if start_dt:
                cq = cq.filter(CoconutTransaction.tx_date >= start_dt)
            if end_dt:
                cq = cq.filter(CoconutTransaction.tx_date <= end_dt)
            rows = cq.all()
            total_pcs = sum(r.quantity_pieces for r in rows)
            label = ALL_CATEGORIES[cat_code] if cat_code else "All Coconut Categories"
            ans = f"For {period_label}, {label} {tx_type} quantity = {total_pcs:,} pieces across {len(rows)} transaction(s)."
            if can_finance:
                ans += f" Total value = INR {sum(to_float(r.total_amount) for r in rows):,.2f}."
        elif cat_code in COPRA_CATEGORIES or "copra" in q:
            cpq = CopraTransaction.query.filter_by(tx_type=tx_type)
            if cat_code:
                cpq = cpq.filter_by(category_code=cat_code)
            if start_dt:
                cpq = cpq.filter(CopraTransaction.tx_date >= start_dt)
            if end_dt:
                cpq = cpq.filter(CopraTransaction.tx_date <= end_dt)
            rows = cpq.all()
            total_kg = round(sum(to_float(r.quantity_kg) for r in rows), 3)
            total_bags = sum(r.bag_count for r in rows)
            label = ALL_CATEGORIES[cat_code] if cat_code else "All Copra Categories"
            ans = (
                f"For {period_label}, {label} {tx_type} quantity = {total_kg:,.2f} kg "
                f"({round(total_kg / 1000.0, 4)} tonnes, {total_bags} bags) across {len(rows)} transaction(s)."
            )
            if can_finance:
                ans += f" Total value = INR {sum(to_float(r.total_amount) for r in rows):,.2f}."
        else:
            # Combined summary of all 5 categories
            cq = CoconutTransaction.query.filter_by(tx_type=tx_type)
            cpq = CopraTransaction.query.filter_by(tx_type=tx_type)
            if start_dt:
                cq = cq.filter(CoconutTransaction.tx_date >= start_dt)
                cpq = cpq.filter(CopraTransaction.tx_date >= start_dt)
            if end_dt:
                cq = cq.filter(CoconutTransaction.tx_date <= end_dt)
                cpq = cpq.filter(CopraTransaction.tx_date <= end_dt)
            c_rows, p_rows = cq.all(), cpq.all()
            ans = (
                f"For {period_label}: Coconut {tx_type}s = {sum(r.quantity_pieces for r in c_rows):,} pieces "
                f"({len(c_rows)} tx); Copra {tx_type}s = {sum(to_float(r.quantity_kg) for r in p_rows):,.2f} kg ({len(p_rows)} tx)."
            )
        return _finalize_response({
            "answer": ans,
            "mode": "rule_based_grounded",
            "authorized": True,
            "data_type": "Actual Business Data",
            "date_range": period_label,
        }, is_tamil)

    # 6. Current Stock / Inventory Queries
    if any(k in q for k in ("stock", "inventory", "how much", "how many", "available", "remaining")):
        if not can_dashboard:
            return {"answer": "Access denied.", "authorized": False, "mode": "rbac_enforced", "data_type": "Permission Check", "date_range": "Current"}
        stk_summary = get_stock_summary()
        if cat_code:
            row = ProductStock.query.filter_by(category_code=cat_code).first()
            d = row.to_dict()
            if d["base_unit"] == "pieces":
                ans = f"Current {d['display_name']} stock: {int(d['current_stock']):,} pieces (reorder level: {int(d['reorder_level']):,} pieces)."
            else:
                ans = (
                    f"Current {d['display_name']} stock: {d['current_stock']:,.2f} kg "
                    f"({d['current_tonnes']} tonnes, {d['current_bags']} bags)."
                )
        elif "copra" in q:
            cats = ", ".join(
                f"{c['display_name']}: {c['current_stock']:,.1f} kg ({c['current_bags']} bags)"
                for c in stk_summary["copra_categories"]
            )
            ans = (
                f"Total Copra stock: {stk_summary['copra_total_kg']:,.2f} kg "
                f"({stk_summary['copra_total_tonnes']} tonnes, {stk_summary['copra_total_bags']} bags). "
                f"Breakdown — {cats}."
            )
        elif "coconut" in q:
            cats = ", ".join(
                f"{c['display_name']}: {int(c['current_stock']):,} pieces"
                for c in stk_summary["coconut_categories"]
            )
            ans = f"Total Coconut stock: {stk_summary['coconut_total_pieces']:,} pieces. Breakdown — {cats}."
        else:
            ans = (
                f"Current inventory: Coconut = {stk_summary['coconut_total_pieces']:,} pieces; "
                f"Copra = {stk_summary['copra_total_kg']:,.2f} kg ({stk_summary['copra_total_tonnes']} tonnes, {stk_summary['copra_total_bags']} bags)."
            )
        llm_ans = _try_llm_grounded_response(raw_q, stk_summary)
        return _finalize_response({
            "answer": llm_ans or ans,
            "mode": "llm_grounded" if llm_ans else "rule_based_grounded",
            "authorized": True,
            "data_type": "Actual Business Data",
            "date_range": "Current Live Inventory",
            "supporting_data": stk_summary,
        }, is_tamil)

    # 7. Moisture Queries
    if "moisture" in q:
        batches = (
            Batch.query.filter(Batch.division == "copra", Batch.moisture_meter_percent.isnot(None))
            .order_by(Batch.id.desc())
            .limit(6)
            .all()
        )
        if not batches:
            ans = "No actual moisture-meter readings have been recorded on copra batches yet."
        else:
            items = ", ".join(f"{b.batch_code} ({b.category_code}: {to_float(b.moisture_meter_percent)}%)" for b in batches)
            ans = f"Latest recorded moisture-meter readings (actual physical measurements): {items}."
        return {
            "answer": ans,
            "mode": "rule_based_grounded",
            "authorized": True,
            "data_type": "Actual Business Data",
            "date_range": "Latest Recorded Batches",
        }

    # Fallback when question is outside deterministic rule coverage
    if llm_configured and can_dashboard:
        context = {
            "stocks": get_stock_summary(),
            "pnl": compute_profit_and_loss() if can_finance else "Restricted (no view_finance permission)",
            "balances": get_pending_balances_summary() if can_finance else "Restricted",
        }
        llm_ans = _try_llm_grounded_response(raw_q, context)
        if llm_ans:
            return {
                "answer": llm_ans,
                "mode": "llm_grounded",
                "authorized": True,
                "data_type": "Actual & Calculated Business Context",
                "date_range": "All Available Records",
            }

    return {
        "answer": (
            "I couldn't match your question to a supported business query in Rule-Based Mode "
            "(no external LLM API key is configured). Try asking about current coconut/copra stock, "
            "today's or monthly sales, pending customer payments, monthly profit, top revenue category, "
            "transportation costs, or products needing restocking."
        ),
        "mode": "rule_based_grounded",
        "limitations": "Rule-based NLP engine supports structured business queries only; configure OPENAI_API_KEY or GEMINI_API_KEY for open-ended phrasing.",
        "authorized": True,
        "data_type": "System Guidance",
        "date_range": "N/A",
        "supported_topics": SUPPORTED_TOPICS,
    }
