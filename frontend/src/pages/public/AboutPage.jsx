import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, BrainCircuit, CheckCircle2, Compass, Leaf, Package, Target, Truck } from "lucide-react";
import { useSiteContent } from "../../context/SiteContentContext";

export default function AboutPage() {
  const { t, i18n } = useTranslation();
  const { siteContent } = useSiteContent();
  const isEn = (i18n.language || "en").startsWith("en");
  const about = siteContent?.about || {};
  const home = siteContent?.home || {};

  return (
    <div className="bg-white dark:bg-stone-950">
      <section className="relative overflow-hidden bg-coco-950 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
              {isEn ? about.header_eyebrow || t("public.aboutPage.eyebrow") : t("public.aboutPage.eyebrow")}
            </p>
            <h1 className="font-display text-4xl font-extrabold sm:text-5xl">
              {isEn ? about.page_title || t("public.aboutPage.title") : t("public.aboutPage.title")}
            </h1>
            <p className="text-base leading-relaxed text-coco-100/85">
              {isEn ? about.header_subtitle || t("public.aboutPage.subtitle") : t("public.aboutPage.subtitle")}
            </p>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="space-y-5">
            <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
              {isEn ? about.story_title || t("public.aboutPage.storyTitle") : t("public.aboutPage.storyTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {isEn ? about.story_body || t("public.aboutPage.storyBody") : t("public.aboutPage.storyBody")}
            </p>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              {t("public.aboutPage.transparencyNote")}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-stone-200 shadow-md dark:border-stone-800">
            <img
              src={home.about_image || "/images/about-processing.jpg"}
              alt="Ajai Coconuts Processing & Inspection Facility"
              className="aspect-[16/10] w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="border-y border-stone-200/70 bg-stone-50 py-16 dark:border-stone-800 dark:bg-stone-900/40">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <div className="rounded-3xl border border-stone-200 bg-white p-8 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coco-100 text-coco-800 dark:bg-coco-900/60 dark:text-coco-300">
              <Compass className="h-6 w-6" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-bold text-stone-900 dark:text-white">
              {isEn ? about.vision_title || t("public.aboutPage.visionTitle") : t("public.aboutPage.visionTitle")}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {isEn ? about.vision_body || t("public.aboutPage.visionBody") : t("public.aboutPage.visionBody")}
            </p>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-8 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              <Target className="h-6 w-6" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-bold text-stone-900 dark:text-white">
              {isEn ? about.mission_title || t("public.aboutPage.missionTitle") : t("public.aboutPage.missionTitle")}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {isEn ? about.mission_body || t("public.aboutPage.missionBody") : t("public.aboutPage.missionBody")}
            </p>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-extrabold text-stone-900 dark:text-white">
            {t("public.aboutPage.expertiseHeading")}
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {[
              {
                icon: Leaf,
                title: t("public.aboutPage.exp1Title"),
                points: [t("public.aboutPage.exp1B1"), t("public.aboutPage.exp1B2"), t("public.aboutPage.exp1B3")],
              },
              {
                icon: Package,
                title: t("public.aboutPage.exp2Title"),
                points: [t("public.aboutPage.exp2B1"), t("public.aboutPage.exp2B2"), t("public.aboutPage.exp2B3")],
              },
              {
                icon: Truck,
                title: t("public.aboutPage.exp3Title"),
                points: [t("public.aboutPage.exp3B1"), t("public.aboutPage.exp3B2"), t("public.aboutPage.exp3B3")],
              },
              {
                icon: BrainCircuit,
                title: t("public.aboutPage.exp4Title"),
                points: [t("public.aboutPage.exp4B1"), t("public.aboutPage.exp4B2"), t("public.aboutPage.exp4B3")],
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
                    <h3 className="font-display text-xl font-bold text-stone-900 dark:text-white">{pillar.title}</h3>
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

          <div className="mt-12 rounded-3xl border border-stone-200 bg-stone-50 p-7 dark:border-stone-800 dark:bg-stone-900">
            <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white">
              {t("public.aboutPage.detailsHeading")}
            </h3>
            <div className="mt-4 grid gap-4 text-sm text-stone-600 sm:grid-cols-3 dark:text-stone-400">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  {t("public.aboutPage.legalLabel")}
                </p>
                <p className="mt-1 font-medium text-stone-800 dark:text-stone-200">{about.legal_entity_name}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  {t("public.aboutPage.locationLabel")}
                </p>
                <p className="mt-1 font-medium text-stone-800 dark:text-stone-200">{about.operations_location}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  {t("public.aboutPage.certsLabel")}
                </p>
                <p className="mt-1 font-medium text-stone-800 dark:text-stone-200">{about.certifications_note}</p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/products" className="btn-primary text-xs">
                <span>{t("public.aboutPage.browseProducts")}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link to="/contact" className="btn-secondary text-xs">
                <span>{t("public.aboutPage.contactTradeDesk")}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
