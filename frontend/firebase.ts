import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyC8q1ANfh7C1A4cG7zaz7K-WzHCkkG-_t0",
  authDomain: "extensions-android-vscode.firebaseapp.com",
  projectId: "extensions-android-vscode",
  storageBucket: "extensions-android-vscode.firebasestorage.app",
  messagingSenderId: "570297580180",
  appId: "1:570297580180:web:0df461552ce9b63f2cd281",
  measurementId: "G-BFW926GDFP"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
export default app;