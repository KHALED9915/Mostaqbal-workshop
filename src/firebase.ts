import { initializeApp } from "firebase/app";
import { initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Configuration from firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyAEPNFhxct1CBSImx-T-IYqrxEJvEIQND8",
  authDomain: "gen-lang-client-0618658373.firebaseapp.com",
  projectId: "gen-lang-client-0618658373",
  storageBucket: "gen-lang-client-0618658373.firebasestorage.app",
  messagingSenderId: "974112161621",
  appId: "1:974112161621:web:7285101c1bd6df22b3b9dc"
};

const app = initializeApp(firebaseConfig);

const DATABASE_ID = "ai-studio-mostaqbalarchive-07bdf094-5991-4fb5-88de-41d717c31453";

// Named AI Studio database. Long polling is more reliable behind proxies / published hosts.
const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    ignoreUndefinedProperties: true
  },
  DATABASE_ID
);

const storage = getStorage(app);

export { db, storage };
