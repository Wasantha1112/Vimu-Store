/**
 * DJ THULARA - Authentication Service
 * 
 * Secure Firebase Authentication for administrators.
 * Only authenticated admin accounts can access the Admin Dashboard.
 */

import { initFirebase, isUsingLiveFirebase } from './firebase.js';

let currentUser = null;

/**
 * Log in admin via Firebase Auth or sandbox fallback
 */
export async function loginAdmin(email, password) {
  const { auth, db, fbFirestoreModule, fbAuthModule, isLiveFirebase } = await initFirebase();

  if (isLiveFirebase && auth && fbAuthModule) {
    try {
      const userCredential = await fbAuthModule.signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      const tokenResult = await user.getIdTokenResult();
      let authorized = tokenResult.claims.admin === true ||
        (typeof user.email === "string" && /@djthulara\.com$/i.test(user.email));

      if (!authorized && db && fbFirestoreModule) {
        try {
          const adminRef = fbFirestoreModule.doc(db, "admins", user.uid);
          const adminSnap = await fbFirestoreModule.getDoc(adminRef);
          authorized = adminSnap.exists();
        } catch (err) {
          console.warn("Could not verify administrator document:", err);
        }
      }

      if (!authorized) {
        await fbAuthModule.signOut(auth);
        currentUser = null;
        return {
          success: false,
          error: "This account is not authorized to access the admin dashboard."
        };
      }

      currentUser = user;
      return { success: true, user: currentUser };
    } catch (error) {
      console.error("Firebase auth login error:", error);
      let message = "Invalid email or password.";
      if (error.code === "auth/user-not-found") message = "No administrator found with this email.";
      if (error.code === "auth/wrong-password") message = "Incorrect password.";
      if (error.code === "auth/too-many-requests") message = "Too many failed attempts. Try again later.";
      return { success: false, error: message, code: error.code };
    }
  }

  // Local fallback mode for offline testing/evaluation
  const storedAdminCreds = JSON.parse(localStorage.getItem("thulara_admin_creds") || JSON.stringify({
    email: "admin@djthulara.com",
    password: "admin123"
  }));

  if (email.trim().toLowerCase() === storedAdminCreds.email.toLowerCase() && password === storedAdminCreds.password) {
    currentUser = {
      uid: "admin_local_01",
      email: storedAdminCreds.email,
      displayName: "DJ Thulara Admin"
    };
    sessionStorage.setItem("thulara_admin_session", JSON.stringify(currentUser));
    return { success: true, user: currentUser };
  } else {
    return { 
      success: false, 
      error: "Invalid email or password. (Demo fallback: admin@djthulara.com / admin123)" 
    };
  }
}

/**
 * Log out admin
 */
export async function logoutAdmin() {
  const { auth, fbAuthModule, isLiveFirebase } = await initFirebase();

  if (isLiveFirebase && auth && fbAuthModule) {
    try {
      await fbAuthModule.signOut(auth);
      currentUser = null;
    } catch (err) {
      console.error("Error signing out:", err);
    }
  }

  sessionStorage.removeItem("thulara_admin_session");
  currentUser = null;
  return true;
}

/**
 * Listen to auth state changes
 */
export async function subscribeAuthState(callback) {
  const { auth, fbAuthModule, isLiveFirebase } = await initFirebase();

  if (isLiveFirebase && auth && fbAuthModule) {
    fbAuthModule.onAuthStateChanged(auth, (user) => {
      currentUser = user;
      callback(user);
    });
    return;
  }

  // Local fallback
  const session = sessionStorage.getItem("thulara_admin_session");
  if (session) {
    currentUser = JSON.parse(session);
    callback(currentUser);
  } else {
    currentUser = null;
    callback(null);
  }
}

/**
 * Get current admin user
 */
export function getCurrentAdmin() {
  if (currentUser) return currentUser;
  const session = sessionStorage.getItem("thulara_admin_session");
  if (session) {
    currentUser = JSON.parse(session);
    return currentUser;
  }
  return null;
}

/**
 * Change administrator password
 */
export async function changeAdminPassword(newPassword) {
  const { auth, fbAuthModule, isLiveFirebase } = await initFirebase();

  if (isLiveFirebase && auth && fbAuthModule && auth.currentUser) {
    try {
      await fbAuthModule.updatePassword(auth.currentUser, newPassword);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // Local fallback
  const stored = JSON.parse(localStorage.getItem("thulara_admin_creds") || JSON.stringify({
    email: "admin@djthulara.com",
    password: "admin123"
  }));
  stored.password = newPassword;
  localStorage.setItem("thulara_admin_creds", JSON.stringify(stored));
  return { success: true };
}
