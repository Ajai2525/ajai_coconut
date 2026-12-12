import React, { useState } from "react";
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

  const { siteContent } = useSiteContent();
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
            <h3 className="font-display text-lg font-bold">Enquiry Recorded ({submitted.reference_code})</h3>
          </div>
          <p className="text-sm">
            Thank you, <span className="font-semibold">{submitted.name}</span>. Your enquiry has been stored in
            our business database for review by our trade desk.
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(null)}
            className="btn-primary text-xs"
          >
            Submit Another Enquiry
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
                Full Name *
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
                Company / Organization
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
                Email Address *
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
                Phone / WhatsApp Number *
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
                Enquiry Type
              </label>
              <select
                value={form.inquiry_type}
                onChange={(e) => setForm({ ...form, inquiry_type: e.target.value })}
                className="input-field"
              >
                <option value="general">General Business Enquiry</option>
                <option value="product">Product Supply / Quote</option>
                <option value="transport">Logistics &amp; Transportation</option>
                <option value="ai_demo">Ajai Coconuts AI Platform Demo</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Product Category
              </label>
              <select
                value={form.product_category}
                onChange={(e) => setForm({ ...form, product_category: e.target.value })}
                className="input-field"
              >
                <option value="">All Coconut &amp; Copra Categories</option>
                {PUBLIC_PRODUCTS.map((p) => (
                  <option key={p.category_code} value={p.category_code}>
                    {p.defaultName} ({p.unitDisplay})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!compact && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Estimated Volume / Quantity (Optional)
              </label>
              <input
                type="text"
                value={form.quantity_interest}
                onChange={(e) => setForm({ ...form, quantity_interest: e.target.value })}
                className="input-field"
                placeholder="e.g., 10,000 Pieces or 5 Metric Tonnes"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Message *
            </label>
            <textarea
              required
              minLength={8}
              rows={compact ? 3 : 4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="input-field"
              placeholder="Share your supply requirements, preferred copra/coconut grade, delivery corridor, or questions..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
              <Send className="h-4 w-4" />
              <span>{submitting ? "Submitting..." : "Send Enquiry"}</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp Enquiry</span>
            </a>
          </div>
        </form>
      )}
    </div>
  );
}
