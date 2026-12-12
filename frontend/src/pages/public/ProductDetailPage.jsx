import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CheckCircle2, Mail, Package, Phone, QrCode, ShieldAlert } from "lucide-react";
import { api } from "../../api/client";
import { PUBLIC_PRODUCTS } from "../../data/publicCatalog";
import { useSiteContent } from "../../context/SiteContentContext";
import EnquiryForm from "../../components/EnquiryForm";

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const { siteContent } = useSiteContent();
  const isEn = (i18n.language || "en").startsWith("en");
  const contact = siteContent?.contact || {};
  const baseProduct = PUBLIC_PRODUCTS.find((p) => p.slug === slug) || PUBLIC_PRODUCTS[0];
  const ov = siteContent?.products?.[baseProduct.category_code] || {};
  const product = {
    ...baseProduct,
    defaultName: ov.name || baseProduct.defaultName,
    unitDisplay: ov.unit_display || baseProduct.unitDisplay,
    longDescription: ov.long_desc || baseProduct.longDescription,
    characteristics: ov.characteristics || baseProduct.characteristics,
    packaging: ov.packaging || baseProduct.packaging,
    image: ov.image || baseProduct.image,
  };
  const [liveCatalog, setLiveCatalog] = useState(null);

  useEffect(() => {
    api
      .get("/public/catalog")
      .then((res) => {
        const match = (res.products || []).find((p) => p.category_code === product.category_code);
        setLiveCatalog(match || null);
      })
      .catch(() => {});
  }, [product.category_code]);

  const divTag =
    product.division === "Coconut"
      ? t("public.productsPage.divisionTagCoconut")
      : t("public.productsPage.divisionTagCopra");

  return (
    <div className="bg-white py-12 dark:bg-stone-950">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/products"
          className="inline-flex items-center gap-2 text-xs font-semibold text-coco-700 hover:text-coco-800 dark:text-coco-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t("public.productDetail.backToAll")}</span>
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-stone-100 shadow-lg dark:border-stone-800 dark:bg-stone-900">
            <img
              src={product.image}
              alt={isEn ? product.defaultName : t(product.nameKey, product.defaultName)}
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>

          <div className="flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-coco-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-coco-800 dark:bg-coco-900/50 dark:text-coco-300">
                {divTag}
              </span>
              {liveCatalog && (
                <span
                  className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                    liveCatalog.in_stock
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                      : "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  {liveCatalog.in_stock
                    ? `${t("public.productDetail.activeBatches")}: ${liveCatalog.available_batches_count}`
                    : t("public.productDetail.supplyOnEnquiry")}
                </span>
              )}
            </div>

            <h1 className="font-display text-4xl font-extrabold text-stone-900 dark:text-white">
              {isEn ? product.defaultName : t(product.nameKey, product.defaultName)}
            </h1>

            <p className="text-base leading-relaxed text-stone-600 dark:text-stone-400">
              {isEn ? product.longDescription : t(product.shortDescKey, product.defaultShortDesc)}
            </p>

            <div className="rounded-2xl border border-stone-200/80 bg-stone-50 p-5 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                {t("public.productDetail.characteristicsTitle")}
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm text-stone-600 dark:text-stone-300">
                {product.characteristics.map((ch) => (
                  <li key={ch} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                    <span>{ch}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-stone-200/80 p-4 dark:border-stone-800">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-400">
                  <Package className="h-3.5 w-3.5 text-coco-600" />
                  <span>{t("public.productDetail.unitsPackagingTitle")}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-stone-900 dark:text-white">
                  {product.unitDisplay}
                </p>
                <p className="mt-1 text-xs text-stone-500">{product.packaging}</p>
              </div>
              <div className="rounded-2xl border border-stone-200/80 p-4 dark:border-stone-800">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-400">
                  <QrCode className="h-3.5 w-3.5 text-coco-600" />
                  <span>{t("public.productDetail.traceabilityTitle")}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-stone-900 dark:text-white">
                  {t("public.productDetail.traceabilityHeading")}
                </p>
                <p className="mt-1 text-xs text-stone-500">{t("public.productDetail.traceabilityDesc")}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t("public.productDetail.honestyNotice")}</span>
            </div>

            <div className="flex flex-wrap items-center gap-5 border-t border-stone-200 pt-5 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-400">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-coco-600" />
                {contact.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-coco-600" />
                {contact.email}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-16 grid gap-10 border-t border-stone-200 pt-14 lg:grid-cols-5 dark:border-stone-800">
          <div className="space-y-4 lg:col-span-2">
            <h2 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">
              {t("public.productDetail.quoteHeading")}: {isEn ? product.defaultName : t(product.nameKey, product.defaultName)}
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {t("public.productDetail.quoteDesc")}
            </p>
          </div>
          <div className="lg:col-span-3">
            <EnquiryForm
              key={product.category_code}
              defaultCategory={product.category_code}
              defaultInquiryType="product"
              sourcePage={`product:${product.slug}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
