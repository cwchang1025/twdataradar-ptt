import { STANDARD_PRODUCTS_CATALOG } from "../data/products";
import { SITE_ORIGIN, taiwanNowParts } from "../lib/r2";
import type { MetaStats } from "../types";
import { MARKET_SEO_PAGES } from "./market-shared";

function toDateOnly(iso: string | undefined, fallback: string): string {
  if (!iso) return fallback;
  const m = String(iso).match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : fallback;
}

export function renderPttSitemapXml(
  stats: MetaStats | null,
  activeCities: Set<string> | null = null
): string {
  const today = taiwanNowParts().dateStr;
  const marketMod = toDateOnly(stats?.lastMarketSync, today);
  const ticketMod = toDateOnly(stats?.lastTicketSync, today);

  const visibleMarketPages = MARKET_SEO_PAGES.filter((p) => {
    if (!p.defaultCity) return true;
    if (!activeCities || activeCities.size === 0) return false;
    return activeCities.has(p.defaultCity);
  });

  const entries: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    { loc: `${SITE_ORIGIN}/ptt/`, lastmod: today, changefreq: "daily", priority: "0.9" },
    { loc: `${SITE_ORIGIN}/ptt/trade/`, lastmod: marketMod, changefreq: "hourly", priority: "0.9" },
    { loc: `${SITE_ORIGIN}/ptt/give/`, lastmod: marketMod, changefreq: "hourly", priority: "0.9" },
    ...visibleMarketPages.map((p) => ({
      loc: `${SITE_ORIGIN}/ptt/${p.slug}/`,
      lastmod: marketMod,
      changefreq: "hourly",
      priority: "0.8",
    })),
    { loc: `${SITE_ORIGIN}/ptt/ticket/`, lastmod: ticketMod, changefreq: "hourly", priority: "1.0" },
    { loc: `${SITE_ORIGIN}/ptt/ticket/about.html`, lastmod: today, changefreq: "monthly", priority: "0.4" },
    { loc: `${SITE_ORIGIN}/ptt/ticket/privacy.html`, lastmod: today, changefreq: "monthly", priority: "0.4" },
    ...STANDARD_PRODUCTS_CATALOG.map((p) => ({
      loc: `${SITE_ORIGIN}/ptt/ticket/p/${p.id}.html`,
      lastmod: ticketMod,
      changefreq: "daily",
      priority: "0.8",
    })),
  ];

  const urlsXml = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}

export function renderTicketSitemapXml(stats: MetaStats | null): string {
  const today = taiwanNowParts().dateStr;
  const ticketMod = toDateOnly(stats?.lastTicketSync, today);

  const entries = [
    { loc: `${SITE_ORIGIN}/ptt/ticket/`, lastmod: ticketMod, changefreq: "hourly", priority: "1.0" },
    { loc: `${SITE_ORIGIN}/ptt/ticket/about.html`, lastmod: today, changefreq: "monthly", priority: "0.4" },
    { loc: `${SITE_ORIGIN}/ptt/ticket/privacy.html`, lastmod: today, changefreq: "monthly", priority: "0.4" },
    ...STANDARD_PRODUCTS_CATALOG.map((p) => ({
      loc: `${SITE_ORIGIN}/ptt/ticket/p/${p.id}.html`,
      lastmod: ticketMod,
      changefreq: "daily",
      priority: "0.8",
    })),
  ];

  const urlsXml = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}
