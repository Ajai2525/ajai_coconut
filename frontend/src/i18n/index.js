import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./locales/en.json";
import ta from "./locales/ta.json";
import hi from "./locales/hi.json";
import te from "./locales/te.json";
import ml from "./locales/ml.json";
import kn from "./locales/kn.json";
import bn from "./locales/bn.json";
import mr from "./locales/mr.json";
import gu from "./locales/gu.json";
import pa from "./locales/pa.json";
import ur from "./locales/ur.json";
import ar from "./locales/ar.json";

export const LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", dir: "ltr" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", dir: "ltr" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", dir: "ltr" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", dir: "ltr" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", dir: "ltr" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", dir: "ltr" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", dir: "ltr" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", dir: "ltr" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", dir: "ltr" },
  { code: "ur", name: "Urdu", nativeName: "اردو", dir: "rtl" },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl" },
];

export const RTL_LANGUAGES = new Set(["ur", "ar"]);

export function applyDocumentDirection(langCode) {
  const isRtl = RTL_LANGUAGES.has(langCode);
  document.documentElement.dir = isRtl ? "rtl" : "ltr";
  document.documentElement.lang = langCode;
}

const savedLang = localStorage.getItem("cocosmart_lang") || "en";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ta: { translation: ta },
    hi: { translation: hi },
    te: { translation: te },
    ml: { translation: ml },
    kn: { translation: kn },
    bn: { translation: bn },
    mr: { translation: mr },
    gu: { translation: gu },
    pa: { translation: pa },
    ur: { translation: ur },
    ar: { translation: ar },
  },
  lng: savedLang,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

applyDocumentDirection(savedLang);

i18n.on("languageChanged", (lng) => {
  localStorage.setItem("cocosmart_lang", lng);
  applyDocumentDirection(lng);
});

export default i18n;
