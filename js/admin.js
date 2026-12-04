/**
 * DJ THULARA - Admin Dashboard Controller
 * 
 * Comprehensive management suite:
 * - Authentication & Security Guards
 * - Overview Metrics & Dynamic Telemetry
 * - Song Management (CRUD, Publish, Featured)
 * - Category Management (CRUD with safety check)
 * - Song Arrangement & Reordering
 * - Website Customization (General, Hero, About, Contact, Appearance, SEO)
 * - Order Management (Manual logging, Status tracking)
 * - Contact Messages Inbox (Read, Mark, Delete)
 * - Backup & Restore JSON Engine + Database Seeder
 */

import { initFirebase, isUsingLiveFirebase } from './firebase.js';
import { 
  loginAdmin, 
  logoutAdmin, 
  subscribeAuthState, 
  getCurrentAdmin, 
  changeAdminPassword 
} from './auth.js';
import { 
  getAllCategories, 
  addCategory, 
  updateCategory, 
  deleteCategory 
} from './categories.js';
import { 
  getAllSongs, 
  addSong, 
  updateSong, 
  deleteSong, 
  batchUpdateSongOrder 
} from './songs.js';
import { 
  getWebsiteSettings, 
  saveWebsiteSettings, 
  applySettingsToDOM 
} from './settings.js';
import { getAllMessages, setMessageRead, deleteMessage } from './messages.js';
import { 
  formatCurrency, 
  formatDate, 
  escapeHtml, 
  getSvgIcon, 
  showToast, 
  openModal, 
  closeModal, 
  debounce 
} from './utils.js';

// Global Admin State
let adminSongs = [];
let adminCategories = [];
let adminOrders = [];
let adminMessages = [];
let adminSettings = {};
let currentAdminTab = "tab-overview";
let editingSongId = null;
let editingCategoryId = null;
let editingOrderId = null;
let arrangingSongsList = [];

document.addEventListener("DOMContentLoaded", async () => {
  initAuthListener();
  initSidebarNavigation();
  initLoginModal();
});

/**
 * Custom Confirm Modal (Replaces browser confirm())
 */
function showConfirmModal({
  title = "Confirm Delete",
  message = "Are you sure you want to delete this?",
  confirmText = "Delete",
  cancelText = "Cancel",
  variant = "danger"
} = {}) {
  return new Promise((resolve) => {
    const overlay = document.getElementById("modal-admin-dialog");
    const titleEl = document.getElementById("admin-dialog-title");
    const msgEl = document.getElementById("admin-dialog-message");
    const iconEl = document.getElementById("admin-dialog-icon");
    const confirmBtn = document.getElementById("admin-dialog-confirm");
    const cancelBtn = document.getElementById("admin-dialog-cancel");
    const closeBtn = document.getElementById("admin-dialog-close");

    if (!overlay || !confirmBtn || !cancelBtn) {
      resolve(false);
      return;
    }

    titleEl.textContent = title;
    msgEl.textContent = message;
    confirmBtn.textContent = confirmText;
    cancelBtn.textContent = cancelText;
    cancelBtn.style.display = "inline-flex";

    if (variant === "danger") {
      iconEl.className = "admin-dialog-icon icon-danger";
      iconEl.innerHTML = getSvgIcon("trash", "icon-sm");
      confirmBtn.className = "btn btn-danger";
    } else {
      iconEl.className = "admin-dialog-icon icon-info";
      iconEl.innerHTML = getSvgIcon("info", "icon-sm");
      confirmBtn.className = "btn btn-primary";
    }

    const cleanup = (result) => {
      confirmBtn.removeEventListener("click", onConfirm);
      cancelBtn.removeEventListener("click", onCancel);
      closeBtn.removeEventListener("click", onCancel);
      overlay.removeEventListener("click", onBackdropClick);
      document.removeEventListener("keydown", onKeyDown);
      closeModal("modal-admin-dialog");
      resolve(result);
    };

    const onConfirm = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onBackdropClick = (e) => {
      if (e.target === overlay) cleanup(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") cleanup(false);
    };

    confirmBtn.addEventListener("click", onConfirm);
    cancelBtn.addEventListener("click", onCancel);
    closeBtn.addEventListener("click", onCancel);
    overlay.addEventListener("click", onBackdropClick);
    document.addEventListener("keydown", onKeyDown);

    openModal("modal-admin-dialog");
  });
}

/**
 * Custom Alert Modal (Replaces browser alert())
 */
function showAlertModal({
  title = "Notice",
  message = "",
  confirmText = "OK"
} = {}) {
  return new Promise((resolve) => {
    const overlay = document.getElementById("modal-admin-dialog");
    const titleEl = document.getElementById("admin-dialog-title");
    const msgEl = document.getElementById("admin-dialog-message");
    const iconEl = document.getElementById("admin-dialog-icon");
    const confirmBtn = document.getElementById("admin-dialog-confirm");
    const cancelBtn = document.getElementById("admin-dialog-cancel");
    const closeBtn = document.getElementById("admin-dialog-close");

    if (!overlay || !confirmBtn || !cancelBtn) {
      resolve();
      return;
    }

    titleEl.textContent = title;
    msgEl.textContent = message;
    confirmBtn.textContent = confirmText;
    cancelBtn.style.display = "none";

    iconEl.className = "admin-dialog-icon icon-info";
    iconEl.innerHTML = getSvgIcon("alert-circle", "icon-sm");
    confirmBtn.className = "btn btn-primary";

    const cleanup = () => {
      confirmBtn.removeEventListener("click", onClose);
      closeBtn.removeEventListener("click", onClose);
      overlay.removeEventListener("click", onBackdropClick);
      document.removeEventListener("keydown", onKeyDown);
      closeModal("modal-admin-dialog");
      resolve();
    };

    const onClose = () => cleanup();
    const onBackdropClick = (e) => {
      if (e.target === overlay) cleanup();
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") cleanup();
    };

    confirmBtn.addEventListener("click", onClose);
    closeBtn.addEventListener("click", onClose);
    overlay.addEventListener("click", onBackdropClick);
    document.addEventListener("keydown", onKeyDown);

    openModal("modal-admin-dialog");
  });
}

/**
 * 1. AUTHENTICATION & ACCESS GUARD
 */
function initAuthListener() {
  const loginOverlay = document.getElementById("admin-login-overlay");
  const dashboardContent = document.getElementById("admin-dashboard-content");
  const adminUserEmailEl = document.getElementById("admin-user-email");
  const dbStatusBadge = document.getElementById("db-status-badge");

  subscribeAuthState(async (user) => {
    if (user) {
      if (loginOverlay) loginOverlay.style.display = "none";
      if (dashboardContent) dashboardContent.style.display = "flex";
      if (adminUserEmailEl) adminUserEmailEl.textContent = user.email || "Admin";

      // Show DB status
      if (dbStatusBadge) {
        if (isUsingLiveFirebase()) {
          dbStatusBadge.innerHTML = `<span class="status-dot dot-live"></span> Live Firebase Connected`;
          dbStatusBadge.className = "db-status-badge status-live";
        } else {
          dbStatusBadge.innerHTML = `<span class="status-dot dot-demo"></span> Local Sandbox Mode (Set keys in firebase-config.js)`;
          dbStatusBadge.className = "db-status-badge status-demo";
        }
      }

      await loadAllAdminData();
      renderCurrentTab();
    } else {
      if (loginOverlay) loginOverlay.style.display = "flex";
      if (dashboardContent) dashboardContent.style.display = "none";
    }
  });

  // Logout button
  const logoutBtn = document.getElementById("btn-admin-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      const confirmed = await showConfirmModal({
        title: "Log Out",
        message: "Are you sure you want to log out of the DJ Thulara Admin Dashboard?",
        confirmText: "Log Out",
        cancelText: "Cancel",
        variant: "primary"
      });
      if (confirmed) {
        await logoutAdmin();
        showToast("Logged out successfully.", "info");
      }
    });
  }
}

