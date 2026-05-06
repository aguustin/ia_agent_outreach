import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis.js';

export const QUEUE_NAMES = {
  SCRAPE: 'scrape-leads',
  ENRICH: 'enrich-leads',
  AI: 'ai-analysis',
};

export const scrapeQueue = new Queue(QUEUE_NAMES.SCRAPE, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
  },
});

export const enrichQueue = new Queue(QUEUE_NAMES.ENRICH, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: { age: 300 },
    removeOnFail: { count: 50 },
  },
});

export const aiQueue = new Queue(QUEUE_NAMES.AI, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { age: 300 }, // jobId se libera a los 5min — permite re-análisis
    removeOnFail: { count: 50 },
  },
});
