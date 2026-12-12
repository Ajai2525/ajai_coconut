import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BrainCircuit, CheckCircle2, Compass, Leaf, Package, Target, Truck } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="bg-white dark:bg-stone-950">
      {/* Page Header */}
      <section className="relative overflow-hidden bg-coco-950 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
              Company Profile &amp; Operating Standards
            </p>
            <h1 className="font-display text-4xl font-extrabold sm:text-5xl">
              About Ajai Coconuts
            </h1>
            <p className="text-base leading-relaxed text-coco-100/85">
              Ajai Coconuts unites commercial coconut and copra trade operations, dedicated transport logistics, and genuine artificial intelligence into a single accountable platform.
            </p>
          </div>
        </div>
      </section>

      {/* Introduction + Image */}
      <section className="py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="space-y-5">
            <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              Built for Modern Agricultural Trade Integrity
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              [Company Introduction Placeholder: Replace with verified incorporation year, registered entity name, and founder profile when official corporate details are supplied.] Ajai Coconuts is engineered to help commercial coconut traders, copra processors, and mill suppliers run transparent, traceable, data-verified supply chains without inventory mixing or double-counted logistics costs.
            </p>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <strong>Editorial Transparency Note:</strong> Historical founding dates, third-party quality certifications, and specific export port credentials are intentionally shown as editable placeholders until verified company documents are attached.
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-stone-200 shadow-md dark:border-stone-800">
            <img
              src="/images/about-processing.jpg"
              alt="Ajai Coconuts Processing & Inspection Facility"
              className="aspect-[16/10] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="border-y border-stone-200/70 bg-stone-50 py-16 dark:border-stone-800 dark:bg-stone-900/40">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <div className="rounded-3xl border border-stone-200 bg-white p-8 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coco-100 text-coco-800 dark:bg-coco-900/60 dark:text-coco-300">
              <Compass className="h-6 w-6" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-bold text-stone-900 dark:text-white">
              Business Vision
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              To modernize traditional coconut and copra trading into an intelligent, batch-traceable agricultural enterprise where growers, processors, transporters, and buyers operate with complete clarity on weight, quality, pricing, and profitability.
            </p>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-8 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              <Target className="h-6 w-6" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-bold text-stone-900 dark:text-white">
              Mission
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              Deliver disciplined category separation across Green Coconut, Black Coconut, Full Dry Copra, Half Dry Copra, and Without Sulphur Copra — backed by practical Scikit-learn forecasting, OpenCV surface inspection, and audited financial ledgers.
            </p>
          </div>
        </div>
      </section>

      {/* Four Core Operational Pillars */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
            Core Domain Expertise
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {[
              {
                icon: Leaf,
                title: "Coconut Business Expertise",
                points: [
                  "Dedicated procurement and piece-count ledgers for Green Coconut and Black Coconut",
                  "Farm-lot supplier balances, batch QR generation, and wholesale invoicing",
                  "Independent revenue, stock movement, and net margin calculation after linked transport",
                ],
              },
              {
                icon: Package,
                title: "Copra Business Expertise",
                points: [
                  "Strict isolation among Full Dry Copra, Half Dry Copra, and Without Sulphur Copra",
                  "Automated unit precision across kg, metric tonnes, standard bags, and bag tare weight",
                  "Separate physical moisture-meter % recording stored cleanly against batch lots",
                ],
              },
              {
                icon: Truck,
                title: "Transportation Operations",
                points: [
                  "Vehicle fleet registry, maintenance logs, and assigned driver records",
                  "Pickup-to-delivery weight verification, fuel usage, toll tracking, and cost per kg",
                  "Direct transaction linkage so transport expenses never go untracked or double-counted",
                ],
              },
              {
                icon: BrainCircuit,
                title: "Technology & AI Innovation",
                points: [
                  "PostgreSQL-backed predictive ML models for price, stock depletion, and category demand",
                  "OpenCV visual inspection and defect classification with explicit optical limitations",
                  "12-language international accessibility with full RTL support for Urdu & Arabic",
                ],
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-3xl border border-stone-200/80 bg-stone-50/70 p-7 dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-coco-700 text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-stone-900 dark:text-white">
                      {pillar.title}
                    </h3>
                  </div>
                  <ul className="mt-5 space-y-2.5 text-sm text-stone-600 dark:text-stone-400">
                    {pillar.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-coco-600" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Editable Corporate Details Placeholder Card */}
          <div className="mt-12 rounded-3xl border border-stone-200 bg-stone-50 p-7 dark:border-stone-800 dark:bg-stone-900">
            <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white">
              Editable Corporate Details &amp; Compliance Placeholders
            </h3>
            <div className="mt-4 grid gap-4 text-sm text-stone-600 sm:grid-cols-3 dark:text-stone-400">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">Registered Business Name</p>
                <p className="mt-1 font-medium text-stone-800 dark:text-stone-200">
                  [Editable Legal Entity Name Placeholder]
                </p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">Export / Trade Corridors</p>
                <p className="mt-1 font-medium text-stone-800 dark:text-stone-200">
                  [Editable Domestic &amp; International Port Corridors Placeholder]
                </p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">Certifications / Licenses</p>
                <p className="mt-1 font-medium text-stone-800 dark:text-stone-200">
                  [Add Verified FSSAI / APEDA / GST Numbers Here]
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/products" className="btn-primary text-xs">
                <span>Browse Products</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link to="/contact" className="btn-secondary text-xs">
                <span>Contact Trade Desk</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