function initLoginModal() {
  const loginForm = document.getElementById("admin-login-form");
  const loginError = document.getElementById("login-error-message");
  const loginSubmitBtn = document.getElementById("login-submit-btn");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      loginError.style.display = "none";
      loginSubmitBtn.disabled = true;
      loginSubmitBtn.textContent = "Verifying...";

      const email = document.getElementById("login-email").value;
      const pass = document.getElementById("login-password").value;

      const result = await loginAdmin(email, pass);

      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = "Sign In as Admin";

      if (!result.success) {
        loginError.textContent = result.error || "Login failed.";
        loginError.style.display = "block";
      } else {
        showToast("Welcome back, DJ Thulara!", "success");
      }
    });
  }
}

/**
 * Load all data across collections
 */
async function loadAllAdminData() {
  try {
    [adminCategories, adminSongs, adminSettings, adminMessages] = await Promise.all([
      getAllCategories(),
      getAllSongs(),
      getWebsiteSettings(),
      getAllMessages()
    ]);

    // Load orders
    const rawOrders = localStorage.getItem("thulara_orders");
    try {
      const parsedOrders = rawOrders ? JSON.parse(rawOrders) : [];
      adminOrders = Array.isArray(parsedOrders) ? parsedOrders : [];
    } catch (err) {
      console.warn("Invalid thulara_orders local data:", err);
      adminOrders = [];
    }

    // Update arrangements list
    arrangingSongsList = [...adminSongs];

    renderOverviewTab();
  } catch (err) {
    console.error("Error loading admin data:", err);
    showToast("Error loading dashboard data: " + err.message, "error");
  }
}

/**
 * 2. SIDEBAR NAVIGATION
 */
function initSidebarNavigation() {
  const navItems = document.querySelectorAll(".sidebar-nav-item");
  navItems.forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const targetTab = item.dataset.tab;
      if (!targetTab) return;

      navItems.forEach(n => n.classList.remove("active"));
      item.classList.add("active");

      document.querySelectorAll(".admin-tab-pane").forEach(pane => pane.classList.remove("active"));
      const activePane = document.getElementById(targetTab);
      if (activePane) activePane.classList.add("active");

      currentAdminTab = targetTab;
      renderCurrentTab();

      // Mobile close sidebar if open
      const sidebar = document.getElementById("admin-sidebar");
      if (sidebar && window.innerWidth < 992) {
        sidebar.classList.remove("sidebar-open");
      }
    });
  });

  // Mobile sidebar toggle
  const sidebarToggle = document.getElementById("admin-sidebar-toggle");
  const sidebar = document.getElementById("admin-sidebar");
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", () => {
      sidebar.classList.toggle("sidebar-open");
    });
  }
}

function renderCurrentTab() {
  switch (currentAdminTab) {
    case "tab-overview":
      renderOverviewTab();
      break;
    case "tab-songs":
      renderSongsTab();
      break;
    case "tab-categories":
      renderCategoriesTab();
      break;
    case "tab-arranging":
      renderArrangingTab();
      break;
    case "tab-customization":
      renderCustomizationTab();
      break;
    case "tab-orders":
      renderOrdersTab();
      break;
    case "tab-messages":
      renderMessagesTab();
      break;
    case "tab-settings":
      renderSettingsTab();
      break;
  }
}

/**
 * 8.1 DASHBOARD OVERVIEW
 */
function renderOverviewTab() {
  const currency = adminSettings.general?.currency || "Rs.";
  const publishedSongs = adminSongs.filter(s => s.status === "published");
  const hiddenSongs = adminSongs.filter(s => s.status !== "published");
  const unreadMessages = adminMessages.filter(m => !m.read);

  // Stats Counters
  document.getElementById("stat-dash-total-songs").textContent = adminSongs.length;
  document.getElementById("stat-dash-categories").textContent = adminCategories.length;
  document.getElementById("stat-dash-published").textContent = publishedSongs.length;
  document.getElementById("stat-dash-hidden").textContent = hiddenSongs.length;
  document.getElementById("stat-dash-orders").textContent = adminOrders.length;
  document.getElementById("stat-dash-unread-msgs").textContent = unreadMessages.length;

  initBrandingSection();

  // Recent Songs Table
  const recentSongsBody = document.getElementById("dash-recent-songs-body");
  if (recentSongsBody) {
    const recent = [...adminSongs].reverse().slice(0, 5);
    if (recent.length === 0) {
      recentSongsBody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-3">No songs added yet.</td></tr>`;
    } else {
      recentSongsBody.innerHTML = recent.map(s => `
        <tr>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td><span class="badge badge-bpm">${s.bpm || 128} BPM</span></td>
          <td><span class="badge badge-cat">${escapeHtml(s.categoryName || 'Remix')}</span></td>
          <td><span class="song-price-bold">${formatCurrency(s.price, currency)}</span></td>
        </tr>
      `).join("");
    }
  }

  // Recent Orders Table
  const recentOrdersBody = document.getElementById("dash-recent-orders-body");
  if (recentOrdersBody) {
    const recent = [...adminOrders].reverse().slice(0, 5);
    if (recent.length === 0) {
      recentOrdersBody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-3">No recorded orders.</td></tr>`;
    } else {
      recentOrdersBody.innerHTML = recent.map(o => `
        <tr>
          <td><strong>${escapeHtml(o.customerName)}</strong><br><small class="text-muted">${escapeHtml(o.whatsappNumber)}</small></td>
          <td>${o.totalSongs || (o.songs ? o.songs.length : 1)} Tracks</td>
          <td><span class="song-price-bold">${formatCurrency(o.totalPrice, currency)}</span></td>
          <td><span class="badge ${o.paymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'}">${o.paymentStatus}</span></td>
        </tr>
      `).join("");
    }
  }
}

/**
 * Branding / Site Settings Section Controller
 */
const DEFAULT_ADMIN_LOGO_SVG = `
  <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
    <circle cx="12" cy="12" r="10"></circle>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
`;

