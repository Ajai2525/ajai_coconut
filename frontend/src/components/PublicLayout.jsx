import React, { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Edit3,
  Globe,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Sun,
  X,
} from "lucide-react";
import BrandLogo from "./BrandLogo";
import { LANGUAGES } from "../i18n";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { useSiteContent } from "../context/SiteContentContext";

export default function PublicLayout() {
  const { t, i18n } = useTranslation();
  const isEn = (i18n.language || "en").startsWith("en");
  const { dark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const { siteContent } = useSiteContent();
  const [mobileOpen, setMobileOpen] = useState(false);

  const brand = siteContent?.brand || {};
  const contact = siteContent?.contact || {};
  const waNumber = contact.whatsapp_number || "916369082525";

  const navLinks = [
    { to: "/", label: t("public.nav.home"), end: true },
    { to: "/about", label: t("public.nav.about") },
    { to: "/products", label: t("public.nav.products") },
    { to: "/services", label: t("public.nav.services") },
    { to: "/intelligence", label: t("public.nav.ai") },
    { to: "/contact", label: t("public.nav.contact") },
  ];

  const handleLanguageChange = (e) => {
    i18n.changeLanguage(e.target.value);
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      {/* Top Corporate Utility Strip */}
      <div className="border-b border-coco-900/20 bg-coco-950 text-xs text-coco-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
          <p className="font-medium tracking-wide text-coco-200">
            {isEn ? brand.tagline || t("public.tagline") : t("public.tagline")}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                `Hello ${brand.brand_name || "Ajai Coconuts"} Team, I would like to enquire about coconut / copra business supply.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 text-coco-200 transition hover:text-amber-300 sm:inline-flex"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{t("public.topbar.whatsapp")}</span>
            </a>

            <div className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1">
              <Globe className="h-3.5 w-3.5 text-coco-300" />
              <select
                value={i18n.language}
                onChange={handleLanguageChange}
                aria-label={t("app.language")}
                className="bg-transparent text-xs font-medium text-white outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-stone-900 text-white">
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={toggleTheme}
              className="rounded-lg bg-white/10 p-1.5 text-coco-100 transition hover:bg-white/20"
              title={dark ? t("app.lightTheme") : t("app.darkTheme")}
            >
              {dark ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Sticky Corporate Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo darkText />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "bg-coco-50 text-coco-800 dark:bg-coco-950/80 dark:text-coco-300"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-900 dark:hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <Link to="/contact" className="btn-secondary text-xs">
              {t("public.nav.enquire")}
            </Link>
            <Link
              to={user ? "/portal" : "/login"}
              className="btn-primary text-xs shadow-sm"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{user ? t("public.nav.openPortal") : t("public.nav.portalLogin")}</span>
            </Link>
          </div>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-xl border border-stone-200 p-2 text-stone-700 lg:hidden dark:border-stone-800 dark:text-stone-200"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-stone-200 bg-white px-4 py-4 lg:hidden dark:border-stone-800 dark:bg-stone-950">
            <div className="space-y-1">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-xl px-4 py-2.5 text-sm font-semibold ${
                      isActive
                        ? "bg-coco-700 text-white"
                        : "text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-900"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2 border-t border-stone-200 pt-4 dark:border-stone-800">
              <Link
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className="btn-secondary w-full justify-center"
              >
                {t("public.nav.enquire")}
              </Link>
              <Link
                to={user ? "/portal" : "/login"}
                onClick={() => setMobileOpen(false)}
                className="btn-primary w-full justify-center"
              >
                <Lock className="h-4 w-4" />
                <span>{user ? t("public.nav.openPortal") : t("public.nav.portalLogin")}</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Page Body */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Corporate Footer */}
      <footer className="border-t border-coco-900/20 bg-coco-950 text-stone-300">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-4">
              <BrandLogo darkText={false} />
              <p className="text-sm leading-relaxed text-stone-400">
                {isEn ? brand.footer_description || t("public.footer.description") : t("public.footer.description")}
              </p>
              <div className="inline-flex items-center gap-2 rounded-full border border-coco-700/60 bg-coco-900/60 px-3 py-1 text-xs font-medium text-coco-200">
                <span>{t("public.topbar.languagesReady")}</span>
              </div>
            </div>

            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                {t("public.footer.company")}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <Link to="/" className="transition hover:text-white">
                    {t("public.nav.home")}
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="transition hover:text-white">
                    {t("public.nav.about")}
                  </Link>
                </li>
                <li>
                  <Link to="/services" className="transition hover:text-white">
                    {t("public.nav.services")}
                  </Link>
                </li>
                <li>
                  <Link to="/intelligence" className="transition hover:text-white">
                    {t("public.nav.ai")}
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="transition hover:text-white">
                    {t("public.nav.contact")}
                  </Link>
                </li>
                <li>
                  <Link to={user ? "/portal" : "/login"} className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200">
                    <span>{user ? t("public.nav.openPortal") : t("public.nav.portalLogin")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                {t("public.footer.products")}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <Link to="/products/green-coconut" className="transition hover:text-white">
                    {t("categories.green_coconut")}
                  </Link>
                </li>
                <li>
                  <Link to="/products/black-coconut" className="transition hover:text-white">
                    {t("categories.black_coconut")}
                  </Link>
                </li>
                <li>
                  <Link to="/products/full-dry-copra" className="transition hover:text-white">
                    {t("categories.full_dry_copra")}
                  </Link>
                </li>
                <li>
                  <Link to="/products/half-dry-copra" className="transition hover:text-white">
                    {t("categories.half_dry_copra")}
                  </Link>
                </li>
                <li>
                  <Link to="/products/without-sulphur-copra" className="transition hover:text-white">
                    {t("categories.without_sulphur_copra")}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                {t("public.footer.contactDetails")}
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-stone-400">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-coco-400" />
                  <span>{contact.address}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-coco-400" />
                  <a href={`tel:${(contact.phone || "").replace(/\s+/g, "")}`} className="hover:text-white">
                    {contact.phone}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-coco-400" />
                  <a href={`mailto:${contact.email}`} className="hover:text-white">
                    {contact.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-stone-400 sm:flex-row">
            <p>© {new Date().getFullYear()} {brand.footer_copyright || "Ajai Coconuts (Ajai Farms)"}</p>
            <p>{contact.address}</p>
          </div>
        </div>
      </footer>

      {/* Owner Quick-Edit Floating Bar */}
      {user?.role === "owner" && (
        <Link
          to="/portal/admin?tab=website"
          className="fixed bottom-5 end-5 z-50 inline-flex items-center gap-2 rounded-full bg-amber-500 px-5 py-3 text-xs font-extrabold text-stone-950 shadow-xl ring-2 ring-white/80 transition hover:bg-amber-400"
        >
          <Edit3 className="h-4 w-4" />
          <span>{t("public.topbar.editWebsite")}</span>
        </Link>
      )}
    </div>
  );
}
