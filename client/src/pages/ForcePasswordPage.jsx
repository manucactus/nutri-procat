import React, { useState } from 'react';
import { KeyRound, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest, assetUrl } from '../lib/api.js';

export default function ForcePasswordPage() {
  const { user, refreshMe, logout } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: { newPassword },
      });
      await refreshMe();
    } catch (err) {
      setError(err.message || 'No se pudo actualizar la contraseña.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <img
          src={assetUrl('mascot/procat-happy.jpg?v=2')}
          alt="Procat"
          className="auth-mascot"
        />
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 900 }}>
            Hola, {user?.displayName}
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            Por seguridad, define tu nueva contraseña personal antes de continuar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="section-stack">
          {error && <div className="alert alert-error">{error}</div>}

          <div className="field">
            <label htmlFor="fp-new">Nueva contraseña (mín. 6 caracteres)</label>
            <input
              id="fp-new"
              type="password"
              className="input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="fp-confirm">Confirmar nueva contraseña</label>
            <input
              id="fp-confirm"
              type="password"
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            <KeyRound size={17} />
            {busy ? 'Guardando...' : 'Guardar y entrar'}
          </button>

          <button type="button" className="btn btn-ghost btn-full" onClick={logout}>
            <LogOut size={16} />
            Salir
          </button>
        </form>
      </div>
    </div>
  );
}
