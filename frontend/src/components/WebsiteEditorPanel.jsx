import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, ExternalLink, ImagePlus, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useSiteContent } from "../context/SiteContentContext";

const SECTION_TABS = [
  { id: "brand_contact", labelKey: "cms.tabs.brand_contact" },
  { id: "home", labelKey: "cms.tabs.home" },
  { id: "about", labelKey: "cms.tabs.about" },
  { id: "products", labelKey: "cms.tabs.products" },
  { id: "services", labelKey: "cms.tabs.services" },
];

export default function WebsiteEditorPanel() {
  const { t } = useTranslation();
  const { siteContent, updatedAt, saveSiteContent, resetSiteContent, uploadSiteMedia } = useSiteContent();
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(siteContent)));
  const [subTab, setSubTab] = useState("brand_contact");
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(siteContent)));
  }, [siteContent]);

  const setNested = (section, field, value) => {
    setDraft((prev) => ({
      ...prev,
      [section]: {
        ...(prev[section] || {}),
        [field]: value,
      },
    }));
  };

  const setProductField = (code, field, value) => {
    setDraft((prev) => ({
      ...prev,
      products: {
        ...(prev.products || {}),
        [code]: {
          ...(prev.products?.[code] || {}),
          [field]: value,
        },
      },
    }));
  };

  const setServiceField = (idx, field, value) => {
    setDraft((prev) => {
      const next = [...(prev.services || [])];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, services: next };
    });
  };

  const handleImageUpload = async (file, key, onUploaded) => {
    if (!file) return;
    setUploadingKey(key);
    setErrMsg("");
    try {
      const res = await uploadSiteMedia(file);
      onUploaded(res.url);
      setStatusMsg("Image uploaded cleanly. Click 'Save Website Changes' to publish.");
    } catch (err) {
      setErrMsg(err.message || "Image upload failed");
    } finally {
      setUploadingKey("");
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    setSaving(true);
    setErrMsg("");
    setStatusMsg("");
    try {
      await saveSiteContent(draft);
      setStatusMsg("All website changes saved to PostgreSQL and published live!");
    } catch (err) {
      setErrMsg(err.message || "Failed to save website content");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm("Reset all editable website text & images back to default Ajai Coconuts settings?")) return;
    setSaving(true);
    setErrMsg("");
    try {
      await resetSiteContent();
      setStatusMsg("Website content reset to defaults.");
    } catch (err) {
      setErrMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const renderInput = (label, value, onChange, multiline = false, rows = 3) => (
    <div>
      <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">{label}</label>
      {multiline ? (
        <textarea rows={rows} value={value || ""} onChange={(e) => onChange(e.target.value)} className="input-field" />
      ) : (
        <input type="text" value={value || ""} onChange={(e) => onChange(e.target.value)} className="input-field" />
      )}
    </div>
  );

  const renderImagePicker = (label, currentUrl, key, onChangeUrl) => (
    <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-800/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">{label}</span>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-coco-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-coco-800">
          <ImagePlus className="h-3.5 w-3.5" />
          <span>{uploadingKey === key ? "Uploading..." : "Upload New Photo"}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleImageUpload(e.target.files?.[0], key, onChangeUrl)}
          />
        </label>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-3">
        {currentUrl && (
          <img
            src={currentUrl}
            alt={label}
            className="h-16 w-24 rounded-xl border border-stone-200 object-cover dark:border-stone-700"
          />
        )}
        <input
          type="text"
          value={currentUrl || ""}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder="/images/..."
          className="input-field flex-1 text-xs"
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-coco-200 bg-coco-50/70 p-4 dark:border-coco-900/60 dark:bg-coco-950/30">
        <div>
          <h3 className="font-display text-base font-bold text-stone-900 dark:text-white">
            {t("cms.title")}
          </h3>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {t("cms.subtitle")}
            {updatedAt ? ` (${new Date(updatedAt).toLocaleString()})` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="btn-secondary text-xs">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{t("cms.viewPublicSite")}</span>
          </a>
          <button type="button" onClick={handleReset} disabled={saving} className="btn-secondary text-xs text-rose-600">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t("cms.resetDefaults")}</span>
          </button>
          <button type="button" onClick={handleSave} disabled={saving} className="btn-primary text-xs">
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? t("cms.saving") : t("cms.saveChanges")}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errMsg && <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{errMsg}</div>}

      {/* Section Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {SECTION_TABS.map((tItem) => (
          <button
            key={tItem.id}
            type="button"
            onClick={() => setSubTab(tItem.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              subTab === tItem.id
                ? "bg-coco-700 text-white"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            {t(tItem.labelKey)}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* 1. Brand & Contact */}
        {subTab === "brand_contact" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
              <h4 className="font-display text-sm font-bold text-stone-900 dark:text-white">Brand &amp; Header/Footer</h4>
              {renderInput("Brand Name", draft.brand?.brand_name, (v) => setNested("brand", "brand_name", v))}
              {renderInput("Header Subtitle", draft.brand?.brand_subtitle, (v) => setNested("brand", "brand_subtitle", v))}
              {renderImagePicker("Brand Logo Image", draft.brand?.logo_url, "brand_logo", (url) => setNested("brand", "logo_url", url))}
              {renderInput("Top Tagline", draft.brand?.tagline, (v) => setNested("brand", "tagline", v))}
              {renderInput("Footer Description", draft.brand?.footer_description, (v) => setNested("brand", "footer_description", v), true, 3)}
              {renderInput("Footer Copyright Line", draft.brand?.footer_copyright, (v) => setNested("brand", "footer_copyright", v))}
            </div>

            <div className="space-y-3 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
              <h4 className="font-display text-sm font-bold text-stone-900 dark:text-white">Contact &amp; Google Map</h4>
              {renderInput("Business / Farm Name", draft.contact?.business_name, (v) => setNested("contact", "business_name", v))}
              {renderInput("Phone Display", draft.contact?.phone, (v) => setNested("contact", "phone", v))}
              {renderInput("WhatsApp Number (digits only with country code)", draft.contact?.whatsapp_number, (v) => setNested("contact", "whatsapp_number", v))}
              {renderInput("Contact Email", draft.contact?.email, (v) => setNested("contact", "email", v))}
              {renderInput("Full Address", draft.contact?.address, (v) => setNested("contact", "address", v), true, 2)}
              {renderInput("Operating Hours", draft.contact?.operating_hours, (v) => setNested("contact", "operating_hours", v))}
              {renderInput("Google Maps Search Query", draft.contact?.map_query, (v) => setNested("contact", "map_query", v))}
            </div>
          </div>
        )}

        {/* 2. Home Sections & Photos */}
        {subTab === "home" && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {renderInput("Hero Main Heading", draft.home?.hero_heading, (v) => setNested("home", "hero_heading", v))}
              {renderInput("Hero Explore CTA Text", draft.home?.hero_cta_explore, (v) => setNested("home", "hero_cta_explore", v))}
              {renderInput("Hero AI CTA Text", draft.home?.hero_cta_ai, (v) => setNested("home", "hero_cta_ai", v))}
              {renderInput("Home Why Choose Heading", draft.home?.why_title, (v) => setNested("home", "why_title", v))}
            </div>
            {renderInput("Hero Subheading", draft.home?.hero_subheading, (v) => setNested("home", "hero_subheading", v), true, 2)}
            {renderImagePicker("Hero Background Image", draft.home?.hero_image, "hero_image", (url) => setNested("home", "hero_image", url))}

            <div className="grid gap-4 md:grid-cols-2">
              {renderInput("About Intro Badge", draft.home?.about_badge, (v) => setNested("home", "about_badge", v))}
              {renderInput("About Section Heading", draft.home?.about_title, (v) => setNested("home", "about_title", v))}
            </div>
            {renderInput("About Intro Paragraph", draft.home?.about_intro, (v) => setNested("home", "about_intro", v), true, 2)}
            {renderImagePicker("About Facility Photo", draft.home?.about_image, "about_image", (url) => setNested("home", "about_image", url))}

            <div className="grid gap-4 md:grid-cols-2">
              {renderInput("Coconut Showcase Heading", draft.home?.coconut_showcase_title, (v) => setNested("home", "coconut_showcase_title", v))}
              {renderInput("Copra Showcase Heading", draft.home?.copra_showcase_title, (v) => setNested("home", "copra_showcase_title", v))}
              {renderInput("Capabilities Heading", draft.home?.capabilities_title, (v) => setNested("home", "capabilities_title", v))}
              {renderInput("AI Technology Heading", draft.home?.ai_tech_title, (v) => setNested("home", "ai_tech_title", v))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {renderInput("Quality Governance Heading", draft.home?.quality_title, (v) => setNested("home", "quality_title", v))}
              {renderInput("Logistics Heading", draft.home?.logistics_title, (v) => setNested("home", "logistics_title", v))}
              {renderInput("Quality Governance Description", draft.home?.quality_description, (v) => setNested("home", "quality_description", v), true, 3)}
              {renderInput("Logistics Description", draft.home?.logistics_description, (v) => setNested("home", "logistics_description", v), true, 3)}
            </div>
            {renderImagePicker("Transport Fleet Photo", draft.home?.transport_image, "transport_image", (url) => setNested("home", "transport_image", url))}

            <div className="grid gap-4 md:grid-cols-2">
              {renderInput("Home Contact Heading", draft.home?.contact_heading, (v) => setNested("home", "contact_heading", v))}
              {renderInput("Home Contact Subtext", draft.home?.contact_description, (v) => setNested("home", "contact_description", v), true, 2)}
            </div>
          </div>
        )}

        {/* 3. About Page */}
        {subTab === "about" && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {renderInput("Eyebrow Label", draft.about?.header_eyebrow, (v) => setNested("about", "header_eyebrow", v))}
              {renderInput("About Page Title", draft.about?.page_title, (v) => setNested("about", "page_title", v))}
            </div>
            {renderInput("About Page Subtitle", draft.about?.header_subtitle, (v) => setNested("about", "header_subtitle", v), true, 2)}
            {renderInput("Story Title", draft.about?.story_title, (v) => setNested("about", "story_title", v))}
            {renderInput("Company Story / Introduction", draft.about?.story_body, (v) => setNested("about", "story_body", v), true, 3)}
            <div className="grid gap-4 md:grid-cols-2">
              {renderInput("Vision Title", draft.about?.vision_title, (v) => setNested("about", "vision_title", v))}
              {renderInput("Mission Title", draft.about?.mission_title, (v) => setNested("about", "mission_title", v))}
              {renderInput("Business Vision", draft.about?.vision_body, (v) => setNested("about", "vision_body", v), true, 3)}
              {renderInput("Mission Statement", draft.about?.mission_body, (v) => setNested("about", "mission_body", v), true, 3)}
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {renderInput("Registered Business / Farm", draft.about?.legal_entity_name, (v) => setNested("about", "legal_entity_name", v))}
              {renderInput("Primary Operations Location", draft.about?.operations_location, (v) => setNested("about", "operations_location", v))}
              {renderInput("Certifications / Licenses Note", draft.about?.certifications_note, (v) => setNested("about", "certifications_note", v))}
            </div>
          </div>
        )}

        {/* 4. Products (All 5 Categories) */}
        {subTab === "products" && (
          <div className="space-y-5">
            {Object.entries(draft.products || {}).map(([code, prod]) => (
              <div key={code} className="space-y-3 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-bold text-coco-800 dark:text-coco-300">
                    {prod.name} ({prod.division} Division — <code>{code}</code>)
                  </h4>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  {renderInput("Display Name", prod.name, (v) => setProductField(code, "name", v))}
                  {renderInput("Units Display", prod.unit_display, (v) => setProductField(code, "unit_display", v))}
                  {renderInput("Packaging", prod.packaging, (v) => setProductField(code, "packaging", v))}
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {renderInput("Short Card Summary", prod.short_desc, (v) => setProductField(code, "short_desc", v), true, 2)}
                  {renderInput("Detailed Product Description", prod.long_desc, (v) => setProductField(code, "long_desc", v), true, 2)}
                </div>
                {renderInput(
                  "Key Characteristics (one point per line)",
                  Array.isArray(prod.characteristics) ? prod.characteristics.join("\n") : "",
                  (v) =>
                    setProductField(
                      code,
                      "characteristics",
                      v.split("\n").map((line) => line.trim()).filter(Boolean)
                    ),
                  true,
                  3
                )}
                {renderImagePicker(`Product Photo — ${prod.name}`, prod.image, `prod_${code}`, (url) =>
                  setProductField(code, "image", url)
                )}
              </div>
            ))}
          </div>
        )}

        {/* 5. Services (6 Cards + Add/Delete) */}
        {subTab === "services" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    services: [
                      ...(prev.services || []),
                      {
                        id: `custom_${Date.now()}`,
                        badge: `Service ${(prev.services?.length || 0) + 1}`,
                        title: "New Service",
                        desc: "Describe this coconut or copra business service.",
                        bullets: ["Key capability detail"],
                      },
                    ],
                  }))
                }
                className="btn-secondary text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("cms.addService")}</span>
              </button>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {(draft.services || []).map((svc, idx) => (
                <div key={svc.id || idx} className="space-y-3 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                      Card #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          services: (prev.services || []).filter((_, i) => i !== idx),
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{t("cms.deleteCard")}</span>
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {renderInput("Badge", svc.badge, (v) => setServiceField(idx, "badge", v))}
                    {renderInput("Service Title", svc.title, (v) => setServiceField(idx, "title", v))}
                  </div>
                  {renderInput("Service Description", svc.desc, (v) => setServiceField(idx, "desc", v), true, 2)}
                  {renderInput(
                    "Bullet Points (one per line)",
                    Array.isArray(svc.bullets) ? svc.bullets.join("\n") : "",
                    (v) =>
                      setServiceField(
                        idx,
                        "bullets",
                        v.split("\n").map((line) => line.trim()).filter(Boolean)
                      ),
                    true,
                    3
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end border-t border-stone-200 pt-4 dark:border-stone-800">
          <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5">
            <Save className="h-4 w-4" />
            <span>{saving ? t("cms.saving") : t("cms.saveChanges")}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
