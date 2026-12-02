/**
 * DJ THULARA - Store Catalog Controller
 * 
 * Manages category filters, instant searching, responsive song table & cards,
 * sticky bottom cart bar, order confirmation modal, and WhatsApp order dispatch.
 */

import { getActiveCategories } from './categories.js';
import { getPublishedSongs } from './songs.js';
import { getWebsiteSettings } from './settings.js';
import { 
  formatCurrency, 
  escapeHtml, 
  getSvgIcon, 
  showToast, 
  openModal, 
  closeModal,
  debounce 
} from './utils.js';
import { 
  getSelectedSongs, 
  isSongSelected, 
  toggleSongSelection, 
  removeSongFromCart, 
  clearCart, 
  getCartTotal, 
  getCartCount, 
  onCartChange 
} from './cart.js';
import { launchWhatsAppOrder } from './whatsapp.js';

let allSongs = [];
let allCategories = [];
let activeCategoryId = "all";
let searchKeyword = "";
let currentSort = "default";
let storeCurrency = "Rs.";
let whatsappContactNumber = "+94771234567";

document.addEventListener("DOMContentLoaded", async () => {
  await loadStoreSettings();
  await initStoreCatalog();
  initSearchAndFilters();
  initStickyBarAndModal();

  // Keep Samples popup synced if settings are updated in admin in another tab
  window.addEventListener("storage", async (e) => {
    if (e.key === "thulara_settings") {
      await loadStoreSettings();
    }
  });
});

async function loadStoreSettings() {
  try {
    const settings = await getWebsiteSettings();
    if (settings.general?.currency) storeCurrency = settings.general.currency;
    if (settings.contact?.whatsappNumber) whatsappContactNumber = settings.contact.whatsappNumber;
    applySamplesPopupSettings(settings);
  } catch (e) {
    console.error("Error loading store settings:", e);
  }
}

function applySamplesPopupSettings(settings) {
  const popupBtn = document.getElementById("samples-popup-btn");
  const popupText = document.getElementById("samples-popup-text");
  if (!popupBtn || !popupText) return;

  const text = settings?.samplesPopup?.text?.trim() || "Samples Here";
  let url = settings?.samplesPopup?.url?.trim() || "https://youtube.com/@djthulara";

  if (url && !/^https?:\/\//i.test(url) && !url.startsWith("/")) {
    url = "https://" + url;
  }

  popupText.textContent = text;
  popupBtn.setAttribute("aria-label", text);
  popupBtn.href = url;
}

async function initStoreCatalog() {
  const loadingEl = document.getElementById("store-loading");
  const contentEl = document.getElementById("store-content");

  try {
    // Parallel fetch categories and songs
    [allCategories, allSongs] = await Promise.all([
      getActiveCategories(),
      getPublishedSongs()
    ]);

    // Check URL parameters for pre-selected category (e.g. ?category=cat_choka)
    const urlParams = new URLSearchParams(window.location.search);
    const categoryParam = urlParams.get("category");
    if (categoryParam) {
      const match = allCategories.find(c => c.id === categoryParam || c.name.toLowerCase() === categoryParam.toLowerCase());
      if (match) {
        activeCategoryId = match.id;
      }
    }

    renderCategoryFilters();
    renderSongCatalog();
    updateStickyBottomBar();

    if (loadingEl) loadingEl.style.display = "none";
    if (contentEl) contentEl.style.display = "block";

  } catch (err) {
    console.error("Error initializing store catalog:", err);
    if (loadingEl) {
      loadingEl.innerHTML = `<div class="error-state">Failed to load music store. Please check your connection.</div>`;
    }
  }
}

/**
 * Renders Category Filter Buttons at the top of Store
 */
