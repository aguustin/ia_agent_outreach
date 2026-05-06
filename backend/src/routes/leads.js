import { Router } from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validate.js';
import { heavyLimiter } from '../middleware/rateLimiter.js';
import {
  listLeads,
  getLead,
  createLead,
  updateLead,
  deleteLead,
  searchLeads,
  analyzeLead,
  analyzeLeadsBulk,
  updateLeadOutreach,
  exportCsv,
} from '../controllers/leadController.js';

const router = Router();

// ── Exportación (antes de :id para no colisionar) ──────────────────────────
router.get('/export/csv', exportCsv);

// ── Listado y creación ─────────────────────────────────────────────────────
router.get('/', listLeads);

router.post(
  '/',
  validate([
    body('name').notEmpty().withMessage('name es requerido').trim(),
    body('category').notEmpty().withMessage('category es requerido').trim(),
    body('city').notEmpty().withMessage('city es requerido').trim(),
    body('website').optional().isURL().withMessage('website debe ser una URL válida'),
    body('contact.email').optional().isEmail().withMessage('email inválido'),
    body('rating').optional().isFloat({ min: 0, max: 5 }).withMessage('rating debe estar entre 0 y 5'),
  ]),
  createLead
);

// ── Búsqueda via scraping (encola job) ─────────────────────────────────────
router.post(
  '/search',
  heavyLimiter,
  validate([
    body('category').notEmpty().withMessage('category es requerido'),
    body('city').notEmpty().withMessage('city es requerido'),
    body('limit').optional().isInt({ min: 1, max: 50 }),
  ]),
  searchLeads
);

// ── Análisis IA bulk ───────────────────────────────────────────────────────
router.post('/analyze-bulk', heavyLimiter, analyzeLeadsBulk);

// ── Operaciones por ID ─────────────────────────────────────────────────────
router.get('/:id', validate([param('id').isMongoId()]), getLead);
router.put(
  '/:id',
  validate([
    param('id').isMongoId(),
    body('name').optional().notEmpty().trim(),
    body('category').optional().notEmpty().trim(),
    body('city').optional().notEmpty().trim(),
    body('website').optional().isURL().withMessage('website debe ser una URL válida'),
    body('contact.email').optional().isEmail().withMessage('email inválido'),
    body('rating').optional().isFloat({ min: 0, max: 5 }).withMessage('rating debe estar entre 0 y 5'),
    body('address').optional().trim(),
    body('description').optional().trim(),
  ]),
  updateLead
);
router.delete('/:id', validate([param('id').isMongoId()]), deleteLead);

// ── Análisis IA individual ─────────────────────────────────────────────────
router.post('/:id/analyze', validate([param('id').isMongoId()]), analyzeLead);

// ── Gestión de outreach ────────────────────────────────────────────────────
router.patch(
  '/:id/outreach',
  validate([
    param('id').isMongoId(),
    body('status')
      .isIn(['pending', 'sent', 'replied', 'closed'])
      .withMessage('status debe ser: pending, sent, replied o closed'),
  ]),
  updateLeadOutreach
);

export default router;
