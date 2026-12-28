import ApiIllustration from './ApiIllustration.jsx';

export default function AuthVisual() {
  return <aside className="auth-visual" aria-label="Explore NexProbe"><div className="auth-visual-content"><span className="auth-visual-kicker">THE DEVELOPER’S API WORKSPACE</span><h2>Explore. Test. <span>Validate.</span></h2><p>Build requests, inspect responses, and manage collections in one focused workspace.</p><ApiIllustration /><span className="auth-visual-note">Better APIs start with better questions.</span></div></aside>;
}
