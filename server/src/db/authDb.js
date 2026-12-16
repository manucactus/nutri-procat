import crypto from 'node:crypto';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';
import { ensureUserDatabase } from './userDb.js';

let authDb = null;

export function sanitizeUsername(username) {
  return String(username || '')
    .trim()
    .toLowerCase();
}

export function isValidUsername(username) {
  return /^[a-z0-9][a-z0-9._-]{1,30}$/.test(username);
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  const bytes = crypto.randomBytes(10);
  for (let i = 0; i < 10; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function getLocalTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function initAuthDb() {
  if (authDb) return authDb;

  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.mkdirSync(config.usersDir, { recursive: true });

  authDb = new DatabaseSync(config.authDbPath);
  authDb.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin', 'user')),
      active INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      created_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      remember INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      user_id INTEGER,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'resolved', 'dismissed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      resolved_by INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_reset_status ON password_reset_requests(status);
  `);

  const existingAdmin = authDb
    .prepare("SELECT id, username FROM users WHERE role = 'admin' LIMIT 1")
    .get();

  if (!existingAdmin) {
    const username = sanitizeUsername(config.adminUsername);
    const hash = hashPassword(config.adminPassword);
    const createdDate = getLocalTodayDate();
    authDb
      .prepare(
        `INSERT INTO users (username, display_name, password_hash, role, active, must_change_password, created_date)
         VALUES (?, ?, ?, 'admin', 1, 0, ?)`
      )
      .run(username, config.adminDisplayName, hash, createdDate);
    ensureUserDatabase(username);
    console.log(`[Nutri-Procat] Usuario administrador inicial creado: "${username}"`);
  }

  return authDb;
}

export function getAuthDb() {
  return initAuthDb();
}

export function createSession(userId, remember = false) {
  const db = getAuthDb();
  const token = crypto.randomBytes(32).toString('hex');
  const days = remember ? config.sessionDaysRemember : config.sessionDaysDefault;
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    'INSERT INTO sessions (token, user_id, remember, expires_at) VALUES (?, ?, ?, ?)'
  ).run(token, userId, remember ? 1 : 0, expiresAt);
  return { token, expiresAt, maxAgeMs: days * 24 * 60 * 60 * 1000 };
}

export function getSessionUser(token) {
  if (!token) return null;
  const db = getAuthDb();
  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, s.remember,
              u.id, u.username, u.display_name, u.role, u.active,
              u.must_change_password, u.created_date, u.created_at, u.last_login_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  if (!row.active) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    active: Boolean(row.active),
    mustChangePassword: Boolean(row.must_change_password),
    createdDate: row.created_date,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

export function deleteSession(token) {
  if (!token) return;
  const db = getAuthDb();
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function deleteAllUserSessions(userId) {
  const db = getAuthDb();
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function purgeExpiredSessions() {
  const db = getAuthDb();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
}
