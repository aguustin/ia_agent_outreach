/**
 * Entry point para el proceso worker separado.
 * Se ejecuta con: npm run worker
 * Corre en un proceso Node.js independiente de la API.
 */
import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { startScrapeWorker } from './scrapeWorker.js';
import { startEnrichWorker } from './enrichWorker.js';
import { startAiWorker } from './aiWorker.js';
import { scrapeQueue, enrichQueue, aiQueue } from './queues.js';
import { logger } from '../config/logger.js';

async function bootstrap() {
  logger.info('Starting workers...');

  await connectDatabase();

  const scrapeWorker = startScrapeWorker();
  const enrichWorker = startEnrichWorker();
  const aiWorker = startAiWorker();

  logger.info('All workers running');

  async function shutdown(signal) {
    logger.info(`Received ${signal}, shutting down workers...`);

    // Force-exit si el shutdown tarda demasiado (ej: job colgado)
    const timeout = setTimeout(() => {
      logger.error('Graceful shutdown timed out — forcing exit');
      process.exit(1);
    }, 15_000);
    timeout.unref();

    // 1. Esperar que los jobs activos terminen antes de cerrar
    await Promise.allSettled([scrapeWorker.close(), enrichWorker.close(), aiWorker.close()]);
    logger.info('Workers closed');

    // 2. Cerrar colas BullMQ (libera conexiones IORedis internas)
    await Promise.allSettled([scrapeQueue.close(), enrichQueue.close(), aiQueue.close()]);
    logger.info('Queues closed');

    // 3. Cerrar MongoDB
    await disconnectDatabase();

    logger.info('Graceful shutdown complete');
    clearTimeout(timeout);
    process.exit(0);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception in worker process', { error: err.message, stack: err.stack });
    process.exit(1);
  });
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection in worker process', { reason });
    process.exit(1);
  });
}

bootstrap().catch((err) => {
  logger.error('Worker bootstrap failed', { error: err.message });
  process.exit(1);
});
