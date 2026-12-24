import React, { useCallback, useState } from 'react';
import { Moon, Sun, User } from 'lucide-react';
import BottomNav from './components/BottomNav.jsx';
import FlowDotsBackground from './components/FlowDotsBackground.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useTheme } from './context/ThemeContext.jsx';
import { assetUrl } from './lib/api.js';
import { getTodayYMD } from './lib/date.js';
import AdminPage from './pages/AdminPage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import EquivalencesPage from './pages/EquivalencesPage.jsx';
import ForcePasswordPage from './pages/ForcePasswordPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

export default function App() {
  const { user, loading, pendingResetRequests } = useAuth();
  const { resolvedMode, updatePreferences } = useTheme();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedDate, setSelectedDate] = useState(() => getTodayYMD());
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2600);
  }, []);

  if (loading) {
    return (
      <>
        <FlowDotsBackground />
        <div className="auth-page">
          <div style={{ textAlign: 'center' }}>
            <img
              src={assetUrl('mascot/procat-happy.jpg?v=2')}
              alt="Nutri-Procat"
              className="auth-mascot"
              style={{ width: 92, height: 92 }}
            />
            <div style={{ fontWeight: 900, fontSize: '1.05rem', color: 'var(--text-muted)' }}>
              Cargando Nutri-Procat...
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <FlowDotsBackground />
        <LoginPage />
      </>
    );
  }

  if (user.mustChangePassword) {
    return (
      <>
        <FlowDotsBackground />
        <ForcePasswordPage />
      </>
    );
  }

  function handleJumpToDate(dateStr) {
    setSelectedDate(dateStr);
    setActiveTab('dashboard');
  }

  function toggleQuickDark() {
    updatePreferences({ colorMode: resolvedMode === 'dark' ? 'light' : 'dark' });
  }

  return (
    <>
      <FlowDotsBackground />
      <div className="app-shell">
      <header className="top-header">
        <div className="top-header-inner">
          <div
            className="brand-group"
            style={{ cursor: 'pointer' }}
            onClick={() => {
              setSelectedDate(getTodayYMD());
              setActiveTab('dashboard');
            }}
          >
            <span className="brand-avatar-ring">
              <img
                src={assetUrl('mascot/procat-face.png?v=3')}
                alt="Nutri-Procat"
                className="brand-avatar"
              />
            </span>
            <div>
              <div className="brand-title">Nutri-Procat</div>
              <div className="brand-sub">Tu app nutricional favorita</div>
            </div>
          </div>

          <div className="header-actions">
            <span className="user-chip" title={`Usuario: @${user.username}`}>
              <User size={14} />
              {user.displayName}
            </span>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 36, height: 36 }}
              onClick={toggleQuickDark}
              title="Alternar Día / Noche"
              aria-label="Alternar Día / Noche"
            >
              {resolvedMode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {activeTab === 'dashboard' && (
          <DashboardPage
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            showToast={showToast}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarPage onJumpToDate={handleJumpToDate} showToast={showToast} />
        )}
        {activeTab === 'equivalences' && <EquivalencesPage showToast={showToast} />}
        {activeTab === 'settings' && <SettingsPage showToast={showToast} />}
        {activeTab === 'admin' && user.role === 'admin' && <AdminPage showToast={showToast} />}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        isAdmin={user.role === 'admin'}
        pendingResetRequests={pendingResetRequests}
      />

      {toast && <div className="toast" role="status">{toast}</div>}
      </div>
    </>
  );
}
