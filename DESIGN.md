# TW Data Radar — 全站設計與前端 SEO 開發規範（DESIGN.md v1.0）

> 本規範為 `twdataradar.com`（TW Data Radar）唯一權威設計與技術規範，適用於全站所有頁面（包含首頁 `/`、`/ptt/trade/`、`/ptt/ticket/`、`/ptt/give/` 及未來新增垂直工具）。任何新建頁面、改版或元件重構，皆須嚴格遵守以下視覺系統與 SEO 技術門檻。

- **主專案倉庫**：`https://github.com/cwchang1025/twdataradar`（本機：`C:\Users\grace\.gemini\antigravity\scratch\twdataradar`）
- **Stitch 參考資產**：Project ID `5303414054006165330` ｜ Design System Asset ID `assets/4248090241637176413`
- **共用入口檔案**：[`shared/swiss-radar.css`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/shared/swiss-radar.css)、[`shared/theme.js`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/shared/theme.js)

---

## 一、視覺設計系統（Swiss Data Radar Aesthetic）

核心氣質：結合瑞士網格（Swiss Editorial Grid）的精準結構與現代開發者工具（Linear / Vercel）的高情報密度，以 `1px` 結構細線與字體階層取代多餘裝飾。

### 1. 主題策略（亮色預設 ＋ 保留暗色切換）
- **預設永遠為亮色模式（Light Mode）**，不自動跟隨作業系統深色設定。
- **保留頁首主題切換按鈕**：透過 `html[data-theme="dark"]` 切換深色 Token，並由 [`shared/theme.js`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/shared/theme.js) 同步寫入 `twdr_theme`、`taipei_market_theme`、`ecoupon_theme` 三組 `localStorage` 鍵值，確保跨路由切換主題一致。
- **防閃白（FOUC）規定**：各頁 `<head>` 必須在樣式套用前透過輕量行內腳本預先讀取 `localStorage` 並設定 `document.documentElement.dataset.theme`。

### 2. 色票規範（90 / 8 / 2 原則，Token 以 `shared/swiss-radar.css` 為準）
90% 留給中性畫布與卡片表面、8% 給文字、細框線與中性徽章、2% 留給主強調色：

| 用途 | CSS 變數（`shared/swiss-radar.css`） | 亮色模式（預設） | 深色模式（`[data-theme="dark"]`） | 使用規則 |
| :--- | :--- | :--- | :--- | :--- |
| 頁面底色 | `--bg` | `#fafafa` | `#09090b` | 全站主畫布背景 |
| 卡片／面板底色 | `--surface` | `#ffffff` | `#111113` | 卡片、頂欄、側欄、彈窗、表格底色 |
| 次要區塊／標籤底 | `--surface-subtle` | `#f4f4f5` | `#18181b` | 約 80% 一般中性標籤、搜尋框與表頭底色 |
| 互動 Hover 底色 | `--surface-hover` | `#f0f0f2` | `#1f1f23` | 表格列／按鈕滑過底色 |
| 結構細框線 | `--border` | `#e4e4e7` | `#27272a` | 全站統一 `1px solid`，取代陰影 |
| 強調框線 | `--border-strong` | `#d4d4d8` | `#3f3f46` | 輸入框／控制項外框 |
| 互動 Hover 框線 | `--border-hover` | `#a1a1aa` | `#52525b` | 卡片與按鈕滑過邊框加深 |
| 主要文字 | `--text` | `#09090b` | `#f4f4f5` | 標題、品名、重要數據 |
| 次要內文文字 | `--text-secondary` | `#3f3f46` | `#d4d4d8` | 內文、表格文字、中性徽章文字 |
| 輔助／次要資訊 | `--text-muted` | `#71717a` | `#a1a1aa` | 地點、時間戳記、說明文字、麵包屑 |
| 主強調色（Signal Teal） | `--accent` | `#0f766e` | `#2dd4bf` | 作用中分頁、已選篩選、主要價格、主要 CTA |
| 主強調 Hover | `--accent-hover` | `#115e59` | `#5eead4` | 主按鈕 Hover 狀態 |
| 主強調柔底／邊框 | `--accent-soft` / `--accent-border` | `#f0fdfa` / `#99f6e4` | `rgba(45,212,191,0.12)` / `0.35` | 作用中狀態、優於均價／免費標籤 |
| 免費狀態 | `--free` | `#0f766e` | `#2dd4bf` | 免費贈送狀態（`--free-soft` / `--free-border`） |
| 次強調色（Warm Orange） | `--swap` | `#c2410c` | `#fb923c` | **嚴格限用於「以物易物」**徽章與標籤（搭配 `--swap-soft` / `--swap-border`） |
| 唯讀／陳舊警示 | `--warn` | `#b45309` | `#fbbf24` | 看板唯讀／資料陳舊提示（搭配 `--warn-soft` / `--warn-border`） |
| 錯誤／高危警示 | `--danger` | `#b91c1c` | `#f87171` | 錯誤狀態（搭配 `--danger-soft`） |

