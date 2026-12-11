import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, FileSpreadsheet, FileText, Plus } from "lucide-react";
import { api } from "../api/client";
import StatCard from "../components/StatCard";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";
import WhatIfSimulator from "../components/WhatIfSimulator";

export default function FinancePage() {
  const { t } = useTranslation();
  const [pnl, setPnl] = useState(null);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [parties, setParties] = useState([]);
  const [payIntel, setPayIntel] = useState(null);
  const [tab, setTab] = useState("pnl");
  const [payModal, setPayModal] = useState(false);
  const [expModal, setExpModal] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [payForm, setPayForm] = useState({
    direction: "received_from_customer",
    party_id: "",
    division: "coconut",
    payment_date: new Date().toISOString().slice(0, 10),
    amount: "",
    payment_mode: "bank_transfer",
    reference_no: "",
  });

  const [expForm, setExpForm] = useState({
    expense_date: new Date().toISOString().slice(0, 10),
    division: "coconut",
    category: "labor",
    description: "",
    amount: "",
    payment_mode: "cash",
  });

  const loadData = async () => {
    const [pnlRes, payRes, expRes, partyRes, intelRes] = await Promise.all([
      api.get("/finance/pnl"),
      api.get("/finance/payments"),
      api.get("/finance/expenses"),
      api.get("/parties"),
      api.get("/finance/payment-intelligence"),
    ]);
    setPnl(pnlRes);
    setPayments(payRes.payments || []);
    setExpenses(expRes.expenses || []);
    setParties(partyRes.parties || []);
    setPayIntel(intelRes);
  };

  const sendReminder = async (cust) => {
    setErr("");
    setMsg("");
    try {
      await api.post("/finance/payment-reminders", {
        party_id: cust.party_id,
        channel: "whatsapp",
        amount_due: cust.receivable_balance,
        message: cust.suggested_reminder,
      });
      setMsg(`Payment reminder logged for ${cust.name} (INR ${cust.receivable_balance.toLocaleString()})`);
      await loadData();
    } catch (e) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    loadData().catch((e) => setErr(e.message));
  }, []);

  const handlePayment = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/finance/payments", { ...payForm, party_id: Number(payForm.party_id), amount: Number(payForm.amount) });
      setPayModal(false);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleExpense = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/finance/expenses", { ...expForm, amount: Number(expForm.amount) });
      setExpModal(false);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const comb = pnl?.combined || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">{t("finance.title")}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("finance.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => api.downloadFile("/finance/report.pdf", "cocosmart_pnl_report.pdf")} className="btn-secondary">
            <FileText className="h-4 w-4 text-rose-600" />
            <span>{t("app.exportPdf")}</span>
          </button>
          <button onClick={() => api.downloadFile("/finance/report.xlsx", "cocosmart_business_report.xlsx")} className="btn-secondary">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>{t("app.exportExcel")}</span>
          </button>
          <button onClick={() => setExpModal(true)} className="btn-secondary">
            <Plus className="h-4 w-4" />
            <span>{t("finance.recordExpense")}</span>
          </button>
          <button onClick={() => setPayModal(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            <span>{t("finance.recordPayment")}</span>
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</div>}
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Combined Revenue" value={api.formatINR(comb.total_revenue)} badgeType="calculated" accent="green" />
        <StatCard title="Total COGS" value={api.formatINR(comb.total_cogs)} badgeType="calculated" accent="amber" />
        <StatCard title="Operating + Transport Exp" value={api.formatINR(comb.total_operating_expenses)} subtitle={`Transport: ${api.formatINR(comb.total_transportation_expenses)}`} badgeType="calculated" accent="rose" />
        <StatCard title="Net Profit" value={api.formatINR(comb.net_profit)} subtitle={`Margin: ${comb.profit_margin_percent || 0}%`} badgeType="calculated" accent="blue" />
      </div>

      <div className="card-surface p-5">
        <div className="mb-4 flex flex-wrap gap-2">
          {[
            { id: "pnl", label: t("finance.pnlReport") },
            { id: "payments", label: t("finance.payments") },
            { id: "reminders", label: `Payment Reminders (${payIntel?.summary?.overdue_invoice_count || 0} Overdue)` },
            { id: "expenses", label: t("finance.expenses") },
            { id: "simulator", label: "What-If Profit Simulator" },
          ].map((tb) => (
            <button key={tb.id} onClick={() => setTab(tb.id)} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === tb.id ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}>
              {tb.label}
            </button>
          ))}
        </div>

        {tab === "pnl" && (
          <DataTable
            columns={[
              { key: "category_name", label: "Product Category", render: (r) => t(`categories.${r.category_code}`) },
              { key: "division", label: "Division", render: (r) => <span className="capitalize">{r.division}</span> },
              { key: "sold_qty", label: "Sold Qty", render: (r) => `${r.sold_qty} ${r.unit}` },
              { key: "sales_revenue", label: "Revenue", render: (r) => api.formatINR(r.sales_revenue) },
              { key: "cogs", label: "COGS", render: (r) => api.formatINR(r.cogs) },
              { key: "gross_profit", label: "Gross Profit", render: (r) => api.formatINR(r.gross_profit) },
            ]}
            rows={pnl?.categories || []}
          />
        )}

        {tab === "payments" && (
          <DataTable
            columns={[
              { key: "payment_number", label: "Receipt/Voucher" },
              { key: "payment_date", label: "Date" },
              { key: "direction", label: "Direction" },
              { key: "party_name", label: "Party" },
              { key: "amount", label: "Amount", render: (r) => api.formatINR(r.amount) },
              { key: "payment_mode", label: "Mode" },
            ]}
            rows={payments}
          />
        )}

        {tab === "expenses" && (
          <DataTable
            columns={[
              { key: "expense_date", label: "Date" },
              { key: "division", label: "Division" },
              { key: "category", label: "Category" },
              { key: "description", label: "Description" },
              { key: "amount", label: "Amount", render: (r) => api.formatINR(r.amount) },
            ]}
            rows={expenses}
          />
        )}

        {tab === "simulator" && <WhatIfSimulator />}

        {tab === "reminders" && payIntel && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                <span className="text-stone-500">Total Receivable</span>
                <p className="text-base font-bold">{api.formatINR(payIntel.summary.total_receivable)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                <span>Overdue Amount</span>
                <p className="text-base font-bold">{api.formatINR(payIntel.summary.total_overdue)}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <span>Overdue Invoices</span>
                <p className="text-base font-bold">{payIntel.summary.overdue_invoice_count}</p>
              </div>
              <div className="rounded-xl bg-sky-50 p-3 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
                <span>High-Risk Customers</span>
                <p className="text-base font-bold">{payIntel.summary.high_risk_customers}</p>
              </div>
            </div>
            <DataTable
              columns={[
                { key: "name", label: "Customer" },
                { key: "receivable_balance", label: "Pending", render: (r) => api.formatINR(r.receivable_balance) },
                { key: "overdue_amount", label: "Overdue", render: (r) => api.formatINR(r.overdue_amount) },
                { key: "late_payment_rate_pct", label: "Late Rate", render: (r) => `${r.late_payment_rate_pct}% (${r.late_invoices_count}/${r.total_sales_invoices})` },
                { key: "avg_days_to_pay", label: "Avg Days to Pay", render: (r) => (r.avg_days_to_pay != null ? `${r.avg_days_to_pay} d` : "—") },
                {
                  key: "risk_level",
                  label: "Risk",
                  render: (r) => (
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${r.risk_level === "high" ? "bg-rose-100 text-rose-800" : r.risk_level === "medium" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                      {r.risk_level}
                    </span>
                  ),
                },
                {
                  key: "actions",
                  label: "Reminder",
                  sortable: false,
                  render: (r) =>
                    r.receivable_balance > 0 ? (
                      <button onClick={() => sendReminder(r)} className="rounded-lg bg-coco-700 px-3 py-1 text-xs font-semibold text-white hover:bg-coco-800">
                        Send Reminder
                      </button>
                    ) : (
                      <span className="text-xs text-stone-400">Settled</span>
                    ),
                },
              ]}
              rows={payIntel.customer_profiles || []}
            />
          </div>
        )}
      </div>

      <Modal open={payModal} onClose={() => setPayModal(false)} title={t("finance.recordPayment")}>
        <form onSubmit={handlePayment} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Direction</label>
              <select value={payForm.direction} onChange={(e) => setPayForm({ ...payForm, direction: e.target.value })} className="input-field">
                <option value="received_from_customer">Received from Customer</option>
                <option value="paid_to_supplier">Paid to Supplier</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Party</label>
              <select required value={payForm.party_id} onChange={(e) => setPayForm({ ...payForm, party_id: e.target.value })} className="input-field">
                <option value="">Select party...</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Date</label>
              <input type="date" value={payForm.payment_date} onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Amount (INR)</label>
              <input type="number" step="0.01" min="1" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Mode</label>
              <select value={payForm.payment_mode} onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })} className="input-field">
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>

      <Modal open={expModal} onClose={() => setExpModal(false)} title={t("finance.recordExpense")}>
        <form onSubmit={handleExpense} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Date</label>
              <input type="date" value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Division</label>
              <select value={expForm.division} onChange={(e) => setExpForm({ ...expForm, division: e.target.value })} className="input-field">
                <option value="coconut">Coconut</option>
                <option value="copra">Copra</option>
                <option value="transport">Transport (Direct)</option>
                <option value="general">General Overhead</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Category</label>
              <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="input-field">
                <option value="labor">Labor</option>
                <option value="electricity">Electricity / Kiln</option>
                <option value="packaging">Packaging</option>
                <option value="loading_unloading">Loading / Unloading</option>
                <option value="vehicle_maintenance">Vehicle Maintenance</option>
                <option value="rent">Rent</option>
                <option value="misc">Misc</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Description</label>
            <input required value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Amount (INR)</label>
            <input type="number" step="0.01" min="1" required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="input-field" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setExpModal(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
