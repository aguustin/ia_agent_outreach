import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import { QUEUE_NAMES, enrichQueue } from './queues.js';
import { scrapeGoogleMaps, mockScrapeLeads } from '../services/scraping/scraperService.js';
import { Lead } from '../models/Lead.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const ENRICH_JOB_OPTIONS = {
  attempts: 2, // enriquecimiento es best-effort, no crítico
  backoff: { type: 'exponential', delay: 3000 },
  removeOnComplete: { age: 300 },
  removeOnFail: { count: 50 },
};

async function processScrapeJob(job) {
  const { category, city, limit } = job.data;
  logger.info('Processing scrape job', { jobId: job.id, category, city, limit });

  await job.updateProgress(10);

  const rawLeads = env.isDev
    ? mockScrapeLeads({ category, city, limit })
    : await scrapeGoogleMaps({ category, city, limit });

  await job.updateProgress(60);

  // ── Guardar leads en MongoDB ────────────────────────────────────────────────
  const results = { created: 0, updated: 0, errors: 0 };
  const unanalyzedIds = []; // IDs de leads que aún no pasaron por IA

  for (const leadData of rawLeads) {
    try {
      const filter = { name: leadData.name, city: leadData.city ?? city };
      const update = {
        $setOnInsert: {
          status: 'raw',
          source: leadData.source ?? 'google_maps',
          // contact solo se escribe en la inserción inicial para no sobreescribir
          // datos enriquecidos por el enrichWorker en re-scrapes posteriores
          contact: leadData.contact ?? {},
        },
        $set: {
          category: leadData.category ?? category,
          city: leadData.city ?? city,
          address: leadData.address,
          website: leadData.website,
          rating: leadData.rating,
          reviewCount: leadData.reviewCount,
          description: leadData.description,
          googleMapsUrl: leadData.googleMapsUrl,
        },
      };

      const { value: lead, lastErrorObject } = await Lead.findOneAndUpdate(filter, update, {
        upsert: true,
        new: true,
        rawResult: true,
        setDefaultsOnInsert: true,
      });

      const isNew = !lastErrorObject?.updatedExisting;
      if (isNew) results.created++;
      else results.updated++;

      // Solo encolar leads que no fueron analizados todavía
      if (lead.status === 'raw') {
        unanalyzedIds.push(lead._id.toString());
      }
    } catch (err) {
      logger.warn('Error saving lead', { name: leadData.name, error: err.message });
      results.errors++;
    }
  }

  await job.updateProgress(80);

  // ── Auto-pipeline: scrape → enrich → IA ───────────────────────────────────
  if (unanalyzedIds.length > 0) {
    // 'scraping' indica que el lead está esperando enriquecimiento de contacto
    await Lead.updateMany(
      { _id: { $in: unanalyzedIds } },
      { $set: { status: 'scraping' } }
    );

    await enrichQueue.addBulk(
      unanalyzedIds.map((leadId) => ({
        name: 'enrich-lead',
        data: { leadId },
        opts: { ...ENRICH_JOB_OPTIONS, jobId: leadId },
      }))
    );

    logger.info('Enrich jobs auto-enqueued', { count: unanalyzedIds.length, category, city });
  }

  await job.updateProgress(100);

  const summary = { ...results, queued: unanalyzedIds.length };
  logger.info('Scrape job complete', { jobId: job.id, ...summary });
  return summary;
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
