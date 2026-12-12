import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, BrainCircuit, CheckCircle2, Leaf, Package, ShieldCheck, Truck } from "lucide-react";
import { useSiteContent } from "../../context/SiteContentContext";

const SERVICE_ICONS = {
  sourcing: Leaf,
  copra_trade: Package,
  quality_stock: ShieldCheck,
  logistics: Truck,
  analytics: BarChart3,
  ai_intel: BrainCircuit,
};

export default function ServicesPage() {
  const { siteContent } = useSiteContent();
  const servicesList = siteContent?.services || [];

  return (
    <div className="bg-stone-50 dark:bg-stone-950">
      <section className="bg-coco-950 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
            End-to-End Coconut &amp; Copra Operations
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">
            Our Services
          </h1>
          <p className="mt-4 max-w-2xl text-base text-coco-100/85">
            Six integrated service pillars engineered to keep coconut sourcing, copra trade, warehouse stock, transport logistics, and AI intelligence tightly connected.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          {servicesList.map((svc, idx) => {
            const Icon = SERVICE_ICONS[svc.id] || [Leaf, Package, ShieldCheck, Truck, BarChart3, BrainCircuit][idx % 6];
            return (
              <div
                key={svc.id || svc.title || idx}
                className="flex flex-col rounded-3xl border border-stone-200/80 bg-white p-8 shadow-sm transition hover:border-coco-300 dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coco-700 text-white">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-coco-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-coco-800 dark:bg-coco-900/60 dark:text-coco-300">
                    {svc.badge}
                  </span>
                </div>

                <h2 className="mt-5 font-display text-2xl font-bold text-stone-900 dark:text-white">
                  {svc.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                  {svc.desc}
                </p>

                <ul className="mt-5 flex-1 space-y-2.5 border-t border-stone-100 pt-5 text-sm text-stone-600 dark:border-stone-800 dark:text-stone-300">
                  {(svc.bullets || []).map((b, bIdx) => (
                    <li key={bIdx} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mx-auto mt-14 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl bg-coco-900 p-8 text-white">
            <div>
              <h2 className="font-display text-2xl font-extrabold">
                Ready to inspect Ajai Coconuts AI or initiate a trade enquiry?
              </h2>
              <p className="mt-1 text-sm text-coco-100/80">
                Explore live OpenCV quality preview on our AI Intelligence showcase or reach out to our trade desk.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-xs font-bold text-stone-950 transition hover:bg-amber-400"
              >
                <span>Open AI Intelligence</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <span>Contact Us</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
