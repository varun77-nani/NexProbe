import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '../components/MarketingLayout.jsx';
import { openCookiePreferences } from '../utils/cookieConsent.js';

const policies = {
  'privacy-policy': {
    title: 'Privacy Policy',
    intro: 'How NexProbe handles information when you visit our website or use the platform.',
    sections: [
      ['Information we collect', 'We may collect account details such as your name and email address, information you choose to submit, and technical data such as browser type, device information, and basic usage or diagnostic logs. NexProbe may also process the requests and collections you choose to save.'],
      ['How we use information', 'We use information to provide and secure the service, manage your account, respond to support requests, troubleshoot problems, and improve the platform. We do not sell personal information.'],
      ['Sharing and service providers', 'Information may be shared with providers that help operate the platform, when required by law, or to protect our users and service. Your API requests are sent to the endpoints you choose; review those services’ privacy practices separately.'],
      ['Retention and security', 'We retain information only as needed for the purposes described here or to meet applicable legal obligations. We use reasonable safeguards, but no online service can guarantee absolute security.'],
      ['Your choices and rights', 'Depending on your location, you may have rights to access, correct, delete, or request a copy of your personal information. Contact us to request assistance. You can also manage browser cookies through your browser settings.'],
      ['Children and changes', 'NexProbe is not directed to children under 13. We may update this policy as the service changes; the date above indicates when it was last updated.'],
    ],
  },
  'cookie-policy': {
    title: 'Cookie Policy',
    intro: 'What cookies and similar browser technologies do, and how you can manage them.',
    sections: [
      ['What are cookies?', 'Cookies are small pieces of information stored in your browser. Similar technologies, such as local or session storage, may also be used to remember settings or maintain an authenticated session.'],
      ['Essential technologies', 'We use essential browser storage to support core features, such as keeping you signed in and remembering interface preferences. These technologies are necessary for the service to work as expected.'],
      ['Optional technologies', 'If optional analytics or advertising technologies are introduced, we will explain their purpose and request consent where required. This policy does not imply that optional technologies are currently enabled.'],
      ['Third-party services', 'Services you choose to use, such as a sign-in provider, may set their own cookies according to their policies. Review those providers’ notices for information about their practices.'],
      ['Managing your preferences', 'You can remove cookies and site data through your browser settings. Blocking essential storage may prevent sign-in or other features from working. Browser controls vary by device and browser.'],
      ['Updates and questions', 'We may update this policy from time to time. The date above shows the latest revision. Contact us if you have questions about browser storage or cookies.'],
    ],
  },
  'terms-and-conditions': {
    title: 'Terms and Conditions',
    intro: 'The basic rules for using NexProbe and the services available through it.',
    sections: [
      ['Acceptance and eligibility', 'By accessing or using NexProbe, you agree to these terms and applicable laws. You must be at least 13 years old and able to enter into a binding agreement, or have appropriate permission from a parent or guardian.'],
      ['Your account', 'Provide accurate account information and keep your sign-in credentials secure. You are responsible for activity under your account and for notifying us if you suspect unauthorized access.'],
      ['Acceptable use', 'Use NexProbe lawfully and only test systems you own or are authorized to access. Do not disrupt services, attempt to bypass security controls, send unlawful content, or use the platform to compromise third-party systems.'],
      ['Your content and permissions', 'You retain ownership of content you provide. You grant us only the permissions needed to operate and support the service. You are responsible for ensuring that you have the rights to use any content or credentials you submit.'],
      ['Availability and limitations', 'The service is provided as available and may change or be interrupted. To the extent permitted by law, NexProbe is provided without warranties, and liability is limited as allowed by applicable law. Nothing here excludes rights that cannot legally be waived.'],
      ['Termination and changes', 'We may suspend access for misuse or where required by law. We may update these terms or the service; material changes will be communicated as appropriate. Contact us with any questions about these terms.'],
    ],
  },
};

export default function LegalPage({ type }) {
  const policy = policies[type];
  useEffect(() => { window.scrollTo?.(0, 0); }, [type]);
  return <div className="landing-site legal-site"><MarketingHeader /><main className="marketing-container legal-main"><Link className="legal-back" to="/"><ArrowLeft size={16} /> Back to NexProbe</Link><div className="legal-heading"><span className="marketing-kicker"><i /> THE IMPORTANT DETAILS</span><h1>{policy.title}</h1><p>{policy.intro}</p><span>Last updated: December 26, 2026 · NexProbe</span></div><div className="legal-layout"><aside><div><ShieldCheck size={21} /><strong>Clear by design.</strong><p>Read the details that matter to you.</p></div><nav aria-label="Legal policies"><Link to="/privacy-policy" aria-current={type === 'privacy-policy' ? 'page' : undefined}>Privacy Policy</Link><Link to="/cookie-policy" aria-current={type === 'cookie-policy' ? 'page' : undefined}>Cookie Policy</Link><Link to="/terms-and-conditions" aria-current={type === 'terms-and-conditions' ? 'page' : undefined}>Terms and Conditions</Link>{type !== 'terms-and-conditions' && <button type="button" className="cookie-footer-button" onClick={openCookiePreferences}>Cookie preferences</button>}</nav></aside><article>{policy.sections.map(([title, text], index) => <section key={title}><span>0{index + 1}</span><div><h2>{title}</h2><p>{text}</p></div></section>)}<section className="legal-contact"><span><ArrowUpRight size={20} /></span><div><h2>Questions or requests?</h2><p>Contact: <a href="mailto:anumarivarun@gmail.com">anumarivarun@gmail.com</a>, <a href="mailto:dheerajkotla7@gmail.com">dheerajkotla7@gmail.com</a>.</p></div></section></article></div></main><MarketingFooter /></div>;
}
