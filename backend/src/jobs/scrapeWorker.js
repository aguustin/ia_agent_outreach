import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import { QUEUE_NAMES } from './queues.js';
import { scrapeGoogleMaps, mockScrapeLeads } from '../services/scraping/scraperService.js';
import { Lead } from '../models/Lead.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

async function processScrapeJob(job) {
  const { category, city, limit } = job.data;
  logger.info('Processing scrape job', { jobId: job.id, category, city, limit });

  await job.updateProgress(10);

  // En desarrollo usar mock para no necesitar Playwright corriendo
  const rawLeads = env.isDev
    ? mockScrapeLeads({ category, city, limit })
    : await scrapeGoogleMaps({ category, city, limit });

  await job.updateProgress(60);

  // Guardar con upsert para no duplicar
  const results = { created: 0, updated: 0, errors: 0 };

  for (const leadData of rawLeads) {
    try {
      const filter = { name: leadData.name, city: leadData.city ?? city };
      const update = {
        $setOnInsert: { status: 'raw', source: leadData.source ?? 'google_maps' },
        $set: {
          category: leadData.category ?? category,
          city: leadData.city ?? city,
          address: leadData.address,
          website: leadData.website,
          contact: leadData.contact,
          rating: leadData.rating,
          reviewCount: leadData.reviewCount,
          description: leadData.description,
          googleMapsUrl: leadData.googleMapsUrl,
        },
      };

      const result = await Lead.findOneAndUpdate(filter, update, {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      });

      if (result.createdAt?.getTime() === result.updatedAt?.getTime()) {
        results.created++;
      } else {
        results.updated++;
      }
    } catch (err) {
      logger.warn('Error saving lead', { name: leadData.name, error: err.message });
      results.errors++;
    }
  }

  await job.updateProgress(100);
  logger.info('Scrape job complete', { jobId: job.id, ...results });

  return results;
}

export function startScrapeWorker() {
  const worker = new Worker(QUEUE_NAMES.SCRAPE, processScrapeJob, {
    connection: redisConnection,
    concurrency: env.jobs.scrapeJobConcurrency,
  });

  worker.on('completed', (job, result) => {
    logger.info('Scrape job completed', { jobId: job.id, result });
  });

  worker.on('failed', (job, err) => {
    logger.error('Scrape job failed', { jobId: job?.id, error: err.message });
  });

  logger.info('Scrape worker started', { concurrency: env.jobs.scrapeJobConcurrency });
  return worker;
}