function renderBrandingPreview(previewEl, url) {
  if (!previewEl) return;
  const clean = (url || "").trim();
  if (!clean) {
    previewEl.classList.remove("has-custom");
    previewEl.innerHTML = DEFAULT_ADMIN_LOGO_SVG;
    return;
  }
  previewEl.classList.add("has-custom");
  previewEl.innerHTML = "";
  const img = document.createElement("img");
  img.src = clean;
  img.alt = "Logo Preview";
  img.addEventListener("error", () => {
    previewEl.classList.remove("has-custom");
    previewEl.innerHTML = DEFAULT_ADMIN_LOGO_SVG;
  });
  previewEl.appendChild(img);
}

function readLogoFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      // Keep SVGs and small images intact
      if (file.type === "image/svg+xml" || file.size <= 150 * 1024) {
        resolve(dataUrl);
        return;
      }

      // Scale down large raster logos so they fit safely in localStorage
      const img = new Image();
      img.onload = () => {
        const maxSize = 256;
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function initBrandingSection() {
  const form = document.getElementById("admin-branding-form");
  if (!form) return;

  const siteNameInput = document.getElementById("branding-site-name");
  const navUrlInput = document.getElementById("branding-nav-logo-url");
  const navFileInput = document.getElementById("branding-nav-logo-file");
  const navUploadBtn = document.getElementById("btn-upload-nav-logo");
  const navResetBtn = document.getElementById("btn-reset-nav-logo");
  const navPreview = document.getElementById("branding-nav-logo-preview");

  const footerUrlInput = document.getElementById("branding-footer-logo-url");
  const footerFileInput = document.getElementById("branding-footer-logo-file");
  const footerUploadBtn = document.getElementById("btn-upload-footer-logo");
  const footerResetBtn = document.getElementById("btn-reset-footer-logo");
  const footerPreview = document.getElementById("branding-footer-logo-preview");
  const footerControls = document.getElementById("footer-logo-controls");
  const useSameCheckbox = document.getElementById("branding-use-same-logo");

  const b = adminSettings.branding || {};
  const initialName = b.siteName || adminSettings.general?.websiteName || "DJ THULARA";

  if (siteNameInput) siteNameInput.value = initialName;
  if (navUrlInput) navUrlInput.value = b.navLogo || "";
  if (footerUrlInput) footerUrlInput.value = b.footerLogo || "";
  if (useSameCheckbox) useSameCheckbox.checked = Boolean(b.useSameLogo);

  const syncPreviews = () => {
    const navVal = navUrlInput ? navUrlInput.value.trim() : "";
    const same = useSameCheckbox ? useSameCheckbox.checked : false;
    const footerVal = same ? navVal : (footerUrlInput ? footerUrlInput.value.trim() : "");

    renderBrandingPreview(navPreview, navVal);
    renderBrandingPreview(footerPreview, footerVal);

    if (footerControls) {
      footerControls.classList.toggle("is-disabled", same);
    }
    if (footerUrlInput) footerUrlInput.disabled = same;
    if (footerUploadBtn) footerUploadBtn.disabled = same;
    if (footerResetBtn) footerResetBtn.disabled = same;
  };

  syncPreviews();

  if (navUrlInput) navUrlInput.oninput = syncPreviews;
  if (footerUrlInput) footerUrlInput.oninput = syncPreviews;
  if (useSameCheckbox) useSameCheckbox.onchange = syncPreviews;

  if (navUploadBtn && navFileInput) {
    navUploadBtn.onclick = () => navFileInput.click();
    navFileInput.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await readLogoFileAsDataUrl(file);
        navUrlInput.value = dataUrl;
        syncPreviews();
        showToast("Nav Bar logo loaded. Click Save Branding to apply.", "info");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        navFileInput.value = "";
      }
    };
  }

  if (footerUploadBtn && footerFileInput) {
    footerUploadBtn.onclick = () => footerFileInput.click();
    footerFileInput.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await readLogoFileAsDataUrl(file);
        footerUrlInput.value = dataUrl;
        syncPreviews();
        showToast("Footer logo loaded. Click Save Branding to apply.", "info");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        footerFileInput.value = "";
      }
    };
  }

  if (navResetBtn) {
    navResetBtn.onclick = () => {
      if (navUrlInput) navUrlInput.value = "";
      syncPreviews();
    };
  }

  if (footerResetBtn) {
    footerResetBtn.onclick = () => {
      if (footerUrlInput) footerUrlInput.value = "";
      syncPreviews();
    };
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("btn-save-branding");
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
    }

    const siteName = (siteNameInput ? siteNameInput.value.trim() : "") || "DJ THULARA";
    const navLogo = navUrlInput ? navUrlInput.value.trim() : "";
    const footerLogo = footerUrlInput ? footerUrlInput.value.trim() : "";
    const useSameLogo = useSameCheckbox ? useSameCheckbox.checked : false;

    const updated = {
      ...adminSettings,
      general: {
        ...(adminSettings.general || {}),
        websiteName: siteName
      },
      branding: {
        siteName,
        navLogo,
        footerLogo,
        useSameLogo
      }
    };

    try {
      adminSettings = await saveWebsiteSettings(updated);
      applySettingsToDOM(adminSettings);
      setVal("custom-site-name", siteName);
      showToast("Branding saved successfully!", "success");
    } catch (err) {
      showToast("Failed to save branding: " + err.message, "error");
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Branding";
      }
    }
  };
}

/**
 * 8.2 SONG MANAGEMENT
 */
let songFilterCategory = "all";
let songFilterStatus = "all";
let songSearchKeyword = "";

