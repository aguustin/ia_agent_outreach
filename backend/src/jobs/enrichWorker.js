import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import { QUEUE_NAMES, aiQueue } from './queues.js';
import { extractContactFromWebsite } from '../services/scraping/scraperService.js';
import { Lead } from '../models/Lead.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const AI_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5000 },
  removeOnComplete: { age: 300 },
  removeOnFail: { count: 50 },
};

async function processEnrichJob(job) {
  const { leadId } = job.data;

  const lead = await Lead.findById(leadId);
  if (!lead) {
    logger.warn('Lead not found for enrichment', { leadId });
    return { skipped: true };
  }

  await job.updateProgress(10);

  // ── Extracción de contacto ──────────────────────────────────────────────────
  const contactUpdate = {};
  const alreadyHasContact = lead.contact?.email && lead.contact?.phone;

  if (lead.website && !alreadyHasContact) {
    logger.info('Extracting contact from website', { leadId, website: lead.website });

    const { email, phone } = await extractContactFromWebsite(lead.website);

    // Solo sobreescribir campos que estaban vacíos
    if (email && !lead.contact?.email) contactUpdate['contact.email'] = email;
    if (phone && !lead.contact?.phone) contactUpdate['contact.phone'] = phone;

    logger.info('Contact extraction result', {
      leadId,
      hasEmail: !!email,
      hasPhone: !!phone,
    });
  }

  await job.updateProgress(70);

  // ── Actualizar lead ─────────────────────────────────────────────────────────
  await Lead.updateOne(
    { _id: leadId },
    { $set: { status: 'scraped', ...contactUpdate } }
  );

  // ── Auto-pipeline: enrich → IA ──────────────────────────────────────────────
  await aiQueue.add(
    'analyze-lead',
    { leadId },
    { ...AI_JOB_OPTIONS, jobId: leadId }
  );

  await job.updateProgress(100);

  return {
    leadId,
    enriched: Object.keys(contactUpdate).length > 0,
    fields: Object.keys(contactUpdate),
  };
}

export function startEnrichWorker() {
  const worker = new Worker(QUEUE_NAMES.ENRICH, processEnrichJob, {
    connection: redisConnection,
    concurrency: env.jobs.enrichJobConcurrency,
  });

  worker.on('completed', (job, result) => {
    logger.info('Enrich job completed', { jobId: job.id, result });
  });

  worker.on('failed', (job, err) => {
    logger.error('Enrich job failed', { jobId: job?.id, error: err.message });
  });

  logger.info('Enrich worker started', { concurrency: env.jobs.enrichJobConcurrency });
  return worker;
}
