import { SITE_ORIGIN } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";
import type { MetaStats } from "../types";

export function renderPttHubPage(stats: MetaStats | null): string {
  const ticketPill =
    typeof stats?.ticketActiveCount === "number"
      ? `e-coupon · 目前 ${stats.ticketActiveCount} 筆販售中`
      : "e-coupon · 每 30 分同步";
  const givePill =
    typeof stats?.giveActiveCount === "number"
      ? `7 縣市 35 板 · ${stats.giveActiveCount} 件待贈出`
      : "7 縣市 35 板 · 免費贈送";
  const tradePill =
    typeof stats?.tradeActiveCount === "number"
      ? `7 縣市 35 板 · ${stats.tradeActiveCount} 件販售／換物`
      : "7 縣市 35 板 · 二手與交換";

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
        ],
      },
    ],
  };

  const mainHtml = `  <main>
    <section class="sr-main-band" aria-label="PTT 工具入口">
      <div class="sr-container">
        <h2 class="sr-only">PTT 跨板聚合工具清單</h2>
        <div class="sr-hub-grid">
          <a href="/ptt/ticket/" class="sr-hub-card">
            <div>
              <div class="sr-hub-card-top">
                <span class="sr-route-badge">/ptt/ticket/</span>
                <span class="sr-live-pill">${ticketPill}</span>
              </div>
              <h3>PTT 電子票券交易行情</h3>
              <p>即時追蹤全家鮮奶、7-11 咖啡、全家 Fa 點匯率、麥當勞與星巴克等電子票券現貨，提供近 7 / 14 / 30 天最高、平均與最低價格走勢圖。</p>
            </div>
            <div class="sr-card-cta">
              <span>進入電子票券行情</span>
              <span aria-hidden="true">→</span>
            </div>
          </a>

          <a href="/ptt/give/" class="sr-hub-card">
            <div>
              <div class="sr-hub-card-top">
                <span class="sr-route-badge">/ptt/give/</span>
                <span class="sr-live-pill">${givePill}</span>
              </div>
              <h3>PTT 免費贈送總整理</h3>
              <p>跨板收錄台北、新北、基隆、桃園、台中、台南與高雄共 35 個地方板的免費贈物文章與置底集中串，支援依縣市、行政區、捷運站、物品分類與可寄送條件快速篩選。</p>
            </div>
            <div class="sr-card-cta">
              <span>查看免費贈送清單</span>
              <span aria-hidden="true">→</span>
            </div>
          </a>

          <a href="/ptt/trade/" class="sr-hub-card">
            <div>
              <div class="sr-hub-card-top">
                <span class="sr-route-badge">/ptt/trade/</span>
                <span class="sr-live-pill">${tradePill}</span>
              </div>
              <h3>PTT 二手交易列表</h3>
              <p>整合地方板二手出售與以物易物貼文，自動合併跨多板重複刊登與過濾商業賣家，清楚標示面交地點、捷運站與自取限制。</p>
            </div>
            <div class="sr-card-cta">
              <span>瀏覽二手交易列表</span>
              <span aria-hidden="true">→</span>
            </div>
          </a>
        </div>

        <section class="seo-guide-section">
          <h2>資料更新機制與隱私處理原則</h2>
          <p>
            PTT 的交易與贈送資訊分散在各縣市地方板與專門看板中，不僅跨板搜尋困難，賣家也常在一篇文章內同時列出多件商品，或將資訊張貼於每週定期清空的「置底交易集中串」。本站透過自動化排程與 SQLite 資料管線，定時比對文章異動後進行結構化欄位萃取，並自動偵測賣家修改標題為「已售出／已贈出」的狀態變化。
          </p>
          <p>
            為避免重複內容並尊重原發文者著作權與個人隱私，本站不直接搬運原始文章全文，並在匯出公開資料前強制遮蔽手機號碼與 LINE ID 等個人聯絡資訊，僅保留商品摘要、價格條件、面交區域與原文章直連，所有實際洽談皆引導返回 PTT 原文站內信聯繫。
          </p>
          <h3>快速探索熱門專頁</h3>
          <div class="seo-chip-links">
            <a href="/ptt/ticket/p/fm-milk-936.html">全家林鳳營鮮奶行情</a>
            <a href="/ptt/ticket/p/fm-points.html">全家點數匯率</a>
            <a href="/ptt/ticket/p/711-latte-l.html">7-11 大杯拿鐵行情</a>
            <a href="/ptt/give/taipei/">台北市免費贈送</a>
            <a href="/ptt/give/new-taipei/">新北市免費贈送</a>
            <a href="/ptt/trade/taipei/">台北市二手交易</a>
            <a href="/ptt/trade/new-taipei/">新北市二手交易</a>
            <a href="/ptt/trade/taoyuan/">桃園市二手交易</a>
            <a href="/ptt/trade/taichung/">台中市二手交易</a>
            <a href="/ptt/trade/tainan/">台南市二手交易</a>
            <a href="/ptt/trade/kaohsiung/">高雄市二手交易</a>
            <a href="/ptt/trade/appliances/">二手家電</a>
            <a href="/ptt/trade/furniture/">二手家具</a>
            <a href="/ptt/trade/swap/">地方板以物易物</a>
          </div>
        </section>
      </div>
    </section>
  </main>`;

  return renderPttLayout({
    title: "PTT 跨板即時彙整｜票券、免費贈送與二手｜TW Data Radar",
    description:
      "TW Data Radar 的 PTT 跨板聚合專區，整合 e-coupon 電子票券行情與全台 7 縣市 35 個地方板免費贈送、二手交易與置底集中串，提供結構化篩選與即時搜尋。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/`,
    jsonLd,
    activeNav: "hub",
    topbarRightHtml: `<a href="/ptt/" class="sr-topbar-link" aria-current="page">PTT 總覽</a>\n        <a href="/about/" class="sr-topbar-link">關於本站</a>`,
    breadcrumbs: [
      { name: "首頁", href: "/" },
      { name: "PTT 跨板即時彙整" },
    ],
    h1: "PTT 跨板即時彙整｜TW Data Radar",
    pageDesc:
      "集中整理分散在 PTT 各看板的電子票券買賣、地方板免費贈送與二手交易貼文，支援結構化拆單、跨板搜尋與生活圈過濾。",
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar｜PTT 跨板即時彙整</strong>
        <span aria-hidden="true">·</span>
        <span>僅提供結構化索引與導流，實際交易內容請以 PTT 原文與站內信為準。</span>`,
    footerRightHtml: `        <a href="/">回 TW Data Radar 首頁</a>
        <a href="/ptt/ticket/about.html">關於與計算說明</a>
        <a href="/ptt/ticket/privacy.html">隱私權政策</a>`,
  });
}
