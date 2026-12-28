import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiErrorMessage } from '../services/api.js';
import { policyCanAccept } from '../utils/policy.js';
import ThemeToggle from './ThemeToggle.jsx';

export default function PolicyModal({ policy }) {
  const { acceptCurrentPolicies, logout } = useAuth();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null);
  const checkbox = useRef(null);

  useEffect(() => { checkbox.current?.focus(); }, []);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  function trap(event) {
    if (event.key !== 'Tab') return;
    const items = [...dialog.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled)')];
    const first = items[0];
    const last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }

  async function accept() {
    if (!policyCanAccept(checked, busy, policy.requiredVersion)) return;
    setBusy(true);
    setError('');
    try { await acceptCurrentPolicies(policy.requiredVersion); }
    catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <div className="modal-overlay policy-overlay"><section ref={dialog} className="modal-dialog policy-dialog" role="dialog" aria-modal="true" aria-labelledby="policy-title" aria-describedby="policy-subtitle" onKeyDown={trap}>
    <div className="policy-header"><div className="policy-icon"><ShieldCheck size={26} aria-hidden="true" /></div><ThemeToggle showSystem /></div>
    <h2 id="policy-title">Welcome to NexProbe</h2>
    <p id="policy-subtitle">Before you get started, please review and accept our Terms &amp; Conditions and Privacy Policy.</p>
    <div className="policy-content"><p>These policies explain how NexProbe works, what we expect from users, and how your information is handled. Please review both documents before continuing.</p><div><a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a><a href="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</a></div><p>Opening a policy does not accept it. You can return here and choose whether to continue.</p></div>
    <label className="policy-checkbox"><input ref={checkbox} type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} /><span>I have read and agree to the Terms &amp; Conditions and Privacy Policy.</span></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="btn" disabled={busy} onClick={logout}>Decline</button><button type="button" className="btn primary" disabled={!policyCanAccept(checked, busy, policy.requiredVersion)} onClick={accept}>{busy ? 'Saving...' : 'I Agree and Continue'}</button></div>
  </section></div>;
}
