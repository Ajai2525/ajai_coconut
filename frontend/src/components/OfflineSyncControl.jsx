import React, { useEffect, useState } from "react";
import { CloudOff, RefreshCw, Smartphone, Wifi, WifiOff } from "lucide-react";
import { api } from "../api/client";
import { enqueueOfflineItem, getOfflineQueue, syncOfflineQueue } from "../utils/offlineQueue";
import Modal from "./Modal";

export default function OfflineSyncControl() {
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [queue, setQueue] = useState(() => getOfflineQueue());
  const [modalOpen, setModalOpen] = useState(false);
  const [parties, setParties] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");
  const [entryType, setEntryType] = useState("coconut_tx");
  const [form, setForm] = useState({
    tx_type: "sale",
    category_code: "green_coconut",
    party_id: "",
    qty: "",
    price: "",
    division: "general",
    description: "",
    amount: "",
  });

  const refreshQueue = () => setQueue(getOfflineQueue());

  const handleSync = async () => {
    if (!getOfflineQueue().length) return;
    setSyncing(true);
    setSyncMsg("");
    try {
      const res = await syncOfflineQueue();
      setSyncMsg(`Synced ${res.synced_count} item(s)${res.failed_count ? `, ${res.failed_count} failed` : ""}.`);
    } catch (e) {
      setSyncMsg(e.message);
    } finally {
      setSyncing(false);
      refreshQueue();
    }
  };

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      handleSync();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("cocosmart-offline-queue-changed", refreshQueue);
    api.get("/parties").then((r) => setParties(r.parties || [])).catch(() => {});
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("cocosmart-offline-queue-changed", refreshQueue);
    };
  }, []);

  const handleQueueSave = (e) => {
    e.preventDefault();
    setSyncMsg("");
    if (entryType === "expense") {
      enqueueOfflineItem("expense", {
        division: form.division,
        category: "misc",
        description: form.description || "Mobile field expense",
        amount: Number(form.amount),
        expense_date: new Date().toISOString().slice(0, 10),
      });
    } else if (entryType === "coconut_tx") {
      enqueueOfflineItem("coconut_tx", {
        tx_type: form.tx_type,
        category_code: form.category_code.includes("coconut") ? form.category_code : "green_coconut",
        party_id: Number(form.party_id),
        quantity_pieces: Number(form.qty),
        unit_price: Number(form.price),
        tx_date: new Date().toISOString().slice(0, 10),
      });
    } else {
      enqueueOfflineItem("copra_tx", {
        tx_type: form.tx_type,
        category_code: form.category_code.includes("copra") ? form.category_code : "full_dry_copra",
        party_id: Number(form.party_id),
        quantity_kg: Number(form.qty),
        price_per_kg: Number(form.price),
        tx_date: new Date().toISOString().slice(0, 10),
      });
    }
    setSyncMsg("Saved to offline device queue. Ready for safe synchronization.");
    setForm({ ...form, qty: "", price: "", description: "", amount: "" });
  };

  return (
    <>
      <button
        onClick={() => setModalOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
          !online || queue.length > 0
            ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
            : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        }`}
        title="Offline Mobile Entry & Sync"
      >
        {online ? <Wifi className="h-3.5 w-3.5 text-emerald-600" /> : <WifiOff className="h-3.5 w-3.5 text-rose-600" />}
        <span className="hidden sm:inline">{online ? "Online" : "Offline"}</span>
        {queue.length > 0 && (
          <span className="rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] text-white">{queue.length}</span>
        )}
      </button>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Offline-Ready Mobile Entry & Sync" maxWidth="max-w-xl">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-100 p-3 text-xs dark:bg-stone-800">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-coco-600" />
              <span>Network: <strong>{online ? "Online" : "Offline"}</strong> • Queued entries: <strong>{queue.length}</strong></span>
            </div>
            <button onClick={handleSync} disabled={syncing || queue.length === 0 || !online} className="btn-primary py-1.5 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span>Sync Now ({queue.length})</span>
            </button>
          </div>

          {syncMsg && <div className="rounded-xl bg-coco-50 p-2.5 text-xs text-coco-800 dark:bg-coco-950/50 dark:text-coco-200">{syncMsg}</div>}

          <form onSubmit={handleQueueSave} className="space-y-3 rounded-xl border border-stone-200 p-4 dark:border-stone-800">
            <p className="text-xs font-bold uppercase text-stone-500">Queue Field Entry (Works Offline)</p>
            <div>
              <label className="mb-1 block text-xs font-semibold">Entry Type</label>
              <select value={entryType} onChange={(e) => setEntryType(e.target.value)} className="input-field">
                <option value="coconut_tx">Coconut Purchase / Sale</option>
                <option value="copra_tx">Copra Purchase / Sale</option>
                <option value="expense">Field Expense</option>
              </select>
            </div>

            {entryType === "expense" ? (
              <div className="grid grid-cols-3 gap-2">
                <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })} className="input-field">
                  <option value="general">General</option>
                  <option value="coconut">Coconut</option>
                  <option value="copra">Copra</option>
                  <option value="transport">Transport</option>
                </select>
                <input required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
                <input type="number" required min="1" placeholder="INR" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-field" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <select value={form.tx_type} onChange={(e) => setForm({ ...form, tx_type: e.target.value })} className="input-field">
                    <option value="sale">Sale</option>
                    <option value="purchase">Purchase</option>
                  </select>
                  <select value={form.category_code} onChange={(e) => setForm({ ...form, category_code: e.target.value })} className="input-field">
                    {entryType === "coconut_tx" ? (
                      <>
                        <option value="green_coconut">Green Coconut</option>
                        <option value="black_coconut">Black Coconut</option>
                      </>
                    ) : (
                      <>
                        <option value="full_dry_copra">Full Dry Copra</option>
                        <option value="half_dry_copra">Half Dry Copra</option>
                        <option value="without_sulphur_copra">Without Sulphur Copra</option>
                      </>
                    )}
                  </select>
                  <select required value={form.party_id} onChange={(e) => setForm({ ...form, party_id: e.target.value })} className="input-field">
                    <option value="">Party...</option>
                    {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" required min="1" placeholder={entryType === "coconut_tx" ? "Qty (pieces)" : "Weight (kg)"} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} className="input-field" />
                  <input type="number" step="0.01" required min="0" placeholder="Unit Price (INR)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="input-field" />
                </div>
              </>
            )}

            <button type="submit" className="btn-secondary w-full">
              <CloudOff className="h-4 w-4" />
              <span>Save to Offline Queue</span>
            </button>
          </form>

          {queue.length > 0 && (
            <div className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
              {queue.map((q) => (
                <div key={q.client_tx_uuid} className="flex justify-between rounded-lg border border-stone-200 p-2 dark:border-stone-800">
                  <span>{q.entity_type} • {q.queued_at.slice(11, 19)}</span>
                  <span className="font-mono text-[10px] text-stone-400">{q.client_tx_uuid.slice(0, 8)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
