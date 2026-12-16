import { config } from '../config.js';
import { getSessionUser } from '../db/authDb.js';
import { ensureUserDatabase } from '../db/userDb.js';

export function attachSession(req, _res, next) {
  const token = req.cookies?.[config.sessionCookieName];
  if (token) {
    const user = getSessionUser(token);
    if (user) {
      req.user = user;
      req.sessionToken = token;
      req.userDb = ensureUserDatabase(user.username);
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Sesión no iniciada o expirada.' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Sesión no iniciada.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Se requieren permisos de administrador.' });
  }
  next();
}

export function getCookieOptions(req, maxAgeMs) {
  let secure = false;
  if (config.cookieSecure === 'true') {
    secure = true;
  } else if (config.cookieSecure === 'auto') {
    secure = Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
  }
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: config.basePath || '/',
    ...(maxAgeMs ? { maxAge: maxAgeMs } : {}),
  };
}
