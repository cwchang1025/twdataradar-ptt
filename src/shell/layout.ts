import { ASSET_VER, escapeHtml } from "../lib/r2";

export type PttActiveNav = "hub" | "ticket" | "give" | "trade" | "swap" | "none";
export type PttFaviconSection = "hub" | "ticket" | "give" | "trade" | "swap";

const PTT_FAVICON_BY_SECTION: Record<PttFaviconSection, string> = {
  hub: "/ptt/shared/favicon-hub.svg",
  ticket: "/ptt/shared/favicon-ticket.svg",
  give: "/ptt/shared/favicon-give.svg",
  trade: "/ptt/shared/favicon-trade.svg",
  swap: "/ptt/shared/favicon-swap.svg",
};

export interface BreadcrumbItem {
  name: string;
  href?: string;
}

export interface PttLayoutOptions {
  title: string;
  description: string;
  canonicalUrl?: string;
  robots?: string;
  ogImage?: string;
  ogImageAlt?: string;
  jsonLd: unknown;
  activeNav: PttActiveNav;
  faviconSection?: PttFaviconSection;
  extraStyles?: string[];
  topbarSearchHtml?: string;
  topbarRightHtml?: string;
  showFavoritesBtn?: boolean;
  breadcrumbs: BreadcrumbItem[];
  h1: string;
  pageDesc?: string;
  subheaderRightHtml?: string;
  mainHtml: string;
  footerLeftHtml?: string;
  footerRightHtml?: string;
  modalsHtml?: string;
  scriptsHtml?: string;
  includeSharedThemeJs?: boolean;
}

