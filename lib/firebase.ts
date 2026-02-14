import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: (import.meta as any).env.VITE_FIREBASE_API_KEY || "AIzaSyBs2BWlMhIaxPMCKU6x8MD_tdeu6-2N1fQ", // Fallback for local dev if .env missing
  authDomain: "moderntfg-c3562.firebaseapp.com",
  projectId: "moderntfg-c3562",
  storageBucket: "moderntfg-c3562.firebasestorage.app",
  messagingSenderId: "387554799467",
  appId: "1:387554799467:web:bc529a63407781f10f662e",
  databaseURL: "https://moderntfg-c3562-default-rtdb.firebaseio.com"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const rtdb = getDatabase(app, "https://moderntfg-c3562-default-rtdb.firebaseio.com");

auth.languageCode = 'ru';