function renderSongsTab() {
  const tableBody = document.getElementById("admin-songs-table-body");
  const catFilterSelect = document.getElementById("admin-song-cat-filter");
  const currency = adminSettings.general?.currency || "Rs.";

  // Populate category filter options once
  if (catFilterSelect && catFilterSelect.options.length <= 1) {
    catFilterSelect.innerHTML = `<option value="all">All Categories</option>` +
      adminCategories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  }

  // Filter songs
  let songs = [...adminSongs];
  if (songFilterCategory !== "all") {
    songs = songs.filter(s => s.categoryId === songFilterCategory);
  }
  if (songFilterStatus !== "all") {
    songs = songs.filter(s => s.status === songFilterStatus);
  }
  if (songSearchKeyword.trim()) {
    const q = songSearchKeyword.trim().toLowerCase();
    songs = songs.filter(s => s.name.toLowerCase().includes(q) || String(s.bpm).includes(q));
  }

  if (tableBody) {
    if (songs.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No songs matching filters.</td></tr>`;
    } else {
      tableBody.innerHTML = songs.map(s => `
        <tr data-song-id="${s.id}">
          <td>
            <div class="table-song-title">
              <strong>${escapeHtml(s.name)}</strong>
              ${s.featured ? `<span class="badge badge-featured">Featured</span>` : ''}
            </div>
          </td>
          <td><span class="badge badge-bpm">${s.bpm || 128} BPM</span></td>
          <td><span class="badge badge-cat">${escapeHtml(s.categoryName || 'Remix')}</span></td>
          <td><span class="song-price-bold">${formatCurrency(s.price, currency)}</span></td>
          <td>
            <button class="badge-toggle ${s.status === 'published' ? 'toggle-active' : 'toggle-inactive'} btn-toggle-publish" data-id="${s.id}">
              ${s.status === 'published' ? 'Published' : 'Hidden / Draft'}
            </button>
          </td>
          <td>
            <button class="badge-toggle ${s.featured ? 'toggle-active' : 'toggle-inactive'} btn-toggle-featured" data-id="${s.id}">
              ${s.featured ? '★ Featured' : '☆ Standard'}
            </button>
          </td>
          <td>
            <div class="table-actions">
              <button class="btn-action btn-action-edit btn-edit-song" data-id="${s.id}" title="Edit Song">
                ${getSvgIcon("edit", "icon-xs")}
              </button>
              <button class="btn-action btn-action-delete btn-delete-song" data-id="${s.id}" title="Delete Song">
                ${getSvgIcon("trash", "icon-xs")}
              </button>
            </div>
          </td>
        </tr>
      `).join("");

      attachSongTableActions();
    }
  }

  initSongFormHandlers();
}

function attachSongTableActions() {
  // Edit song
  document.querySelectorAll(".btn-edit-song").forEach(btn => {
    btn.addEventListener("click", () => {
      const songId = btn.dataset.id;
      const song = adminSongs.find(s => s.id === songId);
      if (song) {
        editingSongId = songId;
        document.getElementById("modal-song-title").textContent = "Edit DJ Remix Song";
        document.getElementById("song-form-name").value = song.name;
        document.getElementById("song-form-bpm").value = song.bpm || 128;
        document.getElementById("song-form-category").value = song.categoryId;
        document.getElementById("song-form-price").value = song.price;
        document.getElementById("song-form-status").value = song.status || "published";
        document.getElementById("song-form-featured").checked = Boolean(song.featured);
        document.getElementById("song-form-order").value = song.displayOrder || 1;
        openModal("modal-song-form");
      }
    });
  });

  // Delete song
  document.querySelectorAll(".btn-delete-song").forEach(btn => {
    btn.addEventListener("click", async () => {
      const songId = btn.dataset.id;
      const song = adminSongs.find(s => s.id === songId);
      if (!song) return;

      const confirmed = await showConfirmModal({
        title: "Delete Song",
        message: `Are you sure you want to delete "${song.name}"? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
        variant: "danger"
      });

      if (confirmed) {
        try {
          await deleteSong(songId);
          adminSongs = adminSongs.filter(s => s.id !== songId);
          showToast("Deleted Successfully", "success", 2000);
          renderSongsTab();
          renderOverviewTab();
        } catch (e) {
          showToast("Failed to delete song: " + e.message, "error");
        }
      }
    });
  });

  // Quick Toggle Publish
  document.querySelectorAll(".btn-toggle-publish").forEach(btn => {
    btn.addEventListener("click", async () => {
      const songId = btn.dataset.id;
      const song = adminSongs.find(s => s.id === songId);
      if (!song) return;

      const newStatus = song.status === "published" ? "draft" : "published";
      try {
        await updateSong(songId, { ...song, status: newStatus });
        song.status = newStatus;
        showToast(`Song set to ${newStatus}`, "info");
        renderSongsTab();
      } catch (e) {
        showToast("Error updating status: " + e.message, "error");
      }
    });
  });

  // Quick Toggle Featured
  document.querySelectorAll(".btn-toggle-featured").forEach(btn => {
    btn.addEventListener("click", async () => {
      const songId = btn.dataset.id;
      const song = adminSongs.find(s => s.id === songId);
      if (!song) return;

      const newFeatured = !song.featured;
      try {
        await updateSong(songId, { ...song, featured: newFeatured });
        song.featured = newFeatured;
        showToast(`Song featured status updated`, "info");
        renderSongsTab();
      } catch (e) {
        showToast("Error updating featured: " + e.message, "error");
      }
    });
  });
}

function initSongFormHandlers() {
  const addSongBtn = document.getElementById("btn-add-new-song");
  const songForm = document.getElementById("admin-song-modal-form");
  const modalClose = document.getElementById("modal-song-close");
  const modalCancel = document.getElementById("modal-song-cancel");
  const categorySelect = document.getElementById("song-form-category");

  // Populate categories dropdown in modal
  if (categorySelect && adminCategories.length > 0) {
    categorySelect.innerHTML = adminCategories.map(c => 
      `<option value="${c.id}">${escapeHtml(c.name)}</option>`
    ).join("");
  }

  if (addSongBtn) {
    addSongBtn.onclick = () => {
      editingSongId = null;
      document.getElementById("modal-song-title").textContent = "Add New DJ Remix Song";
      songForm.reset();
      document.getElementById("song-form-bpm").value = 128;
      document.getElementById("song-form-price").value = 350;
      document.getElementById("song-form-order").value = adminSongs.length + 1;
      openModal("modal-song-form");
    };
  }

  if (modalClose) modalClose.onclick = () => closeModal("modal-song-form");
  if (modalCancel) modalCancel.onclick = () => closeModal("modal-song-form");

  if (songForm) {
    songForm.onsubmit = async (e) => {
      e.preventDefault();
      const catId = document.getElementById("song-form-category").value;
      const matchedCat = adminCategories.find(c => c.id === catId);

      const songData = {
        name: document.getElementById("song-form-name").value.trim(),
        bpm: Number(document.getElementById("song-form-bpm").value) || 128,
        categoryId: catId,
        categoryName: matchedCat ? matchedCat.name : "Remix",
        price: Number(document.getElementById("song-form-price").value) || 0,
        status: document.getElementById("song-form-status").value,
        featured: document.getElementById("song-form-featured").checked,
        displayOrder: Number(document.getElementById("song-form-order").value) || 1
      };

      try {
        if (editingSongId) {
          const updated = await updateSong(editingSongId, songData);
          const idx = adminSongs.findIndex(s => s.id === editingSongId);
          if (idx > -1) adminSongs[idx] = updated;
          showToast(`Updated "${songData.name}"`, "success");
        } else {
          const created = await addSong(songData);
          adminSongs.push(created);
          showToast(`Added "${songData.name}" to catalog`, "success");
        }

        closeModal("modal-song-form");
        renderSongsTab();
        renderOverviewTab();
      } catch (err) {
        showToast("Error saving song: " + err.message, "error");
      }
    };
  }

  // Song Filters
  const searchInput = document.getElementById("admin-song-search");
  const catFilter = document.getElementById("admin-song-cat-filter");
  const statusFilter = document.getElementById("admin-song-status-filter");

  if (searchInput) {
    searchInput.oninput = debounce((e) => {
      songSearchKeyword = e.target.value;
      renderSongsTab();
    }, 200);
  }
  if (catFilter) {
    catFilter.onchange = (e) => {
      songFilterCategory = e.target.value;
      renderSongsTab();
    };
  }
  if (statusFilter) {
    statusFilter.onchange = (e) => {
      songFilterStatus = e.target.value;
      renderSongsTab();
    };
  }
}

