import {
  formatDistrictAndSpots,
  formatMeetupSpots,
  formatPlaceText,
  formatPriceDisplay,
  formatTransitLabel,
} from "../pages/market-shared";
import type {
  AdaptedMarketTicketsPayload,
  BoardInfo,
  MarketItem,
  MarketPayload,
  MarketPost,
  TicketListing,
  TicketListingsPayload,
  TicketPost,
} from "../types";
import { daysUntilExpiry, taiwanNowParts } from "./r2";

export function inferTicketBrand(title: string, summary = ""): string {
  const text = `${title || ""} ${summary || ""}`.trim();
  if (/(全家|林鳳營|Fami!ce|FMC|牧場直送|醇乳香|大粒果實|福樂.*優格)/i.test(text)) {
    return "全家";
  }
  if (/(7-?11|小七|CITY\s*CAFE|OPENPOINT|統一集團|開心卡|雪淋霜)/i.test(text)) {
    return "7-11";
  }
  if (/(麥當勞|滿福堡|大麥克|麥香雞|冰炫風|蛋捲冰淇淋|薯餅|大薯)/i.test(text)) {
    return "麥當勞";
  }
  if (/(星巴克|Starbucks)/i.test(text)) {
    return "星巴克";
  }
  if (
    /(威秀|秀泰|電影|影城|門票|演唱會|舞台劇|音樂劇|球票|交流賽|樂園|展覽|奇美|溫泉|泡湯|泳券|回數票|會籍|團課|課程|Hami\s*Video|車票|周遊券)/i.test(
      text
    )
  ) {
    return "電影/娛樂";
  }
  if (
    /(餐券|餐卷|饗食天堂|旭集|饗饗|漢來海港|海港城|西堤|陶板屋|夏慕尼|王品|肉次方|和牛涮|摩斯|\bmos\b|肯德基|漢堡王|85\s*c|早餐券|牛肉麵|牛排|屋馬|桂田|住宿券|自助餐|飲料券)/i.test(
      text
    )
  ) {
    return "餐飲";
  }
  if (
    /(禮券|禮卷|商品卡|禮物卡|即享券|點數|Play\s*Point|MyCard|錢包|購物金|抵用券|序號|萬家福|全聯|新光三越|SOGO|遠東|漢神|環球|eSIM|茶葉蛋|萊爾富)/i.test(
      text
    )
  ) {
    return "點數/即享券";
  }
  return "其他";
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isValidDateParts(y: number, m: number, d: number): boolean {
  if (y < 2020 || y > 2040 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function extractExpiryDate(text: string, refYear?: number, refDateStr?: string): string {
  const s = String(text || "");
  const full = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (full) {
    const y = Number(full[1]);
    const m = Number(full[2]);
    const d = Number(full[3]);
    if (isValidDateParts(y, m, d)) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  const md = s.match(/(?:效期|期限|到期|兌換至|至)[^\d]{0,4}(\d{1,2})[\/\-](\d{1,2})(?!\d)/);
  if (md) {
    const today = refDateStr || taiwanNowParts().dateStr;
    const baseYear = refYear ?? Number(today.slice(0, 4));
    const m = Number(md[1]);
    const d = Number(md[2]);
    if (isValidDateParts(baseYear, m, d)) {
      const candidate = `${baseYear}-${pad2(m)}-${pad2(d)}`;
      const diff = daysUntilExpiry(candidate, today);
      if (diff < -60 && isValidDateParts(baseYear + 1, m, d)) {
        return `${baseYear + 1}-${pad2(m)}-${pad2(d)}`;
      }
      return candidate;
    }
  }

  return "未標明";
}

function parseMarketPostedIso(item: MarketItem): { iso: string | null; minutesAgo: number } {
  let ts = typeof item.postedTs === "number" && Number.isFinite(item.postedTs) && item.postedTs > 0
    ? item.postedTs
    : 0;

  let iso: string | null = null;
  if (ts > 0) {
    const tw = new Date(ts + 8 * 3600 * 1000);
    iso = `${tw.getUTCFullYear()}-${pad2(tw.getUTCMonth() + 1)}-${pad2(tw.getUTCDate())}T${pad2(
      tw.getUTCHours()
    )}:${pad2(tw.getUTCMinutes())}:${pad2(tw.getUTCSeconds())}+08:00`;
  } else if (item.postedAt) {
    const m = String(item.postedAt).match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      const hh = m[4] ? Number(m[4]) : 0;
      const mm = m[5] ? Number(m[5]) : 0;
      iso = `${y}-${pad2(mo)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}:00+08:00`;
      ts = Date.parse(iso) || 0;
    }
  }

  const minutesAgo = ts > 0 ? Math.max(1, Math.floor((Date.now() - ts) / 60000)) : 99999;
  return { iso, minutesAgo };
}

function buildBoardLabel(
  item: MarketItem,
  post: MarketPost | undefined,
  boardById: Record<string, BoardInfo>
): string {
  const boardId = (Array.isArray(item.boards) && item.boards[0]) || post?.board || "";
  const info = boardId ? boardById[boardId] : undefined;
  const rawShort = formatPlaceText(info?.short || post?.boardShort || boardId || "").trim();
  const base = rawShort.replace(/板$/, "");
  if (item.sourceType === "pinned_push") {
    return base ? `${base}置底串` : "地方板置底";
  }
  return base ? `${base}板` : "地方板";
}

function buildDeliveryTag(deliveryMode: string): string {
  if (deliveryMode === "online") return "線上轉贈";
  if (deliveryMode === "shipping_only") return "僅寄送";
  if (deliveryMode === "meetup_shipping") return "可寄送";
  return "實體面交";
}

function buildLocationLabel(item: MarketItem): string {
  const mode = String(item.deliveryMode || "meetup");
  if (mode === "online") return "線上轉贈（無須面交）";
  if (mode === "shipping_only") return "僅寄送／店到店（無須面交）";

  const city = Array.isArray(item.cities) && item.cities[0] ? item.cities[0] : "";
  const mrt =
    Array.isArray(item.mrtStations) && item.mrtStations[0]
      ? formatTransitLabel(item.mrtStations[0])
      : "";
  const spots = formatMeetupSpots((item.meetupSpots || []).slice(0, 1), "、");
  const placeDetail =
    mrt || formatDistrictAndSpots(item.districts || [], spots, " · ") || "站內信約";

  let base = city
    ? placeDetail.startsWith(city) || placeDetail.startsWith(city.slice(0, 2))
      ? placeDetail
      : `${city} · ${placeDetail}`
    : placeDetail;

  if (mode === "meetup_shipping" && !/可寄送/.test(base)) {
    base += "（可寄送）";
  }
  return base;
}

export function adaptMarketTicketsPayload(
  payload: MarketPayload | null
): AdaptedMarketTicketsPayload {
  if (!payload || !Array.isArray(payload.ITEMS)) {
    return { generatedAt: "", lastSyncText: "", posts: {}, listings: [] };
  }

  const twNow = taiwanNowParts();
  const refYear = Number(twNow.dateStr.slice(0, 4));
  const boardById: Record<string, BoardInfo> = {};
  for (const b of payload.BOARDS || []) {
    if (b && b.id) boardById[b.id] = b;
  }

  const rawPosts = payload.POSTS || {};
  const adaptedPosts: Record<string, TicketPost> = {};
  const adaptedListings: TicketListing[] = [];

  for (const it of payload.ITEMS) {
    if (!it || it.intent !== "sell" || it.isReseller) continue;
    const rawPost = rawPosts[it.postId];
    const prefixedPostId = `mkt:${it.postId}`;
    const prefixedItemId = `mkt:${it.id}`;
    const { iso, minutesAgo } = parseMarketPostedIso(it);
    const boardLabel = buildBoardLabel(it, rawPost, boardById);
    const locationLabel = buildLocationLabel(it);
    const deliveryTag = buildDeliveryTag(String(it.deliveryMode || "meetup"));
    const expiryDate = extractExpiryDate(
      `${it.title || ""} ${it.pickupConstraints || ""} ${it.summary || ""}`,
      refYear,
      twNow.dateStr
    );
    const expiryDaysLeft =
      expiryDate === "未標明" ? 999 : daysUntilExpiry(expiryDate, twNow.dateStr);

    const hasCashPrice =
      typeof it.price === "number" && Number.isFinite(it.price) && it.price > 0;
    const priceDisplay = formatPriceDisplay(it);

    const tagsSet = new Set<string>([deliveryTag]);
    for (const t of it.tags || []) {
      const clean = String(t || "").trim();
      if (clean && tagsSet.size < 3) tagsSet.add(clean);
    }

    const specParts = [
      String(it.summary || "").trim(),
      it.pickupConstraints ? String(it.pickupConstraints).trim() : "",
    ].filter(Boolean);
    const specNote = specParts.filter((v, i, arr) => arr.indexOf(v) === i).join(" · ");

    const mappedStatus =
      it.status === "closed" ? "sold" : it.status === "pending" ? "pending" : "available";
    const sourceBoard =
      (Array.isArray(it.boards) && it.boards[0]) || rawPost?.board || "";

    adaptedListings.push({
      id: prefixedItemId,
      postId: prefixedPostId,
      // Strictly null so local-board tickets never pollute e-coupon trend charts / MAD averages.
      standardProductId: null,
      brand: inferTicketBrand(it.title, it.summary),
      priceType: hasCashPrice ? "cash" : "other",
      currency: "TWD",
      title: it.title,
      specNote,
      price: hasCashPrice ? Number(it.price) : 0,
      priceDisplay,
      unitPriceValue: hasCashPrice ? Number(it.price) : 0,
      bulkOnly: false,
      isNearExpiry: expiryDaysLeft >= 0 && expiryDaysLeft <= 7,
      quantity: 1,
      quantityText: "依原文",
      status: mappedStatus,
      expiryDate,
      expiryDaysLeft,
      tags: Array.from(tagsSet),
      postedAt: iso,
      postedMinutesAgo: minutesAgo,
      updatedMinutesAgo: minutesAgo,
      source: "local",
      sourceBoard,
      boardLabel,
      deliveryMode: it.deliveryMode || "meetup",
      cities: Array.isArray(it.cities) ? it.cities : [],
      locationLabel,
    });

    if (!adaptedPosts[prefixedPostId]) {
      adaptedPosts[prefixedPostId] = {
        postId: prefixedPostId,
        title: rawPost?.title || it.title,
        author: rawPost?.author || it.author || "—",
        postedAt: iso,
        lastEditedAt: iso,
        postedMinutesAgo: minutesAgo,
        lastEditedMinutesAgo: minutesAgo,
        pttUrl: rawPost?.pttUrl || "https://www.ptt.cc/bbs/Taipei/index.html",
        paymentMethods: ["站內信約定"],
        deliveryMethods: [deliveryTag],
        note: rawPost?.note || specNote || "",
        source: "local",
        boardLabel,
        city: rawPost?.city || (Array.isArray(it.cities) && it.cities[0]) || "",
        meetupSummary: rawPost?.meetupSummary || locationLabel,
      };
    }
  }

  return {
    generatedAt: payload.generatedAt || "",
    lastSyncText: payload.LAST_SYNC || "",
    posts: adaptedPosts,
    listings: adaptedListings,
  };
}

export function mergeTicketListings(
  ecoupon: TicketListingsPayload,
  market: MarketPayload | null
): { listings: TicketListing[]; posts: Record<string, TicketPost> } {
  const adapted = adaptMarketTicketsPayload(market);
  const ecouponListings: TicketListing[] = (ecoupon.listings || []).map((it) => ({
    ...it,
    source: "ecoupon",
  }));
  const listings = [...ecouponListings, ...adapted.listings].sort(
    (a, b) => (a.postedMinutesAgo || 0) - (b.postedMinutesAgo || 0)
  );
  const posts: Record<string, TicketPost> = {
    ...(ecoupon.posts || {}),
    ...adapted.posts,
  };
  return { listings, posts };
}
