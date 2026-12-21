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

  if (loading) return <main className="shell"><p role="status">Checking your session...</p></main>;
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
    <main className="shell auth-shell">
      <Brand />
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">YOUR API WORKSPACE</p>
        <h1 id="auth-title">{register ? 'Create an account' : 'Welcome back'}</h1>
        <p className="description">{register ? 'Start organizing and testing your APIs.' : 'Sign in to continue to NexProbe.'}</p>
        <form onSubmit={submit} noValidate>
          {register && <label className="form-field">Name<input name="name" autoComplete="name" value={values.name} onChange={update} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} />{errors.name && <span id="name-error" className="field-error">{errors.name}</span>}</label>}
          <label className="form-field">Email<input name="email" type="email" autoComplete="email" value={values.email} onChange={update} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} />{errors.email && <span id="email-error" className="field-error">{errors.email}</span>}</label>
          <label className="form-field">Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} value={values.password} onChange={update} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : undefined} />{errors.password && <span id="password-error" className="field-error">{errors.password}</span>}</label>
          {message && <p className="form-error" role="alert">{message}</p>}
          <button className="button primary full-width" type="submit" disabled={submitting}>{submitting ? 'Please wait...' : register ? 'Create account' : 'Sign in'}<ArrowRight size={17} aria-hidden="true" /></button>
        </form>
        <p className="auth-switch">{register ? 'Already have an account?' : 'New to NexProbe?'} <Link to={register ? '/signin' : '/signup'} state={location.state}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </section>
    </main>
  );
}
