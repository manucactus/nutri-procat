import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

function normalizeBasePath(raw) {
  if (!raw || raw === '/') return '';
  let normalized = raw.trim();
  if (!normalized.startsWith('/')) normalized = '/' + normalized;
  if (normalized.endsWith('/')) normalized = normalized.slice(0, -1);
  return normalized;
}

const dataDirRaw = process.env.DATA_DIR || './data';
const DATA_DIR = path.isAbsolute(dataDirRaw)
  ? dataDirRaw
  : path.resolve(ROOT_DIR, dataDirRaw);

export const config = {
  rootDir: ROOT_DIR,
  clientDistDir: path.join(ROOT_DIR, 'client', 'dist'),
  port: Number(process.env.PORT || 3042),
  host: process.env.HOST || '127.0.0.1',
  basePath: normalizeBasePath(process.env.BASE_PATH ?? '/nutri-procat'),
  dataDir: DATA_DIR,
  usersDir: path.join(DATA_DIR, 'users'),
  authDbPath: path.join(DATA_DIR, 'auth.db'),
  adminUsername: (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase(),
  adminDisplayName: process.env.ADMIN_DISPLAY_NAME || 'Administrador',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  trustProxy: process.env.TRUST_PROXY !== 'false',
  cookieSecure: process.env.COOKIE_SECURE || 'auto',
  sessionCookieName: 'nutri_procat_sid',
  sessionDaysDefault: 7,
  sessionDaysRemember: 60,
};
