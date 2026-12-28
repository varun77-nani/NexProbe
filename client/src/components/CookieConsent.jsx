import { useEffect, useRef, useState } from 'react';
import { Cookie } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { cookiePreferencesEvent, readCookieConsent, saveCookieConsent } from '../utils/cookieConsent.js';
import { policyRequired } from '../utils/policy.js';
import ThemeToggle from './ThemeToggle.jsx';

export default function CookieConsent() {
  const { user } = useAuth();
  const [consent, setConsent] = useState(readCookieConsent);
  const [open, setOpen] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const dialog = useRef(null);
  const first = useRef(null);

  useEffect(() => {
    function preferences() { setAnalytics(Boolean(readCookieConsent()?.analytics)); setOpen(true); }
    window.addEventListener(cookiePreferencesEvent, preferences);
    return () => window.removeEventListener(cookiePreferencesEvent, preferences);
  }, []);

  useEffect(() => {
    if (!open || policyRequired(user)) return;
    first.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open, user?.policy?.accepted]);

  if (policyRequired(user)) return null;

  function save(value) {
    setConsent(saveCookieConsent(value));
    setOpen(false);
  }

  function trap(event) {
    if (event.key === 'Escape') { setOpen(false); return; }
    if (event.key !== 'Tab') return;
    const items = [...dialog.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled)')];
    if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1)?.focus(); }
    else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0]?.focus(); }
  }

  if (open) return <div className="modal-overlay cookie-overlay" onClick={() => setOpen(false)}><section ref={dialog} className="modal-dialog cookie-dialog" role="dialog" aria-modal="true" aria-labelledby="cookie-title" onClick={(event) => event.stopPropagation()} onKeyDown={trap}><div className="cookie-title"><Cookie size={23} aria-hidden="true" /><h2 id="cookie-title">Cookie preferences</h2><ThemeToggle showSystem /></div><p>Choose what you allow. Essential storage is required for sign-in and security. Optional analytics are currently not enabled. Account terms are accepted separately.</p><div className="cookie-option"><div><strong>Essential</strong><p>Required for account access and core functionality.</p></div><span>Always on</span></div><label className="cookie-option"><div><strong>Optional analytics</strong><p>Allow analytics if we introduce them in the future.</p></div><input ref={first} type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} /></label><div className="cookie-links"><Link to="/cookie-policy" onClick={() => setOpen(false)}>Cookie Policy</Link><Link to="/privacy-policy" onClick={() => setOpen(false)}>Privacy Policy</Link></div><div className="modal-actions"><button className="btn" onClick={() => save(false)}>Essential only</button><button className="btn primary" onClick={() => save(analytics)}>Save preferences</button></div></section></div>;

  if (consent) return null;
  return <aside className="cookie-banner" aria-label="Cookie consent"><div className="cookie-title"><Cookie size={22} aria-hidden="true" /><strong>We value your privacy</strong><ThemeToggle /></div><p>We use essential storage to keep NexProbe working. You can choose whether to allow optional analytics. Read our <Link to="/cookie-policy">Cookie Policy</Link> and <Link to="/privacy-policy">Privacy Policy</Link>.</p><div className="cookie-actions"><button className="btn" onClick={() => { setAnalytics(false); setOpen(true); }}>Manage preferences</button><button className="btn primary" onClick={() => save(true)}>I Agree and Continue</button></div></aside>;
}
