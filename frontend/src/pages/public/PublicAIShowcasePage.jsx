import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  Boxes,
  BrainCircuit,
  Camera,
  Lock,
  Send,
  TrendingUp,
  Truck,
  Upload,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { PUBLIC_PRODUCTS } from "../../data/publicCatalog";

export default function PublicAIShowcasePage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("green_coconut");

  // Authenticated live slices
  const [priceData, setPriceData] = useState(null);
  const [stockData, setStockData] = useState(null);
  const [demandData, setDemandData] = useState(null);
  const [profitData, setProfitData] = useState(null);
  const [transportData, setTransportData] = useState(null);

  // Live OpenCV public preview state
  const [imageFile, setImageFile] = useState(null);
  const [imageCategory, setImageCategory] = useState("green_coconut");
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionResult, setVisionResult] = useState(null);
  const [visionError, setVisionError] = useState("");

  // Authenticated Assistant query
  const [question, setQuestion] = useState("How many green coconuts did we sell today?");
  const [assistantAnswer, setAssistantAnswer] = useState(null);
  const [assistantLoading, setAssistantLoading] = useState(false);

  useEffect(() => {
    api.get("/public/ai-overview").then(setOverview).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    api
      .get(`/ai/price-prediction?category_code=${selectedCategory}&days=14`)
      .then(setPriceData)
      .catch(() => setPriceData(null));
    api.get("/ai/stock-prediction").then(setStockData).catch(() => {});
    api.get(`/ai/demand-forecast?category_code=${selectedCategory}&days=14`).then(setDemandData).catch(() => {});
    api.get("/ai/profit-insights").then(setProfitData).catch(() => {});
    api.get("/ai/transport-intelligence").then(setTransportData).catch(() => {});
  }, [user, selectedCategory]);

  const handleVisionPreview = async (e) => {
    e.preventDefault();
    if (!imageFile) {
      setVisionError("Please choose a coconut or copra image first.");
      return;
    }
    setVisionLoading(true);
    setVisionError("");
    try {
      const fd = new FormData();
      fd.append("image", imageFile);
      fd.append("category_code", imageCategory);
      const res = await api.upload("/public/ai-quality-preview", fd);
      setVisionResult(res);
    } catch (err) {
      setVisionError(err.message || "Unable to analyze uploaded photo.");
    } finally {
      setVisionLoading(false);
    }
  };

  const handleAssistantAsk = async (e) => {
    e.preventDefault();
    if (!user || !question.trim()) return;
    setAssistantLoading(true);
    try {
      const res = await api.post("/ai/assistant", { question, language: i18n.language || "en" });
      setAssistantAnswer(res);
    } catch (err) {
      setAssistantAnswer({ answer: err.message, insufficient_data: true });
    } finally {
      setAssistantLoading(false);
    }
  };

  const chartSeries = [];
  if (priceData?.historical) {
    priceData.historical.slice(-14).forEach((row) => {
      chartSeries.push({ date: row.date, actual: row.price, predicted: null });
    });
  }
  if (priceData?.forecast) {
    priceData.forecast.forEach((row) => {
      chartSeries.push({ date: row.date, actual: null, predicted: row.predicted_price });
    });
  }

  return (
    <div className="bg-stone-50 dark:bg-stone-950">
      <section className="bg-coco-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-3xl space-y-4">
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-coco-900 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                <BrainCircuit className="h-4 w-4" />
                <span>{t("public.aiShowcase.badge")}</span>
              </span>
              <h1 className="font-display text-4xl font-extrabold sm:text-5xl">
                {t("public.aiShowcase.title")}
              </h1>
              <p className="text-sm leading-relaxed text-coco-100/85 sm:text-base">
                {t("public.aiShowcase.subtitle")}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {user ? (
                <Link
                  to="/portal/ai-center"
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
                >
                  <span>{t("public.aiShowcase.openFullPortal")}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
                >
                  <Lock className="h-4 w-4" />
                  <span>{t("public.aiShowcase.signInLive")}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-14 sm:px-6 lg:px-8">
        {!user && overview && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-coco-200 bg-coco-50/70 p-6 dark:border-coco-900 dark:bg-coco-950/30">
            <div className="max-w-3xl space-y-1">
              <p className="font-display text-base font-bold text-coco-900 dark:text-coco-200">
                {t("public.aiShowcase.protectionTitle")}
              </p>
              <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                {overview.public_notice} ({overview.models?.length || 0})
              </p>
            </div>
            <Link to="/login" className="btn-primary text-xs">
              <Lock className="h-3.5 w-3.5" />
              <span>{t("public.nav.portalLogin")}</span>
            </Link>
          </div>
        )}

        {/* 1. AI Price Prediction & Demand Forecasting */}
        <section className="rounded-3xl border border-stone-200/80 bg-white p-7 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coco-700 text-white">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                  {t("public.aiShowcase.priceDemandTitle")}
                </h2>
                <p className="text-xs text-stone-500">{t("public.aiShowcase.priceDemandSub")}</p>
              </div>
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="input-field max-w-xs text-xs font-semibold"
            >
              {PUBLIC_PRODUCTS.map((p) => (
                <option key={p.category_code} value={p.category_code}>
                  {t(p.nameKey, p.defaultName)} ({p.unitDisplay})
                </option>
              ))}
            </select>
          </div>

          {user ? (
            <div className="mt-6 space-y-6">
              {priceData?.sufficient_data ? (
                <div className="grid gap-6 lg:grid-cols-3">
                  <div className="h-72 lg:col-span-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartSeries}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="actual" name={t("public.aiShowcase.actualPrice")} stroke="#15803d" strokeWidth={2.5} dot={false} />
                        <Line type="monotone" dataKey="predicted" name={t("public.aiShowcase.aiForecast")} stroke="#d97706" strokeWidth={2.5} strokeDasharray="5 5" dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-3 rounded-2xl bg-stone-50 p-5 dark:bg-stone-800/60">
                    <p className="text-xs font-bold uppercase tracking-wider text-coco-700 dark:text-coco-400">
                      {t("public.aiShowcase.modelEvalTitle")}
                    </p>
                    <p className="text-sm font-semibold text-stone-900 dark:text-white">
                      {t("public.aiShowcase.algorithm")}: {priceData.model_info?.algorithm || "Scikit-learn Ridge/Linear"}
                    </p>
                    <p className="text-xs text-stone-600 dark:text-stone-300">
                      {t("public.aiShowcase.samplesUsed")}: {priceData.model_info?.sample_count ?? "—"} |{" "}
                      {t("public.aiShowcase.r2Score")}: {priceData.model_info?.r2_score ?? "—"}
                    </p>
                    {demandData?.sufficient_data && (
                      <div className="border-t border-stone-200 pt-3 dark:border-stone-700">
                        <p className="text-xs font-bold text-stone-700 dark:text-stone-200">
                          {t("public.aiShowcase.expectedDemand14d")}
                        </p>
                        <p className="font-display text-lg font-extrabold text-coco-700 dark:text-coco-400">
                          {demandData.total_expected_14d ?? demandData.predicted_total_quantity ?? "Calculated"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <span>{priceData?.message || t("ai.insufficientData")}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              {(overview?.models || [])
                .filter((m) => m.model_type === "price_prediction")
                .map((m) => (
                  <div
                    key={`${m.model_type}-${m.category_code}`}
                    className="rounded-2xl border border-stone-200 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-800/50"
                  >
                    <p className="font-display text-sm font-bold text-stone-900 dark:text-white">
                      {t(`categories.${m.category_code}`, m.category_name || m.category_code)}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {t("public.aiShowcase.statusLabel")}:{" "}
                      <span className="font-semibold text-coco-700 dark:text-coco-400">{m.status}</span>
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {t("public.aiShowcase.recordsLabel")}: {m.sample_count} | {t("public.aiShowcase.r2Score")}: {m.r2_score ?? "N/A"}
                    </p>
                  </div>
                ))}
              {(!overview?.models || overview.models.length === 0) && (
                <div className="col-span-full rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  {t("ai.insufficientData")}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2. OpenCV AI Quality Image Analysis */}
        <section className="rounded-3xl border border-stone-200/80 bg-white p-7 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coco-700 text-white">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                {t("public.aiShowcase.visionTitle")}
              </h2>
              <p className="text-xs text-stone-500">{t("public.aiShowcase.visionSub")}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <form onSubmit={handleVisionPreview} className="space-y-4 rounded-2xl border border-stone-200/80 bg-stone-50 p-5 dark:border-stone-800 dark:bg-stone-800/40">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t("public.aiShowcase.selectCategory")}
                </label>
                <select
                  value={imageCategory}
                  onChange={(e) => setImageCategory(e.target.value)}
                  className="input-field text-xs"
                >
                  {PUBLIC_PRODUCTS.map((p) => (
                    <option key={p.category_code} value={p.category_code}>
                      {t(p.nameKey, p.defaultName)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t("public.aiShowcase.uploadLabel")}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="block w-full rounded-xl border border-stone-300 bg-white p-2.5 text-xs text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                />
              </div>

              {visionError && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{visionError}</div>}

              <button type="submit" disabled={visionLoading} className="btn-primary text-xs">
                <Upload className="h-4 w-4" />
                <span>{visionLoading ? t("public.aiShowcase.analyzing") : t("public.aiShowcase.runAnalysis")}</span>
              </button>
            </form>

            <div className="rounded-2xl border border-stone-200/80 bg-stone-50 p-5 dark:border-stone-800 dark:bg-stone-800/40">
              {visionResult ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-2 dark:border-stone-700">
                    <span className="font-display text-sm font-bold text-stone-900 dark:text-white">
                      {t(`categories.${visionResult.category_code}`, visionResult.category_name)} — {t("public.aiShowcase.openCvReport")}
                    </span>
                    <span className="rounded-full bg-coco-100 px-2.5 py-0.5 font-semibold text-coco-800">
                      {visionResult.analysis.defect_class} ({visionResult.analysis.defect_confidence_percent}%)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>{t("public.aiShowcase.domColor")}: <strong>{visionResult.analysis.dominant_color}</strong></div>
                    <div>{t("public.aiShowcase.surfTexture")}: <strong>{visionResult.analysis.surface_texture}</strong></div>
                    <div>{t("public.aiShowcase.blemishArea")}: <strong>{visionResult.analysis.estimated_blemish_percent}%</strong></div>
                    <div>{t("public.aiShowcase.aspectRatio")}: <strong>{visionResult.analysis.aspect_ratio}</strong></div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                    {visionResult.scientific_disclaimer}
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col justify-center text-xs text-stone-500">
                  <p className="font-semibold text-stone-700 dark:text-stone-300">
                    {t("public.aiShowcase.sciBoundaryTitle")}
                  </p>
                  <p className="mt-1 leading-relaxed">{t("public.aiShowcase.sciBoundaryDesc")}</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. Stock, Insights, Transport */}
        <section className="grid gap-6 md:grid-cols-3">
          <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <Boxes className="h-7 w-7 text-coco-700 dark:text-coco-400" />
            <h3 className="mt-4 font-display text-lg font-bold text-stone-900 dark:text-white">
              {t("public.aiShowcase.stockTitle")}
            </h3>
            {user && stockData?.recommendations ? (
              <div className="mt-3 space-y-2 text-xs">
                {stockData.recommendations.slice(0, 3).map((rec) => (
                  <div key={rec.category_code} className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-800">
                    <p className="font-semibold">{t(`categories.${rec.category_code}`, rec.category_name)}: {rec.status}</p>
                    <p className="text-stone-500">{rec.explanation}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {t("public.aiShowcase.stockDesc")}
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <BarChart3 className="h-7 w-7 text-coco-700 dark:text-coco-400" />
            <h3 className="mt-4 font-display text-lg font-bold text-stone-900 dark:text-white">
              {t("public.aiShowcase.insightsTitle")}
            </h3>
            {user && profitData?.summary ? (
              <div className="mt-3 space-y-2 text-xs">
                <p>{t("public.aiShowcase.topDiv")}: <strong>{profitData.summary.top_division || "N/A"}</strong></p>
                <p>{t("public.aiShowcase.topCat")}: <strong>{profitData.summary.best_category || "N/A"}</strong></p>
                <p className="text-stone-500">{profitData.insights?.[0]?.message || ""}</p>
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {t("public.aiShowcase.insightsDesc")}
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <Truck className="h-7 w-7 text-coco-700 dark:text-coco-400" />
            <h3 className="mt-4 font-display text-lg font-bold text-stone-900 dark:text-white">
              {t("public.aiShowcase.transportTitle")}
            </h3>
            {user && transportData?.summary ? (
              <div className="mt-3 space-y-2 text-xs">
                <p>{t("public.aiShowcase.avgCostTrip")}: <strong>INR {transportData.summary.avg_cost_per_trip}</strong></p>
                <p>{t("public.aiShowcase.avgCostKg")}: <strong>INR {transportData.summary.avg_cost_per_kg}</strong></p>
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {t("public.aiShowcase.transportDesc")}
              </p>
            )}
          </div>
        </section>

        {/* 4. AI Business Assistant */}
        <section className="rounded-3xl border border-stone-200/80 bg-white p-7 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coco-700 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                {t("public.aiShowcase.assistantTitle")}
              </h2>
              <p className="text-xs text-stone-500">{t("public.aiShowcase.assistantSub")}</p>
            </div>
          </div>

          {user ? (
            <div className="mt-5 space-y-4">
              <form onSubmit={handleAssistantAsk} className="flex flex-wrap gap-3">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="input-field flex-1"
                  placeholder={t("public.aiShowcase.askPlaceholder")}
                />
                <button type="submit" disabled={assistantLoading} className="btn-primary">
                  <Send className="h-4 w-4" />
                  <span>{assistantLoading ? t("public.aiShowcase.querying") : t("public.aiShowcase.askBtn")}</span>
                </button>
              </form>
              {assistantAnswer && (
                <div className="rounded-2xl border border-coco-200 bg-coco-50/70 p-4 text-sm text-stone-800 dark:border-coco-900 dark:bg-coco-950/30 dark:text-stone-200">
                  {assistantAnswer.answer}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-stone-50 p-5 dark:bg-stone-800/60">
              <div className="text-xs text-stone-600 dark:text-stone-300">
                <p className="font-semibold text-stone-900 dark:text-white">
                  {t("public.aiShowcase.exampleQueriesTitle")}
                </p>
                <p className="mt-1">
                  &ldquo;How many green coconuts did we sell today?&rdquo; &bull; &ldquo;தற்போதைய பச்சை தேங்காய் இருப்பு என்ன?&rdquo;
                </p>
              </div>
              <Link to="/login" className="btn-primary text-xs">
                <Lock className="h-3.5 w-3.5" />
                <span>{t("public.aiShowcase.signInAssistant")}</span>
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
