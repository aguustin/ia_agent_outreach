import { rateLimit } from 'express-rate-limit';

const rateLimitResponse = (message) => ({
  success: false,
  error: message,
});

// Límite general: protege toda la API contra abuso básico
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => req.path === '/health', // no throttlear el health check (para monitoreo)
  message: rateLimitResponse('Demasiadas solicitudes. Intentá de nuevo en 15 minutos.'),
});

// Límite estricto: para endpoints que disparan operaciones costosas (Playwright, Ollama bulk)
export const heavyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: rateLimitResponse('Límite de operaciones pesadas alcanzado. Intentá de nuevo en 15 minutos.'),
});
