import React, { useState } from 'react';
import { KeyRound, LogIn, Moon, Sun, UserCheck } from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { apiRequest, assetUrl } from '../lib/api.js';

const SAVED_USER_KEY = 'nutri_procat_saved_username';

export default function LoginPage() {
  const { login } = useAuth();
  const { resolvedMode, updatePreferences } = useTheme();

  const [username, setUsername] = useState(() => localStorage.getItem(SAVED_USER_KEY) || '');
  const [password, setPassword] = useState('');
  const [rememberUser, setRememberUser] = useState(
    () => Boolean(localStorage.getItem(SAVED_USER_KEY)) || true
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotUser, setForgotUser] = useState('');
  const [forgotNote, setForgotNote] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotErr, setForgotErr] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cleanUser = username.trim().toLowerCase();
      if (rememberUser) {
        localStorage.setItem(SAVED_USER_KEY, cleanUser);
      } else {
        localStorage.removeItem(SAVED_USER_KEY);
      }
      await login({ username: cleanUser, password, remember: rememberUser });
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    setForgotErr('');
    setForgotMsg('');
    setForgotBusy(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { username: forgotUser.trim(), note: forgotNote.trim() },
      });
      setForgotMsg(res.message);
      setForgotNote('');
    } catch (err) {
      setForgotErr(err.message || 'Error enviando solicitud.');
    } finally {
      setForgotBusy(false);
    }
  }

  function toggleQuickMode() {
    updatePreferences({ colorMode: resolvedMode === 'dark' ? 'light' : 'dark' }, false);
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleQuickMode}
            title="Cambiar tema día/noche"
            aria-label="Cambiar tema día/noche"
          >
            {resolvedMode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <img
          src={assetUrl('mascot/procat-happy.jpg?v=2')}
          alt="Procat nutricionista"
          className="auth-mascot"
        />

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 900 }}>Nutri-Procat</h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            Tu compañero diario de porciones nutricionales
          </p>
        </div>

        <form onSubmit={handleSubmit} className="section-stack">
          {error && <div className="alert alert-error">{error}</div>}

          <div className="field">
            <label htmlFor="login-user">Usuario</label>
            <input
              id="login-user"
              type="text"
              className="input"
              autoComplete="username"
              placeholder="Ej. manuel"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="login-pass">Contraseña</label>
            <input
              id="login-pass"
              type="password"
              className="input"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={rememberUser}
                onChange={(e) => setRememberUser(e.target.checked)}
              />
              <UserCheck size={15} />
              Guardar usuario
            </label>

            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '0.83rem', fontWeight: 800, color: 'var(--accent-strong)' }}
              onClick={() => {
                setForgotUser(username);
                setForgotMsg('');
                setForgotErr('');
                setForgotOpen(true);
              }}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            <LogIn size={18} />
            {loading ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>
      </div>

      <Modal
        open={forgotOpen}
        title="Recuperar contraseña"
        onClose={() => setForgotOpen(false)}
      >
        <form onSubmit={handleForgotSubmit} className="section-stack">
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            Envía una solicitud al administrador del servidor local para que genere una contraseña
            temporal para tu cuenta.
          </p>

          {forgotErr && <div className="alert alert-error">{forgotErr}</div>}
          {forgotMsg && <div className="alert alert-success">{forgotMsg}</div>}

          <div className="field">
            <label htmlFor="forgot-user">Tu nombre de usuario</label>
            <input
              id="forgot-user"
              type="text"
              className="input"
              placeholder="Ej. manuel"
              value={forgotUser}
              onChange={(e) => setForgotUser(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="forgot-note">Mensaje opcional para el admin</label>
            <input
              id="forgot-note"
              type="text"
              className="input"
              placeholder="Ej. Olvidé mi clave desde el celular"
              value={forgotNote}
              onChange={(e) => setForgotNote(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={forgotBusy}>
            <KeyRound size={16} />
            {forgotBusy ? 'Enviando...' : 'Solicitar restablecimiento'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