/**
 * 8.3 CATEGORY MANAGEMENT
 */
function renderCategoriesTab() {
  const container = document.getElementById("admin-categories-grid");
  if (!container) return;

  container.innerHTML = adminCategories.map(cat => {
    const catSongs = adminSongs.filter(s => s.categoryId === cat.id);
    const songCount = catSongs.length;
    const fallback = "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80";

    return `
      <div class="admin-category-card" data-category-id="${cat.id}">
        <div class="cat-card-header" style="background-image: url('${cat.imageUrl || fallback}');">
          <span class="badge ${cat.active ? 'badge-success' : 'badge-danger'}">
            ${cat.active ? 'Active' : 'Inactive'}
          </span>
          <span class="badge badge-bpm">${songCount} Tracks</span>
        </div>
        <div class="cat-card-content">
          <h4 class="cat-title">${escapeHtml(cat.name)}</h4>
          <p class="cat-desc text-muted">${escapeHtml(cat.description || 'No description')}</p>
          <div class="cat-footer">
            <span class="text-muted"><small>Display Order: ${cat.displayOrder || 1}</small></span>
            <div class="table-actions">
              <button class="btn-action btn-action-edit btn-edit-category" data-id="${cat.id}" title="Edit Category">
                ${getSvgIcon("edit", "icon-xs")}
              </button>
              <button class="btn-action btn-action-delete btn-delete-category" data-id="${cat.id}" data-count="${songCount}" title="Delete Category">
                ${getSvgIcon("trash", "icon-xs")}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  attachCategoryActions();
  initCategoryFormHandlers();
}

function attachCategoryActions() {
  // Edit category
  document.querySelectorAll(".btn-edit-category").forEach(btn => {
    btn.onclick = () => {
      const catId = btn.dataset.id;
      const cat = adminCategories.find(c => c.id === catId);
      if (cat) {
        editingCategoryId = catId;
        document.getElementById("modal-cat-title").textContent = "Edit Category";
        document.getElementById("cat-form-name").value = cat.name;
        document.getElementById("cat-form-description").value = cat.description || "";
        document.getElementById("cat-form-image").value = cat.imageUrl || "";
        document.getElementById("cat-form-order").value = cat.displayOrder || 1;
        document.getElementById("cat-form-active").checked = cat.active !== false;
        openModal("modal-category-form");
      }
    };
  });

  // Delete category with safety check
  document.querySelectorAll(".btn-delete-category").forEach(btn => {
    btn.onclick = async () => {
      const catId = btn.dataset.id;
      const count = Number(btn.dataset.count) || 0;
      const cat = adminCategories.find(c => c.id === catId);
      if (!cat) return;

      if (count > 0) {
        await showAlertModal({
          title: "Cannot Delete Category",
          message: `Cannot delete category "${cat.name}" because it currently contains ${count} songs. Please reassign or delete the songs first to avoid orphaned music tracks.`
        });
        return;
      }

      const confirmed = await showConfirmModal({
        title: "Delete Category",
        message: `Are you sure you want to delete category "${cat.name}"?`,
        confirmText: "Delete",
        cancelText: "Cancel",
        variant: "danger"
      });

      if (confirmed) {
        try {
          await deleteCategory(catId);
          adminCategories = adminCategories.filter(c => c.id !== catId);
          showToast("Deleted Successfully", "success", 2000);
          renderCategoriesTab();
          renderOverviewTab();
        } catch (e) {
          showToast("Error deleting category: " + e.message, "error");
        }
      }
    };
  });
}

function initCategoryFormHandlers() {
  const addBtn = document.getElementById("btn-add-new-category");
  const catForm = document.getElementById("admin-category-modal-form");
  const modalClose = document.getElementById("modal-cat-close");
  const modalCancel = document.getElementById("modal-cat-cancel");

  if (addBtn) {
    addBtn.onclick = () => {
      editingCategoryId = null;
      document.getElementById("modal-cat-title").textContent = "Create New Music Category";
      catForm.reset();
      document.getElementById("cat-form-order").value = adminCategories.length + 1;
      document.getElementById("cat-form-active").checked = true;
      openModal("modal-category-form");
    };
  }

  if (modalClose) modalClose.onclick = () => closeModal("modal-category-form");
  if (modalCancel) modalCancel.onclick = () => closeModal("modal-category-form");

  if (catForm) {
    catForm.onsubmit = async (e) => {
      e.preventDefault();
      const catData = {
        name: document.getElementById("cat-form-name").value.trim(),
        description: document.getElementById("cat-form-description").value.trim(),
        imageUrl: document.getElementById("cat-form-image").value.trim(),
        displayOrder: Number(document.getElementById("cat-form-order").value) || 1,
        active: document.getElementById("cat-form-active").checked
      };

      try {
        if (editingCategoryId) {
          const updated = await updateCategory(editingCategoryId, catData);
          const idx = adminCategories.findIndex(c => c.id === editingCategoryId);
          if (idx > -1) adminCategories[idx] = updated;
          showToast(`Updated category "${catData.name}"`, "success");
        } else {
          const created = await addCategory(catData);
          adminCategories.push(created);
          showToast(`Created category "${catData.name}"`, "success");
        }

        closeModal("modal-category-form");
        renderCategoriesTab();
        renderOverviewTab();
      } catch (err) {
        showToast("Error saving category: " + err.message, "error");
      }
    };
  }
}

/**
 * 8.4 SONG SORTING AND ARRANGEMENT
 */
function renderArrangingTab() {
  const listContainer = document.getElementById("arranging-songs-list");
  const catFilter = document.getElementById("arrange-category-filter");
  const currency = adminSettings.general?.currency || "Rs.";

  // Populate categories filter
  if (catFilter && catFilter.options.length <= 1) {
    catFilter.innerHTML = `<option value="all">All Categories</option>` +
      adminCategories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");

    catFilter.onchange = (e) => {
      const selected = e.target.value;
      if (selected === "all") {
        arrangingSongsList = [...adminSongs];
      } else {
        arrangingSongsList = adminSongs.filter(s => s.categoryId === selected);
      }
      renderArrangingItems();
    };
  }

  const renderArrangingItems = () => {
    if (!listContainer) return;
    if (arrangingSongsList.length === 0) {
      listContainer.innerHTML = `<div class="empty-state">No songs to arrange.</div>`;
      return;
    }

    listContainer.innerHTML = arrangingSongsList.map((song, idx) => `
      <div class="sortable-song-item" data-id="${song.id}" data-index="${idx}">
        <div class="sort-handle" title="Position #${idx + 1}">
          <span class="sort-number">${idx + 1}</span>
        </div>
        <div class="sort-info">
          <strong>${escapeHtml(song.name)}</strong>
          <div class="sort-meta">
            <span class="badge badge-bpm">${song.bpm || 128} BPM</span>
            <span class="badge badge-cat">${escapeHtml(song.categoryName || 'Remix')}</span>
            <span class="text-muted">${formatCurrency(song.price, currency)}</span>
          </div>
        </div>
        <div class="sort-controls">
          <button class="btn-icon btn-move-up" data-index="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move Up">▲</button>
          <button class="btn-icon btn-move-down" data-index="${idx}" ${idx === arrangingSongsList.length - 1 ? 'disabled' : ''} title="Move Down">▼</button>
        </div>
      </div>
    `).join("");

    // Attach Move buttons
    listContainer.querySelectorAll(".btn-move-up").forEach(btn => {
      btn.onclick = () => {
        const i = Number(btn.dataset.index);
        if (i > 0) {
          const temp = arrangingSongsList[i];
          arrangingSongsList[i] = arrangingSongsList[i - 1];
          arrangingSongsList[i - 1] = temp;
          renderArrangingItems();
        }
      };
    });

    listContainer.querySelectorAll(".btn-move-down").forEach(btn => {
      btn.onclick = () => {
        const i = Number(btn.dataset.index);
        if (i < arrangingSongsList.length - 1) {
          const temp = arrangingSongsList[i];
          arrangingSongsList[i] = arrangingSongsList[i + 1];
          arrangingSongsList[i + 1] = temp;
          renderArrangingItems();
        }
      };
    });
  };

  renderArrangingItems();

  // Preset Sort Buttons
  document.querySelectorAll("[data-preset-sort]").forEach(btn => {
    btn.onclick = () => {
      const type = btn.dataset.presetSort;
      if (type === "newest") {
        arrangingSongsList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      } else if (type === "oldest") {
        arrangingSongsList.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
      } else if (type === "price-low") {
        arrangingSongsList.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
      } else if (type === "price-high") {
        arrangingSongsList.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
      } else if (type === "bpm") {
        arrangingSongsList.sort((a, b) => (Number(a.bpm) || 0) - (Number(b.bpm) || 0));
      }
      renderArrangingItems();
      showToast(`Sorted by preset: ${btn.textContent.trim()}`, "info");
    };
  });

  // Save Order to Firestore
  const saveOrderBtn = document.getElementById("btn-save-song-arrangement");
  if (saveOrderBtn) {
    saveOrderBtn.onclick = async () => {
      saveOrderBtn.disabled = true;
      saveOrderBtn.textContent = "Saving to Database...";
      try {
        await batchUpdateSongOrder(arrangingSongsList);
        // Refresh admin songs
        adminSongs = await getAllSongs();
        showToast("Song display arrangement saved successfully!", "success");
      } catch (err) {
        showToast("Failed to save arrangement: " + err.message, "error");
      } finally {
        saveOrderBtn.disabled = false;
        saveOrderBtn.textContent = "Save Arrangement Positions";
      }
    };
  }
}

/**
 * 8.5 WEBSITE CUSTOMIZATION
 */
function renderCustomizationTab() {
  const form = document.getElementById("admin-customization-form");
  if (!form) return;

  // Populate inputs with current settings
  const s = adminSettings;

  // General
  setVal("custom-site-name", s.general?.websiteName);
  setVal("custom-dj-name", s.general?.djName);
  setVal("custom-tagline", s.general?.tagline);
  setVal("custom-currency", s.general?.currency || "Rs.");
  setCheck("custom-maintenance-mode", Boolean(s.general?.maintenanceMode));

  // Hero
  setVal("custom-hero-heading", s.hero?.heading);
  setVal("custom-hero-desc", s.hero?.description);
  setVal("custom-hero-btn1", s.hero?.primaryBtnText);
  setVal("custom-hero-btn2", s.hero?.secondaryBtnText);

  // About
  setVal("custom-about-heading", s.about?.heading);
  setVal("custom-about-bio", s.about?.bio);
  setVal("custom-about-exp", s.about?.experienceYears);
  setVal("custom-about-specialties", s.about?.specialties);
  setVal("custom-about-image", s.about?.profileImage);

  // Contact & Socials
  setVal("custom-contact-whatsapp", s.contact?.whatsappNumber);
  setVal("custom-contact-email", s.contact?.email);
  setVal("custom-contact-fb", s.contact?.facebookUrl);
  setVal("custom-contact-yt", s.contact?.youtubeUrl);
  setVal("custom-contact-ig", s.contact?.instagramUrl);
  setVal("custom-contact-tiktok", s.contact?.tiktokUrl);

  // Store Samples Popup
  setVal("custom-samples-text", s.samplesPopup?.text || "Samples Here");
  setVal("custom-samples-url", s.samplesPopup?.url || "https://youtube.com/@djthulara");

  // Footer
  setVal("custom-footer-desc", s.footer?.description);
  setVal("custom-footer-copyright", s.footer?.copyright);

  // Appearance
  setVal("custom-color-primary", s.appearance?.primaryColor || "#2563EB");
  setVal("custom-color-electric", s.appearance?.electricBlue || "#3B82F6");
  setVal("custom-color-bg", s.appearance?.bgDark || "#080D18");

  // SEO
  setVal("custom-seo-title", s.seo?.metaTitle);
  setVal("custom-seo-desc", s.seo?.metaDescription);
  setVal("custom-seo-keywords", s.seo?.keywords);

  // Save Settings Submit Handler
  form.onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("btn-save-customization");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    const updated = {
      branding: {
        ...(adminSettings.branding || {}),
        siteName: getVal("custom-site-name") || adminSettings.branding?.siteName || "DJ THULARA"
      },
      general: {
        websiteName: getVal("custom-site-name"),
        djName: getVal("custom-dj-name"),
        tagline: getVal("custom-tagline"),
        currency: getVal("custom-currency"),
        maintenanceMode: getCheck("custom-maintenance-mode")
      },
      hero: {
        heading: getVal("custom-hero-heading"),
        description: getVal("custom-hero-desc"),
        primaryBtnText: getVal("custom-hero-btn1"),
        secondaryBtnText: getVal("custom-hero-btn2")
      },
      about: {
        heading: getVal("custom-about-heading"),
        bio: getVal("custom-about-bio"),
        experienceYears: getVal("custom-about-exp"),
        specialties: getVal("custom-about-specialties"),
        profileImage: getVal("custom-about-image")
      },
      contact: {
        whatsappNumber: getVal("custom-contact-whatsapp"),
        email: getVal("custom-contact-email"),
        facebookUrl: getVal("custom-contact-fb"),
        youtubeUrl: getVal("custom-contact-yt"),
        instagramUrl: getVal("custom-contact-ig"),
        tiktokUrl: getVal("custom-contact-tiktok")
      },
      samplesPopup: {
        text: getVal("custom-samples-text") || "Samples Here",
        url: getVal("custom-samples-url") || "https://youtube.com/@djthulara"
      },
      footer: {
        description: getVal("custom-footer-desc"),
        copyright: getVal("custom-footer-copyright")
      },
      appearance: {
        primaryColor: getVal("custom-color-primary"),
        electricBlue: getVal("custom-color-electric"),
        bgDark: getVal("custom-color-bg")
      },
      seo: {
        metaTitle: getVal("custom-seo-title"),
        metaDescription: getVal("custom-seo-desc"),
        keywords: getVal("custom-seo-keywords")
      }
    };

    try {
      adminSettings = await saveWebsiteSettings(updated);
      applySettingsToDOM(adminSettings);
      showToast("Website customization saved successfully!", "success");
    } catch (err) {
      showToast("Failed to save settings: " + err.message, "error");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save All Settings";
    }
  };
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (el && val !== undefined) el.value = val;
}
function getVal(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : "";
}
function setCheck(id, checked) {
  const el = document.getElementById(id);
  if (el) el.checked = Boolean(checked);
}
function getCheck(id) {
  const el = document.getElementById(id);
  return el ? el.checked : false;
}

/**
 * 8.6 ORDER MANAGEMENT
 */
let orderSearchKeyword = "";
let orderStatusFilter = "all";

function renderOrdersTab() {
  const tableBody = document.getElementById("admin-orders-table-body");
  const currency = adminSettings.general?.currency || "Rs.";

  let orders = [...adminOrders];
  if (orderStatusFilter !== "all") {
    orders = orders.filter(o => o.paymentStatus === orderStatusFilter);
  }
  if (orderSearchKeyword.trim()) {
    const q = orderSearchKeyword.trim().toLowerCase();
    orders = orders.filter(o => 
      o.customerName.toLowerCase().includes(q) || 
      o.whatsappNumber.includes(q)
    );
  }

  if (tableBody) {
    if (orders.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No recorded orders found.</td></tr>`;
    } else {
      tableBody.innerHTML = orders.map(ord => `
        <tr data-order-id="${ord.id}">
          <td>
            <strong>${escapeHtml(ord.customerName)}</strong><br>
            <a href="https://wa.me/${ord.whatsappNumber.replace(/[^0-9]/g, '')}" target="_blank" class="text-electric">
              ${escapeHtml(ord.whatsappNumber)}
            </a>
          </td>
          <td>
            <small>${Array.isArray(ord.songs) ? ord.songs.map(s => escapeHtml(s.name)).join("<br>") : `${ord.totalSongs || 1} Tracks`}</small>
          </td>
          <td><strong>${formatCurrency(ord.totalPrice, currency)}</strong></td>
          <td><span class="badge ${ord.paymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'}">${ord.paymentStatus}</span></td>
          <td><span class="badge ${ord.deliveryStatus === 'Completed' || ord.deliveryStatus === 'Sent' ? 'badge-success' : 'badge-warning'}">${ord.deliveryStatus}</span></td>
          <td><small class="text-muted">${formatDate(ord.orderDate)}</small></td>
          <td>
            <div class="table-actions">
              <button class="btn-action btn-action-edit btn-edit-order" data-id="${ord.id}" title="Edit Order">
                ${getSvgIcon("edit", "icon-xs")}
              </button>
              <button class="btn-action btn-action-delete btn-delete-order" data-id="${ord.id}" title="Delete Order">
                ${getSvgIcon("trash", "icon-xs")}
              </button>
            </div>
          </td>
        </tr>
      `).join("");

      attachOrderActions();
    }
  }

  initOrderFormHandlers();
}

