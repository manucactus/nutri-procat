import express from 'express';
import fs from 'node:fs';
import {
  deleteAllUserSessions,
  generateTempPassword,
  getAuthDb,
  getLocalTodayDate,
  hashPassword,
  isValidUsername,
  sanitizeUsername,
} from '../db/authDb.js';
import { ensureUserDatabase, getUserDbPath } from '../db/userDb.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAdmin);

router.get('/users', (_req, res) => {
  const db = getAuthDb();
  const rows = db
    .prepare(
      `SELECT id, username, display_name, role, active, must_change_password,
              created_date, created_at, last_login_at
       FROM users
       ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, username ASC`
    )
    .all();

  const users = rows.map((u) => {
    let dbSizeBytes = 0;
    try {
      const stat = fs.statSync(getUserDbPath(u.username));
      dbSizeBytes = stat.size;
    } catch {
      dbSizeBytes = 0;
    }
    return {
      id: u.id,
      username: u.username,
      displayName: u.display_name,
      role: u.role,
      active: Boolean(u.active),
      mustChangePassword: Boolean(u.must_change_password),
      createdDate: u.created_date,
      createdAt: u.created_at,
      lastLoginAt: u.last_login_at,
      dbPath: `data/users/${u.username}/nutri.db`,
      dbSizeBytes,
    };
  });

  return res.json({ users });
});

router.post('/users', (req, res) => {
  const username = sanitizeUsername(req.body?.username);
  const displayName = String(req.body?.displayName || username).trim().slice(0, 50);
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'admin' ? 'admin' : 'user';
  const mustChangePassword = req.body?.mustChangePassword !== false;

  if (!isValidUsername(username)) {
    return res.status(400).json({
      error:
        'El usuario debe tener entre 2 y 31 caracteres (letras minúsculas, números, punto, guion o guion bajo).',
    });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  const db = getAuthDb();
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) {
    return res.status(409).json({ error: 'Ya existe un usuario con ese nombre.' });
  }

  const hash = hashPassword(password);
  const createdDate = getLocalTodayDate();

  const result = db
    .prepare(
      `INSERT INTO users (username, display_name, password_hash, role, active, must_change_password, created_date)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    )
    .run(username, displayName, hash, role, mustChangePassword ? 1 : 0, createdDate);

  // Immediately provision the user's private folder and personal SQLite database
  ensureUserDatabase(username);

  return res.status(201).json({
    user: {
      id: Number(result.lastInsertRowid),
      username,
      displayName,
      role,
      active: true,
      mustChangePassword,
      createdDate,
      dbPath: `data/users/${username}/nutri.db`,
    },
  });
});

router.patch('/users/:id/toggle', (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta.' });
  }
  const db = getAuthDb();
  const target = db.prepare('SELECT id, active FROM users WHERE id = ?').get(id);
  if (!target) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }
  const nextActive = target.active ? 0 : 1;
  db.prepare('UPDATE users SET active = ? WHERE id = ?').run(nextActive, id);
  if (!nextActive) {
    deleteAllUserSessions(id);
  }
  return res.json({ ok: true, active: Boolean(nextActive) });
});

router.post('/users/:id/reset-password', (req, res) => {
  const id = Number(req.params.id);
  const db = getAuthDb();
  const target = db.prepare('SELECT id, username FROM users WHERE id = ?').get(id);
  if (!target) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  const customPassword = String(req.body?.newPassword || '').trim();
  const tempPassword = customPassword.length >= 6 ? customPassword : generateTempPassword();
  const hash = hashPassword(tempPassword);

  db.prepare(
    'UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?'
  ).run(hash, id);

  // Revoke existing sessions for that user
  deleteAllUserSessions(id);

  // Resolve any pending password reset requests for this username
  db.prepare(
    `UPDATE password_reset_requests
     SET status = 'resolved', resolved_at = datetime('now'), resolved_by = ?
     WHERE username = ? AND status = 'pending'`
  ).run(req.user.id, target.username);

  return res.json({
    ok: true,
    username: target.username,
    tempPassword,
    message: 'Contraseña restablecida. El usuario deberá cambiarla al iniciar sesión.',
  });
});

router.get('/reset-requests', (_req, res) => {
  const db = getAuthDb();
  const rows = db
    .prepare(
      `SELECT r.id, r.username, r.user_id, r.note, r.status, r.created_at, r.resolved_at,
              u.display_name
       FROM password_reset_requests r
       LEFT JOIN users u ON u.id = r.user_id
       ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC
       LIMIT 50`
    )
    .all();

  return res.json({
    requests: rows.map((r) => ({
      id: r.id,
      username: r.username,
      userId: r.user_id,
      displayName: r.display_name || null,
      note: r.note,
      status: r.status,
      createdAt: r.created_at,
      resolvedAt: r.resolved_at,
    })),
  });
});

router.post('/reset-requests/:id/dismiss', (req, res) => {
  const id = Number(req.params.id);
  const db = getAuthDb();
  db.prepare(
    `UPDATE password_reset_requests
     SET status = 'dismissed', resolved_at = datetime('now'), resolved_by = ?
     WHERE id = ?`
  ).run(req.user.id, id);
  return res.json({ ok: true });
});

export default router;
