import type { Context } from "hono";
import type { Env } from "../types";

export const SITE_ORIGIN = "https://twdataradar.com";
export const ASSET_VER = "20261231a";

export function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHttpUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export function getImageReferrerPolicy(
  url: string | null | undefined
): "strict-origin-when-cross-origin" | "no-referrer" {
  const safe = safeHttpUrl(url);
  if (!safe) return "no-referrer";
  try {
    const host = new URL(safe).hostname.toLowerCase();
    if (host === "verb.tw" || host === "i.verb.tw") {
      return "strict-origin-when-cross-origin";
    }
  } catch {
    return "no-referrer";
  }
  return "no-referrer";
}

export function taiwanNowParts(): {
  dateStr: string;
  displayDate: string;
  syncLabel: string;
  iso: string;
} {
  const tw = new Date(Date.now() + 8 * 3600 * 1000);
  const y = tw.getUTCFullYear();
  const m = String(tw.getUTCMonth() + 1).padStart(2, "0");
  const d = String(tw.getUTCDate()).padStart(2, "0");
  const hh = String(tw.getUTCHours()).padStart(2, "0");
  const mm = String(tw.getUTCMinutes()).padStart(2, "0");
  const ss = String(tw.getUTCSeconds()).padStart(2, "0");
  return {
    dateStr: `${y}-${m}-${d}`,
    displayDate: `${y}/${m}/${d}`,
    syncLabel: `${m}/${d} ${hh}:${mm} 同步`,
    iso: `${y}-${m}-${d}T${hh}:${mm}:${ss}+08:00`,
  };
}

export function daysUntilExpiry(expiryDate: string | null | undefined, refDateStr: string): number {
  if (!expiryDate || expiryDate === "無期限" || expiryDate === "未標明") {
    return 999;
  }
  const match = String(expiryDate).match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (!match) return 999;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return 999;
  }
  const expMs = Date.UTC(y, m - 1, d);
  const refMs = Date.parse(`${refDateStr}T00:00:00Z`);
  if (Number.isNaN(expMs) || Number.isNaN(refMs)) return 999;
  return Math.round((expMs - refMs) / 86400000);
}

export async function readR2Json<T>(bucket: R2Bucket, key: string): Promise<T | null> {
  try {
    const obj = await bucket.get(key);
    if (!obj) return null;
    return (await obj.json()) as T;
  } catch (err) {
    console.error(`[R2] read failed for ${key}:`, err);
    return null;
  }
}

export async function readR2Text(bucket: R2Bucket, key: string): Promise<string | null> {
  try {
    const obj = await bucket.get(key);
    if (!obj) return null;
    return await obj.text();
  } catch (err) {
    console.error(`[R2] read failed for ${key}:`, err);
    return null;
  }
}

export async function readR2JsonWithFallback<T>(
  bucket: R2Bucket,
  primaryKey: string,
  fallbackKey: string
): Promise<T | null> {
  const primary = await readR2Json<T>(bucket, primaryKey);
  if (primary !== null) return primary;
  if (!fallbackKey || fallbackKey === primaryKey) return null;
  return readR2Json<T>(bucket, fallbackKey);
}

export async function readR2TextWithFallback(
  bucket: R2Bucket,
  primaryKey: string,
  fallbackKey: string
): Promise<string | null> {
  const primary = await readR2Text(bucket, primaryKey);
  if (primary !== null) return primary;
  if (!fallbackKey || fallbackKey === primaryKey) return null;
  return readR2Text(bucket, fallbackKey);
}

export async function withEdgeCache(
  c: Context<{ Bindings: Env }>,
  produce: () => Promise<Response>
): Promise<Response> {
  const cacheStorage = caches as unknown as { default?: Cache };
  const cache = cacheStorage?.default;
  const keyUrl = new URL(c.req.url);
  keyUrl.search = "";
  keyUrl.searchParams.set("__v", ASSET_VER);
  const cacheKey = new Request(keyUrl.toString(), { method: "GET" });

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const res = await produce();
  const cacheControl = res.headers.get("Cache-Control") || "";
  if (cache && res.status === 200 && !/\bno-store\b/i.test(cacheControl)) {
    c.executionCtx.waitUntil(cache.put(cacheKey, res.clone()));
  }
  return res;
}

export function htmlResponse(html: string, ttlSeconds = 300): Response {
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": `public, max-age=0, must-revalidate, s-maxage=${ttlSeconds}, stale-while-revalidate=600`,
    },
  });
}

export function renderServiceUnavailable(title = "資料同步中，請稍候再試"): Response {
  const html = `<!DOCTYPE html>
<html lang="zh-Hant" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex" />
  <title>${escapeHtml(title)}｜TW Data Radar</title>
  <link rel="icon" type="image/svg+xml" href="/ptt/shared/favicon-hub.svg?v=${ASSET_VER}" />
  <script>
    (function () {
      try {
        var saved = localStorage.getItem("twdr_theme") || localStorage.getItem("taipei_market_theme") || localStorage.getItem("ecoupon_theme");
        document.documentElement.setAttribute("data-theme", saved === "dark" ? "dark" : "light");
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="/ptt/shared/swiss-radar.css?v=${ASSET_VER}" />
</head>
<body>
  <main class="sr-container" style="padding:48px 16px;">
    <h1>${escapeHtml(title)}</h1>
    <p>R2 資料快照目前尚未就緒或正在更新中，請於幾秒後重新整理頁面。</p>
    <p><a href="/ptt/">返回 PTT 跨板資訊整合</a></p>
  </main>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "60",
    },
  });
}
