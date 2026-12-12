import React from "react";
import { useSearchParams } from "react-router-dom";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useSiteContent } from "../../context/SiteContentContext";
import EnquiryForm from "../../components/EnquiryForm";

export default function ContactPage() {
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
            Trade Desk &amp; Platform Enquiries
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold sm:text-5xl">
            Contact Us
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-coco-100/85">
            Reach our procurement, sales, transportation, and technical teams. All enquiries validate cleanly and persist into the Ajai Coconuts database.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-5 lg:px-8">
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                {contact.business_name || "Ajai Farms"} — Contact Details
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Direct farm &amp; trade desk contact details for wholesale coconut, copra, and logistics enquiries.
              </p>

              <div className="mt-5 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Phone</p>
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
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Email</p>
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
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Business Address</p>
                    <p className="font-medium text-stone-800 dark:text-stone-200">
                      {contact.address}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Operating Hours</p>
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
                <span>Start WhatsApp Enquiry</span>
              </a>
            </div>

            {/* Google Maps Location */}
            <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-stone-900 dark:text-white">
                  Location Map
                </h3>
                <a
                  href={`https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-coco-50 px-2.5 py-1 text-[11px] font-semibold text-coco-700 hover:bg-coco-100 dark:bg-coco-900/50 dark:text-coco-300"
                >
                  Open Maps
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
              Send Us a Business Enquiry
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
