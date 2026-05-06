import { generate } from './ollamaClient.js';
import { buildAnalysisPrompt, buildOutreachPrompt } from './prompts.js';
import { Lead } from '../../models/Lead.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../config/logger.js';
import { env } from '../../config/env.js';

/**
 * Extrae JSON de la respuesta del modelo.
 * Ollama a veces añade texto antes/después del JSON.
 */
function mockAnalyzeLead(lead) {
  const name = lead.name;
  const category = lead.category;
  const city = lead.city;
  return {
    aiAnalysis: {
      summary: `${name} es un negocio de ${category} en ${city} con oportunidades de mejora digital.`,
      painPoints: ['Baja visibilidad online', 'Sin estrategia de captación de clientes', 'Presencia en redes sociales débil'],
      opportunities: ['SEO local', 'Campaña de email marketing', 'Automatización de seguimiento'],
      outreachMessage: `Asunto: Una idea para ${name}\n\nHola, investigué ${name} y vi que tienen potencial sin explotar en ${city}. Tengo una propuesta concreta que podría generar resultados en 30 días. ¿Tienen 15 minutos esta semana?\n\nAgustín`,
      model: 'mock-dev',
      generatedAt: new Date(),
      tokensUsed: 0,
    },
  };
}

function extractJson(text) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error(`No se encontró JSON en la respuesta: ${text.slice(0, 200)}`);
  return JSON.parse(match[0]);
}

export const aiService = {
  /**
   * Analiza un negocio y genera el mensaje de outreach.
   * Actualiza el Lead en la base de datos con los resultados.
   */
  async analyzeLead(leadId) {
    const lead = await Lead.findById(leadId);
    if (!lead) throw ApiError.notFound('Lead');

    // Marcar como 'analyzing' al inicio del job, no solo al encolarlo.
    // Necesario cuando el job viene del pipeline automático (enrichWorker),
    // que encola directo a aiQueue sin pasar por leadService.enqueueAiAnalysis().
    await lead.updateOne({ status: 'analyzing' });

    logger.info('Starting AI analysis', { leadId, name: lead.name });

    if (env.isDev) {
      const { aiAnalysis } = mockAnalyzeLead(lead);
      await lead.updateOne({ status: 'analyzed', aiAnalysis, errorMessage: null });
      logger.info('AI analysis complete (mock)', { leadId });
      return { leadId, aiAnalysis };
    }

    try {
      // ── Paso 1: Análisis del negocio ──────────────────────────────────
      const analysisPrompt = buildAnalysisPrompt(lead);
      const analysisResult = await generate(analysisPrompt, { temperature: 0.3, maxTokens: 512 });

      let analysis;
      try {
        analysis = extractJson(analysisResult.text);
      } catch (parseErr) {
        throw new Error(`Error parsing analysis JSON: ${parseErr.message}`);
      }

      logger.info('Analysis complete', { leadId, score: analysis.digitalPresenceScore });

      // ── Paso 2: Generación de mensaje outreach ────────────────────────
      const outreachPrompt = buildOutreachPrompt(lead, analysis);
      const outreachResult = await generate(outreachPrompt, { temperature: 0.7, maxTokens: 512 });

      let outreach;
      try {
        outreach = extractJson(outreachResult.text);
      } catch (parseErr) {
        throw new Error(`Error parsing outreach JSON: ${parseErr.message}`);
      }

      logger.info('Outreach message generated', { leadId, wordCount: outreach.wordCount });

      // ── Paso 3: Actualizar Lead ───────────────────────────────────────
      const aiAnalysis = {
        summary: analysis.summary,
        painPoints: analysis.painPoints ?? [],
        opportunities: analysis.opportunities ?? [],
        outreachMessage: `Asunto: ${outreach.subject}\n\n${outreach.body}`,
        model: analysisResult.model,
        generatedAt: new Date(),
        tokensUsed: (analysisResult.tokensUsed ?? 0) + (outreachResult.tokensUsed ?? 0),
      };

      await lead.updateOne({ status: 'analyzed', aiAnalysis, errorMessage: null });

      return { leadId, analysis, outreach, aiAnalysis };
    } catch (err) {
      logger.error('AI analysis failed', { leadId, error: err.message });
      await lead.updateOne({ status: 'error', errorMessage: err.message });
      throw err;
    }
  },

  /**
   * Regenera solo el mensaje outreach (sin re-analizar).
   * Útil si el análisis existe pero el mensaje no convenció.
   */
  async regenerateOutreach(leadId) {
    const lead = await Lead.findById(leadId);
    if (!lead) throw ApiError.notFound('Lead');
    if (!lead.aiAnalysis?.summary) {
      throw ApiError.badRequest('El lead no tiene análisis previo. Usa /analyze primero.');
    }

    if (env.isDev) {
      const { aiAnalysis } = mockAnalyzeLead(lead);
      await lead.updateOne({
        'aiAnalysis.outreachMessage': aiAnalysis.outreachMessage,
        'aiAnalysis.generatedAt': new Date(),
      });
      return { leadId, message: aiAnalysis.outreachMessage };
    }

    const outreachPrompt = buildOutreachPrompt(lead, lead.aiAnalysis);
    const result = await generate(outreachPrompt, { temperature: 0.9, maxTokens: 512 });

    const outreach = extractJson(result.text);
    const newMessage = `Asunto: ${outreach.subject}\n\n${outreach.body}`;

    await lead.updateOne({
      'aiAnalysis.outreachMessage': newMessage,
      'aiAnalysis.generatedAt': new Date(),
    });

    return { leadId, outreach, message: newMessage };
  },
};
