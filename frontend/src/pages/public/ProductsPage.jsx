import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, CheckCircle2, Layers } from "lucide-react";
import { api } from "../../api/client";
import { PUBLIC_PRODUCTS } from "../../data/publicCatalog";
import { useSiteContent } from "../../context/SiteContentContext";

export default function ProductsPage() {
  const { t, i18n } = useTranslation();
  const { siteContent } = useSiteContent();
  const isEn = (i18n.language || "en").startsWith("en");
  const cmsProducts = siteContent?.products || {};
  const mergedProducts = PUBLIC_PRODUCTS.map((p) => {
    const ov = cmsProducts[p.category_code] || {};
    return {
      ...p,
      defaultName: ov.name || p.defaultName,
      unitDisplay: ov.unit_display || p.unitDisplay,
      longDescription: ov.long_desc || p.longDescription,
      characteristics: ov.characteristics || p.characteristics,
      image: ov.image || p.image,
    };
  });
  const [divisionFilter, setDivisionFilter] = useState("all");
  const [catalogMap, setCatalogMap] = useState({});

  useEffect(() => {
    api
      .get("/public/catalog")
      .then((res) => {
        const m = {};
        (res.products || []).forEach((p) => {
          m[p.category_code] = p;
        });
        setCatalogMap(m);
      })
      .catch(() => {});
  }, []);

  const filtered = mergedProducts.filter((p) =>
    divisionFilter === "all" ? true : p.division.toLowerCase() === divisionFilter
  );

  return (
    <div className="bg-stone-50 py-16 dark:bg-stone-950">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-coco-700 dark:text-coco-400">
              <Layers className="h-3.5 w-3.5" />
              <span>{t("public.productsPage.eyebrow")}</span>
            </span>
            <h1 className="mt-2 font-display text-4xl font-extrabold text-stone-900 dark:text-white">
              {t("public.nav.products")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {t("public.productsPage.subtitle")}
            </p>
          </div>

          <div className="flex rounded-2xl border border-stone-200 bg-white p-1 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            {[
              { id: "all", label: t("public.productsPage.filterAll") },
              { id: "coconut", label: t("public.productsPage.filterCoconut") },
              { id: "copra", label: t("public.productsPage.filterCopra") },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setDivisionFilter(tab.id)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  divisionFilter === tab.id
                    ? "bg-coco-700 text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-300"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => {
            const live = catalogMap[product.category_code];
            const divTag =
              product.division === "Coconut"
                ? t("public.productsPage.divisionTagCoconut")
                : t("public.productsPage.divisionTagCopra");
            return (
              <div
                key={product.category_code}
                className="group flex flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-stone-800">
                  <img
                    src={product.image}
                    alt={isEn ? product.defaultName : t(product.nameKey, product.defaultName)}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute start-4 top-4 flex gap-2">
                    <span className="rounded-full bg-coco-950/85 px-3 py-1 text-[11px] font-semibold text-white">
                      {divTag}
                    </span>
                    {live && (
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                          live.in_stock ? "bg-emerald-600 text-white" : "bg-stone-800 text-stone-200"
                        }`}
                      >
                        {live.in_stock ? t("public.catalog.available") : t("public.catalog.onEnquiry")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h2 className="font-display text-xl font-bold text-stone-900 dark:text-white">
                    {isEn ? product.defaultName : t(product.nameKey, product.defaultName)}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-coco-700 dark:text-coco-400">
                    {t("public.productsPage.measurementUnit")}: {product.unitDisplay}
                  </p>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                    {isEn ? product.longDescription : t(product.shortDescKey, product.defaultShortDesc)}
                  </p>

                  {isEn && (
                    <ul className="mt-4 space-y-1.5 border-t border-stone-100 pt-4 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-400">
                      {product.characteristics.slice(0, 2).map((ch) => (
                        <li key={ch} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coco-600" />
                          <span>{ch}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-5 flex items-center gap-2.5 pt-2">
                    <Link to={`/products/${product.slug}`} className="btn-primary flex-1 justify-center text-xs">
                      <span>{t("public.actions.viewProduct")}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link to={`/contact?category=${product.category_code}`} className="btn-secondary text-xs">
                      {t("public.nav.enquire")}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
