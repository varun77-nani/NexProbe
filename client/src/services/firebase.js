import { getApp, getApps, initializeApp } from '@firebase/app';
import { browserSessionPersistence, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, sendEmailVerification, setPersistence, signInWithEmailAndPassword, signInWithPopup, signOut } from '@firebase/auth';

export function firebaseConfigured(env = import.meta.env || {}) {
  return Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_AUTH_DOMAIN && env.VITE_FIREBASE_PROJECT_ID);
}

async function firebaseAuth() {
  if (!firebaseConfigured()) throw new Error('Firebase is not configured. Add the Firebase web settings to the client environment.');
  const app = getApps().find((item) => item.name === 'nexprobe') || initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  }, 'nexprobe');
  const auth = getAuth(getApp(app.name));
  await setPersistence(auth, browserSessionPersistence);
  return auth;
}

export async function firebaseGoogleToken() {
  const auth = await firebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user.getIdToken(true);
}

export async function firebaseEmailToken(email, password, register = false) {
  const auth = await firebaseAuth();
  const result = register ? await createUserWithEmailAndPassword(auth, email, password) : await signInWithEmailAndPassword(auth, email, password);
  if (!result.user.emailVerified) {
    if (register) await sendEmailVerification(result.user);
    throw new Error(register ? 'Account created. Verify your email using the link Firebase sent, then sign in again.' : 'Verify your Firebase email before continuing. Check your inbox for the verification link.');
  }
  return result.user.getIdToken(true);
}

export async function firebaseSignOut() {
  if (!firebaseConfigured()) return;
  const auth = await firebaseAuth();
  await signOut(auth);
}

export function firebaseErrorMessage(error) {
  const messages = {
    'auth/popup-closed-by-user': 'The Google sign-in window was closed.',
    'auth/popup-blocked': 'Allow pop-ups to sign in with Google.',
    'auth/invalid-credential': 'The Firebase email or password is incorrect.',
    'auth/email-already-in-use': 'This Firebase email is already in use. Sign in with it instead.',
    'auth/weak-password': 'Choose a stronger Firebase password.',
    'auth/too-many-requests': 'Too many Firebase attempts. Please try again later.',
    'auth/operation-not-allowed': 'Enable this provider in your Firebase Authentication settings.',
    'auth/unauthorized-domain': 'Add this website domain to Firebase Authentication authorized domains.',
  };
  return messages[error.code] || error.message || 'Firebase authentication failed.';
}
