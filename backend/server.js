import 'dotenv/config';
import app from './src/app.js';
import { connectDatabase } from './src/config/database.js';
import { startScrapeWorker } from './src/jobs/scrapeWorker.js';
import { startEnrichWorker } from './src/jobs/enrichWorker.js';
import { startAiWorker } from './src/jobs/aiWorker.js';
import { env } from './src/config/env.js';
import { logger } from './src/config/logger.js';

async function bootstrap() {
  await connectDatabase();

  // En desarrollo, levantamos los workers en el mismo proceso.
  // En producción, corren con: npm run worker (proceso separado).
  if (env.isDev) {
    startScrapeWorker();
    startEnrichWorker();
    startAiWorker();
    logger.info('Workers started in-process (dev mode)');
  }

  const server = app.listen(env.port, () => {
    logger.info(`API listening on http://localhost:${env.port}`);
    logger.info(`Environment: ${env.nodeEnv}`);
  });

  async function shutdown(signal) {
    logger.info(`${signal} received — shutting down`);
    server.close(async () => {
      logger.info('HTTP server closed');
      process.exit(0);
    });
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
