import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Mail } from 'lucide-react';
import ContactLinks from '../components/ContactLinks.jsx';
import { MarketingFooter, MarketingHeader } from '../components/MarketingLayout.jsx';
import { validateContact } from '../utils/contact.js';
import { apiErrorMessage, sendContact } from '../services/api.js';

export default function ContactPage() {
  const [values, setValues] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);

  function update(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFeedback('');
    setSendError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    setFeedback('');
    setSendError('');
    const next = validateContact(values);
    setErrors(next);
    if (Object.keys(next).length) return;
    setSending(true);
    try {
      await sendContact(values);
      setValues({ name: '', email: '', message: '' });
      setFeedback('Your message was submitted. Thank you for contacting us.');
    } catch (error) {
      setSendError(apiErrorMessage(error, 'Unable to send your message. Please try again.'));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="landing-site contact-site">
      <MarketingHeader showAccount={false} />
      <main className="marketing-container contact-main">
        <Link className="legal-back" to="/"><ArrowLeft size={16} /> Back to NexProbe</Link>
        <section className="contact-panel" aria-labelledby="contact-title">
          <div className="contact-intro">
            <span className="marketing-kicker"><i /> CONTACT</span>
            <h1 id="contact-title">Get in touch</h1>
            <p>Have a question or feedback about NexProbe? Send us a message or contact the team directly by email or phone.</p>
            <div className="contact-emails"><ContactLinks showPhones /></div>
            <p className="contact-note"><Mail size={16} aria-hidden="true" /> No sign-in is required.</p>
          </div>
          <form className="contact-form" onSubmit={submit} noValidate>
            <div className="contact-fields">
              <div className="form-field"><label htmlFor="contact-name">Name</label><input id="contact-name" name="name" autoComplete="name" placeholder="Your name" value={values.name} onChange={update} disabled={sending} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'contact-name-error' : undefined} />{errors.name && <span className="form-error" id="contact-name-error">{errors.name}</span>}</div>
              <div className="form-field"><label htmlFor="contact-email">Email</label><input id="contact-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={values.email} onChange={update} disabled={sending} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'contact-email-error' : undefined} />{errors.email && <span className="form-error" id="contact-email-error">{errors.email}</span>}</div>
            </div>
            <div className="form-field"><label htmlFor="contact-message">Message</label><textarea id="contact-message" name="message" rows="6" placeholder="Write your message..." value={values.message} onChange={update} disabled={sending} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : undefined} />{errors.message && <span className="form-error" id="contact-message-error">{errors.message}</span>}</div>
            <div className="contact-form-footer"><p>Please don’t include passwords or API keys.</p><button className="marketing-button" type="submit" disabled={sending}>{sending ? 'Sending...' : 'Send Message'} <ArrowUpRight size={16} aria-hidden="true" /></button></div>
            {feedback && <p className="contact-feedback" role="status">{feedback}</p>}
            {sendError && <p className="contact-feedback form-error" role="alert">{sendError}</p>}
          </form>
        </section>
      </main>
      <MarketingFooter showAccount={false} />
    </div>
  );
}
