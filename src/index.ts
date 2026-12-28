import { Hono, type Context } from "hono";
import {
  htmlResponse,
  readR2Json,
  readR2JsonWithFallback,
  readR2Text,
  readR2TextWithFallback,
  renderServiceUnavailable,
  withEdgeCache,
} from "./lib/r2";
import { getActiveCitiesFromBoards, MARKET_SEO_PAGES } from "./pages/market-shared";
import { adaptMarketTicketsPayload } from "./lib/ticket-merge";
import { renderGiveMainPage, renderGiveSubpage } from "./pages/give";
import { renderPttHubPage } from "./pages/hub";
import { renderPttNotFoundPage } from "./pages/not-found";
import { renderPttSitemapXml, renderTicketSitemapXml } from "./pages/sitemap";
import { renderSwapMainPage, renderSwapSubpage } from "./pages/swap";
import { renderTicketMainPage } from "./pages/ticket";
import { renderTicketAboutPage } from "./pages/ticket-about";
import { renderTicketPdpPage } from "./pages/ticket-pdp";
import { renderTradeMainPage, renderTradeSubpage } from "./pages/trade";
import type {
  Env,
  MarketPayload,
  MetaStats,
  TicketListingsPayload,
  TicketTrendsPayload,
} from "./types";

const app = new Hono<{ Bindings: Env }>();

const VALID_MARKET_SLUGS = new Set(MARKET_SEO_PAGES.map((p) => p.slug));

const R2_KEYS = {
  market: "v1/ptt/market/latest.json",
  trade: "v1/ptt/market/trade.json",
  swap: "v1/ptt/market/swap.json",
  give: "v1/ptt/market/give.json",
  marketTickets: "v1/ptt/market/tickets.json",
  listings: "v1/ptt/ticket/listings.json",
  trends: "v1/ptt/ticket/trends.json",
  stats: "v1/ptt/meta/stats.json",
} as const;

async function serveR2JsonProxy(
  c: Context<{ Bindings: Env }>,
  r2Key: string,
  fallbackKey?: string
): Promise<Response> {
  return withEdgeCache(c, async () => {
    const raw = fallbackKey
      ? await readR2TextWithFallback(c.env.DATA_BUCKET, r2Key, fallbackKey)
      : await readR2Text(c.env.DATA_BUCKET, r2Key);
    if (!raw) {
      return new Response(JSON.stringify({ error: "Data snapshot unavailable", key: r2Key }), {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "60",
        },
      });
    }
    return new Response(raw, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=120, stale-while-revalidate=300",
      },
    });
  });
}

// Health check & preview root convenience
app.get("/ptt/healthz", (c) => c.json({ ok: true, worker: "twdataradar-ptt" }));
app.get("/", (c) => c.redirect("/ptt/", 302));

// Canonical trailing-slash redirects (exact /ptt/trade/swap redirects registered before :slug)
app.get("/ptt", (c) => c.redirect("/ptt/", 301));
app.get("/ptt/trade", (c) => c.redirect("/ptt/trade/", 301));
app.get("/ptt/swap", (c) => c.redirect("/ptt/swap/", 301));
app.get("/ptt/give", (c) => c.redirect("/ptt/give/", 301));
app.get("/ptt/ticket", (c) => c.redirect("/ptt/ticket/", 301));
app.get("/ptt/trade/swap", (c) => c.redirect("/ptt/swap/", 301));
app.get("/ptt/trade/swap/", (c) => c.redirect("/ptt/swap/", 301));
app.get("/ptt/trade/:slug", (c) => {
  const slug = c.req.param("slug");
  if (!VALID_MARKET_SLUGS.has(`trade/${slug}`)) return c.notFound();
  return c.redirect(`/ptt/trade/${slug}/`, 301);
});
app.get("/ptt/swap/:slug", (c) => {
  const slug = c.req.param("slug");
  if (!VALID_MARKET_SLUGS.has(`swap/${slug}`)) return c.notFound();
  return c.redirect(`/ptt/swap/${slug}/`, 301);
});
app.get("/ptt/give/:slug", (c) => {
  const slug = c.req.param("slug");
  if (!VALID_MARKET_SLUGS.has(`give/${slug}`)) return c.notFound();
  return c.redirect(`/ptt/give/${slug}/`, 301);
});
app.get("/ptt/ticket/about", (c) => c.redirect("/ptt/ticket/about.html", 301));
app.get("/ptt/ticket/privacy.html", (c) => c.redirect("/privacy/", 301));

