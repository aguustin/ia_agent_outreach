import { Lead } from '../models/Lead.js';
import { ApiError } from '../utils/ApiError.js';
import { parsePagination, buildPaginatedResponse } from '../utils/paginate.js';
import { scrapeQueue } from '../jobs/queues.js';
import { aiQueue } from '../jobs/queues.js';
import { createObjectCsvWriter } from 'csv-writer';
import path from 'path';
import os from 'os';

export const leadService = {
  async search(query) {
    const { page, limit, skip } = parsePagination(query);

    const filter = {};
    if (query.category) filter.category = new RegExp(query.category, 'i');
    if (query.city) filter.city = new RegExp(query.city, 'i');
    if (query.status) filter.status = query.status;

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

  async bulkCreate(leads) {
    const results = { created: [], errors: [] };

    for (const leadData of leads) {
      try {
        const lead = await Lead.create(leadData);
        results.created.push(lead.toObject());
      } catch (err) {
        results.errors.push({ data: leadData, error: err.message });
      }
    }

    return results;
  },

  async update(id, data) {
    const lead = await Lead.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();
    if (!lead) throw ApiError.notFound('Lead');
    return lead;
  },

  async delete(id) {
    const lead = await Lead.findByIdAndDelete(id);
    if (!lead) throw ApiError.notFound('Lead');
    return { deleted: true, id };
  },

  /**
   * Encola un job de scraping para buscar leads por categoría y ciudad.
   * El worker procesará el job y guardará los resultados en MongoDB.
   */
  async enqueueScrape({ category, city, limit = 20 }) {
    if (!category || !city) {
      throw ApiError.badRequest('category y city son requeridos');
    }

    const job = await scrapeQueue.add(
      'scrape-leads',
      { category, city, limit },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 50 },
      }
    );

    return { jobId: job.id, status: 'queued', category, city, limit };
  },

  /**
   * Encola análisis IA para un lead específico.
   */
  async enqueueAiAnalysis(leadId) {
    const lead = await Lead.findById(leadId);
    if (!lead) throw ApiError.notFound('Lead');
    if (lead.status === 'analyzing') {
      throw ApiError.conflict('El lead ya está siendo analizado');
    }

    await lead.updateOne({ status: 'analyzing' });

    const job = await aiQueue.add(
      'analyze-lead',
      { leadId: lead._id.toString() },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 50 },
      }
    );

    await lead.updateOne({ aiJobId: job.id });
    return { jobId: job.id, status: 'queued', leadId };
  },

  /**
   * Encola análisis IA para todos los leads sin analizar.
   */
  async enqueueAiAnalysisBulk(filter = {}) {
    const query = { status: { $in: ['raw', 'scraped'] }, ...filter };
    const leads = await Lead.find(query).select('_id').lean();

    const jobs = await Promise.all(
      leads.map((lead) =>
        aiQueue.add(
          'analyze-lead',
          { leadId: lead._id.toString() },
          {
            attempts: 3,
            backoff: { type: 'exponential', delay: 5000 },
          }
        )
      )
    );

    return { queued: jobs.length, leadIds: leads.map((l) => l._id) };
  },

  async exportToCsv(query) {
    const filter = {};
    if (query.category) filter.category = new RegExp(query.category, 'i');
    if (query.city) filter.city = new RegExp(query.city, 'i');
    if (query.status) filter.status = query.status;

    const leads = await Lead.find(filter).sort({ createdAt: -1 }).limit(1000).lean();

    const filePath = path.join(os.tmpdir(), `leads_export_${Date.now()}.csv`);

    const csvWriter = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'name', title: 'Nombre' },
        { id: 'category', title: 'Rubro' },
        { id: 'city', title: 'Ciudad' },
        { id: 'website', title: 'Website' },
        { id: 'email', title: 'Email' },
        { id: 'phone', title: 'Teléfono' },
        { id: 'address', title: 'Dirección' },
        { id: 'rating', title: 'Rating' },
        { id: 'status', title: 'Estado' },
        { id: 'summary', title: 'Análisis IA' },
        { id: 'outreachMessage', title: 'Mensaje Outreach' },
        { id: 'createdAt', title: 'Fecha creación' },
      ],
    });

    const rows = leads.map((l) => ({
      name: l.name,
      category: l.category,
      city: l.city,
      website: l.website ?? '',
      email: l.contact?.email ?? '',
      phone: l.contact?.phone ?? '',
      address: l.address ?? '',
      rating: l.rating ?? '',
      status: l.status,
      summary: l.aiAnalysis?.summary ?? '',
      outreachMessage: l.aiAnalysis?.outreachMessage ?? '',
      createdAt: l.createdAt?.toISOString() ?? '',
    }));

    await csvWriter.writeRecords(rows);
    return filePath;
  },
};
