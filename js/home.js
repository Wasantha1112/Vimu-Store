/**
 * DJ THULARA - Home Page Controller
 * 
 * Hydrates dynamic statistics, categories showcase, and featured remixes.
 */

import { getActiveCategories } from './categories.js';
import { getPublishedSongs, getFeaturedSongs } from './songs.js';
import { getWebsiteSettings } from './settings.js';
import { formatCurrency, getSvgIcon, showToast } from './utils.js';
import { isSongSelected, toggleSongSelection, onCartChange } from './cart.js';

document.addEventListener("DOMContentLoaded", async () => {
  await loadHeroContent();
  await loadDynamicStatistics();
  await loadCategoryCards();
  await loadFeaturedSongs();
});

/**
 * Hydrates Hero section with settings from Firestore
 */
async function loadHeroContent() {
  try {
    const settings = await getWebsiteSettings();
    if (settings.hero) {
      const headingEl = document.getElementById("hero-heading");
      const descEl = document.getElementById("hero-description");
      const primaryBtn = document.getElementById("hero-primary-btn");
      const secondaryBtn = document.getElementById("hero-secondary-btn");

      if (headingEl && settings.hero.heading) headingEl.textContent = settings.hero.heading;
      if (descEl && settings.hero.description) descEl.textContent = settings.hero.description;
      if (primaryBtn && settings.hero.primaryBtnText) primaryBtn.textContent = settings.hero.primaryBtnText;
      if (secondaryBtn && settings.hero.secondaryBtnText) secondaryBtn.textContent = settings.hero.secondaryBtnText;
    }
  } catch (err) {
    console.error("Error loading hero settings:", err);
  }
}

/**
 * Loads dynamic statistics from Firestore (Total Songs, Categories, Orders, Collections)
 * and animates counters smoothly.
 */
async function loadDynamicStatistics() {
  try {
    const songs = await getPublishedSongs();
    const categories = await getActiveCategories();

    // Fetch orders count from Firestore or LocalStorage
    let totalOrders = 24; // baseline count
    const storedOrders = localStorage.getItem("thulara_orders");
    if (storedOrders) {
      try {
        const parsed = JSON.parse(storedOrders);
        totalOrders = Math.max(24, parsed.length + 22);
      } catch (e) {}
    }

    animateCounter("stat-songs", songs.length);
    animateCounter("stat-categories", categories.length);
    animateCounter("stat-orders", totalOrders);
    animateCounter("stat-collections", categories.length);
  } catch (err) {
    console.error("Error loading statistics:", err);
  }
}

function animateCounter(elementId, targetValue, duration = 1200) {
  const el = document.getElementById(elementId);
  if (!el) return;

  let start = 0;
  const increment = targetValue / (duration / 16);
  const timer = setInterval(() => {
    start += increment;
    if (start >= targetValue) {
      el.textContent = targetValue;
      clearInterval(timer);
    } else {
      el.textContent = Math.floor(start);
    }
  }, 16);
}

/**
 * Loads category showcase cards with dynamic song counts
 */
async function loadCategoryCards() {
  const container = document.getElementById("home-categories-grid");
  if (!container) return;

  try {
    const categories = await getActiveCategories();
    const songs = await getPublishedSongs();

    if (categories.length === 0) {
      container.innerHTML = `<div class="empty-state">No categories available at the moment.</div>`;
      return;
    }

    container.innerHTML = categories.map(cat => {
      const catSongs = songs.filter(s => s.categoryId === cat.id);
      const songCount = catSongs.length;
      const fallbackImg = "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80";
      const imgUrl = cat.imageUrl || fallbackImg;

      return `
        <a href="store.html?category=${encodeURIComponent(cat.id)}" class="category-card" data-category-id="${cat.id}">
          <div class="category-card-bg" style="background-image: url('${imgUrl}');"></div>
          <div class="category-card-overlay"></div>
          <div class="category-card-content">
            <span class="category-card-tag">${songCount} ${songCount === 1 ? "Track" : "Tracks"}</span>
            <h3 class="category-card-title">${cat.name}</h3>
            <p class="category-card-desc">${cat.description || "Exclusive club remixes & DJ tools"}</p>
            <div class="category-card-action">
              <span>Explore Collection</span>
              ${getSvgIcon("arrow-right", "icon-sm")}
            </div>
          </div>
        </a>
      `;
    }).join("");
  } catch (err) {
    console.error("Error loading categories:", err);
    container.innerHTML = `<div class="error-state">Failed to load categories.</div>`;
  }
}

/**
 * Loads Featured Remixes
 */
async function loadFeaturedSongs() {
  const container = document.getElementById("featured-songs-grid");
  if (!container) return;

  try {
    const featuredSongs = await getFeaturedSongs(8);
    const settings = await getWebsiteSettings();
    const currency = settings.general?.currency || "Rs.";

    if (featuredSongs.length === 0) {
      container.innerHTML = `<div class="empty-state">No featured songs found.</div>`;
      return;
    }

    const renderSongList = () => {
      container.innerHTML = featuredSongs.map(song => {
        const isSelected = isSongSelected(song.id);
        return `
          <div class="song-card ${isSelected ? 'song-card-selected' : ''}" data-song-id="${song.id}">
            <div class="song-card-header">
              <div class="song-card-badges">
                <span class="badge badge-bpm">${song.bpm || "128"} BPM</span>
                <span class="badge badge-cat">${song.categoryName || "Remix"}</span>
              </div>
            </div>
            <div class="song-card-body">
              <div class="song-vinyl-icon">
                ${getSvgIcon("disc", "icon-spin")}
              </div>
              <h4 class="song-name">${song.name}</h4>
            </div>
            <div class="song-card-footer">
              <div class="song-price">${formatCurrency(song.price, currency)}</div>
              <button class="btn btn-sm ${isSelected ? 'btn-selected' : 'btn-outline'} toggle-select-btn" data-id="${song.id}">
                ${isSelected ? `${getSvgIcon("check", "icon-xs")} Selected` : `${getSvgIcon("plus", "icon-xs")} Add`}
              </button>
            </div>
          </div>
        `;
      }).join("");

      attachSongListeners(featuredSongs);
    };

    renderSongList();

    // Re-render when cart changes elsewhere
    onCartChange(() => {
      renderSongList();
    });

  } catch (err) {
    console.error("Error loading featured songs:", err);
    container.innerHTML = `<div class="error-state">Failed to load featured songs.</div>`;
  }
}

function attachSongListeners(songs) {
  const songMap = new Map(songs.map(s => [s.id, s]));

  // Toggle button click
  document.querySelectorAll(".toggle-select-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const songId = btn.dataset.id;
      const song = songMap.get(songId);
      if (song) {
        const result = toggleSongSelection(song);
        if (result.selected) {
          showToast(`Added "${song.name}" to selection`, "success");
        }
      }
    });
  });
}
