import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import { QUEUE_NAMES } from './queues.js';
import { aiService } from '../services/ai/aiService.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

async function processAiJob(job) {
  const { leadId } = job.data;
  logger.info('Processing AI job', { jobId: job.id, leadId });

  await job.updateProgress(5);
  const result = await aiService.analyzeLead(leadId);
  await job.updateProgress(100);

  return { leadId, status: 'analyzed', tokensUsed: result.aiAnalysis.tokensUsed };
}

export function startAiWorker() {
  const worker = new Worker(QUEUE_NAMES.AI, processAiJob, {
    connection: redisConnection,
    concurrency: env.jobs.aiJobConcurrency,
    // Limitar a 1 job a la vez si el modelo es lento
    limiter: { max: env.jobs.aiJobConcurrency, duration: 1000 },
  });

  worker.on('completed', (job, result) => {
    logger.info('AI job completed', { jobId: job.id, result });
  });

  worker.on('failed', (job, err) => {
    logger.error('AI job failed', { jobId: job?.id, error: err.message });
  });

  worker.on('progress', (job, progress) => {
    logger.debug('AI job progress', { jobId: job.id, progress });
  });

  logger.info('AI worker started', { concurrency: env.jobs.aiJobConcurrency });
  return worker;
}
