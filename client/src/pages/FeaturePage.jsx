import { FolderOpen, History, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';

const features = {
  workspace: { title: 'API workspace', icon: Radio, description: 'Build and send HTTP requests, configure authentication and inspect responses.', phase: 'Phase 5' },
  collections: { title: 'Collections', icon: FolderOpen, description: 'Organize saved API requests into collections and folders.', phase: 'Phase 7' },
  history: { title: 'Request history', icon: History, description: 'Review previously executed requests and reopen them when you need them.', phase: 'Phase 8' },
};

export default function FeaturePage({ feature }) {
  const { title, icon: Icon, description, phase } = features[feature];
  return <section className="feature-page"><div className="empty-icon"><Icon size={28} aria-hidden="true" /></div><p className="eyebrow">{phase}</p><h1>{title}</h1><p>{description}</p><p className="feature-note">This feature is planned for {phase} and is not available yet.</p><Link className="button primary" to="/dashboard">Back to dashboard</Link></section>;
}
