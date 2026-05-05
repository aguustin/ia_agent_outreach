import axios from 'axios';

export const apiClient = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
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