// R2 JSON Proxy Endpoints (edge-cached 120s)
app.get("/ptt/data/trade.json", (c) => serveR2JsonProxy(c, R2_KEYS.trade, R2_KEYS.market));
app.get("/ptt/data/swap.json", (c) => serveR2JsonProxy(c, R2_KEYS.swap, R2_KEYS.market));
app.get("/ptt/data/give.json", (c) => serveR2JsonProxy(c, R2_KEYS.give, R2_KEYS.market));
app.get("/ptt/data/market.json", (c) => serveR2JsonProxy(c, R2_KEYS.market));
app.get("/ptt/ticket/data/listings.json", (c) => serveR2JsonProxy(c, R2_KEYS.listings));
app.get("/ptt/ticket/data/trends.json", (c) => serveR2JsonProxy(c, R2_KEYS.trends));
app.get("/ptt/ticket/data/market-tickets.json", (c) =>
  withEdgeCache(c, async () => {
    const raw = await readR2Json<MarketPayload>(c.env.DATA_BUCKET, R2_KEYS.marketTickets);
    if (!raw) {
      return new Response(
        JSON.stringify({ error: "Data snapshot unavailable", key: R2_KEYS.marketTickets }),
        {
          status: 503,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "Retry-After": "60",
          },
        }
      );
    }
    const adapted = adaptMarketTicketsPayload(raw);
    return new Response(JSON.stringify(adapted), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=120, stale-while-revalidate=300",
      },
    });
  })
);
app.get("/ptt/meta/stats.json", (c) => serveR2JsonProxy(c, R2_KEYS.stats));

// Dynamic XML Sitemaps
app.get("/ptt/sitemap.xml", (c) =>
  withEdgeCache(c, async () => {
    const [stats, trade, swap, give] = await Promise.all([
      readR2Json<MetaStats>(c.env.DATA_BUCKET, R2_KEYS.stats),
      readR2JsonWithFallback<MarketPayload>(c.env.DATA_BUCKET, R2_KEYS.trade, R2_KEYS.market),
      readR2JsonWithFallback<MarketPayload>(c.env.DATA_BUCKET, R2_KEYS.swap, R2_KEYS.market),
      readR2JsonWithFallback<MarketPayload>(c.env.DATA_BUCKET, R2_KEYS.give, R2_KEYS.market),
    ]);
    if (!trade && !swap && !give) {
      return new Response("Sitemap data unavailable", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "60",
        },
      });
    }
    const boardsForCities = trade?.BOARDS ?? swap?.BOARDS ?? give?.BOARDS ?? null;
    const activeCities = boardsForCities ? getActiveCitiesFromBoards(boardsForCities) : null;
    const combinedItems = [
      ...(trade?.ITEMS ?? []),
      ...(swap?.ITEMS ?? []),
      ...(give?.ITEMS ?? []),
    ];
    return new Response(
      renderPttSitemapXml(stats, activeCities, combinedItems),
      {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  })
);

app.get("/ptt/ticket/sitemap.xml", (c) =>
  withEdgeCache(c, async () => {
    const [stats, listings, trends] = await Promise.all([
      readR2Json<MetaStats>(c.env.DATA_BUCKET, R2_KEYS.stats),
      readR2Json<TicketListingsPayload>(c.env.DATA_BUCKET, R2_KEYS.listings),
      readR2Json<TicketTrendsPayload>(c.env.DATA_BUCKET, R2_KEYS.trends),
    ]);
    if (!listings || !trends) {
      return new Response("Sitemap data unavailable", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "60",
        },
      });
    }
    return new Response(renderTicketSitemapXml(stats, listings, trends), {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
      },
    });
  })
);

