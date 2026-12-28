import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Code2, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '../components/MarketingLayout.jsx';

const sections = [
  { id: 'about', title: 'Built for developers', text: 'NexProbe helps you understand how an API behaves. Compose HTTP requests, inspect responses, organize collections, and repeat tests without juggling tools. Only test systems you own or are authorized to access.' },
  { id: 'how-it-works', title: 'How it works', text: 'Create an account or sign in, then explicitly accept the current Terms & Conditions and Privacy Policy when prompted. Open Workspace, select a method, enter a URL, add any headers or body, and send your request. Inspect the status, timing, headers and body, then save useful requests to a collection.' },
  { id: 'session-management', title: 'Session management', text: 'Your sign-in is stored in this browser tab and restored after refresh. The access token expires automatically; sign in again when it expires. Use Sign out to clear this browser session, or visit Settings to see your current session. Signing out does not delete your account, saved requests or collections.' },
  { id: 'security', title: 'Security and privacy', text: 'Optional authenticator-app two-factor authentication adds another sign-in step. Essential browser storage is used for sign-in and preferences; optional analytics are not currently enabled. Read the Privacy Policy and Cookie Policy to learn what is stored and how to manage it.' },
];

export default function InfoPage() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
    else window.scrollTo?.(0, 0);
  }, [hash]);
  return <div className="landing-site legal-site"><MarketingHeader /><main className="marketing-container legal-main"><Link className="legal-back" to="/"><ArrowLeft size={16} /> Back to NexProbe</Link><div className="legal-heading"><span className="marketing-kicker"><i /> MEET YOUR API WORKSPACE</span><h1>About NexProbe</h1><p>Explore. Test. Validate. NexProbe brings request building, response inspection, and API organization into one focused workspace.</p></div><div className="legal-layout"><aside><div><ShieldCheck size={21} /><strong>Explore NexProbe.</strong><p>Find out how the platform works.</p></div><nav aria-label="About NexProbe"><Link to="/about">About NexProbe</Link><Link to="/contact">Contact us</Link><Link to="/terms-and-conditions">Terms and Conditions</Link></nav></aside><article>{sections.map((section, index) => <section id={section.id} key={section.id}><span>0{index + 1}</span><div><h2>{section.title}</h2><p>{section.text}</p></div></section>)}<section><span><Code2 size={20} /></span><div><h2>Ready to try it?</h2><p><Link className="documentation-link" to="/workspace">Open your workspace <ArrowRight size={15} /></Link></p></div></section></article></div></main><MarketingFooter /></div>;
}
