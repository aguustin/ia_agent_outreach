import { chromium } from 'playwright';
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
