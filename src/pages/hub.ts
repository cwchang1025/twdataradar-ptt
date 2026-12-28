import { SITE_ORIGIN } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";
import type { MetaStats } from "../types";

export function renderPttHubPage(stats: MetaStats | null): string {
  const totalTicketCount =
    typeof stats?.ticketCombinedActiveCount === "number"
      ? stats.ticketCombinedActiveCount
      : typeof stats?.ticketActiveCount === "number"
      ? stats.ticketActiveCount +
        (typeof stats?.marketTicketActiveCount === "number" ? stats.marketTicketActiveCount : 0)
      : null;
  const ticketPill =
    totalTicketCount !== null
      ? `e-coupon ＋ 地方板 · 目前 ${totalTicketCount} 筆販售中`
      : "e-coupon ＋ 地方板 · 每 30 分同步";
  const givePill =
    typeof stats?.giveActiveCount === "number"
      ? `地方板 ＋ give 贈送板 · ${stats.giveActiveCount} 件待贈出`
      : "地方板 ＋ give 贈送板 · 免費贈送";
  const tradePill =
    typeof stats?.tradeActiveCount === "number"
      ? `全台地方板 · ${stats.tradeActiveCount} 件販售中`
      : "全台地方板 · 二手出售";
  const swapPill =
    typeof stats?.swapActiveCount === "number"
      ? `全台地方板 · ${stats.swapActiveCount} 件交換中`
      : "全台地方板 · 以物易物";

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
    ],
  };

  const mainHtml = `  <main>
    <section class="sr-main-band" aria-label="PTT 工具入口">
      <div class="sr-container">
        <h2 class="sr-only">PTT 跨板資訊整合工具清單</h2>
        <div class="sr-hub-grid">
          <a href="/ptt/ticket/" class="sr-hub-card">
            <div>
              <div class="sr-hub-card-top">
                <span class="sr-route-badge">/ptt/ticket/</span>
                <span class="sr-live-pill">${ticketPill}</span>
              </div>
              <h3>PTT 票券交易與行情</h3>
              <p>整合 e-coupon 電子票券行情與全台地方板餐券、禮券、電影票及點數轉讓，提供近 7 / 14 / 30 天價格走勢圖、來源切換與縣市地區快篩。</p>
            </div>
            <div class="sr-card-cta">
              <span>進入票券交易與行情</span>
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
              <p>跨板收錄全台各縣市地方板（含置底集中串）與 PTT give 贈送板的免費贈物文章，支援依縣市、行政區、捷運站、物品分類與全台可寄送／線上轉贈條件快速篩選。</p>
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
              <p>整合全台地方板二手出售貼文與置底集中串，自動合併跨多板重複刊登，支援同賣家摺疊、封鎖特定賣家 ID 與收藏清單，清楚標示金額、面交地點與車站。</p>
            </div>
            <div class="sr-card-cta">
              <span>瀏覽二手交易列表</span>
              <span aria-hidden="true">→</span>
            </div>
          </a>

          <a href="/ptt/swap/" class="sr-hub-card">
            <div>
              <div class="sr-hub-card-top">
                <span class="sr-route-badge">/ptt/swap/</span>
                <span class="sr-live-pill">${swapPill}</span>
              </div>
              <h3>PTT 以物易物列表</h3>
              <p>跨板整理全台地方板的以物易物、換飲料、衛生紙與生活用品互惠交換貼文與置底推文，支援縣市行政區、車站與可寄送快速篩選。</p>
            </div>
            <div class="sr-card-cta">
              <span>瀏覽以物易物列表</span>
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
            <a href="/ptt/swap/">地方板以物易物</a>
            <a href="/ptt/swap/taipei/">台北市以物易物</a>
            <a href="/ptt/swap/new-taipei/">新北市以物易物</a>
          </div>
        </section>
      </div>
    </section>
  </main>`;

  return renderPttLayout({
    title: "PTT 跨板資訊整合｜票券、贈送、二手與換物｜TW Data Radar",
    description:
      "TW Data Radar 的 PTT 跨板資訊整合專區，整合 e-coupon 電子票券行情與全台各縣市地方板免費贈送、二手交易、以物易物與置底集中串，提供結構化篩選與即時搜尋。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/`,
    jsonLd,
    activeNav: "hub",
    breadcrumbs: [],
    h1: "PTT 跨板資訊整合",
    pageDesc:
      "集中整理分散在 PTT 各看板的電子票券買賣、地方板免費贈送、二手交易與以物易物貼文，支援結構化拆單、跨板搜尋與生活圈過濾。",
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar｜PTT 跨板資訊整合</strong>
        <span aria-hidden="true">·</span>
        <span>僅提供結構化索引與導流，實際交易內容請以 PTT 原文與站內信為準。</span>`,
    footerRightHtml: `        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="/ptt/ticket/about.html">計算說明</a>
        <a href="/privacy/">隱私權政策</a>`,
  });
}
