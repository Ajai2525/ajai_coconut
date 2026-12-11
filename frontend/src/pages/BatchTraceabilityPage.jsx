import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Download,
  PackageCheck,
  QrCode,
  Search,
  ShoppingBag,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { api, getToken } from "../api/client";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";

const STAGE_STYLE = {
  purchase: { label: "Purchase", icon: ShoppingCart, cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  inventory: { label: "Inventory & Quality", icon: PackageCheck, cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  transportation: { label: "Transportation", icon: Truck, cls: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  sale: { label: "Sale", icon: ShoppingBag, cls: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300" },
};

export default function BatchTraceabilityPage() {
  const { t } = useTranslation();
  const [batches, setBatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [qrUrl, setQrUrl] = useState("");
  const [lookupCode, setLookupCode] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get("/admin/batches").then((res) => setBatches(res.batches || [])).catch((e) => setErr(e.message));
  }, []);

  const openBatch = async (code) => {
    setErr("");
    try {
      const res = await api.get(`/admin/batches/${encodeURIComponent(code)}`);
      setSelected(res);
      const imgRes = await fetch(`/api/admin/batches/${encodeURIComponent(code)}/qr.png`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (imgRes.ok) {
        const blob = await imgRes.blob();
        setQrUrl(URL.createObjectURL(blob));
      }
    } catch (e) {
      setErr(e.message);
    }
  };

  const columns = [
    { key: "batch_code", label: "Batch Code" },
    { key: "division", label: "Division", render: (r) => <span className="capitalize">{r.division}</span> },
    { key: "category_code", label: "Category", render: (r) => t(`categories.${r.category_code}`) },
    { key: "supplier_name", label: "Supplier" },
    { key: "initial_qty", label: "Initial Qty", render: (r) => `${r.initial_qty} ${r.unit}` },
    { key: "remaining_qty", label: "Remaining", render: (r) => `${r.remaining_qty} ${r.unit}` },
    { key: "moisture_meter_percent", label: "Moisture %", render: (r) => (r.moisture_meter_percent != null ? `${r.moisture_meter_percent}%` : "—") },
    { key: "quality_grade", label: "Grade" },
    {
      key: "actions",
      label: "QR Trace",
      sortable: false,
      render: (r) => (
        <button onClick={() => openBatch(r.batch_code)} className="inline-flex items-center gap-1 rounded-lg bg-coco-50 px-2.5 py-1 text-xs font-semibold text-coco-700 hover:bg-coco-100 dark:bg-coco-950 dark:text-coco-300">
          <QrCode className="h-3.5 w-3.5" />
          <span>QR & Full Chain</span>
        </button>
      ),
    },
  ];

  const sum = selected?.stage_summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">{t("nav.batches")}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            End-to-end QR traceability from Purchase → Inventory & Quality → Transportation → Customer Sale
          </p>
        </div>
        <div className="flex gap-2">
          <input
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Scan or enter Batch Code..."
            className="input-field w-64"
          />
          <button onClick={() => lookupCode && openBatch(lookupCode.trim())} className="btn-primary">
            <Search className="h-4 w-4" />
            <span>Trace Batch</span>
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</div>}

      <div className="card-surface p-5">
        <DataTable columns={columns} rows={batches} />
      </div>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={`Batch Traceability Chain: ${selected?.batch?.batch_code || ""}`} maxWidth="max-w-3xl">
        {selected && (
          <div className="space-y-6">
            {/* Top summary & QR code */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800">
                {qrUrl && <img src={qrUrl} alt="Batch QR Code" className="h-40 w-40 rounded-lg" />}
                <p className="mt-2 font-mono text-xs font-bold text-stone-700">{selected.batch.batch_code}</p>
                <button
                  onClick={() => api.downloadFile(`/admin/batches/${encodeURIComponent(selected.batch.batch_code)}/qr.png`, `${selected.batch.batch_code}_qr.png`)}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-coco-50 px-2.5 py-1 text-[11px] font-semibold text-coco-800 hover:bg-coco-100"
                >
                  <Download className="h-3 w-3" /> Download QR PNG
                </button>
              </div>
              <div className="space-y-2 text-sm md:col-span-2">
                <div><strong>Category:</strong> {t(`categories.${selected.batch.category_code}`)}</div>
                <div><strong>Supplier:</strong> {selected.batch.supplier_name || "N/A"}</div>
                <div><strong>Initial → Remaining:</strong> {selected.batch.initial_qty} → {selected.batch.remaining_qty} {selected.batch.unit} ({sum?.utilization_pct || 0}% utilized)</div>
                <div><strong>Actual Moisture Meter:</strong> {selected.batch.moisture_meter_percent != null ? `${selected.batch.moisture_meter_percent}% (${selected.batch.moisture_device || "Meter"})` : "Not recorded"}</div>
                <div><strong>Quality Grade:</strong> {selected.batch.quality_grade || "N/A"}</div>

                {/* 4-stage flow bar */}
                <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 text-xs font-semibold">
                  <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-800">1. Purchase ({sum?.purchase_count || 0})</span>
                  <ArrowRight className="h-3.5 w-3.5 text-stone-400" />
                  <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-800">2. Inventory ({sum?.inventory_events || 0})</span>
                  <ArrowRight className="h-3.5 w-3.5 text-stone-400" />
                  <span className="rounded-lg bg-sky-100 px-2.5 py-1 text-sky-800">3. Transport ({sum?.trip_count || 0})</span>
                  <ArrowRight className="h-3.5 w-3.5 text-stone-400" />
                  <span className="rounded-lg bg-violet-100 px-2.5 py-1 text-violet-800">4. Sale ({sum?.sale_count || 0})</span>
                </div>
              </div>
            </div>

            {/* Chronological End-to-End Timeline */}
            <div className="space-y-2">
              <h4 className="font-display text-sm font-bold text-stone-900 dark:text-white">
                End-to-End Traceability Timeline
              </h4>
              {(selected.timeline || []).length === 0 ? (
                <p className="text-xs text-stone-500">No linked lifecycle events recorded yet for this batch.</p>
              ) : (
                <div className="space-y-2.5">
                  {selected.timeline.map((ev, i) => {
                    const st = STAGE_STYLE[ev.stage] || STAGE_STYLE.inventory;
                    const Icon = st.icon;
                    return (
                      <div key={i} className="flex items-start gap-3 rounded-xl border border-stone-200 p-3 text-xs dark:border-stone-800">
                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-semibold ${st.cls}`}>
                          <Icon className="h-3.5 w-3.5" />
                          {st.label}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2 font-semibold text-stone-800 dark:text-stone-100">
                            <span>{ev.title}</span>
                            <span className="text-stone-400">{ev.date}</span>
                          </div>
                          <p className="mt-0.5 text-stone-600 dark:text-stone-400">{ev.subtitle}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
