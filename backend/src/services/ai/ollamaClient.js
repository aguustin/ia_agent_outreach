import axios from 'axios';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

const client = axios.create({
  baseURL: env.ollama.baseUrl,
  timeout: env.ollama.timeoutMs,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Genera texto usando la API de Ollama.
 * Retorna el texto generado y metadata de uso.
 *
 * @param {string} prompt - Prompt completo a enviar
 * @param {object} options - Opciones opcionales (model, temperature, etc.)
 */
export async function generate(prompt, options = {}) {
  const model = options.model ?? env.ollama.model;

  const payload = {
    model,
    prompt,
    stream: false,
    options: {
      temperature: options.temperature ?? 0.7,
      top_p: options.topP ?? 0.9,
      num_predict: options.maxTokens ?? 1024,
    },
  };

  logger.debug('Ollama request', { model, promptLength: prompt.length });

  try {
    const { data } = await client.post('/api/generate', payload);

    logger.debug('Ollama response received', {
      model,
      evalCount: data.eval_count,
      totalDurationMs: Math.round((data.total_duration ?? 0) / 1e6),
    });

    return {
      text: data.response?.trim() ?? '',
      model: data.model,
      tokensUsed: data.eval_count ?? 0,
      durationMs: Math.round((data.total_duration ?? 0) / 1e6),
    };
  } catch (err) {
    const status = err.response?.status;
    const body = err.response?.data;

    if (status === 404) {
      throw new Error(`Modelo "${model}" no encontrado en Ollama. Ejecuta: ollama pull ${model}`);
    }
    if (err.code === 'ECONNREFUSED') {
      throw new Error(`No se puede conectar con Ollama en ${env.ollama.baseUrl}. ¿Está corriendo?`);
    }

    logger.error('Ollama generate error', { status, body, message: err.message });
    throw new Error(`Ollama error: ${err.message}`);
  }
}

/**
 * Verifica que Ollama esté disponible y el modelo configurado esté cargado.
 */
export async function healthCheck() {
  try {
    const { data } = await client.get('/api/tags', { timeout: 5000 });
    const models = data.models ?? [];
    const modelName = env.ollama.model;
    const available = models.some((m) => m.name.startsWith(modelName));

    return {
      online: true,
      models: models.map((m) => m.name),
      configured: modelName,
      modelAvailable: available,
    };
  } catch {
    return { online: false, models: [], configured: env.ollama.model, modelAvailable: false };
  }
}
