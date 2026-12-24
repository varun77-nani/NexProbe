import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import FirebaseAuth from '../components/FirebaseAuth.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiErrorMessage, firebaseStatus, linkFirebase, unlinkFirebase } from '../services/api.js';

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [configured, setConfigured] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => { firebaseStatus().then((result) => setConfigured(result.data.configured)).catch((error) => setMessage(apiErrorMessage(error))); }, []);

  async function connect(token) {
    const result = await linkFirebase(token);
    updateUser(result.data.user);
    setMessage('Firebase is connected to your NexProbe account.');
  }

  async function disconnect() {
    setMessage('');
    try {
      const result = await unlinkFirebase();
      updateUser(result.data.user);
      setMessage('Firebase was disconnected.');
    } catch (error) { setMessage(apiErrorMessage(error)); }
  }

  return <div className="page settings-page"><h1>Settings</h1><p>Manage your account and connected services.</p><section className="settings-card"><div className="settings-title"><ShieldCheck size={23} aria-hidden="true" /><div><h2>Firebase authentication</h2><p>Connect Google or Firebase email/password to sign in to NexProbe.</p></div></div><p className="firebase-note">Backend: {configured === null ? 'Checking configuration...' : configured ? 'Configured' : 'Not configured'}.</p><p className="firebase-note">Account: {user.firebaseLinked ? 'Connected' : 'Not connected'}.</p>{!configured && configured !== null && <p className="firebase-note">Configure the Firebase project and server credentials to enable sign-in.</p>}{!user.firebaseLinked && <FirebaseAuth onToken={connect} link showUnavailable />}{user.firebaseLinked && <button className="btn" onClick={disconnect}>Disconnect Firebase</button>}{message && <p role="status" className="firebase-note">{message}</p>}</section></div>;
}
