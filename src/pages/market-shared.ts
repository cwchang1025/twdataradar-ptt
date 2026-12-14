import { ASSET_VER, SITE_ORIGIN, escapeHtml } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";
import type { BoardInfo, MarketItem, MarketPayload, MarketPost } from "../types";

export interface MarketSeoPageConfig {
  slug: string;
  scope: "trade" | "give";
  parentName: string;
  parentPath: string;
  shortName: string;
  title: string;
  h1: string;
  metaSummary: string;
  intro: string;
  defaultCity?: string;
  defaultCategory?: string;
  defaultIntent?: string;
  includeCityRules?: boolean;
  filter: (it: MarketItem) => boolean;
}

export const CITY_ORDER = [
  "台北市",
  "新北市",
  "基隆市",
  "桃園市",
  "台中市",
  "台南市",
  "高雄市",
] as const;

export const CITY_SHORT: Record<string, string> = {
  台北市: "台北",
  新北市: "新北",
  基隆市: "基隆",
  桃園市: "桃園",
  台中市: "台中",
  台南市: "台南",
  高雄市: "高雄",
};

const INTENT_META: Record<string, { label: string; cls: string }> = {
  free: { label: "免費贈送", cls: "intent-free" },
  sell: { label: "二手出售", cls: "intent-sell" },
  swap: { label: "以物易物", cls: "intent-swap" },
};

