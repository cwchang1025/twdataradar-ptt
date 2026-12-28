import {
  ASSET_VER,
  SITE_ORIGIN,
  daysUntilExpiry,
  escapeHtml,
  safeHttpUrl,
  taiwanNowParts,
} from "../lib/r2";
import { mergeTicketListings } from "../lib/ticket-merge";
import { renderPttLayout } from "../shell/layout";
import type {
  MarketPayload,
  ProductCatalogItem,
  StandardProductTrend,
  TicketListing,
  TicketListingsPayload,
  TicketTrendsPayload,
  TrendPoint,
} from "../types";

export interface HistoryWindowSummary {
  days: number;
  actualDays: number;
  min: number;
  avg: number;
  max: number;
  samples: number;
}

export function formatRateNumber(rateVal: number): string {
  const rounded = Number(Number(rateVal).toFixed(1));
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatStdValue(
  product: Pick<ProductCatalogItem, "id" | "priceType" | "higherIsBetter" | "decimals" | "pricePrefix" | "priceSuffix"> | StandardProductTrend,
  value: number | null | undefined
): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  const num = Number(value);
  const isRate =
    product.id === "fm-points" ||
    product.priceType === "rate" ||
    Boolean(product.higherIsBetter);
  if (isRate) {
    return `1:${formatRateNumber(num)}`;
  }
  const decimals = Number.isFinite(product.decimals) ? product.decimals : 1;
  const numStr = decimals > 0 ? num.toFixed(decimals) : String(Math.round(num));
  const prefix = product.pricePrefix || "";
  const suffix = product.priceSuffix || "";
  return `${prefix}${numStr}${suffix}`;
}

export function summarizeHistoryWindow(
  history: TrendPoint[] | undefined,
  days: number,
  decimals: number
): HistoryWindowSummary | null {
  if (!history || history.length === 0) return null;
  const todayStr = taiwanNowParts().dateStr;
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const hasFullDates = history.some(
    (d) => typeof d.fullDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.fullDate)
  );
  let sliced: TrendPoint[];
  if (hasFullDates && !Number.isNaN(todayMs)) {
    const cutoffMs = todayMs - (Math.max(1, days) - 1) * 86400000;
    sliced = history.filter((d) => {
      if (typeof d.fullDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.fullDate)) {
        return false;
      }
      const ptMs = Date.parse(`${d.fullDate}T00:00:00Z`);
      return !Number.isNaN(ptMs) && ptMs >= cutoffMs && ptMs <= todayMs;
    });
  } else {
    sliced = history.slice(-days);
  }
  if (sliced.length === 0) return null;

  const mins = sliced
    .map((d) => d.min)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(Number(v)))
    .map(Number);
  const maxs = sliced
    .map((d) => d.max)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(Number(v)))
    .map(Number);
  if (mins.length === 0 || maxs.length === 0) return null;

  const minVal = Math.min(...mins);
  const maxVal = Math.max(...maxs);
  let totalSamples = 0;
  let weightedSum = 0;
  for (const d of sliced) {
    const cnt = Number(d.count || 0);
    if (!Number.isFinite(cnt) || cnt <= 0) continue;
    const rawAvg = d.avg ?? d.median;
    if (rawAvg === null || rawAvg === undefined) continue;
    const avgNum = Number(rawAvg);
    if (!Number.isFinite(avgNum)) continue;
    totalSamples += cnt;
    weightedSum += avgNum * cnt;
  }
  let avgRaw: number;
  if (totalSamples > 0) {
    avgRaw = weightedSum / totalSamples;
  } else {
    const fallbackAvgs = sliced
      .map((d) => d.avg ?? d.median)
      .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(Number(v)))
      .map(Number);
    if (fallbackAvgs.length === 0) return null;
    avgRaw = fallbackAvgs.reduce((acc, v) => acc + v, 0) / fallbackAvgs.length;
  }
  const avgVal = decimals > 0 ? Number(avgRaw.toFixed(decimals)) : Math.round(avgRaw);

  return {
    days,
    actualDays: sliced.length,
    min: minVal,
    avg: avgVal,
    max: maxVal,
    samples: totalSamples,
  };
}

