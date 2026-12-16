import express from 'express';
import { config } from '../config.js';
import {
  createSession,
  deleteAllUserSessions,
  deleteSession,
  getAuthDb,
  hashPassword,
  sanitizeUsername,
  verifyPassword,
} from '../db/authDb.js';
import { ensureUserDatabase, getUserPreferences } from '../db/userDb.js';
import { getCookieOptions, requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/me', (req, res) => {
  if (!req.user) {
    return res.json({ authenticated: false, user: null });
  }
  const prefs = getUserPreferences(req.userDb);
  let pendingResetRequests = 0;
  if (req.user.role === 'admin') {
    const row = getAuthDb()
      .prepare("SELECT COUNT(*) AS cnt FROM password_reset_requests WHERE status = 'pending'")
      .get();
    pendingResetRequests = row.cnt;
  }
  return res.json({
    authenticated: true,
    user: req.user,
    preferences: prefs,
    pendingResetRequests,
  });
});

router.post('/login', (req, res) => {
  const username = sanitizeUsername(req.body?.username);
  const password = String(req.body?.password || '');
  const remember = Boolean(req.body?.remember);

  if (!username || !password) {
    return res.status(400).json({ error: 'Ingresa tu usuario y contraseña.' });
  }

  const db = getAuthDb();
  const userRow = db
    .prepare(
      `SELECT id, username, display_name, password_hash, role, active,
              must_change_password, created_date, created_at
       FROM users
       WHERE username = ?`
    )
    .get(username);

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }

  if (!userRow.active) {
    return res.status(403).json({ error: 'Esta cuenta está desactivada. Contacta al administrador.' });
  }

  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(userRow.id);

  const userDb = ensureUserDatabase(userRow.username);
  const session = createSession(userRow.id, remember);

  res.cookie(
    config.sessionCookieName,
    session.token,
    getCookieOptions(req, session.maxAgeMs)
  );

  const prefs = getUserPreferences(userDb);

  return res.json({
    authenticated: true,
    user: {
      id: userRow.id,
      username: userRow.username,
      displayName: userRow.display_name,
      role: userRow.role,
      active: Boolean(userRow.active),
      mustChangePassword: Boolean(userRow.must_change_password),
      createdDate: userRow.created_date,
    },
    preferences: prefs,
  });
});

router.post('/logout', (req, res) => {
  if (req.sessionToken) {
    deleteSession(req.sessionToken);
  }
  res.clearCookie(config.sessionCookieName, getCookieOptions(req));
  return res.json({ ok: true });
});

router.post('/change-password', requireAuth, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  const db = getAuthDb();
  const userRow = db
    .prepare('SELECT id, password_hash, must_change_password FROM users WHERE id = ?')
    .get(req.user.id);

  // If not forced to change password, verify current password
  if (!userRow.must_change_password) {
    if (!verifyPassword(currentPassword, userRow.password_hash)) {
      return res.status(400).json({ error: 'La contraseña actual no coincide.' });
    }
  }

  const newHash = hashPassword(newPassword);
  db.prepare(
    'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?'
  ).run(newHash, req.user.id);

  // Keep current session valid, revoke other sessions
  deleteAllUserSessions(req.user.id);
  const freshSession = createSession(req.user.id, true);
  res.cookie(
    config.sessionCookieName,
    freshSession.token,
    getCookieOptions(req, freshSession.maxAgeMs)
  );

  return res.json({ ok: true, message: 'Contraseña actualizada correctamente.' });
});

router.post('/forgot-password', (req, res) => {
  const username = sanitizeUsername(req.body?.username);
  const note = String(req.body?.note || '').trim().slice(0, 240);

  if (!username) {
    return res.status(400).json({ error: 'Ingresa tu nombre de usuario.' });
  }

  const db = getAuthDb();
  const userRow = db
    .prepare('SELECT id, username FROM users WHERE username = ?')
    .get(username);

  // Avoid duplicate spam of pending requests for the same username
  const existingPending = db
    .prepare(
      "SELECT id FROM password_reset_requests WHERE username = ? AND status = 'pending' LIMIT 1"
    )
    .get(username);

  if (existingPending) {
    db.prepare(
      "UPDATE password_reset_requests SET note = ?, created_at = datetime('now') WHERE id = ?"
    ).run(note, existingPending.id);
  } else {
    db.prepare(
      `INSERT INTO password_reset_requests (username, user_id, note, status)
       VALUES (?, ?, ?, 'pending')`
    ).run(username, userRow ? userRow.id : null, note);
  }

  return res.json({
    ok: true,
    message:
      'Solicitud enviada al administrador. Pídele tu contraseña temporal para volver a ingresar.',
  });
});

export default router;
