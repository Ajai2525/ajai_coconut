import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, MessageCircle, Send } from "lucide-react";
import { api } from "../api/client";
import { PUBLIC_PRODUCTS } from "../data/publicCatalog";
import { useSiteContent } from "../context/SiteContentContext";

export default function EnquiryForm({
  defaultCategory = "",
  defaultInquiryType = "general",
  sourcePage = "contact",
  compact = false,
}) {
  const { t } = useTranslation();
  const { siteContent } = useSiteContent();
  const [form, setForm] = useState({
    name: "",
    company_name: "",
    email: "",
    phone: "",
    inquiry_type: defaultInquiryType,
    product_category: defaultCategory,
    quantity_interest: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await api.post("/public/enquiries", {
        ...form,
        source_page: sourcePage,
      });
      if (!res?.enquiry) {
        throw new Error(
          "Online enquiry server is not connected yet. Please use WhatsApp (+91 6369082525) or email nvajai07@gmail.com."
        );
      }
      setSubmitted(res.enquiry);
      setForm({
        name: "",
        company_name: "",
        email: "",
        phone: "",
        inquiry_type: defaultInquiryType,
        product_category: defaultCategory,
        quantity_interest: "",
        message: "",
      });
    } catch (err) {
      setError(err.message || "Unable to submit enquiry. Please check all fields.");
    } finally {
      setSubmitting(false);
    }
  };

  const waNumber = siteContent?.contact?.whatsapp_number || "916369082525";
  const whatsappUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    `Hello ${siteContent?.brand?.brand_name || "Ajai Coconuts"}, I am enquiring about ${
      form.product_category || defaultCategory || "Coconut & Copra supply"
    }.`
  )}`;

  return (
    <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900 sm:p-8">
      {submitted ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <h3 className="font-display text-lg font-bold">
              {t("public.enquiryForm.recordedTitle")} ({submitted.reference_code})
            </h3>
          </div>
          <p className="text-sm">{t("public.enquiryForm.recordedBody")}</p>
          <button type="button" onClick={() => setSubmitted(null)} className="btn-primary text-xs">
            {t("public.enquiryForm.submitAnother")}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className={`grid gap-4 ${compact ? "sm:grid-cols-2" : "md:grid-cols-2"}`}>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t("public.enquiryForm.fullName")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
                placeholder="Rajesh Kumar"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t("public.enquiryForm.company")}
              </label>
              <input
                type="text"
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="input-field"
                placeholder="Agro Trade Enterprises"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t("public.enquiryForm.email")}
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
                placeholder="buyer@example.com"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t("public.enquiryForm.phone")}
              </label>
              <input
                type="tel"
                required
                minLength={7}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
                placeholder="+91 98765 43210"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t("public.enquiryForm.inquiryType")}
              </label>
              <select
                value={form.inquiry_type}
                onChange={(e) => setForm({ ...form, inquiry_type: e.target.value })}
                className="input-field"
              >
                <option value="general">{t("public.enquiryForm.typeGeneral")}</option>
                <option value="product">{t("public.enquiryForm.typeProduct")}</option>
                <option value="transport">{t("public.enquiryForm.typeTransport")}</option>
                <option value="sample">{t("public.enquiryForm.typeSample")}</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t("public.enquiryForm.productCategory")}
              </label>
              <select
                value={form.product_category}
                onChange={(e) => setForm({ ...form, product_category: e.target.value })}
                className="input-field"
              >
                <option value="">{t("public.enquiryForm.allCategories")}</option>
                {PUBLIC_PRODUCTS.map((p) => (
                  <option key={p.category_code} value={p.category_code}>
                    {t(p.nameKey, p.defaultName)} ({p.unitDisplay})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!compact && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t("public.enquiryForm.quantityInterest")}
              </label>
              <input
                type="text"
                value={form.quantity_interest}
                onChange={(e) => setForm({ ...form, quantity_interest: e.target.value })}
                className="input-field"
                placeholder="10,000 / 5 MT"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t("public.enquiryForm.message")}
            </label>
            <textarea
              required
              minLength={8}
              rows={compact ? 3 : 4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="input-field"
              placeholder={t("public.enquiryForm.messagePlaceholder")}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
              <Send className="h-4 w-4" />
              <span>{submitting ? t("public.enquiryForm.submitting") : t("public.enquiryForm.sendEnquiry")}</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t("public.enquiryForm.whatsappEnquiry")}</span>
            </a>
          </div>
        </form>
      )}
    </div>
  );
}
