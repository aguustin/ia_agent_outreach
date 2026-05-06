import { Lead } from '../models/Lead.js';
import { ApiError } from '../utils/ApiError.js';
import { parsePagination, buildPaginatedResponse } from '../utils/paginate.js';
import { scrapeQueue, aiQueue } from '../jobs/queues.js';
import ExcelJS from 'exceljs';
import path from 'path';
import os from 'os';

// Escapa caracteres especiales de regex para evitar inyección y usar índice (prefix scan)
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const leadService = {
  async search(query) {
    const { page, limit, skip } = parsePagination(query);

    const filter = {};
    // Anchored regex: usa el índice de MongoDB como prefix scan (no full-scan)
    if (query.category) filter.category = new RegExp('^' + escapeRegex(query.category), 'i');
    if (query.city) filter.city = new RegExp('^' + escapeRegex(query.city), 'i');
    if (query.status) filter.status = query.status;
    if (query.outreachStatus) {
      const valid = ['pending', 'sent', 'replied', 'closed'];
      if (!valid.includes(query.outreachStatus)) {
        throw ApiError.badRequest(`outreachStatus inválido. Valores aceptados: ${valid.join(', ')}`);
      }
      filter.outreachStatus = query.outreachStatus;
    }

    const [data, total] = await Promise.all([
      Lead.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Lead.countDocuments(filter),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  },

  async findById(id) {
    const lead = await Lead.findById(id).lean();
    if (!lead) throw ApiError.notFound('Lead');
    return lead;
  },

  async create(data) {
    try {
      const lead = await Lead.create(data);
      return lead.toObject();
    } catch (err) {
      if (err.code === 11000) {
        throw ApiError.conflict(`Lead "${data.name}" ya existe en ${data.city}`);
      }
      throw err;
    }
  },

  // Fix: insertMany con ordered:false — un único roundtrip a MongoDB, errores parciales no detienen el batch
  async bulkCreate(leads) {
    try {
      const result = await Lead.insertMany(leads, { ordered: false });
      return { created: result.length, errors: [] };
    } catch (err) {
      if (err.name === 'MongoBulkWriteError') {
        const created = err.result?.insertedCount ?? 0;
        const errors = (err.writeErrors ?? []).map((e) => ({
          data: leads[e.index],
          error: e.errmsg,
        }));
        return { created, errors };
      }
      throw err;
    }
  },

  async update(id, data) {
    // Whitelist: el cliente no puede sobrescribir campos del pipeline (status, aiAnalysis, etc.)
    const ALLOWED_FIELDS = ['name', 'category', 'city', 'website', 'contact', 'address', 'description', 'rating', 'reviewCount', 'googleMapsUrl', 'sourceId'];
    const safeData = Object.fromEntries(Object.entries(data).filter(([k]) => ALLOWED_FIELDS.includes(k)));

    const lead = await Lead.findByIdAndUpdate(id, { $set: safeData }, { new: true, runValidators: true }).lean();
    if (!lead) throw ApiError.notFound('Lead');
    return lead;
  },

  async delete(id) {
    const lead = await Lead.findByIdAndDelete(id);
    if (!lead) throw ApiError.notFound('Lead');
    return { deleted: true, id };
  },

  async enqueueScrape({ category, city, limit = 20 }) {
    if (!category || !city) {
      throw ApiError.badRequest('category y city son requeridos');
    }

    // Deduplicación: evita lanzar dos scrapes idénticos en paralelo
    const jobId = `scrape-${category.toLowerCase().trim()}-${city.toLowerCase().trim()}`;
    const existing = await scrapeQueue.getJob(jobId);
    if (existing) {
      const state = await existing.getState();
      if (['waiting', 'active', 'delayed'].includes(state)) {
        return { jobId: existing.id, status: 'already_queued', category, city, limit };
      }
    }

    const job = await scrapeQueue.add(
      'scrape-leads',
      { category, city, limit },
      {
        jobId,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 60 }, // libera el jobId al minuto — permite re-scrape rápido
        removeOnFail: { count: 50 },
      }
    );

    return { jobId: job.id, status: 'queued', category, city, limit };
  },

  async enqueueAiAnalysis(leadId) {
    const lead = await Lead.findById(leadId);
    if (!lead) throw ApiError.notFound('Lead');
    if (lead.status === 'analyzing') {
      throw ApiError.conflict('El lead ya está siendo analizado');
    }

    // Si el job anterior falló y sigue en Redis, lo removemos para poder reintentar.
    // Sin esto, BullMQ devuelve el job fallido sin crear uno nuevo (jobId ya existe).
    const existingJob = await aiQueue.getJob(lead._id.toString());
    if (existingJob) {
      const state = await existingJob.getState();
      if (state === 'failed') await existingJob.remove();
    }

    await lead.updateOne({ status: 'analyzing' });

    const job = await aiQueue.add(
      'analyze-lead',
      { leadId: lead._id.toString() },
      {
        jobId: lead._id.toString(),     // deduplicación: un lead = un job activo
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 300 }, // libera el jobId a los 5min de completarse
        removeOnFail: { count: 50 },
      }
    );

    await lead.updateOne({ aiJobId: job.id });
    return { jobId: job.id, status: 'queued', leadId };
  },

  // Fix: cursor + batches de 100 + addBulk — no carga todos los IDs en RAM ni lanza Promise.all masivo
  async enqueueAiAnalysisBulk(filter = {}) {
    const BATCH_SIZE = 100;
    const query = { status: { $in: ['raw', 'scraped'] }, ...filter };

    let queued = 0;
    const cursor = Lead.find(query).select('_id').lean().cursor();
    let batch = [];

    for await (const lead of cursor) {
      batch.push({
        name: 'analyze-lead',
        data: { leadId: lead._id.toString() },
        opts: {
          jobId: lead._id.toString(),     // deduplicación: si ya está encolado, se ignora
          attempts: 3,
          backoff: { type: 'exponential', delay: 5000 },
          removeOnComplete: { age: 300 },
          removeOnFail: { count: 50 },
        },
      });

      if (batch.length >= BATCH_SIZE) {
        await aiQueue.addBulk(batch);
        queued += batch.length;
        batch = [];
      }
    }

    if (batch.length > 0) {
      await aiQueue.addBulk(batch);
      queued += batch.length;
    }

    return { queued };
  },

  async exportToXlsx(query) {
    const filter = {};
    if (query.category) filter.category = new RegExp('^' + escapeRegex(query.category), 'i');
    if (query.city) filter.city = new RegExp('^' + escapeRegex(query.city), 'i');
    if (query.status) filter.status = query.status;
    if (query.outreachStatus) filter.outreachStatus = query.outreachStatus;

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Leads');

    sheet.columns = [
      { header: 'Nombre',           key: 'name',            width: 30 },
      { header: 'Rubro',            key: 'category',        width: 20 },
      { header: 'Ciudad',           key: 'city',            width: 20 },
      { header: 'Website',          key: 'website',         width: 35 },
      { header: 'Email',            key: 'email',           width: 30 },
      { header: 'Teléfono',         key: 'phone',           width: 20 },
      { header: 'Dirección',        key: 'address',         width: 40 },
      { header: 'Rating',           key: 'rating',          width: 10 },
      { header: 'Estado',           key: 'status',          width: 15 },
      { header: 'Análisis IA',      key: 'summary',         width: 50 },
      { header: 'Mensaje Outreach', key: 'outreachMessage', width: 60 },
      { header: 'Estado Outreach',  key: 'outreachStatus',  width: 18 },
      { header: 'Fecha Envío',      key: 'outreachSentAt',  width: 25 },
      { header: 'Fecha creación',   key: 'createdAt',       width: 25 },
    ];

    sheet.getRow(1).font = { bold: true };

    const cursor = Lead.find(filter).sort({ createdAt: -1 }).lean().cursor();
    for await (const l of cursor) {
      sheet.addRow({
        name:            l.name,
        category:        l.category,
        city:            l.city,
        website:         l.website ?? '',
        email:           l.contact?.email ?? '',
        phone:           l.contact?.phone ?? '',
        address:         l.address ?? '',
        rating:          l.rating ?? '',
        status:          l.status,
        summary:         l.aiAnalysis?.summary ?? '',
        outreachMessage: l.aiAnalysis?.outreachMessage ?? '',
        outreachStatus:  l.outreachStatus ?? '',
        outreachSentAt:  l.outreachSentAt?.toISOString() ?? '',
        createdAt:       l.createdAt?.toISOString() ?? '',
      });
    }

    const filePath = path.join(os.tmpdir(), `leads_export_${Date.now()}.xlsx`);
    await workbook.xlsx.writeFile(filePath);
    return filePath;
  },

  async updateOutreach(id, { status }) {
    const lead = await Lead.findById(id);
    if (!lead) throw ApiError.notFound('Lead');

    if (lead.status !== 'analyzed') {
      throw ApiError.badRequest('El lead debe tener análisis IA completado antes de gestionar el outreach');
    }

    const update = { outreachStatus: status };

    // Registrar fecha de envío automáticamente la primera vez que se marca como 'sent'
    if (status === 'sent' && !lead.outreachSentAt) {
      update.outreachSentAt = new Date();
    }

    return Lead.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true }).lean();
  },
};
