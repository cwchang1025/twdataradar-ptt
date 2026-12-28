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
  renderStaticItemCard,
} from "./market-shared";

export function renderSwapMainPage(payload: MarketPayload): string {
  const swapItems = getActiveMarketItems(payload.ITEMS || [], (it) => it.intent === "swap");
  const collapsedEntries = collapseMarketItemsByAuthor(swapItems);
  const resultCountText = formatSsrResultCount(swapItems.length, collapsedEntries);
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
      : `<div class="empty-state"><strong>目前暫無活躍以物易物物件</strong><p>系統每 30 分鐘自動抓取全台 ${activeCities.size || 17} 縣市 ${boards.length || 45} 個地方板。</p></div>`;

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
          { "@type": "ListItem", position: 2, name: "以物易物列表", item: `${SITE_ORIGIN}/ptt/swap/` },
        ],
      },
      {
        "@type": "WebApplication",
        name: "PTT 以物易物列表",
        url: `${SITE_ORIGIN}/ptt/swap/`,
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
        <div class="sr-live-meta mono" title="已收錄 ${activeCities.size || 17} 縣市共 ${boards.length || 45} 個地方板與置底集中串">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span><strong class="num" id="header-active-count">${swapItems.length}</strong> 件交換中</span>
          <span class="status-sep" aria-hidden="true">·</span>
          <span class="status-sync" id="header-sync-time">${escapeHtml(syncDisplay)}</span>
        </div>
      </div>`;

  const filterBarHtml = renderMarketFilterBar({
    scope: "swap",
    defaultCity: "all",
    totalCount: swapItems.length,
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

      <section aria-label="以物易物物件清單">
        <h2 class="sr-only">最新以物易物物件列表</h2>
        <div id="items-container" class="items-container view-card">
${cardsHtml}
        </div>
${renderPaginationBarHtml()}
      </section>
    </div>
  </main>

  <section class="seo-bottom-band" aria-label="PTT 地方板以物易物規則與說明">
    <div class="sr-container seo-guide-section">
      <details class="seo-details">
        <summary class="seo-details-summary">
          <h2>地方板以物易物資訊怎麼整理？</h2>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <div class="seo-editorial-cols">
            <div class="seo-editorial-col">
              <h3>換物貼文與去重邏輯</h3>
              <p>
                PTT 各地方板常見以閒置生活用品交換飲料、抽取式衛生紙、超商咖啡或等值日用品的「以物易物」貼文，也有部分刊登在置底集中串推文中。本站排程定時抓取獨立交換文與置底推文，自動偵測標題改為「已換出／已交換」的狀態，並合併 21 天內跨板重複刊登。
              </p>
            </div>
            <div class="seo-editorial-col">
              <h3>隱私遮蔽與聯繫方式</h3>
              <p>
                為保護交換雙方隱私並避免搬運全文，頁面僅顯示結構化萃取的品名、交換條件、面交路名／車站與注意事項，手機號碼與 LINE ID 一律自動遮蔽，請點擊「原文 ↗」返回 PTT 站內信聯繫。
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
            以下彙整目前收錄之各地方板交易日規範、板主定期清文習慣與置底集中串狀態，方便查詢 PTT 各地方板交換與買賣規則：
          </p>
          <div class="rules-table-wrap">
            ${rulesHtml}
          </div>
        </div>
      </details>

      <div class="seo-links-block">
        <h3>依縣市瀏覽以物易物專頁</h3>
        <div class="seo-chip-links">
          ${renderActiveCityLinksHtml("swap", activeCities)}
          <a href="/ptt/trade/">看全部二手交易列表 →</a>
          <a href="/ptt/give/">看全部免費贈送 →</a>
        </div>
      </div>
    </div>
  </section>`;

  const pageCfg = {
    scope: "swap",
    dataPath: "/ptt/data/swap.json",
    regionGroups: buildClientRegionGroups(),
  };
  const scriptsHtml = `  <script>window.PTT_MARKET_PAGE = ${JSON.stringify(pageCfg).replace(/<\//g, "<\\/")};</script>
  <script src="/ptt/market/market.js?v=${ASSET_VER}"></script>`;

  return renderPttLayout({
    title: "PTT 以物易物列表｜地方板換飲料與交換｜TW Data Radar",
    description:
      "跨板彙整 PTT 各地方板的以物易物、換飲料、衛生紙與生活用品交換貼文及置底集中串，支援縣市行政區複選、車站搜尋與可寄送篩選。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/swap/`,
    jsonLd,
    activeNav: "swap",
    showFavoritesBtn: true,
    extraStyles: ["/ptt/market/market.css"],
    topbarSearchHtml: renderMarketSearchHtml(
      "搜尋換物、想換品項或車站...",
      "搜尋換物、想換品項或車站"
    ),
    breadcrumbs: [
      { name: "PTT 跨板資訊整合", href: "/ptt/" },
      { name: "以物易物列表" },
    ],
    h1: "PTT 以物易物列表｜地方板換物與交換即時彙整",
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
    modalsHtml: `${renderMarketFilterPanels("swap", "all", payload, swapItems.length)}\n${renderMarketModalAndToast()}`,
    scriptsHtml,
    includeSharedThemeJs: false,
  });
}

export function renderSwapSubpage(slug: string, payload: MarketPayload): string | null {
  const cfg = MARKET_SEO_PAGES.find((p) => p.slug === `swap/${slug}`);
  if (!cfg) return null;
  return renderMarketSubpage(cfg, payload);
}