export function normalizeLegacyRateProducts(
  products: Record<string, StandardProductTrend>
): Record<string, StandardProductTrend> {
  const fm = products["fm-points"];
  if (!fm || fm.priceType !== "per1k") return products;
  const toRate = (v: number | null | undefined): number | null => {
    if (v === null || v === undefined) return null;
    const num = Number(v);
    return Number.isFinite(num) && num > 0 ? Number((1000 / num).toFixed(1)) : null;
  };
  const normalizedHistory: TrendPoint[] = (fm.history || [])
    .map((d): TrendPoint | null => {
      const rMax = toRate(d.min);
      const rMin = toRate(d.max);
      const rAvg = toRate(d.avg ?? d.median);
      const rMedian = toRate(d.median ?? d.avg);
      if (rMax === null || rMin === null || rAvg === null) return null;
      return {
        ...d,
        min: rMin,
        avg: rAvg,
        max: rMax,
        median: rMedian ?? rAvg,
      };
    })
    .filter((d): d is TrendPoint => d !== null);
  return {
    ...products,
    "fm-points": {
      ...fm,
      name: "全家 Fa 點（點數匯率 1:XXX，越高越划算）",
      shortName: "全家點數（匯率）",
      priceType: "rate",
      higherIsBetter: true,
      unit: "點/元",
      pricePrefix: "1:",
      priceSuffix: "",
      decimals: 1,
      dealThreshold: 2.0,
      history: normalizedHistory,
    },
  };
}

export function normalizeLegacyRateListing(item: TicketListing): TicketListing {
  if (
    item.standardProductId === "fm-points" &&
    item.priceType === "per1k" &&
    item.currency !== "P_COIN" &&
    item.currency !== "OP_POINT" &&
    item.unitPriceValue !== null &&
    Number.isFinite(Number(item.unitPriceValue)) &&
    Number(item.unitPriceValue) > 0
  ) {
    const rateVal = Number((1000 / Number(item.unitPriceValue)).toFixed(1));
    return {
      ...item,
      priceType: "rate",
      price: rateVal,
      unitPriceValue: rateVal,
      priceDisplay: `1:${formatRateNumber(rateVal)}`,
    };
  }
  return item;
}

