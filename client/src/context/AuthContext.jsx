import { createContext, useContext, useEffect, useState } from 'react';
import { firebaseLogin, getCurrentUser, loginAccount, registerAccount, setAccessToken } from '../services/api.js';
import { firebaseSignOut } from '../services/firebase.js';

const AuthContext = createContext(null);
const tokenKey = 'nexprobe.accessToken';
let storageUnavailable = false;

function getStoredToken() {
  try {
    return sessionStorage.getItem(tokenKey);
  } catch {
    storageUnavailable = true;
    return null;
  }
}

function storeToken(token) {
  try {
    if (token) sessionStorage.setItem(tokenKey, token);
    else sessionStorage.removeItem(tokenKey);
  } catch {
    storageUnavailable = true;
    return false;
  }
  return true;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ user: null, loading: true, error: '', storageWarning: '' });

  async function restore() {
    const token = getStoredToken();
    if (!token) {
      setAccessToken(null);
      setSession({ user: null, loading: false, error: '', storageWarning: storageUnavailable ? 'Browser storage is unavailable; your session may not survive a refresh.' : '' });
      return;
    }
    setSession((current) => ({ ...current, loading: true, error: '' }));
    try {
      const result = await getCurrentUser(token);
      setAccessToken(token);
      setSession({ user: result.data.user, loading: false, error: '', storageWarning: '' });
    } catch (error) {
      if (error.response?.status === 401) {
        setAccessToken(null);
        storeToken(null);
        setSession({ user: null, loading: false, error: '', storageWarning: '' });
      } else {
        setSession({ user: null, loading: false, error: 'Unable to restore your session. Please try again.' });
      }
    }
  }

  useEffect(() => { restore(); }, []);

  async function authenticate(values, register) {
    const result = await (register ? registerAccount(values) : loginAccount(values));
    const { token, user } = result.data;
    setAccessToken(token);
    const stored = storeToken(token);
    setSession({ user, loading: false, error: '', storageWarning: stored ? '' : 'Browser storage is unavailable; your session may not survive a refresh.' });
  }

  async function authenticateFirebase(idToken) {
    const result = await firebaseLogin(idToken);
    const { token, user } = result.data;
    setAccessToken(token);
    const stored = storeToken(token);
    setSession({ user, loading: false, error: '', storageWarning: stored ? '' : 'Browser storage is unavailable; your session may not survive a refresh.' });
  }

  function logout() {
    setAccessToken(null);
    storeToken(null);
    firebaseSignOut().catch(() => console.warn('Firebase sign-out failed; clear your browser session if needed.'));
    setSession({ user: null, loading: false, error: '', storageWarning: '' });
  }

  function updateUser(user) { setSession((current) => ({ ...current, user })); }

  return <AuthContext.Provider value={{ ...session, authenticate, authenticateFirebase, logout, restore, updateUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
