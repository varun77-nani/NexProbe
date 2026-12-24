import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Brand from '../components/Brand.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiErrorMessage } from '../services/api.js';
import { validateAuth } from '../utils/authValidation.js';

export default function AuthPage({ register = false }) {
  const { user, loading, authenticate } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const destination = location.state?.from ? `${location.state.from.pathname}${location.state.from.search || ''}` : '/dashboard';

  if (loading) return <div className="auth-layout"><p style={{ color: 'var(--muted)' }}>Checking your session...</p></div>;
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
      await authenticate(values, register);
      navigate(destination, { replace: true });
    } catch (error) {
      setErrors(error.response?.data?.errors || {});
      setMessage(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
          <Brand />
        </div>
        <h1 style={{ textAlign: 'center', marginBottom: '8px' }}>{register ? 'Create account' : 'Sign in'}</h1>
        <p className="description" style={{ textAlign: 'center', marginBottom: '24px' }}>
          {register ? 'Start organizing and testing your APIs.' : 'Sign in to continue to NexProbe.'}
        </p>

        <form onSubmit={submit} noValidate>
          {register && (
            <div className="form-field">
              <label>Full name</label>
              <input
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
            <label>Email address</label>
            <input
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
            <label>Password</label>
            <input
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

          {message && <p className="form-error" role="alert" style={{ marginBottom: '16px' }}>{message}</p>}

          <button className="btn primary" style={{ width: '100%' }} type="submit" disabled={submitting}>
            {submitting ? 'Please wait...' : register ? 'Create account' : 'Sign in'}
            <ArrowRight className="icon" />
          </button>
        </form>

        <div className="auth-switch">
          {register ? 'Already have an account?' : 'New to NexProbe?'} <Link to={register ? '/signin' : '/signup'} state={location.state}>{register ? 'Sign in' : 'Create account'}</Link>
        </div>
      </div>
    </div>
  );
}
