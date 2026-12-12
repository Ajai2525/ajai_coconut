import React from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useSiteContent } from "../../context/SiteContentContext";
import EnquiryForm from "../../components/EnquiryForm";

export default function ContactPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const initialCategory = params.get("category") || "";
  const { siteContent } = useSiteContent();
  const contact = siteContent?.contact || {};
  const waNumber = contact.whatsapp_number || "916369082525";
  const mapQuery = contact.map_query || contact.address || "Pollachi Tamil Nadu India";

  return (
    <div className="bg-stone-50 dark:bg-stone-950">
      <section className="bg-coco-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
            {t("public.contactPage.eyebrow")}
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold sm:text-5xl">
            {t("public.contactPage.title")}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-coco-100/85">
            {t("public.contactPage.subtitle")}
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-5 lg:px-8">
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                {contact.business_name || "Ajai Farms"}
              </h2>
              <p className="mt-1 text-xs text-stone-500">{t("public.contactPage.cardSub")}</p>

              <div className="mt-5 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                      {t("public.contactPage.phoneLabel")}
                    </p>
                    <a
                      href={`tel:${(contact.phone || "").replace(/\s+/g, "")}`}
                      className="font-medium text-stone-800 hover:text-coco-700 dark:text-stone-200 dark:hover:text-coco-400"
                    >
                      {contact.phone}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                      {t("public.contactPage.emailLabel")}
                    </p>
                    <a
                      href={`mailto:${contact.email}`}
                      className="font-medium text-stone-800 hover:text-coco-700 dark:text-stone-200 dark:hover:text-coco-400"
                    >
                      {contact.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                      {t("public.contactPage.addressLabel")}
                    </p>
                    <p className="font-medium text-stone-800 dark:text-stone-200">
                      {contact.address}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                      {t("public.contactPage.hoursLabel")}
                    </p>
                    <p className="font-medium text-stone-800 dark:text-stone-200">
                      {contact.operating_hours}
                    </p>
                  </div>
                </div>
              </div>

              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                  `Hello ${siteContent?.brand?.brand_name || "Ajai Coconuts"}, I have a business enquiry.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t("public.contactPage.startWhatsapp")}</span>
              </a>
            </div>

            <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-stone-900 dark:text-white">
                  {t("public.contactPage.mapTitle")}
                </h3>
                <a
                  href={`https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-coco-50 px-2.5 py-1 text-[11px] font-semibold text-coco-700 hover:bg-coco-100 dark:bg-coco-900/50 dark:text-coco-300"
                >
                  {t("public.contactPage.openMaps")}
                </a>
              </div>
              <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800">
                <iframe
                  title="Ajai Farms Location Map"
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
                  className="aspect-[16/10] w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            <h2 className="mb-4 font-display text-2xl font-extrabold text-stone-900 dark:text-white">
              {t("public.contactPage.formHeading")}
            </h2>
            <EnquiryForm
              defaultCategory={initialCategory}
              defaultInquiryType={initialCategory ? "product" : "general"}
              sourcePage="contact"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
