import 'dotenv/config';
import app from './src/app.js';
import { connectDatabase, disconnectDatabase } from './src/config/database.js';
import { startScrapeWorker } from './src/jobs/scrapeWorker.js';
import { startEnrichWorker } from './src/jobs/enrichWorker.js';
import { startAiWorker } from './src/jobs/aiWorker.js';
import { scrapeQueue, enrichQueue, aiQueue } from './src/jobs/queues.js';
import { env } from './src/config/env.js';
import { logger } from './src/config/logger.js';

async function bootstrap() {
  await connectDatabase();

  // En desarrollo, levantamos los workers en el mismo proceso.
  // En producción, corren con: npm run worker (proceso separado).
  const workers = [];
  if (env.isDev) {
    workers.push(startScrapeWorker(), startEnrichWorker(), startAiWorker());
    logger.info('Workers started in-process (dev mode)');
  }

  const server = app.listen(env.port, () => {
    logger.info(`API listening on http://localhost:${env.port}`);
    logger.info(`Environment: ${env.nodeEnv}`);
  });

  async function shutdown(signal) {
    logger.info(`${signal} received — shutting down`);

    // Force-exit si el shutdown tarda demasiado (ej: job colgado)
    const timeout = setTimeout(() => {
      logger.error('Graceful shutdown timed out — forcing exit');
      process.exit(1);
    }, 15_000);
    timeout.unref();

    // 1. Dejar de aceptar conexiones HTTP nuevas
    server.close();
    server.closeAllConnections?.(); // cierra keep-alive idle (Node 18.2+)

    // 2. Esperar que los jobs activos terminen (solo en dev, donde los workers corren aquí)
    if (workers.length > 0) {
      await Promise.allSettled(workers.map((w) => w.close()));
      logger.info('Workers closed');
    }

    // 3. Cerrar colas BullMQ (libera conexiones IORedis internas)
    await Promise.allSettled([scrapeQueue.close(), enrichQueue.close(), aiQueue.close()]);
    logger.info('Queues closed');

    // 4. Cerrar MongoDB
    await disconnectDatabase();

    logger.info('Graceful shutdown complete');
    clearTimeout(timeout);
    process.exit(0);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { error: err.message, stack: err.stack });
    process.exit(1);
  });
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', { reason });
    process.exit(1);
  });
}

bootstrap().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
