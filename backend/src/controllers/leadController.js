import { leadService } from '../services/leadService.js';
import path from 'path';
import fs from 'fs';

// GET /api/leads
export async function listLeads(req, res) {
  const result = await leadService.search(req.query);
  res.json({ success: true, ...result });
}

// GET /api/leads/:id
export async function getLead(req, res) {
  const lead = await leadService.findById(req.params.id);
  res.json({ success: true, data: lead });
}

// POST /api/leads
export async function createLead(req, res) {
  const lead = await leadService.create(req.body);
  res.status(201).json({ success: true, data: lead });
}

// PUT /api/leads/:id
export async function updateLead(req, res) {
  const lead = await leadService.update(req.params.id, req.body);
  res.json({ success: true, data: lead });
}

// DELETE /api/leads/:id
export async function deleteLead(req, res) {
  const result = await leadService.delete(req.params.id);
  res.json({ success: true, ...result });
}

// POST /api/leads/search
// Inicia un job de scraping y devuelve el jobId para polling
export async function searchLeads(req, res) {
  const { category, city, limit } = req.body;
  const result = await leadService.enqueueScrape({ category, city, limit });
  res.status(202).json({ success: true, ...result });
}

// POST /api/leads/:id/analyze
// Encola análisis IA para un lead específico
export async function analyzeLead(req, res) {
  const result = await leadService.enqueueAiAnalysis(req.params.id);
  res.status(202).json({ success: true, ...result });
}

// POST /api/leads/analyze-bulk
// Encola análisis IA para todos los leads sin analizar
export async function analyzeLeadsBulk(req, res) {
  // Whitelist: solo se permiten filtros seguros para evitar inyección NoSQL
  const { category, city } = req.body?.filter ?? {};
  const safeFilter = {};
  if (category) safeFilter.category = category;
  if (city) safeFilter.city = city;

  const result = await leadService.enqueueAiAnalysisBulk(safeFilter);
  res.status(202).json({ success: true, ...result });
}

// PATCH /api/leads/:id/outreach
export async function updateLeadOutreach(req, res) {
  const lead = await leadService.updateOutreach(req.params.id, req.body);
  res.json({ success: true, data: lead });
}

// GET /api/leads/export/csv
export async function exportCsv(req, res) {
  const filePath = await leadService.exportToXlsx(req.query);
  const filename = path.basename(filePath);

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const stream = fs.createReadStream(filePath);
  stream.pipe(res);
  stream.on('end', () => fs.unlink(filePath, () => {}));
  stream.on('error', () => {
    fs.unlink(filePath, () => {});
    res.status(500).end();
  });
}
