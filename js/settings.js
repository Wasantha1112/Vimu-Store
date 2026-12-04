/**
 * DJ THULARA - Website Settings Service
 * 
 * Manages general website customization, hero content, about details,
 * contact & WhatsApp numbers, footer text, and visual theme settings.
 */

import { initFirebase, DEFAULT_SETTINGS } from './firebase.js';

const SETTINGS_DOC_PATH = "settings";
const SETTINGS_DOC_ID = "website";

/**
 * Fetch website settings
 */
export async function getWebsiteSettings() {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    try {
      const docRef = fbFirestoreModule.doc(db, SETTINGS_DOC_PATH, SETTINGS_DOC_ID);
      const snap = await fbFirestoreModule.getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        return deepMerge(DEFAULT_SETTINGS, data);
      }
    } catch (err) {
      console.error("Firestore getWebsiteSettings error, falling back:", err);
    }
  }

  // Local fallback
  const raw = localStorage.getItem("thulara_settings");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      return deepMerge(DEFAULT_SETTINGS, parsed);
    } catch (e) {
      // ignore
    }
  }
  return DEFAULT_SETTINGS;
}

/**
 * Save website settings
 */
export async function saveWebsiteSettings(newSettings) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();
  const merged = deepMerge(DEFAULT_SETTINGS, newSettings);

  if (isLiveFirebase && db && fbFirestoreModule) {
    const docRef = fbFirestoreModule.doc(db, SETTINGS_DOC_PATH, SETTINGS_DOC_ID);
    await fbFirestoreModule.setDoc(docRef, merged, { merge: true });
    return merged;
  }

  // Local fallback
  localStorage.setItem("thulara_settings", JSON.stringify(merged));
  return merged;
}

/**
 * Deep merge utility for settings objects
 */
function deepMerge(target, source) {
  const output = { ...target };
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach(key => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] });
        } else {
          output[key] = deepMerge(target[key], source[key]);
        }
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }
  return output;
}

function isObject(item) {
  return item && typeof item === "object" && !Array.isArray(item);
}

const DEFAULT_BRAND_SVG = `
  <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
    <circle cx="12" cy="12" r="10"></circle>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
`;

function renderBrandNameElement(el, siteName) {
  const cleanName = (siteName || "").trim() || "DJ THULARA";
  const parts = cleanName.split(/\s+/);
  el.textContent = "";

  if (parts.length >= 2) {
    const lastWord = parts.pop();
    el.appendChild(document.createTextNode(parts.join(" ") + " "));
    const accent = document.createElement("span");
    accent.className = "brand-accent";
    accent.textContent = lastWord;
    el.appendChild(accent);
  } else {
    el.textContent = cleanName;
  }
}

function renderBrandLogoElement(el, logoUrl, siteName) {
  const cleanUrl = (logoUrl || "").trim();
  if (!cleanUrl) {
    el.classList.remove("brand-icon-custom");
    el.innerHTML = DEFAULT_BRAND_SVG;
    return;
  }

  el.classList.add("brand-icon-custom");
  el.innerHTML = "";
  const img = document.createElement("img");
  img.src = cleanUrl;
  img.alt = `${siteName || "DJ THULARA"} Logo`;
  img.className = "brand-logo-img";
  img.addEventListener("error", () => {
    el.classList.remove("brand-icon-custom");
    el.innerHTML = DEFAULT_BRAND_SVG;
  });
  el.appendChild(img);
}

/**
 * Apply dynamic website settings to the current DOM
 */
export function applySettingsToDOM(settings) {
  if (!settings) return;

  // Title & SEO
  if (settings.seo && settings.seo.metaTitle) {
    if (!document.title.includes("Admin")) {
      document.title = settings.seo.metaTitle;
    }
  }

  // Dynamic Theme Colors
  if (settings.appearance) {
    const root = document.documentElement;
    if (settings.appearance.primaryColor) {
      root.style.setProperty("--primary", settings.appearance.primaryColor);
    }
    if (settings.appearance.electricBlue) {
      root.style.setProperty("--electric", settings.appearance.electricBlue);
    }
    if (settings.appearance.bgDark) {
      root.style.setProperty("--bg-dark", settings.appearance.bgDark);
    }
  }

  // Update brand site name & logos (Nav Bar + Footer)
  const siteName =
    settings.branding?.siteName?.trim() ||
    settings.general?.websiteName?.trim() ||
    "DJ THULARA";

  document.querySelectorAll("[data-brand-name]").forEach(el => {
    renderBrandNameElement(el, siteName);
  });

  const navLogoUrl = settings.branding?.navLogo?.trim() || "";
  const useSameLogo = Boolean(settings.branding?.useSameLogo);
  const footerLogoUrl = useSameLogo
    ? navLogoUrl
    : (settings.branding?.footerLogo?.trim() || "");

  document.querySelectorAll('[data-brand-logo="nav"]').forEach(el => {
    renderBrandLogoElement(el, navLogoUrl, siteName);
  });

  document.querySelectorAll('[data-brand-logo="footer"]').forEach(el => {
    renderBrandLogoElement(el, footerLogoUrl, siteName);
  });

  // Update dynamic WhatsApp links
  const whatsappNumber = settings.contact?.whatsappNumber || "+94771234567";
  document.querySelectorAll("[data-whatsapp-link]").forEach(el => {
    const clean = whatsappNumber.replace(/[^0-9]/g, "");
    el.href = `https://wa.me/${clean}`;
  });

  // Update footer text
  const footerDesc = document.querySelector("[data-footer-desc]");
  if (footerDesc && settings.footer?.description) {
    footerDesc.textContent = settings.footer.description;
  }
  const footerCopyright = document.querySelector("[data-footer-copyright]");
  if (footerCopyright && settings.footer?.copyright) {
    footerCopyright.textContent = settings.footer.copyright;
  }

  // Maintenance mode banner if enabled
  if (settings.general?.maintenanceMode && !window.location.pathname.includes("admin.html")) {
    let banner = document.getElementById("maintenance-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "maintenance-banner";
      banner.className = "maintenance-banner";
      banner.innerHTML = "⚠️ Maintenance Mode Active: Orders are temporarily paused while our catalog is being updated.";
      document.body.prepend(banner);
    }
  }
}
