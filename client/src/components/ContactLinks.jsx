export const contactEmails = ['anumarivarun@gmail.com', 'dheerajkotla7@gmail.com'];

export default function ContactLinks() {
  return <>{contactEmails.map((email, index) => <span key={email}>{index > 0 && ', '}<a href={`mailto:${email}`}>{email}</a></span>)}</>;
}
