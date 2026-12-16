import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api/client";
import { BUSINESS_CONTACT, PUBLIC_PRODUCTS } from "../data/publicCatalog";

export const DEFAULT_SITE_CONTENT = {
  brand: {
    brand_name: "Ajai Coconuts",
    brand_subtitle: "Coconut & Copra Intelligence",
    logo_url: "/images/ajai-coconuts-logo.png",
    tagline: "Smart Solutions for a Smarter Coconut Business",
    footer_description:
      "Genuine AI-powered coconut and copra enterprise combining trade operations, fleet logistics, and machine learning intelligence.",
    footer_copyright: "Ajai Coconuts (Ajai Farms) — Coconut Business & AI Intelligence Platform.",
  },
  contact: {
    business_name: BUSINESS_CONTACT.businessName,
    phone: BUSINESS_CONTACT.phoneDisplay,
    whatsapp_number: BUSINESS_CONTACT.whatsappRaw,
    email: BUSINESS_CONTACT.email,
    address: BUSINESS_CONTACT.address,
    operating_hours: BUSINESS_CONTACT.hours,
    map_query: BUSINESS_CONTACT.mapQuery,
  },
  home: {
    hero_heading: "Growing the Future of Coconut Business",
    hero_subheading:
      "Discover smarter coconut sourcing, copra management, processing, transportation and AI-powered business intelligence.",
    hero_cta_explore: "Explore Our Business",
    hero_cta_ai: "Discover AI Intelligence",
    hero_image: "/images/hero-plantation.jpg",
    about_badge: "About Ajai Coconuts",
    about_title: "Integrated Coconut Agriculture, Copra Processing & AI Intelligence",
    about_intro:
      "Ajai Coconuts connects coconut sourcing, segregated copra grading, dedicated fleet transportation, and database-grounded AI analytics into one unified platform.",
    about_image: "/images/about-processing.jpg",
    coconut_showcase_title: "Coconut Products Showcase",
    copra_showcase_title: "Copra Products Showcase",
    capabilities_title: "Core Business Capabilities",
    ai_tech_title: "AI-Powered Agricultural Intelligence",
    quality_title: "Quality Assurance & Transparent Accounting",
    quality_description:
      "Ajai Coconuts enforces scientific honesty in agricultural grading. Optical photographs evaluate visible skin/shell appearance and surface blemishes, while actual copra moisture percentages are measured physically via moisture meters and stored in verifiable batch logs.",
    logistics_title: "Transportation & Fleet Logistics",
    logistics_description:
      "Manage agricultural trucks, assigned drivers, pickup-to-delivery routes, loading vs unloading weights, fuel usage, tolls, and scheduled vehicle maintenance in one unified ledger linked straight to batches and invoices.",
    transport_image: "/images/transport-fleet.jpg",
    why_title: "Why Choose Ajai Coconuts",
    contact_heading: "Connect With Ajai Coconuts Trade & Technology Desk",
    contact_description:
      "Submit wholesale supply enquiries for Green Coconut, Black Coconut, or Copra grades, or schedule a walkthrough of the Ajai Coconuts AI Intelligence platform.",
  },
  about: {
    header_eyebrow: "Company Profile & Operating Standards",
    page_title: "About Ajai Coconuts",
    header_subtitle:
      "Ajai Coconuts unites commercial coconut and copra trade operations, dedicated transport logistics, and genuine artificial intelligence into a single accountable platform.",
    story_title: "Built for Modern Agricultural Trade Integrity",
    story_body:
      "Based at Ajai Farms in Chinna Negamam, Pollachi, Tamil Nadu, Ajai Coconuts is engineered to help commercial coconut traders, copra processors, and mill suppliers run transparent, traceable, data-verified supply chains without inventory mixing or double-counted logistics costs.",
    vision_title: "Business Vision",
    vision_body:
      "To modernize traditional coconut and copra trading into an intelligent, batch-traceable agricultural enterprise where growers, processors, transporters, and buyers operate with complete clarity on weight, quality, pricing, and profitability.",
    mission_title: "Mission",
    mission_body:
      "Deliver disciplined category separation across Green Coconut, Black Coconut, Full Dry Copra, Half Dry Copra, and Without Sulphur Copra — backed by practical Scikit-learn forecasting, OpenCV surface inspection, and audited financial ledgers.",
    legal_entity_name: "Ajai Farms (Ajai Coconuts)",
    operations_location: BUSINESS_CONTACT.address,
    certifications_note: "[Add Verified FSSAI / APEDA / GST Numbers Here]",
  },
  products: Object.fromEntries(
    PUBLIC_PRODUCTS.map((p) => [
      p.category_code,
      {
        name: p.defaultName,
        slug: p.slug,
        division: p.division,
        unit_display: p.unitDisplay,
        short_desc: p.defaultShortDesc,
        long_desc: p.longDescription,
        characteristics: p.characteristics,
        packaging: p.packaging,
        image: p.image,
      },
    ])
  ),
  services: [
    {
      id: "sourcing",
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
      id: "copra_trade",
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
      id: "quality_stock",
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
      id: "logistics",
      badge: "Service 04",
      title: "Transportation & Logistics",
      desc: "End-to-end vehicle and driver dispatch operations connecting pickup yards, weighbridge weights, and customer deliveries.",
      bullets: [
        "Vehicle maintenance reminders, driver assignment, and trip status tracking",
        "Loading vs unloading weight verification with fuel, toll, and maintenance logs",
        "Direct transaction linkage to Coconut or Copra transactions for true net profitability",
      ],
    },
    {
      id: "analytics",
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
      id: "ai_intel",
      badge: "Service 06",
      title: "AI-Powered Business Intelligence",
      desc: "Machine learning and computer vision services running directly against authorized PostgreSQL business data.",
      bullets: [
        "Scikit-learn price and demand forecasting per category with R² transparency",
        "OpenCV surface defect classification alongside anomaly & duplicate detection",
        "Bilingual English & Tamil text/voice assistant grounded in RBAC database queries",
      ],
    },
  ],
};

const SiteContentContext = createContext(null);

export function SiteContentProvider({ children }) {
  const [siteContent, setSiteContent] = useState(DEFAULT_SITE_CONTENT);
  const [updatedAt, setUpdatedAt] = useState(null);

  const refreshSiteContent = useCallback(async () => {
    try {
      const res = await api.get("/public/site-content");
      if (res?.content) {
        setSiteContent(res.content);
        setUpdatedAt(res.updated_at || null);
      }
    } catch {
      // Fallback cleanly to built-in defaults if offline
    }
  }, []);

  useEffect(() => {
    refreshSiteContent();
  }, [refreshSiteContent]);

  const saveSiteContent = async (updatedContent) => {
    const res = await api.put("/public/site-content", { content: updatedContent });
    if (res?.content) {
      setSiteContent(res.content);
      setUpdatedAt(res.updated_at || null);
    }
    return res;
  };

  const resetSiteContent = async () => {
    const res = await api.post("/public/site-content/reset", {});
    if (res?.content) {
      setSiteContent(res.content);
      setUpdatedAt(null);
    }
    return res;
  };

  const uploadSiteMedia = async (file) => {
    const fd = new FormData();
    fd.append("image", file);
    return api.upload("/public/site-media", fd);
  };

  return (
    <SiteContentContext.Provider
      value={{ siteContent, updatedAt, refreshSiteContent, saveSiteContent, resetSiteContent, uploadSiteMedia }}
    >
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}
