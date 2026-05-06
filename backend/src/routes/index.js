import { Router } from 'express';
import { param } from 'express-validator';
import { validate } from '../middleware/validate.js';
import leadsRouter from './leads.js';
import { getJobStatus, ollamaHealth, regenerateOutreach } from '../controllers/jobController.js';

const router = Router();

router.use('/leads', leadsRouter);

// Jobs status
router.get(
  '/jobs/:queue/:id',
  validate([param('queue').isIn(['scrape', 'enrich', 'ai']), param('id').notEmpty()]),
  getJobStatus
);

// Regenerar outreach de un lead analizado
router.post('/leads/:id/regenerate-outreach', validate([param('id').isMongoId()]), regenerateOutreach);

// Health checks
router.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));
router.get('/health/ollama', ollamaHealth);

export default router;