export function renderPttLayout(opts: PttLayoutOptions): string {
  const faviconSection: PttFaviconSection =
    opts.faviconSection ?? (opts.activeNav === "none" ? "hub" : opts.activeNav);
  const faviconHref = `${PTT_FAVICON_BY_SECTION[faviconSection]}?v=${ASSET_VER}`;

  const ogImage = opts.ogImage || "https://twdataradar.com/og-cover.png";
  const extraCssLinks = (opts.extraStyles || [])
    .map((href) => `  <link rel="stylesheet" href="${escapeHtml(href)}?v=${ASSET_VER}" />`)
    .join("\n");

  const navLink = (key: PttActiveNav, href: string, label: string) =>
    `<a href="${href}" class="sr-nav-link"${
      opts.activeNav === key ? ' aria-current="page"' : ""
    }>${label}</a>`;

  const breadcrumbItems = opts.breadcrumbs
    .map((b, idx) => {
      const isLast = idx === opts.breadcrumbs.length - 1;
      if (isLast || !b.href) {
        return `            <li aria-current="page">${escapeHtml(b.name)}</li>`;
      }
      return `            <li><a href="${escapeHtml(b.href)}">${escapeHtml(b.name)}</a></li>`;
    })
    .join("\n");

  const defaultFooterLeft = `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>僅提供公開資訊結構化索引，交易請一律返回 PTT 原文站內信聯繫。</span>`;

  const defaultFooterRight = `        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="/privacy/">隱私權政策</a>
        <a href="mailto:twdataradar@gmail.com">twdataradar@gmail.com</a>`;

  const sharedThemeScript =
    opts.includeSharedThemeJs === false
      ? ""
      : `  <script src="/ptt/shared/theme.js?v=${ASSET_VER}" defer></script>\n`;

  return `<!DOCTYPE html>
<html lang="zh-Hant" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(opts.description)}" />${
    opts.robots ? `\n  <meta name="robots" content="${escapeHtml(opts.robots)}" />` : ""
  }
  <meta name="theme-color" content="#0f766e" />
  <link rel="icon" type="image/svg+xml" href="${faviconHref}" />${
    opts.canonicalUrl ? `\n  <link rel="canonical" href="${escapeHtml(opts.canonicalUrl)}" />` : ""
  }
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="zh_TW" />
  <meta property="og:site_name" content="TW Data Radar" />
  <meta property="og:title" content="${escapeHtml(opts.title)}" />
  <meta property="og:description" content="${escapeHtml(opts.description)}" />${
    opts.canonicalUrl ? `\n  <meta property="og:url" content="${escapeHtml(opts.canonicalUrl)}" />` : ""
  }
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  ${opts.ogImageAlt ? `<meta property="og:image:alt" content="${escapeHtml(opts.ogImageAlt)}" />` : ""}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(opts.title)}" />
  <meta name="twitter:description" content="${escapeHtml(opts.description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <script type="application/ld+json">
${JSON.stringify(opts.jsonLd, null, 2).replace(/<\//g, "<\\/")}
  </script>
  <script>
    (function () {
      try {
        var saved = localStorage.getItem("twdr_theme") || localStorage.getItem("taipei_market_theme") || localStorage.getItem("ecoupon_theme");
        document.documentElement.setAttribute("data-theme", saved === "dark" ? "dark" : "light");
      } catch (e) {}
    })();
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Noto+Sans+TC:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/ptt/shared/swiss-radar.css?v=${ASSET_VER}" />
${extraCssLinks}
  <link rel="stylesheet" href="/ptt/shared/silo.css?v=${ASSET_VER}" />
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5030370458261229"
     crossorigin="anonymous"></script>
</head>
<body>
  <header class="sr-topbar">
    <div class="sr-container sr-topbar-inner">
      <div class="sr-topbar-left">
        <a href="/ptt/" class="sr-brand">
          <span class="sr-brand-dot" aria-hidden="true"></span>
          <span>PTT 跨板資訊整合</span>
        </a>
        <nav class="sr-nav" id="sr-nav" aria-label="PTT 跨板資訊整合導覽">
          ${navLink("ticket", "/ptt/ticket/", "票券交易")}
          ${navLink("give", "/ptt/give/", "免費贈送")}
          ${navLink("trade", "/ptt/trade/", "二手交易")}
          ${navLink("swap", "/ptt/swap/", "以物易物")}
        </nav>
      </div>
${opts.topbarSearchHtml ? opts.topbarSearchHtml : ""}
      <div class="sr-topbar-right">
        ${opts.topbarRightHtml ? opts.topbarRightHtml : ""}${
          opts.showFavoritesBtn
            ? `
        <button type="button" id="favorites-open-btn" class="sr-fav-pill-btn" title="我的收藏清單" aria-label="開啟我的收藏清單" aria-haspopup="dialog" aria-expanded="false" aria-controls="favorites-drawer">
          <svg class="sr-fav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
          <span class="sr-fav-label">收藏清單</span>
          <span id="favorites-count-badge" class="sr-fav-badge num hidden">0</span>
        </button>`
            : ""
        }
        <button type="button" id="theme-toggle" class="sr-icon-btn" title="切換淺色 / 深色模式" aria-label="切換淺色或深色模式" aria-pressed="false">
          <svg id="theme-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
          </svg>
          <svg id="theme-icon-sun" class="hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <line x1="12" y1="2" x2="12" y2="5"></line>
            <line x1="12" y1="19" x2="12" y2="22"></line>
            <line x1="4.93" y1="4.93" x2="7.05" y2="7.05"></line>
            <line x1="16.95" y1="16.95" x2="19.07" y2="19.07"></line>
            <line x1="2" y1="12" x2="5" y2="12"></line>
            <line x1="19" y1="12" x2="22" y2="12"></line>
            <line x1="4.93" y1="19.07" x2="7.05" y2="16.95"></line>
            <line x1="16.95" y1="7.05" x2="19.07" y2="4.93"></line>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <section class="sr-subheader" aria-label="頁面標題">
    <div class="sr-container sr-subheader-inner">
      <div class="sr-subheader-left">
${
  opts.breadcrumbs.length > 0
    ? `        <nav class="sr-breadcrumb" aria-label="麵包屑導覽">
          <ol>
${breadcrumbItems}
          </ol>
        </nav>\n`
    : ""
}        ${opts.h1 ? `<h1 class="sr-page-title">${escapeHtml(opts.h1)}</h1>` : ""}
        ${opts.pageDesc ? `<p class="sr-page-desc">${escapeHtml(opts.pageDesc)}</p>` : ""}
      </div>
${opts.subheaderRightHtml ? opts.subheaderRightHtml : ""}
    </div>
  </section>

${opts.mainHtml}

  <footer class="sr-footer">
    <div class="sr-container sr-footer-inner">
      <div class="sr-footer-left">
${opts.footerLeftHtml || defaultFooterLeft}
      </div>
      <div class="sr-footer-right">
${opts.footerRightHtml || defaultFooterRight}
      </div>
    </div>
  </footer>

${opts.modalsHtml || ""}
${sharedThemeScript}${opts.scriptsHtml || ""}
  <script>
    (function () {
      var topbar = document.querySelector(".sr-topbar");
      if (!topbar) return;
      var lastY = Math.max(0, window.scrollY || 0);
      var dir = 0;
      var accum = 0;
      var ticking = false;
      function update() {
        ticking = false;
        var y = Math.max(0, window.scrollY || 0);
        var active = document.activeElement;
        var searchFocused = active && topbar.contains(active);
        var overlayOpen =
          document.body.classList.contains("modal-open") ||
          document.body.classList.contains("fav-drawer-open") ||
          document.body.classList.contains("mobile-drawer-open");
        if (window.innerWidth > 768 || y <= 10 || searchFocused || overlayOpen) {
          topbar.classList.remove("is-scroll-hidden");
          document.documentElement.classList.remove("sr-topbar-hidden");
          lastY = y;
          dir = 0;
          accum = 0;
          return;
        }
        var delta = y - lastY;
        lastY = y;
        if (delta === 0) return;
        var nextDir = delta > 0 ? 1 : -1;
        if (nextDir !== dir) {
          dir = nextDir;
          accum = Math.abs(delta);
        } else {
          accum += Math.abs(delta);
        }
        if (dir === 1 && accum > 30 && y > 80) {
          topbar.classList.add("is-scroll-hidden");
          document.documentElement.classList.add("sr-topbar-hidden");
        } else if (dir === -1 && accum > 20) {
          topbar.classList.remove("is-scroll-hidden");
          document.documentElement.classList.remove("sr-topbar-hidden");
        }
      }
      window.addEventListener(
        "scroll",
        function () {
          if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(update);
          }
        },
        { passive: true }
      );
      window.addEventListener("resize", function () {
        if (window.innerWidth > 768) {
          topbar.classList.remove("is-scroll-hidden");
          document.documentElement.classList.remove("sr-topbar-hidden");
          dir = 0;
          accum = 0;
        }
      });
    })();
  </script>
</body>
</html>`;
}
