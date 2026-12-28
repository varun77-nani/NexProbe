export const contactRecipients = ['anumarivarun@gmail.com', 'dheerajkotla7@gmail.com'];

export function validateContact(values) {
  const errors = {};
  if (typeof values.name !== 'string' || values.name.trim().length < 2 || values.name.trim().length > 80) errors.name = 'Enter a name between 2 and 80 characters.';
  if (typeof values.email !== 'string' || values.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  if (typeof values.message !== 'string' || values.message.trim().length < 10 || values.message.trim().length > 2000) errors.message = 'Enter a message between 10 and 2,000 characters.';
  return errors;
}

export function contactMailto(values) {
  const subject = `NexProbe contact from ${values.name.trim()}`;
  const body = `Name: ${values.name.trim()}\nEmail: ${values.email.trim()}\n\n${values.message.trim()}`;
  return `mailto:${contactRecipients.join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