export const MARKET_SEO_PAGES: MarketSeoPageConfig[] = [
  {
    slug: "trade/taipei",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "台北市二手交易",
    title: "台北市二手交易｜PTT 台北 13 板買賣換物｜TW Data Radar",
    h1: "台北市 PTT 二手交易與以物易物即時彙整",
    metaSummary: "集中收錄台北 13 個地方板二手買賣與以物易物，支援捷運站與行政區快篩。",
    intro:
      "集中收錄 PTT 台北市 13 個地方板（大安、信義、中山、中正、松山、內湖、文山、士林、北投、南港、大同、萬華與台北板）的二手出售與以物易物物件，自動拆解一文多賣並過濾多板商業帳號。",
    defaultCity: "台北市",
    includeCityRules: true,
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") &&
      Array.isArray(it.cities) &&
      it.cities.includes("台北市"),
  },
  {
    slug: "trade/new-taipei",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "新北市二手交易",
    title: "新北市二手交易｜PTT 新北 16 板買賣換物｜TW Data Radar",
    h1: "新北市 PTT 二手交易與以物易物即時彙整",
    metaSummary: "收錄板橋雙和新店淡水林口汐止等新北 16 板二手買賣與置底推文，快速篩選。",
    intro:
      "集中收錄 PTT 新北市 16 個地方板（板橋、雙和、新店、新莊、三重蘆洲、淡水、林口、汐止、土城、三峽、樹林、泰山、五股八里、東北角、北海岸與深石坪）的二手買賣與置底集中串推文，支援捷運站與行政區快篩。",
    defaultCity: "新北市",
    includeCityRules: true,
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") &&
      Array.isArray(it.cities) &&
      it.cities.includes("新北市"),
  },
  {
    slug: "trade/keelung",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "基隆市二手交易",
    title: "基隆市二手交易｜PTT 基隆板買賣換物｜TW Data Radar",
    h1: "基隆市 PTT 二手交易與以物易物即時彙整",
    metaSummary: "集中收錄 PTT 基隆板二手買賣與換物貼文，支援金額排序與區域關鍵字搜尋。",
    intro:
      "集中收錄 PTT 基隆板（Keelung）的二手出售與以物易物貼文，自動拆解一文多賣並遮蔽電話與 LINE ID，協助快速查詢基隆各區面交與寄送物件。",
    defaultCity: "基隆市",
    includeCityRules: true,
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") &&
      Array.isArray(it.cities) &&
      it.cities.includes("基隆市"),
  },
  {
    slug: "trade/taoyuan",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "桃園市二手交易",
    title: "桃園市二手交易｜PTT 桃園中壢買賣｜TW Data Radar",
    h1: "桃園市 PTT 二手交易與以物易物即時彙整",
    metaSummary: "同步收錄桃園板與中壢板獨立文章與置底交易推文，支援機捷站與分區快篩。",
    intro:
      "同步彙整 PTT 桃園板（Taoyuan，含週末買賣文與置底交易區）及中壢板（ChungLi，含票券轉讓與置底推文）之二手出售與以物易物物件，支援機場捷運站搜尋與行政區切換。",
    defaultCity: "桃園市",
    includeCityRules: true,
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") &&
      Array.isArray(it.cities) &&
      it.cities.includes("桃園市"),
  },
  {
    slug: "trade/taichung",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "台中市二手交易",
    title: "台中市二手交易｜PTT 台中板買賣換物｜TW Data Radar",
    h1: "台中市 PTT 二手交易與以物易物即時彙整",
    metaSummary: "收錄台中板交易、商業與置底交易推文，自動拆解多品項並標示台中行政區與捷運站。",
    intro:
      "集中收錄 PTT 台中板（TaichungBun）之交易、個人商業出清、交換文與置底交易推文，自動拆解一文多賣並標註西屯、北屯、南屯等行政區與中捷站點。",
    defaultCity: "台中市",
    includeCityRules: true,
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") &&
      Array.isArray(it.cities) &&
      it.cities.includes("台中市"),
  },
  {
    slug: "trade/tainan",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "台南市二手交易",
    title: "台南市二手交易｜PTT 台南板買賣換物｜TW Data Radar",
    h1: "台南市 PTT 二手交易與以物易物即時彙整",
    metaSummary: "收錄台南板一般交易文、3C 與票券雙置底集中串推文，支援金額排序與區域搜尋。",
    intro:
      "集中收錄 PTT 台南板（Tainan）的一般交易文，並同步解析「3C 與周邊」及「票券、卡片類」兩條置底集中串推文，自動拆解多品項並整理台南各區面交與寄送資訊。",
    defaultCity: "台南市",
    includeCityRules: true,
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") &&
      Array.isArray(it.cities) &&
      it.cities.includes("台南市"),
  },
  {
    slug: "trade/kaohsiung",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "高雄市二手交易",
    title: "高雄市二手交易｜PTT 高雄板買賣換物｜TW Data Radar",
    h1: "高雄市 PTT 二手交易與以物易物即時彙整",
    metaSummary: "收錄高雄板置底交易區買賣推文與以物易物文章，支援高捷站點與行政區查詢。",
    intro:
      "集中收錄 PTT 高雄板（Kaohsiung）的置底交易區買賣推文，以及板面上的以物易物、票券轉讓貼文，清楚標示高雄捷運站與各區面交地標。",
    defaultCity: "高雄市",
    includeCityRules: true,
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") &&
      Array.isArray(it.cities) &&
      it.cities.includes("高雄市"),
  },
  {
    slug: "trade/swap",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "以物易物",
    title: "PTT 地方板以物易物｜換飲料與生活用品｜TW Data Radar",
    h1: "PTT 地方板以物易物（換飲料／衛生紙／生活用品）",
    metaSummary: "跨板整理地方板換飲料、衛生紙與生活用品交換貼文，標示面交捷運站。",
    intro:
      "跨板整理各縣市地方板的「以物易物／交換」貼文與置底推文，包含換飲料、衛生紙、點數或二手物互惠交換，並清楚標示面交地點與鄰近捷運站。",
    defaultIntent: "swap",
    filter: (it) => it.intent === "swap",
  },
  {
    slug: "trade/appliances",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "二手家電",
    title: "PTT 地方板二手家電｜冷氣冰箱與小家電｜TW Data Radar",
    h1: "PTT 地方板二手家電即時買賣列表",
    metaSummary: "彙整地方板二手除濕機、電風扇、微波爐、冰箱等家電，標註自取限制。",
    intro:
      "彙整 PTT 各地方板的二手家電交易資訊（除濕機、電風扇、微波爐、冰箱、洗衣機與廚房小家電），自動標註自取樓層限制與面交區域，免逐板翻找。",
    defaultCategory: "家電",
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") && it.category === "家電",
  },
  {
    slug: "trade/furniture",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "二手家具",
    title: "PTT 地方板二手家具｜書桌椅櫃與收納｜TW Data Radar",
    h1: "PTT 地方板二手家具即時買賣列表",
    metaSummary: "整理地方板二手書桌、電腦椅、床架、沙發與收納櫃，輕鬆查詢面交搬運。",
    intro:
      "彙整 PTT 各縣市地方板的二手家具出清資訊（書桌、電腦椅、床架、沙發、IKEA 收納櫃），清楚整理自取與搬運條件，適合租屋族與搬家出清快速比價。",
    defaultCategory: "家具",
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") && it.category === "家具",
  },
  {
    slug: "trade/3c",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "二手 3C／影音",
    title: "PTT 地方板二手 3C 影音｜電腦螢幕耳機｜TW Data Radar",
    h1: "PTT 地方板二手 3C／影音商品買賣列表",
    metaSummary: "集中收錄地方板二手電腦周邊、螢幕、耳機與手機配件，支援金額排序查詢。",
    intro:
      "集中整理 PTT 各地方板的二手 3C 電腦周邊、螢幕、耳機、主機與手機配件買賣貼文，支援金額排序與捷運站面交查詢。",
    defaultCategory: "3C/影音",
    filter: (it) =>
      (it.intent === "sell" || it.intent === "swap") && it.category === "3C/影音",
  },
  {
    slug: "give/taipei",
    scope: "give",
    parentName: "免費贈送列表",
    parentPath: "/ptt/give/",
    shortName: "台北市免費贈送",
    title: "台北市免費贈送｜PTT 台北 13 板即時贈物｜TW Data Radar",
    h1: "台北市 PTT 地方板免費贈送即時彙整",
    metaSummary: "追蹤台北 13 個地方板免費贈送與置底推文，自動排除已贈出並標示捷運站。",
    intro:
      "跨板追蹤 PTT 台北市 13 個地方板的免費贈送文章與置底集中串推文，自動過濾已贈出貼文並標示面交路名、鄰近捷運站與自取注意事項。",
    defaultCity: "台北市",
    filter: (it) =>
      it.intent === "free" &&
      Array.isArray(it.cities) &&
      it.cities.includes("台北市"),
  },
  {
    slug: "give/new-taipei",
    scope: "give",
    parentName: "免費贈送列表",
    parentPath: "/ptt/give/",
    shortName: "新北市免費贈送",
    title: "新北市免費贈送｜PTT 新北 16 板即時贈物｜TW Data Radar",
    h1: "新北市 PTT 地方板免費贈送即時彙整",
    metaSummary: "追蹤板橋雙和新店三重蘆洲淡水等新北 16 板免費贈送，快速找生活圈自取物。",
    intro:
      "跨板追蹤 PTT 新北市 16 個地方板的免費贈物文章與置底推文，涵蓋板橋、雙和、新店、新莊、三重蘆洲、淡水、汐止、林口與東北角／北海岸，快速找尋生活圈免費自取物。",
    defaultCity: "新北市",
    filter: (it) =>
      it.intent === "free" &&
      Array.isArray(it.cities) &&
      it.cities.includes("新北市"),
  },
  {
    slug: "give/keelung",
    scope: "give",
    parentName: "免費贈送列表",
    parentPath: "/ptt/give/",
    shortName: "基隆市免費贈送",
    title: "基隆市免費贈送｜PTT 基隆板即時贈物｜TW Data Radar",
    h1: "基隆市 PTT 地方板免費贈送即時彙整",
    metaSummary: "追蹤 PTT 基隆板免費贈送貼文，自動排除已贈出並整理自取與可寄送條件。",
    intro:
      "即時追蹤 PTT 基隆板（Keelung）的免費贈送文章，自動排除已贈出物件並遮蔽個人電話與 LINE ID，協助快速查詢基隆在地免費自取與可寄送好物。",
    defaultCity: "基隆市",
    filter: (it) =>
      it.intent === "free" &&
      Array.isArray(it.cities) &&
      it.cities.includes("基隆市"),
  },
  {
    slug: "give/taoyuan",
    scope: "give",
    parentName: "免費贈送列表",
    parentPath: "/ptt/give/",
    shortName: "桃園市免費贈送",
    title: "桃園市免費贈送｜PTT 桃園中壢贈物｜TW Data Radar",
    h1: "桃園市 PTT 地方板免費贈送即時彙整",
    metaSummary: "追蹤桃園板與中壢板免費贈送與置底推文，支援機場捷運站與行政區快篩。",
    intro:
      "同步彙整 PTT 桃園板（Taoyuan）與中壢板（ChungLi）的免費贈送文章與置底推文，自動排除已贈出狀態並標註面交地點與機捷站。",
    defaultCity: "桃園市",
    filter: (it) =>
      it.intent === "free" &&
      Array.isArray(it.cities) &&
      it.cities.includes("桃園市"),
  },
  {
    slug: "give/taichung",
    scope: "give",
    parentName: "免費贈送列表",
    parentPath: "/ptt/give/",
    shortName: "台中市免費贈送",
    title: "台中市免費贈送｜PTT 台中板即時贈物｜TW Data Radar",
    h1: "台中市 PTT 地方板免費贈送即時彙整",
    metaSummary: "追蹤 PTT 台中板免費贈物與置底推文，自動拆單並整理台中各區自取資訊。",
    intro:
      "即時追蹤 PTT 台中板（TaichungBun）的免費贈送文章與置底推文，自動排除已贈出並整理中捷站點、行政區面交地標與搬運限制。",
    defaultCity: "台中市",
    filter: (it) =>
      it.intent === "free" &&
      Array.isArray(it.cities) &&
      it.cities.includes("台中市"),
  },
  {
    slug: "give/tainan",
    scope: "give",
    parentName: "免費贈送列表",
    parentPath: "/ptt/give/",
    shortName: "台南市免費贈送",
    title: "台南市免費贈送｜PTT 台南板即時贈物｜TW Data Radar",
    h1: "台南市 PTT 地方板免費贈送即時彙整",
    metaSummary: "追蹤 PTT 台南板免費贈物與贈票資訊，自動排除已送出並標註台南面交區域。",
    intro:
      "即時彙整 PTT 台南板（Tainan）的免費贈物與贈票文章，自動過濾已送出貼文並標記面交區域與可寄送條件，點選原文即可站內信聯繫。",
    defaultCity: "台南市",
    filter: (it) =>
      it.intent === "free" &&
      Array.isArray(it.cities) &&
      it.cities.includes("台南市"),
  },
  {
    slug: "give/kaohsiung",
    scope: "give",
    parentName: "免費贈送列表",
    parentPath: "/ptt/give/",
    shortName: "高雄市免費贈送",
    title: "高雄市免費贈送｜PTT 高雄板即時贈物｜TW Data Radar",
    h1: "高雄市 PTT 地方板免費贈送即時彙整",
    metaSummary: "追蹤 PTT 高雄板免費贈物貼文，自動排除已贈出並標示高捷站點與面交地標。",
    intro:
      "即時彙整 PTT 高雄板（Kaohsiung）的免費贈送文章與置底推文，自動過濾已贈出與洽中狀態，並清楚標示高雄捷運站點與各區自取資訊。",
    defaultCity: "高雄市",
    filter: (it) =>
      it.intent === "free" &&
      Array.isArray(it.cities) &&
      it.cities.includes("高雄市"),
  },
];

