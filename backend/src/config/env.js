import 'dotenv/config';

function required(key) {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

function optional(key, defaultValue) {
  return process.env[key] ?? defaultValue;
}

export const env = {
  port: parseInt(optional('PORT', '3001'), 10),
  nodeEnv: optional('NODE_ENV', 'development'),
  isDev: optional('NODE_ENV', 'development') === 'development',

  mongodb: {
    uri: optional('MONGODB_URI', 'mongodb://localhost:27017/ia_outreach'),
  },

  redis: {
    host: optional('REDIS_HOST', 'localhost'),
    port: parseInt(optional('REDIS_PORT', '6379'), 10),
    password: optional('REDIS_PASSWORD', '') || undefined,
  },

  ollama: {
    baseUrl: optional('OLLAMA_BASE_URL', 'http://localhost:11434'),
    model: optional('OLLAMA_MODEL', 'llama3'),
    timeoutMs: parseInt(optional('OLLAMA_TIMEOUT_MS', '120000'), 10),
  },

  scraping: {
    concurrency: parseInt(optional('SCRAPING_CONCURRENCY', '3'), 10),
    timeoutMs: parseInt(optional('SCRAPING_TIMEOUT_MS', '30000'), 10),
    googleMapsBaseUrl: optional('GOOGLE_MAPS_BASE_URL', 'https://www.google.com/maps/search/'),
  },

  jobs: {
    scrapeJobConcurrency: parseInt(optional('SCRAPE_JOB_CONCURRENCY', '2'), 10),
    enrichJobConcurrency: parseInt(optional('ENRICH_JOB_CONCURRENCY', '5'), 10),
    aiJobConcurrency: parseInt(optional('AI_JOB_CONCURRENCY', '3'), 10),
    maxRetries: parseInt(optional('JOB_MAX_RETRIES', '3'), 10),
    backoffDelayMs: parseInt(optional('JOB_BACKOFF_DELAY_MS', '5000'), 10),
  },

  frontendUrl: optional('FRONTEND_URL', 'http://localhost:5173'),
};
