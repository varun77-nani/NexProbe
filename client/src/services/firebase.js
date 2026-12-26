import { getApp, getApps, initializeApp } from '@firebase/app';
import { browserSessionPersistence, createUserWithEmailAndPassword, getAuth, getRedirectResult, GoogleAuthProvider, sendEmailVerification, setPersistence, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, signOut } from '@firebase/auth';

let persistence;
const actionKey = 'nexprobe.firebaseAction';
let googleCredential;

export function firebaseConfigured(env = import.meta.env || {}) {
  return ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID'].every((key) => typeof env[key] === 'string' && Boolean(env[key].trim()));
}

export function firebaseConfigurationMessage() {
  return 'Google sign-in is not configured for this deployment. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN and VITE_FIREBASE_PROJECT_ID in the frontend environment, then redeploy.';
}

function firebaseAuth() {
  if (!firebaseConfigured()) throw new Error(firebaseConfigurationMessage());
  const app = getApps().find((item) => item.name === 'nexprobe') || initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY.trim(),
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN.trim(),
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID.trim(),
  }, 'nexprobe');
  const auth = getAuth(getApp(app.name));
  if (!persistence) persistence = setPersistence(auth, browserSessionPersistence);
  return auth;
}

function googleProvider() {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export async function firebaseGoogleToken(action = 'login') {
  const auth = firebaseAuth();
  googleCredential = null;
  try {
    sessionStorage.setItem(actionKey, action);
    const result = await signInWithPopup(auth, googleProvider());
    googleCredential = GoogleAuthProvider.credentialFromResult(result)?.idToken || null;
    sessionStorage.removeItem(actionKey);
    return result.user.getIdToken(true);
  } catch (error) {
    if (error.code !== 'auth/popup-blocked' && error.code !== 'auth/cancelled-popup-request' && error.code !== 'auth/network-request-failed') {
      sessionStorage.removeItem(actionKey);
      throw error;
    }
    await signInWithRedirect(auth, googleProvider());
    return null;
  }
}

export async function firebaseGoogleRedirectToken(action = 'login') {
  if (!firebaseConfigured() || sessionStorage.getItem(actionKey) !== action) return null;
  const auth = firebaseAuth();
  const result = await getRedirectResult(auth);
  if (!result) return null;
  googleCredential = GoogleAuthProvider.credentialFromResult(result)?.idToken || null;
  sessionStorage.removeItem(actionKey);
  return result.user.getIdToken(true);
}

export function getGoogleCredential() {
  return googleCredential;
}

export async function firebaseEmailToken(email, password, register = false) {
  const auth = firebaseAuth();
  await persistence;
  const result = register ? await createUserWithEmailAndPassword(auth, email, password) : await signInWithEmailAndPassword(auth, email, password);
  if (!result.user.emailVerified) {
    if (register) await sendEmailVerification(result.user);
    throw new Error(register ? 'Account created. Verify your email using the link Firebase sent, then sign in again.' : 'Verify your Firebase email before continuing. Check your inbox for the verification link.');
  }
  return result.user.getIdToken(true);
}

export async function firebaseSignOut() {
  if (!firebaseConfigured()) return;
  googleCredential = null;
  const auth = firebaseAuth();
  await persistence;
  await signOut(auth);
}

export function firebaseErrorMessage(error, hostname = typeof window === 'undefined' ? '' : window.location.hostname) {
  const messages = {
    'auth/popup-closed-by-user': 'The Google sign-in window was closed.',
    'auth/popup-blocked': 'Allow pop-ups to sign in with Google.',
    'auth/invalid-credential': 'The Firebase email or password is incorrect.',
    'auth/email-already-in-use': 'This Firebase email is already in use. Sign in with it instead.',
    'auth/weak-password': 'Choose a stronger Firebase password.',
    'auth/too-many-requests': 'Too many Firebase attempts. Please try again later.',
    'auth/operation-not-allowed': 'Enable this provider in your Firebase Authentication settings.',
    'auth/unauthorized-domain': `Add ${hostname ? `"${hostname}"` : 'this website domain'} to Firebase Console → Authentication → Settings → Authorized domains, then try again.`,
    'auth/network-request-failed': 'Firebase could not connect. Check your connection and try again.',
    'auth/invalid-api-key': 'The Firebase web API key is invalid. Check the client configuration.',
    'auth/configuration-not-found': 'Firebase Authentication is not enabled for this project.',
  };
  return messages[error.code] || error.message || 'Firebase authentication failed.';
}
