import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Brand from '../components/Brand.jsx';
import { apiErrorMessage, forgotPassword, resetPassword } from '../services/api.js';

export default function PasswordPage({ reset = false }) {
  const [search] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (reset && password !== confirmation) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const result = reset ? await resetPassword(search.get('token'), password) : await forgotPassword(email);
      setMessage(result.data.message);
    } catch (failure) { setError(apiErrorMessage(failure)); } finally { setBusy(false); }
  }

  return <main className="auth-layout"><section className="auth-card"><div className="auth-brand"><Brand /></div><h1>{reset ? 'Reset password' : 'Forgot password?'}</h1><p className="description">{reset ? 'Choose a new password for your account.' : 'Enter your email to receive a password reset link.'}</p><form onSubmit={submit}>{reset ? <><label className="form-field">New password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} /></label><label className="form-field">Confirm password<input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label></> : <label className="form-field">Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>}{error && <p className="form-error" role="alert">{error}</p>}{message && <p role="status" className="firebase-note">{message}</p>}<button className="btn primary auth-submit" disabled={busy}>{busy ? 'Please wait...' : reset ? 'Reset password' : 'Send reset link'}</button></form>{!reset && <p className="firebase-note">If the email does not arrive, check your spam folder and confirm you used the email associated with your account. The hosted service may take up to a minute to wake up.</p>}<div className="auth-switch"><Link to="/signin">Back to sign in</Link></div></section></main>;
}
