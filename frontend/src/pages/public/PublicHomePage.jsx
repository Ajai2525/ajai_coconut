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
    const divLabel =
      product.division === "Coconut"
        ? t("public.productsPage.divisionTagCoconut")
        : t("public.productsPage.divisionTagCopra");
    return (
      <div
        key={product.category_code}
        className="group flex flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-stone-800">
          <img
            src={product.image}
            alt={isEn ? product.defaultName : t(product.nameKey, product.defaultName)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute start-4 top-4 flex items-center gap-2">
            <span className="rounded-full bg-coco-950/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur">
              {divLabel}
            </span>
            {live && (
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur ${
                  live.in_stock ? "bg-emerald-500/90 text-white" : "bg-stone-900/75 text-stone-200"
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

          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: t("public.home.fact1Label"), value: t("public.home.fact1Value"), sub: t("public.home.fact1Sub") },
              { label: t("public.home.fact2Label"), value: t("public.home.fact2Value"), sub: t("public.home.fact2Sub") },
              {
                label: t("public.home.fact3Label"),
                value: capabilities
                  ? t("public.home.fact3ValueModels", { count: capabilities.tracked_ai_models })
                  : t("public.home.fact3Value"),
                sub: t("public.home.fact3Sub"),
              },
              { label: t("public.home.fact4Label"), value: t("public.home.fact4Value"), sub: t("public.home.fact4Sub") },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/15 bg-coco-950/70 p-4 text-white backdrop-blur-md"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-coco-300">{item.label}</p>
                <p className="mt-1 font-display text-base font-bold text-white">{item.value}</p>
                <p className="mt-0.5 text-xs text-stone-300">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. About Introduction */}
      <section className="bg-white py-20 dark:bg-stone-950">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-stone-200/80 shadow-lg dark:border-stone-800">
            <img
              src={home.about_image || "/images/about-processing.jpg"}
              alt="Ajai Coconuts Grading Yard"
              className="aspect-[16/10] w-full object-cover"
              loading="lazy"
            />
            <div className="absolute bottom-4 start-4 rounded-2xl bg-coco-950/85 px-4 py-2.5 text-xs font-medium text-white backdrop-blur">
              {t("public.home.yardCaption")}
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
                  {t("public.home.pillar1Title")}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  {t("public.home.pillar1Desc")}
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200/80 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-900">
                <BrainCircuit className="h-5 w-5 text-coco-700 dark:text-coco-400" />
                <h3 className="mt-2 font-display text-sm font-bold text-stone-900 dark:text-white">
                  {t("public.home.pillar2Title")}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  {t("public.home.pillar2Desc")}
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
                <span>{t("public.home.division1")}</span>
              </span>
              <h2 className="mt-2 font-display text-3xl font-extrabold text-stone-900 dark:text-white">
                {isEn ? home.coconut_showcase_title || t("public.sections.coconutShowcaseTitle") : t("public.sections.coconutShowcaseTitle")}
              </h2>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
                {t("public.home.coconutShowcaseSub")}
              </p>
            </div>
            <Link to="/products" className="btn-secondary text-xs">
              <span>{t("public.actions.viewAllProducts")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-2">{coconutProducts.map(renderProductCard)}</div>
        </div>
      </section>

      {/* 4. Copra Product Showcase */}
      <section className="bg-copra-50/50 py-20 dark:bg-stone-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-copra-700 dark:text-amber-400">
              <PackageCheck className="h-3.5 w-3.5" />
              <span>{t("public.home.division2")}</span>
            </span>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {isEn ? home.copra_showcase_title || t("public.sections.copraShowcaseTitle") : t("public.sections.copraShowcaseTitle")}
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{t("public.home.copraShowcaseSub")}</p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">{copraProducts.map(renderProductCard)}</div>
        </div>
      </section>

      {/* 5. Business Capabilities */}
      <section className="border-t border-stone-200/70 bg-white py-20 dark:border-stone-800 dark:bg-stone-900/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {isEn ? home.capabilities_title || t("public.sections.capabilitiesTitle") : t("public.sections.capabilitiesTitle")}
            </h2>
            <p className="mt-3 text-sm text-stone-600 dark:text-stone-400">{t("public.home.capabilitiesSub")}</p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Layers, title: t("public.home.cap1Title"), desc: t("public.home.cap1Desc") },
              { icon: Scale, title: t("public.home.cap2Title"), desc: t("public.home.cap2Desc") },
              { icon: QrCode, title: t("public.home.cap3Title"), desc: t("public.home.cap3Desc") },
              { icon: ShieldCheck, title: t("public.home.cap4Title"), desc: t("public.home.cap4Desc") },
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
                  <h3 className="mt-5 font-display text-lg font-bold text-stone-900 dark:text-white">{cap.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">{cap.desc}</p>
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
                <span>{t("public.home.aiTechBadge")}</span>
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
                {isEn ? home.ai_tech_title || t("public.sections.aiTechTitle") : t("public.sections.aiTechTitle")}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-coco-100/80">{t("public.home.aiTechSub")}</p>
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
              { icon: BarChart3, title: t("public.home.aiCard1Title"), desc: t("public.home.aiCard1Desc") },
              { icon: Camera, title: t("public.home.aiCard2Title"), desc: t("public.home.aiCard2Desc") },
              { icon: BrainCircuit, title: t("public.home.aiCard3Title"), desc: t("public.home.aiCard3Desc") },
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
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="space-y-5">
              <span className="text-xs font-bold uppercase tracking-widest text-coco-700 dark:text-coco-400">
                {t("public.home.qualityEyebrow")}
              </span>
              <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
                {isEn ? home.quality_title || t("public.sections.qualityTitle") : t("public.sections.qualityTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                {isEn ? home.quality_description || t("public.home.qualityDesc") : t("public.home.qualityDesc")}
              </p>
              <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300">
                {[t("public.home.qualityPoint1"), t("public.home.qualityPoint2"), t("public.home.qualityPoint3")].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-stone-200/80 bg-stone-50 p-6 dark:border-stone-800 dark:bg-stone-900">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-950">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    {t("public.home.cvScopeLabel")}
                  </p>
                  <p className="mt-2 font-display text-base font-bold text-stone-900 dark:text-white">
                    {t("public.home.cvScopeTitle")}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">{t("public.home.cvScopeDesc")}</p>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-950">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    {t("public.home.instrumentLabel")}
                  </p>
                  <p className="mt-2 font-display text-base font-bold text-stone-900 dark:text-white">
                    {t("public.home.instrumentTitle")}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">{t("public.home.instrumentDesc")}</p>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-950 sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                    {t("public.home.accountingLabel")}
                  </p>
                  <p className="mt-2 font-display text-base font-bold text-stone-900 dark:text-white">
                    {t("public.home.accountingTitle")}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">{t("public.home.accountingDesc")}</p>
                </div>
              </div>
            </div>
          </div>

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
                <span>{t("public.home.logisticsEyebrow")}</span>
              </span>
              <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
                {isEn ? home.logistics_title || t("public.sections.logisticsTitle") : t("public.sections.logisticsTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                {isEn ? home.logistics_description || t("public.home.logisticsDesc") : t("public.home.logisticsDesc")}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to="/services" className="btn-secondary text-xs">
                  <span>{t("public.home.exploreLogistics")}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Why Choose */}
      <section className="border-y border-stone-200/70 bg-stone-50 py-16 dark:border-stone-800 dark:bg-stone-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {isEn ? home.why_title || t("public.sections.whyTitle") : t("public.sections.whyTitle")}
            </h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { title: t("public.home.why1Title"), desc: t("public.home.why1Desc") },
              { title: t("public.home.why2Title"), desc: t("public.home.why2Desc") },
              { title: t("public.home.why3Title"), desc: t("public.home.why3Desc") },
              { title: t("public.home.why4Title"), desc: t("public.home.why4Desc") },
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
              {isEn ? home.contact_heading || t("public.home.contactHeading") : t("public.home.contactHeading")}
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {isEn ? home.contact_description || t("public.home.contactDesc") : t("public.home.contactDesc")}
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
