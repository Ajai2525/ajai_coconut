import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Bot,
  BrainCircuit,
  Camera,
  CheckCircle2,
  History,
  Info,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingUp,
  Truck,
  Volume2,
  Warehouse,
} from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import DataBadge from "../components/DataBadge";
import WhatIfSimulator from "../components/WhatIfSimulator";

const SAMPLE_QUESTIONS = [
  "How many green coconuts did we sell today?",
  "What is our current black coconut stock?",
  "What is the total copra stock?",
  "Which customer has pending payments?",
  "What was this month's profit?",
  "Which category generated the highest revenue?",
  "How much did transportation cost this month?",
  "Which products may need restocking?",
  "இன்று எத்தனை பச்சை தேங்காய் விற்றோம்?",
  "தற்போதைய கொப்பரை இருப்பு என்ன?",
];

export default function AIIntelligenceCenter() {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState("price");
  const [overview, setOverview] = useState(null);
  const [qualityHistory, setQualityHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [selectedCat, setSelectedCat] = useState("green_coconut");
  const [priceType, setPriceType] = useState("sale");
  const [horizon, setHorizon] = useState(14);
  const [err, setErr] = useState("");

  // OpenCV Quality Upload state
  const [qFile, setQFile] = useState(null);
  const [qCat, setQCat] = useState("full_dry_copra");
  const [qMoisture, setQMoisture] = useState("");
  const [qDevice, setQDevice] = useState("Digital Capacitance Meter");
  const [qResult, setQResult] = useState(null);
  const [qLoading, setQLoading] = useState(false);

  // Assistant & Voice state
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [asking, setAsking] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);

  // Market Intelligence & Daily Summaries state
  const [marketIntel, setMarketIntel] = useState(null);
  const [dailySummaries, setDailySummaries] = useState([]);
  const [extForm, setExtForm] = useState({
    category_code: "green_coconut",
    market_name: "Pollachi APMC",
    source_name: "AGMARKNET",
    source_url: "https://agmarknet.gov.in",
    modal_price: "",
  });

  const loadAI = async () => {
    setLoading(true);
    setErr("");
    try {
      const [ov, qa, mkt] = await Promise.all([
        api.get(`/ai/overview?horizon_days=${horizon}&price_type=${priceType}`),
        api.get("/ai/quality-analysis"),
        api.get(`/ai/market-intelligence?horizon_days=${horizon}`),
      ]);
      setOverview(ov);
      setQualityHistory(qa.analyses || []);
      setMarketIntel(mkt);
      if (hasPermission("view_finance")) {
        api.get("/ai/daily-summaries").then((ds) => setDailySummaries(ds.summaries || [])).catch(() => {});
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasPermission("view_ai")) {
      loadAI();
    } else {
      setTab("assistant");
      setLoading(false);
    }
  }, [horizon, priceType]);

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      await api.post("/ai/retrain", { horizon_days: horizon });
      await loadAI();
    } catch (e) {
      setErr(e.message);
    } finally {
      setRetraining(false);
    }
  };

  const handleQualitySubmit = async (e) => {
    e.preventDefault();
    if (!qFile) return;
    setQLoading(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("image", qFile);
      fd.append("category_code", qCat);
      if (qMoisture !== "") fd.append("moisture_meter_percent", qMoisture);
      if (qDevice) fd.append("moisture_device", qDevice);
      const res = await api.upload("/ai/quality-analysis", fd);
      setQResult(res.analysis);
      setQualityHistory((prev) => [res.analysis, ...prev]);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setQLoading(false);
    }
  };

  const speakText = (text, lang) => {
    if (!speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "ta" ? "ta-IN" : "en-IN";
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const askAssistant = async (qText) => {
    const q = (qText || question).trim();
    if (!q) return;
    setAsking(true);
    setMessages((m) => [...m, { role: "user", text: q }]);
    if (!qText) setQuestion("");
    try {
      const langCode = voiceLang.startsWith("ta") ? "ta" : undefined;
      const res = await api.post("/ai/assistant", { question: q, language: langCode });
      setMessages((m) => [...m, { role: "assistant", ...res }]);
      if (res.answer) speakText(res.answer, res.language || (langCode || "en"));
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", answer: e.message, authorized: false }]);
    } finally {
      setAsking(false);
    }
  };

  const startVoiceInput = () => {
    const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      setErr("Voice recognition (Web Speech API) is not supported in this browser. Type your Tamil or English query directly.");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setListening(false);
      if (transcript) {
        setQuestion(transcript);
        askAssistant(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleAddExternalPrice = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/ai/market-prices", {
        ...extForm,
        category_code: selectedCat,
        modal_price: Number(extForm.modal_price),
      });
      setExtForm({ ...extForm, modal_price: "" });
      await loadAI();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const priceCats = overview?.price_predictions?.categories || [];
  const activePriceCat = priceCats.find((c) => c.category_code === selectedCat) || priceCats[0];
  const priceChartData = activePriceCat
    ? [
        ...(activePriceCat.historical || []).map((h) => ({ date: h.date, actual_price: h.price })),
        ...(activePriceCat.forecast || []).map((f) => ({
          date: f.date,
          predicted_price: f.predicted_price,
          range: [f.lower_bound, f.upper_bound],
        })),
      ]
    : [];

  const demandCats = overview?.demand_forecast?.categories || [];
  const activeDemandCat = demandCats.find((c) => c.category_code === selectedCat) || demandCats[0];
  const demandChartData = activeDemandCat
    ? [
        ...(activeDemandCat.historical_daily || []).map((h) => ({
          date: h.date,
          actual_qty: h.actual_qty ?? h.qty,
        })),
        ...(activeDemandCat.forecast || []).map((f) => ({
          date: f.date,
          predicted_qty: f.predicted_qty,
        })),
      ]
    : [];

  const stockPreds = overview?.stock_predictions || {};
  const profitIntel = overview?.profit_insights || {};
  const transportIntel = overview?.transport_intelligence || {};
  const anomalies = overview?.anomalies || {};
  const recs = overview?.recommendations?.recommendations || [];

  const resolveAnomaly = async (item, status = "resolved") => {
    try {
      await api.post("/ai/anomalies/resolve", {
        anomaly_key: item.anomaly_key,
        anomaly_type: item.anomaly_type,
        status,
        resolution_note: `${status} via AI Intelligence Center`,
      });
      await loadAI();
    } catch (e) {
      setErr(e.message);
    }
  };

  const tabs = [
    { id: "price", label: t("ai.tabs.price"), icon: TrendingUp, show: hasPermission("view_ai") },
    { id: "stock", label: t("ai.tabs.stock"), icon: Warehouse, show: hasPermission("view_ai") },
    { id: "quality", label: t("ai.tabs.quality"), icon: Camera, show: hasPermission("view_ai") },
    { id: "profit", label: t("ai.tabs.profit"), icon: Truck, show: hasPermission("view_ai") },
    { id: "anomalies", label: `Anomaly Detection (${anomalies?.summary?.open_count ?? 0})`, icon: ShieldAlert, show: hasPermission("view_ai") },
    { id: "simulator", label: "What-If Simulator", icon: Sliders, show: hasPermission("view_finance") },
    { id: "assistant", label: t("ai.tabs.assistant"), icon: Bot, show: true },
    { id: "recommendations", label: t("ai.tabs.recommendations"), icon: Sparkles, show: hasPermission("view_ai") },
    { id: "models", label: t("ai.tabs.models"), icon: History, show: hasPermission("view_ai") },
  ].filter((x) => x.show);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-coco-900 via-coco-800 to-emerald-900 p-6 text-white shadow-lg">
        <div>
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-6 w-6 text-coco-300" />
            <h1 className="font-display text-2xl font-extrabold">{t("ai.title")}</h1>
          </div>
          <p className="mt-1 text-sm text-coco-100/90">{t("ai.subtitle")}</p>
        </div>
        {hasPermission("manage_ai") && (
          <button
            onClick={handleRetrain}
            disabled={retraining}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-coco-900 shadow transition hover:bg-coco-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${retraining ? "animate-spin" : ""}`} />
            <span>{t("ai.retrainModels")}</span>
          </button>
        )}
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</div>}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tb) => {
          const Icon = tb.icon;
          return (
            <button
              key={tb.id}
              onClick={() => setTab(tb.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                tab === tb.id
                  ? "bg-coco-700 text-white shadow"
                  : "card-surface text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tb.label}</span>
            </button>
          );
        })}
      </div>

      {loading && <div className="card-surface p-8 text-center text-sm text-stone-500">{t("app.loading")}</div>}

      {/* TAB 1: Smart Price Prediction */}
      {!loading && tab === "price" && (
        <div className="space-y-6">
          <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex flex-wrap gap-2">
              {priceCats.map((c) => (
                <button
                  key={c.category_code}
                  onClick={() => setSelectedCat(c.category_code)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    selectedCat === c.category_code
                      ? "bg-coco-700 text-white"
                      : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  {t(`categories.${c.category_code}`)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select value={priceType} onChange={(e) => setPriceType(e.target.value)} className="input-field w-36 py-1.5 text-xs">
                <option value="sale">Selling Price</option>
                <option value="purchase">Purchase Price</option>
              </select>
              <select value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} className="input-field w-32 py-1.5 text-xs">
                <option value={7}>7 Days</option>
                <option value={14}>14 Days</option>
                <option value={30}>30 Days</option>
              </select>
            </div>
          </div>

          {activePriceCat && (
            <div className="card-surface space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                      {t(`categories.${activePriceCat.category_code}`)} ({activePriceCat.unit})
                    </h2>
                    <DataBadge type={activePriceCat.status === "trained" ? "aiEstimate" : "actual"} />
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Data Availability: {activePriceCat.data_availability?.observation_days} observation days over{" "}
                    {activePriceCat.data_availability?.span_days} day span ({activePriceCat.data_availability?.earliest_date || "N/A"} → {activePriceCat.data_availability?.latest_date || "N/A"})
                  </p>
                </div>
                {activePriceCat.status === "trained" && (
                  <div className="flex flex-wrap gap-3 text-xs">
                    <div className="rounded-xl bg-stone-100 px-3 py-2 dark:bg-stone-800">
                      <span className="text-stone-500">Latest Actual:</span>{" "}
                      <strong>{api.formatINR(activePriceCat.latest_actual_price)}</strong>
                    </div>
                    <div className="rounded-xl bg-violet-50 px-3 py-2 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200">
                      <span>{horizon}-Day Forecast:</span>{" "}
                      <strong>{api.formatINR(activePriceCat.predicted_end_price)}</strong> ({activePriceCat.expected_change_percent >= 0 ? "+" : ""}{activePriceCat.expected_change_percent}%)
                    </div>
                    <div className="rounded-xl bg-sky-50 px-3 py-2 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
                      MAE: <strong>{activePriceCat.metrics?.mae}</strong> | RMSE: <strong>{activePriceCat.metrics?.rmse}</strong> | {activePriceCat.uncertainty_band}
                    </div>
                  </div>
                )}
              </div>

              {activePriceCat.status !== "trained" ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mx-auto mb-2 h-6 w-6" />
                  <p className="font-bold">{t("ai.insufficientData")}</p>
                  <p className="mt-1 text-xs">
                    Found {activePriceCat.data_availability?.observation_days} dated price records (need ≥ {activePriceCat.data_availability?.required_observation_days} records spanning ≥ {activePriceCat.data_availability?.required_span_days} days). CocoSmart never fabricates predictions.
                  </p>
                </div>
              ) : (
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={priceChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Area type="monotone" dataKey="range" name="90% Confidence Band" fill="#ddd6fe" stroke="none" fillOpacity={0.5} />
                      <Line type="monotone" dataKey="actual_price" name="Actual Historical Price" stroke="#15803d" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="predicted_price" name="AI Predicted Price" stroke="#7c3aed" strokeWidth={2.5} strokeDasharray="5 5" dot={{ r: 2 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {/* Verified External Market Price Intelligence */}
          {(() => {
            const mktCat = (marketIntel?.categories || []).find((c) => c.category_code === selectedCat);
            const extList = mktCat?.verified_external_prices || [];
            return (
              <div className="card-surface space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold">
                      Verified External Market Price Intelligence — {t(`categories.${selectedCat}`)}
                    </h3>
                    <p className="text-xs text-stone-500">
                      Compares internal selling prices with verified mandi benchmarks (AGMARKNET / Coconut Development Board). External prices are never fabricated.
                    </p>
                  </div>
                  <DataBadge type="actual" label="Verified External Sources Only" />
                </div>

                {mktCat?.latest_external_benchmark ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                      <span className="text-stone-500">Latest Verified Benchmark</span>
                      <p className="text-base font-bold">{api.formatINR(mktCat.latest_external_benchmark.modal_price)}</p>
                      <span className="text-stone-400">
                        {mktCat.latest_external_benchmark.market_name} ({mktCat.latest_external_benchmark.source_name})
                      </span>
                    </div>
                    <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                      <span className="text-stone-500">Spread vs Market</span>
                      <p className="text-base font-bold">
                        {mktCat.spread_vs_market ? `${mktCat.spread_vs_market.diff_inr >= 0 ? "+" : ""}${api.formatINR(mktCat.spread_vs_market.diff_inr)} (${mktCat.spread_vs_market.diff_percent}%)` : "—"}
                      </p>
                      <span className="capitalize text-stone-400">{mktCat.market_position.replace(/_/g, " ")}</span>
                    </div>
                    <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                      <span className="text-stone-500">Verified External Quotes</span>
                      <p className="text-base font-bold">{extList.length}</p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-800/60 dark:text-stone-300">
                    No verified external market benchmark recorded yet for {t(`categories.${selectedCat}`)}. Add a verified quote below to benchmark against internal trends.
                  </div>
                )}

                {hasPermission("manage_ai") && (
                  <form onSubmit={handleAddExternalPrice} className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                    <input required placeholder="Market (e.g. Pollachi APMC)" value={extForm.market_name} onChange={(e) => setExtForm({ ...extForm, market_name: e.target.value })} className="input-field text-xs" />
                    <input required placeholder="Source (e.g. AGMARKNET)" value={extForm.source_name} onChange={(e) => setExtForm({ ...extForm, source_name: e.target.value })} className="input-field text-xs" />
                    <input placeholder="Source URL" value={extForm.source_url} onChange={(e) => setExtForm({ ...extForm, source_url: e.target.value })} className="input-field text-xs" />
                    <input type="number" step="0.01" min="0.01" required placeholder="Verified Price (INR)" value={extForm.modal_price} onChange={(e) => setExtForm({ ...extForm, modal_price: e.target.value })} className="input-field text-xs" />
                    <button type="submit" className="btn-secondary text-xs">
                      <Plus className="h-3.5 w-3.5" />
                      <span>Save Verified Quote</span>
                    </button>
                  </form>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 2: Smart Stock & Demand Forecasting */}
      {!loading && tab === "stock" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {(stockPreds.categories || []).map((s) => (
              <div key={s.category_code} className="card-surface space-y-2 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold">{t(`categories.${s.category_code}`)}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      s.shortage_risk === "critical" || s.shortage_risk === "high"
                        ? "bg-rose-100 text-rose-800"
                        : s.shortage_risk === "moderate"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    Risk: {s.shortage_risk}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-800">
                    <span className="text-stone-500">Current Stock</span>
                    <p className="font-bold">{s.current_stock} {s.unit}</p>
                  </div>
                  <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-800">
                    <span className="text-stone-500">Est. {horizon}d Demand</span>
                    <p className="font-bold">{s.expected_demand_horizon} {s.unit}</p>
                  </div>
                  <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-800">
                    <span className="text-stone-500">Suggested Reorder</span>
                    <p className="font-bold text-coco-700 dark:text-coco-400">+{s.recommended_reorder_qty} {s.unit}</p>
                  </div>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300">{s.explanation}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <DataBadge type="aiEstimate" />
                  {hasPermission("manage_ai") && (
                    <label className="flex items-center gap-1.5 text-[11px] text-stone-500">
                      <span>Lead Time (days):</span>
                      <input
                        type="number"
                        min="1"
                        max="90"
                        defaultValue={s.lead_time_days || 3}
                        onBlur={async (e) => {
                          const val = Number(e.target.value);
                          if (val >= 1 && val !== s.lead_time_days) {
                            await api.patch(`/ai/stock-settings/${s.category_code}`, { lead_time_days: val });
                            await loadAI();
                          }
                        }}
                        className="w-14 rounded-lg border border-stone-300 px-1.5 py-0.5 text-center text-xs dark:border-stone-700 dark:bg-stone-800"
                      />
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Demand Forecast Chart */}
          <div className="card-surface space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Demand Forecasting (Historical vs Predicted Sales)</h2>
                <p className="text-xs text-stone-500">
                  High Demand: {(overview?.demand_forecast?.high_demand_products || []).map((x) => `${x.category_name} (${x.expected_total} ${x.unit})`).join(" • ") || "N/A"}
                </p>
              </div>
              <select value={selectedCat} onChange={(e) => setSelectedCat(e.target.value)} className="input-field w-56 text-xs">
                {demandCats.map((c) => (
                  <option key={c.category_code} value={c.category_code}>{t(`categories.${c.category_code}`)}</option>
                ))}
              </select>
            </div>
            {activeDemandCat?.status === "trained" ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={demandChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="actual_qty" name={`Actual Sold (${activeDemandCat.unit})`} fill="#16a34a" />
                    <Line type="monotone" dataKey="predicted_qty" name={`Predicted Demand (${activeDemandCat.unit})`} stroke="#7c3aed" strokeWidth={2.5} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-stone-500">{t("ai.insufficientData")}</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AI Visual Quality (OpenCV + Separate Moisture Meter) */}
      {!loading && tab === "quality" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-surface space-y-4 p-6">
            <h2 className="font-display text-lg font-bold">{t("ai.tabs.quality")}</h2>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <Info className="mb-1 inline h-4 w-4 me-1" />
              <strong>Scientific Integrity:</strong> Optical image analysis evaluates only visible external traits (colour, contour size/shape, surface texture, and visible blemishes). Ordinary photos cannot determine internal quality, moisture %, or chemical/sulphur content. Record actual moisture-meter readings separately below.
            </div>
            <form onSubmit={handleQualitySubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Product Category</label>
                <select value={qCat} onChange={(e) => setQCat(e.target.value)} className="input-field">
                  {["green_coconut", "black_coconut", "full_dry_copra", "half_dry_copra", "without_sulphur_copra"].map((c) => (
                    <option key={c} value={c}>{t(`categories.${c}`)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t("ai.uploadImage")}</label>
                <input type="file" accept="image/*" required onChange={(e) => setQFile(e.target.files?.[0] || null)} className="input-field" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("ai.actualMoistureNote")} (%)</label>
                  <input type="number" step="0.1" min="0" max="95" placeholder="Optional meter %" value={qMoisture} onChange={(e) => setQMoisture(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Moisture Meter Device</label>
                  <input type="text" value={qDevice} onChange={(e) => setQDevice(e.target.value)} className="input-field" />
                </div>
              </div>
              <button type="submit" disabled={qLoading} className="btn-primary w-full">
                <Camera className="h-4 w-4" />
                <span>{qLoading ? t("app.loading") : t("ai.analyzeImage")}</span>
              </button>
            </form>

            {qResult && (
              <div className="space-y-2 rounded-2xl border border-coco-200 bg-coco-50/50 p-4 text-sm dark:border-coco-900 dark:bg-coco-950/30">
                <div className="flex items-center justify-between">
                  <div>
                    <strong className="text-coco-800 dark:text-coco-300">{qResult.visual_grade_estimate}</strong>
                    <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                      Defect Class: {(qResult.defect_class || "healthy_intact").replace(/_/g, " ")} ({qResult.defect_confidence_percent}% confidence)
                    </p>
                  </div>
                  <DataBadge type="aiEstimate" label="OpenCV Defect Classifier" />
                </div>
                {qResult.class_probabilities && (
                  <div className="space-y-1 pt-1 text-[11px]">
                    {Object.entries(qResult.class_probabilities).map(([cls, prob]) => (
                      <div key={cls} className="flex items-center gap-2">
                        <span className="w-40 capitalize text-stone-600 dark:text-stone-300">{cls.replace(/_/g, " ")}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                          <div className="h-full bg-coco-600" style={{ width: `${prob}%` }} />
                        </div>
                        <span className="w-10 text-end font-semibold">{prob}%</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div><strong>Dominant Colour:</strong> {qResult.dominant_color_label}</div>
                  <div><strong>External Damage/Blemish:</strong> {qResult.damage_area_percent}%</div>
                  <div><strong>Contour Area:</strong> {qResult.estimated_size_px} px²</div>
                  <div><strong>Circularity / Aspect:</strong> {qResult.circularity} / {qResult.aspect_ratio}</div>
                  <div><strong>Surface Roughness:</strong> {qResult.surface_roughness_score}/100</div>
                  <div><strong>Actual Moisture Meter:</strong> {qResult.moisture_meter_percent != null ? `${qResult.moisture_meter_percent}%` : "Not entered"}</div>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300">{qResult.visual_summary}</p>
              </div>
            )}
          </div>

          <div className="card-surface space-y-3 p-6">
            <h3 className="font-display text-base font-bold">Recent Visual Quality Logs</h3>
            <div className="max-h-[480px] space-y-2.5 overflow-y-auto">
              {qualityHistory.length === 0 && <p className="text-sm text-stone-500">{t("app.noData")}</p>}
              {qualityHistory.map((item) => (
                <div key={item.id} className="rounded-xl border border-stone-200 p-3 text-xs dark:border-stone-800">
                  <div className="flex justify-between font-semibold">
                    <span>{t(`categories.${item.category_code}`)} — {item.visual_grade_estimate}</span>
                    <span>Damage: {item.damage_area_percent}%</span>
                  </div>
                  <p className="mt-1 text-stone-500">
                    Colour: {item.dominant_color_label} • Moisture Meter: {item.moisture_meter_percent != null ? `${item.moisture_meter_percent}%` : "N/A"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AI Profit & Transportation Intelligence */}
      {!loading && tab === "profit" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-surface space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">AI Business Profit Insights</h2>
              <DataBadge type="calculated" />
            </div>
            <div className="space-y-2 text-sm">
              {(profitIntel.narrative_insights || []).map((line, i) => (
                <div key={i} className="flex items-start gap-2 rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
            {(profitIntel.unusual_expenses || []).length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-bold uppercase text-rose-600">Outlier Expenses (IsolationForest)</h4>
                {profitIntel.unusual_expenses.map((u) => (
                  <div key={u.id} className="mb-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                    <strong>{u.description}</strong> ({u.expense_date}) — {u.reason}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card-surface space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">AI Transportation Intelligence</h2>
              <DataBadge type="aiEstimate" label="Fleet Analytics" />
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                <span className="text-stone-500">Avg Cost / Trip</span>
                <p className="text-sm font-bold">{api.formatINR(transportIntel.summary?.avg_cost_per_trip)}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                <span className="text-stone-500">Avg Cost / Kg</span>
                <p className="text-sm font-bold">{api.formatINR(transportIntel.summary?.avg_cost_per_kg)}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3 dark:bg-stone-800">
                <span className="text-stone-500">Delivery Rate</span>
                <p className="text-sm font-bold">{transportIntel.summary?.delivery_completion_rate || 0}%</p>
              </div>
            </div>

            {(transportIntel.cost_optimizations || []).length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase text-coco-700 dark:text-coco-400">
                  AI Cost Optimisation Opportunities (Est. Savings: {api.formatINR(transportIntel.summary?.estimated_optimization_savings)})
                </h4>
                {transportIntel.cost_optimizations.map((opt, idx) => (
                  <div key={idx} className="rounded-xl border border-coco-200 bg-coco-50 p-3 text-xs text-coco-900 dark:border-coco-900 dark:bg-coco-950/40 dark:text-coco-200">
                    <strong>{opt.title}</strong> — {opt.reason}
                  </div>
                ))}
              </div>
            )}

            {(transportIntel.unusual_or_inefficient_trips || []).length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase text-amber-700">Flagged Unusual / Inefficient Trips</h4>
                {transportIntel.unusual_or_inefficient_trips.map((tr) => (
                  <div key={tr.trip_id} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    <strong>{tr.trip_code}</strong> ({tr.route}) — {tr.reasons.join(" ")}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: AI Anomaly Detection */}
      {!loading && tab === "anomalies" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="card-surface p-4">
              <p className="text-xs text-stone-500">Total Detected</p>
              <p className="mt-1 font-display text-2xl font-bold">{anomalies.summary?.total_anomalies || 0}</p>
              <p className="text-xs text-amber-600">{anomalies.summary?.open_count || 0} open</p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-stone-500">Unusual Expenses</p>
              <p className="mt-1 font-display text-2xl font-bold text-rose-600">{anomalies.summary?.expense_anomaly_count || 0}</p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-stone-500">Stock Discrepancies</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-600">{anomalies.summary?.stock_discrepancy_count || 0}</p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-stone-500">Duplicate Transactions</p>
              <p className="mt-1 font-display text-2xl font-bold text-sky-600">{anomalies.summary?.duplicate_tx_count || 0}</p>
            </div>
          </div>

          {[
            { title: "Unusual Expenses (IsolationForest + Robust Z-Score)", list: anomalies.unusual_expenses || [] },
            { title: "Stock & Transit Weight Discrepancies", list: anomalies.stock_discrepancies || [] },
            { title: "Potential Duplicate Transactions", list: anomalies.duplicate_transactions || [] },
          ].map((sec) => (
            <div key={sec.title} className="card-surface space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">{sec.title}</h3>
                <DataBadge type="aiEstimate" label="AI Anomaly Detector" />
              </div>
              {sec.list.length === 0 ? (
                <p className="text-xs text-stone-500">No anomalies detected in this category.</p>
              ) : (
                <div className="space-y-2.5">
                  {sec.list.map((item) => (
                    <div key={item.anomaly_key} className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 p-3.5 text-xs dark:border-stone-800 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 font-bold uppercase ${item.severity === "high" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                            {item.severity}
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{item.title}</span>
                          <span className="text-stone-400">Confidence: {item.confidence_percent}%</span>
                          <span className={`rounded-full px-2 py-0.5 font-semibold ${item.status === "open" ? "bg-sky-100 text-sky-800" : "bg-emerald-100 text-emerald-800"}`}>
                            {item.status}
                          </span>
                        </div>
                        <p className="text-stone-600 dark:text-stone-300">{item.reason}</p>
                      </div>
                      {item.status === "open" && hasPermission("manage_finance") && (
                        <div className="flex shrink-0 gap-2">
                          <button onClick={() => resolveAnomaly(item, "resolved")} className="rounded-lg bg-coco-700 px-3 py-1.5 font-semibold text-white hover:bg-coco-800">
                            Resolve
                          </button>
                          <button onClick={() => resolveAnomaly(item, "dismissed")} className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium hover:bg-stone-100 dark:border-stone-700">
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB: What-If Profit Simulator */}
      {!loading && tab === "simulator" && (
        <div className="card-surface p-6">
          <WhatIfSimulator />
        </div>
      )}

      {/* TAB 5: Conversational AI Business Assistant */}
      {tab === "assistant" && (
        <div className="card-surface space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold">{t("ai.tabs.assistant")} (English & தமிழ் Voice)</h2>
              <p className="text-xs text-stone-500">Voice & text queries answered strictly from authorized database records with RBAC enforcement.</p>
            </div>
            <div className="flex items-center gap-2">
              <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)} className="input-field w-32 py-1 text-xs">
                <option value="en-IN">English (IN)</option>
                <option value="ta-IN">தமிழ் (Tamil)</option>
              </select>
              <button
                type="button"
                onClick={() => setSpeakReplies((s) => !s)}
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium ${speakReplies ? "border-coco-300 bg-coco-50 text-coco-800" : "border-stone-200 text-stone-500"}`}
                title="Toggle spoken replies"
              >
                <Volume2 className="inline h-3.5 w-3.5 me-1" />
                {speakReplies ? "Voice On" : "Voice Off"}
              </button>
              <DataBadge type="actual" label="RBAC-Protected DB Grounded" />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_QUESTIONS.map((sq) => (
              <button
                key={sq}
                onClick={() => askAssistant(sq)}
                className="rounded-full border border-coco-200 bg-coco-50 px-3 py-1 text-xs font-medium text-coco-800 hover:bg-coco-100 dark:border-coco-900 dark:bg-coco-950/50 dark:text-coco-300"
              >
                {sq}
              </button>
            ))}
          </div>

          <div className="h-80 space-y-3 overflow-y-auto rounded-2xl border border-stone-200 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-950">
            {messages.length === 0 && (
              <p className="text-center text-sm text-stone-500">Click a sample question above or type your business query below.</p>
            )}
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm ${
                    m.role === "user"
                      ? "bg-coco-700 text-white"
                      : m.authorized === false
                      ? "border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
                      : "border border-stone-200 bg-white text-stone-800 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100"
                  }`}
                >
                  <p>{m.answer || m.text}</p>
                  {m.role === "assistant" && (
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px] opacity-80">
                      <span>Source: {m.data_type}</span>
                      <span>• Period: {m.date_range}</span>
                      <span>• Mode: {m.mode}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askAssistant();
            }}
            className="flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={voiceLang.startsWith("ta") ? "தமிழில் கேளுங்கள் (எ.கா. 'இன்று எத்தனை பச்சை தேங்காய் விற்றோம்?')" : t("ai.askPlaceholder")}
              className="input-field flex-1"
            />
            <button
              type="button"
              onClick={startVoiceInput}
              className={`btn-secondary ${listening ? "border-rose-400 bg-rose-50 text-rose-700" : ""}`}
              title="Voice Input (Tamil / English)"
            >
              {listening ? <MicOff className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4 text-coco-700" />}
              <span>{listening ? "Listening..." : "Speak"}</span>
            </button>
            <button type="submit" disabled={asking} className="btn-primary">
              <Send className="h-4 w-4" />
              <span>{t("ai.askButton")}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 6: Smart Business Recommendations */}
      {!loading && tab === "recommendations" && (
        <div className="space-y-3">
          {recs.length === 0 && <div className="card-surface p-8 text-center text-sm text-stone-500">No urgent recommendations right now.</div>}
          {recs.map((r) => (
            <div key={r.id} className="card-surface flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${r.priority === "high" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                    {r.priority}
                  </span>
                  <h3 className="font-display text-base font-bold">{r.title}</h3>
                  <DataBadge type="aiRecommendation" />
                </div>
                <p className="text-sm text-stone-600 dark:text-stone-300">{r.reason}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 7: Model Performance & Prediction History */}
      {!loading && tab === "models" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-surface p-5">
            <h3 className="mb-3 font-display text-base font-bold">Model Training & Evaluation Runs</h3>
            <div className="max-h-96 space-y-2 overflow-y-auto text-xs">
              {(overview?.model_runs || []).map((run) => (
                <div key={run.id} className="rounded-xl border border-stone-200 p-3 dark:border-stone-800">
                  <div className="flex justify-between font-semibold">
                    <span>{run.model_type} — {t(`categories.${run.category_code}`)}</span>
                    <span className={run.status === "trained" ? "text-emerald-600" : "text-amber-600"}>{run.status}</span>
                  </div>
                  <p className="mt-1 text-stone-500">
                    Samples: {run.training_samples} | MAE: {run.mae ?? "—"} | RMSE: {run.rmse ?? "—"} | R²: {run.r2_score ?? "—"}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="card-surface p-5">
            <h3 className="mb-3 font-display text-base font-bold">Saved Prediction History</h3>
            <div className="max-h-96 space-y-2 overflow-y-auto text-xs">
              {(overview?.prediction_history || []).map((p) => (
                <div key={p.id} className="flex justify-between rounded-xl border border-stone-200 p-3 dark:border-stone-800">
                  <span>{p.prediction_type.toUpperCase()} • {t(`categories.${p.category_code}`)} • {p.target_date}</span>
                  <strong>{p.predicted_value} ({p.lower_bound}–{p.upper_bound})</strong>
                </div>
              ))}
            </div>
          </div>

          {hasPermission("view_finance") && (
            <div className="card-surface p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-bold">Automated Daily AI Business Summaries</h3>
                {hasPermission("manage_ai") && (
                  <button
                    onClick={async () => {
                      await api.post("/ai/daily-summaries/generate", {});
                      await loadAI();
                    }}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Generate Today&apos;s Summary
                  </button>
                )}
              </div>
              <div className="space-y-2 text-xs">
                {dailySummaries.map((ds) => (
                  <div key={ds.summary_date} className="rounded-xl border border-stone-200 p-3 dark:border-stone-800">
                    <div className="flex flex-wrap justify-between font-semibold">
                      <span>{ds.summary_date}</span>
                      <span>Revenue: {api.formatINR(ds.total_revenue)} • Net Profit: {api.formatINR(ds.net_profit)} • Open Anomalies: {ds.anomalies_count}</span>
                    </div>
                    <p className="mt-1 text-stone-600 dark:text-stone-300">{ds.summary_text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
