import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, FileText, Leaf, Plus } from "lucide-react";
import { api } from "../api/client";
import StatCard from "../components/StatCard";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";

export default function CoconutPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [parties, setParties] = useState([]);
  const [openBatches, setOpenBatches] = useState([]);
  const [catFilter, setCatFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    tx_type: "sale",
    category_code: "green_coconut",
    party_id: "",
    batch_id: "",
    tx_date: new Date().toISOString().slice(0, 10),
    quantity_pieces: "",
    unit_price: "",
    tax_amount: "0",
    discount_amount: "0",
    paid_amount: "0",
    notes: "",
  });

  const loadData = async () => {
    const [sumRes, txRes, partyRes, batchRes] = await Promise.all([
      api.get("/coconut/summary"),
      api.get("/coconut/transactions"),
      api.get("/parties?division=coconut"),
      api.get("/admin/batches?division=coconut&open_only=true"),
    ]);
    setSummary(sumRes);
    setTransactions(txRes.transactions || []);
    setParties(partyRes.parties || []);
    setOpenBatches(batchRes.batches || []);
  };

  useEffect(() => {
    loadData().catch((e) => setErr(e.message));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/coconut/transactions", {
        ...form,
        party_id: Number(form.party_id),
        batch_id: form.batch_id ? Number(form.batch_id) : null,
        quantity_pieces: Number(form.quantity_pieces),
        unit_price: Number(form.unit_price),
      });
      setModalOpen(false);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const filteredRows =
    catFilter === "all" ? transactions : transactions.filter((r) => r.category_code === catFilter);

  const columns = [
    { key: "invoice_number", label: "Invoice" },
    { key: "tx_date", label: "Date" },
    {
      key: "tx_type",
      label: "Type",
      render: (r) => (
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.tx_type === "sale" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
          {t(`coconut.${r.tx_type}`)}
        </span>
      ),
    },
    { key: "category_code", label: "Category", render: (r) => t(`categories.${r.category_code}`) },
    { key: "party_name", label: "Party" },
    { key: "quantity_pieces", label: t("dashboard.pieces") },
    { key: "unit_price", label: "Rate", render: (r) => api.formatINR(r.unit_price) },
    { key: "total_amount", label: "Total", render: (r) => api.formatINR(r.total_amount) },
    { key: "pending_amount", label: "Pending", render: (r) => api.formatINR(r.pending_amount) },
    {
      key: "actions",
      label: t("app.actions"),
      sortable: false,
      render: (r) => (
        <button
          onClick={() => api.downloadFile(`/coconut/transactions/${r.id}/invoice.pdf`, `${r.invoice_number}.pdf`)}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
        >
          <FileText className="h-3.5 w-3.5 text-coco-600" />
          <span>{t("app.invoicePdf")}</span>
        </button>
      ),
    },
  ];

  const fin = summary?.financials || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">
            {t("coconut.title")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("coconut.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => api.downloadFile("/coconut/export.csv", "coconut_transactions.csv")}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>{t("app.exportCsv")}</span>
          </button>
          <button onClick={() => setModalOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            <span>{t("coconut.newTransaction")}</span>
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{err}</div>}

      {/* Stock Cards for Green Coconut & Black Coconut */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {(summary?.stocks || []).map((s) => (
          <StatCard
            key={s.category_code}
            title={t(`categories.${s.category_code}`)}
            value={`${Number(s.current_stock).toLocaleString()} ${t("dashboard.pieces")}`}
            subtitle={`Avg Cost: ${api.formatINR(s.avg_cost_price)} | Stock Value: ${api.formatINR(s.stock_value)}`}
            icon={Leaf}
            badgeType="actual"
            accent="green"
          />
        ))}
        <StatCard
          title={t("coconut.revenue")}
          value={api.formatINR(fin.revenue)}
          subtitle={`${t("coconut.grossProfit")}: ${api.formatINR(fin.gross_profit)}`}
          badgeType="calculated"
          accent="blue"
        />
        <StatCard
          title={t("coconut.netAfterTransport")}
          value={api.formatINR(fin.net_profit_after_linked_transport)}
          subtitle={`Linked Transport: ${api.formatINR(fin.linked_transport_expenses)}`}
          badgeType="calculated"
          accent="amber"
        />
      </div>

      {/* Category Filter + Table */}
      <div className="card-surface p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {[
            { code: "all", label: "All Coconut Categories" },
            { code: "green_coconut", label: t("categories.green_coconut") },
            { code: "black_coconut", label: t("categories.black_coconut") },
          ].map((tab) => (
            <button
              key={tab.code}
              onClick={() => setCatFilter(tab.code)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                catFilter === tab.code
                  ? "bg-coco-700 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <DataTable columns={columns} rows={filteredRows} />
      </div>

      {/* New Transaction Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t("coconut.newTransaction")}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Transaction Type</label>
              <select
                value={form.tx_type}
                onChange={(e) => setForm({ ...form, tx_type: e.target.value })}
                className="input-field"
              >
                <option value="sale">{t("coconut.sale")}</option>
                <option value="purchase">{t("coconut.purchase")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Category</label>
              <select
                value={form.category_code}
                onChange={(e) => setForm({ ...form, category_code: e.target.value })}
                className="input-field"
              >
                <option value="green_coconut">{t("categories.green_coconut")}</option>
                <option value="black_coconut">{t("categories.black_coconut")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Customer / Supplier</label>
              <select
                required
                value={form.party_id}
                onChange={(e) => setForm({ ...form, party_id: e.target.value })}
                className="input-field"
              >
                <option value="">Select party...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.party_type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Date</label>
              <input
                type="date"
                required
                value={form.tx_date}
                onChange={(e) => setForm({ ...form, tx_date: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          {form.tx_type === "sale" && (
            <div>
              <label className="mb-1 block text-xs font-semibold">Source Batch (optional — FIFO auto-selected if blank)</label>
              <select
                value={form.batch_id}
                onChange={(e) => setForm({ ...form, batch_id: e.target.value })}
                className="input-field"
              >
                <option value="">Auto FIFO Batch Allocation</option>
                {openBatches
                  .filter((b) => b.category_code === form.category_code)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batch_code} (Rem: {b.remaining_qty} {b.unit} • {b.supplier_name || "Supplier"})
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("coconut.quantityPieces")}</label>
              <input
                type="number"
                min="1"
                required
                value={form.quantity_pieces}
                onChange={(e) => setForm({ ...form, quantity_pieces: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("coconut.unitPrice")}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.unit_price}
                onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Tax (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.tax_amount}
                onChange={(e) => setForm({ ...form, tax_amount: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Discount (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.discount_amount}
                onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Paid Now (INR)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.paid_amount}
                onChange={(e) => setForm({ ...form, paid_amount: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              {t("app.cancel")}
            </button>
            <button type="submit" className="btn-primary">
              {t("app.save")}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