### 3. 字體與數字排版
- **主要字體（`--font-sans`）**：`"Noto Sans TC", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`（搭配 `font-display: swap`）。
- **數據等寬字體（`--font-mono`）**：`"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`（必須搭配 `font-variant-numeric: tabular-nums;`，可使用 `.mono` / `.num`）。
- **強制等寬套用範圍**：價格（`NT$ 4,200`）、匯率（`1:208`）、件數統計、看板代碼（`[內湖]`）、時間戳記（`2026/12/06 14:00`）、快捷鍵提示（`/`、`ESC`）。

### 4. 圓角、線條、陰影與視覺禁令
- **頂部導覽列（`.sr-topbar`）**：固定高度 `--topbar-height: 56px`（`position: sticky; top: 0; z-index: 45`），底部 `1px solid var(--border)`。
- **圓角系統**：`--radius-sm: 4px`（小型狀態標籤、鍵盤提示，細小標籤可 `2px–4px`）；`--radius-md` / `--radius-lg: 6px`（卡片、側欄、面板、按鈕、輸入框與彈窗）；`--radius-pill: 9999px`（僅限開關切換鈕與頁底 SEO 語意連結）。
- **平面陰影**：`--shadow-sm: none`、`--shadow-md: none`（僅彈窗覆蓋層使用 `--shadow-lg`）。
- **視覺禁令（嚴格遵守）**：
  - 禁止使用漸層背景（Gradients）與日常卡片的厚重模糊陰影（Drop Shadows）。
  - 禁止把所有標籤都做成彩色膠囊；**80% 的標籤必須維持 `--surface-subtle` 淺灰底配 `--text-secondary` 深灰字**，只讓「品名」與「價格／狀態」在視覺上跳出來。
  - 正式環境嚴禁引入 `cdn.tailwindcss.com` 執行期腳本或 `mock-data.js` 等測試腳本，一律使用靜態原生 CSS 與輕量行內 SVG 圖示。

---

## 二、資訊架構與頁面版型規範（Information Architecture & Layout）

全站採**子目錄 Silo 架構**集中網域權重（不隨意拆出子網域）。所有頁面共用 `.sr-container` / `.container`（`max-width: 1280px`、左右內距 `20px`），並嚴格區分為四種範本：

