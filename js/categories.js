/**
 * DJ THULARA - Categories Service
 * 
 * Handles CRUD operations for categories in Firestore and Local Storage.
 */

import { initFirebase, isUsingLiveFirebase } from './firebase.js';

const COLLECTION_NAME = "categories";

/**
 * Fetch all active categories (for public store and home page)
 */
export async function getActiveCategories() {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    try {
      const q = fbFirestoreModule.query(
        fbFirestoreModule.collection(db, COLLECTION_NAME),
        fbFirestoreModule.where("active", "==", true),
        fbFirestoreModule.orderBy("displayOrder", "asc")
      );
      const snapshot = await fbFirestoreModule.getDocs(q);
      const list = [];
      snapshot.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      return list;
    } catch (err) {
      console.error("Firestore getActiveCategories error:", err);
      throw err;
    }
  }

  // Local fallback
  const raw = localStorage.getItem("thulara_categories");
  let list = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch (err) {
      console.warn("Invalid thulara_categories local data; resetting to an empty list:", err);
    }
  }
  return list
    .filter(c => c.active !== false)
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
}

/**
 * Fetch all categories (including inactive, for Admin Dashboard)
 */
export async function getAllCategories() {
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
      console.error("Firestore getAllCategories error:", err);
      throw err;
    }
  }

  // Local fallback
  const raw = localStorage.getItem("thulara_categories");
  let list = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch (err) {
      console.warn("Invalid thulara_categories local data; resetting to an empty list:", err);
    }
  }
  return list.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
}

/**
 * Get category by ID
 */
export async function getCategoryById(categoryId) {
  const categories = await getAllCategories();
  return categories.find(c => c.id === categoryId) || null;
}

/**
 * Add a new category
 */
export async function addCategory(categoryData) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  const newCategory = {
    name: categoryData.name.trim(),
    description: categoryData.description || "",
    imageUrl: categoryData.imageUrl || "",
    active: categoryData.active !== undefined ? categoryData.active : true,
    displayOrder: Number(categoryData.displayOrder) || 1,
    createdAt: new Date().toISOString()
  };

  if (isLiveFirebase && db && fbFirestoreModule) {
    const docRef = await fbFirestoreModule.addDoc(
      fbFirestoreModule.collection(db, COLLECTION_NAME),
      {
        ...newCategory,
        createdAt: fbFirestoreModule.serverTimestamp()
      }
    );
    return { id: docRef.id, ...newCategory };
  }

  // Local fallback
  const list = await getAllCategories();
  const id = "cat_" + Date.now();
  const created = { id, ...newCategory };
  list.push(created);
  localStorage.setItem("thulara_categories", JSON.stringify(list));
  return created;
}

/**
 * Update an existing category
 */
export async function updateCategory(categoryId, categoryData) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  const updateData = {
    name: categoryData.name.trim(),
    description: categoryData.description || "",
    imageUrl: categoryData.imageUrl || "",
    active: categoryData.active !== undefined ? categoryData.active : true,
    displayOrder: Number(categoryData.displayOrder) || 1
  };

  if (isLiveFirebase && db && fbFirestoreModule) {
    const docRef = fbFirestoreModule.doc(db, COLLECTION_NAME, categoryId);
    await fbFirestoreModule.updateDoc(docRef, updateData);
    return { id: categoryId, ...updateData };
  }

  // Local fallback
  const list = await getAllCategories();
  const idx = list.findIndex(c => c.id === categoryId);
  if (idx > -1) {
    list[idx] = { ...list[idx], ...updateData };
    localStorage.setItem("thulara_categories", JSON.stringify(list));
    return list[idx];
  }
  throw new Error("Category not found");
}

/**
 * Delete a category
 */
export async function deleteCategory(categoryId) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    const docRef = fbFirestoreModule.doc(db, COLLECTION_NAME, categoryId);
    await fbFirestoreModule.deleteDoc(docRef);
    return true;
  }

  // Local fallback
  const list = await getAllCategories();
  const filtered = list.filter(c => c.id !== categoryId);
  localStorage.setItem("thulara_categories", JSON.stringify(filtered));
  return true;
}
