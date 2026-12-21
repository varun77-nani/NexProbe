import { useNavigate } from 'react-router-dom';
import Brand from '../components/Brand.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage() {
  const { user, logout, storageWarning } = useAuth();
  const navigate = useNavigate();

  function signOut() {
    logout();
    navigate('/signin', { replace: true });
  }

  return (
    <main className="shell">
      <header className="page-header"><Brand /><button className="button" onClick={signOut}>Sign out</button></header>
      <section className="intro" aria-labelledby="dashboard-title">
        <p className="eyebrow">YOUR WORKSPACE</p>
        <h1 id="dashboard-title">Welcome, {user.name}.</h1>
        <p className="description">You’re signed in. The dashboard and API testing tools will be added in later phases.</p>
        {storageWarning && <p role="status">{storageWarning}</p>}
      </section>
    </main>
  );
}
