import { useEffect, useState } from 'react';
import { Eye, EyeOff, LogOut, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiErrorMessage, disableTwoFactor, enableTwoFactor, setupTwoFactor } from '../services/api.js';
import ThemeToggle from '../components/ThemeToggle.jsx';

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [setup, setSetup] = useState(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState([]);
  const [disabling, setDisabling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setQr('');
    if (setup) import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(setup.otpauthUrl, { width: 200, margin: 2 }))
      .then((value) => { if (active) setQr(value); })
      .catch(() => { if (active) setError('Could not display the QR code. Use the setup key instead.'); });
    return () => { active = false; };
  }, [setup]);

  async function start(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await setupTwoFactor(user.hasPassword === false ? undefined : password);
      setSetup(result.data);
      setPassword('');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  async function enable(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await enableTwoFactor(code);
      updateUser(result.data.user);
      setRecovery(result.data.recoveryCodes);
      setSetup(null);
      setCode('');
      setMessage('Two-factor authentication is enabled.');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  async function disable(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await disableTwoFactor(code);
      updateUser(result.data.user);
      setCode('');
      setDisabling(false);
      setRecovery([]);
      setMessage('Two-factor authentication is disabled.');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  function cancel() {
    setSetup(null);
    setDisabling(false);
    setCode('');
    setError('');
  }

  return <div className="page settings-page">
    <header className="settings-page-heading"><span className="section-eyebrow">YOUR ACCOUNT</span><h1>Settings</h1><p>Manage your account and security.</p></header>
    <section className="settings-card settings-session"><div className="settings-title"><LogOut size={23} aria-hidden="true" /><div><span className="security-eyebrow">Session management</span><h2>Current browser session</h2><p>Signed in as {user.email}. Your session is restored when you refresh this tab and ends when the access token expires.</p></div></div><p className="firebase-note">Signing out clears access from this browser tab. It does not delete saved requests or collections. Other browser tabs or devices are not affected.</p><button type="button" className="btn" onClick={() => { logout(); navigate('/signin', { replace: true }); }}>Sign out of this browser</button></section>
    <section className="settings-card settings-appearance"><div className="settings-title"><div><span className="security-eyebrow">Appearance</span><h2>Theme</h2><p>Choose light, dark, or automatically follow your device.</p></div><ThemeToggle showSystem /></div></section>
    <section className="settings-card">
      <div className="settings-title"><ShieldCheck size={23} aria-hidden="true" /><div><span className="security-eyebrow">Account</span><h2>Security</h2><p>Protect your NexProbe account with two-factor authentication.</p></div></div>
      <p className="security-status">{user.twoFactorEnabled ? 'Authenticator enabled' : 'Setup required'}</p>
      <h3>{user.twoFactorEnabled ? 'Authenticator is enabled' : 'Authenticator is optional'}</h3>
      <p className="firebase-note">Use Google Authenticator or another authenticator app to add a second sign-in verification step.</p>

      {!user.twoFactorEnabled && !setup && <form onSubmit={start}>
        {user.hasPassword !== false && <div className="form-field"><label htmlFor="security-password">Current password</label><div className="password-control"><input id="security-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>}
        <button className="btn primary security-submit" disabled={busy}>{busy ? 'Please wait...' : 'Set up authenticator'}</button>
      </form>}

      {setup && <form onSubmit={enable}>
        <p className="firebase-note">Scan this QR code in your authenticator app, or enter the setup key manually. Then enter the 6-digit code to finish setup.</p>
        {qr && <img className="security-qr" src={qr} width="200" height="200" alt="Authenticator setup QR code" />}
        <p className="firebase-note">Setup key: <code>{setup.secret}</code></p>
        <div className="form-field"><label htmlFor="setup-code">Authenticator code</label><input id="setup-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value)} required /></div>
        <div className="security-actions"><button className="btn primary" disabled={busy}>{busy ? 'Please wait...' : 'Enable authenticator'}</button><button type="button" className="btn" onClick={cancel} disabled={busy}>Cancel</button></div>
      </form>}

      {recovery.length > 0 && <div className="security-recovery"><h3>Save your recovery codes</h3><p className="firebase-note">Keep these somewhere safe. Each code can be used once if you lose access to your authenticator. They will not be shown again.</p><ul>{recovery.map((value) => <li key={value}><code>{value}</code></li>)}</ul></div>}

      {user.twoFactorEnabled && !disabling && <button className="btn" onClick={() => { setDisabling(true); setMessage(''); }}>Disable authenticator</button>}
      {disabling && <form onSubmit={disable}><p className="firebase-note">Enter an authenticator or recovery code to turn off two-factor authentication.</p><div className="form-field"><label htmlFor="disable-code">Authenticator or recovery code</label><input id="disable-code" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} required /></div><div className="security-actions"><button className="btn primary" disabled={busy}>{busy ? 'Please wait...' : 'Disable authenticator'}</button><button type="button" className="btn" onClick={cancel} disabled={busy}>Cancel</button></div></form>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="security-message" role="status">{message}</p>}
    </section>
  </div>;
}
