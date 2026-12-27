import { SITE_ORIGIN } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";

export function renderPttNotFoundPage(): string {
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
    <section class="sr-main-band" aria-label="找不到頁面">
      <div class="sr-container">
        <article class="sr-article-card">
          <div class="sr-eyebrow">404 NOT FOUND</div>
          <p>你找的 PTT 專區頁面不存在、已移動，或網址輸入有誤。請透過以下入口繼續瀏覽站內資訊：</p>
          <nav class="sr-ticker-list" aria-label="PTT 專區常用入口">
            <a class="sr-ticker-row" href="/ptt/" style="text-decoration:none;">
              <span class="sr-ticker-name">PTT 跨板資訊整合總覽</span>
              <span class="sr-ticker-val is-accent">/ptt/ →</span>
            </a>
            <a class="sr-ticker-row" href="/ptt/ticket/" style="text-decoration:none;">
              <span class="sr-ticker-name">票券交易與 e-coupon 行情</span>
              <span class="sr-ticker-val is-accent">/ptt/ticket/ →</span>
            </a>
            <a class="sr-ticker-row" href="/ptt/give/" style="text-decoration:none;">
              <span class="sr-ticker-name">免費贈送總整理</span>
              <span class="sr-ticker-val is-accent">/ptt/give/ →</span>
            </a>
            <a class="sr-ticker-row" href="/ptt/trade/" style="text-decoration:none;">
              <span class="sr-ticker-name">二手交易列表</span>
              <span class="sr-ticker-val is-accent">/ptt/trade/ →</span>
            </a>
            <a class="sr-ticker-row" href="/ptt/swap/" style="text-decoration:none;">
              <span class="sr-ticker-name">以物易物列表</span>
              <span class="sr-ticker-val is-accent">/ptt/swap/ →</span>
            </a>
          </nav>
        </article>
      </div>
    </section>
  </main>`;

  return renderPttLayout({
    title: "找不到頁面｜PTT 跨板資訊整合｜TW Data Radar",
    description:
      "你找的 PTT 專區頁面不存在或已移動。回到 PTT 跨板資訊整合，繼續查詢票券交易行情、免費贈送、二手交易與以物易物。",
    canonicalUrl: `${SITE_ORIGIN}/ptt/`,
    robots: "noindex",
    jsonLd,
    activeNav: "none",
    breadcrumbs: [],
    h1: "找不到這個頁面",
    mainHtml,
  });
}
