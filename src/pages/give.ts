import { ASSET_VER, SITE_ORIGIN, escapeHtml } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";
import type { MarketPayload } from "../types";
import {
  MARKET_SEO_PAGES,
  buildClientRegionGroups,
  collapseMarketItemsByAuthor,
  formatMarketSyncDisplay,
  formatSsrResultCount,
  getActiveCitiesFromBoards,
  getActiveMarketItems,
  isLocalBoard,
  renderActiveCityLinksHtml,
  renderMarketFilterBar,
  renderMarketFilterPanels,
  renderMarketModalAndToast,
  renderMarketSearchHtml,
  renderMarketSubpage,
  renderPaginationBarHtml,
  renderPerPageSelectHtml,
  renderStaticItemCard,
} from "./market-shared";

export function renderGiveMainPage(payload: MarketPayload): string {
  const giveItems = getActiveMarketItems(payload.ITEMS || [], (it) => it.intent === "free");
  const collapsedEntries = collapseMarketItemsByAuthor(giveItems);
  const resultCountText = formatSsrResultCount(giveItems.length, collapsedEntries);
  const syncDisplay = formatMarketSyncDisplay(payload);
  const boards = payload.BOARDS || [];
  const localBoards = boards.filter(isLocalBoard);
  const hasGiveBoard = boards.some((b) => b.id === "give");
  const activeCities = getActiveCitiesFromBoards(boards);
  const sourceScopeText = hasGiveBoard
    ? `全台 ${activeCities.size || 17} 縣市 ${localBoards.length || 45} 個地方板與 PTT give 贈送板`
    : `全台 ${activeCities.size || 17} 縣市 ${localBoards.length || 45} 個地方板`;

  const cardsHtml =
    collapsedEntries.length > 0
      ? collapsedEntries
          .slice(0, 24)
          .map(({ item, otherCount }, idx) =>
            renderStaticItemCard(item, payload.POSTS || {}, idx, otherCount)
          )
          .join("\n")
      : `<div class="empty-state"><strong>目前暫無活躍免費贈送物件</strong><p>系統每 30 分鐘自動抓取${sourceScopeText}。</p></div>`;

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
          { "@type": "ListItem", position: 2, name: "免費贈送列表", item: `${SITE_ORIGIN}/ptt/give/` },
        ],
      },
      {
        "@type": "WebApplication",
        name: "PTT 免費贈送列表",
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
        <div class="sr-live-meta mono" title="已收錄 ${sourceScopeText}與置底集中串">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span><strong class="num" id="header-active-count">${giveItems.length}</strong> 件待贈出</span>
          <span class="status-sep" aria-hidden="true">·</span>
          <span class="status-sync" id="header-sync-time">${escapeHtml(syncDisplay)}</span>
        </div>
      </div>`;

  const filterBarHtml = renderMarketFilterBar({
    scope: "give",
    defaultCity: "all",
    totalCount: giveItems.length,
  });

  const mainHtml = `${filterBarHtml}

  <main class="sr-container market-workspace">
    <div class="market-main-area">
      <section class="toolbar-wrap" aria-label="顯示筆數與檢視模式">
        <div class="toolbar-left">
          <span class="result-count" id="result-count">${escapeHtml(resultCountText)}</span>
          <span id="collapse-paused-hint" class="collapse-paused-hint hidden">搜尋／價格排序時已自動展開</span>
          <span id="blocked-hidden-hint" class="blocked-hidden-hint hidden"></span>
        </div>

        <div class="toolbar-right">
${renderPerPageSelectHtml()}

          <div class="segmented-control view-switcher" role="group" aria-label="檢視模式">
            <button type="button" class="seg-btn active" data-view="card" title="圖文卡片模式" aria-pressed="true">卡片</button>
            <button type="button" class="seg-btn" data-view="list" title="緊湊列表模式" aria-pressed="false">列表</button>
          </div>
        </div>
      </section>

      <section aria-label="免費贈送物件清單">
        <h2 class="sr-only">最新免費贈送物件列表</h2>
        <div id="items-container" class="items-container view-card">
${cardsHtml}
        </div>
${renderPaginationBarHtml()}
      </section>
    </div>
  </main>

  <section class="seo-bottom-band" aria-label="PTT 地方板免費贈送索引與說明">
    <div class="sr-container seo-guide-section">
      <details class="seo-details">
        <summary class="seo-details-summary">
          <h2>免費贈送資訊怎麼整理？</h2>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <div class="seo-editorial-cols">
            <div class="seo-editorial-col">
              <h3>跨板贈物來源</h3>
              <p>
                本站同時彙整 PTT 全台 ${localBoards.length || 45} 個地方板（含置底集中串）與全國性的 <code>give</code> 贈送板。地方板與贈送板常出現同一作者跨板張貼、一篇文章列有多件物品，或附帶賣貨便運費／包材費／自備寄編等索取條件。
              </p>
            </div>
            <div class="seo-editorial-col">
              <h3>自動整理與聯繫方式</h3>
              <p>
                本頁面透過自動化排程解析獨立贈物文與置底推文，自動偵測標題改為「已贈出／送出／贈畢」或洽中的狀態；純寄送與線上轉贈物件會標示「全台」，並於匯出時移除電話與 LINE ID，點選「原文 ↗」即可返回 PTT 站內信聯繫贈與者。
              </p>
            </div>
          </div>
        </div>
      </details>

      <div class="seo-links-block">
        <h3>依縣市與熱門贈物分類瀏覽</h3>
        <div class="seo-chip-links">
          ${renderActiveCityLinksHtml("give", activeCities)}
          <a href="/ptt/trade/appliances/">二手家電</a>
          <a href="/ptt/trade/furniture/">二手家具</a>
          <a href="/ptt/swap/">看全部以物易物 →</a>
          <a href="/ptt/trade/">看全部二手交易列表 →</a>
        </div>
      </div>
    </div>
  </section>`;

  const pageCfg = {
    scope: "give",
    dataPath: "/ptt/data/give.json",
    regionGroups: buildClientRegionGroups(),
  };
  const scriptsHtml = `  <script>window.PTT_MARKET_PAGE = ${JSON.stringify(pageCfg).replace(/<\//g, "<\\/")};</script>
  <script src="/ptt/market/market.js?v=${ASSET_VER}"></script>`;

  return renderPttLayout({
    title: "PTT 免費贈送列表｜give 贈送板與地方板即時贈物｜TW Data Radar",
    description:
      "跨板彙整 PTT give 贈送板與全台各地方板的免費贈送文章與置底推文，支援縣市行政區複選、車站搜尋、全台可寄送與線上轉贈篩選。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/give/`,
    jsonLd,
    activeNav: "give",
    showFavoritesBtn: true,
    extraStyles: ["/ptt/market/market.css"],
    topbarSearchHtml: renderMarketSearchHtml(
      "搜尋贈物、車站或作者...",
      "搜尋贈物、車站或作者"
    ),
    breadcrumbs: [
      { name: "PTT 跨板資訊整合", href: "/ptt/" },
      { name: "免費贈送列表" },
    ],
    h1: "PTT 免費贈送列表｜give 贈送板與地方板即時贈物",
    subheaderRightHtml,
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>自動彙整各地方板、PTT give 贈送板及置底集中串，自動遮蔽個人電話與 LINE ID，聯絡請一律返回 PTT 站內信。</span>`,
    footerRightHtml: `        <a href="/ptt/trade/#board-rules">地方板規則</a>
        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="/privacy/">隱私權政策</a>
        <span class="sr-kbd-hint mono">按 <kbd>/</kbd> 快速搜尋</span>`,
    modalsHtml: `${renderMarketFilterPanels("give", "all", payload, giveItems.length)}\n${renderMarketModalAndToast()}`,
    scriptsHtml,
    includeSharedThemeJs: false,
  });
}

export function renderGiveSubpage(slug: string, payload: MarketPayload): string | null {
  const cfg = MARKET_SEO_PAGES.find((p) => p.slug === `give/${slug}`);
  if (!cfg) return null;
  return renderMarketSubpage(cfg, payload);
}
