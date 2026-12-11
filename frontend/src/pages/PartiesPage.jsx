import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpen, Plus, Users } from "lucide-react";
import { api } from "../api/client";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";

export default function PartiesPage() {
  const { t } = useTranslation();
  const [parties, setParties] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [ledger, setLedger] = useState(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    name: "",
    party_type: "customer",
    division_focus: "both",
    phone: "",
    email: "",
    city: "",
    state: "",
    gst_number: "",
  });

  const loadParties = async () => {
    const res = await api.get("/parties");
    setParties(res.parties || []);
  };

  useEffect(() => {
    loadParties().catch((e) => setErr(e.message));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/parties", form);
      setModalOpen(false);
      setForm({ name: "", party_type: "customer", division_focus: "both", phone: "", email: "", city: "", state: "", gst_number: "" });
      await loadParties();
    } catch (error) {
      setErr(error.message);
    }
  };

  const viewLedger = async (id) => {
    const res = await api.get(`/parties/${id}/ledger`);
    setLedger(res);
  };

  const columns = [
    { key: "name", label: "Name" },
    { key: "party_type", label: "Role", render: (r) => <span className="capitalize">{r.party_type}</span> },
    { key: "division_focus", label: "Division", render: (r) => <span className="capitalize">{r.division_focus}</span> },
    { key: "phone", label: "Phone" },
    { key: "city", label: "City" },
    { key: "receivable_balance", label: t("parties.receivable"), render: (r) => api.formatINR(r.receivable_balance) },
    { key: "payable_balance", label: t("parties.payable"), render: (r) => api.formatINR(r.payable_balance) },
    {
      key: "actions",
      label: t("app.actions"),
      sortable: false,
      render: (r) => (
        <button onClick={() => viewLedger(r.id)} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800">
          <BookOpen className="h-3.5 w-3.5 text-coco-600" />
          <span>Ledger</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">
            {t("parties.title")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("parties.subtitle")}</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          <span>{t("parties.addParty")}</span>
        </button>
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</div>}

      <div className="card-surface p-5">
        <DataTable columns={columns} rows={parties} />
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t("parties.addParty")}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Party Type</label>
              <select value={form.party_type} onChange={(e) => setForm({ ...form, party_type: e.target.value })} className="input-field">
                <option value="customer">{t("parties.customer")}</option>
                <option value="supplier">{t("parties.supplier")}</option>
                <option value="both">{t("parties.both")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Division Focus</label>
              <select value={form.division_focus} onChange={(e) => setForm({ ...form, division_focus: e.target.value })} className="input-field">
                <option value="both">Both</option>
                <option value="coconut">Coconut</option>
                <option value="copra">Copra</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">City</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!ledger} onClose={() => setLedger(null)} title={`Ledger: ${ledger?.party?.name || ""}`} maxWidth="max-w-2xl">
        {ledger && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-stone-100 p-3 dark:bg-stone-800">
              <div>Receivable: <strong>{api.formatINR(ledger.party.receivable_balance)}</strong></div>
              <div>Payable: <strong>{api.formatINR(ledger.party.payable_balance)}</strong></div>
            </div>
            <div>
              <h4 className="mb-1 font-semibold">Coconut Transactions ({ledger.coconut_transactions.length})</h4>
              <div className="max-h-36 overflow-y-auto text-xs">
                {ledger.coconut_transactions.map((x) => (
                  <div key={x.id} className="flex justify-between border-b py-1 dark:border-stone-800">
                    <span>{x.invoice_number} ({x.tx_date})</span>
                    <span>{api.formatINR(x.total_amount)} (Pending: {api.formatINR(x.pending_amount)})</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="mb-1 font-semibold">Copra Transactions ({ledger.copra_transactions.length})</h4>
              <div className="max-h-36 overflow-y-auto text-xs">
                {ledger.copra_transactions.map((x) => (
                  <div key={x.id} className="flex justify-between border-b py-1 dark:border-stone-800">
                    <span>{x.invoice_number} ({x.tx_date})</span>
                    <span>{api.formatINR(x.total_amount)} (Pending: {api.formatINR(x.pending_amount)})</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
