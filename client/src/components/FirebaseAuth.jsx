import { useEffect, useState } from 'react';
import { firebaseConfigured, firebaseConfigurationMessage, firebaseEmailToken, firebaseErrorMessage, firebaseGoogleRedirectToken, firebaseGoogleToken } from '../services/firebase.js';
import { apiErrorMessage } from '../services/api.js';

export default function FirebaseAuth({ onToken, link = false, register = false, showUnavailable = false, googleOnly = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showEmail, setShowEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(() => !firebaseConfigured() && (googleOnly || showUnavailable) ? firebaseConfigurationMessage() : '');

  function showError(error) {
    const text = error.request ? apiErrorMessage(error) : firebaseErrorMessage(error);
    setMessage(text);
  }

  useEffect(() => {
    if (!firebaseConfigured()) return;
    firebaseGoogleRedirectToken(link ? 'link' : 'login').then((token) => { if (token) return onToken(token); }).catch(showError);
  }, []);

  if (!firebaseConfigured() && !googleOnly) return showUnavailable ? <p className="firebase-note">{message}</p> : null;

  async function submit(provider) {
    setBusy(true);
    setMessage('');
    try {
      const token = provider === 'google' ? await firebaseGoogleToken(link ? 'link' : 'login') : await firebaseEmailToken(email, password, register);
      if (token) await onToken(token);
    } catch (error) {
      showError(error);
    } finally { setBusy(false); }
  }

  return <div className="firebase-auth"><button className="btn firebase-google" disabled={busy} onClick={() => submit('google')}><span aria-hidden="true">G</span>{link ? 'Connect Google' : 'Continue with Google'}</button>{!googleOnly && <button className="btn" disabled={busy} onClick={() => setShowEmail(!showEmail)}>{showEmail ? 'Hide Firebase email' : link ? 'Connect with Firebase email' : 'Use Firebase email instead'}</button>}{showEmail && !googleOnly && <form onSubmit={(event) => { event.preventDefault(); submit('email'); }}><label className="form-field">Firebase email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label className="form-field">Firebase password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required /></label><button className="btn primary" disabled={busy}>{link ? 'Connect Firebase email' : register ? 'Create Firebase account' : 'Sign in with Firebase'}</button></form>}{message && <p role="status" className="firebase-note">{message}</p>}</div>;
}
