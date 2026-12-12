import React from "react";
import { useSiteContent } from "../context/SiteContentContext";

export default function BrandLogo({ darkText = true, compact = false }) {
  const ctx = useSiteContent();
  const brandName = ctx?.siteContent?.brand?.brand_name || "Ajai Coconuts";
  const brandSubtitle = ctx?.siteContent?.brand?.brand_subtitle || "Coconut & Copra Intelligence";

  const parts = brandName.trim().split(/\s+/);
  const firstWord = parts[0] || "Ajai";
  const restWords = parts.slice(1).join(" ");

  return (
    <div className="flex items-center gap-3 select-none">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-coco-900 shadow-sm ring-1 ring-amber-400/30">
        <svg viewBox="0 0 64 64" className="h-7 w-7" fill="none" aria-hidden="true">
          <circle cx="32" cy="37" r="14" fill="#F8EBD6" />
          <circle cx="32" cy="37" r="10.5" fill="#166534" />
          <path
            d="M32 10C22 14 16 23 16 34C22 28 27 25 32 24C37 25 42 28 48 34C48 23 42 14 32 10Z"
            fill="#4ADE80"
          />
          <circle cx="32" cy="37" r="4.2" fill="#D97706" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span
            className={`font-display text-lg font-extrabold tracking-tight ${
              darkText ? "text-stone-900 dark:text-white" : "text-white"
            }`}
          >
            {firstWord}{" "}
            {restWords && <span className="text-coco-600 dark:text-coco-400">{restWords}</span>}
          </span>
          <p
            className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
              darkText ? "text-stone-500 dark:text-stone-400" : "text-coco-200/90"
            }`}
          >
            {brandSubtitle}
          </p>
        </div>
      )}
    </div>
  );
}
