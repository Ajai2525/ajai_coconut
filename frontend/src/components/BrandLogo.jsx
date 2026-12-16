import React from "react";
import { useSiteContent } from "../context/SiteContentContext";

export default function BrandLogo({ darkText = true, compact = false }) {
  const ctx = useSiteContent();
  const brandName = ctx?.siteContent?.brand?.brand_name || "Ajai Coconuts";
  const logoUrl = ctx?.siteContent?.brand?.logo_url || "/images/ajai-coconuts-logo.png";

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`flex items-center justify-center rounded-xl transition ${
          darkText
            ? "bg-white/95 px-2 py-1 dark:bg-white/95 dark:shadow-sm"
            : "bg-white/95 px-2.5 py-1 shadow-sm"
        }`}
      >
        <img
          src={logoUrl}
          alt={brandName}
          className={`${compact ? "h-9" : "h-11 sm:h-12"} w-auto max-w-[190px] object-contain`}
        />
      </div>
    </div>
  );
}
