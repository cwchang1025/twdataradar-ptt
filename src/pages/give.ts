import { ASSET_VER, SITE_ORIGIN, escapeHtml } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";
import type { MarketPayload } from "../types";
import {
  MARKET_SEO_PAGES,
  extractMarketSyncShort,
  getActiveMarketItems,
  renderMarketModalAndToast,
  renderMarketSearchHtml,
  renderMarketSidebar,
  renderMarketSubpage,
  renderStaticItemCard,
} from "./market-shared";

export function renderGiveMainPage(payload: MarketPayload): string {
  const giveItems = getActiveMarketItems(payload.ITEMS || [], (it) => it.intent === "free");
  const syncShort = extractMarketSyncShort(payload);

  const cardsHtml =
    giveItems.length > 0
      ? giveItems
          .slice(0, 25)
          .map((it) => renderStaticItemCard(it, payload.POSTS || {}))
          .join("\n")
      : `<div class="empty-state"><strong>目前暫無活躍免費贈送物件</strong><p>系統每 30 分鐘自動抓取雙北 26 個地方板。</p></div>`;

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
          { "@type": "ListItem", position: 1, name: "TW Data Radar 首頁", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "PTT 聚合工具", item: `${SITE_ORIGIN}/ptt/` },
          { "@type": "ListItem", position: 3, name: "免費贈送總整理", item: `${SITE_ORIGIN}/ptt/give/` },
        ],
      },
      {
        "@type": "WebApplication",
        name: "PTT 免費贈送總整理",
        url: `${SITE_ORIGIN}/ptt/give/`,
        applicationCategory: "UtilityApplication",
        operatingSystem: "Web",
        inLanguage: "zh-Hant",
        publisher: { "@id": `${SITE_ORIGIN}/#organization` },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "TWD",
        },
      },
    ],
  };

  const subheaderRightHtml = `      <div class="sr-subheader-right">
        <div class="sr-live-meta mono" title="已收錄台北市 13 板＋新北市 13 活躍板與置底集中串">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span><strong class="num" id="header-active-count">${giveItems.length}</strong> 件待贈出</span>
          <span class="status-sep" aria-hidden="true">·</span>
          <span class="status-sync" id="header-sync-time">${escapeHtml(syncShort)}</span>
        </div>
        <div class="intent-tabs" id="intent-tabs" role="tablist" aria-label="贈送清單">
          <button type="button" class="intent-tab tab-free active" data-intent="all">
            全部贈送 <span class="tab-badge num" data-count-for="all">${giveItems.length}</span>
          </button>
        </div>
      </div>`;

  const mainHtml = `  <main class="sr-container market-workspace">
${renderMarketSidebar("give")}

    <div class="market-main-area">
      <section class="toolbar-wrap" aria-label="排序與顯示設定">
        <div class="toolbar-left">
          <span class="result-count" id="result-count">顯示 ${giveItems.length} 件物件</span>
        </div>

        <div class="toolbar-right">
          <select id="sort-select" class="sort-select" aria-label="排序方式">
            <option value="newest">最新刊登</option>
          </select>

          <div class="segmented-control view-switcher" role="group" aria-label="檢視模式">
            <button type="button" class="seg-btn active" data-view="card" title="圖文卡片模式">卡片</button>
            <button type="button" class="seg-btn" data-view="list" title="緊湊列表模式">列表</button>
          </div>
        </div>
      </section>

      <section aria-label="免費贈送物件清單">
        <h2 class="sr-only">最新免費贈送物件列表</h2>
        <div id="items-container" class="items-container view-card">
${cardsHtml}
        </div>
        <div id="load-more-wrap" class="load-more-wrap hidden">
          <button type="button" id="load-more-btn" class="load-more-btn">載入更多物件</button>
        </div>
      </section>
    </div>
  </main>

  <section class="seo-bottom-band" aria-label="PTT 地方板免費贈送索引與說明">
    <div class="sr-container seo-guide-section">
      <h2>雙北地方板免費贈送資訊怎麼整理？</h2>
      <div class="seo-editorial-cols">
        <p>
          PTT 地方板（如內湖、文山、士林、板橋、中和、新店、淡水等）每天都有不少鄰居分享閒置家具、家電、母嬰用品或生活雜物免費自取，但也常出現同一作者跨板張貼、一篇文章內列有多件物品，或只寫在置底集中串推文的情況。
        </p>
        <p>
          本頁面透過自動化排程抓取雙北 26 個地方板並解析獨立贈物文與置底推文，自動偵測標題改為「已贈出／送出」的狀態，並於匯出時移除電話與 LINE ID，協助你在同一頁面依捷運站與生活圈快速篩選，點選「原文 ↗」即可返回 PTT 站內信聯繫贈與者。
        </p>
      </div>

      <h3>依縣市與熱門贈物分類瀏覽</h3>
      <div class="seo-chip-links">
        <a href="/ptt/give/taipei/">台北市免費贈送</a>
        <a href="/ptt/give/new-taipei/">新北市免費贈送</a>
        <a href="/ptt/trade/taipei/">台北市二手交易</a>
        <a href="/ptt/trade/new-taipei/">新北市二手交易</a>
        <a href="/ptt/trade/appliances/">二手家電</a>
        <a href="/ptt/trade/furniture/">二手家具</a>
        <a href="/ptt/trade/swap/">以物易物</a>
        <a href="/ptt/trade/">看雙北二手交易列表 →</a>
      </div>
    </div>
  </section>`;

  const scriptsHtml = `  <script>window.PTT_MARKET_PAGE = { scope: "give", dataPath: "/ptt/data/market.json" };</script>
  <script src="/ptt/market/market.js?v=${ASSET_VER}"></script>`;

  return renderPttLayout({
    title: "PTT 免費贈送總整理｜雙北 26 個地方板即時贈物｜TW Data Radar",
    description:
      "跨板彙整 PTT 台北市 13 板與新北市 13 個地方板的免費贈送文章與置底推文，支援行政區複選、捷運站搜尋、物品分類與自取條件篩選。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/give/`,
    jsonLd,
    activeNav: "give",
    extraStyles: ["/ptt/market/market.css"],
    topbarSearchHtml: renderMarketSearchHtml(
      "搜尋贈物、捷運站（如萬隆/奇岩）、地標或作者...",
      "搜尋贈物、捷運站或作者"
    ),
    topbarRightHtml: `<button type="button" id="open-rules-btn" class="sr-topbar-link mono">26 板規則</button>`,
    breadcrumbs: [
      { name: "首頁", href: "/" },
      { name: "PTT 聚合", href: "/ptt/" },
      { name: "免費贈送總整理" },
    ],
    h1: "PTT 免費贈送總整理｜雙北 26 個地方板即時贈物",
    subheaderRightHtml,
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>自動彙整雙北 26 個活躍地方板及置底集中串，自動遮蔽個人電話與 LINE ID，聯絡請一律返回 PTT 站內信。</span>`,
    footerRightHtml: `        <a href="/ptt/">PTT 總覽</a>
        <a href="/about/">關於本站</a>
        <span class="sr-kbd-hint mono">按 <kbd>/</kbd> 快速搜尋</span>`,
    modalsHtml: renderMarketModalAndToast(),
    scriptsHtml,
    includeSharedThemeJs: false,
  });
}

export function renderGiveSubpage(slug: string, payload: MarketPayload): string | null {
  const cfg = MARKET_SEO_PAGES.find((p) => p.slug === `give/${slug}`);
  if (!cfg) return null;
  return renderMarketSubpage(cfg, payload);
}
