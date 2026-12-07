# TW Data Radar PTT (`twdataradar-ptt`)

獨立運作於 `twdataradar.com/ptt/*` 的 PTT 資料聚合與行情雷達專區（Hono + Cloudflare Workers Static Assets + R2 Binding + Edge SSR）。

## 核心設計

- **倉庫內零 JSON 資料檔**：全部即時資料皆透過內部 R2 Binding（`DATA_BUCKET`）讀取 `v1/ptt/*`，資料一推上 R2 不需重新部署即可生效。
- **Edge SSR + Cache API**：HTML 頁面（`/ptt/`、`/ptt/trade/*`、`/ptt/give/*`、`/ptt/ticket/`、`p/*.html`）於邊緣組裝並快取 5 分鐘；JSON 代理端點快取 2 分鐘；若 R2 讀取失敗一律回傳 `HTTP 503 Retry-After: 60`，不吐空白 200 殼頁面。
- **模組化頁面切分**：共用外殼集中於 `src/shell/layout.ts`，`hub`、`trade`、`give`、`ticket`、`ticket-pdp`、`sitemap` 各自分離維護。

## GitHub Secrets（與舊站相同）

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
