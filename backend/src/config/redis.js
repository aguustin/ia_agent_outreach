import { env } from './env.js';

// Conexión compartida para BullMQ — IORedis instance
export const redisConnection = {
  host: env.redis.host,
  port: env.redis.port,
  ...(env.redis.password ? { password: env.redis.password } : {}),
  maxRetriesPerRequest: null, // requerido por BullMQ
};
