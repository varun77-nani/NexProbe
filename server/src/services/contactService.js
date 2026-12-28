import { HttpError } from '../utils/httpError.js';

const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export function validateContact(values) {
  const errors = {};
  const name = typeof values?.name === 'string' ? values.name.trim() : '';
  const email = typeof values?.email === 'string' ? values.email.trim() : '';
  const message = typeof values?.message === 'string' ? values.message.trim() : '';
  if (name.length < 2 || name.length > 80) errors.name = 'Enter a name between 2 and 80 characters.';
  if (email.length > 254 || !emailPattern.test(email)) errors.email = 'Enter a valid email address.';
  if (message.length < 10 || message.length > 2000) errors.message = 'Enter a message between 10 and 2,000 characters.';
  if (Object.keys(errors).length) throw new HttpError(422, 'Please check your details.', errors);
  return { name, email, message };
}

export function createContactService({ env = process.env, fetchEmail = fetch } = {}) {
  return {
    async send(values) {
      const { name, email, message } = validateContact(values);
      const apiKey = env.RESEND_API_KEY?.trim();
      const from = (env.CONTACT_FROM || '').trim();
      const recipients = (env.CONTACT_TO || '').split(',').map((item) => item.trim()).filter(Boolean);
      if (!apiKey || !emailPattern.test(from) || !recipients.length || recipients.length > 50 ||
          recipients.some((item) => !emailPattern.test(item))) {
        throw new HttpError(503, 'Contact messaging is not configured. Please contact the team directly.');
      }

      try {
        const result = await fetchEmail('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from, to: recipients, reply_to: email,
            subject: 'NexProbe contact message',
            text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
          }),
          signal: AbortSignal.timeout(20000),
        });
        if (!result.ok) {
          console.error('Contact email provider rejected the request.', { status: result.status });
          throw new HttpError(503, 'Unable to send your message. Please try again later or contact the team directly.');
        }
      } catch (error) {
        if (error instanceof HttpError) throw error;
        console.error('Contact email delivery failed.', { name: error?.name });
        throw new HttpError(503, 'Unable to send your message. Please try again later or contact the team directly.');
      }
    },
  };
}
