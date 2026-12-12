"""
Feature 5: Customer Payment Reminders & Historical Late-Payment Analysis.
Analyses actual sales invoices, due dates, and payment history per customer.
"""
from datetime import date, timedelta
from ..models import CoconutTransaction, CopraTransaction, Party, Payment, PaymentReminderLog, to_float


def analyze_customer_payments() -> dict:
    today = date.today()
    customers = Party.query.filter(Party.is_active == True, Party.party_type.in_(["customer", "both"])).all()
    payments_by_tx = {}
    for p in Payment.query.filter_by(direction="received_from_customer").all():
        if p.linked_tx_type and p.linked_tx_id:
            payments_by_tx.setdefault((p.linked_tx_type, p.linked_tx_id), []).append(p)

    # Also track general customer payment dates for customers without linked_tx_id
    payments_by_party = {}
    for p in Payment.query.filter_by(direction="received_from_customer").order_by(Payment.payment_date.asc()).all():
        payments_by_party.setdefault(p.party_id, []).append(p)

    customer_profiles = []
    overdue_invoices = []

    for cust in customers:
        credit_days = max(1, int(cust.credit_days or 15))
        coco_sales = CoconutTransaction.query.filter_by(party_id=cust.id, tx_type="sale").all()
        copra_sales = CopraTransaction.query.filter_by(party_id=cust.id, tx_type="sale").all()

        all_sales = [("coconut", t) for t in coco_sales] + [("copra", t) for t in copra_sales]
        if not all_sales and to_float(cust.receivable_balance) <= 0:
            continue

        total_invoices = len(all_sales)
        late_count = 0
        overdue_amt = 0.0
        unpaid_count = 0
        days_to_pay_samples = []
        max_days_overdue = 0

        for div, tx in all_sales:
            due_dt = tx.due_date or (tx.tx_date + timedelta(days=credit_days))
            pending = round(max(0.0, to_float(tx.total_amount) - to_float(tx.paid_amount)), 2)

            linked_pays = payments_by_tx.get((div, tx.id), [])
            if linked_pays:
                last_pay_dt = max(p.payment_date for p in linked_pays)
                days_taken = max(0, (last_pay_dt - tx.tx_date).days)
                days_to_pay_samples.append(days_taken)
                if last_pay_dt > due_dt:
                    late_count += 1
            elif tx.payment_status == "paid":
                # Paid at invoice time
                days_to_pay_samples.append(0)

            if pending > 0.01:
                unpaid_count += 1
                days_past_due = (today - due_dt).days
                if days_past_due > 0:
                    late_count += 1 if not linked_pays else 0
                    overdue_amt += pending
                    max_days_overdue = max(max_days_overdue, days_past_due)
                    overdue_invoices.append({
                        "division": div,
                        "tx_id": tx.id,
                        "invoice_number": tx.invoice_number,
                        "party_id": cust.id,
                        "party_name": cust.name,
                        "tx_date": tx.tx_date.isoformat(),
                        "due_date": due_dt.isoformat(),
                        "days_overdue": days_past_due,
                        "pending_amount": pending,
                    })

        avg_days_to_pay = round(sum(days_to_pay_samples) / len(days_to_pay_samples), 1) if days_to_pay_samples else None
        late_rate_pct = round((late_count / max(1, total_invoices)) * 100.0, 1)
        receivable = round(to_float(cust.receivable_balance), 2)

        if max_days_overdue >= 15 or late_rate_pct >= 50 or overdue_amt >= 25000:
            risk = "high"
        elif max_days_overdue > 0 or late_rate_pct >= 20 or receivable > 0:
            risk = "medium"
        else:
            risk = "low"

        reminder_msg = (
            f"Dear {cust.name}, this is a gentle reminder from Ajai Coconuts regarding your pending balance of "
            f"INR {receivable:,.2f}"
            + (f" (INR {overdue_amt:,.2f} overdue up to {max_days_overdue} days)." if overdue_amt > 0 else ".")
            + " Kindly arrange settlement at your earliest convenience."
        )

        customer_profiles.append({
            "party_id": cust.id,
            "name": cust.name,
            "phone": cust.phone,
            "email": cust.email,
            "credit_days": credit_days,
            "receivable_balance": receivable,
            "overdue_amount": round(overdue_amt, 2),
            "max_days_overdue": max_days_overdue,
            "total_sales_invoices": total_invoices,
            "unpaid_or_partial_invoices": unpaid_count,
            "late_invoices_count": late_count,
            "late_payment_rate_pct": late_rate_pct,
            "avg_days_to_pay": avg_days_to_pay,
            "risk_level": risk,
            "suggested_reminder": reminder_msg,
        })

    customer_profiles.sort(key=lambda c: (c["overdue_amount"], c["receivable_balance"]), reverse=True)
    overdue_invoices.sort(key=lambda i: i["days_overdue"], reverse=True)
    recent_logs = [r.to_dict() for r in PaymentReminderLog.query.order_by(PaymentReminderLog.id.desc()).limit(30).all()]

    return {
        "summary": {
            "total_receivable": round(sum(c["receivable_balance"] for c in customer_profiles), 2),
            "total_overdue": round(sum(c["overdue_amount"] for c in customer_profiles), 2),
            "overdue_invoice_count": len(overdue_invoices),
            "high_risk_customers": sum(1 for c in customer_profiles if c["risk_level"] == "high"),
        },
        "customer_profiles": customer_profiles,
        "overdue_invoices": overdue_invoices,
        "reminder_logs": recent_logs,
    }