function attachOrderActions() {
  document.querySelectorAll(".btn-edit-order").forEach(btn => {
    btn.onclick = () => {
      const orderId = btn.dataset.id;
      const ord = adminOrders.find(o => o.id === orderId);
      if (ord) {
        editingOrderId = orderId;
        document.getElementById("modal-order-title").textContent = "Edit Recorded Order";
        document.getElementById("order-form-name").value = ord.customerName;
        document.getElementById("order-form-phone").value = ord.whatsappNumber;
        document.getElementById("order-form-price").value = ord.totalPrice;
        document.getElementById("order-form-payment").value = ord.paymentStatus || "Pending";
        document.getElementById("order-form-delivery").value = ord.deliveryStatus || "Pending";
        document.getElementById("order-form-notes").value = ord.adminNotes || "";
        openModal("modal-order-manual-form");
      }
    };
  });

  document.querySelectorAll(".btn-delete-order").forEach(btn => {
    btn.onclick = async () => {
      const orderId = btn.dataset.id;
      const confirmed = await showConfirmModal({
        title: "Delete Order Record",
        message: "Are you sure you want to delete this recorded order?",
        confirmText: "Delete",
        cancelText: "Cancel",
        variant: "danger"
      });
      if (confirmed) {
        adminOrders = adminOrders.filter(o => o.id !== orderId);
        localStorage.setItem("thulara_orders", JSON.stringify(adminOrders));
        showToast("Deleted Successfully", "success", 2000);
        renderOrdersTab();
        renderOverviewTab();
      }
    };
  });
}

