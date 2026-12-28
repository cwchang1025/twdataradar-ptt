import { PRODUCTS_BY_ID, STANDARD_PRODUCTS_CATALOG } from "../data/products";
import { SITE_ORIGIN, escapeHtml, safeHttpUrl, taiwanNowParts } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";
import type { TicketListingsPayload, TicketTrendsPayload } from "../types";
import {
  computeLiveExpiryDaysLeft,
  formatStdValue,
  normalizeLegacyRateListing,
  normalizeLegacyRateProducts,
  summarizeHistoryWindow,
} from "./ticket";

export function renderTicketPdpPage(
  productId: string,
  listingsPayload: TicketListingsPayload,
  trendsPayload: TicketTrendsPayload
): string | null {
  const product = PRODUCTS_BY_ID[productId];
  if (!product) return null;

  const twNow = taiwanNowParts();
  const syncLabel = listingsPayload.lastSyncText || twNow.syncLabel;
  const nowIso = listingsPayload.generatedAt || twNow.iso;
  const normalizedProducts = normalizeLegacyRateProducts(trendsPayload.standardProducts || {});
  const prodTrend = normalizedProducts[productId];
  const history = prodTrend?.history || [];
  const isRate = product.id === "fm-points" || product.higherIsBetter;
  const decimals = isRate ? 1 : product.decimals;

  const s7 = summarizeHistoryWindow(history, 7, decimals);
  const s14 = summarizeHistoryWindow(history, 14, decimals);
  const s30 = summarizeHistoryWindow(history, 30, decimals);

  const postsMap = listingsPayload.posts || {};
  const availableOffers = (listingsPayload.listings || [])
    .map((o) => normalizeLegacyRateListing(o))
    .filter(
      (o) =>
        (o.source !== "local" || o.deliveryMode === "online") &&
        o.standardProductId === productId &&
        o.status === "available" &&
        o.unitPriceValue != null &&
        Number.isFinite(Number(o.unitPriceValue)) &&
        Number(o.unitPriceValue) > 0
    )
    .map((o) => ({
      ...o,
      liveExpiryDaysLeft: computeLiveExpiryDaysLeft(o, twNow.dateStr),
    }))
    .filter((o) => o.liveExpiryDaysLeft >= 0)
    .sort((a, b) => {
      const pa =
        a.unitPriceValue != null && Number(a.unitPriceValue) > 0
          ? Number(a.unitPriceValue)
          : isRate
          ? 0
          : 999999;
      const pb =
        b.unitPriceValue != null && Number(b.unitPriceValue) > 0
          ? Number(b.unitPriceValue)
          : isRate
          ? 0
          : 999999;
      if (pa !== pb) return isRate ? pb - pa : pa - pb;
      return Number(a.postedMinutesAgo || 999999) - Number(b.postedMinutesAgo || 999999);
    });

  const bestOffer = availableOffers[0] || null;
  const pageTitle = `${product.shortName} PTT 行情與庫存｜TW Data Radar`;
  const canonicalUrl = `${SITE_ORIGIN}/ptt/ticket/p/${product.id}.html`;

  let metaDesc: string;
  if (s7) {
    const label = isRate ? "平均匯率" : "均價";
    metaDesc = `PTT e-coupon「${product.shortName}」即時庫存與行情：近 7 天${label} ${formatStdValue(
      product,
      s7.avg
    )}（${formatStdValue(product, s7.min)}～${formatStdValue(
      product,
      s7.max
    )}），目前 ${availableOffers.length} 筆販售中，自動排除即期與離群報價，附原文連結。`;
  } else {
    metaDesc = `即時查詢 PTT e-coupon「${product.shortName}」最新販售庫存與近 7/14/30 天歷史價格走勢，自動拆解一文多賣並排除即期與離群報價，附 PTT 原文直連。`;
  }

  const primaryQuery = product.aliases[0] || product.shortName;
  const interactiveHref = `../?product=${encodeURIComponent(
    product.id
  )}&q=${encodeURIComponent(primaryQuery)}`;

  const retailNote =
    product.retailPrice !== null
      ? `官方原價參考：$${product.retailPrice}`
      : isRate
      ? "單位：PTT 常見 1:XXX 點數匯率（越高越划算）"
      : "折扣／點數類標準商品";

  const bestLabel = isRate ? "目前架上最佳匯率" : "目前架上最低報價";
  const bestValue = bestOffer ? bestOffer.priceDisplay : "暫無現貨";

  let aiSummary: string;
  if (s7) {
    const unitKind = isRate ? "平均匯率為" : "常態行情均價為";
    const rangeTxt = isRate
      ? `最低 ${formatStdValue(product, s7.min)}、最高 ${formatStdValue(product, s7.max)}`
      : `最低 ${formatStdValue(product, s7.min)}、最高 ${formatStdValue(product, s7.max)}`;
    aiSummary = `截至 ${twNow.displayDate}，近 7 天 PTT e-coupon「${product.name}」${unitKind} ${formatStdValue(
      product,
      s7.avg
    )}（${rangeTxt}），共統計 ${s7.samples} 筆有效報價；目前架上共有 ${
      availableOffers.length
    } 筆販售中。`;
  } else {
    aiSummary = `「${product.name}」持續追蹤 PTT e-coupon 最新開價中，系統每 30 分鐘自動收錄有效非即期報價並建立 7/14/30 天歷史行情基準。`;
  }

  const summaryRows = [s7, s14, s30]
    .filter((s): s is NonNullable<typeof s7> => s !== null)
    .map(
      (s) =>
        `<tr><td><strong>近 ${s.days} 天</strong>（涵蓋 ${s.actualDays} 日）</td>` +
        `<td class="num" style="color:var(${isRate ? "--max-color" : "--min-color"});font-weight:700;">${escapeHtml(
          formatStdValue(product, s.min)
        )}</td>` +
        `<td class="num" style="color:var(--avg-color);font-weight:800;">${escapeHtml(
          formatStdValue(product, s.avg)
        )}</td>` +
        `<td class="num" style="color:var(${isRate ? "--min-color" : "--max-color"});font-weight:700;">${escapeHtml(
          formatStdValue(product, s.max)
        )}</td>` +
        `<td class="num">${s.samples} 筆</td></tr>`
    )
    .join("");

  const summaryTableHtml = summaryRows
    ? `<table class="pdp-table"><thead><tr><th scope="col">統計區間</th><th scope="col" class="num">${
        isRate ? "最低匯率" : "最低價"
      }</th><th scope="col" class="num">${
        isRate ? "平均匯率" : "行情均價"
      }</th><th scope="col" class="num">${
        isRate ? "最高匯率" : "最高價"
      }</th><th scope="col" class="num">有效樣本</th></tr></thead><tbody>${summaryRows}</tbody></table>`
    : `<p class="pdp-empty">近 30 天尚無足夠常態報價樣本，歡迎稍後再回來查看累積行情。</p>`;

  const offersRowsHtml = availableOffers
    .slice(0, 30)
    .map((o) => {
      const post = postsMap[o.postId];
      const pttUrl = safeHttpUrl(post?.pttUrl);
      const author = o.author || post?.author || "—";
      const boardTag =
        o.source === "local" && o.boardLabel
          ? ` <span class="source-board-tag">${escapeHtml(o.boardLabel)}</span>`
          : "";
      const bulk = o.bulkOnly ? ' <span class="bulk-tag">限全收</span>' : "";
      const exp = o.expiryDate ? o.expiryDate.replace(/-/g, "/") : "未標明";
      return (
        `<tr><td class="pdp-title-cell"><strong>${escapeHtml(o.title)}</strong>${boardTag}${bulk}</td>` +
        `<td class="num" style="font-weight:800;">${escapeHtml(o.priceDisplay)}</td>` +
        `<td>${escapeHtml(o.quantityText || "未標明")}</td>` +
        `<td>${escapeHtml(exp)}</td>` +
        `<td>${escapeHtml(author)}</td>` +
        `<td>${
          pttUrl
            ? `<a class="btn-ptt" href="${escapeHtml(
                pttUrl
              )}" target="_blank" rel="nofollow noopener noreferrer">PTT 原文 ↗</a>`
            : `<span class="btn-ptt is-disabled">站內信查詢</span>`
        }</td></tr>`
      );
    })
    .join("");

  const offersTableHtml = offersRowsHtml
    ? `<table class="pdp-table"><thead><tr><th scope="col">商品規格</th><th scope="col" class="num">報價</th><th scope="col">數量</th><th scope="col">兌換期限</th><th scope="col">賣家 ID</th><th scope="col">連結</th></tr></thead><tbody>${offersRowsHtml}</tbody></table>`
    : `<p class="pdp-empty">目前架上暫無販售中現貨，您可先參考下方近期歷史價格區間，或回到總覽頁查看最新貼文。</p>`;

  const dailyRowsHtml = [...history]
    .slice(-14)
    .reverse()
    .map(
      (d) =>
        `<tr><td class="num">${escapeHtml(d.fullDate || d.date)}</td>` +
        `<td class="num" style="color:var(${isRate ? "--max-color" : "--min-color"});font-weight:700;">${escapeHtml(
          formatStdValue(product, d.min)
        )}</td>` +
        `<td class="num" style="color:var(--avg-color);font-weight:800;">${escapeHtml(
          formatStdValue(product, d.median ?? d.avg)
        )}</td>` +
        `<td class="num" style="color:var(${isRate ? "--min-color" : "--max-color"});font-weight:700;">${escapeHtml(
          formatStdValue(product, d.max)
        )}</td>` +
        `<td class="num">${Number(d.count) || 0} 筆</td></tr>`
    )
    .join("");

  const dailyTableHtml = dailyRowsHtml
    ? `<table class="pdp-table"><thead><tr><th scope="col">日期</th><th scope="col" class="num">${
        isRate ? "當日最低匯率" : "當日最低"
      }</th><th scope="col" class="num">${
        isRate ? "匯率中位數" : "行情中位數"
      }</th><th scope="col" class="num">${
        isRate ? "當日最高匯率" : "當日最高"
      }</th><th scope="col" class="num">有效樣本</th></tr></thead><tbody>${dailyRowsHtml}</tbody></table>`
    : `<p class="pdp-empty">尚無每日走勢資料。</p>`;

  const sameBrand = STANDARD_PRODUCTS_CATALOG.filter(
    (p) => p.id !== product.id && p.brand === product.brand
  );
  const otherBrand = STANDARD_PRODUCTS_CATALOG.filter(
    (p) => p.id !== product.id && p.brand !== product.brand
  );
  const relatedHtml = [...sameBrand, ...otherBrand]
    .slice(0, 12)
    .map(
      (rp) =>
        `<a class="seo-pill" href="./${escapeHtml(rp.id)}.html">${escapeHtml(
          rp.shortName
        )}</a>`
    )
    .join("");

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
          { "@type": "ListItem", position: 3, name: product.shortName, item: canonicalUrl },
        ],
      },
      {
        "@type": "Dataset",
        name: `${product.name} PTT e-coupon 歷史價格行情統計`,
        description: metaDesc,
        url: canonicalUrl,
        inLanguage: "zh-Hant",
        dateModified: nowIso,
        creator: { "@id": `${SITE_ORIGIN}/#organization` },
        variableMeasured: ["每日最低價", "每日中位數行情價", "每日最高價", "有效報價樣本數"],
        keywords: [
          product.name,
          product.shortName,
          product.brand,
          "PTT e-coupon",
          "電子票券行情",
          ...product.aliases,
        ],
      },
    ],
  };

  const mainHtml = `  <main class="container page-content">
    <section class="panel pdp-hero">
      <div class="pdp-hero-top">
        <div>
          <div class="section-eyebrow">PTT E-COUPON PRICE TRACKER・${escapeHtml(product.brand)}</div>
          <h1 class="pdp-title">${escapeHtml(product.name)}</h1>
          <div class="pdp-meta-row">
            <span>${escapeHtml(retailNote)}</span><span class="pdp-meta-sep" aria-hidden="true">·</span><span>常見關鍵字：${escapeHtml(
    product.aliases.join("、")
  )}</span>
          </div>
        </div>
        <div class="pdp-cta-group">
          <a class="btn-ptt" href="${escapeHtml(interactiveHref)}">查看互動走勢圖與篩選 →</a>
        </div>
      </div>

      <p class="pdp-ai-summary">${escapeHtml(aiSummary)}</p>

      <div class="pdp-kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">${isRate ? "近 7 天平均匯率" : "近 7 天行情均價"}</span>
          <strong class="kpi-value num" style="color:var(--avg-color);">${escapeHtml(
            s7 ? formatStdValue(product, s7.avg) : "—"
          )}</strong>
          <span class="kpi-sub">${
            s7 ? `近 7 天有效樣本 ${s7.samples} 筆` : "累積行情統計中"
          }</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">${isRate ? "近 7 天最高匯率" : "近 7 天最低價"}</span>
          <strong class="kpi-value num" style="color:var(--min-color);">${escapeHtml(
            s7 ? formatStdValue(product, isRate ? s7.max : s7.min) : "—"
          )}</strong>
          <span class="kpi-sub">已排除即期與異常值</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">${isRate ? "近 7 天最低匯率" : "近 7 天最高價"}</span>
          <strong class="kpi-value num" style="color:var(--max-color);">${escapeHtml(
            s7 ? formatStdValue(product, isRate ? s7.min : s7.max) : "—"
          )}</strong>
          <span class="kpi-sub">常態市場區間上緣</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">${bestLabel}</span>
          <strong class="kpi-value num" style="color:var(--accent);">${escapeHtml(bestValue)}</strong>
          <span class="kpi-sub">目前架上 ${availableOffers.length} 筆販售中</span>
        </div>
      </div>
    </section>

    <section class="panel pdp-section">
      <h2>📊 近 7 / 14 / 30 天歷史行情區間彙整</h2>
      <div class="pdp-table-wrap">${summaryTableHtml}</div>
    </section>

    <section class="panel pdp-section">
      <h2>🏷️ 目前 PTT e-coupon 架上販售中報價（${availableOffers.length} 筆）</h2>
      <div class="pdp-table-wrap">${offersTableHtml}</div>
    </section>

    <section class="panel pdp-section">
      <h2>📅 近期每日價格走勢紀錄</h2>
      <div class="pdp-table-wrap">${dailyTableHtml}</div>
    </section>

    <section class="panel pdp-section">
      <h2>🔗 其他熱門 PTT e-coupon 商品行情</h2>
      <div class="seo-pill-list">
        ${relatedHtml}
        <a class="seo-pill" href="../">返回全部商品庫存總覽 →</a>
      </div>
    </section>
  </main>`;

  return renderPttLayout({
    title: pageTitle,
    description: metaDesc,
    canonicalUrl,
    // No offers and no price history means a thin page; keep it out of
    // the index until either returns.
    robots:
      availableOffers.length === 0 && !s7 ? "noindex, follow" : undefined,
    ogImage: `${SITE_ORIGIN}/ptt/ticket/og-cover.png`,
    ogImageAlt: `${product.name} PTT 票券歷史價格行情`,
    jsonLd,
    activeNav: "ticket",
    extraStyles: ["/ptt/ticket/styles.css"],
    topbarRightHtml: `<a class="sr-topbar-link" href="${escapeHtml(
      interactiveHref
    )}">📈 看互動曲線</a>`,
    breadcrumbs: [
      { name: "PTT 跨板資訊整合", href: "/ptt/" },
      { name: "票券交易", href: "/ptt/ticket/" },
      { name: product.shortName },
    ],
    h1: "",
    subheaderRightHtml: `      <div class="sr-subheader-right">
        <div class="sr-live-meta mono">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span>${escapeHtml(syncLabel)}</span>
        </div>
      </div>`,
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>本頁由 Cloudflare Edge 即時組裝（${escapeHtml(
          syncLabel
        )}），實際庫存與價格請以 PTT 原文站內信為準。</span>`,
    footerRightHtml: `        <a href="../">即時行情首頁</a>
        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="../about.html">計算說明</a>
        <a href="/privacy/">隱私權政策</a>
        <a href="mailto:twdataradar@gmail.com">twdataradar@gmail.com</a>`,
  });
}
