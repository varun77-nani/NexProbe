import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Braces, Check, ChevronRight, CircleCheck, Code2, Eye, FolderClosed, History, Layers3, Send, ShieldCheck, Sparkles, Terminal, Upload, Zap } from 'lucide-react';
import { getHealth } from '../services/api.js';
import { MarketingFooter, MarketingHeader } from '../components/MarketingLayout.jsx';

const features = [
  { icon: Send, title: 'Send requests', text: 'Build precise HTTP requests with full control over methods, headers, parameters, and body content.', label: 'REQUEST BUILDER', color: 'blue' },
  { icon: Eye, title: 'Inspect responses', text: 'View pretty JSON, raw text, and headers with search and copy tools that make the details easy to see.', label: 'RESPONSE VIEWER', color: 'purple' },
  { icon: ShieldCheck, title: 'Secure & private', text: 'Your requests run on your own server. No data leaves your infrastructure or storage.', label: 'BUILT FOR TRUST', color: 'green' },
  { icon: Upload, title: 'Upload files', text: 'Test multipart requests with file uploads using intuitive, straightforward form controls.', label: 'MULTIPART SUPPORT', color: 'orange' },
  { icon: FolderClosed, title: 'Save & organize', text: 'Create collections and folders to organize requests by project, domain, or whatever works for you.', label: 'COLLECTIONS', color: 'purple' },
  { icon: History, title: 'Track history', text: 'Every request is logged. Search and reopen past requests with a single click when you need them.', label: 'REQUEST HISTORY', color: 'blue' },
];

const steps = [
  { number: '01', title: 'Build a request', text: 'Select the HTTP method, enter the URL, add headers and parameters, then write your request body.' },
  { number: '02', title: 'Send it', text: 'Click Send to execute through NexProbe’s secure backend. Monitor progress in real time.' },
  { number: '03', title: 'Understand the response', text: 'Inspect status, headers, and body. Search content, pretty-print JSON, or download the raw response.' },
];

function ApiIllustration() {
  return <div className="marketing-visual" aria-label="Illustration of an API request and response">
    <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
    <div className="visual-float visual-float-top"><span><ShieldCheck size={17} /></span><div><strong>Secure by design</strong><small>Your infrastructure. Your data.</small></div></div>
    <div className="visual-window">
      <div className="visual-window-bar"><div className="visual-dots"><i /><i /><i /></div><span><Braces size={14} /> NexProbe / workspace</span><span className="visual-window-menu">•••</span></div>
      <div className="visual-workspace"><div className="visual-sidebar"><div className="visual-side-title"><Layers3 size={16} /> WORKSPACE</div><span className="selected"><FolderClosed size={15} /> My collection <ChevronRight size={13} /></span><span><i className="visual-method-small">GET</i> Get users</span><span><i className="visual-method-small post">POST</i> Create user</span><span><i className="visual-method-small">GET</i> Get profile</span><div className="visual-sidebar-line" /><span><History size={14} /> History</span></div><div className="visual-main"><div className="visual-tab"><span>GET</span> Get users <i /></div><div className="visual-request"><strong>GET</strong><code>api.example.com/v1/users</code><span><Send size={13} /></span></div><div className="visual-editor-tabs"><b>Params</b><span>Headers</span><span>Body</span><span>Auth</span></div><div className="visual-code"><div><i>1</i><span className="code-punctuation">{'{'}</span></div><div><i>2</i><span><b className="code-key">"status"</b>: <b className="code-string">"success"</b>,</span></div><div><i>3</i><span><b className="code-key">"data"</b>: <span className="code-punctuation">[</span></span></div><div><i>4</i><span>&nbsp;&nbsp;<span className="code-punctuation">{'{'}</span> <b className="code-key">"id"</b>: <b className="code-number">1</b>, <b className="code-key">"name"</b>: <b className="code-string">"Ada"</b> <span className="code-punctuation">{'}'}</span></span></div><div><i>5</i><span><span className="code-punctuation">]</span></span></div><div><i>6</i><span className="code-punctuation">{'}'}</span></div></div><div className="visual-response"><span><i /> 200 OK</span><span>128 ms</span><span>1.2 KB</span></div></div></div>
    </div>
    <div className="visual-float visual-float-bottom"><span><CircleCheck size={18} /></span><div><strong>Looking good!</strong><small>Request completed successfully.</small></div><span className="visual-check"><Check size={14} /></span></div>
  </div>;
}

export default function LandingPage() {
  const [health, setHealth] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    getHealth({ signal: controller.signal }).then((result) => setHealth({ status: result.data.database })).catch((error) => {
      if (controller.signal.aborted) return;
      setHealth({ status: error.response?.data?.data?.database || 'unavailable' });
    });
    return () => controller.abort();
  }, []);

  const connectionLabel = { loading: 'Checking connection...', connected: 'API and database connected', disconnected: 'Database unavailable', connecting: 'Database connecting', unavailable: 'API unavailable' }[health.status] || 'Status unknown';

  return <div className="landing-site"><MarketingHeader /><main>
    <section className="marketing-hero"><div className="marketing-container marketing-hero-grid"><div className="marketing-hero-copy"><div className="marketing-pill"><Sparkles size={15} /><span>THE DEVELOPER’S API WORKSPACE</span><ChevronRight size={14} /></div><h1>Explore.<br />Test. <span>Validate.</span></h1><p>A focused workspace for understanding your APIs. Build requests, inspect responses, and manage collections with confidence.</p><div className="marketing-actions"><Link className="marketing-button" to="/signup">Get started <ArrowRight size={18} /></Link><Link className="marketing-button marketing-button-secondary" to="/signin">Sign in <ArrowUpRight size={17} /></Link></div><div className="marketing-status" role="status"><i className={health.status === 'connected' ? 'connected' : ''} />{connectionLabel}</div></div><ApiIllustration /></div></section>
    <section className="marketing-capabilities"><div className="marketing-container"><span>BUILT FOR THE WAY YOU WORK.</span><div><span><Code2 size={18} /> Developer-first</span><span><Zap size={18} /> Fast by default</span><span><ShieldCheck size={18} /> Private by design</span><span><Terminal size={18} /> Made for APIs</span></div></div></section>
    <section className="marketing-features marketing-container" id="features"><div className="marketing-section-heading"><div><span className="marketing-kicker"><i /> THE TOOLKIT</span><h2>Everything you need.<br /><em>Nothing in your way.</em></h2></div><p>From the first request to the final response, get the clarity and control to build better APIs.</p></div><div className="marketing-feature-grid">{features.map(({ icon: Icon, title, text, label, color }) => <article className="marketing-feature" key={title}><div className={`marketing-feature-icon ${color}`}><Icon size={22} strokeWidth={1.8} /></div><span>{label}</span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
    <section className="marketing-workflow" id="workflow"><div className="marketing-container"><div className="marketing-section-heading"><div><span className="marketing-kicker"><i /> FROM IDEA TO INSIGHT</span><h2>Good APIs start<br /><em>with good questions.</em></h2></div><p>Get from a blank request to a clear answer in three simple steps.</p></div><div className="marketing-step-grid">{steps.map((step) => <article key={step.number}><span>{step.number}<ChevronRight size={18} /></span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div></div></section>
    <section className="marketing-cta marketing-container"><div><span className="marketing-kicker"><i /> READY WHEN YOU ARE</span><h2>Make your next request <em>count.</em></h2><p>Build with confidence. See what’s really going on under the hood.</p></div><Link className="marketing-button" to="/signup">Get started <ArrowRight size={18} /></Link></section>
  </main><MarketingFooter /></div>;
}
