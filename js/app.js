/**
 * DJ THULARA - Main Application Shared Script
 * 
 * Coordinates global UI behaviors across all public pages:
 * - Responsive Navbar & Mobile Drawer
 * - Dynamic Settings hydration
 * - Sticky navigation blur
 * - Global Cart Count synchronizer
 */

import { getWebsiteSettings, applySettingsToDOM } from './settings.js';
import { getCartCount, onCartChange } from './cart.js';

document.addEventListener("DOMContentLoaded", async () => {
  // Load and apply website settings
  try {
    const settings = await getWebsiteSettings();
    applySettingsToDOM(settings);
    window.siteSettings = settings;
  } catch (err) {
    console.error("Failed to load settings:", err);
  }

  // Initialize Navbar & Mobile Menu
  initNavbar();

  // Initialize Global Cart Badges
  initCartBadges();

  // Highlight active link
  highlightActiveNav();

  // Sync branding & settings if updated from admin in another tab
  window.addEventListener("storage", async (e) => {
    if (e.key === "thulara_settings") {
      try {
        const updatedSettings = await getWebsiteSettings();
        applySettingsToDOM(updatedSettings);
        window.siteSettings = updatedSettings;
      } catch (err) {
        console.error("Failed to sync updated settings:", err);
      }
    }
  });
});

function initNavbar() {
  const navbar = document.querySelector(".site-header");
  const hamburgerBtn = document.getElementById("hamburger-btn");
  const mobileNav = document.getElementById("mobile-nav");

  // Sticky navbar shadow and backdrop blur on scroll
  if (navbar) {
    window.addEventListener("scroll", () => {
      if (window.scrollY > 20) {
        navbar.classList.add("header-scrolled");
      } else {
        navbar.classList.remove("header-scrolled");
      }
    });
  }

  // Mobile menu dropdown toggle
  if (hamburgerBtn && mobileNav) {
    const closeMobileMenu = () => {
      mobileNav.classList.remove("nav-open");
      hamburgerBtn.setAttribute("aria-expanded", "false");
    };

    hamburgerBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = mobileNav.classList.toggle("nav-open");
      hamburgerBtn.setAttribute("aria-expanded", String(isOpen));
    });

    // Close on clicking links
    mobileNav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        closeMobileMenu();
      });
    });

    // Close when clicking outside the dropdown menu
    document.addEventListener("click", (e) => {
      if (
        mobileNav.classList.contains("nav-open") &&
        !mobileNav.contains(e.target) &&
        !hamburgerBtn.contains(e.target)
      ) {
        closeMobileMenu();
      }
    });

    // Close on Escape key
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && mobileNav.classList.contains("nav-open")) {
        closeMobileMenu();
      }
    });
  }
}

function initCartBadges() {
  const updateBadges = (count) => {
    document.querySelectorAll(".cart-count-badge").forEach(badge => {
      badge.textContent = count;
      badge.style.display = count > 0 ? "inline-flex" : "none";
    });
  };

  // Initial count
  updateBadges(getCartCount());

  // Listen to changes
  onCartChange(({ count }) => {
    updateBadges(count);
  });
}

function highlightActiveNav() {
  const currentPath = window.location.pathname.toLowerCase();
  const isStorePage =
    currentPath.endsWith("store.html") ||
    currentPath.endsWith("/store") ||
    currentPath.endsWith("/store/");
  const navLinks = document.querySelectorAll(".nav-link, .mobile-nav-link");

  navLinks.forEach(link => {
    const href = (link.getAttribute("href") || "").toLowerCase();
    if (isStorePage && href === "store.html") {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  });
}
