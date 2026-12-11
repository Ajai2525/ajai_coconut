import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Calculator, Download, Droplets, FileText, Package, Plus } from "lucide-react";
import { api } from "../api/client";
import StatCard from "../components/StatCard";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";

const COPRA_CATS = ["full_dry_copra", "half_dry_copra", "without_sulphur_copra"];

export default function CopraPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [parties, setParties] = useState([]);
  const [openBatches, setOpenBatches] = useState([]);
  const [catFilter, setCatFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcResult, setCalcResult] = useState(null);
  const [err, setErr] = useState("");

  const [form, setForm] = useState({
    tx_type: "sale",
    category_code: "full_dry_copra",
    party_id: "",
    batch_id: "",
    tx_date: new Date().toISOString().slice(0, 10),
    input_unit: "kg",
    quantity_value: "",
    bag_weight_kg: "50",
    price_per_kg: "",
    moisture_meter_percent: "",
    quality_grade: "A",
    paid_amount: "0",
    notes: "",
  });

  const [calcForm, setCalcForm] = useState({
    value: "1000",
    unit: "kg",
    bag_weight_kg: "50",
    bag_count: "",
    tare_per_bag_kg: "0.45",
    moisture_percent: "12",
    target_moisture_percent: "6",
    coconut_count: "5000",
    avg_copra_grams_per_nut: "155",
  });

  const loadData = async () => {
    const [sumRes, txRes, partyRes, batchRes] = await Promise.all([
      api.get("/copra/summary"),
      api.get("/copra/transactions"),
      api.get("/parties?division=copra"),
      api.get("/admin/batches?division=copra&open_only=true"),
    ]);
    setSummary(sumRes);
    setTransactions(txRes.transactions || []);
    setParties(partyRes.parties || []);
    setOpenBatches(batchRes.batches || []);
  };

  useEffect(() => {
    loadData().catch((e) => setErr(e.message));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/copra/transactions", {
        ...form,
        party_id: Number(form.party_id),
        batch_id: form.batch_id ? Number(form.batch_id) : null,
        quantity_value: Number(form.quantity_value),
        bag_weight_kg: Number(form.bag_weight_kg),
        price_per_kg: Number(form.price_per_kg),
        moisture_meter_percent: form.moisture_meter_percent === "" ? null : Number(form.moisture_meter_percent),
        paid_amount: Number(form.paid_amount || 0),
      });
      setModalOpen(false);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleCalculate = async (e) => {
    e.preventDefault();
    const res = await api.post("/copra/weight-calculator", {
      value: Number(calcForm.value),
      unit: calcForm.unit,
      bag_weight_kg: Number(calcForm.bag_weight_kg),
      bag_count: calcForm.bag_count === "" ? null : Number(calcForm.bag_count),
      tare_per_bag_kg: Number(calcForm.tare_per_bag_kg || 0),
      moisture_percent: calcForm.moisture_percent === "" ? null : Number(calcForm.moisture_percent),
      target_moisture_percent: Number(calcForm.target_moisture_percent),
      coconut_count: calcForm.coconut_count === "" ? null : Number(calcForm.coconut_count),
      avg_copra_grams_per_nut: Number(calcForm.avg_copra_grams_per_nut || 155),
    });
    setCalcResult(res);
  };

  const filtered =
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
    {
      key: "quantity_kg",
      label: "Weight (kg / t / bags)",
      render: (r) => `${r.quantity_kg} kg (${r.quantity_tonnes} t | ${r.bag_count} bags)`,
    },
    { key: "price_per_kg", label: "Price/Kg", render: (r) => api.formatINR(r.price_per_kg) },
    {
      key: "moisture_meter_percent",
      label: "Moisture %",
      render: (r) => (r.moisture_meter_percent != null ? `${r.moisture_meter_percent}%` : "—"),
    },
    { key: "total_amount", label: "Total", render: (r) => api.formatINR(r.total_amount) },
    {
      key: "actions",
      label: t("app.actions"),
      sortable: false,
      render: (r) => (
        <button
          onClick={() => api.downloadFile(`/copra/transactions/${r.id}/invoice.pdf`, `${r.invoice_number}.pdf`)}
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
            {t("copra.title")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("copra.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setCalcOpen(true)} className="btn-secondary">
            <Calculator className="h-4 w-4" />
            <span>{t("copra.weightCalculator")}</span>
          </button>
          <button
            onClick={() => api.downloadFile("/copra/export.csv", "copra_transactions.csv")}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>{t("app.exportCsv")}</span>
          </button>
          <button onClick={() => setModalOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            <span>{t("copra.newTransaction")}</span>
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{err}</div>}

      {/* Strictly the 3 Copra Categories + Division Financials */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {(summary?.stocks || []).map((s) => (
          <StatCard
            key={s.category_code}
            title={t(`categories.${s.category_code}`)}
            value={`${Number(s.current_stock).toLocaleString()} ${t("dashboard.kg")}`}
            subtitle={`${s.current_tonnes} ${t("dashboard.tonnes")} • ${s.current_bags} ${t("dashboard.bags")} • Avg ${api.formatINR(s.avg_cost_price)}/kg`}
            icon={Package}
            badgeType="actual"
            accent="amber"
          />
        ))}
        <StatCard
          title={t("coconut.revenue")}
          value={api.formatINR(fin.revenue)}
          subtitle={`${t("coconut.grossProfit")}: ${api.formatINR(fin.gross_profit)} | Net after transport: ${api.formatINR(fin.net_profit_after_linked_transport)}`}
          badgeType="calculated"
          accent="blue"
        />
      </div>

      {/* Category Filter + Transactions */}
      <div className="card-surface p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCatFilter("all")}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${catFilter === "all" ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}
          >
            All 3 Copra Categories
          </button>
          {COPRA_CATS.map((code) => (
            <button
              key={code}
              onClick={() => setCatFilter(code)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${catFilter === code ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}
            >
              {t(`categories.${code}`)}
            </button>
          ))}
        </div>
        <DataTable columns={columns} rows={filtered} />
      </div>

      {/* New Copra Transaction Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t("copra.newTransaction")}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Transaction Type</label>
              <select value={form.tx_type} onChange={(e) => setForm({ ...form, tx_type: e.target.value })} className="input-field">
                <option value="sale">{t("coconut.sale")}</option>
                <option value="purchase">{t("coconut.purchase")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Category (Exact 3 Copra Types)</label>
              <select value={form.category_code} onChange={(e) => setForm({ ...form, category_code: e.target.value })} className="input-field">
                {COPRA_CATS.map((c) => (
                  <option key={c} value={c}>{t(`categories.${c}`)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Party</label>
              <select required value={form.party_id} onChange={(e) => setForm({ ...form, party_id: e.target.value })} className="input-field">
                <option value="">Select party...</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.party_type})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Date</label>
              <input type="date" required value={form.tx_date} onChange={(e) => setForm({ ...form, tx_date: e.target.value })} className="input-field" />
            </div>
          </div>

          {form.tx_type === "sale" && (
            <div>
              <label className="mb-1 block text-xs font-semibold">Source Batch (optional — FIFO auto-selected if blank)</label>
              <select value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })} className="input-field">
                <option value="">Auto FIFO Batch Allocation</option>
                {openBatches
                  .filter((b) => b.category_code === form.category_code)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batch_code} (Rem: {b.remaining_qty} kg • Moisture: {b.moisture_meter_percent ?? "N/A"}%)
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Input Unit</label>
              <select value={form.input_unit} onChange={(e) => setForm({ ...form, input_unit: e.target.value })} className="input-field">
                <option value="kg">Kilograms (kg)</option>
                <option value="tonnes">Tonnes (t)</option>
                <option value="bags">Bags</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Quantity ({form.input_unit})</label>
              <input type="number" step="0.01" min="0.01" required value={form.quantity_value} onChange={(e) => setForm({ ...form, quantity_value: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("copra.bagWeight")}</label>
              <input type="number" step="0.5" min="1" value={form.bag_weight_kg} onChange={(e) => setForm({ ...form, bag_weight_kg: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("copra.pricePerKg")}</label>
              <input type="number" step="0.01" min="0" required value={form.price_per_kg} onChange={(e) => setForm({ ...form, price_per_kg: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("copra.moisturePercent")}</label>
              <input type="number" step="0.1" min="0" max="95" placeholder="e.g. 6.2" value={form.moisture_meter_percent} onChange={(e) => setForm({ ...form, moisture_meter_percent: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("copra.qualityGrade")}</label>
              <select value={form.quality_grade} onChange={(e) => setForm({ ...form, quality_grade: e.target.value })} className="input-field">
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Paid Now (INR)</label>
              <input type="number" step="0.01" min="0" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>

      {/* Smart Weight, Bag Tare & Copra Yield Calculator Modal */}
      <Modal open={calcOpen} onClose={() => setCalcOpen(false)} title="Smart Weight, Bag Tare & Copra Yield Calculator" maxWidth="max-w-2xl">
        <form onSubmit={handleCalculate} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Gross Weight Value</label>
              <input type="number" step="0.01" value={calcForm.value} onChange={(e) => setCalcForm({ ...calcForm, value: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Unit</label>
              <select value={calcForm.unit} onChange={(e) => setCalcForm({ ...calcForm, unit: e.target.value })} className="input-field">
                <option value="kg">Kilograms</option>
                <option value="tonnes">Tonnes</option>
                <option value="bags">Bags</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Kg per Bag</label>
              <input type="number" value={calcForm.bag_weight_kg} onChange={(e) => setCalcForm({ ...calcForm, bag_weight_kg: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Bag Count (opt.)</label>
              <input type="number" placeholder="Auto" value={calcForm.bag_count} onChange={(e) => setCalcForm({ ...calcForm, bag_count: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Tare / Bag (kg)</label>
              <input type="number" step="0.05" value={calcForm.tare_per_bag_kg} onChange={(e) => setCalcForm({ ...calcForm, tare_per_bag_kg: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Measured Moisture (%)</label>
              <input type="number" step="0.1" value={calcForm.moisture_percent} onChange={(e) => setCalcForm({ ...calcForm, moisture_percent: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Target Moisture (%)</label>
              <input type="number" step="0.1" value={calcForm.target_moisture_percent} onChange={(e) => setCalcForm({ ...calcForm, target_moisture_percent: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-stone-200 p-3 dark:border-stone-800">
            <div>
              <label className="mb-1 block text-xs font-semibold">Copra Yield Estimator: Coconut Count (nuts)</label>
              <input type="number" value={calcForm.coconut_count} onChange={(e) => setCalcForm({ ...calcForm, coconut_count: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Avg Dry Copra per Nut (grams)</label>
              <input type="number" step="1" value={calcForm.avg_copra_grams_per_nut} onChange={(e) => setCalcForm({ ...calcForm, avg_copra_grams_per_nut: e.target.value })} className="input-field" />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">{t("copra.calculate")}</button>
        </form>

        {calcResult && (
          <div className="mt-4 space-y-2.5 rounded-2xl bg-coco-50 p-4 text-sm dark:bg-coco-950/40">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="rounded-xl bg-white p-2.5 dark:bg-stone-900">
                <p className="text-xs text-stone-500">Gross / Tare</p>
                <p className="font-bold">{calcResult.gross_kg} / -{calcResult.total_tare_kg} kg</p>
              </div>
              <div className="rounded-xl bg-white p-2.5 dark:bg-stone-900">
                <p className="text-xs text-stone-500">Net Copra</p>
                <p className="font-bold text-coco-700">{calcResult.kg} kg</p>
              </div>
              <div className="rounded-xl bg-white p-2.5 dark:bg-stone-900">
                <p className="text-xs text-stone-500">Tonnes</p>
                <p className="font-bold">{calcResult.tonnes} t</p>
              </div>
              <div className="rounded-xl bg-white p-2.5 dark:bg-stone-900">
                <p className="text-xs text-stone-500">Net Bags</p>
                <p className="font-bold">{calcResult.bags} bags</p>
              </div>
            </div>
            {calcResult.moisture_adjustment && (
              <div className="flex items-center gap-2 pt-1 text-xs text-stone-700 dark:text-stone-300">
                <Droplets className="h-4 w-4 shrink-0 text-sky-600" />
                <span>
                  Equivalent weight at {calcResult.moisture_adjustment.target_moisture_percent}% moisture:{" "}
                  <strong>{calcResult.moisture_adjustment.equivalent_weight_at_target_kg} kg</strong> (shrinkage:{" "}
                  {calcResult.moisture_adjustment.expected_shrinkage_kg} kg)
                </span>
              </div>
            )}
            {calcResult.copra_yield && (
              <div className="rounded-xl bg-white p-2.5 text-xs text-stone-700 dark:bg-stone-900 dark:text-stone-300">
                <strong>Yield Estimate ({calcResult.copra_yield.coconut_count.toLocaleString()} nuts @ {calcResult.copra_yield.avg_copra_grams_per_nut}g/nut):</strong>{" "}
                Expected Dry Copra = <strong>{calcResult.copra_yield.expected_dry_copra_kg} kg</strong> ({calcResult.copra_yield.expected_dry_copra_tonnes} t | {calcResult.copra_yield.expected_bags} bags)
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
