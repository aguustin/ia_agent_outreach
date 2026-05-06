import { scrapeQueue, enrichQueue, aiQueue } from '../jobs/queues.js';
import { ApiError } from '../utils/ApiError.js';
import { aiService } from '../services/ai/aiService.js';
import { healthCheck } from '../services/ai/ollamaClient.js';

// GET /api/jobs/:queue/:id
export async function getJobStatus(req, res) {
  const { queue, id } = req.params;

  const queueMap = { scrape: scrapeQueue, enrich: enrichQueue, ai: aiQueue };
  const q = queueMap[queue];
  if (!q) throw ApiError.notFound('Queue');

  const job = await q.getJob(id);
  if (!job) throw ApiError.notFound('Job');

  const state = await job.getState();
  const progress = job.progress;

  res.json({
    success: true,
    data: {
      id: job.id,
      queue,
      state,
      progress,
      data: job.data,
      result: job.returnvalue,
      failedReason: job.failedReason,
      timestamp: job.timestamp,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn,
    },
  });
}

// POST /api/leads/:id/regenerate-outreach
export async function regenerateOutreach(req, res) {
  const result = await aiService.regenerateOutreach(req.params.id);
  res.json({ success: true, data: result });
}

// GET /api/health/ollama
export async function ollamaHealth(req, res) {
  const status = await healthCheck();
  const httpStatus = status.online ? 200 : 503;
  res.status(httpStatus).json({ success: status.online, data: status });
}
