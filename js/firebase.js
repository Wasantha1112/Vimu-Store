/**
 * DJ THULARA - Firebase Initialization & Data Abstraction Layer
 * 
 * Seamlessly connects to Firebase Firestore and Auth when configured,
 * and provides a local persistence fallback during local development/evaluation
 * so every single feature (CRUD, filtering, ordering, admin) works immediately out-of-the-box.
 */

import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

let app = null;
let auth = null;
let db = null;
let isLiveFirebase = false;

// Dynamic imports for Firebase SDK modules
let fbAppModule = null;
let fbAuthModule = null;
let fbFirestoreModule = null;
let firebaseInitialization = null;

export function initFirebase() {
  if (!firebaseInitialization) {
    firebaseInitialization = initializeFirebase();
  }
  return firebaseInitialization;
}

async function initializeFirebase() {
  if (isLiveFirebase && db && auth) {
    return { app, auth, db, isLiveFirebase, fbFirestoreModule, fbAuthModule };
  }

  if (isFirebaseConfigured()) {
    try {
      fbAppModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
      fbAuthModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
      fbFirestoreModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

      app = fbAppModule.initializeApp(firebaseConfig);
      auth = fbAuthModule.getAuth(app);
      db = fbFirestoreModule.getFirestore(app);
      isLiveFirebase = true;
      initLocalData();
      console.log("%c[DJ THULARA] Firebase successfully connected to project: " + firebaseConfig.projectId, "color: #3B82F6; font-weight: bold;");
      return { app, auth, db, isLiveFirebase, fbFirestoreModule, fbAuthModule };
    } catch (err) {
      console.warn("[DJ THULARA] Could not connect to live Firebase, switching to Local Storage sandbox mode:", err);
      isLiveFirebase = false;
    }
  } else {
    console.info("%c[DJ THULARA] Using Local Sandbox Mode. Insert your Firebase credentials into js/firebase-config.js to connect to Cloud Firestore.", "color: #94A3B8;");
    isLiveFirebase = false;
  }

  // Local fallback persistence layer
  initLocalData();
  return { app: null, auth: null, db: null, isLiveFirebase: false };
}

export function isUsingLiveFirebase() {
  return isLiveFirebase;
}

export { fbFirestoreModule, fbAuthModule };

/**
 * Local Data Sandbox Initializer (Initial demo songs, categories, and settings)
 */
const DEFAULT_CATEGORIES = [
  {
    id: "cat_choka",
    name: "Choka",
    description: "High energy Caribbean Choka & Baila club remix collection",
    imageUrl: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80",
    active: true,
    displayOrder: 1
  },
  {
    id: "cat_punjabi",
    name: "Punjabi",
    description: "Bhangra & Punjabi club bangers with hard-hitting basslines",
    imageUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&auto=format&fit=crop&q=80",
    active: true,
    displayOrder: 2
  },
  {
    id: "cat_house",
    name: "House",
    description: "Deep, Tech & Afro House festival dancefloor anthems",
    imageUrl: "https://images.unsplash.com/photo-1571266028243-3716f02d2d2e?w=600&auto=format&fit=crop&q=80",
    active: true,
    displayOrder: 3
  },
  {
    id: "cat_indian",
    name: "Indian",
    description: "South Indian, Tamil & Kollywood high bass party mixes",
    imageUrl: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&auto=format&fit=crop&q=80",
    active: true,
    displayOrder: 4
  },
  {
    id: "cat_hindi",
    name: "Hindi",
    description: "Bollywood party hits, retro mashups & romantic club versions",
    imageUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80",
    active: true,
    displayOrder: 5
  },
  {
    id: "cat_other",
    name: "Other",
    description: "Special bootlegs, transitions, EDM drops & intro edits",
    imageUrl: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=600&auto=format&fit=crop&q=80",
    active: true,
    displayOrder: 6
  }
];

