export const contacts = [
  { name: 'Varun', email: 'anumarivarun@gmail.com', phone: '8008880442' },
  { name: 'Dheeraj', email: 'dheerajkotla7@gmail.com', phone: '8143778284' },
];
export const contactEmails = contacts.map(({ email }) => email);

export default function ContactLinks({ showPhones = false }) {
  return <>{contacts.map(({ name, email, phone }, index) => <span key={email}>{showPhones ? <><strong>{name}</strong><a href={`mailto:${email}`}>{email}</a><a href={`tel:+91${phone}`}>{phone}</a></> : <>{index > 0 && ', '}<a href={`mailto:${email}`}>{email}</a></>}</span>)}</>;
}
