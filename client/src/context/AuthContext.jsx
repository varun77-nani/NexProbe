import { createContext, useContext, useEffect, useState } from 'react';
import { acceptPolicies, api, firebaseLogin, getCurrentUser, loginAccount, registerAccount, setAccessToken, verifyTwoFactor } from '../services/api.js';
import { firebaseSignOut } from '../services/firebase.js';
import { isExpiredSession } from '../utils/session.js';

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
      const status = error.response?.status;
      if (status === 401 || status === 403) {
        setAccessToken(null);
        storeToken(null);
        setSession({ user: null, loading: false, error: '', storageWarning: '' });
      } else {
        setAccessToken(token);
        setSession({ user: null, loading: false, error: status === 503 ? 'The NexProbe database is temporarily unavailable. Please try again shortly.' : 'Unable to restore your session. Check your connection and try again.', storageWarning: '' });
      }
    }
  }

  useEffect(() => { restore(); }, []);

  useEffect(() => {
    const interceptor = api.interceptors.response.use((response) => response, (error) => {
      if (isExpiredSession(error)) {
        setAccessToken(null);
        storeToken(null);
        setSession((current) => current.user ? { user: null, loading: false, error: '', storageWarning: '' } : current);
      }
      if (['POLICY_ACCEPTANCE_REQUIRED', 'POLICY_VERSION_CHANGED'].includes(error.response?.data?.code) && error.response.data.policy) {
        const policy = error.response.data.policy;
        setSession((current) => current.user ? { ...current, user: { ...current.user, policy } } : current);
      }
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  function acceptSession(result) {
    const { token, user } = result.data;
    if (!token) return result.data;
    setAccessToken(token);
    const stored = storeToken(token);
    setSession({ user, loading: false, error: '', storageWarning: stored ? '' : 'Browser storage is unavailable; your session may not survive a refresh.' });
    return result.data;
  }

  async function authenticate(values, register) {
    return acceptSession(await (register ? registerAccount(values) : loginAccount(values)));
  }

  async function authenticateFirebase(idToken) {
    return acceptSession(await firebaseLogin(idToken));
  }

  async function authenticateTwoFactor(challenge, code) {
    return acceptSession(await verifyTwoFactor(challenge, code));
  }

  function logout() {
    setAccessToken(null);
    storeToken(null);
    firebaseSignOut().catch(() => console.warn('Firebase sign-out failed; clear your browser session if needed.'));
    setSession({ user: null, loading: false, error: '', storageWarning: '' });
  }

  function updateUser(user) { setSession((current) => ({ ...current, user })); }

  async function acceptCurrentPolicies(version) {
    const result = await acceptPolicies(version);
    updateUser(result.data.user);
    return result.data.user;
  }

  return <AuthContext.Provider value={{ ...session, authenticate, authenticateFirebase, authenticateTwoFactor, acceptCurrentPolicies, logout, restore, updateUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
