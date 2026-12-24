export default function NexProbeMark({ className = '', decorative = true }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden={decorative ? 'true' : undefined} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : 'NexProbe symbol'}>
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="2" opacity=".45" />
      <circle cx="24" cy="24" r="15" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" opacity=".7" />
      <path d="M17 30V18l14 12V18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="36" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}