| 頁面範本 | 網址範例 | 索引策略 | 版面與內容核心任務 |
| :--- | :--- | :--- | :--- |
| **1. 主題樞紐頁（Hub）** | `/`、`/ptt/`、`/about/` | 開放索引 | 純靜態輕量入口頁；展示品牌定位、Telemetry 指標、`.portal-card` 工具卡與 2–3 段平台說明，直連 8–12 個高搜尋量專頁以縮短點擊深度。首頁 `/` 頂欄**不放搜尋框**。 |
| **2. 工具主入口頁（App）** | `/ptt/trade/`<br>`/ptt/give/`<br>`/ptt/ticket/` | 開放索引 | **SSG 預渲染＋前端互動接手**；首屏即提供搜尋、篩選與最新前 20–30 筆有效（未過期／未售出）物件，底部附標準規則 `<table>` 與分類導覽。 |
| **3. 標準化專頁（Landing / PDP）** | `/ptt/ticket/p/fm-milk-936.html`<br>`/ptt/trade/taipei/` | 開放索引<br>（長尾主戰場） | **純靜態零負擔頁**；鎖定單一高搜尋量品項或縣市／分類，首屏提供帶日期戳記的「結論摘要」與標準數據表，主攻長尾排名與摘要引用。 |
| **4. 短命單品／交叉篩選** | `<dialog>` Modal / `?sort=...` | **禁止索引** | 單一二手物或票券詳情一律用 Modal／Drawer 呈現（預設關閉、`ESC` 可關閉），不建獨立索引網址；多條件交叉篩選由 `<button>` 控制前端狀態，若保留 Query 參數供分享，`<link rel="canonical">` **必須指回乾淨的父層靜態網址**。 |

### 1. 三層導覽固定架構
1. **第一層 — 全站主導覽（`56px .sr-topbar`）**：左側品牌 Logo 使用 `<a href="/">`／`<span>`（**禁用 `<h1>`、禁用 `id="brand-top-link"` 等點擊攔截**）＋ 精簡頂層連結（首頁、PTT 工具、關於我們）＋ 右側主題切換鈕（或規則錨點 `#board-rules`）。
2. **第二層 — 子目錄導覽（緊湊 `.sr-subheader`）**：同一主題下的平級工具切換頁籤（如 `PTT 總覽`、`電子票券`、`免費贈送`、`二手交易`），標示 `aria-current="page"`，右側可放 `.sr-subheader-right` 意圖／檢視模式分段鈕（如 `#intent-tabs`）。
3. **第三層 — 麵包屑（Breadcrumbs）**：位於內容區頂部，每一層皆指向乾淨靜態標準網址（全小寫、連字號 `-`、統一結尾斜線），**嚴禁包含 `?brand=` 等 Query 參數網址**。

### 2. 工具頁工作區佈局
- **地方板雙欄工作區（`/ptt/trade/`、`/ptt/give/`）**：桌機版採左側固定寬度 `260px` 且 sticky 的 `<aside class="market-filter-aside">` ＋ 右側 `.market-main-area` 3 欄卡片網格（支援緊湊列表切換）；底部全寬 `.seo-bottom-band` 放置 `#board-rules` 規則表與語意分類連結。
- **票券行情工作區（`/ptt/ticket/`）**：全寬行情分析區（左側 KPI ＋ 右側 SVG 折線圖，`.chart-stage-compact` 固定高度桌機 `160px`／手機 `215px`）＋ 全寬 5 欄無縫表格 `.ticket-table-frame` ＋ 下方 `.ticket-aux-grid` 與純文字 FAQ。
- **空窗期防呆（Anti-Thin Content）**：即使某分類或商品當下庫存為 `0 筆`，靜態 HTML 仍須保留近 30 天歷史統計表、看板交易規則 `<table>` 與相關分類連結；真實狀態膠囊必須顯示 SSG 真實筆數與同步時間，不可預設寫成 `0 筆` 或 `載入中`。

---

## 三、語意 HTML、Meta 與連結規範

