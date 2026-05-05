/**
 * Entry point para el proceso worker separado.
 * Se ejecuta con: npm run worker
 * Corre en un proceso Node.js independiente de la API.
 */
import 'dotenv/config';
import { connectDatabase } from '../config/database.js';
import { startScrapeWorker } from './scrapeWorker.js';
import { startAiWorker } from './aiWorker.js';
import { logger } from '../config/logger.js';

async function bootstrap() {
  logger.info('Starting workers...');

  await connectDatabase();

  const scrapeWorker = startScrapeWorker();
  const aiWorker = startAiWorker();

  logger.info('All workers running');

  async function shutdown(signal) {
    logger.info(`Received ${signal}, shutting down workers...`);
    await Promise.allSettled([scrapeWorker.close(), aiWorker.close()]);
    process.exit(0);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error('Worker bootstrap failed', { error: err.message });
  process.exit(1);
});
