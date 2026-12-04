/**
 * DJ THULARA - Songs Service
 * 
 * Handles song catalog retrieval, filtering, arrangement, and CRUD operations.
 */

import { initFirebase } from './firebase.js';

const COLLECTION_NAME = "songs";

/**
 * Fetch all published songs (public)
 */
export async function getPublishedSongs() {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    try {
      const q = fbFirestoreModule.query(
        fbFirestoreModule.collection(db, COLLECTION_NAME),
        fbFirestoreModule.where("status", "==", "published"),
        fbFirestoreModule.orderBy("displayOrder", "asc")
      );
      const snapshot = await fbFirestoreModule.getDocs(q);
      const list = [];
      snapshot.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      return list;
    } catch (err) {
      console.error("Firestore getPublishedSongs error:", err);
      throw err;
    }
  }

  // Local fallback
  const raw = localStorage.getItem("thulara_songs");
  let list = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch (err) {
      console.warn("Invalid thulara_songs local data; resetting to an empty list:", err);
    }
  }
  return list
    .filter(s => s.status === "published")
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
}

/**
 * Fetch all songs (for Admin Dashboard)
 */
export async function getAllSongs() {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    try {
      const q = fbFirestoreModule.query(
        fbFirestoreModule.collection(db, COLLECTION_NAME),
        fbFirestoreModule.orderBy("displayOrder", "asc")
      );
      const snapshot = await fbFirestoreModule.getDocs(q);
      const list = [];
      snapshot.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      return list;
    } catch (err) {
      console.error("Firestore getAllSongs error:", err);
      throw err;
    }
  }

  // Local fallback
  const raw = localStorage.getItem("thulara_songs");
  let list = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch (err) {
      console.warn("Invalid thulara_songs local data; resetting to an empty list:", err);
    }
  }
  return list.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
}

/**
 * Fetch featured songs for Home page
 */
export async function getFeaturedSongs(limitCount = 8) {
  const songs = await getPublishedSongs();
  const featured = songs.filter(s => s.featured === true);
  if (featured.length >= 4) {
    return featured.slice(0, limitCount);
  }
  // If fewer than 4 explicitly featured, include top songs to fill
  return songs.slice(0, limitCount);
}

/**
 * Add a new song
 */
export async function addSong(songData) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  const newSong = {
    name: songData.name.trim(),
    bpm: Number(songData.bpm) || 0,
    categoryId: songData.categoryId,
    categoryName: songData.categoryName || "",
    price: Number(songData.price) || 0,
    status: songData.status || "published",
    featured: Boolean(songData.featured),
    displayOrder: Number(songData.displayOrder) || 1,
    createdAt: new Date().toISOString()
  };

  if (isLiveFirebase && db && fbFirestoreModule) {
    const docRef = await fbFirestoreModule.addDoc(
      fbFirestoreModule.collection(db, COLLECTION_NAME),
      {
        ...newSong,
        createdAt: fbFirestoreModule.serverTimestamp()
      }
    );
    return { id: docRef.id, ...newSong };
  }

  // Local fallback
  const list = await getAllSongs();
  const id = "song_" + Date.now();
  const created = { id, ...newSong };
  list.push(created);
  localStorage.setItem("thulara_songs", JSON.stringify(list));
  return created;
}

/**
 * Update an existing song
 */
export async function updateSong(songId, songData) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  const updateData = {
    name: songData.name.trim(),
    bpm: Number(songData.bpm) || 0,
    categoryId: songData.categoryId,
    categoryName: songData.categoryName || "",
    price: Number(songData.price) || 0,
    status: songData.status || "published",
    featured: Boolean(songData.featured),
    displayOrder: Number(songData.displayOrder) || 1
  };

  if (isLiveFirebase && db && fbFirestoreModule) {
    const docRef = fbFirestoreModule.doc(db, COLLECTION_NAME, songId);
    await fbFirestoreModule.updateDoc(docRef, updateData);
    return { id: songId, ...updateData };
  }

  // Local fallback
  const list = await getAllSongs();
  const idx = list.findIndex(s => s.id === songId);
  if (idx > -1) {
    list[idx] = { ...list[idx], ...updateData };
    localStorage.setItem("thulara_songs", JSON.stringify(list));
    return list[idx];
  }
  throw new Error("Song not found");
}

/**
 * Delete a song
 */
export async function deleteSong(songId) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    const docRef = fbFirestoreModule.doc(db, COLLECTION_NAME, songId);
    await fbFirestoreModule.deleteDoc(docRef);
    return true;
  }

  // Local fallback
  const list = await getAllSongs();
  const filtered = list.filter(s => s.id !== songId);
  localStorage.setItem("thulara_songs", JSON.stringify(filtered));
  return true;
}

/**
 * Batch update displayOrder for manual sorting and arrangement
 */
export async function batchUpdateSongOrder(reorderedSongs) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    const batch = fbFirestoreModule.writeBatch(db);
    reorderedSongs.forEach((song, idx) => {
      const docRef = fbFirestoreModule.doc(db, COLLECTION_NAME, song.id);
      batch.update(docRef, { displayOrder: idx + 1 });
    });
    await batch.commit();
    return true;
  }

  // Local fallback
  const list = await getAllSongs();
  const songMap = new Map(reorderedSongs.map((s, idx) => [s.id, idx + 1]));
  list.forEach(s => {
    if (songMap.has(s.id)) {
      s.displayOrder = songMap.get(s.id);
    }
  });
  list.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  localStorage.setItem("thulara_songs", JSON.stringify(list));
  return true;
}