const DEFAULT_SONGS = [
  {
    id: "song_1",
    name: "Choka Anthem 2026 (Extended Club Mix)",
    bpm: 128,
    categoryId: "cat_choka",
    categoryName: "Choka",
    price: 350,
    status: "published",
    featured: true,
    displayOrder: 1,
    createdAt: new Date("2026-01-10T10:00:00Z").toISOString()
  },
  {
    id: "song_2",
    name: "Moris Choka VIP Bass Boost Remix",
    bpm: 130,
    categoryId: "cat_choka",
    categoryName: "Choka",
    price: 300,
    status: "published",
    featured: true,
    displayOrder: 2,
    createdAt: new Date("2026-01-12T11:00:00Z").toISOString()
  },
  {
    id: "song_3",
    name: "Caribbean Choka Night (DJ Thulara Redrum)",
    bpm: 125,
    categoryId: "cat_choka",
    categoryName: "Choka",
    price: 400,
    status: "published",
    featured: false,
    displayOrder: 3,
    createdAt: new Date("2026-01-15T12:00:00Z").toISOString()
  },
  {
    id: "song_4",
    name: "Punjabi MC - Mundian (DJ Thulara Festival Hype)",
    bpm: 105,
    categoryId: "cat_punjabi",
    categoryName: "Punjabi",
    price: 350,
    status: "published",
    featured: true,
    displayOrder: 4,
    createdAt: new Date("2026-01-18T14:00:00Z").toISOString()
  },
  {
    id: "song_5",
    name: "Daku Banger (Hard Bass Dholki Edit)",
    bpm: 102,
    categoryId: "cat_punjabi",
    categoryName: "Punjabi",
    price: 300,
    status: "published",
    featured: false,
    displayOrder: 5,
    createdAt: new Date("2026-01-20T16:00:00Z").toISOString()
  },
  {
    id: "song_6",
    name: "Sidhu Moosewala Tribute Club Smash",
    bpm: 98,
    categoryId: "cat_punjabi",
    categoryName: "Punjabi",
    price: 450,
    status: "published",
    featured: true,
    displayOrder: 6,
    createdAt: new Date("2026-01-22T09:00:00Z").toISOString()
  },
  {
    id: "song_7",
    name: "Midnight Groove (Afro Tech House Mix)",
    bpm: 124,
    categoryId: "cat_house",
    categoryName: "House",
    price: 400,
    status: "published",
    featured: true,
    displayOrder: 7,
    createdAt: new Date("2026-01-25T15:30:00Z").toISOString()
  },
  {
    id: "song_8",
    name: "Rhythm of Colombo (Deep Tech VIP)",
    bpm: 126,
    categoryId: "cat_house",
    categoryName: "House",
    price: 350,
    status: "published",
    featured: false,
    displayOrder: 8,
    createdAt: new Date("2026-01-28T18:00:00Z").toISOString()
  },
  {
    id: "song_9",
    name: "Vaathi Coming (Electro Kuthu Power Remix)",
    bpm: 132,
    categoryId: "cat_indian",
    categoryName: "Indian",
    price: 300,
    status: "published",
    featured: true,
    displayOrder: 9,
    createdAt: new Date("2026-02-01T20:00:00Z").toISOString()
  },
  {
    id: "song_10",
    name: "Aaluma Doluma (Street Carnatic Festival Drop)",
    bpm: 135,
    categoryId: "cat_indian",
    categoryName: "Indian",
    price: 350,
    status: "published",
    featured: false,
    displayOrder: 10,
    createdAt: new Date("2026-02-04T12:00:00Z").toISOString()
  },
  {
    id: "song_11",
    name: "Tum Hi Ho (Slap House & Vocal Chop VIP)",
    bpm: 125,
    categoryId: "cat_hindi",
    categoryName: "Hindi",
    price: 400,
    status: "published",
    featured: true,
    displayOrder: 11,
    createdAt: new Date("2026-02-08T17:00:00Z").toISOString()
  },
  {
    id: "song_12",
    name: "Kesariya (Acoustic to Peak-Time Peak Drop)",
    bpm: 128,
    categoryId: "cat_hindi",
    categoryName: "Hindi",
    price: 350,
    status: "published",
    featured: false,
    displayOrder: 12,
    createdAt: new Date("2026-02-10T19:00:00Z").toISOString()
  },
  {
    id: "song_13",
    name: "90s Retro Mega Mashup (10-Track Mega Party Pack)",
    bpm: 128,
    categoryId: "cat_other",
    categoryName: "Other",
    price: 600,
    status: "published",
    featured: true,
    displayOrder: 13,
    createdAt: new Date("2026-02-15T11:00:00Z").toISOString()
  },
  {
    id: "song_14",
    name: "Festival Horns & Countdown 2026 DJ Tool",
    bpm: 130,
    categoryId: "cat_other",
    categoryName: "Other",
    price: 250,
    status: "published",
    featured: false,
    displayOrder: 14,
    createdAt: new Date("2026-02-18T14:00:00Z").toISOString()
  }
];

