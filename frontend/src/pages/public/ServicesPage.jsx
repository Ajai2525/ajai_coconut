import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, BrainCircuit, CheckCircle2, Leaf, Package, ShieldCheck, Truck } from "lucide-react";

const SERVICES = [
  {
    icon: Leaf,
    badge: "Service 01",
    title: "Coconut Sourcing",
    desc: "Direct procurement workflows for Green Coconut and Black Coconut lots sourced from partner plantations and verified grower suppliers.",
    bullets: [
      "Separate category accounting in pieces with grower payable tracking",
      "Farm-batch QR tag assignment at intake for downstream traceability",
      "Real-time supplier settlement ledgers and balance alerts",
    ],
  },
  {
    icon: Package,
    badge: "Service 02",
    title: "Copra Purchasing & Sales",
    desc: "Dedicated commercial trading across Full Dry Copra, Half Dry Copra, and Without Sulphur Copra with multi-unit accuracy.",
    bullets: [
      "Zero mixing across the three copra grades in pricing or inventory",
      "Automated conversions between kilograms, tonnes, and tare-deducted bags",
      "Copra yield estimator and buyer invoicing with PDF/Excel reports",
    ],
  },
  {
    icon: ShieldCheck,
    badge: "Service 03",
    title: "Quality & Stock Management",
    desc: "Structured warehouse stock control backed by separate optical CV inspection and physical moisture-meter instruments.",
    bullets: [
      "Transactional stock validation that strictly prevents negative stock",
      "Separate physical moisture % measurements stored per copra batch",
      "Supplier lead-time replenishment alerts calculated from real consumption",
    ],
  },
  {
    icon: Truck,
    badge: "Service 04",
    title: "Transportation & Logistics",
    desc: "End-to-end vehicle and driver dispatch operations connecting pickup yards, weighbridge weights, and customer deliveries.",
    bullets: [
      "Vehicle maintenance reminders, driver assignment, and trip status tracking",
      "Loading vs unloading weight verification with fuel, toll, and maintenance logs",
      "Direct linkage to Coconut or Copra transactions for true net profitability",
    ],
  },
  {
    icon: BarChart3,
    badge: "Service 05",
    title: "Business Analytics",
    desc: "Audit-ready accounting and management dashboards covering division revenues, expenses, customer receivables, and P&L statements.",
    bullets: [
      "Strictly avoids double-counting transport or inter-division charges",
      "Historical late-payment scoring and customer payment reminder logs",
      "Interactive what-if profit simulation and clean CSV/Excel/PDF exports",
    ],
  },
  {
    icon: BrainCircuit,
    badge: "Service 06",
    title: "AI-Powered Business Intelligence",
    desc: "Machine learning and computer vision services running directly against authorized PostgreSQL business data.",
    bullets: [
      "Scikit-learn price and demand forecasting per category with R² transparency",
      "OpenCV surface defect classification alongside anomaly & duplicate detection",
      "Bilingual English & Tamil text/voice assistant grounded in RBAC database queries",
    ],
  },
];

export default function ServicesPage() {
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
          {SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.title}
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
                  {svc.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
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