### 1. 標題階層與禁止項目
- **單一且前置的 `<h1>`**：每頁嚴格僅一個 `<h1>`，位於首屏可見區域，語意與 `<title>` 高度一致。
- **嚴格階層順序**：`<h1>` → `<h2>` → `<h3>` → `<h4>`，不可跳階；若視覺上不需要大標題但卡片群需要語意群組，可使用 `<h2 class="sr-only">` 補齊階層。
- **商品卡片與 Modal 標題禁用 H 標籤（強制）**：列表中的短命物件標題一律使用 `<div class="card-title">`（或 `<button>`）；詳情彈窗標題一律使用 `<div class="modal-title">`，避免數十筆短命品名污染全頁文件大綱。

### 2. 標準 `<table>` 規定
- 行情統計、歷史區間、各板交易日與清文規則，一律使用語意化 `<table>`（必備 `<thead>`、`<tbody>` 與 `<th scope="col">`），外層搭配 `overflow-x: auto` 處理手機橫向捲動。
- 嚴禁截成圖片、藏在需點擊才動態產生的容器中，或誤包 `data-nosnippet`。

### 3. Meta、社群標籤與台灣用語
- **`<title>`**：控制在 **30 個全形字以內**，核心關鍵字前置，統一尾綴 `｜TW Data Radar`。
- **`<meta name="description">`**：繁體中文 **60–80 個全形字**，準確摘要即時數據、均價／庫存或功能範圍。
- **社群預覽標籤**：所有可索引頁面（Hub、App、Landing / PDP）皆須補齊 `og:title`、`og:description`、`og:url`、`og:image` 與 `twitter:card`。
- **台灣慣用語統一**：PTT 看板一律使用「**板**」（如「PTT 各板」、「雙北看板」、「板主」、「板規」、「跨板」），不可誤寫為「版」（除非指「版本／版面／改版／桌機版」）。

### 4. 連結屬性與隱私合規
- 站內可索引路由一律使用標準 `<a href="/path/">` 與具描述性錨文字（禁用 `<div onclick>` 跳轉或「點這裡」）。
- **外部 PTT 原文／UGC 連結**：必加 `rel="nofollow noopener noreferrer"` 與 `target="_blank"`。
- **聯盟分潤／商業合作連結**：無論靜態 HTML 或 JS 動態產生，一律必加 `rel="sponsored noopener"`。
- 嚴禁劫持瀏覽器「回上一頁」行為。
- **隱私紅線**：公開 JSON / HTML 嚴禁輸出原始內文、手機號碼（`09xx`）、LINE ID、Email 或銀行帳號，僅顯示結構化摘要並導回 PTT 原文站內信。

---

## 四、核心網站指標（CWV）與 SSG 渲染門檻

目標（CrUX 28 天 p75）：**LCP ≤ 2.5 秒**、**INP ≤ 200 毫秒**、**CLS ≤ 0.1**。

1. **HTML 體積上限**：單頁未壓縮 HTML **必須小於 500 KB**；大量歷史資料與完整清單一律透過外部 `.json` 非同步載入，禁止把大型 SVG、Base64 圖片或數千筆原始 JSON 塞進 HTML。
2. **防 CLS（視覺穩定度）**：
   - 地方板卡片封面容器寫死 `aspect-ratio: 4 / 3` 與 `--surface-subtle` 佔位底色。
   - 票券圖表容器 `.chart-stage-compact` 固定高度（桌機 `160px`／手機 `215px`）；動態列表與邊欄推薦區預留 `min-height`。
3. **防 INP（互動流暢度）**：
   - 搜尋與篩選輸入框一律加上 **150–250ms Debounce**（全站統一 `200ms`），並提供 `/` 快捷鍵聚焦搜尋、`ESC` 關閉彈窗。
   - 列表採分頁或「載入更多」（單次繪製 20–30 筆 DOM），禁止一次重繪數百張複雜卡片阻塞主執行緒。
4. **加速 LCP（首屏圖片與直出）**：
   - 最新前 20–30 筆有效物件（已濾除 `expiryDaysLeft < 0` 過期與已售出）須於 SSG 階段直接寫入靜態 HTML。
   - 首屏前 3 張卡片圖片加上 `fetchpriority="high"`（禁用 `loading="lazy"`）；捲動後的圖片才加 `loading="lazy"`。所有 `<img>` 必備標準 `alt` 屬性。
