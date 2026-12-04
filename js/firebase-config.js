/**
 * DJ THULARA - Firebase Configuration
 * 
 * Instructions:
 * 1. Go to Firebase Console (https://console.firebase.google.com/)
 * 2. Create a new project or select an existing project.
 * 3. Add a Web App to your project.
 * 4. Copy the `firebaseConfig` object and replace the values below.
 * 5. Enable Authentication (Email/Password) in Firebase Console.
 * 6. Create a Cloud Firestore database in production mode.
 * 7. Deploy the provided `firestore.rules`.
 */

export const firebaseConfig = {
  apiKey: "AIzaSyBQzAdfIg_zKb3i3FJyrh-SMDcBbTc9UXo",
  authDomain: "vimuremixstore.firebaseapp.com",
  projectId: "vimuremixstore",
  storageBucket: "vimuremixstore.firebasestorage.app",
  messagingSenderId: "655208578410",
  appId: "1:655208578410:web:aec11ba3d203ccbd5bb913"
};

/**
 * Checks if real Firebase credentials have been supplied by the user.
 * Returns false if still using the template placeholders.
 */
export function isFirebaseConfigured() {
  return (
    firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== "YOUR_API_KEY_HERE" &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== "dj-thulara-store"
  );
}
