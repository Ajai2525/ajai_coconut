import React from "react";
import { useTranslation } from "react-i18next";
import { BrainCircuit, Calculator, Database, Sparkles } from "lucide-react";

const STYLES = {
  actual: {
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    icon: Database,
    key: "badges.actual",
  },
  calculated: {
    cls: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    icon: Calculator,
    key: "badges.calculated",
  },
  aiEstimate: {
    cls: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800",
    icon: BrainCircuit,
    key: "badges.aiEstimate",
  },
  aiRecommendation: {
    cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    icon: Sparkles,
    key: "badges.aiRecommendation",
  },
};

export default function DataBadge({ type = "actual", label }) {
  const { t } = useTranslation();
  const cfg = STYLES[type] || STYLES.actual;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cfg.cls}`}>
      <Icon className="h-3 w-3 shrink-0" />
      <span>{label || t(cfg.key)}</span>
    </span>
  );
}
