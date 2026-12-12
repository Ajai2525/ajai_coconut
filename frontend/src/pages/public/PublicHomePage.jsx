import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Cpu,
  Layers,
  Leaf,
  MapPin,
  PackageCheck,
  Phone,
  QrCode,
  Scale,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { api } from "../../api/client";
import { PUBLIC_PRODUCTS } from "../../data/publicCatalog";
import { useSiteContent } from "../../context/SiteContentContext";
import EnquiryForm from "../../components/EnquiryForm";

export default function PublicHomePage() {
  const { t, i18n } = useTranslation();
  const { siteContent } = useSiteContent();
  const isEn = (i18n.language || "en").startsWith("en");
  const home = siteContent?.home || {};
  const brand = siteContent?.brand || {};
  const contact = siteContent?.contact || {};
  const cmsProducts = siteContent?.products || {};

  const mergedProducts = PUBLIC_PRODUCTS.map((p) => {
    const ov = cmsProducts[p.category_code] || {};
    return {
      ...p,
      defaultName: ov.name || p.defaultName,
      defaultShortDesc: ov.short_desc || p.defaultShortDesc,
      unitDisplay: ov.unit_display || p.unitDisplay,
      image: ov.image || p.image,
    };
  });

  const [catalogMap, setCatalogMap] = useState({});
  const [capabilities, setCapabilities] = useState(null);

  useEffect(() => {
    api
      .get("/public/catalog")
      .then((res) => {
        const map = {};
        (res.products || []).forEach((p) => {
          map[p.category_code] = p;
        });
        setCatalogMap(map);
        setCapabilities(res.platform_capabilities || null);
      })
      .catch(() => {});
  }, []);

  const coconutProducts = mergedProducts.filter((p) => p.division === "Coconut");
  const copraProducts = mergedProducts.filter((p) => p.division === "Copra");

  const renderProductCard = (product) => {
    const live = catalogMap[product.category_code];
    return (
      <div
        key={product.category_code}
        className="group flex flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-stone-800">
          <img
            src={product.image}
            alt={t(product.nameKey, product.defaultName)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute start-4 top-4 flex items-center gap-2">
            <span className="rounded-full bg-coco-950/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur">
              {product.division}
            </span>
            {live && (
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur ${
                  live.in_stock
                    ? "bg-emerald-500/90 text-white"
                    : "bg-stone-900/75 text-stone-200"
                }`}
              >
                {live.in_stock ? t("public.catalog.available") : t("public.catalog.onEnquiry")}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-6">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-xl font-bold text-stone-900 dark:text-white">
              {isEn ? product.defaultName : t(product.nameKey, product.defaultName)}
            </h3>
            <span className="shrink-0 rounded-lg bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              {product.unitDisplay}
            </span>
          </div>
          <p className="mt-2.5 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            {isEn ? product.defaultShortDesc : t(product.shortDescKey, product.defaultShortDesc)}
          </p>

          <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4 dark:border-stone-800">
            <Link
              to={`/products/${product.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-coco-700 transition hover:text-coco-800 dark:text-coco-400"
            >
              <span>{t("public.actions.viewProduct")}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              to={`/contact?category=${product.category_code}`}
              className="rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-coco-50 hover:text-coco-800 dark:bg-stone-800 dark:text-stone-200"
            >
              {t("public.nav.enquire")}
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="scroll-smooth">
      {/* 1. Large Coconut Plantation Hero Section */}
      <section className="relative overflow-hidden bg-coco-950">
        <div className="absolute inset-0">
          <img
            src={home.hero_image || "/images/hero-plantation.jpg"}
            alt="Tropical Coconut Plantation"
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-coco-950/95 via-coco-950/75 to-coco-950/35" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8 lg:py-40">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-coco-900/75 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-amber-300 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isEn ? brand.tagline || t("public.tagline") : t("public.tagline")}</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {isEn ? home.hero_heading || t("public.hero.heading") : t("public.hero.heading")}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-stone-200 sm:text-lg">
              {isEn ? home.hero_subheading || t("public.hero.subheading") : t("public.hero.subheading")}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-2xl bg-coco-600 px-7 py-4 text-sm font-bold text-white shadow-lg shadow-coco-950/40 transition hover:bg-coco-500"
              >
                <span>{isEn ? home.hero_cta_explore || t("public.hero.ctaExplore") : t("public.hero.ctaExplore")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-7 py-4 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
              >
                <BrainCircuit className="h-4 w-4 text-amber-300" />
                <span>{isEn ? home.hero_cta_ai || t("public.hero.ctaAi") : t("public.hero.ctaAi")}</span>
              </Link>
            </div>
          </div>

          {/* Grounded Platform Facts Strip (No Fake Stats) */}
          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Dedicated Divisions",
                value: "Coconut, Copra & Fleet",
                sub: "Zero cross-category mixing",
              },
              {
                label: "5 Exact Product Grades",
                value: "Green, Black & 3 Copra Types",
                sub: "Separate pricing & inventory ledgers",
              },
              {
                label: "AI & Computer Vision",
                value: capabilities ? `${capabilities.tracked_ai_models} Tracked Models` : "Scikit-learn & OpenCV",
                sub: "Reads real PostgreSQL data only",
              },
              {
                label: "Global Accessibility",
                value: "12 Languages + RTL",
                sub: "Including Tamil, Hindi, Urdu & Arabic",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/15 bg-coco-950/70 p-4 text-white backdrop-blur-md"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-coco-300">
                  {item.label}
                </p>
                <p className="mt-1 font-display text-base font-bold text-white">{item.value}</p>
                <p className="mt-0.5 text-xs text-stone-300">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. About CocoSmart Introduction */}
      <section className="bg-white py-20 dark:bg-stone-950">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-stone-200/80 shadow-lg dark:border-stone-800">
            <img
              src={home.about_image || "/images/about-processing.jpg"}
              alt="Ajai Coconuts Coconut & Copra Grading Yard"
              className="aspect-[16/10] w-full object-cover"
              loading="lazy"
            />
            <div className="absolute bottom-4 start-4 rounded-2xl bg-coco-950/85 px-4 py-2.5 text-xs font-medium text-white backdrop-blur">
              Integrated Procurement, Grading &amp; Traceability Operations
            </div>
          </div>

          <div className="space-y-6">
            <span className="inline-block rounded-full bg-coco-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-coco-800 dark:bg-coco-900/50 dark:text-coco-300">
              {isEn ? home.about_badge || t("public.about.badge") : t("public.about.badge")}
            </span>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl dark:text-white">
              {isEn ? home.about_title || t("public.about.title") : t("public.about.title")}
            </h2>
            <p className="text-base leading-relaxed text-stone-600 dark:text-stone-400">
              {isEn ? home.about_intro || t("public.about.intro") : t("public.about.intro")}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-stone-200/80 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-900">
                <CheckCircle2 className="h-5 w-5 text-coco-700 dark:text-coco-400" />
                <h3 className="mt-2 font-display text-sm font-bold text-stone-900 dark:text-white">
                  Honest Traceable Sourcing
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  Every harvest intake links supplier records, unit conversions, and QR lot tracking.
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200/80 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-900">
                <BrainCircuit className="h-5 w-5 text-coco-700 dark:text-coco-400" />
                <h3 className="mt-2 font-display text-sm font-bold text-stone-900 dark:text-white">
                  Real Database Intelligence
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  Machine learning forecasts and anomaly checks compute strictly from live transactions.
                </p>
              </div>
            </div>
            <div>
              <Link to="/about" className="btn-secondary">
                <span>{t("public.actions.learnAboutUs")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Coconut Product Showcase */}
      <section className="border-t border-stone-200/60 bg-stone-50 py-20 dark:border-stone-800 dark:bg-stone-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-coco-700 dark:text-coco-400">
                <Leaf className="h-3.5 w-3.5" />
                <span>Division 01</span>
              </span>
              <h2 className="mt-2 font-display text-3xl font-extrabold text-stone-900 dark:text-white">
                {t("public.sections.coconutShowcaseTitle")}
              </h2>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
                Two cleanly segregated whole-coconut supply lines tracked in pieces across sourcing, inventory, and sales.
              </p>
            </div>
            <Link to="/products" className="btn-secondary text-xs">
              <span>{t("public.actions.viewAllProducts")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            {coconutProducts.map(renderProductCard)}
          </div>
        </div>
      </section>

      {/* 4. Copra Product Showcase */}
      <section className="bg-copra-50/50 py-20 dark:bg-stone-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-copra-700 dark:text-amber-400">
              <PackageCheck className="h-3.5 w-3.5" />
              <span>Division 02</span>
            </span>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {t("public.sections.copraShowcaseTitle")}
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
              Three distinct commercial copra categories kept completely independent in weight, moisture logging, and valuation.
            </p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {copraProducts.map(renderProductCard)}
          </div>
        </div>
      </section>

      {/* 5. Business Capabilities */}
      <section className="border-t border-stone-200/70 bg-white py-20 dark:border-stone-800 dark:bg-stone-900/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {t("public.sections.capabilitiesTitle")}
            </h2>
            <p className="mt-3 text-sm text-stone-600 dark:text-stone-400">
              Built for real agricultural trade accuracy across procurement, processing yards, commercial transport, and accounting.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Layers,
                title: "Strict Category Isolation",
                desc: "Green Coconut, Black Coconut, Full Dry Copra, Half Dry Copra, and Without Sulphur Copra maintain separate stock and price ledgers.",
              },
              {
                icon: Scale,
                title: "Precision Unit Conversion",
                desc: "Automatic conversions across Pieces, Kilograms, Metric Tonnes, and Tare-Calibrated Bags including copra yield estimation.",
              },
              {
                icon: QrCode,
                title: "QR Batch Traceability",
                desc: "Every inbound lot receives a unique batch code linked across quality checks, transport dispatches, and customer invoices.",
              },
              {
                icon: ShieldCheck,
                title: "Zero Double-Counting P&L",
                desc: "Division-level revenue, COGS, transport costs, and expense ledgers reconcile transparently without inflated figures.",
              },
            ].map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-3xl border border-stone-200/80 bg-stone-50/70 p-6 transition hover:border-coco-300 dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coco-700 text-white shadow-sm">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-stone-900 dark:text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    {cap.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. AI-Powered Technology Section */}
      <section className="bg-coco-950 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-coco-900 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Cpu className="h-3.5 w-3.5" />
                <span>Ajai Coconuts AI Platform</span>
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
                {t("public.sections.aiTechTitle")}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-coco-100/80">
                Genuine machine learning pipelines powered by Python, Pandas, Scikit-learn, and OpenCV — strictly distinguishing actual records, calculated financials, and AI estimates.
              </p>
            </div>
            <Link
              to="/intelligence"
              className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
            >
              <span>{t("public.hero.ctaAi")}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: BarChart3,
                title: "Smart Price & Demand Forecasting",
                desc: "Time-series regression across each of the 5 categories with R² metrics, confidence bands, and automatic insufficient-data protection.",
              },
              {
                icon: Camera,
                title: "OpenCV Surface & Defect Vision",
                desc: "Extracts colour distribution, contour sizing, visible external blemishes, and defect classes — keeping moisture meter readings independent.",
              },
              {
                icon: BrainCircuit,
                title: "Grounded Assistant & Profit Simulator",
                desc: "Natural-language English and Tamil voice/text queries over RBAC-checked PostgreSQL records plus interactive what-if profit modeling.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl border border-white/10 bg-white/5 p-7 backdrop-blur transition hover:bg-white/10"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coco-700/90 text-amber-300">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-300">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Quality & Transportation Sections */}
      <section className="bg-white py-20 dark:bg-stone-950">
        <div className="mx-auto max-w-7xl space-y-20 px-4 sm:px-6 lg:px-8">
          {/* Quality & Business Management */}
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="space-y-5">
              <span className="text-xs font-bold uppercase tracking-widest text-coco-700 dark:text-coco-400">
                Quality Governance
              </span>
              <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
                {isEn ? home.quality_title || t("public.sections.qualityTitle") : t("public.sections.qualityTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                {home.quality_description}
              </p>
              <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                  <span>Separate physical moisture-meter % logging per copra batch</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                  <span>OpenCV contour, colour-profile, and surface defect classification</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                  <span>Stock validation preventing negative stock and audit-logged settlements</span>
                </li>
              </ul>
            </div>

            <div className="rounded-3xl border border-stone-200/80 bg-stone-50 p-6 dark:border-stone-800 dark:bg-stone-900">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-950">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Optical CV Scope</p>
                  <p className="mt-2 font-display text-base font-bold text-stone-900 dark:text-white">
                    Surface &amp; Contour Only
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Colour tones, aspect ratio, external cracks, or visible spots.
                  </p>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-950">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Instrument Log</p>
                  <p className="mt-2 font-display text-base font-bold text-stone-900 dark:text-white">
                    Physical Moisture Meter
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Calibrated % moisture &amp; bag-tare weight recorded explicitly.
                  </p>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-950 sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Accounting Integrity</p>
                  <p className="mt-2 font-display text-base font-bold text-stone-900 dark:text-white">
                    Transport &amp; Trade Linked Without Double Counting
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Vehicle expenses tie directly to Coconut or Copra dispatches for exact net margin visibility.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Transportation & Logistics */}
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="order-2 overflow-hidden rounded-3xl border border-stone-200/80 shadow-lg lg:order-1 dark:border-stone-800">
              <img
                src={home.transport_image || "/images/transport-fleet.jpg"}
                alt="Ajai Coconuts Agricultural Transport Fleet"
                className="aspect-[16/10] w-full object-cover"
                loading="lazy"
              />
            </div>

            <div className="order-1 space-y-5 lg:order-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-coco-700 dark:text-coco-400">
                <Truck className="h-3.5 w-3.5" />
                <span>Fleet &amp; Corridor Operations</span>
              </span>
              <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
                {isEn ? home.logistics_title || t("public.sections.logisticsTitle") : t("public.sections.logisticsTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                {home.logistics_description}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to="/services" className="btn-secondary text-xs">
                  <span>Explore Logistics Services</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Why Choose CocoSmart */}
      <section className="border-y border-stone-200/70 bg-stone-50 py-16 dark:border-stone-800 dark:bg-stone-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {t("public.sections.whyTitle")}
            </h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { title: "Single Source of Truth", desc: "Public storefront, ERP ledger, fleet logistics, and AI analytics backed by one PostgreSQL database." },
              { title: "Role-Based Governance", desc: "Separate Owner, Manager, Accountant, Operator, and Driver permissions protect confidential records." },
              { title: "No Fabricated Claims", desc: "Insufficient-data checks ensure forecasts and financial metrics are never invented or padded." },
              { title: "12-Language Trade Ready", desc: "Seamless multilingual experience including full RTL layout support for Urdu and Arabic teams." },
            ].map((w) => (
              <div key={w.title} className="rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <h3 className="font-display text-base font-bold text-coco-800 dark:text-coco-300">{w.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Contact Section */}
      <section className="bg-white py-20 dark:bg-stone-950">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-5 lg:px-8">
          <div className="space-y-6 lg:col-span-2">
            <span className="inline-block rounded-full bg-coco-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-coco-800 dark:bg-coco-900/60 dark:text-coco-300">
              {t("public.nav.contact")}
            </span>
            <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {home.contact_heading}
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {home.contact_description}
            </p>
            <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-stone-50 p-5 text-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-coco-700" />
                <span className="text-stone-600 dark:text-stone-300">{contact.address}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 shrink-0 text-coco-700" />
                <span className="text-stone-600 dark:text-stone-300">{contact.phone}</span>
              </div>
            </div>
          </div>
          <div className="lg:col-span-3">
            <EnquiryForm sourcePage="home" compact />
          </div>
        </div>
      </section>
    </div>
  );
}
