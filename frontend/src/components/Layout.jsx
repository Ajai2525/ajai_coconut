import React, { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BrainCircuit,
  ExternalLink,
  Globe,
  IndianRupee,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Moon,
  Package,
  QrCode,
  ShieldCheck,
  Sun,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { LANGUAGES } from "../i18n";
import { api } from "../api/client";
import OfflineSyncControl from "./OfflineSyncControl";
import BrandLogo from "./BrandLogo";

export default function Layout() {
  const { t, i18n } = useTranslation();
  const { user, logout, hasPermission } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: "/portal", label: t("nav.dashboard"), icon: LayoutDashboard, show: hasPermission("view_dashboard") },
    { to: "/portal/ai-center", label: t("nav.aiCenter"), icon: BrainCircuit, show: hasPermission("view_ai") || user?.role === "driver" },
    { to: "/portal/coconut", label: t("nav.coconut"), icon: Leaf, show: hasPermission("view_dashboard") },
    { to: "/portal/copra", label: t("nav.copra"), icon: Package, show: hasPermission("view_dashboard") },
    { to: "/portal/transport", label: t("nav.transport"), icon: Truck, show: hasPermission("view_dashboard") || hasPermission("view_transport") },
    { to: "/portal/parties", label: t("nav.parties"), icon: Users, show: hasPermission("manage_parties") },
    { to: "/portal/finance", label: t("nav.finance"), icon: IndianRupee, show: hasPermission("view_finance") },
    { to: "/portal/batches", label: t("nav.batches"), icon: QrCode, show: hasPermission("view_dashboard") },
    { to: "/portal/admin", label: t("nav.admin"), icon: ShieldCheck, show: hasPermission("manage_users") || hasPermission("view_audit") },
  ].filter((n) => n.show);

  const handleLanguageChange = async (e) => {
    const lang = e.target.value;
    await i18n.changeLanguage(lang);
    try {
      await api.patch("/auth/language", { language: lang });
    } catch {}
  };

  return (
    <div className="flex min-h-screen bg-stone-50 dark:bg-stone-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 z-40 flex w-72 flex-col border-e border-stone-200 bg-white transition-transform duration-200 dark:border-stone-800 dark:bg-stone-900 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 dark:border-stone-800">
          <Link to="/portal">
            <BrandLogo darkText />
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X className="h-5 w-5 text-stone-500" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/portal"}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-coco-700 text-white shadow-sm"
                      : "text-stone-700 hover:bg-coco-50 hover:text-coco-800 dark:text-stone-300 dark:hover:bg-stone-800"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 p-4 dark:border-stone-800">
          <div className="mb-3 rounded-xl bg-stone-100 p-3 dark:bg-stone-800/70">
            <p className="truncate text-sm font-semibold text-stone-900 dark:text-white">
              {user?.full_name}
            </p>
            <p className="text-xs uppercase tracking-wider text-coco-700 dark:text-coco-400">
              {user?.role}
            </p>
          </div>
          <div className="mb-2 space-y-2">
            {user?.role === "owner" && (
              <Link
                to="/portal/admin?tab=website"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{t("admin.editWebsiteShort")}</span>
              </Link>
            )}
            <Link to="/" className="btn-secondary w-full justify-center text-xs">
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{t("public.actions.publicWebsite")}</span>
            </Link>
          </div>
          <button onClick={logout} className="btn-secondary w-full justify-center text-rose-600 dark:text-rose-400">
            <LogOut className="h-4 w-4" />
            <span>{t("app.logout")}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-stone-800 dark:bg-stone-900/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-stone-200 p-2 text-stone-600 lg:hidden dark:border-stone-700 dark:text-stone-300"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden text-xs font-medium text-stone-500 sm:inline dark:text-stone-400">
              {t("app.tagline")}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <OfflineSyncControl />
            <div className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 dark:border-stone-700 dark:bg-stone-800">
              <Globe className="h-4 w-4 text-coco-700 dark:text-coco-400" />
              <select
                value={i18n.language}
                onChange={handleLanguageChange}
                aria-label={t("app.language")}
                className="bg-transparent text-xs font-medium text-stone-800 outline-none dark:text-stone-100"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="dark:bg-stone-900">
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={toggleTheme}
              className="rounded-xl border border-stone-200 p-2 text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              title={dark ? t("app.lightTheme") : t("app.darkTheme")}
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
