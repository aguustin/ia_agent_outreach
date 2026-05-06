import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import apiRouter from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { generalLimiter } from './middleware/rateLimiter.js';

const app = express();

// En producción la API está detrás de un reverse proxy (Nginx/Caddy).
// trust proxy: 1 hace que req.ip use X-Forwarded-For real del cliente (necesario para el rate limiter).
if (!env.isDev) app.set('trust proxy', 1);

// ── Seguridad ────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  })
);

// ── Parsers ──────────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Logging HTTP ─────────────────────────────────────────────────────────────
app.use(
  morgan('combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
    skip: (req) => req.path === '/api/health',
  })
);

// ── Rate limiting ────────────────────────────────────────────────────────────
app.use('/api', generalLimiter);

// ── Rutas ────────────────────────────────────────────────────────────────────
app.use('/api', apiRouter);

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, error: `Route ${req.method} ${req.path} not found` });
});

// Error handler (debe ir al final)
app.use(errorHandler);

export default app;
