import { chromium } from 'playwright';
import axios from 'axios';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

/**
 * Extrae leads de Google Maps buscando por categoría y ciudad.
 * Retorna un array de objetos Lead parciales.
 */
export async function scrapeGoogleMaps({ category, city, limit = 20 }) {
  const query = encodeURIComponent(`${category} en ${city}`);
  const url = `${env.scraping.googleMapsBaseUrl}${query}`;

  logger.info('Starting scrape', { category, city, limit, url });

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
    locale: 'es-AR',
  });

  const page = await context.newPage();

  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: env.scraping.timeoutMs });

    // Aceptar cookies si aparece el dialog
    const consentBtn = page.locator('button[aria-label*="Aceptar"]').first();
    if (await consentBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await consentBtn.click();
    }

    await page.waitForSelector('[role="feed"]', { timeout: 10000 });

    // Scroll para cargar más resultados
    const feed = page.locator('[role="feed"]');
    let previousCount = 0;
    let currentCount = 0;

    for (let i = 0; i < 5; i++) {
      await feed.evaluate((el) => el.scrollBy(0, el.scrollHeight));
      await page.waitForTimeout(1500);

      const items = await page.locator('[role="feed"] > div').count();
      currentCount = items;
      if (currentCount === previousCount || currentCount >= limit) break;
      previousCount = currentCount;
    }

    // Extraer datos de cada resultado
    const results = await page.evaluate((maxResults) => {
      const items = document.querySelectorAll('[role="feed"] > div[jsaction]');
      const leads = [];

      for (let i = 0; i < Math.min(items.length, maxResults); i++) {
        const item = items[i];
        if (!item) continue;

        const nameEl = item.querySelector('[class*="fontHeadlineSmall"]');
        const ratingEl = item.querySelector('[aria-label*="estrellas"]');
        const addressEl = item.querySelector('[class*="W4Efsd"] span:last-child');
        const categoryEl = item.querySelector('[class*="W4Efsd"] button[jsaction]');
        const link = item.querySelector('a[href*="maps"]');

        const name = nameEl?.textContent?.trim();
        if (!name) continue;

        const ratingText = ratingEl?.getAttribute('aria-label') ?? '';
        const ratingMatch = ratingText.match(/(\d[\d,]+)/);
        const rating = ratingMatch ? parseFloat(ratingMatch[1].replace(',', '.')) : null;

        leads.push({
          name,
          address: addressEl?.textContent?.trim() ?? null,
          googleMapsUrl: link?.href ?? null,
          rating,
          source: 'google_maps',
        });
      }

      return leads;
    }, limit);

    logger.info('Scrape complete', { found: results.length, category, city });
    return results;
  } finally {
    await browser.close();
  }
}

// ── Extracción de contacto desde website ──────────────────────────────────────

const IGNORED_EMAILS = ['noreply', 'no-reply', 'example', 'test@', 'sentry', 'w3.org', 'schema.org', 'wpcf7'];

function extractEmail(html) {
  // Prioridad 1: <a href="mailto:..."> — fuente más confiable
  for (const match of html.matchAll(/href="mailto:([^"?&\s]+)"/gi)) {
    const email = match[1].trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !IGNORED_EMAILS.some((p) => email.includes(p))) {
      return email;
    }
  }

  // Prioridad 2: patrón de email en texto plano
  const text = html.replace(/<[^>]+>/g, ' ');
  const emails = [...new Set(text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g) ?? [])];
  return emails.find((e) => !IGNORED_EMAILS.some((p) => e.toLowerCase().includes(p))) ?? null;
}

function extractPhone(html) {
  // Prioridad 1: <a href="tel:..."> — formato estandarizado
  for (const match of html.matchAll(/href="tel:([^"]+)"/gi)) {
    const phone = match[1].replace(/[\s\-().]/g, '');
    if (/^\+?\d{8,15}$/.test(phone)) return phone;
  }

  // Prioridad 2: número cerca de palabras clave de contacto
  const text = html.replace(/<[^>]+>/g, ' ');
  const pattern = /(?:tel[eé]?f?(?:ono)?|cel(?:ular)?|m[oó]vil|whatsapp|llamar)[^+\d]*(\+?[\d][\d\s\-.()]{6,17})/gi;
  for (const match of text.matchAll(pattern)) {
    const phone = match[1].replace(/[\s\-.()]/g, '');
    if (/^\+?\d{8,15}$/.test(phone)) return phone;
  }

  return null;
}

/**
 * Extrae email y teléfono del website de un negocio.
 * Usa axios (no Playwright) para mayor velocidad a escala.
 * Nunca lanza — devuelve nulls si falla o no encuentra datos.
 */
export async function extractContactFromWebsite(url) {
  if (env.isDev) return { email: null, phone: null };

  try {
    const { data: html } = await axios.get(url, {
      timeout: 10_000,
      maxContentLength: 300_000, // 300 KB máximo
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LeadBot/1.0)',
        Accept: 'text/html',
      },
      validateStatus: (status) => status < 400,
    });

    if (typeof html !== 'string') return { email: null, phone: null };

    return {
      email: extractEmail(html),
      phone: extractPhone(html),
    };
  } catch {
    return { email: null, phone: null };
  }
}

/**
 * Mock para desarrollo/testing sin necesidad de Playwright.
 * Genera datos realistas de ejemplo.
 */
export function mockScrapeLeads({ category, city, limit = 10 }) {
  const businesses = [
    'Digital Solutions', 'Tech Innovators', 'Web Masters', 'Creative Agency',
    'Marketing Pro', 'Data Analytics Co', 'Cloud Services', 'Mobile Apps Studio',
    'SEO Experts', 'Social Media Hub', 'E-commerce Builders', 'CRM Specialists',
  ];

  return businesses.slice(0, limit).map((base, idx) => ({
    name: `${base} ${city}`,
    category,
    city,
    address: `Av. Corrientes ${1000 + idx * 100}, ${city}`,
    website: idx % 3 === 0 ? null : `https://www.${base.toLowerCase().replace(/ /g, '')}.com`,
    contact: idx % 2 === 0 ? { email: `info@${base.toLowerCase().replace(/ /g, '')}.com` } : {},
    rating: parseFloat((3 + Math.random() * 2).toFixed(1)),
    reviewCount: Math.floor(Math.random() * 500) + 10,
    description: `Empresa especializada en ${category} ubicada en ${city}.`,
    source: 'mock',
    status: 'raw',
  }));
}
