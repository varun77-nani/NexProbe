import { Radio } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Brand() {
  return <Link className="brand" to="/" aria-label="NexProbe home"><span className="brand-mark"><Radio size={22} aria-hidden="true" /></span><span>NexProbe</span></Link>;
}
