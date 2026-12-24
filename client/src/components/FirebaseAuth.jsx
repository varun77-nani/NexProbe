import { useState } from 'react';
import { firebaseConfigured, firebaseEmailToken, firebaseErrorMessage, firebaseGoogleToken } from '../services/firebase.js';
import { apiErrorMessage } from '../services/api.js';

export default function FirebaseAuth({ onToken, link = false, register = false, showUnavailable = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showEmail, setShowEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!firebaseConfigured()) return showUnavailable ? <p className="firebase-note">Firebase is not configured. Add the Firebase web settings to enable Google and Firebase email sign-in.</p> : null;

  async function submit(provider) {
    setBusy(true);
    setMessage('');
    try {
      const token = provider === 'google' ? await firebaseGoogleToken() : await firebaseEmailToken(email, password, register);
      await onToken(token);
    } catch (error) {
      setMessage(error.response ? apiErrorMessage(error) : firebaseErrorMessage(error));
    } finally { setBusy(false); }
  }

  return <div className="firebase-auth"><button className="btn firebase-google" disabled={busy} onClick={() => submit('google')}><span aria-hidden="true">G</span>{link ? 'Connect Google' : 'Continue with Google'}</button><button className="btn" disabled={busy} onClick={() => setShowEmail(!showEmail)}>{showEmail ? 'Hide Firebase email' : link ? 'Connect with Firebase email' : 'Use Firebase email instead'}</button>{showEmail && <form onSubmit={(event) => { event.preventDefault(); submit('email'); }}><label className="form-field">Firebase email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label className="form-field">Firebase password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required /></label><button className="btn primary" disabled={busy}>{link ? 'Connect Firebase email' : register ? 'Create Firebase account' : 'Sign in with Firebase'}</button></form>}{message && <p role="status" className="firebase-note">{message}</p>}</div>;
}