function initOrderFormHandlers() {
  const addOrderBtn = document.getElementById("btn-add-manual-order");
  const form = document.getElementById("admin-order-modal-form");
  const modalClose = document.getElementById("modal-order-record-close");
  const modalCancel = document.getElementById("modal-order-record-cancel");

  if (addOrderBtn) {
    addOrderBtn.onclick = () => {
      editingOrderId = null;
      document.getElementById("modal-order-title").textContent = "Record Manual Order";
      form.reset();
      document.getElementById("order-form-payment").value = "Paid";
      document.getElementById("order-form-delivery").value = "Sent";
      openModal("modal-order-manual-form");
    };
  }

  if (modalClose) modalClose.onclick = () => closeModal("modal-order-manual-form");
  if (modalCancel) modalCancel.onclick = () => closeModal("modal-order-manual-form");

  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const orderData = {
        customerName: document.getElementById("order-form-name").value.trim(),
        whatsappNumber: document.getElementById("order-form-phone").value.trim(),
        totalPrice: Number(document.getElementById("order-form-price").value) || 0,
        paymentStatus: document.getElementById("order-form-payment").value,
        deliveryStatus: document.getElementById("order-form-delivery").value,
        adminNotes: document.getElementById("order-form-notes").value.trim(),
        orderDate: new Date().toISOString()
      };

      if (editingOrderId) {
        const idx = adminOrders.findIndex(o => o.id === editingOrderId);
        if (idx > -1) {
          adminOrders[idx] = { ...adminOrders[idx], ...orderData };
        }
        showToast("Order updated", "success");
      } else {
        const newOrd = {
          id: "ord_" + Date.now(),
          ...orderData,
          songs: [{ name: "Custom Mix Request / Track Selection", price: orderData.totalPrice }],
          totalSongs: 1
        };
        adminOrders.unshift(newOrd);
        showToast("Order logged successfully", "success");
      }

      localStorage.setItem("thulara_orders", JSON.stringify(adminOrders));
      closeModal("modal-order-manual-form");
      renderOrdersTab();
      renderOverviewTab();
    };
  }

  // Filters
  const searchInput = document.getElementById("admin-order-search");
  const statusFilter = document.getElementById("admin-order-status-filter");
  if (searchInput) {
    searchInput.oninput = debounce((e) => {
      orderSearchKeyword = e.target.value;
      renderOrdersTab();
    }, 200);
  }
  if (statusFilter) {
    statusFilter.onchange = (e) => {
      orderStatusFilter = e.target.value;
      renderOrdersTab();
    };
  }
}

