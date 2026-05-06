import axios from 'axios';

export const apiClient = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

// Interceptor: elimina params vacíos antes de cada request
// Evita enviar ?category=&city=&status= cuando no hay filtros activos
apiClient.interceptors.request.use((config) => {
  if (config.params) {
    config.params = Object.fromEntries(
      Object.entries(config.params).filter(([, v]) => v !== '' && v != null)
    );
  }
  return config;
});

// Interceptor: normaliza errores
apiClient.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const message = err.response?.data?.error ?? err.message ?? 'Error desconocido';
    const details = err.response?.data?.details ?? null;
    const error = new Error(message);
    error.status = err.response?.status;
    error.details = details;
    return Promise.reject(error);
  }
);
