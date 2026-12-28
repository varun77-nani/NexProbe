import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Code2, FlaskConical, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '../components/MarketingLayout.jsx';

const pages = {
  about: {
    title: 'About NexProbe', kicker: 'MEET YOUR API WORKSPACE', icon: ShieldCheck,
    intro: 'Explore. Test. Validate. NexProbe brings request building, response inspection, and API organization into one focused workspace.',
    sections: [
      { id: 'about', title: 'Built for developers', text: 'NexProbe helps you understand how an API behaves. Compose HTTP requests, inspect responses, organize collections, and repeat tests without juggling tools. Only test systems you own or are authorized to access.' },
      { id: 'how-it-works', title: 'How it works', text: 'Create an account or sign in, then explicitly accept the current Terms & Conditions and Privacy Policy when prompted. Open Workspace, select a method, enter a URL, add any headers or body, and send your request. Inspect the status, timing, headers and body, then save useful requests to a collection.' },
      { id: 'session-management', title: 'Session management', text: 'Your sign-in is stored in this browser tab and restored after refresh. The access token expires automatically; sign in again when it expires. Use Sign out to clear this browser session, or visit Settings to see your current session. Signing out does not delete your account, saved requests or collections.' },
      { id: 'security', title: 'Security and privacy', text: 'Optional authenticator-app two-factor authentication adds another sign-in step. Essential browser storage is used for sign-in and preferences; optional analytics are not currently enabled. Read the Privacy Policy and Cookie Policy to learn what is stored and how to manage it.' },
    ],
  },
  documentation: {
    title: 'Website documentation', kicker: 'THE NEXPROBE GUIDE', icon: BookOpen,
    intro: 'A practical guide to getting around NexProbe and making the most of your API workspace.',
    sections: [
      { id: 'getting-started', title: 'Getting started', text: 'Create an account or sign in with email or Google if configured. Accept the current policies when asked; your choice is recorded for your account. The dashboard gives you an overview, and Workspace is where you build and send requests.' },
      { id: 'requests', title: 'Requests and responses', text: 'Choose an HTTP method and enter an absolute URL. Configure query parameters, headers, authentication and a body when needed. Send the request to see the response status, timing, size, headers and body. The response viewer supports formatted JSON and XML, raw text, search and downloads.' },
      { id: 'collections', title: 'Collections and history', text: 'Save requests to collections and organize them with folders. Collections support importing and exporting Postman v2.1 files and generated documentation. History lets you search, filter and reopen earlier requests in a new workspace tab.' },
      { id: 'environments', title: 'Environments and variables', text: 'Create development, testing or production environments in Environments. Use {{VARIABLE_NAME}} placeholders in requests and select an environment in Workspace to substitute its values. Keep secrets out of shared collections and use only endpoints you are authorized to access.' },
      { id: 'appearance', title: 'Theme and accessibility', text: 'Use the theme control in the header, cookie or policy popup, or Settings to switch between light and dark. Select System to automatically follow your device’s appearance. Your choice is remembered in this browser; the interface also respects reduced-motion preferences.' },
      { id: 'sessions', title: 'Session management', text: 'Sessions are stored per browser tab and are restored after refresh. Sign out from the sidebar or Settings to end the current browser session. If your access token expires, sign in again. For additional protection, enable an authenticator in Settings.' },
    ],
  },
  testing: {
    title: 'Testing documentation', kicker: 'VERIFY WHAT YOUR API DOES', icon: FlaskConical,
    intro: 'Turn a request into a repeatable check using assertions, scripts, and bounded performance runs.',
    sections: [
      { id: 'assertions', title: 'Response assertions', text: 'In Workspace, open the Tests tab and add a response assertion. Choose status, header, JSON path or text; set an operator and an expected value. Send the request and open Tests in the response viewer to see individual pass or fail results.' },
      { id: 'scripts', title: 'JavaScript tests', text: 'Write isolated JavaScript tests in the same Tests tab. Scripts run with a limited execution environment; they are not a replacement for a full test runner. The example below checks the HTTP status, and the response viewer displays the result after the request is sent.', code: 'pm.test("status is OK", () => {\n  pm.expect(pm.response.code).to.equal(200);\n});' },
      { id: 'formats', title: 'JSON and XML', text: 'Choose JSON or XML in the request body editor and use Format / validate to check syntax before sending. JSON responses can be formatted and searched; XML responses can also be formatted when valid. Use raw view if the response is not valid markup or JSON.' },
      { id: 'performance', title: 'Performance testing', text: 'Open Performance in Workspace, choose iterations and concurrency, and run against an endpoint you own or are authorized to test. NexProbe runs a bounded set of requests and reports timing and status results. Start with small values and increase only when it is safe for your service.' },
      { id: 'troubleshooting', title: 'Troubleshooting', text: 'Check the URL, HTTP method, authentication, headers and selected environment if a request fails. Private and reserved network addresses are blocked for safety. A timeout or 5 MB response-size limit can stop execution; inspect the displayed error and retry only when appropriate.' },
    ],
  },
};

export default function InfoPage({ type }) {
  const page = pages[type];
  const { hash } = useLocation();
  const Icon = page.icon;
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
    else window.scrollTo?.(0, 0);
  }, [type, hash]);
  return <div className="landing-site legal-site"><MarketingHeader /><main className="marketing-container legal-main"><Link className="legal-back" to="/"><ArrowLeft size={16} /> Back to NexProbe</Link><div className="legal-heading"><span className="marketing-kicker"><i /> {page.kicker}</span><h1>{page.title}</h1><p>{page.intro}</p></div><div className="legal-layout"><aside><div><Icon size={21} /><strong>Explore the guide.</strong><p>Find what you need, then try it in your workspace.</p></div><nav aria-label="Documentation"><Link to="/about">About NexProbe</Link><Link to="/documentation">Website documentation</Link><Link to="/testing-documentation">Testing documentation</Link><Link to="/terms-and-conditions">Terms and Conditions</Link></nav></aside><article>{page.sections.map((section, index) => <section id={section.id} key={section.id}><span>0{index + 1}</span><div><h2>{section.title}</h2><p>{section.text}</p>{section.code && <pre className="documentation-code"><code>{section.code}</code></pre>}</div></section>)}<section><span><Code2 size={20} /></span><div><h2>Ready to try it?</h2><p><Link className="documentation-link" to="/workspace">Open your workspace <ArrowRight size={15} /></Link></p></div></section></article></div></main><MarketingFooter /></div>;
}