export function formatMinutesAgo(minutes: number | undefined): string {
  const m = Math.max(0, Math.floor(Number(minutes || 0)));
  if (m < 60) return `${m} 分鐘前`;
  if (m >= 1440) return `${Math.floor(m / 1440)} 天前`;
  const hours = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${hours} 小時 ${rem} 分前` : `${hours} 小時前`;
}

export function computeLiveMinutesAgo(
  isoStr: string | null | undefined,
  fallbackMins: number | undefined
): number {
  if (isoStr) {
    const ts = Date.parse(isoStr);
    if (!Number.isNaN(ts)) {
      return Math.max(1, Math.floor((Date.now() - ts) / 60000));
    }
  }
  return Math.max(0, Math.floor(Number(fallbackMins || 0)));
}

export function computeLiveExpiryDaysLeft(
  listing: TicketListing,
  twDateStr: string
): number {
  if (!listing.expiryDate || listing.expiryDate === "無期限" || listing.expiryDate === "未標明") {
    return 999;
  }
  return daysUntilExpiry(listing.expiryDate, twDateStr);
}

export function renderTicketMainPage(
  listingsPayload: TicketListingsPayload,
  trendsPayload: TicketTrendsPayload,
  marketTicketsPayload: MarketPayload | null = null
): string {
  const twNow = taiwanNowParts();
  const isUnifiedPayload =
    Boolean(listingsPayload.includesLocalMarket) ||
    listingsPayload.schemaVersion === "2.0" ||
    (listingsPayload.listings || []).some((it) => it.source === "local");
  const merged = isUnifiedPayload
    ? {
        listings: (listingsPayload.listings || [])
          .map((it) => ({
            ...it,
            source: it.source || "ecoupon",
          }))
          .sort((a, b) => (a.postedMinutesAgo || 0) - (b.postedMinutesAgo || 0)),
        posts: listingsPayload.posts || {},
      }
    : mergeTicketListings(listingsPayload, marketTicketsPayload);
  const postsMap = merged.posts;
  const exportedProducts = normalizeLegacyRateProducts(
    trendsPayload.standardProducts || {}
  );

  const available = (merged.listings || [])
    .map((it) => ({
      ...normalizeLegacyRateListing(it),
      liveExpiryDaysLeft: computeLiveExpiryDaysLeft(it, twNow.dateStr),
    }))
    .filter((it) => it.status === "available" && it.liveExpiryDaysLeft >= 0);

  const cityCounts: Record<string, number> = {};
  for (const it of available) {
    if (it.source !== "local") continue;
    for (const c of it.cities || []) {
      if (c) cityCounts[c] = (cityCounts[c] || 0) + 1;
    }
  }
  const regionOptionsHtml = Object.entries(cityCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-Hant"))
    .map(([city, cnt]) => `              <option value="${escapeHtml(city)}">${escapeHtml(city)} (${cnt})</option>`)
    .join("\n");

  const syncLabel = listingsPayload.lastSyncText || twNow.syncLabel;

  const itemRowsHtml =
    available.length > 0
      ? available
          .slice(0, 30)
          .map((item) => {
            const post = postsMap[item.postId];
            const isLocal = item.source === "local";
            const pttUrl = safeHttpUrl(post?.pttUrl);
            const author = item.author || post?.author || "—";
            const expRaw = String(item.expiryDate || "未標明");
            const expDays = item.liveExpiryDaysLeft;
            let expHtml: string;
            if (isLocal) {
              const locPrefix =
                item.deliveryMode === "online"
                  ? "🌐 "
                  : item.deliveryMode === "shipping_only"
                  ? "📦 "
                  : "📍 ";
              const locLine = `<div class="ticket-loc-line">${locPrefix}${escapeHtml(
                item.locationLabel || "站內信約"
              )}</div>`;
              if (expRaw !== "未標明" && expRaw !== "無期限") {
                const expFmt = expRaw.replace(/-/g, "/");
                expHtml = `${locLine}<span class="expiry-sub">${escapeHtml(
                  expFmt
                )} 到期（剩 ${expDays} 天）</span>`;
              } else {
                expHtml = locLine;
              }
            } else if (expRaw === "無期限") {
              expHtml =
                '<span class="expiry-label">兌換期限：</span><strong class="num">無期限</strong><span class="expiry-sub">（長期可用）</span>';
            } else if (expRaw === "未標明") {
              expHtml =
                '<span class="expiry-label">兌換期限：</span><span class="expiry-sub">未標明</span>';
            } else {
              const expFmt = expRaw.replace(/-/g, "/");
              if (expDays <= 7) {
                expHtml = `<span class="expiry-label">兌換期限：</span><span class="expiry-urgent">⚠ ${escapeHtml(
                  expFmt
                )} 到期（剩 ${expDays} 天）</span>`;
              } else {
                expHtml = `<span class="expiry-label">兌換期限：</span><strong class="num">${escapeHtml(
                  expFmt
                )} 到期</strong><span class="expiry-sub">（剩 ${expDays} 天）</span>`;
              }
            }

            let dealHtml = isLocal
              ? '<span class="deal-none">地方板刊登</span>'
              : '<span class="deal-none">即時報價</span>';
            if ((!isLocal || item.deliveryMode === "online") && item.standardProductId && exportedProducts[item.standardProductId]) {
              const prod = exportedProducts[item.standardProductId];
              const s7 = summarizeHistoryWindow(prod.history, 7, prod.decimals ?? 1);
              if (s7) {
                const avgStr = formatStdValue(prod, s7.avg);
                dealHtml = `<span class="deal-badge deal-fair">近7日均 ${escapeHtml(avgStr)}</span>`;
              }
            }

            const boardBadge =
              isLocal && item.boardLabel
                ? `<span class="source-board-tag">${escapeHtml(item.boardLabel)}</span>`
                : "";
            const bulkTag = item.bulkOnly ? ' <span class="bulk-tag">限全收</span>' : "";
            const tagsHtml = (item.tags || [])
              .slice(0, 4)
              .map((t) => `<span class="meta-chip">${escapeHtml(t)}</span>`)
              .join("");
            const minsAgo = computeLiveMinutesAgo(item.postedAt, item.postedMinutesAgo);

            return (
              `<article class="item-row">` +
              `<div class="col-status"><span class="status-badge status-available">販售中</span>` +
              `<span class="stock-text num">${escapeHtml(item.quantityText || "未標明")}</span></div>` +
              `<div class="col-info">` +
              `<div class="item-top-meta"><span class="brand-tag">${escapeHtml(
                item.brand || "其他"
              )}</span>${boardBadge}${bulkTag}</div>` +
              `<button type="button" class="item-title-btn" data-open-item="${escapeHtml(
                item.id
              )}">${escapeHtml(item.title)}</button>` +
              `<div class="item-spec">${escapeHtml(item.specNote || "")}</div>` +
              `<div class="item-sub-meta"><span>賣家 <strong>${escapeHtml(
                author
              )}</strong></span><span>· ${formatMinutesAgo(
                minsAgo
              )}</span>${tagsHtml}</div>` +
              `</div>` +
              `<div class="col-price"><span class="price-main num">${escapeHtml(
                item.priceDisplay
              )}</span>${dealHtml}</div>` +
              `<div class="col-expiry">${expHtml}</div>` +
              `<div class="col-actions">${
                pttUrl
                  ? `<a class="btn-ptt" href="${escapeHtml(
                      pttUrl
                    )}" target="_blank" rel="nofollow noopener noreferrer">PTT 原文 ↗</a>`
                  : `<span class="btn-ptt is-disabled" aria-disabled="true">站內信查詢</span>`
              }</div>` +
              `</article>`
            );
          })
          .join("\n")
      : `<div class="empty-state"><strong>目前暫無符合條件的販售中票券</strong></div>`;

  const availCountByPid: Record<string, number> = {};
  for (const it of available) {
    if (
      (it.source !== "local" || it.deliveryMode === "online") &&
      it.standardProductId &&
      it.unitPriceValue != null &&
      Number.isFinite(Number(it.unitPriceValue)) &&
      Number(it.unitPriceValue) > 0
    ) {
      availCountByPid[it.standardProductId] = (availCountByPid[it.standardProductId] || 0) + 1;
    }
  }

  const featuredProds: Array<{
    cnt: number;
    samples: number;
    pid: string;
    prod: StandardProductTrend;
    s7: HistoryWindowSummary;
  }> = [];

  for (const [pid, prod] of Object.entries(exportedProducts)) {
    const dec = prod.decimals ?? 1;
    const s7 =
      summarizeHistoryWindow(prod.history, 7, dec) ||
      summarizeHistoryWindow(prod.history, 30, dec);
    if (!s7) continue;
    featuredProds.push({
      cnt: availCountByPid[pid] || 0,
      samples: s7.samples,
      pid,
      prod,
      s7,
    });
  }

  featuredProds.sort(
    (a, b) => b.cnt - a.cnt || b.samples - a.samples || a.pid.localeCompare(b.pid)
  );

  const sidebarRowsHtml = featuredProds
    .slice(0, 10)
    .map(({ cnt, pid, prod, s7 }) => {
      const avgStr = formatStdValue(prod, s7.avg);
      const minStr = formatStdValue(prod, s7.min);
      const maxStr = formatStdValue(prod, s7.max);
      return `<a class="market-mini-item market-mini-link" href="p/${escapeHtml(
        pid
      )}.html"><div class="market-mini-top"><span class="market-mini-name">${escapeHtml(
        prod.shortName || prod.name || pid
      )}</span><span class="market-mini-avg num">${escapeHtml(
        avgStr
      )}</span></div><div class="market-mini-sub"><span>區間 ${escapeHtml(
        minStr
      )}～${escapeHtml(maxStr)}</span><span class="num">${cnt} 筆販售中</span></div></a>`;
    })
    .join("\n");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: "TW Data Radar 台灣資料雷達",
        url: `${SITE_ORIGIN}/`,
        email: "twdataradar@gmail.com",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "PTT 跨板資訊整合", item: `${SITE_ORIGIN}/ptt/` },
          { "@type": "ListItem", position: 2, name: "票券交易", item: `${SITE_ORIGIN}/ptt/ticket/` },
        ],
      },
      {
        "@type": "WebApplication",
        name: "PTT 票券交易與 e-coupon 即時行情",
        url: `${SITE_ORIGIN}/ptt/ticket/`,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        inLanguage: "zh-Hant",
        publisher: { "@id": `${SITE_ORIGIN}/#organization` },
        description:
          "整合 PTT e-coupon 電子票券行情與全台各縣市地方板餐券、禮券、電影票及點數轉讓，自動拆解一文多賣並統計近 7/14/30 天最高、行情與最低價格曲線。",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "TWD",
        },
      },
    ],
  };

  const topbarSearchHtml = `      <div class="sr-topbar-search">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="20" y1="20" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="search"
            id="search-input"
            placeholder="搜尋商品、品牌、縣市、車站或賣家..."
            autocomplete="off"
            aria-label="搜尋商品、品牌、縣市、車站或賣家"
          />
          <kbd class="search-kbd" aria-hidden="true">/</kbd>
        </div>
      </div>`;

  const subheaderRightHtml = `      <div class="sr-subheader-right">
        <div class="sr-live-meta mono" title="即時庫存狀態">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span><strong class="num" id="header-stock-count">${available.length}</strong> 筆販售中</span>
          <span class="status-sep" aria-hidden="true">·</span>
          <span class="status-sync" id="header-sync-time">${escapeHtml(syncLabel)}</span>
        </div>
      </div>`;

  const mainHtml = `  <main class="container page-content">
    <div id="board-status-banner" class="board-status-banner hidden" role="status" aria-live="polite">
      <div class="board-status-content">
        <span class="board-status-icon" aria-hidden="true">ℹ️</span>
        <p id="board-status-text" class="board-status-text"></p>
      </div>
      <button type="button" id="board-status-close" class="board-status-close" title="關閉提醒" aria-label="關閉看板狀態提醒">✕</button>
    </div>

    <section class="panel trend-hero" aria-label="商品價格曲線分析">
      <div class="trend-hero-header">
        <div>
          <div class="section-eyebrow">PRICE ANALYTICS・歷史行情曲線</div>
          <h2 class="section-title" id="hero-chart-title">全家 林鳳營全脂/低脂鮮奶 936ml</h2>
        </div>
        <div class="trend-hero-controls">
          <div class="segmented-control" id="hero-range-selector" role="group" aria-label="時間區間">
            <button type="button" class="seg-btn" data-days="7" aria-pressed="false">近 7 天</button>
            <button type="button" class="seg-btn active" data-days="14" aria-pressed="true">近 14 天</button>
            <button type="button" class="seg-btn" data-days="30" aria-pressed="false">近 30 天</button>
          </div>
          <button type="button" id="toggle-hero-chart" class="ghost-btn" aria-expanded="true" aria-controls="hero-chart-body">收合圖表 ▲</button>
        </div>
      </div>

      <div id="hero-chart-body" class="trend-hero-body">
        <div class="product-pills" id="hero-product-pills" role="tablist" aria-label="熱門商品行情切換"></div>
        <div class="product-select-wrap">
          <label class="product-select-label" for="hero-product-select">切換商品行情</label>
          <select id="hero-product-select" class="product-select" aria-label="選擇要查看行情的商品"></select>
        </div>
        <div class="trend-hero-split">
          <div class="kpi-grid kpi-grid-compact" id="hero-kpi-grid"></div>
          <div class="chart-card">
            <div class="chart-legend-row">
              <div class="chart-legend">
                <span class="legend-item"><i class="swatch swatch-max"></i>最高價</span>
                <span class="legend-item"><i class="swatch swatch-avg"></i>平均價</span>
                <span class="legend-item"><i class="swatch swatch-min"></i>最低價</span>
                <span class="legend-item"><i class="swatch swatch-band"></i>價格區間</span>
              </div>
              <span class="chart-hint">滑鼠移上曲線看每日數值</span>
            </div>
            <div class="chart-stage chart-stage-compact" id="hero-chart-container"></div>
          </div>
        </div>
      </div>
    </section>

    <div class="main-grid">
      <section class="inventory-column" aria-label="上架商品庫存清單">
        <h2 class="sr-only">即時上架票券庫存清單</h2>
        <div class="category-bar" id="category-bar" role="tablist" aria-label="品牌分類篩選"></div>
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="segmented-control source-switcher" id="source-switcher" role="group" aria-label="資料來源">
              <button type="button" class="seg-btn active" data-source="all" aria-pressed="true">全部來源</button>
              <button type="button" class="seg-btn" data-source="ecoupon" aria-pressed="false">e-coupon</button>
              <button type="button" class="seg-btn" data-source="local" aria-pressed="false">地方板</button>
            </div>
            <label class="toggle-chip">
              <input type="checkbox" id="filter-available" checked />
              <span>只看販售中</span>
            </label>
            <label class="toggle-chip">
              <input type="checkbox" id="filter-below-avg" />
              <span>🔥 只看低於均價</span>
            </label>
            <span class="result-count" id="result-count">顯示 ${available.length} 筆商品</span>
          </div>
          <div class="toolbar-right">
            <select id="region-select" class="sort-select region-select" aria-label="篩選地區或交付方式">
              <option value="all">全部地區</option>
              <option value="online">線上轉贈</option>
${regionOptionsHtml}
            </select>
            <label class="sort-label" for="sort-select">排序</label>
            <select id="sort-select" class="sort-select">
              <option value="newest">最新上架</option>
              <option value="deal">低於均價優先（跨品項）</option>
              <option value="price-asc">現金單價由低到高</option>
              <option value="price-desc">現金單價由高到低</option>
              <option value="expiry">效期由長到短</option>
            </select>
            <div class="segmented-control view-switcher" role="group" aria-label="檢視模式">
              <button type="button" class="seg-btn active" data-view="list" title="緊湊列表模式" aria-pressed="true">列表</button>
              <button type="button" class="seg-btn" data-view="card" title="卡片模式" aria-pressed="false">卡片</button>
            </div>
          </div>
        </div>

        <div class="ticket-table-frame">
          <div class="list-header" id="list-header">
            <span>狀態 / 庫存</span>
            <span>商品名稱與規格</span>
            <span>價格 / 行情</span>
            <span>期限 / 面交地</span>
            <span>操作</span>
          </div>
          <div id="listings-container" class="listings-container view-list">
${itemRowsHtml}
          </div>
        </div>
        <div id="ticket-load-more-wrap" class="load-more-wrap hidden">
          <button type="button" id="ticket-load-more-btn" class="load-more-btn">載入更多商品</button>
        </div>
      </section>
    </div>

    <section class="ticket-aux-grid" aria-label="熱門行情速覽與查詢技巧">
      <h2 class="sr-only">今日熱門行情速覽與查詢技巧</h2>
      <div class="side-card">
        <div class="side-card-header">
          <h3>📊 今日熱門行情速覽</h3>
          <span class="muted-small">近 7 天均價</span>
        </div>
        <div id="sidebar-market-list" class="market-mini-list market-mini-grid">
${sidebarRowsHtml}
        </div>
      </div>

      <div class="ticket-aux-right">
        <div class="side-card">
          <div class="side-card-header">
            <h3>🧭 行情判讀與查詢技巧</h3>
          </div>
          <ul class="guide-mini-list">
            <li><strong>優於均價：</strong>與近 7 天常態加權均價相比達門檻之現貨。</li>
            <li><strong>全家點數匯率：</strong>採 PTT 習慣的 <code>1:250</code> 格式（越高越划算），圖表綠線代表最高匯率。</li>
            <li><strong>離群過濾：</strong>即期品、限全收與極端報價不計入歷史行情曲線。</li>
            <li><strong>快速搜尋：</strong>按鍵盤 <code>/</code> 可立即聚焦搜尋框查詢商品或賣家。</li>
          </ul>
          <div class="guide-mini-links">
            <a href="about.html">計算方法與免責聲明 →</a>
            <a href="/privacy/">隱私權政策 →</a>
          </div>
        </div>

        <div id="sidebar-affiliate-card" class="side-card affiliate-card hidden">
          <div class="side-card-header">
            <h3>🏷️ 即享券備案 &amp; 省錢推薦</h3>
            <span class="affiliate-disclosure">合作推薦</span>
          </div>
          <p class="side-card-desc">
            PTT 缺貨或不想等站內信時，可參考以下官方即享券與回饋方案。
          </p>
          <div id="sidebar-affiliate-list" class="affiliate-list"></div>
        </div>
      </div>
    </section>

    <section id="seo-guide" class="panel seo-section" aria-label="PTT e-coupon 行情查詢說明與常見問題">
      <div class="seo-header">
        <div class="section-eyebrow">GUIDE &amp; INDEX・電子票券行情百科</div>
        <h2 class="seo-main-title">PTT e-coupon 行情百科與標準商品專頁</h2>
        <p class="seo-intro">
          <strong>TW Data Radar</strong> 整合 PTT <code>e-coupon</code> 電子票券板與全台各縣市地方板的票券轉讓貼文，每 30 分鐘自動解析全家鮮奶、7-11 咖啡、衛生紙、麥當勞即享券、星巴克飲料券、點數、餐券、百貨禮券與電影票；其中 <code>e-coupon</code> 標準商品更提供離群過濾之近 7、14、30 天最高價、行情均價與最低價走勢。
        </p>
      </div>

      <div class="seo-links-block">
        <h3 class="seo-sub-title">熱門標準商品歷史行情專頁</h3>
        <div class="seo-links-grid">
          <div class="seo-link-group">
            <h4>全家 FamilyMart</h4>
            <div class="seo-pill-list">
              <a class="seo-pill" href="p/fm-milk-936.html">林鳳營鮮奶 936ml</a>
              <a class="seo-pill" href="p/fm-milk-375.html">牧場直送鮮乳 375ml</a>
              <a class="seo-pill" href="p/fm-tissue.html">FMC 抽取式衛生紙</a>
              <a class="seo-pill" href="p/fm-strong-latte-l.html">大杯特濃拿鐵</a>
              <a class="seo-pill" href="p/fm-strong-americano-l.html">大杯特濃美式</a>
              <a class="seo-pill" href="p/fm-classic-latte-l.html">大杯經典拿鐵</a>
              <a class="seo-pill" href="p/fm-icecream.html">Fami!ce 霜淇淋</a>
              <a class="seo-pill" href="p/fm-toast.html">醇乳香吐司</a>
              <a class="seo-pill" href="p/fm-greek-yogurt.html">福樂希臘式優格</a>
              <a class="seo-pill" href="p/fm-soymilk.html">光泉無加糖豆漿</a>
              <a class="seo-pill" href="p/fm-imei-blacktea.html">義美錫蘭紅茶</a>
            </div>
          </div>
          <div class="seo-link-group">
            <h4>7-11 CITY CAFE</h4>
            <div class="seo-pill-list">
              <a class="seo-pill" href="p/711-latte-l.html">7-11 大杯拿鐵</a>
              <a class="seo-pill" href="p/711-americano-l.html">7-11 大杯美式</a>
              <a class="seo-pill" href="p/711-latte-m.html">7-11 中杯拿鐵</a>
              <a class="seo-pill" href="p/711-snowice.html">7-11 雪淋霜霜淇淋</a>
            </div>
          </div>
          <div class="seo-link-group">
            <h4>點數與即享券折數</h4>
            <div class="seo-pill-list">
              <a class="seo-pill" href="p/fm-points.html">全家 Fa 點（點數匯率）</a>
              <a class="seo-pill" href="p/fm-giftcard.html">全家禮物卡／錢包</a>
              <a class="seo-pill" href="p/711-happycard.html">統一雲端開心卡</a>
              <a class="seo-pill" href="p/711-openpoint.html">7-11 OPENPOINT 點數</a>
              <a class="seo-pill" href="p/carrefour-wallet.html">家樂福／萬家福錢包</a>
              <a class="seo-pill" href="p/google-play-points.html">Google Play Points</a>
            </div>
          </div>
          <div class="seo-link-group">
            <h4>麥當勞與星巴克</h4>
            <div class="seo-pill-list">
              <a class="seo-pill" href="p/mcd-bigmac.html">麥當勞大麥克</a>
              <a class="seo-pill" href="p/mcd-muffin-coffee.html">豬肉滿福堡加蛋組</a>
              <a class="seo-pill" href="p/mcd-mcchicken.html">麥當勞麥香雞</a>
              <a class="seo-pill" href="p/sbux-bogo.html">星巴克好友分享券</a>
              <a class="seo-pill" href="p/sbux-135.html">星巴克 $135 飲料券</a>
            </div>
          </div>
        </div>
      </div>

      <div class="seo-faq-block">
        <h3 class="seo-sub-title">常見問題（FAQ）</h3>
        <div class="faq-list">
          <details class="faq-item" open>
            <summary>PTT e-coupon 票券行情資料多久更新一次？</summary>
            <p>系統每 30 分鐘透過自動化排程同步 PTT e-coupon 最新交易文章，並同步偵測標題改為「已售出／售完」或賣家推文更新狀態，過濾已結束交易的品項。</p>
          </details>
          <details class="faq-item">
            <summary>全家點數的匯率（例如 1:250）怎麼看？</summary>
            <p>全家點數採用 PTT e-coupon 最直覺的「1:XXX」匯率格式（1 元新台幣可兌換的點數），例如 1:250 代表 1 元換 250 點。匯率數值越高越划算，系統會自動標記優於近 7 天平均匯率的現貨，並將最高匯率（最划算）以綠線呈現。</p>
          </details>
          <details class="faq-item">
            <summary>即期品、限全收或異常報價會影響歷史均價嗎？</summary>
            <p>不會。系統在計算每日與近 7/14/30 天行情統計時，會自動排除即期品、限全收方案、非台幣計價（如 P 幣／OP 點）、7 天內同賣家重複貼文，並以滾動中位數與 MAD 演算法過濾極端離群報價，確保行情曲線反映常態市場價。</p>
          </details>
          <details class="faq-item">
            <summary>如何透過本站在 PTT e-coupon 安全購買電子票券？</summary>
            <p>在列表中找到低於均價或符合需求的商品後，點擊「PTT 原文」即可直接開啟對應交易文，再以 PTT 站內信聯繫賣家確認剩餘庫存與兌換期限。交易前建議留意賣家發文紀錄、兌換期限與付款帳戶資訊。</p>
          </details>
          <details class="faq-item">
            <summary>為什麼網站只顯示商品摘要，不顯示全文或賣家聯絡方式？</summary>
            <p>為尊重原發文者著作權並保護個人隱私，本站不儲存也不公開原始文章全文、LINE ID、電話或銀行帳號，僅萃取結構化的商品規格、單價、效期與狀態摘要，實際交易一律導回 PTT 原文。</p>
          </details>
        </div>
      </div>
    </section>
  </main>`;

  const modalsHtml = `  <div id="detail-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="modal-dialog">
      <div class="modal-header">
        <div>
          <span class="modal-eyebrow" id="modal-eyebrow">商品行情分析</span>
          <div class="modal-title" id="modal-title"></div>
        </div>
        <button type="button" id="modal-close" class="icon-btn modal-close-btn" aria-label="關閉視窗">✕</button>
      </div>
      <div class="modal-body" id="modal-body"></div>
    </div>
  </div>`;

  const scriptsHtml = `  <script src="/ptt/ticket/app.js?v=${ASSET_VER}"></script>`;

  return renderPttLayout({
    title: "PTT 票券交易與 e-coupon 行情｜TW Data Radar",
    description:
      "整合 PTT e-coupon 電子票券行情與全台地方板餐券、禮券、電影票、點數轉讓，提供近 7/14/30 天價格走勢、來源切換、地區篩選與即時搜尋。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/ticket/`,
    ogImage: `${SITE_ORIGIN}/ptt/ticket/og-cover.png`,
    ogImageAlt: "PTT 票券交易與 e-coupon 即時庫存與價格行情分析面板",
    jsonLd,
    activeNav: "ticket",
    extraStyles: ["/ptt/ticket/styles.css"],
    topbarSearchHtml,
    topbarRightHtml: ``,
    breadcrumbs: [
      { name: "PTT 跨板資訊整合", href: "/ptt/" },
      { name: "票券交易" },
    ],
    h1: "PTT 票券交易與 e-coupon 即時行情",
    subheaderRightHtml,
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>資料由自動化排程每 30 分鐘同步並過濾極端離群值，實際庫存與價格請以 PTT 原文站內信為準。</span>`,
    footerRightHtml: `        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="about.html">計算說明</a>
        <a href="/privacy/">隱私權政策</a>
        <a href="mailto:twdataradar@gmail.com">twdataradar@gmail.com</a>
        <span class="sr-kbd-hint mono">按 <kbd>/</kbd> 快速搜尋</span>`,
    modalsHtml,
    scriptsHtml,
    includeSharedThemeJs: false,
  });
}
