import { Radar } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Brand({ compact = false }) {
  return (
    <Link className="brand" to="/" aria-label="NexProbe home" title="NexProbe">
      <div className="brand-icon">
        <Radar size={18} aria-hidden="true" />
      </div>
      {!compact && <span>NexProbe</span>}
    </Link>
  );
}

