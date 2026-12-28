import { STANDARD_PRODUCTS_CATALOG } from "../data/products";
import { SITE_ORIGIN, taiwanNowParts } from "../lib/r2";
import type {
  MarketItem,
  MetaStats,
  TicketListingsPayload,
  TicketTrendsPayload,
} from "../types";
import { getActiveMarketItems, MARKET_SEO_PAGES } from "./market-shared";
import {
  computeLiveExpiryDaysLeft,
  normalizeLegacyRateListing,
  normalizeLegacyRateProducts,
  summarizeHistoryWindow,
} from "./ticket";

function toDateOnly(iso: string | undefined, fallback: string): string {
  if (!iso) return fallback;
  const m = String(iso).match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : fallback;
}

export function renderPttSitemapXml(
  stats: MetaStats | null,
  activeCities: Set<string> | null = null,
  marketItems: MarketItem[] | null = null
): string {
  const today = taiwanNowParts().dateStr;
  const marketMod = toDateOnly(stats?.lastMarketSync, today);

  const visibleMarketPages = MARKET_SEO_PAGES.filter((p) => {
    if (p.defaultCity) {
      if (!activeCities || activeCities.size === 0) return false;
      if (!activeCities.has(p.defaultCity)) return false;
    }
    // Skip pages with no active items; they render noindex until data returns.
    if (marketItems && getActiveMarketItems(marketItems, p.filter).length === 0) {
      return false;
    }
    return true;
  });

  const entries: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    { loc: `${SITE_ORIGIN}/ptt/`, lastmod: today, changefreq: "daily", priority: "0.9" },
    { loc: `${SITE_ORIGIN}/ptt/trade/`, lastmod: marketMod, changefreq: "hourly", priority: "0.9" },
    { loc: `${SITE_ORIGIN}/ptt/give/`, lastmod: marketMod, changefreq: "hourly", priority: "0.9" },
    { loc: `${SITE_ORIGIN}/ptt/swap/`, lastmod: marketMod, changefreq: "hourly", priority: "0.9" },
    ...visibleMarketPages.map((p) => ({
      loc: `${SITE_ORIGIN}/ptt/${p.slug}/`,
      lastmod: marketMod,
      changefreq: "hourly",
      priority: "0.8",
    })),
    // Ticket URLs live only in /ptt/ticket/sitemap.xml to avoid duplicates
    // across the sitemaps referenced by the portal sitemap index.
  ];

  const urlsXml = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}

export function renderTicketSitemapXml(
  stats: MetaStats | null,
  listings?: TicketListingsPayload | null,
  trends?: TicketTrendsPayload | null
): string {
  const today = taiwanNowParts().dateStr;
  const ticketMod = toDateOnly(stats?.lastTicketSync, today);

  const normalizedProducts = trends
    ? normalizeLegacyRateProducts(trends.standardProducts || {})
    : {};
  const visibleProducts =
    listings && trends
      ? STANDARD_PRODUCTS_CATALOG.filter((p) => {
          const prodTrend = normalizedProducts[p.id];
          const history = prodTrend?.history || [];
          const isRate = p.id === "fm-points" || p.higherIsBetter;
          const decimals = isRate ? 1 : p.decimals;
          const s7 = summarizeHistoryWindow(history, 7, decimals);
          const availableOffers = (listings.listings || [])
            .map((o) => normalizeLegacyRateListing(o))
            .filter(
              (o) =>
                (o.source !== "local" || o.deliveryMode === "online") &&
                o.standardProductId === p.id &&
                o.status === "available" &&
                o.unitPriceValue != null &&
                Number.isFinite(Number(o.unitPriceValue)) &&
                Number(o.unitPriceValue) > 0
            )
            .filter((o) => computeLiveExpiryDaysLeft(o, today) >= 0);
          return !(availableOffers.length === 0 && !s7);
        })
      : STANDARD_PRODUCTS_CATALOG;

  const entries = [
    { loc: `${SITE_ORIGIN}/ptt/ticket/`, lastmod: ticketMod, changefreq: "hourly", priority: "1.0" },
    { loc: `${SITE_ORIGIN}/ptt/ticket/about.html`, lastmod: today, changefreq: "monthly", priority: "0.4" },
    ...visibleProducts.map((p) => ({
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
