import { apiClient } from './client.js';

export const leadsApi = {
  list: (params) => apiClient.get('/leads', { params }),

  getById: (id) => apiClient.get(`/leads/${id}`),

  create: (data) => apiClient.post('/leads', data),

  update: (id, data) => apiClient.put(`/leads/${id}`, data),

  delete: (id) => apiClient.delete(`/leads/${id}`),

  /** Encola job de scraping → devuelve { jobId } */
  search: (data) => apiClient.post('/leads/search', data),

  /** Encola análisis IA de un lead */
  analyze: (id) => apiClient.post(`/leads/${id}/analyze`),

  /** Encola análisis IA para todos los leads sin analizar */
  analyzeBulk: (filter = {}) => apiClient.post('/leads/analyze-bulk', { filter }),

  /** Regenera solo el mensaje outreach */
  regenerateOutreach: (id) => apiClient.post(`/leads/${id}/regenerate-outreach`),

  /** Descarga XLSX */
  exportXlsx: (params) => {
    const filtered = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const query = new URLSearchParams(filtered).toString();
    window.location.href = `/api/leads/export/csv?${query}`;
  },

  /** Polling de estado de job */
  getJobStatus: (queue, jobId) => apiClient.get(`/jobs/${queue}/${jobId}`),

  /** Actualiza el estado de outreach de un lead */
  updateOutreach: (id, status) => apiClient.patch(`/leads/${id}/outreach`, { status }),

  /** Health de Ollama */
  ollamaHealth: () => apiClient.get('/health/ollama'),
};