function renderCategoryFilters() {
  const filterContainer = document.getElementById("category-filter-bar");
  if (!filterContainer) return;

  const totalPublishedCount = allSongs.length;

  let html = `
    <button class="filter-pill ${activeCategoryId === 'all' ? 'active' : ''}" data-category-id="all">
      <span class="filter-pill-text">All Songs</span>
      <span class="filter-pill-count">${totalPublishedCount}</span>
    </button>
  `;

  allCategories.forEach(cat => {
    const catSongsCount = allSongs.filter(s => s.categoryId === cat.id).length;
    const isActive = activeCategoryId === cat.id;

    html += `
      <button class="filter-pill ${isActive ? 'active' : ''}" data-category-id="${cat.id}">
        <span class="filter-pill-text">${escapeHtml(cat.name)}</span>
        <span class="filter-pill-count">${catSongsCount}</span>
      </button>
    `;
  });

  filterContainer.innerHTML = html;

  // Event listeners for pills
  filterContainer.querySelectorAll(".filter-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      filterContainer.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      activeCategoryId = pill.dataset.categoryId;
      renderSongCatalog();
    });
  });
}

/**
 * Filter and Sort logic
 */
function getFilteredAndSortedSongs() {
  let filtered = [...allSongs];

  // 1. Filter by Category
  if (activeCategoryId !== "all") {
    filtered = filtered.filter(s => s.categoryId === activeCategoryId);
  }

  // 2. Filter by Search Query (Song Name and BPM)
  if (searchKeyword.trim()) {
    const q = searchKeyword.trim().toLowerCase();
    filtered = filtered.filter(s => 
      s.name.toLowerCase().includes(q) ||
      (s.bpm && String(s.bpm).includes(q)) ||
      (s.categoryName && s.categoryName.toLowerCase().includes(q))
    );
  }

  // 3. Sorting
  if (currentSort === "name-asc") {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (currentSort === "name-desc") {
    filtered.sort((a, b) => b.name.localeCompare(a.name));
  } else if (currentSort === "price-low") {
    filtered.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  } else if (currentSort === "price-high") {
    filtered.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  } else if (currentSort === "bpm-low") {
    filtered.sort((a, b) => (Number(a.bpm) || 0) - (Number(b.bpm) || 0));
  } else if (currentSort === "bpm-high") {
    filtered.sort((a, b) => (Number(b.bpm) || 0) - (Number(a.bpm) || 0));
  } else {
    // Default display order
    filtered.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }

  return filtered;
}

/**
 * Renders the Song Table (desktop) and Compact Cards (mobile)
 */
function renderSongCatalog() {
  const tableBody = document.getElementById("songs-table-body");
  const mobileCardsContainer = document.getElementById("mobile-songs-container");
  const emptyState = document.getElementById("songs-empty-state");
  const resultsCountEl = document.getElementById("results-count-text");

  const songs = getFilteredAndSortedSongs();

  if (resultsCountEl) {
    resultsCountEl.textContent = `Showing ${songs.length} ${songs.length === 1 ? 'remix track' : 'remix tracks'}`;
  }

  if (songs.length === 0) {
    if (tableBody) tableBody.innerHTML = "";
    if (mobileCardsContainer) mobileCardsContainer.innerHTML = "";
    if (emptyState) emptyState.style.display = "block";
    return;
  }

  if (emptyState) emptyState.style.display = "none";

  // Desktop Table Rows
  if (tableBody) {
    tableBody.innerHTML = songs.map(song => {
      const isSelected = isSongSelected(song.id);
      return `
        <tr class="song-table-row ${isSelected ? 'row-selected' : ''}" data-song-id="${song.id}">
          <td class="col-checkbox">
            <label class="custom-checkbox">
              <input type="checkbox" class="song-table-checkbox" data-id="${song.id}" ${isSelected ? 'checked' : ''}>
              <span class="checkmark"></span>
            </label>
          </td>
          <td class="col-name">
            <div class="song-name-wrapper">
              <span class="song-table-icon">${getSvgIcon("disc", "icon-spin")}</span>
              <div class="song-title-meta">
                <span class="song-title-text">${escapeHtml(song.name)}</span>
                ${song.featured ? `<span class="badge badge-featured">Featured</span>` : ''}
              </div>
            </div>
          </td>
          <td class="col-bpm">
            <span class="badge badge-bpm">${song.bpm || "128"} BPM</span>
          </td>
          <td class="col-category">
            <span class="badge badge-cat">${escapeHtml(song.categoryName || "Remix")}</span>
          </td>
          <td class="col-price">
            <span class="song-price-bold">${formatCurrency(song.price, storeCurrency)}</span>
          </td>
          <td class="col-action">
            <button class="btn btn-sm ${isSelected ? 'btn-selected' : 'btn-outline'} song-toggle-btn" data-id="${song.id}">
              ${isSelected ? `${getSvgIcon("check", "icon-xs")} Added` : `${getSvgIcon("plus", "icon-xs")} Select`}
            </button>
          </td>
        </tr>
      `;
    }).join("");
  }

  // Mobile Cards Layout
  if (mobileCardsContainer) {
    mobileCardsContainer.innerHTML = songs.map(song => {
      const isSelected = isSongSelected(song.id);
      return `
        <div class="mobile-song-card ${isSelected ? 'mobile-song-selected' : ''}" data-song-id="${song.id}">
          <div class="mobile-card-top">
            <label class="custom-checkbox">
              <input type="checkbox" class="song-table-checkbox" data-id="${song.id}" ${isSelected ? 'checked' : ''}>
              <span class="checkmark"></span>
            </label>
            <div class="mobile-card-badges">
              <span class="badge badge-bpm">${song.bpm || "128"} BPM</span>
              <span class="badge badge-cat">${escapeHtml(song.categoryName || "Remix")}</span>
              ${song.featured ? `<span class="badge badge-featured">Featured</span>` : ''}
            </div>
          </div>
          <div class="mobile-card-name">${escapeHtml(song.name)}</div>
          <div class="mobile-card-bottom">
            <div class="mobile-card-price">${formatCurrency(song.price, storeCurrency)}</div>
            <button class="btn btn-sm ${isSelected ? 'btn-selected' : 'btn-outline'} song-toggle-btn" data-id="${song.id}">
              ${isSelected ? `${getSvgIcon("check", "icon-xs")} Selected` : `${getSvgIcon("plus", "icon-xs")} Select`}
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  attachSongSelectionListeners(songs);
}

/**
 * Attach listeners to Checkboxes, Rows, and Toggle buttons
 */
function attachSongSelectionListeners(songs) {
  const songMap = new Map(songs.map(s => [s.id, s]));

  const handleToggle = (songId) => {
    const song = songMap.get(songId) || allSongs.find(s => s.id === songId);
    if (!song) return;

    const result = toggleSongSelection(song);
    updateSongRowVisuals(songId, result.selected);
    updateStickyBottomBar();

    if (result.selected) {
      showToast(`Selected "${song.name}"`, "info", 2000);
    }
  };

  // Checkbox clicks
  document.querySelectorAll(".song-table-checkbox").forEach(box => {
    box.addEventListener("change", (e) => {
      e.stopPropagation();
      handleToggle(box.dataset.id);
    });
  });

  // Action buttons
  document.querySelectorAll(".song-toggle-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      handleToggle(btn.dataset.id);
    });
  });

  // Click on row toggles selection (except when clicking links/buttons directly)
  document.querySelectorAll(".song-table-row").forEach(row => {
    row.addEventListener("click", (e) => {
      if (e.target.closest("button") || e.target.closest("input") || e.target.closest(".custom-checkbox")) {
        return;
      }
      handleToggle(row.dataset.songId);
    });
  });
}

function updateSongRowVisuals(songId, isSelected) {
  // Update desktop rows
  document.querySelectorAll(`.song-table-row[data-song-id="${songId}"]`).forEach(row => {
    row.classList.toggle("row-selected", isSelected);
    const cb = row.querySelector(".song-table-checkbox");
    if (cb) cb.checked = isSelected;
    const btn = row.querySelector(".song-toggle-btn");
    if (btn) {
      btn.className = `btn btn-sm ${isSelected ? 'btn-selected' : 'btn-outline'} song-toggle-btn`;
      btn.innerHTML = isSelected ? `${getSvgIcon("check", "icon-xs")} Added` : `${getSvgIcon("plus", "icon-xs")} Select`;
    }
  });

  // Update mobile cards
  document.querySelectorAll(`.mobile-song-card[data-song-id="${songId}"]`).forEach(card => {
    card.classList.toggle("mobile-song-selected", isSelected);
    const cb = card.querySelector(".song-table-checkbox");
    if (cb) cb.checked = isSelected;
    const btn = card.querySelector(".song-toggle-btn");
    if (btn) {
      btn.className = `btn btn-sm ${isSelected ? 'btn-selected' : 'btn-outline'} song-toggle-btn`;
      btn.innerHTML = isSelected ? `${getSvgIcon("check", "icon-xs")} Selected` : `${getSvgIcon("plus", "icon-xs")} Select`;
    }
  });
}

/**
 * Initializes Search Bar, Sort Dropdown, and Clear/Select All buttons
 */
function initSearchAndFilters() {
  const searchInput = document.getElementById("store-search-input");
  const clearSearchBtn = document.getElementById("search-clear-btn");
  const sortSelect = document.getElementById("store-sort-select");
  const selectAllBtn = document.getElementById("btn-select-all-filtered");
  const clearSelectionBtn = document.getElementById("btn-clear-selection-top");

  // Instant Search with debounce
  if (searchInput) {
    searchInput.addEventListener("input", debounce((e) => {
      searchKeyword = e.target.value;
      if (clearSearchBtn) {
        clearSearchBtn.style.display = searchKeyword ? "block" : "none";
      }
      renderSongCatalog();
    }, 200));

    if (clearSearchBtn) {
      clearSearchBtn.addEventListener("click", () => {
        searchInput.value = "";
        searchKeyword = "";
        clearSearchBtn.style.display = "none";
        renderSongCatalog();
        searchInput.focus();
      });
    }
  }

  // Sort Dropdown
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      currentSort = e.target.value;
      renderSongCatalog();
    });
  }

  // Select All Filtered Songs
  if (selectAllBtn) {
    selectAllBtn.addEventListener("click", () => {
      const currentFiltered = getFilteredAndSortedSongs();
      currentFiltered.forEach(song => {
        if (!isSongSelected(song.id)) {
          toggleSongSelection(song);
        }
      });
      renderSongCatalog();
      updateStickyBottomBar();
      showToast(`Selected all ${currentFiltered.length} tracks`, "success");
    });
  }

  // Clear Selection
  if (clearSelectionBtn) {
    clearSelectionBtn.addEventListener("click", () => {
      clearCart();
      renderSongCatalog();
      updateStickyBottomBar();
      showToast("Cleared selected tracks", "info");
    });
  }
}

/**
 * Sticky Bottom Selection Bar & Order Confirmation Modal
 */
function initStickyBarAndModal() {
  const stickyBar = document.getElementById("sticky-selection-bar");
  const buySelectedBtn = document.getElementById("btn-buy-selected");
  const clearSelectedBtn = document.getElementById("btn-sticky-clear");
  const modalCloseBtn = document.getElementById("modal-order-close");
  const modalCancelBtn = document.getElementById("modal-order-cancel");
  const modalConfirmBtn = document.getElementById("modal-order-confirm-btn");

  // Open confirmation modal
  if (buySelectedBtn) {
    buySelectedBtn.addEventListener("click", () => {
      const selected = getSelectedSongs();
      if (selected.length === 0) {
        showToast("Please select at least one song to order.", "error");
        return;
      }
      populateOrderModal(selected);
      openModal("order-confirmation-modal");
    });
  }

  // Clear from sticky bar
  if (clearSelectedBtn) {
    clearSelectedBtn.addEventListener("click", () => {
      clearCart();
      renderSongCatalog();
      updateStickyBottomBar();
      showToast("Selection cleared", "info");
    });
  }

  // Modal Cancel & Close
  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", () => closeModal("order-confirmation-modal"));
  }
  if (modalCancelBtn) {
    modalCancelBtn.addEventListener("click", () => closeModal("order-confirmation-modal"));
  }

  // Modal Confirm & Launch WhatsApp
  if (modalConfirmBtn) {
    modalConfirmBtn.addEventListener("click", () => {
      const selected = getSelectedSongs();
      if (selected.length === 0) {
        showToast("No songs selected.", "error");
        closeModal("order-confirmation-modal");
        return;
      }

      try {
        launchWhatsAppOrder(selected, whatsappContactNumber, storeCurrency);
        closeModal("order-confirmation-modal");
        showToast("WhatsApp opened! Send the pre-filled message to DJ Thulara.", "success", 6000);
      } catch (err) {
        console.error("WhatsApp launch failed:", err);
        showToast("Failed to launch WhatsApp: " + err.message, "error");
      }
    });
  }

  // Listen to external cart changes
  onCartChange(() => {
    updateStickyBottomBar();
  });
}

/**
 * Updates the sticky bottom bar with selected songs count and total price
 */
function updateStickyBottomBar() {
  const stickyBar = document.getElementById("sticky-selection-bar");
  const countEl = document.getElementById("sticky-selected-count");
  const totalEl = document.getElementById("sticky-total-price");

  const count = getCartCount();
  const total = getCartTotal();

  if (stickyBar) {
    if (count > 0) {
      stickyBar.classList.add("visible");
    } else {
      stickyBar.classList.remove("visible");
    }
  }

  if (countEl) {
    countEl.textContent = `${count} ${count === 1 ? 'Song Selected' : 'Songs Selected'}`;
  }

  if (totalEl) {
    totalEl.textContent = formatCurrency(total, storeCurrency);
  }
}

/**
 * Populates the Buy Confirmation Modal with selected tracks & remove buttons
 */
function populateOrderModal(selectedSongs) {
  const listContainer = document.getElementById("modal-selected-songs-list");
  const modalCountEl = document.getElementById("modal-total-count");
  const modalTotalEl = document.getElementById("modal-total-price");
  const modalWhatsappDisplay = document.getElementById("modal-whatsapp-number");

  if (modalWhatsappDisplay) {
    modalWhatsappDisplay.textContent = whatsappContactNumber;
  }

  const renderModalItems = () => {
    const current = getSelectedSongs();
    modalCountEl.textContent = current.length;
    modalTotalEl.textContent = formatCurrency(getCartTotal(), storeCurrency);

    if (current.length === 0) {
      listContainer.innerHTML = `<div class="empty-state">No songs selected.</div>`;
      closeModal("order-confirmation-modal");
      return;
    }

    listContainer.innerHTML = current.map((song, index) => `
      <div class="modal-song-item" data-id="${song.id}">
        <div class="modal-song-info">
          <span class="modal-song-index">${index + 1}.</span>
          <div>
            <h5 class="modal-song-name">${escapeHtml(song.name)}</h5>
            <div class="modal-song-sub">
              <span class="badge badge-bpm">${song.bpm || "128"} BPM</span>
              <span class="badge badge-cat">${escapeHtml(song.categoryName || "Remix")}</span>
            </div>
          </div>
        </div>
        <div class="modal-song-right">
          <span class="modal-song-price">${formatCurrency(song.price, storeCurrency)}</span>
          <button class="btn-icon-danger modal-remove-song-btn" data-id="${song.id}" title="Remove song">
            ${getSvgIcon("trash", "icon-xs")}
          </button>
        </div>
      </div>
    `).join("");

    // Attach remove listeners inside modal
    listContainer.querySelectorAll(".modal-remove-song-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        removeSongFromCart(id);
        renderSongCatalog();
        updateStickyBottomBar();
        renderModalItems();
      });
    });
  };

  renderModalItems();
}
