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
  renderActiveCityLinksHtml,
  renderBoardRulesTable,
  renderMarketFilterBar,
  renderMarketFilterPanels,
  renderMarketModalAndToast,
  renderMarketSearchHtml,
  renderMarketSubpage,
  renderPaginationBarHtml,
  renderPerPageSelectHtml,
  renderSortSelectHtml,
  renderStaticItemCard,
} from "./market-shared";

export function renderTradeMainPage(payload: MarketPayload): string {
  const tradeItems = getActiveMarketItems(
    payload.ITEMS || [],
    (it) => it.intent === "sell" && it.category !== "票券/點數"
  );
  const collapsedEntries = collapseMarketItemsByAuthor(tradeItems);
  const resultCountText = formatSsrResultCount(tradeItems.length, collapsedEntries);
  const syncDisplay = formatMarketSyncDisplay(payload);
  const boards = payload.BOARDS || [];
  const activeCities = getActiveCitiesFromBoards(boards);

  const cardsHtml =
    collapsedEntries.length > 0
      ? collapsedEntries
          .slice(0, 24)
          .map(({ item, otherCount }, idx) =>
            renderStaticItemCard(item, payload.POSTS || {}, idx, otherCount)
          )
          .join("\n")
      : `<div class="empty-state"><strong>目前暫無活躍二手交易物件</strong><p>系統每 30 分鐘自動抓取全台 ${activeCities.size || 17} 縣市 ${boards.length || 45} 個地方板。</p></div>`;

  const rulesHtml = renderBoardRulesTable(payload.BOARDS || []);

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
          { "@type": "ListItem", position: 2, name: "二手交易列表", item: `${SITE_ORIGIN}/ptt/trade/` },
        ],
      },
      {
        "@type": "WebApplication",
        name: "PTT 二手交易列表",
        url: `${SITE_ORIGIN}/ptt/trade/`,
        applicationCategory: "ShoppingApplication",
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
        <div class="sr-live-meta mono" title="已收錄 ${activeCities.size || 17} 縣市共 ${boards.length || 45} 個地方板與置底集中串">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span><strong class="num" id="header-active-count">${tradeItems.length}</strong> 件販售中</span>
          <span class="status-sep" aria-hidden="true">·</span>
          <span class="status-sync" id="header-sync-time">${escapeHtml(syncDisplay)}</span>
        </div>
      </div>`;

  const filterBarHtml = renderMarketFilterBar({
    scope: "trade",
    defaultCity: "all",
    totalCount: tradeItems.length,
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
${renderSortSelectHtml()}
${renderPerPageSelectHtml()}

          <div class="segmented-control view-switcher" role="group" aria-label="檢視模式">
            <button type="button" class="seg-btn active" data-view="card" title="圖文卡片模式" aria-pressed="true">卡片</button>
            <button type="button" class="seg-btn" data-view="list" title="緊湊列表模式" aria-pressed="false">列表</button>
          </div>
        </div>
      </section>

      <section aria-label="二手交易物件清單">
        <h2 class="sr-only">最新二手交易物件列表</h2>
        <div id="items-container" class="items-container view-card">
${cardsHtml}
        </div>
${renderPaginationBarHtml()}
      </section>
    </div>
  </main>

  <section class="seo-bottom-band" aria-label="PTT 地方板二手交易規則與說明">
    <div class="sr-container seo-guide-section">
      <details class="seo-details">
        <summary class="seo-details-summary">
          <h2>交易日限制、去重邏輯與隱私遮蔽說明</h2>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <div class="seo-editorial-cols">
            <div class="seo-editorial-col">
              <h3>交易日與去重邏輯</h3>
              <p>
                PTT 各地方板對交易文有不同的開放時段與清文規則（例如桃園、信義、松山限週六日、林口限週五、內湖限週五六、文山與新店限週六，且內湖、松山、文山板主每週例行清理交易文；中壢與高雄買賣集中置底、台南 3C 與票券則分別設專屬置底串）。本站排程定時抓取獨立交易文與置底集中串，並針對 21 天內同一作者跨板張貼的相同商品進行合併去重。
              </p>
            </div>
            <div class="seo-editorial-col">
              <h3>隱私遮蔽與聯繫方式</h3>
              <p>
                為保護交易雙方隱私並避免搬運全文，頁面僅顯示結構化萃取的品名、價格、品況、面交路名／捷運站與注意事項，手機號碼與 LINE ID 一律自動遮蔽，請點擊「原文 ↗」直接透過 PTT 站內信向賣家確認庫存與面交時間。
              </p>
            </div>
          </div>
        </div>
      </details>

      <details id="board-rules" class="seo-details">
        <summary class="seo-details-summary">
          <h3>各地方板交易日與清文規則總表</h3>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <p>
            以下彙整目前收錄之各地方板交易日規範、板主定期清文習慣與置底集中串狀態，方便查詢 PTT 各地方板買賣規則：
          </p>
          <div class="rules-table-wrap">
            ${rulesHtml}
          </div>
        </div>
      </details>

      <div class="seo-links-block">
        <h3>依縣市與熱門交易分類專頁瀏覽</h3>
        <div class="seo-chip-links">
          ${renderActiveCityLinksHtml("trade", activeCities)}
          <a href="/ptt/trade/3c/">3C／影音商品</a>
          <a href="/ptt/trade/appliances/">二手家電</a>
          <a href="/ptt/trade/furniture/">二手家具</a>
          <a href="/ptt/ticket/">找票券與點數 →</a>
          <a href="/ptt/swap/">看全部以物易物 →</a>
          <a href="/ptt/give/">看全部免費贈送 →</a>
        </div>
      </div>
    </div>
  </section>`;

  const pageCfg = {
    scope: "trade",
    dataPath: "/ptt/data/trade.json",
    regionGroups: buildClientRegionGroups(),
  };
  const scriptsHtml = `  <script>window.PTT_MARKET_PAGE = ${JSON.stringify(pageCfg).replace(/<\//g, "<\\/")};</script>
  <script src="/ptt/market/market.js?v=${ASSET_VER}"></script>`;

  return renderPttLayout({
    title: "PTT 二手交易列表｜地方板買賣即時彙整｜TW Data Radar",
    description:
      "即時彙整 PTT 全台地方板二手買賣文章與置底集中串，自動拆單並標示面交地標與捷運站，支援依價格排序、行政區複選、同賣家摺疊、封鎖賣家 ID 與收藏清單。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/trade/`,
    jsonLd,
    activeNav: "trade",
    showFavoritesBtn: true,
    extraStyles: ["/ptt/market/market.css"],
    topbarSearchHtml: renderMarketSearchHtml(
      "搜尋商品、車站或賣家...",
      "搜尋商品、車站或賣家"
    ),
    breadcrumbs: [
      { name: "PTT 跨板資訊整合", href: "/ptt/" },
      { name: "二手交易列表" },
    ],
    h1: "PTT 二手交易列表｜地方板二手買賣即時彙整",
    subheaderRightHtml,
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>自動彙整各地方板及置底集中串，自動遮蔽個人電話與 LINE ID，聯絡請一律返回 PTT 站內信。</span>`,
    footerRightHtml: `        <a href="#board-rules">地方板規則</a>
        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="/privacy/">隱私權政策</a>
        <span class="sr-kbd-hint mono">按 <kbd>/</kbd> 快速搜尋</span>`,
    modalsHtml: `${renderMarketFilterPanels("trade", "all", payload, tradeItems.length)}\n${renderMarketModalAndToast()}`,
    scriptsHtml,
    includeSharedThemeJs: false,
  });
}

export function renderTradeSubpage(slug: string, payload: MarketPayload): string | null {
  const cfg = MARKET_SEO_PAGES.find((p) => p.slug === `trade/${slug}`);
  if (!cfg) return null;
  return renderMarketSubpage(cfg, payload);
}
