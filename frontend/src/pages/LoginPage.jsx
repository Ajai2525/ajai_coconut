import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Globe, Lock, Moon, Sun, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { LANGUAGES } from "../i18n";
import BrandLogo from "../components/BrandLogo";

const DEMO_USERS = [
  { role: "Owner", username: "owner", pw: "owner123" },
  { role: "Manager", username: "manager", pw: "manager123" },
  { role: "Accountant", username: "accountant", pw: "account123" },
  { role: "Operator", username: "operator", pw: "operator123" },
  { role: "Driver", username: "driver", pw: "driver123" },
];

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const { login } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username, password);
      navigate("/portal");
    } catch (err) {
      setError(err.message || t("auth.invalidCredentials"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-gradient-to-br from-coco-950 via-coco-900 to-stone-900 px-4 py-10">
      <div className="absolute end-4 top-4 flex items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-white backdrop-blur">
          <Globe className="h-4 w-4 text-coco-300" />
          <select
            value={i18n.language}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            className="bg-transparent text-xs font-medium text-white outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="text-stone-900">
                {l.nativeName}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={toggleTheme}
          className="rounded-xl bg-white/10 p-2 text-white backdrop-blur hover:bg-white/20"
        >
          {dark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="mx-auto w-full max-w-md rounded-3xl border border-white/15 bg-white p-8 shadow-2xl dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-coco-700 hover:text-coco-800 dark:text-coco-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t("public.actions.backToWebsite")}</span>
          </Link>
        </div>
        <div className="mb-6">
          <BrandLogo darkText />
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{t("auth.subtitle")}</p>
        </div>

        <h2 className="mb-4 font-display text-lg font-bold text-stone-800 dark:text-stone-100">
          {t("auth.title")}
        </h2>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              {t("auth.username")}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="input-field ps-10"
                placeholder="owner"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              {t("auth.password")}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field ps-10"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? t("app.loading") : t("auth.signIn")}
          </button>
        </form>

        <div className="mt-6 border-t border-stone-200 pt-4 dark:border-stone-800">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
            {t("auth.demoAccounts")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_USERS.map((d) => (
              <button
                key={d.username}
                type="button"
                onClick={() => {
                  setUsername(d.username);
                  setPassword(d.pw);
                }}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 hover:border-coco-500 hover:bg-coco-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
              >
                {d.role}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
