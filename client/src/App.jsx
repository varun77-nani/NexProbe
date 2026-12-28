import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppShell from './layouts/AppShell.jsx';
import AuthPage from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import WorkspacePage from './pages/WorkspacePage.jsx';
import CollectionsPage from './pages/CollectionsPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import EnvironmentsPage from './pages/EnvironmentsPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LegalPage from './pages/LegalPage.jsx';
import InfoPage from './pages/InfoPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import CookieConsent from './components/CookieConsent.jsx';
import './styles/marketing.css';

function AppPage() {
  return (
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/workspace" element={<WorkspacePage />} />
      <Route path="/collections" element={<CollectionsPage />} />
      <Route path="/history" element={<HistoryPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/environments" element={<EnvironmentsPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="*" element={<div className="page"><h1>Not found</h1></div>} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider><AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<InfoPage type="about" />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/documentation" element={<InfoPage type="documentation" />} />
        <Route path="/testing-documentation" element={<InfoPage type="testing" />} />
        <Route path="/privacy-policy" element={<LegalPage type="privacy-policy" />} />
        <Route path="/cookie-policy" element={<LegalPage type="cookie-policy" />} />
        <Route path="/terms-and-conditions" element={<LegalPage type="terms-and-conditions" />} />
        <Route path="/signin" element={<AuthPage key="signin" />} />
        <Route path="/signup" element={<AuthPage key="signup" register />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" register />} />

        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <AppShell>
                <AppPage />
              </AppShell>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<main className="landing-shell"><h1>Page not found</h1></main>} />
      </Routes>
      <CookieConsent />
    </AuthProvider></ThemeProvider>
  );
}
