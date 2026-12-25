import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Brand from '../components/Brand.jsx';
import FirebaseAuth from '../components/FirebaseAuth.jsx';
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
      await authenticateTwoFactor(challenge, code);
      navigate(destination, { replace: true });
    } catch (error) {
      setMessage(apiErrorMessage(error));
      if (error.response?.status === 401) { setChallenge(''); setCode(''); }
    } finally { setSubmitting(false); }
  }

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-brand">
          <Brand />
        </div>
        <h1>{challenge ? 'Two-factor authentication' : register ? 'Create account' : 'Sign in'}</h1>
        <p className="description">
          {challenge ? 'Enter the 6-digit code from your authenticator app, or use a recovery code.' : register ? 'Start organizing and testing your APIs.' : 'Sign in to continue to NexProbe.'}
        </p>

        {challenge ? <form onSubmit={verify}>
          <div className="form-field"><label htmlFor="auth-code">Authenticator or recovery code</label><input id="auth-code" autoComplete="one-time-code" value={code} onChange={(event) => { setCode(event.target.value); setMessage(''); }} required /></div>
          {message && <p className="form-error" role="alert">{message}</p>}
          <button className="btn primary auth-submit" disabled={submitting}>{submitting ? 'Please wait...' : 'Verify and sign in'}<ArrowRight className="icon" /></button>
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
                placeholder="Your name"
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
              placeholder="you@example.com"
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
              placeholder="••••••••"
              value={values.password}
              onChange={update}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
            />
            {errors.password && <span id="password-error" className="form-error">{errors.password}</span>}
          </div>

          {message && <p className="form-error" role="alert">{message}</p>}

          <button className="btn primary auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Please wait...' : register ? 'Create account' : 'Sign in'}
            <ArrowRight className="icon" />
          </button>
        </form>

        <FirebaseAuth googleOnly onToken={async (token) => { const result = await authenticateFirebase(token); if (result.challenge) setChallenge(result.challenge); else navigate(destination, { replace: true }); }} />
        {!register && <div className="auth-switch"><Link to="/forgot-password">Forgot password?</Link></div>}
        <div className="auth-switch">
          {register ? 'Already have an account?' : 'New to NexProbe?'} <Link to={register ? '/signin' : '/signup'} state={location.state}>{register ? 'Sign in' : 'Create account'}</Link>
        </div></>}
      </div>
    </div>
  );
}