/**
 * 8.7 CONTACT MESSAGES MANAGEMENT
 */
function renderMessagesTab() {
  const listContainer = document.getElementById("admin-messages-list");
  if (!listContainer) return;

  if (adminMessages.length === 0) {
    listContainer.innerHTML = `<div class="empty-state">No contact messages received.</div>`;
    return;
  }

  listContainer.innerHTML = adminMessages.map(msg => `
    <div class="message-card ${msg.read ? 'msg-read' : 'msg-unread'}" data-id="${msg.id}">
      <div class="msg-header">
        <div>
          <h4 class="msg-sender">${escapeHtml(msg.name)} <span class="text-muted">&lt;${escapeHtml(msg.email)}&gt;</span></h4>
          <h5 class="msg-subject">${escapeHtml(msg.subject || 'Inquiry')}</h5>
        </div>
        <div class="msg-meta">
          <small class="text-muted">${formatDate(msg.createdAt)}</small>
          <span class="badge ${msg.read ? 'badge-secondary' : 'badge-primary'}">${msg.read ? 'Read' : 'Unread'}</span>
        </div>
      </div>
      <div class="msg-body">
        <p>${escapeHtml(msg.message)}</p>
      </div>
      <div class="msg-actions">
        <a href="mailto:${encodeURIComponent(msg.email)}?subject=Re: ${encodeURIComponent(msg.subject || 'DJ Thulara Music Inquiry')}" class="btn btn-sm btn-outline">
          ${getSvgIcon("mail", "icon-xs")} Reply via Email
        </a>
        <button class="btn btn-sm btn-outline btn-toggle-read" data-id="${msg.id}">
          ${msg.read ? 'Mark Unread' : 'Mark as Read'}
        </button>
        <button class="btn-icon-danger btn-delete-msg" data-id="${msg.id}" title="Delete Message">
          ${getSvgIcon("trash", "icon-xs")}
        </button>
      </div>
    </div>
  `).join("");

  // Attach actions
  listContainer.querySelectorAll(".btn-toggle-read").forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      const m = adminMessages.find(msg => msg.id === id);
      if (m) {
        const updatedRead = !m.read;
        try {
          await setMessageRead(id, updatedRead);
          m.read = updatedRead;
          renderMessagesTab();
          renderOverviewTab();
        } catch (err) {
          showToast("Failed to update contact message: " + err.message, "error");
        }
      }
    };
  });

  listContainer.querySelectorAll(".btn-delete-msg").forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      const confirmed = await showConfirmModal({
        title: "Delete Contact Message",
        message: "Are you sure you want to delete this contact message?",
        confirmText: "Delete",
        cancelText: "Cancel",
        variant: "danger"
      });
      if (confirmed) {
        try {
          await deleteMessage(id);
          adminMessages = adminMessages.filter(msg => msg.id !== id);
          showToast("Deleted Successfully", "success", 2000);
          renderMessagesTab();
          renderOverviewTab();
        } catch (err) {
          showToast("Failed to delete contact message: " + err.message, "error");
        }
      }
    };
  });
}

/**
 * 8.8 & 11 ADMIN SETTINGS, BACKUP & RESTORE
 */
function renderSettingsTab() {
  // Password change form
  const passForm = document.getElementById("admin-password-change-form");
  if (passForm) {
    passForm.onsubmit = async (e) => {
      e.preventDefault();
      const p1 = document.getElementById("new-password-input").value;
      const p2 = document.getElementById("confirm-password-input").value;

      if (p1.length < 6) {
        showToast("Password must be at least 6 characters.", "error");
        return;
      }
      if (p1 !== p2) {
        showToast("Passwords do not match.", "error");
        return;
      }

      const res = await changeAdminPassword(p1);
      if (res.success) {
        showToast("Password updated successfully!", "success");
        passForm.reset();
      } else {
        showToast("Failed to change password: " + res.error, "error");
      }
    };
  }

  // Backup: Export JSON
  const exportBtn = document.getElementById("btn-export-backup-json");
  if (exportBtn) {
    exportBtn.onclick = () => {
      const backupData = {
        brand: "DJ THULARA",
        backupDate: new Date().toISOString(),
        version: "1.0",
        categories: adminCategories,
        songs: adminSongs,
        settings: adminSettings,
        orders: adminOrders,
        messages: adminMessages
      };

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
      const downloadAnchor = document.createElement("a");
      const filename = `dj-thulara-backup-${new Date().toISOString().slice(0, 10)}.json`;
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", filename);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      showToast("Website backup JSON exported!", "success");
    };
  }

  // Restore from JSON
  const restoreFileInput = document.getElementById("restore-backup-file-input");
  const restoreBtn = document.getElementById("btn-restore-backup-json");

  if (restoreBtn && restoreFileInput) {
    restoreBtn.onclick = () => restoreFileInput.click();

    restoreFileInput.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          if (!parsed.songs || !parsed.categories) {
            throw new Error("Invalid backup format: missing songs or categories.");
          }

          const confirmed = await showConfirmModal({
            title: "Restore Backup",
            message: `Valid backup detected containing ${parsed.songs.length} songs and ${parsed.categories.length} categories. Are you sure you want to restore and overwrite current store data?`,
            confirmText: "Restore Data",
            cancelText: "Cancel",
            variant: "danger"
          });

          if (confirmed) {
            adminCategories = parsed.categories;
            adminSongs = parsed.songs;
            if (parsed.settings) adminSettings = parsed.settings;
            if (parsed.orders) adminOrders = parsed.orders;
            if (parsed.messages) adminMessages = parsed.messages;

            localStorage.setItem("thulara_categories", JSON.stringify(adminCategories));
            localStorage.setItem("thulara_songs", JSON.stringify(adminSongs));
            localStorage.setItem("thulara_settings", JSON.stringify(adminSettings));
            localStorage.setItem("thulara_orders", JSON.stringify(adminOrders));
            localStorage.setItem("thulara_messages", JSON.stringify(adminMessages));

            showToast("Database restored successfully!", "success");
            await loadAllAdminData();
            renderCurrentTab();
          }
        } catch (err) {
          showToast("Failed to restore backup: " + err.message, "error");
        } finally {
          restoreFileInput.value = "";
        }
      };
      reader.readAsText(file);
    };
  }

  // Seed sample data
  const seedBtn = document.getElementById("btn-seed-sample-data");
  if (seedBtn) {
    seedBtn.onclick = async () => {
      const confirmed = await showConfirmModal({
        title: "Seed Sample Catalog",
        message: "Reset and seed sample DJ categories and remix tracks?",
        confirmText: "Seed Data",
        cancelText: "Cancel",
        variant: "primary"
      });
      if (confirmed) {
        const { resetLocalData } = await import("./firebase.js");
        resetLocalData();
        showToast("Database refreshed with default DJ Thulara catalog!", "success");
        await loadAllAdminData();
        renderCurrentTab();
      }
    };
  }
}