export function getActiveMarketItems(
  items: MarketItem[],
  predicate?: (it: MarketItem) => boolean
): MarketItem[] {
  return (items || []).filter(
    (it) => it.status !== "closed" && !it.isReseller && (!predicate || predicate(it))
  );
}

export function formatPlaceText(str: unknown): string {
  return String(str ?? "")
    .replace(/股里[（(]五股八里[）)]/g, "五股八里")
    .replace(/股里/g, "五股八里");
}

export function formatPriceDisplay(item: Pick<MarketItem, "intent" | "price" | "priceDisplay">): string {
  if (item.intent === "free") return "免費贈送";
  const raw = String(item.priceDisplay ?? "").trim();
  if (raw) {
    return raw
      .replace(/(NT\$\s*|\$\s*)(\d{4,})(?!\d)/g, (_, prefix: string, digits: string) => {
        return `${prefix}${Number(digits).toLocaleString("en-US")}`;
      })
      .replace(/(^|[^\d,./:-])(\d{4,})(\s*元)/g, (_, before: string, digits: string, unit: string) => {
        return `${before}${Number(digits).toLocaleString("en-US")}${unit}`;
      })
      .replace(/^(\d{4,})$/, (digits: string) => Number(digits).toLocaleString("en-US"));
  }
  if (typeof item.price === "number" && Number.isFinite(item.price) && item.price > 0) {
    return `$${item.price.toLocaleString("en-US")}`;
  }
  return "依原文";
}

