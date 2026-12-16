import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  Database,
  KeyRound,
  ShieldCheck,
  UserPlus,
  UserX,
  UserCheck,
  X,
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function AdminPage({ showToast }) {
  const { user: currentUser, setPendingResetRequests } = useAuth();

  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create user modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    username: '',
    displayName: '',
    password: '',
    role: 'user',
    mustChangePassword: true,
  });
  const [createBusy, setCreateBusy] = useState(false);
  const [createErr, setCreateErr] = useState('');

  // Temp password result modal
  const [tempResult, setTempResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        apiRequest('/admin/users'),
        apiRequest('/admin/reset-requests'),
      ]);
      setUsers(uRes.users || []);
      const reqList = rRes.requests || [];
      setRequests(reqList);
      setPendingResetRequests(reqList.filter((r) => r.status === 'pending').length);
    } catch (err) {
      showToast?.(err.message || 'Error cargando panel de administración.');
    } finally {
      setLoading(false);
    }
  }, [setPendingResetRequests, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function generateQuickPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let pw = '';
    for (let i = 0; i < 10; i++) {
      pw += chars[Math.floor(Math.random() * chars.length)];
    }
    setForm((f) => ({ ...f, password: pw }));
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreateErr('');
    setCreateBusy(true);
    try {
      await apiRequest('/admin/users', {
        method: 'POST',
        body: {
          username: form.username.trim(),
          displayName: form.displayName.trim() || form.username.trim(),
          password: form.password,
          role: form.role,
          mustChangePassword: form.mustChangePassword,
        },
      });
      setCreateOpen(false);
      setTempResult({
        title: 'Usuario creado con carpeta privada',
        username: form.username.trim().toLowerCase(),
        tempPassword: form.password,
      });
      setForm({
        username: '',
        displayName: '',
        password: '',
        role: 'user',
        mustChangePassword: true,
      });
      await loadAll();
    } catch (err) {
      setCreateErr(err.message || 'No se pudo crear el usuario.');
    } finally {
      setCreateBusy(false);
    }
  }

  async function handleToggleUser(u) {
    try {
      await apiRequest(`/admin/users/${u.id}/toggle`, { method: 'PATCH' });
      showToast?.(u.active ? `Usuario "${u.username}" desactivado` : `Usuario "${u.username}" activado`);
      await loadAll();
    } catch (err) {
      showToast?.(err.message || 'No se pudo cambiar el estado.');
    }
  }

  async function handleResetPassword(userId, username) {
    if (!window.confirm(`¿Generar una nueva contraseña temporal para "${username}"?`)) return;
    try {
      const res = await apiRequest(`/admin/users/${userId}/reset-password`, {
        method: 'POST',
        body: {},
      });
      setCopied(false);
      setTempResult({
        title: 'Contraseña temporal generada',
        username: res.username,
        tempPassword: res.tempPassword,
      });
      await loadAll();
    } catch (err) {
      showToast?.(err.message || 'Error restableciendo contraseña.');
    }
  }

  async function handleDismissRequest(id) {
    try {
      await apiRequest(`/admin/reset-requests/${id}/dismiss`, { method: 'POST' });
      await loadAll();
    } catch (err) {
      showToast?.(err.message || 'No se pudo descartar.');
    }
  }

  async function copyTempPassword() {
    if (!tempResult?.tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempResult.tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast?.('Copia manualmente la contraseña mostrada.');
    }
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="section-stack">
      {/* Pending Reset Requests */}
      {pendingRequests.length > 0 && (
        <section
          className="card"
          style={{ borderColor: 'rgba(245, 158, 11, 0.5)', background: 'var(--bg-elevated)' }}
        >
          <h2 className="card-title">
            <BellRing size={18} style={{ color: '#f59e0b' }} />
            Solicitudes de contraseña pendientes ({pendingRequests.length})
          </h2>
          <div className="section-stack" style={{ gap: 10 }}>
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: 'var(--warning-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 900, fontSize: '0.94rem' }}>
                    @{req.username}{' '}
                    {req.displayName ? `(${req.displayName})` : '(usuario no encontrado)'}
                  </div>
                  {req.note && (
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, marginTop: 2 }}>
                      &ldquo;{req.note}&rdquo;
                    </div>
                  )}
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.8, marginTop: 2 }}>
                    {req.createdAt}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  {req.userId && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleResetPassword(req.userId, req.username)}
                    >
                      <KeyRound size={14} />
                      Restablecer
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 34, height: 34 }}
                    onClick={() => handleDismissRequest(req.id)}
                    title="Descartar"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Users Management */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 12,
            flexWrap: 'wrap',
          }}
        >
          <h2 className="card-title" style={{ margin: 0 }}>
            <ShieldCheck size={18} style={{ color: 'var(--accent-strong)' }} />
            Usuarios y carpetas privadas ({users.length})
          </h2>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setCreateErr('');
              setCreateOpen(true);
            }}
          >
            <UserPlus size={16} />
            Crear usuario
          </button>
        </div>

        {loading ? (
          <div style={{ color: 'var(--text-muted)', fontWeight: 700 }}>Cargando usuarios...</div>
        ) : (
          <div className="section-stack" style={{ gap: 10 }}>
            {users.map((u) => (
              <div
                key={u.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 16,
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  opacity: u.active ? 1 : 0.6,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 900, fontSize: '0.96rem' }}>{u.displayName}</span>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      @{u.username}
                    </span>
                    {u.role === 'admin' && <span className="badge badge-accent">Admin</span>}
                    {!u.active && <span className="badge badge-danger">Desactivado</span>}
                    {u.mustChangePassword && (
                      <span className="badge badge-warning">Clave temporal</span>
                    )}
                  </div>

                  <div
                    style={{
                      marginTop: 5,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Database size={12} />
                      {u.dbPath} ({formatBytes(u.dbSizeBytes)})
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleResetPassword(u.id, u.username)}
                    title="Restablecer contraseña"
                  >
                    <KeyRound size={14} />
                    Restablecer clave
                  </button>

                  {u.id !== currentUser?.id && (
                    <button
                      type="button"
                      className="icon-btn"
                      style={{
                        width: 34,
                        height: 34,
                        color: u.active ? 'var(--danger)' : 'var(--success)',
                      }}
                      onClick={() => handleToggleUser(u)}
                      title={u.active ? 'Desactivar usuario' : 'Activar usuario'}
                    >
                      {u.active ? <UserX size={16} /> : <UserCheck size={16} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create User Modal */}
      <Modal open={createOpen} title="Crear nuevo usuario" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateUser} className="section-stack">
          {createErr && <div className="alert alert-error">{createErr}</div>}

          <div className="field">
            <label htmlFor="cu-user">Nombre de usuario (sin espacios)</label>
            <input
              id="cu-user"
              type="text"
              className="input"
              placeholder="Ej. carla"
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="cu-name">Nombre visible</label>
            <input
              id="cu-name"
              type="text"
              className="input"
              placeholder="Ej. Carla Pérez"
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="cu-pass">Contraseña inicial</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="cu-pass"
                type="text"
                className="input"
                placeholder="Mínimo 6 caracteres"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                required
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={generateQuickPassword}
                style={{ flexShrink: 0 }}
              >
                Generar
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="cu-role">Rol</label>
            <select
              id="cu-role"
              className="select"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            >
              <option value="user">Usuario estándar</option>
              <option value="admin">Administrador</option>
            </select>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.mustChangePassword}
              onChange={(e) => setForm((f) => ({ ...f, mustChangePassword: e.target.checked }))}
            />
            Pedir cambio de contraseña en su primer ingreso
          </label>

          <button type="submit" className="btn btn-primary btn-full" disabled={createBusy}>
            <UserPlus size={16} />
            {createBusy ? 'Creando...' : 'Crear usuario y base personal'}
          </button>
        </form>
      </Modal>

      {/* Temp Password Result Modal */}
      <Modal
        open={Boolean(tempResult)}
        title={tempResult?.title || 'Contraseña temporal'}
        onClose={() => setTempResult(null)}
      >
        <div className="section-stack">
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            Comparte estos datos con <strong>@{tempResult?.username}</strong>. Al iniciar sesión,
            la app le pedirá definir su propia contraseña.
          </p>

          <div
            style={{
              padding: 14,
              borderRadius: 14,
              background: 'var(--bg)',
              border: '1.5px dashed var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <code style={{ fontSize: '1.15rem', fontWeight: 900, letterSpacing: '0.04em' }}>
              {tempResult?.tempPassword}
            </code>
            <button type="button" className="btn btn-primary btn-sm" onClick={copyTempPassword}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() => setTempResult(null)}
          >
            Listo
          </button>
        </div>
      </Modal>
    </div>
  );
}
