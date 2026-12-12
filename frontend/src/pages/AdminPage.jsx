import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Download, Edit3, Globe, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";
import WebsiteEditorPanel from "../components/WebsiteEditorPanel";

export default function AdminPage() {
  const { t } = useTranslation();
  const { user, hasPermission } = useAuth();
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const initialTab = searchParams.get("tab") === "website" && user?.role === "owner"
    ? "website"
    : hasPermission("manage_users")
    ? "users"
    : "audit";
  const [tab, setTab] = useState(initialTab);
  const [userModal, setUserModal] = useState(false);
  const [editUserModal, setEditUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [uForm, setUForm] = useState({ username: "", email: "", full_name: "", password: "", role: "operator" });
  const [editForm, setEditForm] = useState({ full_name: "", email: "", role: "operator", is_active: true, password: "" });

  const loadData = async () => {
    const reqs = [];
    if (hasPermission("manage_users")) reqs.push(api.get("/admin/users").then((r) => setUsers(r.users || [])));
    if (hasPermission("view_audit")) reqs.push(api.get("/admin/audit-logs").then((r) => setLogs(r.audit_logs || [])));
    if (hasPermission("manage_parties")) reqs.push(api.get("/public/enquiries").then((r) => setEnquiries(r.enquiries || [])));
    await Promise.all(reqs);
  };

  useEffect(() => {
    loadData().catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    const requested = searchParams.get("tab");
    if (requested === "website" && user?.role === "owner") {
      setTab("website");
    }
  }, [searchParams, user?.role]);

  const handleEditUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setErr("");
    try {
      await api.patch(`/admin/users/${editingUser.id}`, {
        full_name: editForm.full_name,
        email: editForm.email,
        role: editForm.role,
        is_active: editForm.is_active,
        ...(editForm.password ? { password: editForm.password } : {}),
      });
      setEditUserModal(false);
      setEditingUser(null);
      setMsg(`Updated user account '${editingUser.username}'.`);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Delete user '${targetUser.username}' (${targetUser.full_name})? This cannot be undone.`)) {
      return;
    }
    setErr("");
    setMsg("");
    try {
      await api.delete(`/admin/users/${targetUser.id}`);
      setMsg(`Deleted user '${targetUser.username}'.`);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleDeleteEnquiry = async (enquiry) => {
    if (!window.confirm(`Delete enquiry ${enquiry.reference_code} from ${enquiry.name}?`)) {
      return;
    }
    setErr("");
    setMsg("");
    try {
      await api.delete(`/public/enquiries/${enquiry.id}`);
      setMsg(`Deleted enquiry ${enquiry.reference_code}.`);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/admin/users", uForm);
      setUserModal(false);
      setUForm({ username: "", email: "", full_name: "", password: "", role: "operator" });
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr("");
    setMsg("");
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await api.post("/admin/restore", json);
      setMsg(`Backup restored cleanly: ${JSON.stringify(res.restored)}`);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">{t("admin.title")}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("admin.subtitle")}</p>
        </div>
        {hasPermission("manage_users") && (
          <button onClick={() => setUserModal(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            <span>{t("admin.addUser")}</span>
          </button>
        )}
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</div>}
      {msg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}

      <div className="card-surface p-5">
        <div className="mb-4 flex flex-wrap gap-2">
          {hasPermission("manage_users") && (
            <button onClick={() => setTab("users")} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === "users" ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}>
              {t("admin.users")}
            </button>
          )}
          {hasPermission("view_audit") && (
            <button onClick={() => setTab("audit")} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === "audit" ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}>
              {t("admin.auditLogs")}
            </button>
          )}
          {hasPermission("backup_restore") && (
            <button onClick={() => setTab("backup")} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === "backup" ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}>
              {t("admin.backupRestore")}
            </button>
          )}
          {hasPermission("manage_parties") && (
            <button onClick={() => setTab("enquiries")} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === "enquiries" ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}>
              {t("admin.websiteEnquiries")} ({enquiries.length})
            </button>
          )}
          {user?.role === "owner" && (
            <button onClick={() => setTab("website")} className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${tab === "website" ? "bg-coco-700 text-white" : "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-300"}`}>
              <Globe className="h-3.5 w-3.5" />
              <span>{t("admin.editFullWebsite")}</span>
            </button>
          )}
        </div>

        {tab === "users" && (
          <DataTable
            columns={[
              { key: "username", label: t("admin.username") },
              { key: "full_name", label: t("admin.fullName") },
              { key: "email", label: t("admin.email") },
              { key: "role", label: t("admin.role"), render: (r) => <span className="rounded-full bg-coco-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-coco-800">{r.role}</span> },
              { key: "is_active", label: t("admin.status"), render: (r) => (r.is_active ? t("admin.active") : t("admin.inactive")) },
              {
                key: "actions",
                label: t("admin.actions"),
                sortable: false,
                render: (r) => (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUser(r);
                        setEditForm({
                          full_name: r.full_name || "",
                          email: r.email || "",
                          role: r.role || "operator",
                          is_active: Boolean(r.is_active),
                          password: "",
                        });
                        setEditUserModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>{t("admin.edit")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={user?.id === r.id}
                      onClick={() => handleDeleteUser(r)}
                      title={user?.id === r.id ? t("admin.cannotDeleteSelf") : t("admin.delete")}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{t("admin.delete")}</span>
                    </button>
                  </div>
                ),
              },
            ]}
            rows={users}
          />
        )}

        {tab === "audit" && (
          <DataTable
            columns={[
              { key: "created_at", label: "Timestamp", render: (r) => new Date(r.created_at).toLocaleString() },
              { key: "username", label: "User" },
              { key: "action", label: "Action" },
              { key: "entity_type", label: "Entity" },
              { key: "entity_id", label: "ID" },
              { key: "details", label: "Details", sortable: false, render: (r) => <span className="text-xs text-stone-500">{JSON.stringify(r.details)}</span> },
            ]}
            rows={logs}
          />
        )}

        {tab === "backup" && (
          <div className="flex flex-wrap items-center gap-4 py-4">
            <button onClick={() => api.downloadFile("/admin/backup", "cocosmart_backup.json")} className="btn-primary">
              <Download className="h-4 w-4" />
              <span>{t("admin.downloadBackup")}</span>
            </button>
            <label className="btn-secondary cursor-pointer">
              <Upload className="h-4 w-4" />
              <span>{t("admin.restoreBackup")}</span>
              <input type="file" accept=".json" onChange={handleRestoreFile} className="hidden" />
            </label>
          </div>
        )}

        {tab === "enquiries" && (
          <DataTable
            columns={[
              { key: "reference_code", label: t("admin.ref") },
              { key: "name", label: t("admin.contact") },
              { key: "email", label: t("admin.email") },
              { key: "phone", label: t("public.contactPage.phoneLabel") },
              { key: "product_name", label: t("admin.product"), render: (r) => r.product_name || r.inquiry_type },
              { key: "message", label: t("admin.message"), render: (r) => <span className="line-clamp-2 max-w-xs text-xs">{r.message}</span> },
              {
                key: "status",
                label: t("admin.status"),
                render: (r) => (
                  <select
                    value={r.status}
                    onChange={async (e) => {
                      await api.patch(`/public/enquiries/${r.id}`, { status: e.target.value });
                      await loadData();
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs dark:border-stone-700 dark:bg-stone-800"
                  >
                    <option value="new">{t("admin.statusNew")}</option>
                    <option value="contacted">{t("admin.statusContacted")}</option>
                    <option value="closed">{t("admin.statusClosed")}</option>
                  </select>
                ),
              },
              {
                key: "delete_enq",
                label: t("admin.delete"),
                sortable: false,
                render: (r) => (
                  <button
                    type="button"
                    onClick={() => handleDeleteEnquiry(r)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t("admin.delete")}</span>
                  </button>
                ),
              },
            ]}
            rows={enquiries}
          />
        )}
        {tab === "website" && user?.role === "owner" && <WebsiteEditorPanel />}
      </div>

      <Modal open={editUserModal} onClose={() => setEditUserModal(false)} title={`${t("admin.editUser")}: ${editingUser?.username || ""}`}>
        <form onSubmit={handleEditUser} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t("admin.fullName")}</label>
            <input required value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("admin.email")}</label>
              <input type="email" required value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("admin.role")}</label>
              <select value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} className="input-field">
                <option value="owner">Owner</option>
                <option value="manager">Manager</option>
                <option value="accountant">Accountant</option>
                <option value="operator">Operator</option>
                <option value="driver">Driver</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("admin.newPassword")}</label>
              <input type="password" minLength={6} value={editForm.password} onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} className="input-field" placeholder="Optional" />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={editForm.is_active} onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })} />
                <span>{t("admin.accountActive")}</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditUserModal(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>

      <Modal open={userModal} onClose={() => setUserModal(false)} title={t("admin.createUserTitle")}>
        <form onSubmit={handleCreateUser} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Username</label>
              <input required value={uForm.username} onChange={(e) => setUForm({ ...uForm, username: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Role</label>
              <select value={uForm.role} onChange={(e) => setUForm({ ...uForm, role: e.target.value })} className="input-field">
                <option value="owner">Owner</option>
                <option value="manager">Manager</option>
                <option value="accountant">Accountant</option>
                <option value="operator">Operator</option>
                <option value="driver">Driver</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Full Name</label>
            <input required value={uForm.full_name} onChange={(e) => setUForm({ ...uForm, full_name: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Email</label>
              <input type="email" required value={uForm.email} onChange={(e) => setUForm({ ...uForm, email: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Password (min 6 chars)</label>
              <input type="password" required minLength={6} value={uForm.password} onChange={(e) => setUForm({ ...uForm, password: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUserModal(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
