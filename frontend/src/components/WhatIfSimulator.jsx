import React, { useEffect, useState } from "react";
import { RotateCcw, Sliders, TrendingDown, TrendingUp } from "lucide-react";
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
import DataBadge from "./DataBadge";

const DEFAULT_PARAMS = {
  period_days: 30,
  coconut_selling_price_pct: 0,
  coconut_purchase_cost_pct: 0,
  coconut_volume_pct: 0,
  copra_selling_price_pct: 0,
  copra_purchase_cost_pct: 0,
  copra_volume_pct: 0,
  copra_moisture_loss_pct: 0,
  transport_cost_pct: 0,
  operating_expense_pct: 0,
};

const PRESETS = [
  { name: "Reset Baseline", params: DEFAULT_PARAMS },
  {
    name: "Copra Boom (+15% Price, +20% Vol)",
    params: { ...DEFAULT_PARAMS, copra_selling_price_pct: 15, copra_volume_pct: 20 },
  },
  {
    name: "Fuel & Transport Spike (+30%)",
    params: { ...DEFAULT_PARAMS, transport_cost_pct: 30, operating_expense_pct: 10 },
  },
  {
    name: "High Moisture Shrinkage (8%)",
    params: { ...DEFAULT_PARAMS, copra_moisture_loss_pct: 8 },
  },
];

export default function WhatIfSimulator() {
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const runSim = async (nextParams = params) => {
    setLoading(true);
    setErr("");
    try {
      const res = await api.post("/finance/what-if", nextParams);
      setResult(res);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSim(DEFAULT_PARAMS);
  }, []);

  const updateSlider = (key, val) => {
    const next = { ...params, [key]: Number(val) };
    setParams(next);
    runSim(next);
  };

  const applyPreset = (presetParams) => {
    setParams(presetParams);
    runSim(presetParams);
  };

  const sliders = [
    { key: "coconut_selling_price_pct", label: "Coconut Selling Price (%)", min: -40, max: 60 },
    { key: "coconut_purchase_cost_pct", label: "Coconut Purchase Cost (%)", min: -40, max: 60 },
    { key: "coconut_volume_pct", label: "Coconut Sales Volume (%)", min: -60, max: 100 },
    { key: "copra_selling_price_pct", label: "Copra Selling Price (%)", min: -40, max: 60 },
    { key: "copra_purchase_cost_pct", label: "Copra Purchase Cost (%)", min: -40, max: 60 },
    { key: "copra_volume_pct", label: "Copra Sales Volume (%)", min: -60, max: 100 },
    { key: "copra_moisture_loss_pct", label: "Extra Copra Moisture Loss (%)", min: 0, max: 25 },
    { key: "transport_cost_pct", label: "Transportation & Fuel Cost (%)", min: -50, max: 100 },
    { key: "operating_expense_pct", label: "Operating Expenses (%)", min: -50, max: 100 },
  ];

  const base = result?.baseline;
  const sim = result?.simulated;
  const delta = result?.delta;

  const chartData =
    base && sim
      ? [
          { metric: "Revenue", Baseline: base.total_revenue, Simulated: sim.total_revenue },
          { metric: "COGS", Baseline: base.total_cogs, Simulated: sim.total_cogs },
          { metric: "Transport", Baseline: base.total_transportation_expenses, Simulated: sim.total_transportation_expenses },
          { metric: "Net Profit", Baseline: base.net_profit, Simulated: sim.net_profit },
        ]
      : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-coco-700" />
            <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
              Interactive Business What-If Profit Simulator
            </h2>
          </div>
          <p className="text-xs text-stone-500">
            Anchored strictly to your actual PostgreSQL baseline; adjusts prices, volume, moisture shrinkage, and transport costs in real time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={params.period_days}
            onChange={(e) => updateSlider("period_days", e.target.value)}
            className="input-field w-40 py-1.5 text-xs"
          >
            <option value={14}>Baseline: 14 Days</option>
            <option value={30}>Baseline: 30 Days</option>
            <option value={60}>Baseline: 60 Days</option>
            <option value={0}>Baseline: All Time</option>
          </select>
          <button onClick={() => applyPreset(DEFAULT_PARAMS)} className="btn-secondary py-1.5 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            onClick={() => applyPreset(p.params)}
            className="rounded-full border border-coco-200 bg-coco-50 px-3 py-1 text-xs font-medium text-coco-800 hover:bg-coco-100 dark:border-coco-900 dark:bg-coco-950/40 dark:text-coco-300"
          >
            {p.name}
          </button>
        ))}
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</div>}

      {result?.status === "insufficient_data" ? (
        <div className="card-surface p-6 text-center text-sm text-stone-500">{result.message}</div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Sliders Panel */}
          <div className="card-surface space-y-3 p-5 xl:col-span-5">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-stone-600 dark:text-stone-300">
              Scenario Controls
            </h3>
            <div className="space-y-3">
              {sliders.map((s) => (
                <div key={s.key}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-stone-700 dark:text-stone-300">{s.label}</span>
                    <span className={`font-bold ${params[s.key] > 0 ? "text-emerald-600" : params[s.key] < 0 ? "text-rose-600" : "text-stone-500"}`}>
                      {params[s.key] > 0 ? "+" : ""}
                      {params[s.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step="1"
                    value={params[s.key]}
                    onChange={(e) => updateSlider(s.key, e.target.value)}
                    className="h-2 w-full cursor-pointer accent-coco-700"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Results & Chart */}
          <div className="space-y-4 xl:col-span-7">
            {base && sim && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="card-surface p-4">
                  <p className="text-xs text-stone-500">Actual DB Net Profit</p>
                  <p className="mt-1 font-display text-xl font-bold">{api.formatINR(base.net_profit)}</p>
                  <div className="mt-2"><DataBadge type="calculated" label="Actual Baseline" /></div>
                </div>
                <div className="card-surface p-4">
                  <p className="text-xs text-stone-500">Simulated Net Profit</p>
                  <p className="mt-1 font-display text-xl font-bold text-violet-700 dark:text-violet-300">
                    {api.formatINR(sim.net_profit)}
                  </p>
                  <div className="mt-2"><DataBadge type="aiEstimate" label="What-If Projection" /></div>
                </div>
                <div className="card-surface p-4">
                  <p className="text-xs text-stone-500">Profit Impact (Delta)</p>
                  <p className={`mt-1 flex items-center gap-1 font-display text-xl font-bold ${delta.net_profit_change >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {delta.net_profit_change >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                    <span>
                      {delta.net_profit_change >= 0 ? "+" : ""}
                      {api.formatINR(delta.net_profit_change)}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Margin: {base.profit_margin_percent}% → {sim.profit_margin_percent}%
                  </p>
                </div>
              </div>
            )}

            <div className="card-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold">Baseline vs Simulated Comparison (INR)</h3>
                {loading && <span className="text-xs text-stone-400">Updating...</span>}
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => api.formatINR(v)} />
                    <Legend />
                    <Bar dataKey="Baseline" fill="#15803d" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Simulated" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {result?.sensitivity_notes && (
              <div className="card-surface space-y-1.5 p-4 text-xs text-stone-600 dark:text-stone-300">
                <p className="font-bold text-stone-800 dark:text-white">Sensitivity Analysis (from actual baseline):</p>
                {result.sensitivity_notes.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
