import { Link } from 'react-router-dom';
import NexProbeMark from './NexProbeMark.jsx';

export default function Brand({ compact = false }) {
  return (
    <Link className="brand" to="/" aria-label="NexProbe home" title="NexProbe">
      <div className="brand-icon">
        <NexProbeMark />
      </div>
      {!compact && <span>NexProbe</span>}
    </Link>
  );
}

