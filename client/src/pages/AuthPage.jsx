import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Brand from '../components/Brand.jsx';
import FirebaseAuth from '../components/FirebaseAuth.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import AuthVisual from '../components/AuthVisual.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiErrorMessage } from '../services/api.js';
import { validateAuth } from '../utils/authValidation.js';

export default function AuthPage({ register = false }) {
  const { user, loading, authenticate, authenticateFirebase, authenticateTwoFactor } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [challenge, setChallenge] = useState('');
  const [code, setCode] = useState('');
  const destination = location.state?.from ? `${location.state.from.pathname}${location.state.from.search || ''}` : '/dashboard';

  if (loading) return <div className="auth-layout"><p className="auth-loading" role="status">Checking your session...</p></div>;
  if (user) return <Navigate to={destination} replace />;

  function update(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setMessage('');
  }

  async function submit(event) {
    event.preventDefault();
    const validation = validateAuth(values, register);
    setErrors(validation);
    if (Object.keys(validation).length) return;
    setSubmitting(true);
    setMessage('');
    try {
      const result = await authenticate(values, register);
      if (result.challenge) setChallenge(result.challenge);
      else navigate(destination, { replace: true });
    } catch (error) {
      setErrors(error.response?.data?.errors || {});
      setMessage(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  async function verify(event) {
    event.preventDefault();
    setSubmitting(true);
    setMessage('');
    try {
      await authenticateTwoFactor(challenge, code.trim());
      navigate(destination, { replace: true });
    } catch (error) {
      setMessage(apiErrorMessage(error));
      if (error.response?.status === 401) { setChallenge(''); setCode(''); }
    } finally { setSubmitting(false); }
  }

  return (
    <main className="auth-page"><div className="auth-layout auth-layout-split">
      <div className="auth-content">
      <div className="auth-navigation"><Link to="/">Back to NexProbe</Link><ThemeToggle showSystem /></div>
      <div className="auth-card">
        <div className="auth-brand">
          <Brand />
        </div>
        <h1>{challenge ? 'Two-factor authentication' : register ? 'Get Started Now' : 'Welcome back'}</h1>
        <p className="description">
          {challenge ? 'Enter the 6-digit code from your authenticator app, or use a recovery code.' : register ? 'Start organizing and testing your APIs.' : 'Sign in to continue to NexProbe.'}
        </p>

        {challenge ? <form onSubmit={verify}>
          <div className="form-field"><label htmlFor="auth-code">Authenticator or recovery code</label><input id="auth-code" autoComplete="one-time-code" value={code} onChange={(event) => { setCode(event.target.value); setMessage(''); }} required /></div>
          {message && <p className="form-error" role="alert">{message}</p>}
          <button className="btn primary auth-submit" disabled={submitting}>{submitting ? 'Please wait...' : 'Verify and sign in'}</button>
          <div className="auth-switch"><button type="button" className="btn" onClick={() => { setChallenge(''); setCode(''); setMessage(''); }}>Back to sign in</button></div>
        </form> : <><form onSubmit={submit} noValidate>
          {register && (
            <div className="form-field">
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Name"
                value={values.name}
                onChange={update}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'name-error' : undefined}
              />
              {errors.name && <span id="name-error" className="form-error">{errors.name}</span>}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Email address"
              value={values.email}
              onChange={update}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email && <span id="email-error" className="form-error">{errors.email}</span>}
          </div>

          <div className="form-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder="Password"
              value={values.password}
              onChange={update}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
            />
            {errors.password && <span id="password-error" className="form-error">{errors.password}</span>}
          </div>

          {message && <p className="form-error" role="alert">{message}</p>}

          <button className="btn primary auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Please wait...' : register ? 'Sign up' : 'Sign in'}
          </button>
        </form>

        <FirebaseAuth googleOnly onToken={async (token) => { const result = await authenticateFirebase(token); if (result.challenge) setChallenge(result.challenge); else navigate(destination, { replace: true }); }} />
        <div className="auth-switch">
          {register ? 'Already have an account?' : 'New to NexProbe?'} <Link to={register ? '/signin' : '/signup'} state={location.state}>{register ? 'Sign in' : 'Create account'}</Link>
        </div>
        <p className="auth-legal">Review our <Link to="/terms-and-conditions">Terms &amp; Conditions</Link> and <Link to="/privacy-policy">Privacy Policy</Link>. You can explicitly accept them after sign-in.</p></>}
        <p className="auth-contact">Need help? <Link to="/contact">Contact us</Link></p>
      </div>
      </div>
      <AuthVisual />
    </div></main>
  );
}
