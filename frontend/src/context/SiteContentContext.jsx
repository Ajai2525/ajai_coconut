import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api/client";
import { BUSINESS_CONTACT, PUBLIC_PRODUCTS } from "../data/publicCatalog";

export const DEFAULT_SITE_CONTENT = {
  brand: {
    brand_name: "Ajai Coconuts",
    brand_subtitle: "Fresh Coconuts & Quality Copra",
    logo_url: "/images/ajai-coconuts-logo.png",
    tagline: "Pure, Fresh & Naturally Sorted Coconuts from Pollachi",
    footer_description:
      "Ajai Farms, Pollachi — Direct farm sourcing, hygienic sun-dried copra processing, careful grading, and bulk wholesale coconut supply.",
    footer_copyright: "Ajai Coconuts (Ajai Farms, Pollachi) — Coconut & Copra Supply.",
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
      "Farm-direct Green Coconuts, matured Black Coconuts, and naturally sun-dried Copra sourced and delivered cleanly from Pollachi, Tamil Nadu.",
    hero_cta_explore: "Explore Our Products",
    hero_cta_ai: "Request Bulk Quote",
    hero_image: "/images/hero-plantation.jpg",
    about_badge: "About Ajai Coconuts",
    about_title: "Pollachi Coconut Farms, Copra Drying & Wholesale Supply",
    about_intro:
      "At Ajai Farms in Chinna Negamam, Pollachi, we harvest, sort, sun-dry, and dispatch fresh coconuts and segregated copra grades directly to wholesalers, markets, and oil mills.",
    about_image: "/images/about-processing.jpg",
    coconut_showcase_title: "Coconut Products Showcase",
    copra_showcase_title: "Copra Products Showcase",
    capabilities_title: "Our Coconut & Copra Capabilities",
    ai_tech_title: "Authentic Pollachi Processing Standards",
    quality_title: "Natural Drying, Clean Sorting & Moisture Care",
    quality_description:
      "Every lot at Ajai Farms is visually inspected, sorted separately by coconut maturity or copra dryness, checked with calibrated moisture meters before packing, and weighed accurately prior to dispatch.",
    logistics_title: "Farm-to-Buyer Truck Logistics",
    logistics_description:
      "From grove loading in Pollachi to weighbridge verification and timely market delivery, our dedicated transport dispatches keep bulk coconut crates and jute copra bags moving smoothly.",
    transport_image: "/images/transport-fleet.jpg",
    why_title: "Why Choose Ajai Coconuts",
    contact_heading: "Connect With Ajai Coconuts Trade Desk",
    contact_description:
      "Send wholesale supply enquiries for Green Coconut, Black Coconut, Full Dry Copra, Half Dry Copra, or Without Sulphur Copra directly to our Pollachi farm desk.",
  },
  about: {
    header_eyebrow: "Pollachi Farm Heritage & Supply Standards",
    page_title: "About Ajai Coconuts",
    header_subtitle:
      "Ajai Coconuts (Ajai Farms) delivers carefully sorted whole coconuts and clean sun-dried copra directly from Tamil Nadu's coconut belt.",
    story_title: "Rooted in Pollachi Coconut Farming",
    story_body:
      "Based at Periya Kamitiyar Thoppu, Chinna Negamam - 642120, Pollachi, Tamil Nadu, Ajai Farms handles direct grove harvesting, dehusking, copra sun-drying yards, clean grading, and reliable bulk road dispatch for regional traders and oil mills.",
    vision_title: "Our Vision",
    vision_body:
      "To supply consistently graded fresh coconuts and pure sun-dried copra straight from farm groves to markets and oil millers with complete honesty in weight, moisture, and quality.",
    mission_title: "Our Mission",
    mission_body:
      "Maintain strict grade separation across Green Coconut, Black Coconut, Full Dry Copra, Half Dry Copra, and Without Sulphur Copra while providing dependable packaging and on-time truck delivery.",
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
      title: "Fresh Coconut Sourcing",
      desc: "Direct farm-level harvesting and procurement of tender Green Coconuts and matured Black Coconuts across the Pollachi coconut belt.",
      bullets: [
        "Sorted strictly by size, maturity, and outer shell condition",
        "Separate Green Coconut and Black Coconut wholesale batches",
        "Fresh farm-gate collection supporting daily and seasonal demand",
      ],
    },
    {
      id: "copra_trade",
      badge: "Service 02",
      title: "Copra Processing & Supply",
      desc: "Dedicated drying and wholesale supply across Full Dry Copra, Half Dry Copra, and Without Sulphur Copra.",
      bullets: [
        "Strictly segregated drying yards and storage for all three copra grades",
        "Natural sulphur-free copra option prepared for clean-label buyers",
        "Supplied in kilograms, metric tonnes, and calibrated 50 kg bags",
      ],
    },
    {
      id: "quality_stock",
      badge: "Service 03",
      title: "Moisture Testing & Quality Grading",
      desc: "Careful physical sorting and moisture inspection ensuring every outgoing lot matches buyer expectations.",
      bullets: [
        "Manual visual inspection for shell cracks, blemishes, and clean cups",
        "Physical moisture-meter checks before packing copra sacks",
        "Zero blending between different drying stages or grades",
      ],
    },
    {
      id: "packaging",
      badge: "Service 04",
      title: "Bulk Grading & Custom Packaging",
      desc: "Clean commercial packing built for domestic mandis, wholesale buyers, food processors, and oil mills.",
      bullets: [
        "Breathable burlap gunny sacks and food-grade-lined copra bags",
        "Net-weight verification accounting for bag tare weight",
        "Count-verified wholesale lots and pallets for whole coconuts",
      ],
    },
    {
      id: "logistics",
      badge: "Service 05",
      title: "Farm-to-Buyer Transportation",
      desc: "Coordinated truck loading and direct road dispatch from our Pollachi yard to market hubs and oil mills.",
      bullets: [
        "Weighbridge loading and unloading weight checks for every load",
        "Experienced fleet drivers familiar with delicate coconut & copra cargo",
        "Reliable corridor delivery across Tamil Nadu and neighbouring states",
      ],
    },
    {
      id: "wholesale",
      badge: "Service 06",
      title: "Oil Mill & Wholesale Partnerships",
      desc: "Dependable seasonal and year-round contract supply tailored for oil extractors, dry fruit traders, and wholesale buyers.",
      bullets: [
        "Consistent grade specification across repeat dispatches",
        "Direct farm-desk coordination via phone, WhatsApp, and email",
        "Clear lot references from grove harvest through customer delivery",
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
