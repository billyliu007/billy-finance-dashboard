import express from 'express';
import cors from 'cors';
import { asyncHandler } from './lib/asyncHandler.js';
import { getErrorMessage } from './lib/requestHelpers.js';
import { resolveSessionFromRequest } from './services/authService.js';
import { mountRoutes } from './routes/index.js';

export default function createApp() {
  const app = express();

  // So req.protocol / secure match the public URL behind TLS terminators (OAuth redirect_uri, etc.).
  if (['1', 'true', 'yes'].includes(String(process.env.TRUST_PROXY || '').toLowerCase())) {
    app.set('trust proxy', 1);
  }

  // Before auth and without the database: Render polls this every few seconds.
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use(
    cors({
      origin: (origin, cb) => cb(null, origin || true),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use(
    asyncHandler(async (req, _res, next) => {
      req.auth = await resolveSessionFromRequest(req);
      next();
    }),
  );

  mountRoutes(app);

  app.use((err, _req, res, _next) => {
    const status = err.statusCode ?? 500;
    const body = { message: getErrorMessage(err) };
    if (err.name === 'ApiError' && err.code) {
      body.code = err.code;
      if (err.details) {
        body.details = err.details;
      }
    }
    res.status(status).json(body);
  });

  return app;
}
