/**
 * DJ THULARA - Contact Messages Service
 *
 * Reads and manages contact inquiries in Firestore or local sandbox storage.
 */

import { initFirebase } from './firebase.js';

const COLLECTION_NAME = "messages";
const STORAGE_KEY = "thulara_messages";

export async function getAllMessages() {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    try {
      const q = fbFirestoreModule.query(
        fbFirestoreModule.collection(db, COLLECTION_NAME),
        fbFirestoreModule.orderBy("createdAt", "desc")
      );
      const snapshot = await fbFirestoreModule.getDocs(q);
      return snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() }));
    } catch (err) {
      console.error("Firestore getAllMessages error:", err);
      throw err;
    }
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];

  try {
    const messages = JSON.parse(raw);
    return Array.isArray(messages)
      ? messages.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [];
  } catch (err) {
    console.warn("Invalid thulara_messages local data:", err);
    return [];
  }
}

export async function setMessageRead(messageId, read) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    await fbFirestoreModule.updateDoc(
      fbFirestoreModule.doc(db, COLLECTION_NAME, messageId),
      { read }
    );
    return;
  }

  const messages = await getAllMessages();
  const message = messages.find(item => item.id === messageId);
  if (!message) throw new Error("Contact message not found");
  message.read = read;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
}

export async function deleteMessage(messageId) {
  const { db, isLiveFirebase, fbFirestoreModule } = await initFirebase();

  if (isLiveFirebase && db && fbFirestoreModule) {
    await fbFirestoreModule.deleteDoc(
      fbFirestoreModule.doc(db, COLLECTION_NAME, messageId)
    );
    return;
  }

  const messages = await getAllMessages();
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(messages.filter(message => message.id !== messageId))
  );
}
