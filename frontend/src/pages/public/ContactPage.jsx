import React from "react";
import { useSearchParams } from "react-router-dom";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { PLACEHOLDER_CONTACT } from "../../data/publicCatalog";
import EnquiryForm from "../../components/EnquiryForm";

export default function ContactPage() {
  const [params] = useSearchParams();
  const initialCategory = params.get("category") || "";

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
                Corporate Contact Placeholders
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Update with your verified corporate contact numbers, office address, and WhatsApp trade line before production launch.
              </p>

              <div className="mt-5 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Phone</p>
                    <p className="font-medium text-stone-800 dark:text-stone-200">
                      {PLACEHOLDER_CONTACT.phoneDisplay}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Email</p>
                    <p className="font-medium text-stone-800 dark:text-stone-200">
                      {PLACEHOLDER_CONTACT.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Business Address</p>
                    <p className="font-medium text-stone-800 dark:text-stone-200">
                      {PLACEHOLDER_CONTACT.address}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-coco-700 dark:text-coco-400" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Operating Hours</p>
                    <p className="font-medium text-stone-800 dark:text-stone-200">
                      {PLACEHOLDER_CONTACT.hours}
                    </p>
                  </div>
                </div>
              </div>

              <a
                href={`https://wa.me/${PLACEHOLDER_CONTACT.whatsappRaw}?text=${encodeURIComponent(
                  "Hello Ajai Coconuts, I have a business enquiry."
                )}`}
                target="_blank"
                rel="noreferrer"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Start WhatsApp Enquiry</span>
              </a>
            </div>

            {/* Google Maps Integration Placeholder */}
            <div className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-stone-900 dark:text-white">
                  Google Maps Location Placeholder
                </h3>
                <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-stone-800">
                  Map Slot
                </span>
              </div>
              <div className="mt-3 flex aspect-[16/10] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-5 text-center dark:border-stone-700 dark:bg-stone-950">
                <MapPin className="h-8 w-8 text-coco-700 dark:text-coco-400" />
                <p className="mt-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Google Maps Embed Integration Placeholder
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  Configure your verified Google Maps iframe URL or coordinates once your processing yard location is finalized.
                </p>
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