const DEFAULT_SETTINGS = {
  general: {
    websiteName: "DJ THULARA",
    djName: "DJ THULARA",
    tagline: "Exclusive Club Remixes & DJ Music Store",
    currency: "Rs.",
    maintenanceMode: false
  },
  branding: {
    siteName: "DJ THULARA",
    navLogo: "",
    footerLogo: "",
    useSameLogo: false
  },
  hero: {
    heading: "WELCOME TO DJ THULARA MUSIC STORE",
    description: "Discover the latest DJ remixes, Choka, Punjabi, House, Indian and more. Explore the music collection, choose your favorite tracks and order easily through WhatsApp.",
    primaryBtnText: "Explore Music Store",
    secondaryBtnText: "Contact Me"
  },
  about: {
    heading: "About DJ THULARA",
    bio: "DJ THULARA is a renowned music producer and DJ specializing in high-energy party remixes, Choka baila beats, Punjabi anthems, and modern club edits. With over 8+ years behind the decks and inside production studios, every track is crafted with punchy 320kbps acoustics, harmonic mixing, and dancefloor-tested breakdowns.",
    experienceYears: "8+",
    specialties: "Choka Club Mixes, Punjabi Mashups, Festival EDM Edits, South Indian Kuthu, Afro House",
    profileImage: "https://images.unsplash.com/photo-1571266028243-3716f02d2d2e?w=800&auto=format&fit=crop&q=80"
  },
  contact: {
    whatsappNumber: "+94771234567",
    email: "djthulara.official@gmail.com",
    facebookUrl: "https://facebook.com/djthulara",
    youtubeUrl: "https://youtube.com/@djthulara",
    instagramUrl: "https://instagram.com/djthulara",
    tiktokUrl: "https://tiktok.com/@djthulara"
  },
  footer: {
    description: "The official premium DJ music store for DJ THULARA. High-quality DJ tracks, exclusive club edits, and prompt delivery via WhatsApp.",
    copyright: "© 2026 DJ THULARA. All Rights Reserved."
  },
  appearance: {
    primaryColor: "#2563EB",
    electricBlue: "#3B82F6",
    bgDark: "#080D18",
    bgSecondary: "#111827",
    bgCard: "#151F32"
  },
  seo: {
    metaTitle: "DJ THULARA | Premium DJ Music Store & Exclusive Club Remixes",
    metaDescription: "Browse and order exclusive DJ remixes by DJ THULARA. Choka, Punjabi, House, Indian and Hindi tracks with instant WhatsApp ordering.",
    keywords: "DJ Thulara, DJ remixes, Choka remix, Punjabi remix, House music, Sri Lankan DJ, Club edits"
  },
  samplesPopup: {
    text: "Samples Here",
    url: "https://youtube.com/@djthulara"
  }
};

const DEFAULT_ORDERS = [
  {
    id: "ord_001",
    customerName: "Kavindu Perera",
    whatsappNumber: "+94719876543",
    songs: [
      { name: "Choka Anthem 2026 (Extended Club Mix)", price: 350 },
      { name: "Moris Choka VIP Bass Boost Remix", price: 300 }
    ],
    totalSongs: 2,
    totalPrice: 650,
    paymentStatus: "Paid",
    deliveryStatus: "Completed",
    orderDate: new Date("2026-02-14T10:30:00Z").toISOString(),
    adminNotes: "Sent Google Drive link via WhatsApp"
  },
  {
    id: "ord_002",
    customerName: "Sahan Fernando",
    whatsappNumber: "+94774567890",
    songs: [
      { name: "Punjabi MC - Mundian (DJ Thulara Festival Hype)", price: 350 },
      { name: "Sidhu Moosewala Tribute Club Smash", price: 450 },
      { name: "Tum Hi Ho (Slap House & Vocal Chop VIP)", price: 400 }
    ],
    totalSongs: 3,
    totalPrice: 1200,
    paymentStatus: "Paid",
    deliveryStatus: "Sent",
    orderDate: new Date("2026-02-16T15:20:00Z").toISOString(),
    adminNotes: "Bank transfer received"
  }
];

const DEFAULT_MESSAGES = [
  {
    id: "msg_001",
    name: "Arjun Sharma",
    email: "arjun.sharma@example.com",
    subject: "Private Wedding Gig & Custom DJ Set",
    message: "Hi DJ Thulara, I love your Punjabi and Hindi remixes! Are you available for a private wedding event next month? Looking forward to hearing from you.",
    read: false,
    createdAt: new Date("2026-02-19T08:15:00Z").toISOString()
  }
];

export function initLocalData() {
  if (!localStorage.getItem("thulara_categories")) {
    localStorage.setItem("thulara_categories", JSON.stringify(DEFAULT_CATEGORIES));
  }
  if (!localStorage.getItem("thulara_songs")) {
    localStorage.setItem("thulara_songs", JSON.stringify(DEFAULT_SONGS));
  }
  if (!localStorage.getItem("thulara_settings")) {
    localStorage.setItem("thulara_settings", JSON.stringify(DEFAULT_SETTINGS));
  }
  if (!localStorage.getItem("thulara_orders")) {
    localStorage.setItem("thulara_orders", JSON.stringify(DEFAULT_ORDERS));
  }
  if (!localStorage.getItem("thulara_messages")) {
    localStorage.setItem("thulara_messages", JSON.stringify(DEFAULT_MESSAGES));
  }
}

export function resetLocalData() {
  localStorage.setItem("thulara_categories", JSON.stringify(DEFAULT_CATEGORIES));
  localStorage.setItem("thulara_songs", JSON.stringify(DEFAULT_SONGS));
  localStorage.setItem("thulara_settings", JSON.stringify(DEFAULT_SETTINGS));
  localStorage.setItem("thulara_orders", JSON.stringify(DEFAULT_ORDERS));
  localStorage.setItem("thulara_messages", JSON.stringify(DEFAULT_MESSAGES));
}

export { DEFAULT_CATEGORIES, DEFAULT_SONGS, DEFAULT_SETTINGS, DEFAULT_ORDERS, DEFAULT_MESSAGES };