// Edge SSR HTML Routes
app.get("/ptt/", (c) =>
  withEdgeCache(c, async () => {
    const stats = await readR2Json<MetaStats>(c.env.DATA_BUCKET, R2_KEYS.stats);
    if (!stats) {
      return new Response(renderPttHubPage(null), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
    return htmlResponse(renderPttHubPage(stats));
  })
);

app.get("/ptt/trade/", (c) =>
  withEdgeCache(c, async () => {
    const market = await readR2JsonWithFallback<MarketPayload>(
      c.env.DATA_BUCKET,
      R2_KEYS.trade,
      R2_KEYS.market
    );
    if (!market || !Array.isArray(market.ITEMS)) {
      return renderServiceUnavailable("PTT 二手交易資料同步中");
    }
    return htmlResponse(renderTradeMainPage(market));
  })
);

app.get("/ptt/trade/:slug/", (c) =>
  withEdgeCache(c, async () => {
    const market = await readR2JsonWithFallback<MarketPayload>(
      c.env.DATA_BUCKET,
      R2_KEYS.trade,
      R2_KEYS.market
    );
    if (!market || !Array.isArray(market.ITEMS)) {
      return renderServiceUnavailable("PTT 二手交易資料同步中");
    }
    const html = renderTradeSubpage(c.req.param("slug"), market);
    if (!html) return c.notFound();
    return htmlResponse(html);
  })
);

app.get("/ptt/swap/", (c) =>
  withEdgeCache(c, async () => {
    const market = await readR2JsonWithFallback<MarketPayload>(
      c.env.DATA_BUCKET,
      R2_KEYS.swap,
      R2_KEYS.market
    );
    if (!market || !Array.isArray(market.ITEMS)) {
      return renderServiceUnavailable("PTT 以物易物資料同步中");
    }
    return htmlResponse(renderSwapMainPage(market));
  })
);

app.get("/ptt/swap/:slug/", (c) =>
  withEdgeCache(c, async () => {
    const market = await readR2JsonWithFallback<MarketPayload>(
      c.env.DATA_BUCKET,
      R2_KEYS.swap,
      R2_KEYS.market
    );
    if (!market || !Array.isArray(market.ITEMS)) {
      return renderServiceUnavailable("PTT 以物易物資料同步中");
    }
    const html = renderSwapSubpage(c.req.param("slug"), market);
    if (!html) return c.notFound();
    return htmlResponse(html);
  })
);

app.get("/ptt/give/", (c) =>
  withEdgeCache(c, async () => {
    const market = await readR2JsonWithFallback<MarketPayload>(
      c.env.DATA_BUCKET,
      R2_KEYS.give,
      R2_KEYS.market
    );
    if (!market || !Array.isArray(market.ITEMS)) {
      return renderServiceUnavailable("PTT 免費贈送資料同步中");
    }
    return htmlResponse(renderGiveMainPage(market));
  })
);

app.get("/ptt/give/:slug/", (c) =>
  withEdgeCache(c, async () => {
    const market = await readR2JsonWithFallback<MarketPayload>(
      c.env.DATA_BUCKET,
      R2_KEYS.give,
      R2_KEYS.market
    );
    if (!market || !Array.isArray(market.ITEMS)) {
      return renderServiceUnavailable("PTT 免費贈送資料同步中");
    }
    const html = renderGiveSubpage(c.req.param("slug"), market);
    if (!html) return c.notFound();
    return htmlResponse(html);
  })
);

app.get("/ptt/ticket/", (c) =>
  withEdgeCache(c, async () => {
    const [listings, trends] = await Promise.all([
      readR2Json<TicketListingsPayload>(c.env.DATA_BUCKET, R2_KEYS.listings),
      readR2Json<TicketTrendsPayload>(c.env.DATA_BUCKET, R2_KEYS.trends),
    ]);
    if (!listings || !trends) {
      return renderServiceUnavailable("PTT 票券交易行情資料同步中");
    }
    const isUnified =
      Boolean(listings.includesLocalMarket) ||
      listings.schemaVersion === "2.0" ||
      (listings.listings || []).some((it) => it.source === "local");
    const marketTickets = isUnified
      ? null
      : await readR2Json<MarketPayload>(c.env.DATA_BUCKET, R2_KEYS.marketTickets);
    return htmlResponse(renderTicketMainPage(listings, trends, marketTickets));
  })
);

app.get("/ptt/ticket/about.html", (c) =>
  withEdgeCache(c, async () => htmlResponse(renderTicketAboutPage(), 3600))
);

app.get("/ptt/ticket/p/:file", (c) =>
  withEdgeCache(c, async () => {
    const file = c.req.param("file");
    if (!file.endsWith(".html")) return c.notFound();
    const productId = file.slice(0, -".html".length);
    const [listings, trends] = await Promise.all([
      readR2Json<TicketListingsPayload>(c.env.DATA_BUCKET, R2_KEYS.listings),
      readR2Json<TicketTrendsPayload>(c.env.DATA_BUCKET, R2_KEYS.trends),
    ]);
    if (!listings || !trends) {
      return renderServiceUnavailable("PTT 電子票券單品行情資料同步中");
    }
    const html = renderTicketPdpPage(productId, listings, trends);
    if (!html) return c.notFound();
    return htmlResponse(html);
  })
);

app.notFound(
  () =>
    new Response(renderPttNotFoundPage(), {
      status: 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    })
);

// Fallback to Cloudflare Workers Static Assets (/ptt/shared/*, /ptt/market/*, /ptt/ticket/styles.css, etc.)
app.all("*", async (c) => {
  const res = await c.env.ASSETS.fetch(c.req.raw);
  if (res.status === 404) {
    const pathname = new URL(c.req.url).pathname;
    const isStaticAsset = /\.(?:css|js|mjs|json|xml|txt|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|map)$/i.test(
      pathname
    );
    if (isStaticAsset) {
      return new Response("Not Found", {
        status: 404,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
    if (c.req.method === "GET" || c.req.method === "HEAD") {
      return new Response(renderPttNotFoundPage(), {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
  }
  return res;
});

export default app;
