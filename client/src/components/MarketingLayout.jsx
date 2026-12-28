import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Brand from './Brand.jsx';
import { openCookiePreferences } from '../utils/cookieConsent.js';
import ThemeToggle from './ThemeToggle.jsx';

export function MarketingHeader() {
  const { pathname } = useLocation();
  const section = (id) => pathname === '/' ? `#${id}` : `/#${id}`;
  return <header className="marketing-header" id="top"><div className="marketing-container marketing-nav"><Brand /><nav aria-label="Main navigation"><Link to="/about">About</Link><a href={section('workflow')}>How it works</a><Link to="/documentation">Documentation</Link><Link to="/contact">Contact us</Link></nav><div className="marketing-account"><ThemeToggle showSystem /><Link className="marketing-signin" to="/signin">Sign in</Link><Link className="marketing-button marketing-button-small" to="/signup">Get started <ArrowUpRight size={15} aria-hidden="true" /></Link></div></div></header>;
}

export function MarketingFooter() {
  const { pathname } = useLocation();
  const section = (id) => pathname === '/' ? `#${id}` : `/#${id}`;
  return <footer className="marketing-footer"><div className="marketing-container"><div className="marketing-footer-main"><div><Brand /><p>Better APIs start with better questions.</p></div><div className="marketing-footer-links"><div><strong>Product</strong><Link to="/about">About NexProbe</Link><a href={section('features')}>Features</a><a href={section('workflow')}>How it works</a><Link to="/documentation">Website documentation</Link><Link to="/testing-documentation">Testing documentation</Link></div><div><strong>Account</strong><Link to="/signin">Sign in</Link><Link to="/signup">Create account</Link><Link to="/about#session-management">Session management</Link><Link to="/contact">Contact us</Link></div><div><strong>Legal</strong><Link to="/privacy-policy">Privacy Policy</Link><Link to="/cookie-policy">Cookie Policy</Link><Link to="/terms-and-conditions">Terms and Conditions</Link><button type="button" className="cookie-footer-button" onClick={openCookiePreferences}>Cookie preferences</button></div></div></div><div className="marketing-footer-bottom"><span>© 2026 NexProbe. API testing reimagined.</span><a href="#top">Back to top <ArrowUpRight size={14} aria-hidden="true" /></a></div></div></footer>;
}
