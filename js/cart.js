/**
 * DJ THULARA - Cart & Song Selection System
 * 
 * Persists selected songs across all public pages in LocalStorage.
 * Broadcasts updates via custom events to keep navbar, store table,
 * featured tracks, and sticky checkout bar in total sync.
 */

const STORAGE_KEY = "dj_thulara_selected_songs";

export function getSelectedSongs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("Error reading selected songs:", err);
    return [];
  }
}

function saveSelectedSongs(songs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
    dispatchCartUpdate(songs);
  } catch (err) {
    console.error("Error saving selected songs:", err);
  }
}

export function isSongSelected(songId) {
  const songs = getSelectedSongs();
  return songs.some(s => s.id === songId);
}

export function toggleSongSelection(song) {
  const songs = getSelectedSongs();
  const existingIndex = songs.findIndex(s => s.id === song.id);

  if (existingIndex > -1) {
    // Deselect
    songs.splice(existingIndex, 1);
    saveSelectedSongs(songs);
    return { selected: false, songs };
  } else {
    // Select (prevent duplicates)
    songs.push({
      id: song.id,
      name: song.name,
      bpm: song.bpm || 0,
      categoryId: song.categoryId || "",
      categoryName: song.categoryName || "",
      price: Number(song.price) || 0
    });
    saveSelectedSongs(songs);
    return { selected: true, songs };
  }
}

export function removeSongFromCart(songId) {
  const songs = getSelectedSongs();
  const updated = songs.filter(s => s.id !== songId);
  saveSelectedSongs(updated);
  return updated;
}

export function clearCart() {
  saveSelectedSongs([]);
  return [];
}

export function getCartTotal() {
  const songs = getSelectedSongs();
  return songs.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
}

export function getCartCount() {
  return getSelectedSongs().length;
}

function dispatchCartUpdate(songs) {
  window.dispatchEvent(new CustomEvent("cartUpdated", { detail: { songs, count: songs.length, total: getCartTotal() } }));
}

export function onCartChange(callback) {
  window.addEventListener("cartUpdated", (e) => callback(e.detail));
}