export function formatMeetupSpots(spots: string[] | undefined | null, sep = "、"): string {
  if (!Array.isArray(spots) || spots.length === 0) return "";
  let hasDetailNote = false;
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of spots) {
    let text = formatPlaceText(raw).trim();
    if (!text) continue;
    if (/[（(]細址站內信約[）)]/.test(text)) {
      hasDetailNote = true;
      text = text.replace(/\s*[（(]細址站內信約[）)]\s*/g, "").trim();
    }
    if (text && !seen.has(text)) {
      seen.add(text);
      cleaned.push(text);
    }
  }
  const joined = cleaned.join(sep);
  if (!joined) return hasDetailNote ? "細址站內信約" : "";
  return hasDetailNote ? `${joined}（細址站內信約）` : joined;
}

export function renderPerPageSelectHtml(): string {
  return `          <select id="per-page-select" class="per-page-select sort-select" aria-label="每頁顯示筆數">
            <option value="24" selected>24 筆/頁</option>
            <option value="48">48 筆/頁</option>
            <option value="96">96 筆/頁</option>
          </select>`;
}

export function renderPaginationBarHtml(): string {
  return `        <nav id="pagination-bar" class="pagination-bar hidden" aria-label="商品列表分頁"></nav>`;
}

export function extractMarketSyncShort(payload: MarketPayload): string {
  return String(payload.LAST_SYNC || "").split(/[（(]/)[0].trim() || "剛更新";
}

export function formatMarketSyncDisplay(payload: MarketPayload): string {
  const short = extractMarketSyncShort(payload);
  if (!short || short === "剛更新" || short.endsWith("更新")) return short || "剛更新";
  return `${short} 更新`;
}

export function formatDistrictAndSpots(
  districts: string[] | undefined | null,
  spotsText: string,
  sep = " · "
): string {
  const formatted = (districts || []).map((d) => formatPlaceText(d)).filter(Boolean);
  const spots = String(spotsText || "").trim();
  if (formatted.length === 0) return spots;
  if (formatted.length === 1) {
    const d = formatted[0];
    const dShort = d.replace(/區$/, "");
    if (!spots) return d;
    if (spots.startsWith(d) || (dShort.length >= 2 && spots.startsWith(dShort))) {
      return spots;
    }
    return `${d}${sep}${spots}`;
  }
  const distJoined = formatted.join("／");
  return spots ? `${distJoined}${sep}${spots}` : distJoined;
}

export function renderStaticItemCard(
  item: MarketItem,
  postsMap: Record<string, MarketPost>
): string {
  const post = postsMap[item.postId] || {};
  const intentInfo = INTENT_META[item.intent] || INTENT_META.sell;
  const pttUrl = post.pttUrl || "https://www.ptt.cc/bbs/Taipei/index.html";
  const isOnline = item.deliveryMode === "online";
  const isShippingOnly = item.deliveryMode === "shipping_only";
  const spots = formatMeetupSpots((item.meetupSpots || []).slice(0, 2), "、");
  const mrts =
    isOnline || isShippingOnly
      ? ""
      : (item.mrtStations || [])
          .slice(0, 2)
          .map((m) => `🚇 ${escapeHtml(m)}`)
          .join(" ");
  const priceText = formatPriceDisplay(item);
  const sourceBadge =
    item.sourceType === "pinned_push"
      ? `<span class="source-tag source-pinned">📌 置底推文</span>`
      : `<span class="source-tag">${escapeHtml(formatPlaceText((item.boards || [])[0] || ""))}</span>`;

  let meetupBoxHtml: string;
  if (isOnline) {
    meetupBoxHtml =
      `<div class="meetup-box">` +
      `<div class="meetup-line"><strong>線上轉贈（無須面交）</strong></div>` +
      `</div>`;
  } else if (isShippingOnly) {
    meetupBoxHtml =
      `<div class="meetup-box">` +
      `<div class="meetup-line"><strong>僅寄送／店到店（無須面交）</strong></div>` +
      `</div>`;
  } else {
    const placeLine = formatDistrictAndSpots(item.districts || [], spots, " · ");
    meetupBoxHtml =
      `<div class="meetup-box">` +
      `<div class="meetup-line"><strong>${escapeHtml(placeLine)}</strong></div>` +
      `${mrts ? `<div class="meetup-mrt">${mrts}</div>` : ""}` +
      `</div>`;
  }

  return (
    `<article class="item-card ssg-card">` +
    `<div class="card-body">` +
    `<div class="card-top-row">` +
    `<span class="intent-badge ${intentInfo.cls}">${intentInfo.label}</span>` +
    `${sourceBadge}` +
    `<span class="cat-badge">${escapeHtml(item.category || "生活雜物")}</span>` +
    `</div>` +
    `<div class="card-title">${escapeHtml(item.title)}</div>` +
    `${meetupBoxHtml}` +
    `<div class="card-price-row">` +
    `<span class="condition-chip">${escapeHtml(item.condition || "二手")}</span>` +
    `<strong class="card-price num">${escapeHtml(priceText)}</strong>` +
    `</div>` +
    `<div class="card-footer-row">` +
    `<span class="card-meta">${escapeHtml(item.author || "—")} · ${escapeHtml(
      item.postedShort || ""
    )}</span>` +
    `<a class="card-ptt-link" href="${escapeHtml(
      pttUrl
    )}" target="_blank" rel="nofollow noopener noreferrer">原文 ↗</a>` +
    `</div>` +
    `</div>` +
    `</article>`
  );
}

export function renderBoardRulesTable(
  boards: BoardInfo[],
  cityFilter: string | null = null
): string {
  const filtered = (boards || []).filter((b) => !cityFilter || b.city === cityFilter);
  const sorted = [...filtered].sort((a, b) => {
    const ia = CITY_ORDER.indexOf(a.city as (typeof CITY_ORDER)[number]);
    const ib = CITY_ORDER.indexOf(b.city as (typeof CITY_ORDER)[number]);
    const orderA = ia === -1 ? 999 : ia;
    const orderB = ib === -1 ? 999 : ib;
    if (orderA !== orderB) return orderA - orderB;
    if (a.city !== b.city) return String(a.city || "").localeCompare(String(b.city || ""));
    return String(a.id).localeCompare(String(b.id));
  });

  const rows = sorted
    .map((b) => {
      const purgeCell = b.autoPurged
        ? `<span class="rule-badge rule-badge-warn">定期清文</span>`
        : `<span class="rule-badge rule-badge-ok">一般保留</span>`;
      const pinnedCell = b.hasPinnedThread ? "有置底交易／贈物串" : "以獨立文章為主";
      return (
        `<tr>` +
        `<td>${escapeHtml(b.city)}</td>` +
        `<td><code>${escapeHtml(b.id)}</code>（${escapeHtml(formatPlaceText(b.short))}）</td>` +
        `<td>${escapeHtml(formatPlaceText(b.district))}</td>` +
        `<td>${escapeHtml(b.tradeDays || "依板規")}</td>` +
        `<td>${purgeCell}</td>` +
        `<td>${pinnedCell}</td>` +
        `</tr>`
      );
    })
    .join("\n");

  return (
    `<table class="board-rules-table">` +
    `<thead><tr><th scope="col">縣市</th><th scope="col">PTT 看板</th><th scope="col">涵蓋生活圈</th><th scope="col">交易日規範</th><th scope="col">清文習慣</th><th scope="col">置底集中串</th></tr></thead>` +
    `<tbody>\n${rows}\n</tbody>` +
    `</table>`
  );
}

export function renderMarketSearchHtml(placeholder: string, ariaLabel: string): string {
  return `      <div class="sr-topbar-search">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="20" y1="20" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="search"
            id="search-input"
            placeholder="${escapeHtml(placeholder)}"
            autocomplete="off"
            aria-label="${escapeHtml(ariaLabel)}"
          />
          <kbd class="search-kbd" aria-hidden="true">/</kbd>
        </div>
      </div>`;
}

export function renderMarketSidebar(scope: "trade" | "give", defaultCity = "all"): string {
  const isGive = scope === "give";
  const activeTitle = isGive
    ? "隱藏標題已標記「已贈出」「結束」的物件"
    : "隱藏標題已標記「已售出」「結束」的物件";
  const activeLabel = isGive ? "隱藏已贈出" : "隱藏已售出";
  const resellerTitle = isGive
    ? "隱藏跨多板重複刊登的異常帳號"
    : "隱藏跨多板重複刊登同類商品的常駐／準商業帳號";
  const resellerLabel = isGive ? "過濾多板重複刊登" : "過濾多板商業賣家";
  const cityButtonsHtml = [
    `<button type="button" class="seg-btn ${defaultCity === "all" ? "active" : ""}" data-city="all" aria-label="全部縣市" title="全部 7 縣市">全部</button>`,
    ...CITY_ORDER.map((city) => {
      const short = CITY_SHORT[city] || city;
      const isActive = defaultCity === city;
      return `<button type="button" class="seg-btn ${isActive ? "active" : ""}" data-city="${escapeHtml(
        city
      )}" aria-label="${escapeHtml(city)}" title="${escapeHtml(city)}">${escapeHtml(short)}</button>`;
    }),
  ].join("\n            ");

  return `    <aside class="market-filter-aside filter-panel" id="filter-panel" aria-label="條件篩選">
      <button
        type="button"
        id="toggle-filters-btn"
        class="filter-toggle-btn"
        aria-expanded="true"
        aria-controls="filter-collapsible-body"
      >
        <span>篩選區域／分類</span>
        <span class="mono">
          <span id="toggle-filters-badge" class="filter-active-badge num hidden">0</span>
          <span id="toggle-filters-label" class="sr-only">收合篩選</span>
          <span id="toggle-filters-arrow" class="filter-arrow" aria-hidden="true">▲</span>
        </span>
      </button>

      <div id="collapsed-filter-summary" class="collapsed-summary hidden"></div>

      <div id="filter-collapsible-body" class="filter-collapsible-body">
        <div class="sidebar-section">
          <div class="sidebar-section-head">
            <span class="sidebar-section-title">生活圈區域</span>
            <span class="sidebar-section-hint">可跨縣市複選</span>
          </div>
          <div class="city-switcher segmented-control" id="city-switcher" role="group" aria-label="縣市分組切換">
            ${cityButtonsHtml}
          </div>
          <button
            type="button"
            id="toggle-districts-btn"
            class="sidebar-subtoggle-btn"
            aria-expanded="false"
            aria-controls="district-pills"
          >
            <span id="toggle-districts-label">展開行政區細選</span>
            <span class="sidebar-subtoggle-arrow" aria-hidden="true">▾</span>
          </button>
          <div class="district-pills hidden" id="district-pills" role="group" aria-label="各縣市看板與行政區複選"></div>
        </div>

        <div class="sidebar-section">
          <div class="sidebar-section-head">
            <span class="sidebar-section-title">物品分類</span>
          </div>
          <div class="category-all-wrap" id="category-all-wrap" role="tablist" aria-label="物品分類"></div>
          <button
            type="button"
            id="toggle-categories-btn"
            class="sidebar-subtoggle-btn"
            aria-expanded="false"
            aria-controls="category-pills"
          >
            <span id="toggle-categories-label">展開細項分類</span>
            <span class="sidebar-subtoggle-arrow" aria-hidden="true">▾</span>
          </button>
          <div class="category-pills hidden" id="category-pills" role="tablist" aria-label="細項物品分類"></div>
        </div>

        <div class="sidebar-section">
          <div class="sidebar-section-head">
            <span class="sidebar-section-title">資料來源</span>
          </div>
          <div class="source-switcher segmented-control" id="source-switcher" role="group" aria-label="資料來源">
            <button type="button" class="seg-btn active" data-source="all">全部來源</button>
            <button type="button" class="seg-btn" data-source="article">獨立文章</button>
            <button type="button" class="seg-btn" data-source="pinned_push">置底集中串</button>
          </div>
        </div>

        <div class="sidebar-section">
          <div class="sidebar-toggles">
            <label class="swiss-toggle-row" title="${activeTitle}">
              <span>${activeLabel}</span>
              <span class="swiss-toggle-switch">
                <input type="checkbox" id="filter-active-only" checked />
                <span class="swiss-toggle-track" aria-hidden="true"></span>
              </span>
            </label>
            <label class="swiss-toggle-row" title="支援寄送／店到店，或屬線上 APP 轉贈之物件">
              <span>可寄送／線上</span>
              <span class="swiss-toggle-switch">
                <input type="checkbox" id="filter-shipping" />
                <span class="swiss-toggle-track" aria-hidden="true"></span>
              </span>
            </label>
            <label class="swiss-toggle-row" title="${resellerTitle}">
              <span>${resellerLabel}</span>
              <span class="swiss-toggle-switch">
                <input type="checkbox" id="filter-hide-reseller" checked />
                <span class="swiss-toggle-track" aria-hidden="true"></span>
              </span>
            </label>
          </div>
        </div>

        <button type="button" id="reset-filters-btn" class="text-btn hidden">清除篩選</button>
      </div>
    </aside>
    <div class="sidebar-edge-rail">
      <button
        type="button"
        id="desktop-sidebar-toggle"
        class="sidebar-edge-handle"
        title="隱藏篩選欄"
        aria-label="隱藏篩選欄"
        aria-expanded="true"
        aria-controls="filter-panel"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="15 18 9 12 15 6"></polyline>
        </svg>
      </button>
    </div>`;
}

export function renderMarketModalAndToast(): string {
  return `  <div id="detail-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="modal-dialog">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <div class="modal-eyebrow" id="modal-eyebrow">物件詳情</div>
          <div class="modal-title" id="modal-title"></div>
        </div>
        <button type="button" id="modal-close" class="icon-btn modal-close-btn" aria-label="關閉視窗">✕</button>
      </div>
      <div class="modal-body" id="modal-body"></div>
    </div>
  </div>

  <div id="image-lightbox" class="lightbox-backdrop hidden" role="dialog" aria-modal="true" aria-label="商品圖片檢視" tabindex="-1">
    <div class="lightbox-topbar">
      <span id="lightbox-counter" class="lightbox-counter num" aria-live="polite">1 / 1</span>
      <div class="lightbox-topbar-actions">
        <a id="lightbox-origin-link" class="lightbox-action-btn" href="#" target="_blank" rel="nofollow noopener noreferrer">開啟原圖 ↗</a>
        <button type="button" id="lightbox-close" class="lightbox-close-btn" aria-label="關閉圖片檢視">✕</button>
      </div>
    </div>
    <div class="lightbox-stage" id="lightbox-stage">
      <div class="lightbox-media-wrap" id="lightbox-media-wrap">
        <div id="lightbox-loading" class="lightbox-loading hidden" role="status" aria-label="圖片載入中">
          <span class="lightbox-spinner" aria-hidden="true"></span>
        </div>
        <div id="lightbox-error" class="lightbox-error hidden">
          <span>圖片無法直接載入</span>
          <a id="lightbox-error-link" class="lightbox-error-link" href="#" target="_blank" rel="nofollow noopener noreferrer">點此開啟原圖 ↗</a>
        </div>
        <img id="lightbox-img" class="lightbox-img" alt="" draggable="false" referrerpolicy="no-referrer" />
      </div>
    </div>
    <div class="lightbox-nav-layer">
      <button type="button" id="lightbox-prev" class="lightbox-nav-btn lightbox-prev" aria-label="上一張圖片">‹</button>
      <button type="button" id="lightbox-next" class="lightbox-nav-btn lightbox-next" aria-label="下一張圖片">›</button>
    </div>
    <div id="lightbox-thumbs" class="lightbox-thumbs" role="tablist" aria-label="商品圖片縮圖列表"></div>
  </div>

  <div id="toast" class="toast hidden" role="status" aria-live="polite"></div>`;
}

export function renderMarketSubpage(
  cfg: MarketSeoPageConfig,
  payload: MarketPayload
): string {
  const isGive = cfg.scope === "give";
  const activeItems = getActiveMarketItems(payload.ITEMS || [], cfg.filter);
  const syncShort = extractMarketSyncShort(payload);
  const syncDisplay = formatMarketSyncDisplay(payload);
  const canonicalUrl = `${SITE_ORIGIN}/ptt/${cfg.slug}/`;
  const unitLabel = isGive ? "件待贈出" : "件販售／換物中";
  const metaDesc = `截至 ${syncShort}，彙整 PTT「${cfg.shortName}」共 ${activeItems.length} 件活躍物件。${cfg.metaSummary}`;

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
          { "@type": "ListItem", position: 3, name: cfg.parentName, item: `${SITE_ORIGIN}${cfg.parentPath}` },
          { "@type": "ListItem", position: 4, name: cfg.shortName, item: canonicalUrl },
        ],
      },
    ],
  };

  const sellCount = activeItems.filter((it) => it.intent === "sell").length;
  const swapCount = activeItems.filter((it) => it.intent === "swap").length;
  const intentTabsBlock = isGive
    ? ""
    : `        <div class="intent-tabs" id="intent-tabs" role="tablist" aria-label="交易類型">
          <button type="button" class="intent-tab ${!cfg.defaultIntent ? "active" : ""}" data-intent="all">
            全部 <span class="tab-badge num" data-count-for="all">${activeItems.length}</span>
          </button>
          <button type="button" class="intent-tab tab-sell" data-intent="sell">
            二手出售 <span class="tab-badge num" data-count-for="sell">${sellCount}</span>
          </button>
          <button type="button" class="intent-tab tab-swap ${
            cfg.defaultIntent === "swap" ? "active" : ""
          }" data-intent="swap">
            以物易物 <span class="tab-badge num" data-count-for="swap">${swapCount}</span>
          </button>
        </div>`;

  const subheaderRightHtml = `      <div class="sr-subheader-right">
        <div class="sr-live-meta mono">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span><strong class="num" id="header-active-count">${activeItems.length}</strong> ${unitLabel}</span>
          <span class="status-sep" aria-hidden="true">·</span>
          <span class="status-sync" id="header-sync-time">${escapeHtml(syncDisplay)}</span>
        </div>
      </div>`;

  const sortSelectBlock = isGive
    ? ""
    : `          <select id="sort-select" class="sort-select" aria-label="排序方式">
            <option value="newest">最新刊登</option>
            <option value="price-asc">價格由低到高</option>
            <option value="price-desc">價格由高到低</option>
          </select>`;

  const cardsHtml =
    activeItems.length > 0
      ? activeItems
          .slice(0, 24)
          .map((it) => renderStaticItemCard(it, payload.POSTS || {}))
          .join("\n")
      : `<div class="empty-state"><strong>目前暫無符合「${escapeHtml(
          cfg.shortName
        )}」的活躍物件</strong><p>系統每 30 分鐘自動抓取全台 7 縣市 35 個地方板，您也可以放寬上方篩選條件瀏覽全部物件。</p></div>`;

  const cityRulesBlock =
    cfg.includeCityRules && cfg.defaultCity
      ? `<details id="board-rules" class="seo-details">
        <summary class="seo-details-summary">
          <h3>${escapeHtml(cfg.defaultCity)}地方板交易日與清文規則</h3>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <div class="rules-table-wrap">${renderBoardRulesTable(payload.BOARDS, cfg.defaultCity)}</div>
        </div>
      </details>`
      : "";

  const siblingLinks = MARKET_SEO_PAGES.filter((p) => p.slug !== cfg.slug)
    .map((p) => `<a href="/ptt/${p.slug}/">${escapeHtml(p.shortName)}</a>`)
    .join("\n        ");

  const mainHtml = `  <main class="sr-container market-workspace">
${renderMarketSidebar(cfg.scope, cfg.defaultCity || "all")}

    <div class="market-main-area">
      <section class="toolbar-wrap" aria-label="排序與顯示設定">
        <div class="toolbar-left">
${intentTabsBlock ? `${intentTabsBlock}\n` : ""}          <span class="result-count" id="result-count">顯示 ${activeItems.length} 件物件</span>
        </div>
        <div class="toolbar-right">
${sortSelectBlock}
${renderPerPageSelectHtml()}
          <div class="segmented-control view-switcher" role="group" aria-label="檢視模式">
            <button type="button" class="seg-btn active" data-view="card" title="圖文卡片模式">卡片</button>
            <button type="button" class="seg-btn" data-view="list" title="緊湊列表模式">列表</button>
          </div>
        </div>
      </section>

      <section aria-label="${escapeHtml(cfg.shortName)}即時清單">
        <h2 class="sr-only">${escapeHtml(cfg.shortName)}最新物件清單</h2>
        <div id="items-container" class="items-container view-card">
${cardsHtml}
        </div>
${renderPaginationBarHtml()}
      </section>
    </div>
  </main>

  <section class="seo-bottom-band" aria-label="${escapeHtml(cfg.shortName)}說明與導覽">
    <div class="sr-container seo-guide-section">
      <details class="seo-details">
        <summary class="seo-details-summary">
          <h2>關於 PTT「${escapeHtml(cfg.shortName)}」資料彙整</h2>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <p>${escapeHtml(cfg.intro)}</p>
        </div>
      </details>
      ${cityRulesBlock}
      <div class="seo-links-block">
        <h3>瀏覽其他 PTT 地方板分類與縣市專頁</h3>
        <div class="seo-chip-links">
          ${siblingLinks}
          <a href="${cfg.parentPath}">返回完整${escapeHtml(cfg.parentName)} →</a>
        </div>
      </div>
    </div>
  </section>`;

  const pageCfgObj: Record<string, string> = {
    scope: cfg.scope,
    dataPath: "/ptt/data/market.json",
  };
  if (cfg.defaultCity) pageCfgObj.defaultCity = cfg.defaultCity;
  if (cfg.defaultCategory) pageCfgObj.defaultCategory = cfg.defaultCategory;
  if (cfg.defaultIntent) pageCfgObj.defaultIntent = cfg.defaultIntent;

  const scriptsHtml = `  <script>window.PTT_MARKET_PAGE = ${JSON.stringify(pageCfgObj)};</script>
  <script src="/ptt/market/market.js?v=${ASSET_VER}"></script>`;

  return renderPttLayout({
    title: cfg.title,
    description: metaDesc,
    canonicalUrl,
    jsonLd,
    activeNav: cfg.scope,
    extraStyles: ["/ptt/market/market.css"],
    topbarSearchHtml: renderMarketSearchHtml(
      isGive ? "搜尋贈物、捷運站或作者..." : "搜尋商品、捷運站或賣家...",
      isGive ? "搜尋贈物、捷運站或作者" : "搜尋商品、捷運站或賣家"
    ),
    topbarRightHtml: `<a href="${cfg.parentPath}" class="sr-topbar-link mono">← ${escapeHtml(
      cfg.parentName
    )}</a>`,
    breadcrumbs: [
      { name: "首頁", href: "/" },
      { name: "PTT 聚合", href: "/ptt/" },
      { name: cfg.parentName, href: cfg.parentPath },
      { name: cfg.shortName },
    ],
    h1: cfg.h1,
    pageDesc: cfg.intro,
    subheaderRightHtml,
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>自動彙整全台 7 縣市 35 個地方板及置底集中串，隱藏電話與 LINE ID，請點原文站內信聯繫。</span>`,
    footerRightHtml: `        ${cfg.includeCityRules ? `<a href="#board-rules">地方板規則</a>\n        ` : ""}<a href="${cfg.parentPath}">${escapeHtml(cfg.parentName)}</a>
        <a href="/ptt/">PTT 總覽</a>
        <a href="/about/">關於本站</a>`,
    modalsHtml: renderMarketModalAndToast(),
    scriptsHtml,
    includeSharedThemeJs: false,
  });
}
