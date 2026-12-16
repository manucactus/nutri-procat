import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { initAuthDb, purgeExpiredSessions } from './db/authDb.js';
import { attachSession } from './middleware/auth.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import equivalencesRoutes from './routes/equivalences.js';
import logsRoutes from './routes/logs.js';
import mealsRoutes from './routes/meals.js';
import nutrientsRoutes from './routes/nutrients.js';
import preferencesRoutes from './routes/preferences.js';

initAuthDb();
purgeExpiredSessions();
setInterval(() => {
  try {
    purgeExpiredSessions();
  } catch (err) {
    console.error('[Nutri-Procat] Error purging sessions:', err);
  }
}, 6 * 60 * 60 * 1000).unref();

const app = express();

if (config.trustProxy) {
  app.set('trust proxy', 1);
}

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(attachSession);

// API Router mounted under BASE_PATH/api
const apiRouter = express.Router();

// Prevent HTTP/browser/proxy caching on dynamic API responses so Calendar & Dashboard always stay real-time
apiRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'Nutri-Procat',
    basePath: config.basePath,
    timestamp: new Date().toISOString(),
  });
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/nutrients', nutrientsRoutes);
apiRouter.use('/meals', mealsRoutes);
apiRouter.use('/logs', logsRoutes);
apiRouter.use('/equivalences', equivalencesRoutes);
apiRouter.use('/preferences', preferencesRoutes);
apiRouter.use('/admin', adminRoutes);

apiRouter.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint no encontrado.' });
});

// Mount under BASE_PATH (e.g. /nutri-procat)
const mountPath = config.basePath || '/';
app.use(`${config.basePath}/api`, apiRouter);

// Serve built React SPA if present
const indexHtmlPath = path.join(config.clientDistDir, 'index.html');
if (fs.existsSync(config.clientDistDir)) {
  app.use(
    mountPath,
    express.static(config.clientDistDir, {
      index: 'index.html',
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html') || filePath.endsWith('manifest.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );

  // SPA fallback for client-side routes under mountPath
  app.use(mountPath, (req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api')) return next();
    if (fs.existsSync(indexHtmlPath)) {
      return res.sendFile(indexHtmlPath);
    }
    return next();
  });
}

// Convenience redirect from / -> /nutri-procat/ when accessing directly on local port
if (config.basePath) {
  app.get('/', (_req, res) => {
    res.redirect(302, `${config.basePath}/`);
  });
  app.get(config.basePath, (_req, res) => {
    res.redirect(301, `${config.basePath}/`);
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[Nutri-Procat] Error:', err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(config.port, config.host, () => {
  console.log(
    `[Nutri-Procat] Servidor activo en http://${config.host}:${config.port}${config.basePath}/`
  );
  console.log(`[Nutri-Procat] Datos privados en: ${config.dataDir}`);
});
