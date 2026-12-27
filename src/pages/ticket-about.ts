import { SITE_ORIGIN } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";

export function renderTicketAboutPage(): string {
  const canonicalUrl = `${SITE_ORIGIN}/ptt/ticket/about.html`;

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
          {
            "@type": "ListItem",
            position: 1,
            name: "PTT 跨板資訊整合",
            item: `${SITE_ORIGIN}/ptt/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "票券交易",
            item: `${SITE_ORIGIN}/ptt/ticket/`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "計算說明與免責聲明",
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  const mainHtml = `  <main class="container page-content">
    <article class="panel doc-article">
      <div class="section-eyebrow">ABOUT &amp; METHODOLOGY・關於本站</div>
      <p>
        <strong>TW Data Radar</strong> 是一個專注於整理台灣公開消費與生活數據的獨立資料專案。本子站整合 PTT <code>e-coupon</code> 電子票券交易板與全台各縣市地方板（含餐券、禮券、電影票與點數轉讓貼文），解決「一篇文章同時販售多種品項」、「點數與折數計價方向不一」、「跨板搜尋不易」及「難以判斷當前報價是否划算」等常見痛點，協助買賣雙方快速查閱即時庫存與客觀歷史行情。
      </p>

      <h2>一、資料更新與行情計算方式</h2>
      <ul>
        <li><strong>跨板自動化定期同步：</strong>系統每 30 分鐘自動同步 PTT <code>e-coupon</code> 與全台地方板最新票券交易貼文，並偵測標題改為「已售出／售完」或賣家推文異動，自動標記已結束交易之品項。</li>
        <li><strong>依品項直覺計價與自動比價：</strong>現金商品以單件元數計價、禮券／錢包以折數計價（皆越低越划算）；全家點數則依 PTT 常見習慣以「<code>1:XXX</code> 匯率」（例如 <code>1:250</code>，越高越划算）呈現，圖表與低／優於均價標記會自動對應正確方向。</li>
        <li><strong>常態市場價過濾機制：</strong>計算 <code>e-coupon</code> 標準商品近 7、14、30 天歷史曲線時，會自動排除即期品、限全收方案、非台幣計價（P 幣／OP 點）、7 天內同賣家同價重貼文章及地方板非標準線下票券，並以滾動中位數與 MAD（中位數絕對偏差）演算法過濾極端離群報價，避免單筆異常值拉偏均價。</li>
      </ul>

      <h2>二、隱私保護與免責聲明</h2>
      <ul>
        <li><strong>非交易仲介平台：</strong>本站僅提供公開資訊之結構化整理與歷史統計參考，不介入任何買賣雙方之聯繫、收付款或交付流程。所有交易請務必返回 PTT 原文透過站內信進行，並自行評估交易風險。</li>
        <li><strong>個資遮蔽原則：</strong>匯出公開資料前會自動過濾文章內之手機號碼、LINE ID 與銀行帳戶資訊，僅保留商品摘要、價格、交付區域與 PTT 原文直連。</li>
        <li><strong>即時性與準確性限制：</strong>受限於同步週期與自然語言解析限制，本站呈現之價格、剩餘數量與兌換期限僅供參考，實際交易條件請一律以 PTT 原文內容與賣家確認為準。</li>
        <li><strong>品牌與版權聲明：</strong>本站為獨立運作之第三方資訊整理網站，與 PTT 批踢踢實業坊、全家便利商店、7-ELEVEN、麥當勞、星巴克、家樂福或任何提及之品牌皆無隸屬或官方合作關係。</li>
      </ul>

      <h2>三、聯絡我們</h2>
      <p>
        無論是熱門標準商品收錄建議、數據異常回報、原發文者資料移除需求，或是商務與技術交流，皆歡迎來信聯繫：
      </p>
      <ul>
        <li><strong>電子郵件：</strong><a href="mailto:twdataradar@gmail.com">twdataradar@gmail.com</a></li>
        <li><strong>相關連結：</strong><a href="/privacy/">隱私權政策</a> ／ <a href="/ptt/ticket/">返回即時庫存行情</a></li>
      </ul>
    </article>
  </main>`;

  return renderPttLayout({
    title: "關於本站與免責聲明｜PTT 票券行情｜TW Data Radar",
    description:
      "了解 TW Data Radar（整合 PTT e-coupon 與地方板票券即時庫存與價格行情）的資料統計方法、MAD 離群過濾機制、個資隱私保護、免責聲明與聯絡信箱。",
    canonicalUrl,
    ogImage: `${SITE_ORIGIN}/ptt/ticket/og-cover.png`,
    ogImageAlt: "PTT 票券交易行情計算說明與免責聲明",
    jsonLd,
    activeNav: "none",
    faviconSection: "ticket",
    extraStyles: ["/ptt/ticket/styles.css"],
    topbarRightHtml: '<a class="sr-topbar-link" href="/ptt/ticket/">← 返回即時行情</a>',
    breadcrumbs: [
      { name: "PTT 跨板資訊整合", href: "/ptt/" },
      { name: "票券交易", href: "/ptt/ticket/" },
      { name: "計算說明與免責聲明" },
    ],
    h1: "PTT 票券交易與 e-coupon 行情｜計算說明與免責聲明",
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>僅呈現結構化商品摘要與歷史行情統計，所有交易請返回 PTT 原文站內信進行。</span>`,
    footerRightHtml: `        <a href="/ptt/ticket/">即時行情首頁</a>
        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="/privacy/">隱私權政策</a>
        <a href="mailto:twdataradar@gmail.com">twdataradar@gmail.com</a>`,
  });
}
