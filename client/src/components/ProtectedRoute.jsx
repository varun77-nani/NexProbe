import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import PolicyModal from './PolicyModal.jsx';
import { policyRequired } from '../utils/policy.js';

export default function ProtectedRoute({ children }) {
  const { user, loading, error, restore, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', color: 'var(--muted)' }}>
        <p>Checking your session...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', flexDirection: 'column', gap: '16px' }}>
        <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn" onClick={restore}>Try again</button>
          <button className="btn" onClick={logout}>Sign out</button>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location }} replace />;
  }

  if (policyRequired(user)) return <PolicyModal key={`${user.id}:${user.policy.requiredVersion}`} policy={user.policy} />;

  return children ? (
    <>
      {children}
      <Outlet />
    </>
  ) : (
    <Outlet />
  );
}

