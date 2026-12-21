import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute() {
  const { user, loading, error, restore, logout } = useAuth();
  const location = useLocation();
  if (loading) return <main className="shell"><p role="status">Checking your session...</p></main>;
  if (error) return <main className="shell"><p role="alert">{error}</p><div className="page-actions"><button className="button" onClick={restore}>Try again</button><button className="button" onClick={logout}>Sign out</button></div></main>;
  if (!user) return <Navigate to="/signin" state={{ from: location }} replace />;
  return <Outlet />;
}