5. **SSG 插槽與產生器同步（極重要）**：
   - **嚴禁刪除或破壞 `<!-- SSG:*_START -->` 與 `<!-- SSG:*_END -->` 標記**。
   - 凡修改共用 HTML 結構、導覽列或 CSS/JS `?v=` 版本參數，**必須同步更新以下兩個產生器**：
     - [`ptt/crawler/ssg_market.js`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/ptt/crawler/ssg_market.js)
     - [`ptt/ticket/backend/exporter.py`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/ptt/ticket/backend/exporter.py)

---

## 五、結構化資料（JSON-LD）規範

- 統一置於 `<head>`，數值與名稱須與前台肉眼可見內容 100% 一致。
- **僅實作以下必要類型**：
  - `WebSite`：**僅限網域首頁 `/`**。
  - `Organization`：全站共用穩定識別碼 `"@id": "https://twdataradar.com/#organization"`。
  - `BreadcrumbList`：所有內頁（URL 嚴禁帶 `?` 參數）。
  - `WebApplication`：工具主入口頁（`/ptt/trade/`、`/ptt/give/`、`/ptt/ticket/`）。
  - `Dataset`：歷史行情與統計專頁（如 `/ptt/ticket/p/*.html`；不使用電商 `Product` + `Offer`）。
- **明確排除**：不實作已退場的 `FAQPage`、`HowTo` Schema；不部署 `llms.txt`。

---

## 六、部署與自動化架構（Cloudflare Workers + GitHub Actions）

- **靜態託管**：透過 [`wrangler.jsonc`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/wrangler.jsonc)（`assets.directory: "."`、`custom_domain: true`）發布至 **Cloudflare Workers Static Assets**，訪客完全不對 GitHub 發出請求。
- **快取控制**：[`_headers`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/_headers) 對 HTML、CSS、JS 與 `data/*` 套用 `Cache-Control: public, max-age=0, must-revalidate`；大改版時同步更新資源 `?v=YYYYMMDDx`。
- **隔離檔案**：[`.assetsignore`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/.assetsignore) 排除 `DESIGN.md`、`wrangler.jsonc`、`node_modules/`、`.github/`、`ptt/crawler/`、`ptt/ticket/backend/` 與 `*.sqlite*`/`*.db`/`*.env`。
- **自動化流程**：[`.github/workflows/deploy.yml`](file:///C:/Users/grace/.gemini/antigravity/scratch/twdataradar/.github/workflows/deploy.yml) 監聽 `push` 至 `main`；兩支 30 分鐘排程爬蟲（`crawl-market.yml`、`update-ticket.yml`）在有資料變動並 commit 後透過 `workflow_call` 接續部署。

---

## 七、上線前自檢清單（QA Checklist）

1. **`view-source:` 檢視原始碼**：不開 JS 也能直接看到 `<h1>`、真實統計摘要、最新前 20–30 筆有效物件與底部規則 `<table>`。
2. **體積與效能檢查**：DevTools → Network → `Doc` 確認未壓縮 HTML `< 500 KB`；篩選與展開圖表時無 CLS 跳動、搜尋 Debounce 不卡頓、前 3 張圖帶 `fetchpriority="high"`。
3. **結構與語意檢查**：無卡片／彈窗 H 標籤、標題階層無斷層、`canonical` 與麵包屑無 `?` 參數、外部 PTT 連結含 `rel="nofollow noopener noreferrer"`、商業連結含 `rel="sponsored noopener"`、用語皆為「板」。
4. **索引與驗證**：JSON-LD 通過 Google 複合式結果測試無報錯、`sitemap.xml` 收錄齊全並提交至 **Google Search Console** 與 **Bing Webmaster Tools**。
