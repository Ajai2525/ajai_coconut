import React from "react";
import DataBadge from "./DataBadge";

export default function StatCard({ title, value, subtitle, icon: Icon, badgeType = "actual", accent = "green" }) {
  const accentMap = {
    green: "bg-coco-100 text-coco-700 dark:bg-coco-900/50 dark:text-coco-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    blue: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
    rose: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
    violet: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  };

  return (
    <div className="card-surface p-5 transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">
            {title}
          </p>
          <p className="mt-2 truncate font-display text-2xl font-bold text-stone-900 dark:text-white">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accentMap[accent] || accentMap.green}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {badgeType && (
        <div className="mt-3">
          <DataBadge type={badgeType} />
        </div>
      )}
    </div>
  );
}
