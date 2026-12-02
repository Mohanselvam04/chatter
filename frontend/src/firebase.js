import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBfxXLZ27h-bTm_KbBJV6lD7MpIYkMWRf4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'student-lib-fcbfb.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'student-lib-fcbfb',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'student-lib-fcbfb.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '989459228735',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:989459228735:web:80c89d8e0750f006e9308a',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-1KBVQ83XXC'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
