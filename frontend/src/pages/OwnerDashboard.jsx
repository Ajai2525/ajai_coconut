import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  BrainCircuit,
  Clock,
  IndianRupee,
  Leaf,
  Package,
  TrendingUp,
  Truck,
  Wrench,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import StatCard from "../components/StatCard";
import DataBadge from "../components/DataBadge";

export default function OwnerDashboard() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [aiSummary, setAiSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/dashboard/overview")
      .then((res) => {
        setData(res);
        if (res.financials) {
          api.get("/ai/daily-summaries").then((ds) => setAiSummary((ds.summaries || [])[0] || null)).catch(() => {});
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-stone-500">{t("app.loading")}</div>;
  }
  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
        {error}
      </div>
    );
  }

  const fin = data?.financials;
  const comb = fin?.combined;
  const stocks = data?.stocks;
  const bal = data?.balances;
  const monthly = data?.monthly_performance || [];
  const alerts = data?.alerts || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">
            {t("dashboard.title")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("dashboard.subtitle")}</p>
        </div>
        <Link to="/portal/ai-center" className="btn-primary">
          <BrainCircuit className="h-4 w-4" />
          <span>{t("nav.aiCenter")}</span>
        </Link>
      </div>

      {/* Empty State Banner when DB has zero transactions */}
      {!data?.has_data && (
        <div className="card-surface border-dashed border-coco-300 bg-coco-50/50 p-8 text-center dark:border-coco-800 dark:bg-coco-950/20">
          <Leaf className="mx-auto h-10 w-10 text-coco-600" />
          <h3 className="mt-3 font-display text-lg font-bold text-stone-900 dark:text-white">
            {t("app.noData")}
          </h3>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{t("app.emptyStateHint")}</p>
        </div>
      )}

      {/* Primary KPI Grid */}
      {comb && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            title={t("dashboard.coconutRevenue")}
            value={api.formatINR(comb.coconut_revenue)}
            icon={Leaf}
            badgeType="actual"
            accent="green"
          />
          <StatCard
            title={t("dashboard.copraRevenue")}
            value={api.formatINR(comb.copra_revenue)}
            icon={Package}
            badgeType="actual"
            accent="amber"
          />
          <StatCard
            title={t("dashboard.totalRevenue")}
            value={api.formatINR(comb.total_revenue)}
            icon={IndianRupee}
            badgeType="calculated"
            accent="blue"
          />
          <StatCard
            title={t("dashboard.totalExpenses")}
            value={api.formatINR(comb.total_expenses)}
            subtitle={`${t("dashboard.transportExpenses")}: ${api.formatINR(comb.total_transportation_expenses)}`}
            icon={Truck}
            badgeType="calculated"
            accent="rose"
          />
          <StatCard
            title={t("dashboard.netProfit")}
            value={api.formatINR(comb.net_profit)}
            subtitle={`Margin: ${comb.profit_margin_percent}%`}
            icon={TrendingUp}
            badgeType="calculated"
            accent="green"
          />
        </div>
      )}

      {/* Secondary KPI Grid: Stock & Pending Balances */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t("dashboard.coconutStock")}
          value={`${Number(stocks?.coconut_total_pieces || 0).toLocaleString()} ${t("dashboard.pieces")}`}
          subtitle={stocks?.coconut_categories?.map((c) => `${t(`categories.${c.category_code}`)}: ${c.current_stock}`).join(" | ")}
          icon={Leaf}
          badgeType="actual"
          accent="green"
        />
        <StatCard
          title={t("dashboard.copraStock")}
          value={`${Number(stocks?.copra_total_kg || 0).toLocaleString()} ${t("dashboard.kg")}`}
          subtitle={`${stocks?.copra_total_tonnes || 0} ${t("dashboard.tonnes")} • ${stocks?.copra_total_bags || 0} ${t("dashboard.bags")}`}
          icon={Package}
          badgeType="actual"
          accent="amber"
        />
        {bal && (
          <>
            <StatCard
              title={t("dashboard.pendingReceivables")}
              value={api.formatINR(bal.total_receivable)}
              subtitle={`${bal.pending_customers.length} customer(s)`}
              icon={Clock}
              badgeType="actual"
              accent="blue"
            />
            <StatCard
              title={t("dashboard.pendingPayables")}
              value={api.formatINR(bal.total_payable)}
              subtitle={`${bal.pending_suppliers.length} supplier(s)`}
              icon={IndianRupee}
              badgeType="actual"
              accent="rose"
            />
          </>
        )}
      </div>

      {/* Charts & Today's Summary */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="card-surface p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-stone-900 dark:text-white">
                {t("dashboard.monthlyPerformance")}
              </h2>
              <p className="text-xs text-stone-500">Coconut, Copra, Expenses & Net Profit (INR)</p>
            </div>
            <DataBadge type="calculated" />
          </div>
          {monthly.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => api.formatINR(v)} />
                  <Legend />
                  <Bar dataKey="coconut_revenue" name="Coconut Rev" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="copra_revenue" name="Copra Rev" fill="#d97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="total_expenses" name="Total Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="net_profit" name="Net Profit" fill="#0284c7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-stone-500">{t("app.noData")}</div>
          )}
        </div>

        {/* Today's Summary & Operational Alerts */}
        <div className="space-y-4">
          <div className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-stone-900 dark:text-white">
                {t("dashboard.todaySummary")}
              </h3>
              <DataBadge type="actual" />
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-500">Coconut Sold</span>
                <span className="font-semibold">{data?.daily_summary?.coconut_sold_pieces || 0} {t("dashboard.pieces")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Copra Sold</span>
                <span className="font-semibold">{data?.daily_summary?.copra_sold_kg || 0} {t("dashboard.kg")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Trips Today</span>
                <span className="font-semibold">{data?.daily_summary?.today_trips || 0}</span>
              </div>
              {data?.daily_summary?.today_revenue !== null && (
                <div className="flex justify-between border-t border-stone-200 pt-2 dark:border-stone-800">
                  <span className="font-medium text-stone-700 dark:text-stone-300">Today Revenue</span>
                  <span className="font-bold text-coco-700 dark:text-coco-400">
                    {api.formatINR(data?.daily_summary?.today_revenue)}
                  </span>
                </div>
              )}
              {aiSummary && (
                <div className="mt-2 rounded-xl bg-coco-50 p-3 text-xs text-coco-900 dark:bg-coco-950/40 dark:text-coco-200">
                  <p className="font-bold">Automated AI Daily Brief ({aiSummary.summary_date})</p>
                  <p className="mt-1">{aiSummary.summary_text}</p>
                </div>
              )}
            </div>
          </div>

          <div className="card-surface p-5">
            <h3 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-stone-900 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <span>{t("dashboard.alerts")}</span>
            </h3>
            <div className="space-y-2 text-xs">
              {(alerts.low_stock || []).map((s) => (
                <div key={s.category_code} className="rounded-xl bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <strong>{t("dashboard.lowStockAlerts")}:</strong> {t(`categories.${s.category_code}`)} ({s.current_stock} {s.base_unit})
                </div>
              ))}
              {(alerts.vehicle_maintenance_due || []).map((v) => (
                <div key={v.id} className="flex items-center gap-2 rounded-xl bg-rose-50 p-2.5 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                  <Wrench className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong>{v.registration_number}:</strong> Maintenance due ({v.odometer_km} km)
                  </span>
                </div>
              ))}
              {(alerts.pending_customer_reminders || []).slice(0, 3).map((c) => (
                <div key={c.party_id} className="rounded-xl bg-sky-50 p-2.5 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
                  <strong>{c.name}:</strong> {api.formatINR(c.receivable_balance)} pending
                </div>
              ))}
              {!alerts.low_stock?.length && !alerts.vehicle_maintenance_due?.length && !alerts.pending_customer_reminders?.length && (
                <p className="text-stone-500">All operations healthy. No active alerts.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
