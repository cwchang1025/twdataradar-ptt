(function () {
  const PAGE_CFG = window.PTT_MARKET_PAGE || { scope: "all" };
  let LAST_SYNC = "";
  let BOARDS = [];
  let CATEGORIES = ["全部"];
  let POSTS = {};
  let ITEMS = [];
  let BOARD_BY_ID = {};
  let ITEMS_BY_ID = new Map();
  let ITEMS_BY_POST_ID = new Map();
  let hasLoadedLiveData = false;
  let userInteractedBeforeLoad = false;
  const TRANSPARENT_GIF =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

  function applyMarketData(data) {
    if (!data) return;
    LAST_SYNC = data.LAST_SYNC || "";
    BOARDS = Array.isArray(data.BOARDS) ? data.BOARDS : [];
    const rawCats =
      Array.isArray(data.CATEGORIES) && data.CATEGORIES.length > 0 ? data.CATEGORIES : ["全部"];
    CATEGORIES =
      PAGE_CFG.scope === "trade" ? rawCats.filter((c) => c !== "票券/點數") : rawCats;
    POSTS = data.POSTS || {};
    ITEMS = (data.ITEMS || []).filter((item) => {
      if (PAGE_CFG.scope === "give") return item.intent === "free";
      if (PAGE_CFG.scope === "swap") return item.intent === "swap";
      if (PAGE_CFG.scope === "trade") {
        return item.intent === "sell" && item.category !== "票券/點數";
      }
      return true;
    });
    BOARD_BY_ID = Object.fromEntries(BOARDS.map((b) => [b.id, b]));
    ITEMS_BY_ID = new Map();
    ITEMS_BY_POST_ID = new Map();
    for (const it of ITEMS) {
      if (!it) continue;
      if (it.id) ITEMS_BY_ID.set(it.id, it);
      if (it.postId) {
        if (!ITEMS_BY_POST_ID.has(it.postId)) ITEMS_BY_POST_ID.set(it.postId, []);
        ITEMS_BY_POST_ID.get(it.postId).push(it);
      }
    }
    if (CATEGORIES.length > 1 && state.category !== "全部" && !CATEGORIES.includes(state.category)) {
      state.category = "全部";
    }
  }

  applyMarketData(
    window.TAIPEI_MARKET_DATA || { LAST_SYNC: "", BOARDS: [], CATEGORIES: ["全部"], POSTS: {}, ITEMS: [] }
  );

  const CATEGORY_EMOJI = {
    家電: "🔌",
    家具: "🪑",
    "3C/影音": "💻",
    "母嬰/兒童": "🧸",
    生活雜物: "🏠",
    衣鞋包: "🎒",
    "票券/食品": "🎟️",
    "票券/點數": "🎟️",
    "食品/飲料": "🍱",
    寵物: "🐾",
  };

  const INTENT_META = {
    free: { label: "免費贈送", cls: "intent-free" },
    sell: { label: "二手出售", cls: "intent-sell" },
    swap: { label: "以物易物", cls: "intent-swap" },
  };

  const VALID_PER_PAGES = [24, 48, 96];

  const LOCATION_PREF_KEY = "twdr_market_location_pref_v2";
  const LEGACY_CITY_STORAGE_KEY = "twdr_market_last_city";
  const COLLAPSE_AUTHOR_KEY = "twdr_market_collapse_author_v1";
  const BLOCKED_AUTHORS_KEY = "twdr_market_blocked_authors_v1";
  const FAVORITES_KEY = "twdr_market_favorites_v1";
  const MAX_BLOCKED_AUTHORS = 300;
  const MAX_FAVORITES = 200;

  const SCOPE_META = {
    trade: { label: "二手交易", path: "/ptt/trade/" },
    give: { label: "免費贈送", path: "/ptt/give/" },
    swap: { label: "以物易物", path: "/ptt/swap/" },
  };

  function normalizeAuthorId(raw) {
    const s = String(raw ?? "").trim().toLowerCase();
    if (!s || s === "—" || s === "-") return "";
    return s;
  }

  function loadCollapseAuthorPref() {
    try {
      const raw = localStorage.getItem(COLLAPSE_AUTHOR_KEY);
      if (raw === "false" || raw === "0") return false;
      return true;
    } catch (_) {
      return true;
    }
  }

  function saveCollapseAuthorPref(enabled) {
    try {
      localStorage.setItem(COLLAPSE_AUTHOR_KEY, enabled ? "true" : "false");
    } catch (_) {}
  }

  function loadBlockedAuthorsFromStorage() {
    try {
      const raw = localStorage.getItem(BLOCKED_AUTHORS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      const out = [];
      for (const entry of parsed) {
        const norm = normalizeAuthorId(entry);
        if (!norm || seen.has(norm)) continue;
        seen.add(norm);
        out.push(norm);
        if (out.length >= MAX_BLOCKED_AUTHORS) break;
      }
      return out;
    } catch (_) {
      return [];
    }
  }

  let blockedAuthors = loadBlockedAuthorsFromStorage();
  let blockedAuthorsSet = new Set(blockedAuthors);

  function saveBlockedAuthors() {
    try {
      localStorage.setItem(BLOCKED_AUTHORS_KEY, JSON.stringify(blockedAuthors));
    } catch (_) {}
  }

  function isAuthorBlocked(raw) {
    const norm = normalizeAuthorId(raw);
    return Boolean(norm && blockedAuthorsSet.has(norm));
  }

  function getFavKey(scope, id) {
    return `${scope}:${id}`;
  }

  function sanitizeFavoriteRecord(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = String(raw.id || "").trim();
    const scope = String(raw.scope || "").trim();
    if (!id || !SCOPE_META[scope]) return null;
    const postId = String(raw.postId || "").trim();
    const title = String(raw.title || "").trim();
    if (!title) return null;
    const priceDisplay = String(raw.priceDisplay || "依原文").trim();
    const cities = Array.isArray(raw.cities)
      ? raw.cities.map((c) => String(c || "").trim()).filter((c) => c && c !== "全國")
      : [];
    const author = String(raw.author || "").trim();
    const postedShort = String(raw.postedShort || "").trim();
    const pttUrl = safeHttpUrl(raw.pttUrl) || "";
    const thumb = safeHttpUrl(raw.thumb) || "";
    const savedAt =
      typeof raw.savedAt === "number" && Number.isFinite(raw.savedAt) ? raw.savedAt : Date.now();
    return { id, postId, scope, title, priceDisplay, cities, author, postedShort, pttUrl, thumb, savedAt };
  }

  function loadFavoritesFromStorage() {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      const out = [];
      for (const entry of parsed) {
        const clean = sanitizeFavoriteRecord(entry);
        if (!clean) continue;
        const key = getFavKey(clean.scope, clean.id);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(clean);
        if (out.length >= MAX_FAVORITES) break;
      }
      return out;
    } catch (_) {
      return [];
    }
  }

  let favorites = loadFavoritesFromStorage();
  let favoriteKeySet = new Set(favorites.map((f) => getFavKey(f.scope, f.id)));

  function saveFavorites() {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch (_) {}
  }

  function isItemFavorited(id, scope = PAGE_CFG.scope) {
    if (!id || !SCOPE_META[scope]) return false;
    return favoriteKeySet.has(getFavKey(scope, id));
  }

  let lastAuthorGroups = new Map();
  let currentFavModalScope = "all";
  let isFavDrawerOpen = false;
  let favDrawerCloseTimer = null;
  let favDrawerReturnFocusEl = null;

  const DEFAULT_REGION_GROUPS = [
    { id: "north-core", label: "北北基", cities: [{ city: "台北市", short: "台北" }, { city: "新北市", short: "新北" }, { city: "基隆市", short: "基隆" }] },
    { id: "taozhumiao", label: "桃竹苗", cities: [{ city: "桃園市", short: "桃園" }, { city: "新竹地區", short: "新竹" }, { city: "苗栗縣", short: "苗栗" }] },
    { id: "central", label: "中彰投", cities: [{ city: "台中市", short: "台中" }, { city: "彰化縣", short: "彰化" }, { city: "南投縣", short: "南投" }] },
    { id: "yunjianan", label: "雲嘉南", cities: [{ city: "雲林縣", short: "雲林" }, { city: "嘉義地區", short: "嘉義" }, { city: "台南市", short: "台南" }] },
    { id: "gaoping", label: "高屏", cities: [{ city: "高雄市", short: "高雄" }, { city: "屏東縣", short: "屏東" }] },
    { id: "east-islands", label: "宜花東離島", cities: [{ city: "宜蘭縣", short: "宜蘭" }, { city: "花蓮縣", short: "花蓮" }, { city: "台東縣", short: "台東" }, { city: "澎湖縣", short: "澎湖" }] },
  ];

  const REGION_GROUPS =
    Array.isArray(PAGE_CFG.regionGroups) && PAGE_CFG.regionGroups.length > 0
      ? PAGE_CFG.regionGroups
      : DEFAULT_REGION_GROUPS;

  const TAIWAN_CITY_DISTRICTS = {
    台北市: [
      "中正區", "大同區", "中山區", "松山區", "大安區", "萬華區",
      "信義區", "士林區", "北投區", "內湖區", "南港區", "文山區",
    ],
    新北市: [
      "萬里區", "金山區", "板橋區", "汐止區", "深坑區", "石碇區", "瑞芳區", "平溪區",
      "雙溪區", "貢寮區", "新店區", "坪林區", "烏來區", "永和區", "中和區", "土城區",
      "三峽區", "樹林區", "鶯歌區", "三重區", "新莊區", "泰山區", "林口區", "蘆洲區",
      "五股區", "八里區", "淡水區", "三芝區", "石門區",
      "雙和", "雙和區", "三重蘆洲", "五股八里", "東北角", "北海岸", "深石坪",
    ],
    基隆市: ["仁愛區", "信義區", "中正區", "中山區", "安樂區", "暖暖區", "七堵區"],
    桃園市: [
      "桃園區", "中壢區", "大溪區", "楊梅區", "蘆竹區", "大園區", "龜山區",
      "八德區", "龍潭區", "平鎮區", "新屋區", "觀音區", "復興區",
    ],
    新竹地區: [
      "東區", "北區", "香山區", "竹北市", "湖口鄉", "新豐鄉", "新埔鎮", "關西鎮",
      "芎林鄉", "寶山鄉", "竹東鎮", "五峰鄉", "橫山鄉", "尖石鄉", "北埔鄉", "峨眉鄉",
    ],
    苗栗縣: [
      "苗栗市", "頭份市", "竹南鎮", "後龍鎮", "通霄鎮", "苑裡鎮", "卓蘭鎮", "造橋鄉",
      "西湖鄉", "頭屋鄉", "公館鄉", "銅鑼鄉", "三義鄉", "大湖鄉", "獅潭鄉", "三灣鄉",
      "南庄鄉", "泰安鄉",
    ],
    台中市: [
      "中區", "東區", "南區", "西區", "北區", "北屯區", "西屯區", "南屯區",
      "太平區", "大里區", "霧峰區", "烏日區", "豐原區", "后里區", "石岡區", "東勢區",
      "和平區", "新社區", "潭子區", "大雅區", "神岡區", "大肚區", "沙鹿區", "龍井區",
      "梧棲區", "清水區", "大甲區", "外埔區", "大安區",
    ],
    彰化縣: [
      "彰化市", "員林市", "和美鎮", "鹿港鎮", "溪湖鎮", "二林鎮", "田中鎮", "北斗鎮",
      "花壇鄉", "芬園鄉", "大村鄉", "永靖鄉", "伸港鄉", "線西鄉", "福興鄉", "秀水鄉",
      "埔心鄉", "埔鹽鄉", "大城鄉", "芳苑鄉", "竹塘鄉", "社頭鄉", "二水鄉", "田尾鄉",
      "埤頭鄉", "溪州鄉",
    ],
    南投縣: [
      "南投市", "埔里鎮", "草屯鎮", "竹山鎮", "集集鎮", "名間鄉", "鹿谷鄉",
      "中寮鄉", "魚池鄉", "國姓鄉", "水里鄉", "信義鄉", "仁愛鄉",
    ],
    雲林縣: [
      "斗六市", "斗南鎮", "虎尾鎮", "西螺鎮", "土庫鎮", "北港鎮", "古坑鄉", "大埤鄉",
      "莿桐鄉", "林內鄉", "二崙鄉", "崙背鄉", "麥寮鄉", "東勢鄉", "褒忠鄉", "台西鄉",
      "元長鄉", "四湖鄉", "口湖鄉", "水林鄉",
    ],
    嘉義地區: [
      "東區", "西區", "太保市", "朴子市", "布袋鎮", "大林鎮", "民雄鄉", "溪口鄉",
      "新港鄉", "六腳鄉", "東石鄉", "義竹鄉", "鹿草鄉", "水上鄉", "中埔鄉", "竹崎鄉",
      "梅山鄉", "番路鄉", "大埔鄉", "阿里山鄉",
    ],
    台南市: [
      "中西區", "東區", "南區", "北區", "安平區", "安南區", "永康區", "歸仁區",
      "新化區", "左鎮區", "玉井區", "楠西區", "南化區", "仁德區", "關廟區", "龍崎區",
      "官田區", "麻豆區", "佳里區", "西港區", "七股區", "將軍區", "學甲區", "北門區",
      "新營區", "後壁區", "白河區", "東山區", "六甲區", "下營區", "柳營區", "鹽水區",
      "善化區", "大內區", "山上區", "新市區", "安定區",
    ],
    高雄市: [
      "楠梓區", "左營區", "鼓山區", "三民區", "鹽埕區", "前金區", "新興區", "苓雅區",
      "前鎮區", "旗津區", "小港區", "鳳山區", "大寮區", "鳥松區", "林園區", "仁武區",
      "大樹區", "大社區", "岡山區", "路竹區", "橋頭區", "梓官區", "彌陀區", "永安區",
      "燕巢區", "田寮區", "阿蓮區", "茄萣區", "湖內區", "旗山區", "美濃區", "內門區",
      "杉林區", "甲仙區", "六龜區", "茂林區", "桃源區", "那瑪夏區",
    ],
    屏東縣: [
      "屏東市", "潮州鎮", "東港鎮", "恆春鎮", "萬丹鄉", "長治鄉", "麟洛鄉", "九如鄉",
      "里港鄉", "鹽埔鄉", "高樹鄉", "萬巒鄉", "內埔鄉", "竹田鄉", "新埤鄉", "枋寮鄉",
      "新園鄉", "崁頂鄉", "林邊鄉", "南州鄉", "佳冬鄉", "琉球鄉", "車城鄉", "滿州鄉",
      "枋山鄉", "三地門鄉", "霧台鄉", "瑪家鄉", "泰武鄉", "來義鄉", "春日鄉", "獅子鄉",
      "牡丹鄉",
    ],
    宜蘭縣: [
      "宜蘭市", "羅東鎮", "蘇澳鎮", "頭城鎮", "礁溪鄉", "壯圍鄉", "員山鄉",
      "冬山鄉", "五結鄉", "三星鄉", "大同鄉", "南澳鄉",
    ],
    花蓮縣: [
      "花蓮市", "鳳林鎮", "玉里鎮", "新城鄉", "吉安鄉", "壽豐鄉", "光復鄉",
      "豐濱鄉", "瑞穗鄉", "富里鄉", "秀林鄉", "萬榮鄉", "卓溪鄉",
    ],
    台東縣: [
      "台東市", "成功鎮", "關山鎮", "卑南鄉", "鹿野鄉", "池上鄉", "東河鄉", "長濱鄉",
      "太麻里鄉", "大武鄉", "綠島鄉", "海端鄉", "延平鄉", "金峰鄉", "達仁鄉", "蘭嶼鄉",
    ],
    澎湖縣: ["馬公市", "湖西鄉", "白沙鄉", "西嶼鄉", "望安鄉", "七美鄉"],
  };

  const DISTRICT_TO_CITIES = new Map();
  for (const [city, distList] of Object.entries(TAIWAN_CITY_DISTRICTS)) {
    for (const d of distList) {
      if (!DISTRICT_TO_CITIES.has(d)) DISTRICT_TO_CITIES.set(d, new Set());
      DISTRICT_TO_CITIES.get(d).add(city);
    }
  }

  const CITY_SHORT = {};
  const SHORT_TO_CITY = {};
  const CITY_ORDER = [];
  const REGION_BY_ID = {};
  const REGION_BY_CITY = {};

  for (const grp of REGION_GROUPS) {
    REGION_BY_ID[grp.id] = grp;
    for (const entry of grp.cities || []) {
      if (!entry || !entry.city) continue;
      const short = entry.short || entry.city;
      CITY_SHORT[entry.city] = short;
      SHORT_TO_CITY[short] = entry.city;
      SHORT_TO_CITY[entry.city] = entry.city;
      CITY_ORDER.push(entry.city);
      REGION_BY_CITY[entry.city] = grp.id;
    }
  }

  function normalizeCityName(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed || trimmed === "all") return null;
    if (SHORT_TO_CITY[trimmed]) return SHORT_TO_CITY[trimmed];
    if (getKnownCities().includes(trimmed)) return trimmed;
    return null;
  }

  function getKnownCities() {
    const set = new Set(Object.keys(CITY_SHORT));
    for (const b of BOARDS) {
      if (b && !b.isNationwide && b.city && b.city !== "全國") set.add(b.city);
    }
    return Array.from(set);
  }

  function getOrderedCities(iterable) {
    const list = Array.from(iterable || []);
    return list.sort((a, b) => {
      const ia = CITY_ORDER.indexOf(a);
      const ib = CITY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, "zh-Hant");
    });
  }

  let hasUrlLocationParam = false;

  const state = {
    search: "",
    intent: "all",
    source: "all",
    selectedCities: new Set(),
    selectedDistrictsByCity: new Map(), // city -> Set<district>
    includeShipping: false,
    includeOnline: false,
    expandedDistrictCity: null,
    openPanel: null, // null | "location" | "category" | "more"
    category: "全部",
    activeOnly: true,
    collapseAuthor: loadCollapseAuthorPref(),
    sort: "newest",
    view: "card",
    page: 1,
    perPage: 24,
  };

  let userChoseView = false;
  let lastTriggerEl = null;
  let toastTimer = null;

  // ---------- 工具函式 ----------

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHttpUrl(url) {
    if (typeof url !== "string") return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    return /^https?:\/\//i.test(trimmed) ? trimmed : null;
  }

  function formatSyncTime(raw) {
    const short = String(raw || "").split(/[（(]/)[0].trim();
    if (!short) return "剛更新";
    return short.endsWith("更新") ? short : `${short} 更新`;
  }

  function formatPlaceText(str) {
    return String(str ?? "")
      .replace(/股里[（(]五股八里[）)]/g, "五股八里")
      .replace(/股里/g, "五股八里");
  }

  function formatDistrictPillLabel(district) {
    const clean = formatPlaceText(district).trim();
    if (!clean) return "";
    return /^全/.test(clean) ? "未指定行政區" : clean;
  }

  function formatTransitLabel(station) {
    const s = String(station ?? "").trim();
    if (!s) return "";
    if (/^(?:捷運|台鐵|臺鐵|高鐵|輕軌|機捷)/.test(s) || /(?:車站|火車站|高鐵)/.test(s)) {
      return s.replace(/^臺鐵/, "台鐵");
    }
    return `捷運${s}`;
  }

  function hasAnyDistrictSelected(distMap = state.selectedDistrictsByCity) {
    if (!distMap) return false;
    for (const dSet of distMap.values()) {
      if (dSet && dSet.size > 0) return true;
    }
    return false;
  }

  function hasLocationSelection(
    selCities = state.selectedCities,
    selDistMap = state.selectedDistrictsByCity
  ) {
    return (selCities && selCities.size > 0) || hasAnyDistrictSelected(selDistMap);
  }

  function isStaticSeoSubpage() {
    return Boolean(PAGE_CFG.defaultCity || PAGE_CFG.defaultCategory || PAGE_CFG.defaultIntent);
  }

  function saveLocationPreference() {
    if (isStaticSeoSubpage()) return;
    try {
      let preservedOnline = Boolean(state.includeOnline);
      if (PAGE_CFG.scope === "trade") {
        preservedOnline = false;
        const rawPrev = localStorage.getItem(LOCATION_PREF_KEY);
        if (rawPrev) {
          const prev = JSON.parse(rawPrev);
          if (prev && typeof prev.online === "boolean") {
            preservedOnline = prev.online;
          }
        }
      }
      const districtsObj = {};
      for (const [city, dSet] of state.selectedDistrictsByCity.entries()) {
        if (dSet && dSet.size > 0) {
          districtsObj[city] = Array.from(dSet);
        }
      }
      const payload = {
        cities: Array.from(state.selectedCities),
        districts: districtsObj,
        ship: Boolean(state.includeShipping),
        online: preservedOnline,
      };
      localStorage.setItem(LOCATION_PREF_KEY, JSON.stringify(payload));
      localStorage.removeItem(LEGACY_CITY_STORAGE_KEY);
    } catch (_) {}
  }

  function isOnlineItem(item) {
    return Boolean(item && item.deliveryMode === "online");
  }

  function isShippingOnlyItem(item) {
    return Boolean(item && item.deliveryMode === "shipping_only");
  }

  function isPhysicalShippingItem(item) {
    return Boolean(
      item &&
        !isOnlineItem(item) &&
        (item.deliveryMode === "shipping_only" ||
          item.deliveryMode === "meetup_shipping" ||
          Boolean(item.shipping))
    );
  }

  function isNonMeetupItem(item) {
    return isOnlineItem(item) || isShippingOnlyItem(item);
  }

  function getItemCities(item) {
    if (!item) return [];
    if (Array.isArray(item.cities)) {
      return item.cities.filter((c) => c && c !== "全國");
    }
    const itemBoards = Array.isArray(item.boards) ? item.boards : [];
    const firstBoard = itemBoards[0] ? BOARD_BY_ID[itemBoards[0]] : null;
    if (firstBoard && !firstBoard.isNationwide && firstBoard.city && firstBoard.city !== "全國") {
      return [firstBoard.city];
    }
    return [];
  }

  function formatPriceDisplay(item) {
    if (item.intent === "free") return "免費贈送";
    const raw = String(item.priceDisplay ?? "").trim();
    if (raw) {
      return raw
        .replace(/(NT\$\s*|\$\s*)(\d{4,})(?!\d)/g, (_, prefix, digits) => {
          return `${prefix}${Number(digits).toLocaleString("en-US")}`;
        })
        .replace(/(^|[^\d,./:-])(\d{4,})(\s*元)/g, (_, before, digits, unit) => {
          return `${before}${Number(digits).toLocaleString("en-US")}${unit}`;
        })
        .replace(/^(\d{4,})$/, (digits) => Number(digits).toLocaleString("en-US"));
    }
    if (typeof item.price === "number" && Number.isFinite(item.price) && item.price > 0) {
      return `$${item.price.toLocaleString("en-US")}`;
    }
    return "依原文";
  }

  function getNonMeetupLabel(item) {
    if (isOnlineItem(item)) return "線上轉贈（無須面交）";
    if (isShippingOnlyItem(item)) return "僅寄送／店到店（無須面交）";
    return "";
  }

  function formatBoardLabels(boards, fallbackShort) {
    const rawList =
      Array.isArray(boards) && boards.length > 0
        ? boards
        : fallbackShort
        ? [fallbackShort]
        : [];
    const labels = [];
    const seen = new Set();
    for (const b of rawList) {
      const info = BOARD_BY_ID[b];
      let shortName = formatPlaceText(info ? info.short : fallbackShort || b).trim();
      if (!shortName) continue;
      if (!shortName.endsWith("板")) shortName += "板";
      if (!seen.has(shortName)) {
        seen.add(shortName);
        labels.push(shortName);
      }
    }
    return labels.join("、");
  }

  function formatDistrictAndSpots(districts, spotsText, sep = "｜") {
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
    const distJoined = formatted.join("、");
    return spots ? `${distJoined}${sep}${spots}` : distJoined;
  }

  function formatMeetupSpots(spots, sep = " ／ ") {
    if (!Array.isArray(spots) || spots.length === 0) return "";
    let hasDetailNote = false;
    const cleaned = [];
    const seen = new Set();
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

  function syncFilterUrl() {
    if (typeof window === "undefined" || !window.history || !window.history.replaceState) return;
    try {
      const url = new URL(window.location.href);
      const sp = url.searchParams;

      // 清除舊式與現有篩選參數再依目前狀態重建
      sp.delete("city");
      sp.delete("cities");
      sp.delete("district");
      sp.delete("districts");
      sp.delete("ship");
      sp.delete("online");
      sp.delete("q");
      sp.delete("intent");
      sp.delete("category");
      sp.delete("source");
      sp.delete("active");
      sp.delete("sort");
      sp.delete("page");
      sp.delete("per");

      const fullCities = getOrderedCities(state.selectedCities);
      const partialEntries = [];
      for (const city of getOrderedCities(state.selectedDistrictsByCity.keys())) {
        const dSet = state.selectedDistrictsByCity.get(city);
        if (dSet && dSet.size > 0) {
          partialEntries.push([city, Array.from(dSet)]);
        }
      }

      const isPageDefaultCityOnly =
        Boolean(PAGE_CFG.defaultCity) &&
        fullCities.length === 1 &&
        fullCities[0] === PAGE_CFG.defaultCity &&
        partialEntries.length === 0;

      if (!isPageDefaultCityOnly) {
        if (PAGE_CFG.defaultCity && fullCities.length === 0 && partialEntries.length === 0) {
          sp.set("cities", "all");
        } else if (fullCities.length === 0 && partialEntries.length === 1) {
          const [onlyCity, distList] = partialEntries[0];
          if (!PAGE_CFG.defaultCity || onlyCity !== PAGE_CFG.defaultCity) {
            sp.set("cities", CITY_SHORT[onlyCity] || onlyCity);
          }
          sp.set("district", distList.join(","));
        } else {
          if (fullCities.length > 0) {
            sp.set("cities", fullCities.map((c) => CITY_SHORT[c] || c).join(","));
          }
          if (partialEntries.length > 0) {
            const tokens = [];
            for (const [city, distList] of partialEntries) {
              const short = CITY_SHORT[city] || city;
              for (const d of distList) {
                tokens.push(`${short}:${d}`);
              }
            }
            if (tokens.length > 0) {
              sp.set("districts", tokens.join(","));
            }
          }
        }
      }

      if (state.includeShipping) sp.set("ship", "1");
      if (state.includeOnline) sp.set("online", "1");
      if (state.search.trim()) sp.set("q", state.search.trim());
      if (state.intent !== (PAGE_CFG.defaultIntent || "all")) sp.set("intent", state.intent);
      if (state.category !== (PAGE_CFG.defaultCategory || "全部")) sp.set("category", state.category);
      if (state.source !== "all") sp.set("source", state.source);
      if (!state.activeOnly) sp.set("active", "0");
      if (state.sort !== "newest") sp.set("sort", state.sort);
      if (state.page > 1) sp.set("page", String(state.page));
      if (state.perPage !== 24) sp.set("per", String(state.perPage));

      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      const curUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== curUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    } catch (_) {}
  }

  function syncPaginationUrl() {
    syncFilterUrl();
  }

  function resetToFirstPage() {
    state.page = 1;
    syncFilterUrl();
  }

  function scrollToItemsTop() {
    const mainArea = document.querySelector(".market-main-area") || document.getElementById("items-container");
    if (!mainArea) return;
    const topbar = document.querySelector(".sr-topbar");
    const bar = document.getElementById("market-filter-bar");
    const offset =
      (topbar && window.innerWidth > 768 ? topbar.offsetHeight : 0) +
      (bar ? bar.offsetHeight : 48) +
      8;
    const top = Math.max(0, mainArea.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, behavior: "smooth" });
  }

  function isItemActiveStatus(it) {
    return Boolean(it && (it.status === "available" || it.status === "pending" || !it.status));
  }

  function getPostSiblings(postId, { activeOnly = false } = {}) {
    const list = (ITEMS_BY_POST_ID.get(postId) || []).filter((it) => !isAuthorBlocked(it.author));
    if (!activeOnly) return list;
    return list.filter(isItemActiveStatus);
  }

  function districtBelongsToCity(rawDistrict, city, itemCities) {
    if (!Array.isArray(itemCities) || itemCities.length <= 1) return true;
    const norm = formatPlaceText(rawDistrict).trim().replace(/^臺/, "台");
    if (!norm) return false;
    const owners = DISTRICT_TO_CITIES.get(norm);
    if (owners) return owners.has(city);
    if (/^全/.test(norm)) {
      const short = CITY_SHORT[city] || city.slice(0, 2);
      return Boolean(short && norm.includes(short));
    }
    return false;
  }

  function renderSiblingStatusBadge(item) {
    if (!item) return "";
    if (item.status === "closed") {
      const label =
        item.intent === "free" ? "已贈出" : item.intent === "swap" ? "已換出" : "已售出";
      return `<span class="list-status-pill is-closed">${label}</span>`;
    }
    if (item.status === "pending") {
      return `<span class="list-status-pill is-pending">洽談中</span>`;
    }
    return "";
  }

  function showToast(msg, opts = {}) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.innerHTML = "";
    const textSpan = document.createElement("span");
    textSpan.textContent = String(msg ?? "");
    el.appendChild(textSpan);
    if (opts && typeof opts.actionLabel === "string" && typeof opts.onAction === "function") {
      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "toast-action-btn";
      actionBtn.textContent = opts.actionLabel;
      actionBtn.addEventListener("click", () => {
        clearTimeout(toastTimer);
        el.classList.add("hidden");
        opts.onAction();
      });
      el.appendChild(actionBtn);
    }
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    const duration = typeof opts.duration === "number" ? opts.duration : 2400;
    toastTimer = setTimeout(() => el.classList.add("hidden"), duration);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已複製 ${label}：${text}`);
    } catch (_) {
      showToast(`${label}：${text}`);
    }
  }

  // ---------- 篩選與排序 ----------

  function matchesLocation(item, selCities, selDistMap) {
    const itemCities = getItemCities(item);
    for (const c of itemCities) {
      if (selCities.has(c)) return true;
    }
    if (selDistMap && selDistMap.size > 0) {
      const itemDistricts = Array.isArray(item.districts) ? item.districts : [];
      for (const [city, dSet] of selDistMap.entries()) {
        if (!dSet || dSet.size === 0) continue;
        if (!itemCities.includes(city)) continue;
        if (itemDistricts.some((d) => dSet.has(d) && districtBelongsToCity(d, city, itemCities))) {
          return true;
        }
      }
    }
    return false;
  }

  function matchesDelivery(item, incShip, incOnline) {
    if (incShip && isPhysicalShippingItem(item)) return true;
    if (incOnline && isOnlineItem(item)) return true;
    return false;
  }

  function matchesBaseFilters(item, overrides = {}) {
    const intent = overrides.intent ?? state.intent;
    const source = overrides.source ?? state.source;
    const category = overrides.category ?? state.category;
    const selCities = overrides.selectedCities ?? state.selectedCities;
    const selDistMap = overrides.selectedDistrictsByCity ?? state.selectedDistrictsByCity;
    const incShip = overrides.includeShipping ?? state.includeShipping;
    const incOnline = overrides.includeOnline ?? state.includeOnline;
    const ignoreLocAndDelivery = Boolean(overrides.ignoreLocationAndDelivery);

    if (isAuthorBlocked(item.author)) return false;
    if (state.activeOnly && item.status && item.status !== "available" && item.status !== "pending") {
      return false;
    }

    if (intent !== "all" && item.intent !== intent) return false;
    if (source !== "all" && item.sourceType !== source) return false;
    if (category !== "全部" && item.category !== category) return false;

    if (!ignoreLocAndDelivery) {
      const hasLoc = hasLocationSelection(selCities, selDistMap);
      const hasDelivery = Boolean(incShip || incOnline);
      if (hasLoc && hasDelivery) {
        if (!matchesLocation(item, selCities, selDistMap) && !matchesDelivery(item, incShip, incOnline)) {
          return false;
        }
      } else if (!hasLoc && hasDelivery) {
        if (!matchesDelivery(item, incShip, incOnline)) return false;
      } else if (hasLoc && !hasDelivery) {
        if (!matchesLocation(item, selCities, selDistMap)) return false;
      }
    }

    const q = state.search.trim().toLowerCase();
    if (q) {
      const post = POSTS[item.postId];
      const deliverySearchText = isOnlineItem(item)
        ? "線上轉贈 線上票券 無須面交"
        : isShippingOnlyItem(item)
        ? "僅寄送 純寄送 店到店 無須面交"
        : "";
      const haystack = [
        item.title,
        item.summary,
        item.category,
        item.condition,
        deliverySearchText,
        (item.cities || []).join(" "),
        (item.meetupSpots || []).join(" "),
        (item.mrtStations || []).join(" "),
        item.meetupTime || "",
        item.pickupConstraints || "",
        item.author,
        (item.districts || []).join(" "),
        (Array.isArray(item.boards) ? item.boards : []).join(" "),
        (item.tags || []).join(" "),
        item.pushRaw || "",
        post ? post.title : "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  }

  function getFilteredItems() {
    const list = ITEMS.filter((item) => matchesBaseFilters(item));

    list.sort((a, b) => {
      const tsDiff = (b.postedTs || 0) - (a.postedTs || 0);
      if (state.sort === "newest") return tsDiff;

      if (state.sort === "free-first") {
        const order = { free: 0, swap: 1, sell: 2 };
        if (order[a.intent] !== order[b.intent]) return order[a.intent] - order[b.intent];
        return tsDiff;
      }

      if (state.sort === "price-asc") {
        const pa = a.price == null ? Number.MAX_SAFE_INTEGER : a.price;
        const pb = b.price == null ? Number.MAX_SAFE_INTEGER : b.price;
        if (pa !== pb) return pa - pb;
        return tsDiff;
      }

      if (state.sort === "price-desc") {
        const pa = a.price == null ? -1 : a.price;
        const pb = b.price == null ? -1 : b.price;
        if (pa !== pb) return pb - pa;
        return tsDiff;
      }

      return 0;
    });

    return list;
  }

  function isLocationAtDefault() {
    if (PAGE_CFG.defaultCity) {
      return (
        state.selectedCities.size === 1 &&
        state.selectedCities.has(PAGE_CFG.defaultCity) &&
        !hasAnyDistrictSelected()
      );
    }
    return !hasLocationSelection();
  }

  function hasCustomFilters() {
    return (
      state.search.trim() !== "" ||
      state.intent !== (PAGE_CFG.defaultIntent || "all") ||
      state.source !== "all" ||
      !isLocationAtDefault() ||
      state.category !== (PAGE_CFG.defaultCategory || "全部") ||
      !state.activeOnly ||
      state.includeShipping ||
      state.includeOnline ||
      !state.collapseAuthor ||
      state.sort !== "newest"
    );
  }

  function isAuthorCollapseEffective() {
    return Boolean(state.collapseAuthor && state.search.trim() === "" && state.sort === "newest");
  }

  function isAuthorCollapseAutoPaused() {
    return Boolean(
      state.collapseAuthor && (state.search.trim() !== "" || state.sort !== "newest")
    );
  }

  function isNumericPrice(item) {
    if (!item) return false;
    if (typeof item.price === "number" && Number.isFinite(item.price) && item.price > 0) {
      return true;
    }
    return /\d/.test(String(item.priceDisplay ?? ""));
  }

  function computeGroupScopeLabel(groupItems) {
    const uniqueBoards = new Set();
    const uniquePosts = new Set();
    for (const it of groupItems || []) {
      if (it && it.postId) uniquePosts.add(it.postId);
      if (it && Array.isArray(it.boards) && it.boards.length > 0) {
        for (const b of it.boards) {
          if (b) uniqueBoards.add(b);
        }
      } else if (it && it.postId) {
        const boardPrefix = String(it.postId).split("-")[0];
        if (boardPrefix) uniqueBoards.add(boardPrefix);
      }
    }
    if (uniqueBoards.size > 1) return `跨 ${uniqueBoards.size} 板`;
    if (uniquePosts.size > 1) return `${uniquePosts.size} 篇`;
    return "同篇";
  }

  function collapseItemsByAuthor(items) {
    const entries = [];
    const groupsByAuthor = new Map();
    const repByAuthor = new Map();
    for (const item of items) {
      const norm = normalizeAuthorId(item.author);
      if (!norm) {
        entries.push({ item, otherCount: 0, authorNorm: "", groupScopeLabel: "同篇" });
        continue;
      }
      if (!repByAuthor.has(norm)) {
        const entry = { item, otherCount: 0, authorNorm: norm, groupScopeLabel: "同篇" };
        repByAuthor.set(norm, entry);
        groupsByAuthor.set(norm, [item]);
        entries.push(entry);
      } else {
        groupsByAuthor.get(norm).push(item);
        repByAuthor.get(norm).otherCount += 1;
      }
    }
    for (const [norm, entry] of repByAuthor.entries()) {
      entry.groupScopeLabel = computeGroupScopeLabel(groupsByAuthor.get(norm) || []);
    }
    return { entries, groupsByAuthor };
  }

  function renderBlockedAuthorsUI() {
    const countEl = document.getElementById("blocked-authors-count");
    const clearBtn = document.getElementById("blocked-authors-clear-btn");
    const listEl = document.getElementById("blocked-authors-list");
    if (countEl) countEl.textContent = `${blockedAuthors.length} / ${MAX_BLOCKED_AUTHORS}`;
    if (clearBtn) clearBtn.classList.toggle("hidden", blockedAuthors.length === 0);
    if (!listEl) return;
    if (blockedAuthors.length === 0) {
      listEl.innerHTML = `<div class="blocked-empty-hint">目前沒有封鎖名單</div>`;
      return;
    }
    listEl.innerHTML = blockedAuthors
      .map(
        (id) =>
          `<span class="blocked-author-chip">` +
          `<span class="mono">${escapeHtml(id)}</span>` +
          `<button type="button" class="blocked-chip-remove" data-unblock-author="${escapeHtml(
            id
          )}" aria-label="解除封鎖 ${escapeHtml(id)}">✕</button>` +
          `</span>`
      )
      .join("");
  }

  function blockAuthors(rawList, { showUndoToast = false } = {}) {
    const candidates = Array.isArray(rawList) ? rawList : [rawList];
    let added = [];
    let reachedCap = false;
    let lastDisplay = "";
    for (const raw of candidates) {
      const display = String(raw ?? "").trim();
      const norm = normalizeAuthorId(display);
      if (!norm || blockedAuthorsSet.has(norm)) continue;
      if (blockedAuthors.length >= MAX_BLOCKED_AUTHORS) {
        reachedCap = true;
        break;
      }
      blockedAuthors.unshift(norm);
      blockedAuthorsSet.add(norm);
      added.push(norm);
      lastDisplay = display || norm;
    }
    if (added.length === 0) {
      if (reachedCap) showToast(`封鎖名單已達上限（${MAX_BLOCKED_AUTHORS} 人）`);
      return false;
    }
    saveBlockedAuthors();
    renderBlockedAuthorsUI();
    updateHeaderStats();
    renderAll();
    if (showUndoToast && added.length === 1) {
      const targetNorm = added[0];
      showToast(`已封鎖 ${lastDisplay}（隱藏其全部物件）`, {
        actionLabel: "復原",
        duration: 5000,
        onAction: () => unblockAuthor(targetNorm),
      });
    } else if (reachedCap) {
      showToast(`已新增 ${added.length} 筆，已達上限 ${MAX_BLOCKED_AUTHORS} 人`);
    } else {
      showToast(`已封鎖 ${added.length} 位賣家 ID`);
    }
    return true;
  }

  function unblockAuthor(raw) {
    const norm = normalizeAuthorId(raw);
    if (!norm || !blockedAuthorsSet.has(norm)) return false;
    blockedAuthors = blockedAuthors.filter((id) => id !== norm);
    blockedAuthorsSet = new Set(blockedAuthors);
    saveBlockedAuthors();
    renderBlockedAuthorsUI();
    updateHeaderStats();
    renderAll();
    showToast(`已解除封鎖 ${norm}`);
    return true;
  }

  function clearBlockedAuthors() {
    if (blockedAuthors.length === 0) return;
    blockedAuthors = [];
    blockedAuthorsSet = new Set();
    saveBlockedAuthors();
    renderBlockedAuthorsUI();
    updateHeaderStats();
    renderAll();
    showToast("已清空封鎖賣家名單");
  }

  function buildFavoriteSnapshot(item) {
    const post = POSTS[item.postId];
    return {
      id: String(item.id || ""),
      postId: String(item.postId || ""),
      scope: PAGE_CFG.scope,
      title: String(item.title || ""),
      priceDisplay: formatPriceDisplay(item),
      cities: getItemCities(item),
      author: String(item.author || ""),
      postedShort: String(item.postedShort || item.postedAt || ""),
      pttUrl: safeHttpUrl(post && post.pttUrl) || "",
      thumb:
        (Array.isArray(item.images) && item.images.map(safeHttpUrl).find(Boolean)) || "",
      savedAt: Date.now(),
    };
  }

  function findLiveItemForFavorite(fav) {
    if (!fav || fav.scope !== PAGE_CFG.scope || !hasLoadedLiveData) return null;
    if (fav.id && ITEMS_BY_ID.has(fav.id)) return ITEMS_BY_ID.get(fav.id);
    if (fav.postId && ITEMS_BY_POST_ID.has(fav.postId)) {
      return (
        (ITEMS_BY_POST_ID.get(fav.postId) || []).find((it) => it && it.title === fav.title) || null
      );
    }
    return null;
  }

  function reconcileFavoritesWithLiveData() {
    if (!hasLoadedLiveData || favorites.length === 0) return;
    let changed = false;
    for (let i = 0; i < favorites.length; i += 1) {
      const fav = favorites[i];
      const live = findLiveItemForFavorite(fav);
      if (!live) continue;
      const nextPrice = formatPriceDisplay(live);
      const nextThumb =
        (Array.isArray(live.images) && live.images.map(safeHttpUrl).find(Boolean)) || "";
      const nextUrl = safeHttpUrl(POSTS[live.postId]?.pttUrl) || "";
      const nextCities = getItemCities(live);
      if (
        fav.priceDisplay !== nextPrice ||
        (nextThumb && fav.thumb !== nextThumb) ||
        (nextUrl && fav.pttUrl !== nextUrl) ||
        fav.cities.join(",") !== nextCities.join(",")
      ) {
        favorites[i] = {
          ...fav,
          priceDisplay: nextPrice,
          thumb: nextThumb || fav.thumb,
          pttUrl: nextUrl || fav.pttUrl,
          cities: nextCities.length > 0 ? nextCities : fav.cities,
        };
        changed = true;
      }
    }
    if (changed) saveFavorites();
  }

  function syncFavoritesHeaderBadge() {
    const badge = document.getElementById("favorites-count-badge");
    const openBtn = document.getElementById("favorites-open-btn");
    if (openBtn) {
      openBtn.classList.toggle("has-favorites", favorites.length > 0);
    }
    if (!badge) return;
    badge.textContent = String(favorites.length);
    badge.classList.toggle("hidden", favorites.length === 0);
  }

  function syncFavoriteButtonsInDom(itemId, scope = PAGE_CFG.scope) {
    if (scope !== PAGE_CFG.scope) return;
    const faved = isItemFavorited(itemId, scope);
    document.querySelectorAll(`[data-fav-toggle="${CSS.escape(itemId)}"]`).forEach((btn) => {
      btn.classList.toggle("is-favorited", faved);
      btn.setAttribute("aria-pressed", String(faved));
      btn.setAttribute("aria-label", faved ? "取消收藏" : "加入收藏");
      btn.title = faved ? "取消收藏" : "加入收藏";
      if (btn.classList.contains("fav-modal-btn")) {
        btn.textContent = faved ? "★ 已加入收藏" : "⭐ 加入收藏";
      } else if (btn.classList.contains("fav-pill-btn")) {
        const starEl = btn.querySelector(".fav-btn-star");
        const labelEl = btn.querySelector(".fav-btn-label");
        if (starEl) starEl.textContent = faved ? "★" : "☆";
        if (labelEl) labelEl.textContent = faved ? "已收藏" : "收藏";
        if (!starEl && !labelEl) btn.textContent = faved ? "★" : "☆";
      } else {
        btn.textContent = faved ? "★" : "☆";
      }
    });
  }

  function toggleFavoriteByItem(item) {
    if (!item || !item.id || !SCOPE_META[PAGE_CFG.scope]) return false;
    const key = getFavKey(PAGE_CFG.scope, item.id);
    if (favoriteKeySet.has(key)) {
      favorites = favorites.filter((f) => getFavKey(f.scope, f.id) !== key);
      favoriteKeySet.delete(key);
      saveFavorites();
      syncFavoritesHeaderBadge();
      syncFavoriteButtonsInDom(item.id, PAGE_CFG.scope);
      showToast("已取消收藏");
      return false;
    }
    const snap = buildFavoriteSnapshot(item);
    favorites.unshift(snap);
    if (favorites.length > MAX_FAVORITES) {
      favorites = favorites.slice(0, MAX_FAVORITES);
    }
    favoriteKeySet = new Set(favorites.map((f) => getFavKey(f.scope, f.id)));
    saveFavorites();
    syncFavoritesHeaderBadge();
    syncFavoriteButtonsInDom(item.id, PAGE_CFG.scope);
    showToast("已加入收藏清單");
    return true;
  }

  function removeFavorite(scope, id) {
    const key = getFavKey(scope, id);
    if (!favoriteKeySet.has(key)) return;
    favorites = favorites.filter((f) => getFavKey(f.scope, f.id) !== key);
    favoriteKeySet.delete(key);
    saveFavorites();
    syncFavoritesHeaderBadge();
    syncFavoriteButtonsInDom(id, scope);
  }

  function clearOfflineFavoritesInScope() {
    if (!hasLoadedLiveData) return 0;
    const before = favorites.length;
    favorites = favorites.filter((fav) => {
      if (fav.scope !== PAGE_CFG.scope) return true;
      return Boolean(findLiveItemForFavorite(fav));
    });
    const removed = before - favorites.length;
    if (removed > 0) {
      favoriteKeySet = new Set(favorites.map((f) => getFavKey(f.scope, f.id)));
      saveFavorites();
      syncFavoritesHeaderBadge();
    }
    return removed;
  }

  function renderFavToggleBtnHtml(itemId, extraCls = "", { compact = false } = {}) {
    const faved = isItemFavorited(itemId, PAGE_CFG.scope);
    if (compact) {
      return `<button type="button" class="fav-icon-btn ${faved ? "is-favorited" : ""} ${extraCls}" data-fav-toggle="${escapeHtml(
        itemId
      )}" aria-pressed="${faved ? "true" : "false"}" aria-label="${
        faved ? "取消收藏" : "加入收藏"
      }" title="${faved ? "取消收藏" : "加入收藏"}">${faved ? "★" : "☆"}</button>`;
    }
    return `<button type="button" class="fav-icon-btn fav-pill-btn ${faved ? "is-favorited" : ""} ${extraCls}" data-fav-toggle="${escapeHtml(
      itemId
    )}" aria-pressed="${faved ? "true" : "false"}" aria-label="${
      faved ? "取消收藏" : "加入收藏"
    }" title="${faved ? "取消收藏" : "加入收藏"}"><span class="fav-btn-star" aria-hidden="true">${
      faved ? "★" : "☆"
    }</span><span class="fav-btn-label">${faved ? "已收藏" : "收藏"}</span></button>`;
  }

  // ---------- 渲染篩選器與面板 ----------

  function computeLocationCounts() {
    const cityCounts = {};
    const regionCounts = {};
    const districtCountsByCity = {};

    for (const it of ITEMS) {
      if (!matchesBaseFilters(it, { ignoreLocationAndDelivery: true })) continue;
      const itemCities = getItemCities(it);
      const seenCities = new Set();
      const seenRegions = new Set();
      const itemDistricts = Array.isArray(it.districts) ? it.districts : [];

      for (const c of itemCities) {
        if (!c || seenCities.has(c)) continue;
        seenCities.add(c);
        cityCounts[c] = (cityCounts[c] || 0) + 1;

        const rId = REGION_BY_CITY[c];
        if (rId && !seenRegions.has(rId)) {
          seenRegions.add(rId);
          regionCounts[rId] = (regionCounts[rId] || 0) + 1;
        }

        if (!districtCountsByCity[c]) districtCountsByCity[c] = new Map();
        const dMap = districtCountsByCity[c];
        const seenD = new Set();
        for (const rawD of itemDistricts) {
          const d = String(rawD || "").trim();
          if (!d || seenD.has(d)) continue;
          if (!districtBelongsToCity(d, c, itemCities)) continue;
          seenD.add(d);
          dMap.set(d, (dMap.get(d) || 0) + 1);
        }
      }
    }

    return { cityCounts, regionCounts, districtCountsByCity };
  }

  function getCityDistrictEntries(city, districtCountsByCity) {
    const rawMap = districtCountsByCity[city] || new Map();
    const selSet = state.selectedDistrictsByCity.get(city);
    const merged = new Map(rawMap);
    if (selSet) {
      for (const d of selSet) {
        if (!merged.has(d)) merged.set(d, 0);
      }
    }

    const concrete = [];
    const unspecified = [];
    for (const [district, count] of merged.entries()) {
      const selected = Boolean(selSet && selSet.has(district));
      if (count <= 0 && !selected) continue;
      if (/^全/.test(district)) unspecified.push({ district, count, selected });
      else concrete.push({ district, count, selected });
    }

    concrete.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.district.localeCompare(b.district, "zh-Hant");
    });
    unspecified.sort((a, b) => b.count - a.count);

    return { concrete, unspecified, entries: [...concrete, ...unspecified] };
  }

  function isCityExpandable(city, districtCountsByCity) {
    const { concrete, entries } = getCityDistrictEntries(city, districtCountsByCity);
    const selSize = state.selectedDistrictsByCity.get(city)?.size || 0;
    return concrete.length > 0 || entries.length >= 2 || selSize > 0;
  }

  function getRegionCheckState(grp) {
    const cities = (grp.cities || []).map((c) => c.city);
    if (cities.length === 0) return "none";
    let fullCount = 0;
    let partialCount = 0;
    for (const c of cities) {
      if (state.selectedCities.has(c)) {
        fullCount += 1;
      } else if ((state.selectedDistrictsByCity.get(c)?.size || 0) > 0) {
        partialCount += 1;
      }
    }
    if (fullCount === cities.length) return "all";
    if (fullCount > 0 || partialCount > 0) return "partial";
    return "none";
  }

  function formatLocationPillLabel() {
    const fullCount = state.selectedCities.size;
    const hasPartial = hasAnyDistrictSelected();

    if (fullCount === 0 && !hasPartial) {
      return "📍 全部地區";
    }

    if (!hasPartial) {
      for (const grp of REGION_GROUPS) {
        const grpCities = (grp.cities || []).map((c) => c.city);
        if (
          grpCities.length > 0 &&
          fullCount === grpCities.length &&
          grpCities.every((c) => state.selectedCities.has(c))
        ) {
          return `📍 ${grp.label}`;
        }
      }
    }

    const touchedCities = new Set(state.selectedCities);
    for (const [city, dSet] of state.selectedDistrictsByCity.entries()) {
      if (dSet && dSet.size > 0) touchedCities.add(city);
    }
    const ordered = getOrderedCities(touchedCities);

    const tokens = ordered.map((city) => {
      const short = CITY_SHORT[city] || city;
      if (state.selectedCities.has(city)) return short;
      const dSet = state.selectedDistrictsByCity.get(city);
      const count = dSet ? dSet.size : 0;
      if (count === 1 && ordered.length === 1) {
        const onlyDist = Array.from(dSet)[0];
        return `${short} ${formatDistrictPillLabel(onlyDist)}`;
      }
      return `${short}(${count}區)`;
    });

    if (tokens.length <= 2) {
      return `📍 ${tokens.join("、")}`;
    }
    return `📍 ${tokens[0]}、${tokens[1]} +${tokens.length - 2}`;
  }

  function formatLocationSummaryText() {
    const tokens = [];
    const consumedCities = new Set();

    for (const grp of REGION_GROUPS) {
      const grpCities = (grp.cities || []).map((c) => c.city);
      if (
        grpCities.length > 0 &&
        grpCities.every(
          (c) => state.selectedCities.has(c) && !(state.selectedDistrictsByCity.get(c)?.size > 0)
        )
      ) {
        tokens.push({ type: "region", label: grp.label });
        for (const c of grpCities) consumedCities.add(c);
      }
    }

    const remainingTouched = new Set();
    for (const c of state.selectedCities) {
      if (!consumedCities.has(c)) remainingTouched.add(c);
    }
    for (const [c, dSet] of state.selectedDistrictsByCity.entries()) {
      if (!consumedCities.has(c) && dSet && dSet.size > 0) remainingTouched.add(c);
    }

    const orderedRemaining = getOrderedCities(remainingTouched);
    const isSinglePartialOnly =
      tokens.length === 0 && orderedRemaining.length === 1 && !state.selectedCities.has(orderedRemaining[0]);

    for (const city of orderedRemaining) {
      const short = CITY_SHORT[city] || city;
      if (state.selectedCities.has(city)) {
        tokens.push({ type: "city", label: short });
        continue;
      }
      const dSet = state.selectedDistrictsByCity.get(city);
      const distList = dSet ? Array.from(dSet) : [];
      if (distList.length === 1) {
        tokens.push({
          type: "district",
          label: `${short} ${formatDistrictPillLabel(distList[0])}`,
        });
      } else if (distList.length === 2 && isSinglePartialOnly) {
        tokens.push({
          type: "district",
          label: `${short} ${distList.map(formatDistrictPillLabel).join("、")}`,
        });
      } else {
        tokens.push({ type: "district", label: `${short}(${distList.length}區)` });
      }
    }

    return tokens.map((t) => t.label).join("、");
  }

  function buildMobileFilterSummaryParts() {
    const parts = [];
    const hasLoc = hasLocationSelection();

    if (!isLocationAtDefault()) {
      parts.push(hasLoc ? formatLocationSummaryText() : "全部地區");
    }
    if (state.includeShipping) {
      parts.push(hasLoc ? "含可寄送" : "可寄送");
    }
    if (state.includeOnline) {
      const baseWord =
        PAGE_CFG.scope === "give"
          ? "線上轉贈"
          : PAGE_CFG.scope === "swap"
          ? "線上交換"
          : "線上票券";
      parts.push(hasLoc ? `含${baseWord}` : baseWord);
    }
    if (PAGE_CFG.scope === "all" && state.intent !== (PAGE_CFG.defaultIntent || "all")) {
      parts.push(state.intent === "all" ? "全部類型" : INTENT_META[state.intent]?.label || state.intent);
    }
    if (state.category !== (PAGE_CFG.defaultCategory || "全部")) {
      parts.push(state.category === "全部" ? "全部分類" : `分類：${state.category}`);
    }
    if (state.source !== "all") {
      parts.push(state.source === "article" ? "僅獨立文章" : "僅置底集中串");
    }
    if (!state.activeOnly) {
      parts.push(
        PAGE_CFG.scope === "give"
          ? "含已贈出"
          : PAGE_CFG.scope === "swap"
          ? "含已換出"
          : "含已售出"
      );
    }
    if (!state.collapseAuthor) {
      parts.push("未摺疊同賣家");
    }
    if (PAGE_CFG.scope === "trade" && state.sort !== "newest") {
      if (state.sort === "price-asc") parts.push("價格由低到高");
      else if (state.sort === "price-desc") parts.push("價格由高到低");
    }

    return parts;
  }

  function renderMobileFilterBarUI() {
    const openBtn = document.getElementById("mobile-filter-open-btn");
    const badgeEl = document.getElementById("mobile-filter-badge");
    const summaryEl = document.getElementById("mobile-filter-summary");
    const summaryTextEl = document.getElementById("mobile-filter-summary-text");
    const drawerResetBtn = document.getElementById("mobile-drawer-reset-btn");

    const parts = buildMobileFilterSummaryParts();
    const count = parts.length;

    if (badgeEl) {
      badgeEl.textContent = String(count);
      badgeEl.classList.toggle("hidden", count === 0);
    }
    if (openBtn) {
      openBtn.classList.toggle("has-active-filters", count > 0);
    }
    if (summaryEl && summaryTextEl) {
      const joined = parts.join(" · ");
      summaryTextEl.textContent = joined;
      summaryTextEl.title = joined ? `${joined}（點擊調整篩選條件）` : "點擊調整篩選條件";
      summaryEl.classList.toggle("hidden", count === 0);
    }
    if (drawerResetBtn) {
      drawerResetBtn.disabled = !hasCustomFilters();
    }
  }

  function renderFilterBarUI() {
    const locBtn = document.getElementById("location-filter-btn");
    const locLabel = document.getElementById("location-filter-label");
    const shipBtn = document.getElementById("shipping-filter-btn");
    const onlineBtn = document.getElementById("online-filter-btn");
    const catBtn = document.getElementById("category-filter-btn");
    const catLabel = document.getElementById("category-filter-label");
    const moreBtn = document.getElementById("more-filter-btn");
    const moreBadge = document.getElementById("more-filter-badge");
    const resetBtn = document.getElementById("reset-filters-btn");

    const hasLoc = hasLocationSelection();
    if (locLabel) locLabel.textContent = formatLocationPillLabel();
    if (locBtn) locBtn.classList.toggle("is-active", hasLoc);

    if (shipBtn) {
      shipBtn.textContent = hasLoc ? "📦 含可寄送" : "📦 可寄送";
      shipBtn.classList.toggle("is-active", Boolean(state.includeShipping));
      shipBtn.setAttribute("aria-pressed", String(Boolean(state.includeShipping)));
    }

    if (onlineBtn) {
      const baseWord =
        PAGE_CFG.scope === "give"
          ? "線上轉贈"
          : PAGE_CFG.scope === "swap"
          ? "線上交換"
          : "線上票券";
      onlineBtn.textContent = hasLoc ? `🎟️ 含${baseWord}` : `🎟️ ${baseWord}`;
      onlineBtn.classList.toggle("is-active", Boolean(state.includeOnline));
      onlineBtn.setAttribute("aria-pressed", String(Boolean(state.includeOnline)));
    }

    if (catLabel) {
      catLabel.textContent =
        state.category === "全部"
          ? "分類：全部"
          : `${CATEGORY_EMOJI[state.category] ? `${CATEGORY_EMOJI[state.category]} ` : ""}${state.category}`;
    }
    if (catBtn) catBtn.classList.toggle("is-active", state.category !== "全部");

    const moreCount =
      (state.source !== "all" ? 1 : 0) +
      (!state.activeOnly ? 1 : 0) +
      (!state.collapseAuthor ? 1 : 0);
    if (moreBadge) {
      moreBadge.textContent = String(moreCount);
      moreBadge.classList.toggle("hidden", moreCount === 0);
    }
    if (moreBtn) moreBtn.classList.toggle("is-active", moreCount > 0);

    if (resetBtn) resetBtn.classList.toggle("hidden", !hasCustomFilters());
    renderMobileFilterBarUI();
    syncFilterBarScrollFade();
  }

  function syncFilterBarScrollFade() {
    const wrap = document.getElementById("filter-bar-scroll-wrap");
    const scroller = document.getElementById("filter-bar-scroll");
    if (!wrap || !scroller) return;
    const hasMoreRight = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft > 4;
    wrap.classList.toggle("has-scroll-right", hasMoreRight);
  }

  function renderLocationPanel() {
    const body = document.getElementById("loc-panel-body");
    if (!body) return;

    const { cityCounts, regionCounts, districtCountsByCity } = computeLocationCounts();
    const listedCities = new Set();
    const groupsToRender = REGION_GROUPS.map((g) => {
      for (const c of g.cities || []) listedCities.add(c.city);
      return g;
    });

    const extraCities = getKnownCities().filter((c) => !listedCities.has(c) && (cityCounts[c] || 0) > 0);
    if (extraCities.length > 0) {
      groupsToRender.push({
        id: "other",
        label: "其他地區",
        cities: extraCities.map((c) => ({ city: c, short: CITY_SHORT[c] || c })),
      });
    }

    if (
      state.expandedDistrictCity &&
      !isCityExpandable(state.expandedDistrictCity, districtCountsByCity)
    ) {
      state.expandedDistrictCity = null;
    }

    body.innerHTML = groupsToRender
      .map((grp) => {
        const rCount = regionCounts[grp.id] || 0;
        const citiesHtml = (grp.cities || [])
          .map((c) => {
            const cnt = cityCounts[c.city] || 0;
            const isFull = state.selectedCities.has(c.city);
            const partialCount = state.selectedDistrictsByCity.get(c.city)?.size || 0;
            const isPartial = !isFull && partialCount > 0;
            const isZero = cnt === 0 && !isFull && !isPartial;
            const expandable = isCityExpandable(c.city, districtCountsByCity);
            const isExpanded = state.expandedDistrictCity === c.city;

            const stateCls = isFull ? "is-selected" : isPartial ? "is-partial" : "";
            const zeroCls = isZero ? "is-zero" : "";
            const mainLabel = isPartial
              ? `${escapeHtml(c.short)} <span class="city-partial-tag num">(${partialCount}區)</span>`
              : `${escapeHtml(c.short)} <span class="city-chip-count num">${cnt}</span>`;
            const checkMark = isFull
              ? '<span class="city-check-mark" aria-hidden="true">✓</span>'
              : "";

            if (!expandable) {
              return `
                <button
                  type="button"
                  class="city-chip-solo ${stateCls} ${zeroCls}"
                  data-city-toggle="${escapeHtml(c.city)}"
                  aria-pressed="${isFull ? "true" : isPartial ? "mixed" : "false"}"
                >${checkMark}${mainLabel}</button>
              `;
            }

            return `
              <div class="city-split-chip ${stateCls} ${zeroCls} ${isExpanded ? "is-expanded" : ""}" data-city="${escapeHtml(
              c.city
            )}">
                <button
                  type="button"
                  class="city-chip-main"
                  data-city-toggle="${escapeHtml(c.city)}"
                  aria-pressed="${isFull ? "true" : isPartial ? "mixed" : "false"}"
                >${checkMark}${mainLabel}</button>
                <button
                  type="button"
                  class="city-chip-expand"
                  data-city-expand="${escapeHtml(c.city)}"
                  aria-expanded="${isExpanded ? "true" : "false"}"
                  aria-label="${isExpanded ? "收合" : "展開"}${escapeHtml(c.short)}行政區"
                >${isExpanded ? "−" : "+"}</button>
              </div>
            `;
          })
          .join("");

        let drawerHtml = "";
        if (
          state.expandedDistrictCity &&
          (grp.cities || []).some((c) => c.city === state.expandedDistrictCity)
        ) {
          const expCity = state.expandedDistrictCity;
          const expShort = CITY_SHORT[expCity] || expCity;
          const { entries } = getCityDistrictEntries(expCity, districtCountsByCity);
          const selSet = state.selectedDistrictsByCity.get(expCity);
          const isCityFull = state.selectedCities.has(expCity);
          const chipsHtml = entries
            .map(({ district, count, selected }) => {
              const label = formatDistrictPillLabel(district);
              return `
                <button
                  type="button"
                  class="loc-district-chip ${selected ? "is-selected" : ""}"
                  data-district-city="${escapeHtml(expCity)}"
                  data-district-name="${escapeHtml(district)}"
                  aria-pressed="${selected ? "true" : "false"}"
                >${selected ? "✓ " : ""}${escapeHtml(label)} <span class="num">${count}</span></button>
              `;
            })
            .join("");

          const actionBtnHtml =
            selSet && selSet.size > 0
              ? `<button type="button" class="loc-drawer-action" data-drawer-clear="${escapeHtml(expCity)}">清除已選</button>`
              : !isCityFull
              ? `<button type="button" class="loc-drawer-action" data-drawer-select-all="${escapeHtml(expCity)}">全選${escapeHtml(expShort)}</button>`
              : `<span class="loc-drawer-hint">點選行政區改為僅看該區</span>`;

          drawerHtml = `
            <div class="loc-district-drawer">
              <div class="loc-district-drawer-head">
                <span>${escapeHtml(expShort)} 行政區（${entries.length}）</span>
                ${actionBtnHtml}
              </div>
              <div class="loc-district-chips">${chipsHtml}</div>
            </div>
          `;
        }

        return `
          <div class="loc-region-block" data-region-id="${escapeHtml(grp.id)}">
            <div class="loc-region-row">
              <label class="loc-region-label">
                <input type="checkbox" class="loc-region-checkbox" data-region-id="${escapeHtml(grp.id)}" />
                <span class="loc-region-name">${escapeHtml(grp.label)}</span>
                <span class="loc-region-count num">(${rCount})</span>
              </label>
              <div class="loc-city-chips">${citiesHtml}</div>
            </div>
            ${drawerHtml}
          </div>
        `;
      })
      .join("");

    // 套用母 Checkbox 三態（checked / indeterminate / unchecked）
    body.querySelectorAll(".loc-region-checkbox").forEach((chk) => {
      const grp = groupsToRender.find((g) => g.id === chk.dataset.regionId);
      if (!grp) return;
      const st = getRegionCheckState(grp);
      chk.checked = st === "all";
      chk.indeterminate = st === "partial";
    });

    const footShip = document.getElementById("loc-foot-shipping");
    if (footShip) footShip.checked = Boolean(state.includeShipping);
    const footOnline = document.getElementById("loc-foot-online");
    if (footOnline) footOnline.checked = Boolean(state.includeOnline);

    if (state.openPanel === "location" && !isMobileSheetMode()) {
      positionDesktopPopover("location");
    }
  }

  function renderCategoryPills() {
    const el = document.getElementById("category-pills");
    if (!el) return;

    const buildCatBtn = (cat) => {
      const active = state.category === cat;
      const count = ITEMS.filter((it) => matchesBaseFilters(it, { category: cat })).length;
      const emoji = cat === "全部" ? "📦" : CATEGORY_EMOJI[cat] || "📦";
      return `
        <button type="button" class="cat-panel-btn ${active ? "is-active" : ""}" data-category="${escapeHtml(
        cat
      )}" role="tab" aria-selected="${active ? "true" : "false"}">
          <span class="cat-panel-name">${emoji} ${escapeHtml(cat)}</span>
          <span class="cat-panel-count num">${count}</span>
        </button>
      `;
    };

    el.innerHTML = CATEGORIES.map(buildCatBtn).join("");
    el.querySelectorAll("[data-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        userInteractedBeforeLoad = true;
        state.category = btn.dataset.category;
        resetToFirstPage();
        renderAll();
        if (!isMobileSheetMode()) closeFilterPanels();
      });
    });
  }

  // ---------- 渲染物件卡片／列表 ----------

  function buildPlaceholderHtml(item) {
    const emoji = CATEGORY_EMOJI[item.category] || "📦";
    const isPinned = item.sourceType === "pinned_push";
    return `
      <div class="media-placeholder ${isPinned ? "is-pinned" : ""}">
        <span class="placeholder-emoji" aria-hidden="true">${isPinned ? "📌" : emoji}</span>
        <span class="placeholder-label">${isPinned ? "置底集中串推文" : escapeHtml(item.category)}</span>
        <span class="placeholder-sub">${isPinned ? "文字刊登・點此看原推文" : "暫無預覽圖・點擊看詳情"}</span>
      </div>
    `;
  }

  function renderStatusRibbon(status) {
    if (status === "pending") return `<span class="status-ribbon status-pending">洽談中</span>`;
    if (status === "closed") return `<span class="status-ribbon status-closed">已贈出／售出</span>`;
    return "";
  }

  function renderMeetupBox(item) {
    const showTimeChip =
      item.meetupTime &&
      item.meetupTime !== "站內信相約" &&
      item.meetupTime !== "已贈出" &&
      item.meetupTime !== "線上轉贈" &&
      item.meetupTime !== "寄送／店到店";
    const timeHtml = showTimeChip
      ? `<span class="time-chip">⏰ ${escapeHtml(item.meetupTime)}</span>`
      : "";

    const constraintHtml = item.pickupConstraints
      ? `<span class="constraint-chip">⚠ ${escapeHtml(item.pickupConstraints)}</span>`
      : "";

    if (isOnlineItem(item)) {
      const hasMetaRow = timeHtml || constraintHtml;
      return `
        <div class="meetup-box">
          <div class="meetup-main-line">
            <span class="district-chip is-online">線上轉贈（無須面交）</span>
          </div>
          ${hasMetaRow ? `<div class="meetup-meta-row">${timeHtml}${constraintHtml}</div>` : ""}
        </div>
      `;
    }

    if (isShippingOnlyItem(item)) {
      const hasMetaRow = timeHtml || constraintHtml;
      return `
        <div class="meetup-box">
          <div class="meetup-main-line">
            <span class="district-chip is-shipping">僅寄送／店到店（無須面交）</span>
          </div>
          ${hasMetaRow ? `<div class="meetup-meta-row">${timeHtml}${constraintHtml}</div>` : ""}
        </div>
      `;
    }

    const formattedDistricts = (item.districts || []).map((d) => formatPlaceText(d)).filter(Boolean);
    const fallbackCityLabels = getItemCities(item).map((c) => CITY_SHORT[c] || c).filter(Boolean);
    const districtLabel =
      formattedDistricts.length > 0
        ? formattedDistricts.length <= 2
          ? formattedDistricts.map((d) => d.replace("區", "")).join(" · ")
          : `${formattedDistricts
              .slice(0, 2)
              .map((d) => d.replace("區", ""))
              .join(" · ")} 等 ${formattedDistricts.length} 區`
        : fallbackCityLabels.join(" · ");

    const spotsText = formatMeetupSpots(item.meetupSpots || [], " ／ ");
    const mrtHtml = (item.mrtStations || [])
      .map((st) => `<span class="mrt-chip">🚆 ${escapeHtml(formatTransitLabel(st))}</span>`)
      .join("");

    const hasMetaRow = mrtHtml || timeHtml || constraintHtml;

    return `
      <div class="meetup-box">
        <div class="meetup-main-line">
          ${
            districtLabel
              ? `<span class="district-chip ${formattedDistricts.length > 1 || fallbackCityLabels.length > 1 ? "multi" : ""}">${escapeHtml(
                  districtLabel
                )}</span>`
              : ""
          }
          <span class="meetup-spots-text">${escapeHtml(spotsText)}</span>
        </div>
        ${hasMetaRow ? `<div class="meetup-meta-row">${mrtHtml}${timeHtml}${constraintHtml}</div>` : ""}
      </div>
    `;
  }

  function getItemRenderMeta(item) {
    const post = POSTS[item.postId];
    const intentMeta = INTENT_META[item.intent] || INTENT_META.sell;
    const siblings = getPostSiblings(item.postId, { activeOnly: state.activeOnly });
    const siblingCount =
      item.sourceType === "article"
        ? Math.max(0, siblings.filter((s) => s.id !== item.id).length)
        : 0;
    const itemCities = getItemCities(item);
    const primaryCity = itemCities[0] || "";
    const cityLabel = primaryCity
      ? CITY_SHORT[primaryCity] || primaryCity
      : isNonMeetupItem(item) || isPhysicalShippingItem(item)
      ? "全台"
      : "";
    const conditionText = String(item.condition || "").trim();
    const isPinned = item.sourceType === "pinned_push";
    const itemBoards = Array.isArray(item.boards) ? item.boards : [];
    const firstBoard = itemBoards[0] ? BOARD_BY_ID[itemBoards[0]] : null;
    const boardShort = formatPlaceText(firstBoard ? firstBoard.short : itemBoards[0] || "");
    const sourceText = isPinned ? `[置底串]` : `[${boardShort}]`;
    const priceDisplay = formatPriceDisplay(item);
    const priceClass =
      item.intent === "free"
        ? "is-free"
        : item.intent === "swap"
        ? "is-swap"
        : isNumericPrice(item)
        ? ""
        : "is-muted";
    const validImages = Array.isArray(item.images)
      ? Array.from(new Set(item.images.map(safeHttpUrl).filter(Boolean)))
      : [];
    const hasImg = validImages.length > 0;
    const districtAlt = isOnlineItem(item)
      ? "線上轉贈"
      : isShippingOnlyItem(item)
      ? "僅寄送"
      : (item.districts || []).map((d) => formatPlaceText(d)).join("、") || "面交";
    return {
      post,
      intentMeta,
      siblingCount,
      isPinned,
      sourceText,
      cityLabel,
      conditionText,
      priceDisplay,
      priceClass,
      validImages,
      hasImg,
      districtAlt,
    };
  }

  function buildCardMediaImagesHtml(src, alt, isHighPriority, fallbackId) {
    const validUrl = safeHttpUrl(src);
    if (!validUrl) return "";
    const safeSrc = escapeHtml(validUrl);
    const fgLoadingAttr = isHighPriority ? 'fetchpriority="high"' : 'loading="lazy"';
    const bgLoadingAttr = isHighPriority ? "" : 'loading="lazy"';
    return (
      `<img class="card-media-bg" src="${safeSrc}" alt="" aria-hidden="true" ${bgLoadingAttr} decoding="async" referrerpolicy="no-referrer" />` +
      `<img class="card-media-fg" src="${safeSrc}" alt="${escapeHtml(alt)}" ${fgLoadingAttr} decoding="async" referrerpolicy="no-referrer" data-fallback-id="${escapeHtml(fallbackId)}" />`
    );
  }

  function renderCardItem(item, index, authorOtherCount = 0, groupScopeLabel = "同篇") {
    const {
      post,
      siblingCount,
      cityLabel,
      conditionText,
      priceDisplay,
      priceClass,
      validImages,
      hasImg,
      districtAlt,
    } = getItemRenderMeta(item);

    const mediaContent = hasImg
      ? buildCardMediaImagesHtml(validImages[0], `${item.title}｜${districtAlt}`, index < 3, item.id)
      : buildPlaceholderHtml(item);
    const pttUrl = safeHttpUrl(post && post.pttUrl);
    const originLinkHtml = pttUrl
      ? `<a class="origin-text-link origin-pill-link num" href="${escapeHtml(
          pttUrl
        )}" target="_blank" rel="nofollow noopener noreferrer" title="直接開啟 PTT 原文">原文 ↗</a>`
      : `<span class="ptt-link is-disabled">站內信查詢</span>`;
    const expandBtnHtml =
      isAuthorCollapseEffective() && authorOtherCount > 0
        ? `<button type="button" class="bundle-btn author-bundle-btn" data-open-author="${escapeHtml(
            item.author
          )}"><span>此賣家還有 ${authorOtherCount} 件（${escapeHtml(
            groupScopeLabel
          )}）</span><span class="bundle-arrow" aria-hidden="true">▸</span></button>`
        : siblingCount > 0
        ? `<button type="button" class="bundle-btn" data-open-post="${escapeHtml(
            item.postId
          )}"><span>同篇還有 ${siblingCount} 件</span><span class="bundle-arrow" aria-hidden="true">▸</span></button>`
        : "";
    const authorNorm = normalizeAuthorId(item.author);
    const authorIdHtml = authorNorm
      ? `<span class="author-meta-id mono" title="賣家 ID：${escapeHtml(
          item.author
        )}">@${escapeHtml(item.author)}</span>`
      : "";

    const mediaHtml = `<div class="card-media" data-open-item="${escapeHtml(item.id)}">
        ${mediaContent}
        ${cityLabel ? `<span class="board-tag-overlay">${escapeHtml(cityLabel)}</span>` : ""}
        ${item.intent === "swap" ? `<span class="swap-tag-overlay">以物易物</span>` : ""}
        ${renderStatusRibbon(item.status)}
        ${
          hasImg && validImages.length > 0
            ? `<span class="photo-count-badge num">📷 ${validImages.length}</span>`
            : ""
        }
      </div>`;

    const nonMeetupLabel = getNonMeetupLabel(item);
    const spotsCompact = formatMeetupSpots(item.meetupSpots || [], "／");
    const primaryPlace = String(
      nonMeetupLabel
        ? nonMeetupLabel
        : item.mrtStations && item.mrtStations.length > 0
        ? formatTransitLabel(item.mrtStations[0])
        : spotsCompact || districtAlt
    ).trim();
    const placePrefix = isOnlineItem(item) ? "🌐 " : isShippingOnlyItem(item) ? "📦 " : "📍 ";

    return `
      <article class="item-card ${item.status === "closed" ? "is-closed" : ""}" data-card-item="${escapeHtml(item.id)}">
        ${mediaHtml}
        <div class="card-content">
          <div class="card-title card-title-heading">
            <button type="button" class="item-title-btn" data-open-item="${escapeHtml(item.id)}">
              ${escapeHtml(item.title)}
            </button>
          </div>
          <div class="card-price-row">
            <span class="price-text num ${priceClass}">${escapeHtml(priceDisplay)}</span>
            ${
              conditionText
                ? `<span class="condition-chip card-condition-chip">${escapeHtml(conditionText)}</span>`
                : ""
            }
          </div>
          <div class="card-meta-pills">
            ${
              primaryPlace
                ? `<span class="meta-pill-neutral card-meetup-line" title="${escapeHtml(primaryPlace)}">${placePrefix}${escapeHtml(primaryPlace)}</span>`
                : ""
            }
            ${
              item.pickupConstraints
                ? `<span class="constraint-chip">⚠ ${escapeHtml(item.pickupConstraints)}</span>`
                : ""
            }
            ${expandBtnHtml}
          </div>
          <div class="card-footer">
            <div class="author-meta">
              <span class="author-meta-time num">${escapeHtml(item.postedShort)}</span>
              ${authorIdHtml}
            </div>
            <div class="card-actions">
              ${renderFavToggleBtnHtml(item.id)}
              ${originLinkHtml}
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderListItem(item, index, authorOtherCount = 0, groupScopeLabel = "同篇") {
    const {
      post,
      intentMeta,
      siblingCount,
      isPinned,
      cityLabel,
      conditionText,
      priceDisplay,
      priceClass,
      districtAlt,
    } = getItemRenderMeta(item);

    const pttUrl = safeHttpUrl(post && post.pttUrl);
    const originLinkHtml = pttUrl
      ? `<a class="origin-text-link origin-pill-link num" href="${escapeHtml(
          pttUrl
        )}" target="_blank" rel="nofollow noopener noreferrer" title="直接開啟 PTT 原文">原文 ↗</a>`
      : `<span class="ptt-link is-disabled">站內信查詢</span>`;
    const expandLinkHtml =
      isAuthorCollapseEffective() && authorOtherCount > 0
        ? `<button type="button" class="list-bundle-link" data-open-author="${escapeHtml(
            item.author
          )}">此賣家還有 ${authorOtherCount} 件（${escapeHtml(groupScopeLabel)}）▸</button>`
        : siblingCount > 0
        ? `<button type="button" class="list-bundle-link" data-open-post="${escapeHtml(
            item.postId
          )}">同篇還有 ${siblingCount} 件 ▸</button>`
        : "";
    const authorNorm = normalizeAuthorId(item.author);
    const authorListHtml = authorNorm
      ? `<span class="author-meta-id mono" title="賣家 ID：${escapeHtml(
          item.author
        )}">@${escapeHtml(item.author)}</span>`
      : "";
    const nonMeetupLabel = getNonMeetupLabel(item);
    const spotsCompact = formatMeetupSpots(item.meetupSpots || [], "／");
    const primaryPlace = String(
      nonMeetupLabel
        ? nonMeetupLabel
        : item.mrtStations && item.mrtStations.length > 0
        ? formatTransitLabel(item.mrtStations[0])
        : spotsCompact || districtAlt
    ).trim();
    const placePrefix = isOnlineItem(item) ? "🌐 " : isShippingOnlyItem(item) ? "📦 " : "📍 ";

    return `
      <article class="item-card list-row ${item.status === "closed" ? "is-closed" : ""}" data-card-item="${escapeHtml(item.id)}">
        <div class="list-row-main">
          <div class="list-top-meta">
            ${cityLabel ? `<span class="source-badge">${escapeHtml(cityLabel)}</span>` : ""}
            ${conditionText ? `<span class="condition-chip">${escapeHtml(conditionText)}</span>` : ""}
            ${
              item.intent === "sell"
                ? ""
                : `<span class="intent-badge ${intentMeta.cls}">${intentMeta.label}</span>`
            }
            ${isPinned ? `<span class="pinned-mini-badge">📌 置底</span>` : ""}
            ${
              item.status === "closed"
                ? `<span class="list-status-pill is-closed">已結束</span>`
                : item.status === "pending"
                ? `<span class="list-status-pill is-pending">洽談中</span>`
                : ""
            }
            <button type="button" class="item-title-btn list-title-btn" data-open-item="${escapeHtml(item.id)}">
              ${escapeHtml(item.title)}
            </button>
          </div>
          <div class="list-sub-meta">
            ${primaryPlace ? `<span class="list-place">${placePrefix}${escapeHtml(primaryPlace)}</span>` : ""}
            ${authorListHtml}
            <span class="author-meta-time num">${escapeHtml(item.postedShort)}</span>
            ${expandLinkHtml}
          </div>
        </div>

        <div class="list-row-side">
          <span class="price-text num ${priceClass}">${escapeHtml(priceDisplay)}</span>
          <div class="list-row-actions">
            ${renderFavToggleBtnHtml(item.id)}
            ${originLinkHtml}
          </div>
        </div>
      </article>
    `;
  }

  function renderPagination(totalItems, totalPages) {
    const bar = document.getElementById("pagination-bar");
    if (!bar) return;

    if (totalItems === 0 || totalPages <= 1) {
      bar.classList.add("hidden");
      bar.innerHTML = "";
      return;
    }

    bar.classList.remove("hidden");
    const prevDisabled = state.page <= 1 ? "disabled" : "";
    const nextDisabled = state.page >= totalPages ? "disabled" : "";

    bar.innerHTML = `
      <button type="button" class="page-btn page-prev" data-page="${state.page - 1}" ${prevDisabled}>上一頁</button>
      <label class="page-jump-wrap">
        <span>第</span>
        <input
          type="number"
          id="page-jump-input"
          class="page-jump-input num"
          inputmode="numeric"
          min="1"
          max="${totalPages}"
          value="${state.page}"
          aria-label="輸入頁碼跳轉（共 ${totalPages} 頁）"
        />
        <span class="num">/ ${totalPages} 頁</span>
      </label>
      <button type="button" class="page-btn page-next" data-page="${state.page + 1}" ${nextDisabled}>下一頁</button>
    `;

    bar.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const target = Number(btn.dataset.page);
        if (!Number.isFinite(target) || target < 1 || target > totalPages || target === state.page) return;
        state.page = target;
        syncPaginationUrl();
        renderItems();
        scrollToItemsTop();
      });
    });

    const jumpInput = document.getElementById("page-jump-input");
    if (jumpInput) {
      let committed = false;
      const commitJump = () => {
        if (committed) return;
        const parsed = Number.parseInt(String(jumpInput.value || "").trim(), 10);
        if (!Number.isFinite(parsed)) {
          jumpInput.value = String(state.page);
          return;
        }
        const clamped = Math.min(totalPages, Math.max(1, parsed));
        jumpInput.value = String(clamped);
        if (clamped === state.page) return;
        committed = true;
        state.page = clamped;
        syncPaginationUrl();
        renderItems();
        scrollToItemsTop();
      };

      jumpInput.addEventListener("focus", () => {
        jumpInput.select();
      });
      jumpInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitJump();
          jumpInput.blur();
        }
      });
      jumpInput.addEventListener("blur", commitJump);
    }
  }

  function renderItems() {
    const container = document.getElementById("items-container");
    const countEl = document.getElementById("result-count");
    const collapsedBadgeEl = document.getElementById("collapsed-summary-badge");
    const resetBtn = document.getElementById("reset-filters-btn");
    const pausedHintEl = document.getElementById("collapse-paused-hint");
    const blockedHintEl = document.getElementById("blocked-hidden-hint");

    container.className = `items-container view-${state.view}`;
    const allFiltered = getFilteredItems();
    const collapseActive = isAuthorCollapseEffective();
    let displayEntries;
    if (collapseActive) {
      const collapsed = collapseItemsByAuthor(allFiltered);
      displayEntries = collapsed.entries;
      lastAuthorGroups = collapsed.groupsByAuthor;
    } else {
      displayEntries = allFiltered.map((item) => ({
        item,
        otherCount: 0,
        authorNorm: normalizeAuthorId(item.author),
        groupScopeLabel: "同篇",
      }));
      lastAuthorGroups = new Map();
    }

    const totalPages = Math.max(1, Math.ceil(displayEntries.length / state.perPage));
    if (state.page > totalPages) {
      state.page = 1;
      syncFilterUrl();
    }

    const startIdx = (state.page - 1) * state.perPage;
    const pageEntries = displayEntries.slice(startIdx, startIdx + state.perPage);
    const collapsedHiddenCount = Math.max(0, allFiltered.length - displayEntries.length);

    if (displayEntries.length === 0) {
      countEl.textContent = "顯示 0 筆";
    } else if (totalPages > 1) {
      countEl.textContent = `顯示 ${startIdx + 1}–${startIdx + pageEntries.length} / 共 ${displayEntries.length} 筆`;
    } else {
      countEl.textContent = `顯示 ${displayEntries.length} 筆`;
    }

    if (collapsedBadgeEl) {
      if (collapseActive && collapsedHiddenCount > 0) {
        collapsedBadgeEl.textContent = `已摺疊同賣家 ${collapsedHiddenCount} 件`;
        collapsedBadgeEl.classList.remove("hidden");
      } else {
        collapsedBadgeEl.textContent = "";
        collapsedBadgeEl.classList.add("hidden");
      }
    }

    if (pausedHintEl) {
      pausedHintEl.classList.toggle("hidden", !isAuthorCollapseAutoPaused());
    }

    if (blockedHintEl) {
      const blockedHiddenCount =
        blockedAuthorsSet.size > 0
          ? ITEMS.filter((it) => isAuthorBlocked(it.author) && (!state.activeOnly || isItemActiveStatus(it))).length
          : 0;
      if (blockedHiddenCount > 0) {
        blockedHintEl.textContent = `已封鎖隱藏 ${blockedHiddenCount} 件`;
        blockedHintEl.classList.remove("hidden");
      } else {
        blockedHintEl.textContent = "";
        blockedHintEl.classList.add("hidden");
      }
    }

    const hasFilters = hasCustomFilters();
    if (resetBtn) resetBtn.classList.toggle("hidden", !hasFilters);

    const locMatchCountEl = document.getElementById("loc-panel-match-count");
    if (locMatchCountEl) {
      locMatchCountEl.textContent = String(allFiltered.length);
    }
    const mobileMatchCountEl = document.getElementById("mobile-drawer-match-count");
    if (mobileMatchCountEl) {
      mobileMatchCountEl.textContent = String(allFiltered.length);
    }

    if (pageEntries.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <strong>找不到符合條件的二手或贈送物件</strong>
          <p>試著調整「地區」範圍、開啟「可寄送／線上」，或檢查「進階篩選」中的封鎖賣家名單與已售出開關。</p>
        </div>
      `;
      renderPagination(0, 1);
      return;
    }

    const isList = state.view === "list";
    container.innerHTML = pageEntries
      .map(({ item, otherCount, groupScopeLabel }, index) =>
        isList
          ? renderListItem(item, index, otherCount, groupScopeLabel)
          : renderCardItem(item, index, otherCount, groupScopeLabel)
      )
      .join("");

    renderPagination(displayEntries.length, totalPages);

    container.querySelectorAll("img[data-fallback-id]").forEach((img) => {
      const item = ITEMS_BY_ID.get(img.dataset.fallbackId);
      const images =
        item && Array.isArray(item.images)
          ? Array.from(new Set(item.images.map(safeHttpUrl).filter(Boolean)))
          : [];
      const mediaEl = img.parentElement;
      const bgImg = mediaEl ? mediaEl.querySelector(".card-media-bg") : null;
      if (bgImg) {
        bgImg.onerror = () => {
          bgImg.style.visibility = "hidden";
        };
        bgImg.onload = () => {
          bgImg.style.visibility = "";
        };
      }
      let currentIdx = 0;

      img.onerror = () => {
        currentIdx += 1;
        if (currentIdx < images.length) {
          img.src = images[currentIdx];
          if (bgImg) {
            bgImg.style.visibility = "";
            bgImg.src = images[currentIdx];
          }
          return;
        }
        img.onerror = null;
        if (bgImg) {
          bgImg.onerror = null;
          bgImg.onload = null;
          bgImg.remove();
        }
        if (!item || !img.parentElement) return;
        const card = img.closest(".item-card");
        img.parentElement.querySelector(".photo-count-badge")?.remove();
        const wrapper = document.createElement("div");
        wrapper.innerHTML = buildPlaceholderHtml(item);
        if (wrapper.firstElementChild) {
          img.replaceWith(wrapper.firstElementChild);
        }
        if (card && state.view === "list") {
          card.classList.add("no-image");
        }
      };
    });

    container.querySelectorAll("[data-card-item]").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (
          e.target.closest("a") ||
          e.target.closest("[data-open-post]") ||
          e.target.closest("[data-open-author]") ||
          e.target.closest("[data-fav-toggle]")
        ) {
          return;
        }
        lastTriggerEl = card.querySelector(".item-title-btn") || card;
        openItemModal(card.dataset.cardItem);
      });
    });

    container.querySelectorAll("[data-open-item]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const card = el.closest("[data-card-item]");
        lastTriggerEl =
          el.tagName === "BUTTON" || el.tagName === "A"
            ? el
            : card?.querySelector(".item-title-btn") || el;
        openItemModal(el.dataset.openItem);
      });
    });

    container.querySelectorAll("[data-open-post]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        lastTriggerEl = e.currentTarget;
        openPostModal(btn.dataset.openPost);
      });
    });

    container.querySelectorAll("[data-open-author]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        lastTriggerEl = e.currentTarget;
        openAuthorModal(btn.dataset.openAuthor);
      });
    });

    container.querySelectorAll("[data-fav-toggle]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (ITEMS_BY_ID.size === 0) {
          showToast("資料載入中，請稍候再試");
          return;
        }
        const item = ITEMS_BY_ID.get(btn.dataset.favToggle);
        if (item) toggleFavoriteByItem(item);
      });
    });
  }

  // ---------- 彈窗系統 ----------

  const modalEl = document.getElementById("detail-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");

  function showModal() {
    closeFilterPanels(false);
    modalEl.classList.remove("hidden");
    document.documentElement.classList.add("modal-open");
    document.body.classList.add("modal-open");
    document.getElementById("modal-close").focus();
  }

  function closeModal() {
    if (lb.isOpen) closeLightbox(false, true);
    if (modalEl.classList.contains("hidden")) return;
    modalEl.classList.add("hidden");
    document.documentElement.classList.remove("modal-open");
    document.body.classList.remove("modal-open");
    if (lastTriggerEl && lastTriggerEl.isConnected && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  }

  // ---------- 圖片燈箱系統 ----------

  const lightboxEl = document.getElementById("image-lightbox");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxOriginLink = document.getElementById("lightbox-origin-link");
  const lightboxCloseBtn = document.getElementById("lightbox-close");
  const lightboxStage = document.getElementById("lightbox-stage");
  const lightboxMediaWrap = document.getElementById("lightbox-media-wrap");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxLoading = document.getElementById("lightbox-loading");
  const lightboxError = document.getElementById("lightbox-error");
  const lightboxErrorLink = document.getElementById("lightbox-error-link");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");
  const lightboxThumbs = document.getElementById("lightbox-thumbs");

  const LB_MIN_SCALE = 1;
  const LB_MAX_SCALE = 4;
  const LB_DOUBLE_TAP_SCALE = 2.5;
  const LB_TRANSITION_MS = 160;

  const lb = {
    isOpen: false,
    images: [],
    title: "",
    index: 0,
    scale: 1,
    tx: 0,
    ty: 0,
    triggerEl: null,
    loadToken: 0,
    suppressBackdropClickUntil: 0,
    closeTimer: null,
  };

  const gesture = {
    mode: "none", // none | swipe | pan | pinch | locked
    hadPinchInSession: false,
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
    pinchStartMidX: 0,
    pinchStartMidY: 0,
    pinchStartTx: 0,
    pinchStartTy: 0,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
    moved: false,
  };

  function resetGestureState() {
    gesture.mode = "none";
    gesture.hadPinchInSession = false;
    gesture.moved = false;
    gesture.lastTapTime = 0;
  }

  function clampPan(tx, ty, scale) {
    if (!lightboxImg || !lightboxStage) return { tx: 0, ty: 0 };
    const baseW = lightboxImg.offsetWidth || 0;
    const baseH = lightboxImg.offsetHeight || 0;
    const stageW = lightboxStage.clientWidth || window.innerWidth;
    const stageH = lightboxStage.clientHeight || window.innerHeight;
    const maxX = Math.max(0, (baseW * scale - stageW) / 2);
    const maxY = Math.max(0, (baseH * scale - stageH) / 2);
    return {
      tx: Math.min(maxX, Math.max(-maxX, tx)),
      ty: Math.min(maxY, Math.max(-maxY, ty)),
    };
  }

  function applyTransform(animate) {
    if (!lightboxImg || !lightboxEl) return;
    lightboxImg.classList.toggle("is-animating", Boolean(animate));
    lightboxImg.style.transform = `translate3d(${lb.tx}px, ${lb.ty}px, 0) scale(${lb.scale})`;
    lightboxEl.classList.toggle("is-zoomed", lb.scale > 1.01);
  }

  function resetZoom(animate) {
    lb.scale = 1;
    lb.tx = 0;
    lb.ty = 0;
    applyTransform(animate);
  }

  function zoomAtPoint(targetScale, clientX, clientY, animate) {
    if (!lightboxStage) return;
    if (targetScale <= 1.01) {
      resetZoom(animate);
      return;
    }
    const nextScale = Math.min(LB_MAX_SCALE, Math.max(LB_MIN_SCALE, targetScale));
    const rect = lightboxStage.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const ratio = nextScale / lb.scale;
    const rawTx = dx - (dx - lb.tx) * ratio;
    const rawTy = dy - (dy - lb.ty) * ratio;
    const clamped = clampPan(rawTx, rawTy, nextScale);
    lb.scale = nextScale;
    lb.tx = clamped.tx;
    lb.ty = clamped.ty;
    applyTransform(animate);
  }

  function renderLightboxThumbs() {
    if (!lightboxThumbs) return;
    if (lb.images.length <= 1) {
      lightboxThumbs.innerHTML = "";
      lightboxThumbs.classList.add("hidden");
      return;
    }

    lightboxThumbs.classList.remove("hidden");
    lightboxThumbs.innerHTML = "";
    const frag = document.createDocumentFragment();

    lb.images.forEach((url, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lightbox-thumb-btn";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", "false");
      btn.setAttribute("aria-label", `切換至第 ${idx + 1} 張照片`);
      btn.dataset.lbIndex = String(idx);

      const thumbImg = document.createElement("img");
      thumbImg.referrerPolicy = "no-referrer";
      thumbImg.loading = "lazy";
      thumbImg.alt = "";
      thumbImg.draggable = false;
      thumbImg.onerror = () => {
        thumbImg.onerror = null;
        btn.classList.add("is-broken");
      };
      thumbImg.src = url;

      btn.appendChild(thumbImg);
      btn.addEventListener("click", () => {
        if (idx !== lb.index) showSlide(idx);
      });
      frag.appendChild(btn);
    });

    lightboxThumbs.appendChild(frag);
  }

  function showSlide(index, instantScroll = false) {
    if (!lightboxEl || !lightboxImg || lb.images.length === 0) return;
    const clampedIndex = Math.min(lb.images.length - 1, Math.max(0, index));
    lb.index = clampedIndex;
    resetZoom(false);
    resetGestureState();

    const url = safeHttpUrl(lb.images[clampedIndex]);
    const total = lb.images.length;
    const isSingle = total <= 1;
    lightboxEl.classList.toggle("is-single", isSingle);

    if (lightboxCounter) lightboxCounter.textContent = `${clampedIndex + 1} / ${total}`;
    if (lightboxOriginLink) {
      if (url) {
        lightboxOriginLink.href = url;
        lightboxOriginLink.classList.remove("hidden");
      } else {
        lightboxOriginLink.removeAttribute("href");
        lightboxOriginLink.classList.add("hidden");
      }
    }
    if (lightboxErrorLink) {
      if (url) {
        lightboxErrorLink.href = url;
        lightboxErrorLink.classList.remove("hidden");
      } else {
        lightboxErrorLink.removeAttribute("href");
        lightboxErrorLink.classList.add("hidden");
      }
    }

    if (lightboxPrev) {
      lightboxPrev.classList.toggle("hidden", isSingle);
      lightboxPrev.disabled = clampedIndex <= 0;
    }
    if (lightboxNext) {
      lightboxNext.classList.toggle("hidden", isSingle);
      lightboxNext.disabled = clampedIndex >= total - 1;
    }
    if (lightboxThumbs) {
      lightboxThumbs.classList.toggle("hidden", isSingle);
      if (!isSingle) {
        let activeThumb = null;
        lightboxThumbs.querySelectorAll(".lightbox-thumb-btn").forEach((btn, idx) => {
          const active = idx === clampedIndex;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", String(active));
          if (active) activeThumb = btn;
        });
        if (activeThumb && typeof activeThumb.scrollIntoView === "function") {
          activeThumb.scrollIntoView({
            behavior: instantScroll ? "auto" : "smooth",
            inline: "center",
            block: "nearest",
          });
        }
      }
    }

    const token = ++lb.loadToken;
    if (lightboxError) lightboxError.classList.add("hidden");
    lightboxImg.classList.remove("is-error");
    lightboxImg.classList.add("is-loading");
    if (lightboxLoading) lightboxLoading.classList.remove("hidden");

    const onLoaded = () => {
      if (token !== lb.loadToken) return;
      lightboxImg.classList.remove("is-loading");
      if (lightboxLoading) lightboxLoading.classList.add("hidden");
    };

    const onFailed = () => {
      if (token !== lb.loadToken) return;
      lightboxImg.classList.remove("is-loading");
      if (lightboxLoading) lightboxLoading.classList.add("hidden");
      lightboxImg.classList.add("is-error");
      if (lightboxError) lightboxError.classList.remove("hidden");
    };

    lightboxImg.onload = onLoaded;
    lightboxImg.onerror = onFailed;
    lightboxImg.referrerPolicy = "no-referrer";
    lightboxImg.alt = `${lb.title || "商品"} 實拍照片（${clampedIndex + 1} / ${total}）`;
    if (!url) {
      onFailed();
      return;
    }
    lightboxImg.src = url;

    if (lightboxImg.complete && lightboxImg.naturalWidth > 0) {
      onLoaded();
    }
  }

  function openLightbox(images, startIndex, title, triggerEl) {
    const validImages = Array.isArray(images)
      ? Array.from(new Set(images.map(safeHttpUrl).filter(Boolean)))
      : [];
    if (!lightboxEl || validImages.length === 0) return;
    if (lb.closeTimer) {
      clearTimeout(lb.closeTimer);
      lb.closeTimer = null;
    }
    lb.isOpen = true;
    lb.images = validImages;
    lb.title = title || "商品";
    lb.index = Math.min(validImages.length - 1, Math.max(0, startIndex || 0));
    lb.triggerEl = triggerEl || document.activeElement;
    lb.suppressBackdropClickUntil = 0;

    lightboxEl.classList.remove("hidden");
    document.documentElement.classList.add("lightbox-open");
    document.body.classList.add("lightbox-open");
    renderLightboxThumbs();
    showSlide(lb.index, true);
    void lightboxEl.offsetWidth;
    lightboxEl.classList.add("is-visible");

    if (lightboxCloseBtn) lightboxCloseBtn.focus();
  }

  function closeLightbox(restoreFocus = true, immediate = false) {
    if (!lightboxEl || !lb.isOpen) return;
    if (lb.closeTimer) {
      clearTimeout(lb.closeTimer);
      lb.closeTimer = null;
    }
    lb.isOpen = false;
    lb.loadToken += 1;
    lightboxEl.classList.remove("is-visible", "is-dragging");
    document.documentElement.classList.remove("lightbox-open");
    document.body.classList.remove("lightbox-open");
    resetGestureState();

    if (restoreFocus && lb.triggerEl && lb.triggerEl.isConnected && typeof lb.triggerEl.focus === "function") {
      lb.triggerEl.focus();
    }
    lb.triggerEl = null;

    const finishHide = () => {
      resetZoom(false);
      lightboxEl.classList.add("hidden");
      if (lightboxLoading) lightboxLoading.classList.add("hidden");
      if (lightboxError) lightboxError.classList.add("hidden");
      if (lightboxImg) {
        lightboxImg.onload = null;
        lightboxImg.onerror = null;
        lightboxImg.classList.remove("is-loading", "is-error");
        lightboxImg.src = TRANSPARENT_GIF;
        lightboxImg.alt = "";
      }
    };

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (immediate || reduceMotion) {
      finishHide();
    } else {
      lb.closeTimer = setTimeout(() => {
        lb.closeTimer = null;
        if (!lb.isOpen) finishHide();
      }, LB_TRANSITION_MS);
    }
  }

  function initLightboxEvents() {
    if (!lightboxEl || !lightboxStage || !lightboxImg) return;

    lightboxCloseBtn?.addEventListener("click", () => closeLightbox());
    lightboxPrev?.addEventListener("click", () => {
      if (lb.index > 0) showSlide(lb.index - 1);
    });
    lightboxNext?.addEventListener("click", () => {
      if (lb.index < lb.images.length - 1) showSlide(lb.index + 1);
    });

    lightboxEl.addEventListener("click", (e) => {
      if (!lb.isOpen) return;
      if (Date.now() < lb.suppressBackdropClickUntil) return;
      if (e.target === lightboxEl || e.target === lightboxStage || e.target === lightboxMediaWrap) {
        closeLightbox();
      }
    });

    lightboxImg.addEventListener("dblclick", (e) => {
      if (!lb.isOpen) return;
      e.preventDefault();
      const targetScale = lb.scale > 1.01 ? LB_MIN_SCALE : LB_DOUBLE_TAP_SCALE;
      zoomAtPoint(targetScale, e.clientX, e.clientY, true);
    });

    lightboxImg.addEventListener("mousedown", (e) => {
      if (!lb.isOpen || e.button !== 0 || lb.scale <= 1.01) return;
      e.preventDefault();
      const dragStartX = e.clientX;
      const dragStartY = e.clientY;
      const dragStartTx = lb.tx;
      const dragStartTy = lb.ty;
      let dragged = false;
      lightboxEl.classList.add("is-dragging");

      const onMouseMove = (moveEvt) => {
        const dx = moveEvt.clientX - dragStartX;
        const dy = moveEvt.clientY - dragStartY;
        if (!dragged && Math.hypot(dx, dy) > 3) dragged = true;
        const clamped = clampPan(dragStartTx + dx, dragStartTy + dy, lb.scale);
        lb.tx = clamped.tx;
        lb.ty = clamped.ty;
        applyTransform(false);
      };

      const onMouseUp = () => {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
        lightboxEl.classList.remove("is-dragging");
        if (dragged) {
          lb.suppressBackdropClickUntil = Date.now() + 300;
        }
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    });

    lightboxStage.addEventListener(
      "wheel",
      (e) => {
        if (!lb.isOpen || !e.ctrlKey) return;
        e.preventDefault();
        const factor = Math.exp(-e.deltaY * 0.01);
        zoomAtPoint(lb.scale * factor, e.clientX, e.clientY, false);
      },
      { passive: false }
    );

    lightboxStage.addEventListener(
      "touchstart",
      (e) => {
        if (!lb.isOpen) return;
        if (e.target.closest("button, a")) return;

        if (e.touches.length === 2) {
          e.preventDefault();
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          const rect = lightboxStage.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          gesture.mode = "pinch";
          gesture.hadPinchInSession = true;
          gesture.moved = true;
          gesture.pinchStartDist = Math.max(1, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
          gesture.pinchStartScale = lb.scale;
          gesture.pinchStartMidX = (t0.clientX + t1.clientX) / 2 - cx;
          gesture.pinchStartMidY = (t0.clientY + t1.clientY) / 2 - cy;
          gesture.pinchStartTx = lb.tx;
          gesture.pinchStartTy = lb.ty;
        } else if (e.touches.length === 1) {
          const t = e.touches[0];
          if (gesture.hadPinchInSession) {
            if (lb.scale > 1.01) {
              gesture.mode = "pan";
              gesture.startX = t.clientX;
              gesture.startY = t.clientY;
              gesture.startTx = lb.tx;
              gesture.startTy = lb.ty;
            } else {
              gesture.mode = "locked";
            }
            return;
          }
          gesture.startX = t.clientX;
          gesture.startY = t.clientY;
          gesture.startTx = lb.tx;
          gesture.startTy = lb.ty;
          gesture.moved = false;
          gesture.mode = lb.scale > 1.01 ? "pan" : "swipe";
        }
      },
      { passive: false }
    );

    lightboxStage.addEventListener(
      "touchmove",
      (e) => {
        if (!lb.isOpen) return;

        if (gesture.mode === "pinch" && e.touches.length >= 2) {
          e.preventDefault();
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          const nextScale = Math.min(
            LB_MAX_SCALE,
            Math.max(LB_MIN_SCALE, gesture.pinchStartScale * (dist / gesture.pinchStartDist))
          );
          const rect = lightboxStage.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const midX = (t0.clientX + t1.clientX) / 2 - cx;
          const midY = (t0.clientY + t1.clientY) / 2 - cy;
          const ratio = nextScale / gesture.pinchStartScale;
          const rawTx = midX - (gesture.pinchStartMidX - gesture.pinchStartTx) * ratio;
          const rawTy = midY - (gesture.pinchStartMidY - gesture.pinchStartTy) * ratio;

          if (nextScale <= 1.01) {
            lb.scale = 1;
            lb.tx = 0;
            lb.ty = 0;
          } else {
            const clamped = clampPan(rawTx, rawTy, nextScale);
            lb.scale = nextScale;
            lb.tx = clamped.tx;
            lb.ty = clamped.ty;
          }
          applyTransform(false);
        } else if (gesture.mode === "pan" && e.touches.length === 1) {
          e.preventDefault();
          const t = e.touches[0];
          const dx = t.clientX - gesture.startX;
          const dy = t.clientY - gesture.startY;
          if (!gesture.moved && Math.hypot(dx, dy) > 4) gesture.moved = true;
          const clamped = clampPan(gesture.startTx + dx, gesture.startTy + dy, lb.scale);
          lb.tx = clamped.tx;
          lb.ty = clamped.ty;
          applyTransform(false);
        } else if (gesture.mode === "swipe" && e.touches.length === 1 && !gesture.hadPinchInSession) {
          const t = e.touches[0];
          const dx = t.clientX - gesture.startX;
          const dy = t.clientY - gesture.startY;
          if (!gesture.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.1) {
            gesture.moved = true;
          }
          if (gesture.moved) {
            e.preventDefault();
            const atEdge =
              lb.images.length <= 1 ||
              (dx > 0 && lb.index === 0) ||
              (dx < 0 && lb.index === lb.images.length - 1);
            lb.tx = atEdge ? dx * 0.25 : dx;
            lb.ty = 0;
            applyTransform(false);
          }
        } else if (gesture.mode === "locked") {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    const onTouchFinish = (e) => {
      if (!lb.isOpen) return;

      if (e.touches.length === 1 && gesture.mode === "pinch") {
        gesture.hadPinchInSession = true;
        lb.suppressBackdropClickUntil = Date.now() + 350;
        if (lb.scale > 1.01) {
          const rem = e.touches[0];
          gesture.mode = "pan";
          gesture.startX = rem.clientX;
          gesture.startY = rem.clientY;
          gesture.startTx = lb.tx;
          gesture.startTy = lb.ty;
        } else {
          resetZoom(true);
          gesture.mode = "locked";
        }
        return;
      }

      if (e.touches.length === 0) {
        const t = e.changedTouches && e.changedTouches[0];
        const dx = t ? t.clientX - gesture.startX : 0;
        const dy = t ? t.clientY - gesture.startY : 0;
        const now = Date.now();

        if (gesture.mode === "swipe" && !gesture.hadPinchInSession) {
          if (gesture.moved && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            if (dx < 0 && lb.index < lb.images.length - 1) {
              showSlide(lb.index + 1);
            } else if (dx > 0 && lb.index > 0) {
              showSlide(lb.index - 1);
            } else {
              lb.tx = 0;
              lb.ty = 0;
              applyTransform(true);
            }
          } else if (gesture.moved) {
            lb.tx = 0;
            lb.ty = 0;
            applyTransform(true);
          } else if (t && e.target === lightboxImg) {
            const isDoubleTap =
              now - gesture.lastTapTime < 300 &&
              Math.hypot(t.clientX - gesture.lastTapX, t.clientY - gesture.lastTapY) < 36;
            if (isDoubleTap) {
              e.preventDefault();
              zoomAtPoint(LB_DOUBLE_TAP_SCALE, t.clientX, t.clientY, true);
              gesture.lastTapTime = 0;
              lb.suppressBackdropClickUntil = now + 350;
            } else {
              gesture.lastTapTime = now;
              gesture.lastTapX = t.clientX;
              gesture.lastTapY = t.clientY;
            }
          }
        } else if (gesture.mode === "pan" && !gesture.moved && !gesture.hadPinchInSession) {
          if (t && e.target === lightboxImg) {
            const isDoubleTap =
              now - gesture.lastTapTime < 300 &&
              Math.hypot(t.clientX - gesture.lastTapX, t.clientY - gesture.lastTapY) < 36;
            if (isDoubleTap) {
              e.preventDefault();
              resetZoom(true);
              gesture.lastTapTime = 0;
              lb.suppressBackdropClickUntil = now + 350;
            } else {
              gesture.lastTapTime = now;
              gesture.lastTapX = t.clientX;
              gesture.lastTapY = t.clientY;
            }
          }
        }

        if (gesture.moved || gesture.hadPinchInSession) {
          lb.suppressBackdropClickUntil = now + 350;
        }
        gesture.mode = "none";
        gesture.hadPinchInSession = false;
        gesture.moved = false;
      }
    };

    lightboxStage.addEventListener("touchend", onTouchFinish, { passive: false });
    lightboxStage.addEventListener("touchcancel", onTouchFinish, { passive: false });
  }

  function renderCrossBoardLinks(post) {
    if (!post || !Array.isArray(post.boardUrls) || post.boardUrls.length <= 1) return "";
    const validLinks = post.boardUrls
      .map((b) => ({ label: b && b.label, url: safeHttpUrl(b && b.url) }))
      .filter((b) => b.url);
    if (validLinks.length === 0) return "";
    return `
      <div>
        <span class="muted-small">🔗 此賣家跨多板同步刊登，已自動合併（各板原文直連）：</span>
        <div class="cross-links-row">
          ${validLinks
            .map(
              (b) =>
                `<a class="cross-link-pill" href="${escapeHtml(
                  b.url
                )}" target="_blank" rel="nofollow noopener noreferrer">${escapeHtml(b.label)} ↗</a>`
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function openItemModal(itemId) {
    const item = ITEMS_BY_ID.get(itemId);
    if (!item) return;
    const post = POSTS[item.postId];
    const isPinned = item.sourceType === "pinned_push";
    const siblings =
      item.sourceType === "article"
        ? [...getPostSiblings(item.postId)].sort((a, b) => {
            const ac = a.status === "closed" ? 1 : 0;
            const bc = b.status === "closed" ? 1 : 0;
            return ac - bc;
          })
        : [];
    const activeSibCount = siblings.filter(isItemActiveStatus).length;
    const hasClosedSib = siblings.length > activeSibCount;
    const itemBoards = Array.isArray(item.boards) ? item.boards : [];
    const boardSuffix = itemBoards.length > 0 ? ` · ${itemBoards.join(" / ")}板` : "";

    modalEyebrow.textContent = isPinned
      ? `📌 置底集中串推文${boardSuffix}`
      : `${item.category}${boardSuffix}`;
    modalTitle.textContent = item.title;

    const modalImages = Array.isArray(item.images)
      ? Array.from(new Set(item.images.map(safeHttpUrl).filter(Boolean)))
      : [];
    const hasModalImages = modalImages.length > 0;
    const mediaColHtml = hasModalImages
      ? `<div class="detail-media-col" id="detail-media-col">` +
        `<a class="detail-main-photo modal-gallery-link" id="detail-main-photo" data-gallery-idx="0" href="${escapeHtml(
          modalImages[0]
        )}" target="_blank" rel="nofollow noopener noreferrer" title="點擊放大檢視圖片（1 / ${
          modalImages.length
        }）">` +
        `<img class="card-media-bg" id="detail-main-bg" src="${escapeHtml(
          modalImages[0]
        )}" alt="" aria-hidden="true" decoding="async" referrerpolicy="no-referrer" />` +
        `<img class="card-media-fg" id="detail-main-fg" src="${escapeHtml(
          modalImages[0]
        )}" alt="${escapeHtml(item.title)} 實拍照片 1" decoding="async" referrerpolicy="no-referrer" />` +
        `<span class="detail-photo-hint num" id="detail-photo-hint">🔍 1 / ${modalImages.length}</span>` +
        `</a>` +
        (modalImages.length > 1
          ? `<div class="detail-thumb-strip" id="detail-thumb-strip" role="tablist" aria-label="預覽縮圖">` +
            modalImages
              .map(
                (url, idx) =>
                  `<button type="button" class="detail-thumb-btn ${
                    idx === 0 ? "is-active" : ""
                  }" data-thumb-idx="${idx}" role="tab" aria-selected="${
                    idx === 0 ? "true" : "false"
                  }" aria-label="預覽第 ${idx + 1} 張照片">` +
                  `<img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` +
                  `</button>`
              )
              .join("") +
            `</div>`
          : "") +
        `</div>`
      : "";

    const pinnedBoxHtml = isPinned
      ? `
        <div class="pinned-quote-box">
          <strong>📌 來自置底集中串推文（${escapeHtml(item.postedAt)}）</strong>
          <div class="pinned-quote-raw">${escapeHtml(item.author)}: ${escapeHtml(item.pushRaw)}</div>
          <span class="muted-small">PTT 網頁版無法直接定位至特定樓層，請點右下開啟置底原文後按 Ctrl+F 搜尋「${escapeHtml(
            item.author
          )}」，或直接複製賣家 ID 站內信聯繫。</span>
        </div>
      `
      : "";

    const siblingsHtml =
      siblings.length > 1
        ? `
        <div>
          <div class="modal-section-title">同篇貼文拆解（共 ${siblings.length} 件${
            hasClosedSib ? `，${activeSibCount} 件活躍` : ""
          }）</div>
          <div class="modal-siblings">
            ${siblings
              .map((sib) => {
                const sibCity = getItemCities(sib)
                  .slice(0, 1)
                  .map((c) => CITY_SHORT[c] || c)[0];
                const sibMeta = [sib.condition, sib.category]
                  .map((v) => String(v || "").trim())
                  .filter(Boolean)
                  .join(" · ");
                const sibPriceCls =
                  sib.intent === "free"
                    ? "is-free"
                    : sib.intent === "swap"
                    ? "is-swap"
                    : isNumericPrice(sib)
                    ? ""
                    : "is-muted";
                return `
              <div class="sibling-row is-subtle-row ${sib.id === item.id ? "is-current" : ""} ${
                  sib.status === "closed" ? "is-closed" : ""
                }">
                <div class="sibling-row-info">
                  <div class="sibling-row-title-line">
                    ${sibCity ? `<span class="sibling-city-tag">${escapeHtml(sibCity)}</span>` : ""}
                    ${renderSiblingStatusBadge(sib)}
                    <strong>${escapeHtml(sib.title)}</strong>
                  </div>
                  ${sibMeta ? `<div class="muted-small">${escapeHtml(sibMeta)}</div>` : ""}
                </div>
                <div class="sibling-row-actions">
                  <strong class="sibling-price num ${sibPriceCls}">${escapeHtml(formatPriceDisplay(sib))}</strong>
                  ${
                    sib.id === item.id
                      ? `<span class="mini-tag">目前檢視</span>`
                      : `<button type="button" class="btn-detail" data-jump-item="${escapeHtml(sib.id)}">查看</button>`
                  }
                </div>
              </div>
            `;
              })
              .join("")}
          </div>
        </div>
      `
        : "";

    const isOnline = isOnlineItem(item);
    const isShippingOnly = isShippingOnlyItem(item);
    const boardLabel = formatBoardLabels(itemBoards, post?.boardShort);

    let deliveryRowLabel;
    let deliveryRowValue;
    let timeRowLabel;
    let timeRowValue;

    if (isOnline) {
      deliveryRowLabel = "交易方式／刊登看板";
      deliveryRowValue = `線上轉贈（無須面交）${boardLabel ? ` · 刊登於 ${boardLabel}` : ""}`;
      timeRowLabel = "交付方式／條件";
      timeRowValue = `${item.meetupTime || "線上轉贈"}${
        item.pickupConstraints ? ` · ⚠ ${item.pickupConstraints}` : ""
      }`;
    } else if (isShippingOnly) {
      deliveryRowLabel = "交易方式／刊登看板";
      deliveryRowValue = `僅寄送／店到店（無須面交）${boardLabel ? ` · 刊登於 ${boardLabel}` : ""}`;
      timeRowLabel = "交付方式／條件";
      timeRowValue = `${item.meetupTime || "寄送／店到店"}${
        item.pickupConstraints ? ` · ⚠ ${item.pickupConstraints}` : ""
      }`;
    } else {
      const mrtText =
        item.mrtStations && item.mrtStations.length > 0
          ? `（近 ${item.mrtStations.map(formatTransitLabel).join("、")}）`
          : "";
      const modalSpots = formatMeetupSpots(item.meetupSpots || [], " ／ ");
      const modalDistricts =
        Array.isArray(item.districts) && item.districts.length > 0
          ? item.districts
          : getItemCities(item).map((c) => CITY_SHORT[c] || c);
      deliveryRowLabel = "詳細面交地點與區域";
      deliveryRowValue = `${formatDistrictAndSpots(modalDistricts, modalSpots, "｜")}${mrtText}`;
      timeRowLabel = "可面交時段／條件";
      timeRowValue = `${item.meetupTime || "站內信相約"}${
        item.pickupConstraints ? ` · ⚠ ${item.pickupConstraints}` : ""
      }`;
    }

    const itemAuthorNorm = normalizeAuthorId(item.author);
    const sellerActionCardHtml = itemAuthorNorm
      ? `
      <div class="seller-action-card">
        <div class="seller-action-info">
          <span class="seller-action-label">賣家 ID：</span>
          <strong class="seller-action-id mono">${escapeHtml(item.author)}</strong>
        </div>
        <div class="seller-action-btns">
          <button type="button" class="btn-copy btn-sm" id="copy-author-btn">📋 複製 ID</button>
          <button type="button" class="btn-danger-soft btn-sm" id="block-author-btn">🚫 封鎖此賣家</button>
        </div>
      </div>`
      : "";
    const itemFaved = isItemFavorited(item.id, PAGE_CFG.scope);
    const itemPriceCls =
      item.intent === "free"
        ? "is-free"
        : item.intent === "swap"
        ? "is-swap"
        : isNumericPrice(item)
        ? ""
        : "is-muted";

    const itemConditionText = String(item.condition || "").trim();
    const deliveryPillHtml = isOnline
      ? `<span class="detail-ship-pill">🌐 線上轉贈</span>`
      : isPhysicalShippingItem(item)
      ? `<span class="detail-ship-pill">📦 可寄送</span>`
      : "";
    const detailTimeText = String(item.meetupTime || "").trim();
    const showDetailTime =
      Boolean(detailTimeText) &&
      detailTimeText !== "站內信相約" &&
      detailTimeText !== "線上轉贈" &&
      detailTimeText !== "寄送／店到店";
    const constraintText = String(item.pickupConstraints || "").trim();
    const modalLocationValue = (() => {
      if (isOnline) {
        return `線上轉贈（無須面交）${boardLabel ? ` · 刊登於 ${boardLabel}` : ""}`;
      }
      if (isShippingOnly) {
        return `僅寄送／店到店（無須面交）${boardLabel ? ` · 刊登於 ${boardLabel}` : ""}`;
      }
      const mrtText =
        item.mrtStations && item.mrtStations.length > 0
          ? `（近 ${item.mrtStations.map(formatTransitLabel).join("、")}）`
          : "";
      const modalSpots = formatMeetupSpots(item.meetupSpots || [], " ／ ");
      const modalDistricts =
        Array.isArray(item.districts) && item.districts.length > 0
          ? item.districts
          : getItemCities(item).map((c) => CITY_SHORT[c] || c);
      return `${formatDistrictAndSpots(modalDistricts, modalSpots, "｜")}${mrtText}`;
    })();
    const modalItemCity = getItemCities(item)[0] || "";
    const modalBoardSub = itemBoards.length > 0 ? `${itemBoards.join(" / ")} 板` : "";
    modalEyebrow.textContent = [
      isPinned ? "📌 置底集中串" : item.category,
      modalBoardSub,
      modalItemCity ? CITY_SHORT[modalItemCity] || modalItemCity : "",
      item.postedAt,
    ]
      .filter(Boolean)
      .join(" · ");

    modalBody.innerHTML = `
      <div class="detail-hero-grid ${hasModalImages ? "has-media" : ""}" id="detail-hero-grid">
        ${mediaColHtml}
        <div class="detail-info-col">
          <div class="detail-price-row">
            <strong class="detail-price-lg num ${itemPriceCls}">${escapeHtml(formatPriceDisplay(item))}</strong>
            ${itemConditionText ? `<span class="detail-meta-pill">${escapeHtml(itemConditionText)}</span>` : ""}
            ${deliveryPillHtml}
          </div>

          <div class="detail-info-list">
            <div class="detail-info-row">
              <strong>${isOnline || isShippingOnly ? "交易方式：" : "面交地點："}</strong>
              <span>${escapeHtml(modalLocationValue)}</span>
            </div>
            ${
              showDetailTime
                ? `<div class="detail-info-row"><strong>可面交時段：</strong><span>${escapeHtml(detailTimeText)}</span></div>`
                : ""
            }
            ${
              constraintText
                ? `<div class="detail-info-row detail-info-warn"><strong>注意事項：</strong><span>${escapeHtml(constraintText)}</span></div>`
                : ""
            }
            ${
              String(item.summary || "").trim()
                ? `<p class="detail-summary">${escapeHtml(item.summary)}</p>`
                : ""
            }
          </div>

          ${pinnedBoxHtml}
          ${renderCrossBoardLinks(post)}
          ${sellerActionCardHtml}
        </div>
      </div>

      <div class="modal-footer-bar modal-footer-bar--split">
        <button type="button" class="fav-icon-btn fav-modal-btn ${
          itemFaved ? "is-favorited" : ""
        }" data-fav-toggle="${escapeHtml(item.id)}" aria-pressed="${
          itemFaved ? "true" : "false"
        }" aria-label="${itemFaved ? "取消收藏" : "加入收藏"}" title="${
          itemFaved ? "取消收藏" : "加入收藏"
        }">${itemFaved ? "★ 已加入收藏" : "⭐ 加入收藏"}</button>
        ${
          safeHttpUrl(post && post.pttUrl)
            ? `<a class="btn-primary-link" href="${escapeHtml(
                safeHttpUrl(post && post.pttUrl)
              )}" target="_blank" rel="nofollow noopener noreferrer">開啟 PTT 原文（站內信聯繫）↗</a>`
            : `<span class="ptt-link is-disabled">站內信查詢</span>`
        }
      </div>

      ${siblingsHtml}
    `;

    // 雙欄左圖切換與燈箱連動
    let activeGalleryUrls = modalImages.slice();
    let activeGalleryIdx = 0;
    const heroGridEl = document.getElementById("detail-hero-grid");
    const mediaColEl = document.getElementById("detail-media-col");
    const mainPhotoLink = document.getElementById("detail-main-photo");
    const mainBgImg = document.getElementById("detail-main-bg");
    const mainFgImg = document.getElementById("detail-main-fg");
    const photoHintEl = document.getElementById("detail-photo-hint");
    const thumbStripEl = document.getElementById("detail-thumb-strip");

    const syncMainPhotoView = (nextIdx) => {
      if (!mainPhotoLink || !mainFgImg || activeGalleryUrls.length === 0) return;
      const clamped = Math.min(activeGalleryUrls.length - 1, Math.max(0, nextIdx));
      activeGalleryIdx = clamped;
      const nextUrl = activeGalleryUrls[clamped];
      mainPhotoLink.href = nextUrl;
      mainPhotoLink.dataset.galleryIdx = String(clamped);
      mainPhotoLink.title = `點擊放大檢視圖片（${clamped + 1} / ${activeGalleryUrls.length}）`;
      if (mainBgImg) {
        mainBgImg.style.visibility = "";
        mainBgImg.src = nextUrl;
      }
      mainFgImg.src = nextUrl;
      mainFgImg.alt = `${item.title} 實拍照片 ${clamped + 1}`;
      if (photoHintEl) {
        photoHintEl.textContent = `🔍 ${clamped + 1} / ${activeGalleryUrls.length}`;
      }
      if (thumbStripEl) {
        thumbStripEl.querySelectorAll(".detail-thumb-btn").forEach((btn) => {
          const btnIdx = Number(btn.dataset.thumbIdx);
          const isAct = btnIdx === clamped;
          btn.classList.toggle("is-active", isAct);
          btn.setAttribute("aria-selected", String(isAct));
        });
      }
    };

    const removeBrokenModalImage = (brokenUrl) => {
      activeGalleryUrls = activeGalleryUrls.filter((u) => u !== brokenUrl);
      if (activeGalleryUrls.length === 0) {
        mediaColEl?.remove();
        heroGridEl?.classList.remove("has-media");
        return;
      }
      if (thumbStripEl) {
        thumbStripEl.innerHTML =
          activeGalleryUrls.length > 1
            ? activeGalleryUrls
                .map(
                  (url, idx) =>
                    `<button type="button" class="detail-thumb-btn ${
                      idx === 0 ? "is-active" : ""
                    }" data-thumb-idx="${idx}" role="tab" aria-selected="${
                      idx === 0 ? "true" : "false"
                    }" aria-label="預覽第 ${idx + 1} 張照片">` +
                    `<img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` +
                    `</button>`
                )
                .join("")
            : "";
        if (activeGalleryUrls.length <= 1) thumbStripEl.remove();
      }
      syncMainPhotoView(0);
    };

    if (mainBgImg) {
      mainBgImg.onerror = () => {
        mainBgImg.style.visibility = "hidden";
      };
    }
    if (mainFgImg) {
      mainFgImg.onerror = () => {
        const failedUrl = activeGalleryUrls[activeGalleryIdx];
        if (failedUrl) removeBrokenModalImage(failedUrl);
      };
    }
    if (mainPhotoLink) {
      mainPhotoLink.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        if (activeGalleryUrls.length === 0) return;
        openLightbox(activeGalleryUrls, activeGalleryIdx, item.title, mainPhotoLink);
      });
    }
    if (thumbStripEl) {
      thumbStripEl.addEventListener("click", (e) => {
        const btn = e.target.closest(".detail-thumb-btn");
        if (!btn) return;
        const idx = Number(btn.dataset.thumbIdx);
        if (Number.isFinite(idx)) syncMainPhotoView(idx);
      });
      thumbStripEl.querySelectorAll("img").forEach((img) => {
        img.onerror = () => {
          const btn = img.closest(".detail-thumb-btn");
          const idx = btn ? Number(btn.dataset.thumbIdx) : -1;
          const badUrl = activeGalleryUrls[idx];
          if (badUrl) removeBrokenModalImage(badUrl);
        };
      });
    }

    const copyBtn = document.getElementById("copy-author-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        copyText(item.author, "賣家 PTT ID");
      });
    }

    const blockBtn = document.getElementById("block-author-btn");
    if (blockBtn) {
      blockBtn.addEventListener("click", () => {
        blockAuthors([item.author], { showUndoToast: true });
        closeModal();
      });
    }

    modalBody.querySelectorAll("[data-fav-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetItem = ITEMS_BY_ID.get(btn.dataset.favToggle);
        if (targetItem) toggleFavoriteByItem(targetItem);
      });
    });

    modalBody.querySelectorAll("[data-jump-item]").forEach((btn) => {
      btn.addEventListener("click", () => openItemModal(btn.dataset.jumpItem));
    });

    showModal();
  }

  function openAuthorModal(authorRaw) {
    const norm = normalizeAuthorId(authorRaw);
    if (!norm) return;
    const allMatching =
      lastAuthorGroups.get(norm) ||
      getFilteredItems().filter((it) => normalizeAuthorId(it.author) === norm);
    const authorItems = [...allMatching].sort((a, b) => {
      const ac = a.status === "closed" ? 1 : 0;
      const bc = b.status === "closed" ? 1 : 0;
      if (ac !== bc) return ac - bc;
      return (b.postedTs || 0) - (a.postedTs || 0);
    });
    const authorDisplay = (authorItems[0] && authorItems[0].author) || String(authorRaw || norm);

    modalEyebrow.textContent = "同賣家物件彙整";
    modalTitle.innerHTML = `<span class="mono">@${escapeHtml(
      authorDisplay
    )}</span><span class="author-count-pill num">共 ${authorItems.length} 件符合條件</span>`;

    const rowsHtml =
      authorItems.length > 0
        ? authorItems
            .map((it) => {
              const cityLabel = getItemCities(it)
                .slice(0, 1)
                .map((c) => CITY_SHORT[c] || c)[0];
              const nonMeetup = getNonMeetupLabel(it);
              const meetupText = nonMeetup
                ? nonMeetup
                : it.mrtStations && it.mrtStations.length > 0
                ? formatTransitLabel(it.mrtStations[0])
                : formatMeetupSpots((it.meetupSpots || []).slice(0, 1), "／");
              const conditionText = String(it.condition || "").trim();
              const priceCls =
                it.intent === "free"
                  ? "is-free"
                  : it.intent === "swap"
                  ? "is-swap"
                  : isNumericPrice(it)
                  ? ""
                  : "is-muted";
              return `
                <div class="author-divider-row ${it.status === "closed" ? "is-closed" : ""}">
                  <div class="author-divider-main">
                    <div class="author-divider-title-line">
                      ${cityLabel ? `<span class="sibling-city-tag">${escapeHtml(cityLabel)}</span>` : ""}
                      ${renderSiblingStatusBadge(it)}
                      <button type="button" class="fav-title-btn" data-jump-item="${escapeHtml(
                        it.id
                      )}">${escapeHtml(it.title)}</button>
                    </div>
                    <div class="author-divider-meta">
                      ${conditionText ? `<span>${escapeHtml(conditionText)}</span>` : ""}
                      ${meetupText ? `<span>📍 ${escapeHtml(meetupText)}</span>` : ""}
                    </div>
                  </div>
                  <div class="author-divider-side">
                    <strong class="author-divider-price num ${priceCls}">${escapeHtml(
                      formatPriceDisplay(it)
                    )}</strong>
                    ${renderFavToggleBtnHtml(it.id, "", { compact: true })}
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="empty-state" style="padding:24px;">目前篩選條件下已無此賣家的物件。</div>`;

    modalBody.innerHTML = `
      <div class="seller-modal-banner">
        <span class="seller-modal-banner-text">若不想再看到此賣家的所有刊登物件，可直接一鍵封鎖：</span>
        <div class="seller-modal-banner-actions">
          <button type="button" class="btn-copy btn-sm" id="author-modal-copy-btn">📋 複製 ID</button>
          <button type="button" class="btn-danger-solid btn-sm" id="author-modal-block-btn">🚫 封鎖此賣家（隱藏全部 ${authorItems.length} 件）</button>
        </div>
      </div>
      <div class="author-divider-list">${rowsHtml}</div>
    `;

    document.getElementById("author-modal-copy-btn")?.addEventListener("click", () => {
      copyText(authorDisplay, "賣家 PTT ID");
    });
    document.getElementById("author-modal-block-btn")?.addEventListener("click", () => {
      blockAuthors([authorDisplay], { showUndoToast: true });
      closeModal();
    });
    modalBody.querySelectorAll("[data-fav-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetItem = ITEMS_BY_ID.get(btn.dataset.favToggle);
        if (targetItem) toggleFavoriteByItem(targetItem);
      });
    });
    modalBody.querySelectorAll("[data-jump-item]").forEach((btn) => {
      btn.addEventListener("click", () => openItemModal(btn.dataset.jumpItem));
    });

    showModal();
  }

  function renderFavoritesDrawerContent(activeScope = currentFavModalScope || "all") {
    currentFavModalScope = ["all", "trade", "give", "swap"].includes(activeScope)
      ? activeScope
      : "all";

    const countEl = document.getElementById("fav-drawer-count");
    const tabsEl = document.getElementById("fav-drawer-tabs");
    const summaryEl = document.getElementById("fav-drawer-summary");
    const clearOfflineBtn = document.getElementById("fav-drawer-clear-offline");
    const bodyEl = document.getElementById("favorites-drawer-body");
    if (!bodyEl) return;

    const counts = { all: favorites.length, trade: 0, give: 0, swap: 0 };
    let onlineInScope = 0;
    let offlineInScope = 0;
    let otherScopeCount = 0;

    for (const fav of favorites) {
      if (counts[fav.scope] !== undefined) counts[fav.scope] += 1;
      if (fav.scope === PAGE_CFG.scope) {
        if (hasLoadedLiveData) {
          if (findLiveItemForFavorite(fav)) onlineInScope += 1;
          else offlineInScope += 1;
        }
      } else {
        otherScopeCount += 1;
      }
    }

    if (countEl) countEl.textContent = String(favorites.length);

    if (tabsEl) {
      const tabs = [
        { key: "all", label: "全部" },
        { key: "trade", label: "二手交易" },
        { key: "give", label: "免費贈送" },
        { key: "swap", label: "以物易物" },
      ];
      tabsEl.innerHTML = tabs
        .map(
          (t) =>
            `<button type="button" class="fav-scope-tab ${
              currentFavModalScope === t.key ? "is-active" : ""
            }" data-fav-scope="${t.key}" role="tab" aria-selected="${
              currentFavModalScope === t.key ? "true" : "false"
            }">${t.label} <span class="num">${counts[t.key]}</span></button>`
        )
        .join("");

      tabsEl.querySelectorAll("[data-fav-scope]").forEach((btn) => {
        btn.addEventListener("click", () => {
          renderFavoritesDrawerContent(btn.dataset.favScope);
        });
      });
    }

    if (summaryEl) {
      if (!hasLoadedLiveData) {
        summaryEl.textContent = `本區同步中 · 共 ${favorites.length} 件`;
      } else {
        let text = `本區在線 ${onlineInScope} 件 · 已下架 ${offlineInScope} 件`;
        if (otherScopeCount > 0) text += ` · 其他專區 ${otherScopeCount} 件`;
        summaryEl.textContent = text;
      }
    }

    if (clearOfflineBtn) {
      clearOfflineBtn.classList.toggle("hidden", !(hasLoadedLiveData && offlineInScope > 0));
    }

    const filtered =
      currentFavModalScope === "all"
        ? favorites
        : favorites.filter((f) => f.scope === currentFavModalScope);

    if (filtered.length === 0) {
      bodyEl.innerHTML = `
        <div class="fav-empty-state">
          <div class="fav-empty-emoji" aria-hidden="true">⭐</div>
          <div class="fav-empty-title">此分類目前沒有收藏項目</div>
          <p class="fav-empty-desc">點擊物件旁的「☆ 收藏」，即可保存快照追蹤；物件下架後仍保留原文連結。</p>
        </div>
      `;
      return;
    }

    bodyEl.innerHTML = filtered
      .map((fav) => {
        const isSameScope = fav.scope === PAGE_CFG.scope;
        const liveItem = isSameScope ? findLiveItemForFavorite(fav) : null;
        const isOffline = isSameScope && hasLoadedLiveData && !liveItem;
        const scopeMeta = SCOPE_META[fav.scope] || { label: fav.scope, path: "/ptt/" };
        const pttUrl = safeHttpUrl((liveItem && POSTS[liveItem.postId]?.pttUrl) || fav.pttUrl);
        const displayPrice = liveItem ? formatPriceDisplay(liveItem) : fav.priceDisplay;
        const citiesArr =
          liveItem && getItemCities(liveItem).length > 0
            ? getItemCities(liveItem)
            : fav.cities || [];
        const cityShort = citiesArr.length > 0 ? CITY_SHORT[citiesArr[0]] || citiesArr[0] : "";
        const authorStr = (liveItem && liveItem.author) || fav.author || "";
        const authorNorm = normalizeAuthorId(authorStr);
        const blockedFlag = isAuthorBlocked(authorStr);

        let statusBadgeHtml = "";
        if (liveItem) {
          if (liveItem.status === "closed") {
            const closedLabel =
              liveItem.intent === "free"
                ? "已贈出"
                : liveItem.intent === "swap"
                ? "已換出"
                : "已售出";
            statusBadgeHtml = `<span class="fav-badge fav-badge-sold">${closedLabel}</span>`;
          } else if (liveItem.status === "pending") {
            statusBadgeHtml = `<span class="list-status-pill is-pending">洽談中</span>`;
          } else {
            statusBadgeHtml = `<span class="fav-badge fav-badge-live">線上同步中</span>`;
          }
        } else if (isOffline) {
          statusBadgeHtml = `<span class="fav-badge fav-badge-offline">已下架（保留快照）</span>`;
        } else {
          statusBadgeHtml = `<span class="fav-badge fav-badge-scope">${escapeHtml(
            scopeMeta.label
          )}快照</span>`;
        }

        const blockedBadgeHtml = blockedFlag
          ? `<span class="fav-badge fav-badge-blocked">已封鎖</span>`
          : "";
        const titleText = liveItem ? liveItem.title : fav.title;
        const titleHtml = liveItem
          ? `<button type="button" class="fav-title-btn fav-card-title" data-fav-open-live="${escapeHtml(
              liveItem.id
            )}">${escapeHtml(titleText)}</button>`
          : `<div class="fav-title-text fav-card-title">${escapeHtml(titleText)}</div>`;

        const priceCls = isOffline
          ? "is-muted"
          : liveItem
          ? liveItem.intent === "free"
            ? "is-free"
            : liveItem.intent === "swap"
            ? "is-swap"
            : isNumericPrice(liveItem)
            ? ""
            : "is-muted"
          : /\d/.test(String(displayPrice || ""))
          ? ""
          : "is-muted";

        const scopeLinkHtml = !isSameScope
          ? `<a class="fav-scope-link-text" href="${escapeHtml(scopeMeta.path)}">前往${escapeHtml(
              scopeMeta.label
            )}</a>`
          : "";

        return `
          <article class="fav-card ${isOffline ? "is-offline" : ""}">
            <div class="fav-card-top">
              <div class="fav-row-badges">
                ${cityShort ? `<span class="fav-city-tag">${escapeHtml(cityShort)}</span>` : ""}
                ${statusBadgeHtml}
                ${blockedBadgeHtml}
              </div>
              <button type="button" class="fav-card-remove" data-fav-remove-scope="${escapeHtml(
                fav.scope
              )}" data-fav-remove-id="${escapeHtml(fav.id)}" title="移除收藏" aria-label="移除收藏">✕</button>
            </div>
            ${titleHtml}
            <div class="fav-card-foot">
              <div class="fav-card-meta">
                <strong class="fav-card-price num ${priceCls}">${escapeHtml(displayPrice)}</strong>
                ${authorNorm ? `<span class="fav-card-author mono">@${escapeHtml(authorStr)}</span>` : ""}
              </div>
              <div class="fav-card-links">
                ${scopeLinkHtml}
                ${
                  pttUrl
                    ? `<a class="fav-origin-link num" href="${escapeHtml(
                        pttUrl
                      )}" target="_blank" rel="nofollow noopener noreferrer">PTT 原文 ↗</a>`
                    : ""
                }
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    bodyEl.querySelectorAll("[data-fav-open-live]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.favOpenLive;
        closeFavoritesDrawer({ restoreFocus: false, immediate: true });
        lastTriggerEl = document.getElementById("favorites-open-btn");
        openItemModal(targetId);
      });
    });

    bodyEl.querySelectorAll("[data-fav-remove-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        removeFavorite(btn.dataset.favRemoveScope, btn.dataset.favRemoveId);
        showToast("已取消收藏");
        renderFavoritesDrawerContent(currentFavModalScope);
      });
    });
  }

  function openFavoritesDrawer(activeScope = currentFavModalScope || "all") {
    const drawerEl = document.getElementById("favorites-drawer");
    if (!drawerEl) return;
    if (favDrawerCloseTimer) {
      clearTimeout(favDrawerCloseTimer);
      favDrawerCloseTimer = null;
    }
    closeFilterPanels(false);
    isFavDrawerOpen = true;
    favDrawerReturnFocusEl = document.getElementById("favorites-open-btn");
    favDrawerReturnFocusEl?.setAttribute("aria-expanded", "true");

    renderFavoritesDrawerContent(activeScope);

    drawerEl.classList.remove("hidden");
    document.documentElement.classList.add("fav-drawer-open");
    document.body.classList.add("fav-drawer-open");
    void drawerEl.offsetWidth;
    drawerEl.classList.add("is-open");

    document.getElementById("favorites-drawer-close")?.focus();
  }

  function closeFavoritesDrawer({ restoreFocus = true, immediate = false } = {}) {
    const drawerEl = document.getElementById("favorites-drawer");
    if (!drawerEl) return;
    if (favDrawerCloseTimer) {
      clearTimeout(favDrawerCloseTimer);
      favDrawerCloseTimer = null;
    }
    if (!isFavDrawerOpen && drawerEl.classList.contains("hidden")) return;

    isFavDrawerOpen = false;
    document.getElementById("favorites-open-btn")?.setAttribute("aria-expanded", "false");
    drawerEl.classList.remove("is-open");
    document.documentElement.classList.remove("fav-drawer-open");
    document.body.classList.remove("fav-drawer-open");

    const finishHide = () => {
      if (!isFavDrawerOpen) {
        drawerEl.classList.add("hidden");
      }
    };

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (immediate || reduceMotion) {
      finishHide();
    } else {
      favDrawerCloseTimer = setTimeout(() => {
        favDrawerCloseTimer = null;
        finishHide();
      }, 240);
    }

    const detailModalOpen = Boolean(modalEl && !modalEl.classList.contains("hidden"));
    if (restoreFocus && !detailModalOpen) {
      const target = favDrawerReturnFocusEl || document.getElementById("favorites-open-btn");
      if (target && target.isConnected && typeof target.focus === "function") {
        target.focus();
      }
    }
    favDrawerReturnFocusEl = null;
  }

  function openPostModal(postId) {
    const post = POSTS[postId];
    if (!post) return;
    const siblings = [...getPostSiblings(postId)].sort((a, b) => {
      const ac = a.status === "closed" ? 1 : 0;
      const bc = b.status === "closed" ? 1 : 0;
      return ac - bc;
    });
    const activeSibCount = siblings.filter(isItemActiveStatus).length;
    const hasClosedSib = siblings.length > activeSibCount;

    const postBoards = Array.isArray(post.boards)
      ? post.boards
      : post.board
      ? [post.board]
      : [];
    modalEyebrow.textContent = `一文多賣拆解${postBoards.length > 0 ? ` · ${postBoards.join(" / ")}板` : ""}`;
    modalTitle.textContent = post.title;

    const allNonMeetup = siblings.length > 0 && siblings.every((it) => isNonMeetupItem(it));
    const allOnline = allNonMeetup && siblings.every((it) => isOnlineItem(it));
    const allShippingOnly = allNonMeetup && siblings.every((it) => isShippingOnlyItem(it));
    const postBoardLabel = formatBoardLabels(postBoards, post.boardShort);
    const postDeliveryLabel = allNonMeetup ? "交易方式與備註" : "詳細面交地點與備註";
    const postDeliverySummary = allNonMeetup
      ? `${
          allOnline
            ? "線上轉贈（無須面交）"
            : allShippingOnly
            ? "僅寄送／店到店（無須面交）"
            : "線上轉贈／僅寄送（無須面交）"
        }${postBoardLabel ? ` · 刊登於 ${postBoardLabel}` : ""}`
      : post.meetupSummary || "";

    modalBody.innerHTML = `
      <div class="modal-info-grid">
        <div>
          <span class="label">賣家 PTT ID</span>
          <strong>${escapeHtml(post.author)}</strong>
        </div>
        <div>
          <span class="label">發文日期</span>
          <strong class="num">${escapeHtml(post.postedAt)}</strong>
        </div>
        <div style="grid-column: 1 / -1;">
          <span class="label">${escapeHtml(postDeliveryLabel)}</span>
          <strong>${escapeHtml(postDeliverySummary)}</strong>${
            String(post.note || "").trim() ? ` — ${escapeHtml(post.note)}` : ""
          }
        </div>
      </div>

      ${renderCrossBoardLinks(post)}

      <div>
        <div class="modal-section-title">一文多賣拆解（共 ${siblings.length} 件${
          hasClosedSib ? `，${activeSibCount} 件活躍` : ""
        }）</div>
        <div class="modal-siblings">
          ${siblings
            .map((it) => {
              const sibMeta = [it.condition, it.summary]
                .map((v) => String(v || "").trim())
                .filter(Boolean)
                .join(" · ");
              return `
          <div class="sibling-row ${it.status === "closed" ? "is-closed" : ""}">
            <div>
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                ${renderSiblingStatusBadge(it)}
                <strong>${escapeHtml(it.title)}</strong>
              </div>
              ${sibMeta ? `<div class="muted-small">${escapeHtml(sibMeta)}</div>` : ""}
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
              <strong class="num">${escapeHtml(formatPriceDisplay(it))}</strong>
              <button type="button" class="btn-detail" data-jump-item="${escapeHtml(it.id)}">看詳情</button>
            </div>
          </div>
        `;
            })
            .join("")}
        </div>
      </div>

      <div class="modal-footer-bar">
        <div class="modal-footer-actions-left">
          <button type="button" class="btn-copy" id="copy-post-author">📋 複製賣家 ID（${escapeHtml(
            post.author
          )}）</button>
          ${
            normalizeAuthorId(post.author)
              ? `<button type="button" class="btn-danger-ghost" id="block-post-author-btn">🚫 封鎖此賣家</button>`
              : ""
          }
        </div>
        ${
          safeHttpUrl(post.pttUrl)
            ? `<a class="btn-primary-link" href="${escapeHtml(
                safeHttpUrl(post.pttUrl)
              )}" target="_blank" rel="nofollow noopener noreferrer">前往 PTT 文章本人 ↗</a>`
            : `<span class="ptt-link is-disabled">站內信查詢</span>`
        }
      </div>
    `;

    document.getElementById("copy-post-author")?.addEventListener("click", () => {
      copyText(post.author, "賣家 PTT ID");
    });
    document.getElementById("block-post-author-btn")?.addEventListener("click", () => {
      blockAuthors([post.author], { showUndoToast: true });
      closeModal();
    });

    modalBody.querySelectorAll("[data-jump-item]").forEach((btn) => {
      btn.addEventListener("click", () => openItemModal(btn.dataset.jumpItem));
    });

    showModal();
  }

  function openRulesModal() {
    const localBoards = BOARDS.filter((b) => b && !b.isNationwide && b.city !== "全國");
    modalEyebrow.textContent = "爬蟲排程與收錄口徑參考";
    modalTitle.textContent = `各地方板交易日與清文規則總表（目前收錄 ${localBoards.length} 板）`;

    modalBody.innerHTML = `
      <p class="muted-small" style="margin:0;">
        以下整理自實測抓取之台灣各縣市地方板規則。部分看板有特定買賣日或每週例行清文機制（如內湖、松山、文山每週清文；中壢、高雄買賣集中置底；台南 3C 與票券設雙置底串），因此排程會同步解析置底集中串推文。
      </p>
      <div style="overflow-x:auto;">
        <table class="rules-table">
          <thead>
            <tr>
              <th>縣市</th>
              <th>看板</th>
              <th>涵蓋區域</th>
              <th>買賣開放日</th>
              <th>例行清文</th>
              <th>置底集中串</th>
            </tr>
          </thead>
          <tbody>
            ${localBoards
              .map(
                (b) => `
              <tr>
                <td>${escapeHtml(b.city || "台北市")}</td>
                <td><strong>${escapeHtml(b.id)}</strong></td>
                <td>${escapeHtml(formatPlaceText(b.district))}</td>
                <td>${escapeHtml(b.tradeDays)}</td>
                <td>${b.autoPurged ? "⚠ 每週定期刪" : "否"}</td>
                <td>${b.hasPinnedThread ? "📌 已納入解析" : "—"}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    showModal();
  }

  function openSubscribeModal() {
    modalEyebrow.textContent = "生活圈即時追蹤（原型預覽）";
    modalTitle.textContent = "訂閱目前篩選條件的新物件通知";

    const distText = hasLocationSelection()
      ? formatLocationPillLabel().replace(/^📍\s*/, "")
      : `全台 ${BOARDS.length || 45} 板`;
    const intentText =
      state.intent === "all"
        ? "全部類型（贈送＋出售＋交換）"
        : INTENT_META[state.intent]?.label || state.intent;
    const keywordText = state.search.trim() || "（不限關鍵字）";

    modalBody.innerHTML = `
      <div class="subscribe-preview">
        <div><strong>追蹤區域：</strong>${escapeHtml(distText)}</div>
        <div><strong>交易類型：</strong>${escapeHtml(intentText)}</div>
        <div><strong>物品分類：</strong>${escapeHtml(state.category)}</div>
        <div><strong>關鍵字：</strong>${escapeHtml(keywordText)}</div>
      </div>

      <div class="subscribe-channels">
        <button type="button" class="channel-card" data-channel="Telegram Bot">
          <span>✈️</span>
          <span>串接 Telegram 即時推播</span>
        </button>
        <button type="button" class="channel-card" data-channel="LINE 通知">
          <span>💬</span>
          <span>串接 LINE Notify / OA</span>
        </button>
      </div>

      <p class="muted-small" style="margin:0;">
        接上正式爬蟲排程後，只要所選生活圈出現符合條件的新文章或置底推文，即可在數分鐘內推送連結與縮圖。
      </p>
    `;

    modalBody.querySelectorAll("[data-channel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        showToast(`已模擬建立 ${btn.dataset.channel} 追蹤規則！`);
        closeModal();
      });
    });

    showModal();
  }

  function syncThemeIcons() {
    const theme = document.documentElement.getAttribute("data-theme") || "light";
    document.getElementById("theme-icon-moon")?.classList.toggle("hidden", theme === "dark");
    document.getElementById("theme-icon-sun")?.classList.toggle("hidden", theme !== "dark");
    document.getElementById("theme-toggle")?.setAttribute("aria-pressed", String(theme === "dark"));
  }

  function syncSegGroupActive(selector, isMatch) {
    document.querySelectorAll(selector).forEach((b) => {
      const active = Boolean(isMatch(b));
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
  }

  // ---------- Popover / Bottom Sheet 面板控制 ----------

  const PANEL_MAP = {
    location: { panelId: "location-panel", triggerId: "location-filter-btn" },
    category: { panelId: "category-panel", triggerId: "category-filter-btn" },
    more: { panelId: "more-panel", triggerId: "more-filter-btn" },
    mobile: { panelId: "mobile-filter-drawer", triggerId: "mobile-filter-open-btn" },
  };

  const MOBILE_MOUNT_SPECS = [
    { elId: "intent-tabs", slotId: "mobile-slot-intent" },
    { elId: "sort-select", slotId: "mobile-slot-sort" },
    { elId: "loc-delivery-toggles", slotId: "mobile-slot-delivery" },
    { elId: "loc-panel-body", slotId: "mobile-slot-location" },
    { elId: "category-pills", slotId: "mobile-slot-category" },
    { elId: "more-panel-body", slotId: "mobile-slot-more" },
  ];
  const desktopAnchors = new Map();
  let mountedForMobile = null;

  function isMobileSheetMode() {
    return window.innerWidth <= 768;
  }

  function syncFilterPanelsMount() {
    const mobile = isMobileSheetMode();
    if (mountedForMobile === mobile) return;

    for (const { elId, slotId } of MOBILE_MOUNT_SPECS) {
      const el = document.getElementById(elId);
      if (!el) continue;
      if (!desktopAnchors.has(elId) && el.parentNode) {
        const anchor = document.createComment(`desktop-anchor:${elId}`);
        el.parentNode.insertBefore(anchor, el);
        desktopAnchors.set(elId, anchor);
      }

      if (mobile) {
        const slot = document.getElementById(slotId);
        if (slot && el.parentNode !== slot) {
          slot.appendChild(el);
        }
      } else {
        const anchor = desktopAnchors.get(elId);
        if (anchor && anchor.parentNode) {
          anchor.parentNode.insertBefore(el, anchor.nextSibling);
        }
      }
    }

    mountedForMobile = mobile;
  }

  function syncTopbarOffsetVar() {
    const topbar = document.querySelector(".sr-topbar");
    const h = topbar ? topbar.offsetHeight : 56;
    document.documentElement.style.setProperty("--sr-topbar-actual-h", `${h}px`);
  }

  function positionDesktopPopover(name) {
    const meta = PANEL_MAP[name];
    if (!meta) return;
    const panel = document.getElementById(meta.panelId);
    const trigger = document.getElementById(meta.triggerId);
    if (!panel || !trigger || panel.classList.contains("hidden")) return;

    if (isMobileSheetMode()) {
      panel.style.top = "";
      panel.style.left = "";
      return;
    }

    const rect = trigger.getBoundingClientRect();
    const panelW = panel.offsetWidth || (name === "location" ? 560 : 320);
    const panelH = panel.offsetHeight || 420;
    const margin = 12;
    const maxLeft = Math.max(margin, window.innerWidth - panelW - margin);
    const left = Math.min(Math.max(margin, rect.left), maxLeft);
    const desiredTop = rect.bottom + 8;
    const maxTop = Math.max(margin, window.innerHeight - panelH - margin);
    const top = Math.min(desiredTop, maxTop);

    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
  }

  function setMobileDrawerLock(locked) {
    document.body.classList.toggle("mobile-drawer-open", Boolean(locked));
    document.documentElement.classList.toggle("mobile-drawer-open", Boolean(locked));
  }

  function closeFilterPanels(restoreFocus = false) {
    const prev = state.openPanel;
    state.openPanel = null;
    const backdrop = document.getElementById("filter-sheet-backdrop");
    if (backdrop) backdrop.classList.add("hidden");
    setMobileDrawerLock(false);

    Object.values(PANEL_MAP).forEach(({ panelId, triggerId }) => {
      const panel = document.getElementById(panelId);
      const trigger = document.getElementById(triggerId);
      if (panel) {
        panel.classList.add("hidden");
        panel.setAttribute("aria-modal", "false");
        panel.style.top = "";
        panel.style.left = "";
      }
      if (trigger) {
        trigger.setAttribute("aria-expanded", "false");
      }
    });

    if (restoreFocus && prev && PANEL_MAP[prev]) {
      document.getElementById(PANEL_MAP[prev].triggerId)?.focus();
    }
  }

  function openFilterPanel(name) {
    const meta = PANEL_MAP[name];
    if (!meta) return;
    if (name === "mobile" && !isMobileSheetMode()) return;
    if (state.openPanel === name) {
      closeFilterPanels();
      return;
    }

    syncFilterPanelsMount();
    closeFilterPanels(false);
    state.openPanel = name;
    const panel = document.getElementById(meta.panelId);
    const trigger = document.getElementById(meta.triggerId);
    const backdrop = document.getElementById("filter-sheet-backdrop");
    if (!panel || !trigger) return;

    const mobile = isMobileSheetMode();
    panel.classList.remove("hidden");
    panel.setAttribute("aria-modal", mobile ? "true" : "false");
    trigger.setAttribute("aria-expanded", "true");

    if (mobile) {
      if (backdrop) backdrop.classList.remove("hidden");
      setMobileDrawerLock(true);
    } else {
      if (backdrop) backdrop.classList.add("hidden");
      setMobileDrawerLock(false);
      positionDesktopPopover(name);
    }
  }

  function renderAll() {
    renderFilterBarUI();
    renderLocationPanel();
    renderCategoryPills();
    renderItems();
  }

  function updateHeaderStats() {
    const activeTotal = ITEMS.filter((x) => {
      const statusOk = x.status === "available" || x.status === "pending" || !x.status;
      if (!statusOk || isAuthorBlocked(x.author)) return false;
      if (PAGE_CFG.defaultCity && !getItemCities(x).includes(PAGE_CFG.defaultCity)) {
        return false;
      }
      if (PAGE_CFG.defaultCategory && x.category !== PAGE_CFG.defaultCategory) {
        return false;
      }
      return true;
    }).length;
    const headerActiveEl = document.getElementById("header-active-count");
    if (headerActiveEl) headerActiveEl.textContent = activeTotal;
    const headerSyncEl = document.getElementById("header-sync-time");
    if (headerSyncEl) headerSyncEl.textContent = formatSyncTime(LAST_SYNC);
  }

  function openBoardRulesIfNeeded(shouldScroll) {
    const target = document.getElementById("board-rules");
    if (!target) return;
    if (target.tagName === "DETAILS") {
      target.open = true;
    }
    if (shouldScroll) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function resetAllFilters() {
    const searchInput = document.getElementById("search-input");
    state.search = "";
    state.intent = PAGE_CFG.defaultIntent || "all";
    state.source = "all";
    state.selectedCities.clear();
    state.selectedDistrictsByCity.clear();
    state.expandedDistrictCity = null;
    if (PAGE_CFG.defaultCity && getKnownCities().includes(PAGE_CFG.defaultCity)) {
      state.selectedCities.add(PAGE_CFG.defaultCity);
    }
    state.category = PAGE_CFG.defaultCategory || "全部";
    state.activeOnly = true;
    state.includeShipping = false;
    state.includeOnline = false;
    state.collapseAuthor = true;
    saveCollapseAuthorPref(true);
    state.sort = "newest";
    saveLocationPreference();
    resetToFirstPage();

    if (searchInput) searchInput.value = "";
    const activeChk = document.getElementById("filter-active-only");
    if (activeChk) activeChk.checked = true;
    const collapseChk = document.getElementById("filter-collapse-author");
    if (collapseChk) collapseChk.checked = true;
    const sortSel = document.getElementById("sort-select");
    if (sortSel) sortSel.value = "newest";

    document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.intent === state.intent);
    });
    syncSegGroupActive("#source-switcher .seg-btn", (b) => b.dataset.source === "all");

    renderAll();
  }

  async function refreshLiveData() {
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") return false;
    const primaryUrl = PAGE_CFG.dataPath || "/ptt/data/market.json";
    const candidates =
      primaryUrl === "/ptt/data/market.json"
        ? [primaryUrl]
        : [primaryUrl, "/ptt/data/market.json"];
    for (const dataUrl of candidates) {
      try {
        const res = await fetch(dataUrl, { cache: "no-cache" });
        if (!res.ok) continue;
        const fresh = await res.json();
        if (fresh && Array.isArray(fresh.ITEMS)) {
          hasLoadedLiveData = true;
          applyMarketData(fresh);
          updateHeaderStats();
          return true;
        }
      } catch (_) {
        // try next fallback URL
      }
    }
    return false;
  }

  function applySavedLocationPreferenceIfEligible() {
    if (isStaticSeoSubpage() || hasUrlLocationParam) return;
    try {
      const raw = localStorage.getItem(LOCATION_PREF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const validCities = new Set(getKnownCities());
          if (Array.isArray(parsed.cities)) {
            for (const c of parsed.cities) {
              const norm = normalizeCityName(c);
              if (norm && validCities.has(norm)) {
                state.selectedCities.add(norm);
              }
            }
          }
          if (parsed.districts && typeof parsed.districts === "object") {
            for (const [rawCity, distList] of Object.entries(parsed.districts)) {
              const norm = normalizeCityName(rawCity);
              if (!norm || !validCities.has(norm) || state.selectedCities.has(norm)) continue;
              if (Array.isArray(distList) && distList.length > 0) {
                const cleanSet = new Set(
                  distList.map((d) => String(d || "").trim()).filter(Boolean)
                );
                if (cleanSet.size > 0) {
                  state.selectedDistrictsByCity.set(norm, cleanSet);
                }
              }
            }
          }
          if (typeof parsed.ship === "boolean") {
            state.includeShipping = parsed.ship;
          }
          if (PAGE_CFG.scope !== "trade" && typeof parsed.online === "boolean") {
            state.includeOnline = parsed.online;
          }
          return;
        }
      }

      // 向下相容舊版單一縣市記憶
      const legacyCity = localStorage.getItem(LEGACY_CITY_STORAGE_KEY);
      const normLegacy = normalizeCityName(legacyCity);
      if (normLegacy && getKnownCities().includes(normLegacy)) {
        state.selectedCities.add(normLegacy);
      }
    } catch (_) {}
  }

  function parseInitialUrlParams(searchInput) {
    const params = new URLSearchParams(window.location.search);
    const knownCities = getKnownCities();

    const citiesParam = params.get("cities");
    const legacyCityParam = params.get("city");
    const districtParam = params.get("district");
    const districtsParam = params.get("districts");
    const shipParam = params.get("ship");
    const onlineParam = params.get("online");

    const hasAnyLocInUrl = Boolean(
      citiesParam || legacyCityParam || districtParam || districtsParam || shipParam || onlineParam
    );

    if (hasAnyLocInUrl) {
      hasUrlLocationParam = true;
      // URL 帶地區條件時覆蓋專頁 defaultCity（僅在明確傳了城市或區參數時清除）
      if (citiesParam || legacyCityParam || districtParam || districtsParam) {
        state.selectedCities.clear();
        state.selectedDistrictsByCity.clear();
      }
    }

    const parsedFullCities = new Set();
    if (citiesParam) {
      for (const token of citiesParam.split(",")) {
        const norm = normalizeCityName(token);
        if (norm && knownCities.includes(norm)) {
          parsedFullCities.add(norm);
        }
      }
    } else if (legacyCityParam) {
      const norm = normalizeCityName(legacyCityParam);
      if (norm && knownCities.includes(norm)) {
        parsedFullCities.add(norm);
      }
    }

    // 單一縣市向下相容：?cities=台北&district=大安區,信義區 或 ?city=台北市&district=大安區
    if (districtParam && districtParam.trim()) {
      const distTokens = districtParam
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);
      if (distTokens.length > 0) {
        const targetCity =
          parsedFullCities.size === 1
            ? Array.from(parsedFullCities)[0]
            : PAGE_CFG.defaultCity && knownCities.includes(PAGE_CFG.defaultCity)
            ? PAGE_CFG.defaultCity
            : null;
        if (targetCity) {
          parsedFullCities.delete(targetCity);
          state.selectedDistrictsByCity.set(targetCity, new Set(distTokens));
        }
      }
    }

    for (const c of parsedFullCities) {
      state.selectedCities.add(c);
    }

    // 跨縣市格式：?districts=台北:士林區,新北:三重區
    if (districtsParam && districtsParam.trim()) {
      for (const token of districtsParam.split(",")) {
        const idx = token.indexOf(":");
        if (idx <= 0) continue;
        const rawCity = token.slice(0, idx).trim();
        const rawDist = token.slice(idx + 1).trim();
        const norm = normalizeCityName(rawCity);
        if (!norm || !knownCities.includes(norm) || !rawDist) continue;
        state.selectedCities.delete(norm);
        if (!state.selectedDistrictsByCity.has(norm)) {
          state.selectedDistrictsByCity.set(norm, new Set());
        }
        state.selectedDistrictsByCity.get(norm).add(rawDist);
      }
    }

    if (shipParam === "1" || shipParam === "true") {
      state.includeShipping = true;
    }
    if (PAGE_CFG.scope !== "trade" && (onlineParam === "1" || onlineParam === "true")) {
      state.includeOnline = true;
    }

    const paramCategory = params.get("category");
    if (paramCategory && paramCategory.trim()) {
      const cat = paramCategory.trim();
      if (!hasLoadedLiveData || CATEGORIES.includes(cat)) {
        state.category = cat;
      } else {
        state.category = PAGE_CFG.defaultCategory || "全部";
      }
    }

    const paramSource = params.get("source");
    if (paramSource && ["all", "article", "pinned_push"].includes(paramSource)) {
      state.source = paramSource;
      syncSegGroupActive("#source-switcher .seg-btn", (b) => b.dataset.source === paramSource);
    }

    if (params.get("active") === "0") {
      state.activeOnly = false;
      const activeChk = document.getElementById("filter-active-only");
      if (activeChk) activeChk.checked = false;
    }

    const paramSort = params.get("sort");
    if (
      PAGE_CFG.scope === "trade" &&
      paramSort &&
      ["newest", "price-asc", "price-desc"].includes(paramSort)
    ) {
      state.sort = paramSort;
      const sortSel = document.getElementById("sort-select");
      if (sortSel) sortSel.value = paramSort;
    }

    const paramQuery = params.get("q");
    if (paramQuery && paramQuery.trim()) {
      state.search = paramQuery.trim();
      if (searchInput) searchInput.value = state.search;
    }

    const paramPage = Number.parseInt(params.get("page") || "", 10);
    if (Number.isFinite(paramPage) && paramPage > 1) {
      state.page = paramPage;
    }

    const paramPer = Number.parseInt(params.get("per") || "", 10);
    if (VALID_PER_PAGES.includes(paramPer)) {
      state.perPage = paramPer;
    }
    const perPageSelect = document.getElementById("per-page-select");
    if (perPageSelect) {
      perPageSelect.value = String(state.perPage);
    }

    const paramIntent = params.get("intent");
    if (paramIntent) {
      const matchingTab = document.querySelector(
        `#intent-tabs .intent-tab[data-intent="${CSS.escape(paramIntent)}"]`
      );
      if (matchingTab) {
        state.intent = paramIntent;
        document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => {
          b.classList.toggle("active", b === matchingTab);
        });
      }
    }
  }

  function bindLocationPanelEvents() {
    const body = document.getElementById("loc-panel-body");
    if (!body) return;

    body.addEventListener("change", (e) => {
      const chk = e.target.closest(".loc-region-checkbox");
      if (!chk) return;
      userInteractedBeforeLoad = true;
      const grp = REGION_BY_ID[chk.dataset.regionId];
      if (!grp) return;
      const cities = (grp.cities || []).map((c) => c.city);
      const curState = getRegionCheckState(grp);

      if (curState === "all") {
        for (const c of cities) {
          state.selectedCities.delete(c);
          state.selectedDistrictsByCity.delete(c);
        }
      } else {
        for (const c of cities) {
          state.selectedCities.add(c);
          state.selectedDistrictsByCity.delete(c);
        }
      }
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });

    body.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-city-toggle]");
      if (toggleBtn) {
        const city = toggleBtn.dataset.cityToggle;
        if (!city) return;
        userInteractedBeforeLoad = true;
        const isFull = state.selectedCities.has(city);
        const hasPartial = (state.selectedDistrictsByCity.get(city)?.size || 0) > 0;

        if (isFull) {
          state.selectedCities.delete(city);
        } else if (hasPartial) {
          state.selectedDistrictsByCity.delete(city);
          state.selectedCities.add(city);
        } else {
          state.selectedCities.add(city);
        }
        saveLocationPreference();
        resetToFirstPage();
        renderAll();
        return;
      }

      const expandBtn = e.target.closest("[data-city-expand]");
      if (expandBtn) {
        const city = expandBtn.dataset.cityExpand;
        if (!city) return;
        state.expandedDistrictCity = state.expandedDistrictCity === city ? null : city;
        renderLocationPanel();
        return;
      }

      const distBtn = e.target.closest("[data-district-city][data-district-name]");
      if (distBtn) {
        const city = distBtn.dataset.districtCity;
        const dist = distBtn.dataset.districtName;
        if (!city || !dist) return;
        userInteractedBeforeLoad = true;

        if (state.selectedCities.has(city)) {
          state.selectedCities.delete(city);
          state.selectedDistrictsByCity.set(city, new Set([dist]));
        } else {
          if (!state.selectedDistrictsByCity.has(city)) {
            state.selectedDistrictsByCity.set(city, new Set());
          }
          const dSet = state.selectedDistrictsByCity.get(city);
          if (dSet.has(dist)) dSet.delete(dist);
          else dSet.add(dist);
          if (dSet.size === 0) state.selectedDistrictsByCity.delete(city);
        }
        saveLocationPreference();
        resetToFirstPage();
        renderAll();
        return;
      }

      const selectAllBtn = e.target.closest("[data-drawer-select-all]");
      if (selectAllBtn) {
        const city = selectAllBtn.dataset.drawerSelectAll;
        if (!city) return;
        userInteractedBeforeLoad = true;
        state.selectedDistrictsByCity.delete(city);
        state.selectedCities.add(city);
        saveLocationPreference();
        resetToFirstPage();
        renderAll();
        return;
      }

      const clearDrawerBtn = e.target.closest("[data-drawer-clear]");
      if (clearDrawerBtn) {
        const city = clearDrawerBtn.dataset.drawerClear;
        if (!city) return;
        userInteractedBeforeLoad = true;
        state.selectedDistrictsByCity.delete(city);
        state.selectedCities.delete(city);
        saveLocationPreference();
        resetToFirstPage();
        renderAll();
      }
    });

    document.getElementById("loc-panel-all-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      state.selectedCities.clear();
      state.selectedDistrictsByCity.clear();
      state.expandedDistrictCity = null;
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("loc-panel-clear-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      state.selectedCities.clear();
      state.selectedDistrictsByCity.clear();
      state.expandedDistrictCity = null;
      state.includeShipping = false;
      state.includeOnline = false;
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("loc-panel-apply-btn")?.addEventListener("click", () => {
      closeFilterPanels();
    });

    document.getElementById("loc-panel-close-btn")?.addEventListener("click", () => {
      closeFilterPanels(true);
    });

    document.getElementById("loc-foot-shipping")?.addEventListener("change", (e) => {
      userInteractedBeforeLoad = true;
      state.includeShipping = e.target.checked;
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("loc-foot-online")?.addEventListener("change", (e) => {
      userInteractedBeforeLoad = true;
      state.includeOnline = e.target.checked;
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });
  }

  async function init() {
    syncThemeIcons();
    syncTopbarOffsetVar();
    syncFavoritesHeaderBadge();
    renderBlockedAuthorsUI();

    const collapseAuthorInitChk = document.getElementById("filter-collapse-author");
    if (collapseAuthorInitChk) collapseAuthorInitChk.checked = Boolean(state.collapseAuthor);

    const favOpenBtn = document.getElementById("favorites-open-btn");
    if (favOpenBtn) {
      favOpenBtn.addEventListener("click", () => {
        openFavoritesDrawer("all");
      });
    }

    const favDrawerEl = document.getElementById("favorites-drawer");
    document.getElementById("favorites-drawer-close")?.addEventListener("click", () => {
      closeFavoritesDrawer({ restoreFocus: true });
    });
    if (favDrawerEl) {
      favDrawerEl.addEventListener("click", (e) => {
        if (e.target === favDrawerEl) {
          closeFavoritesDrawer({ restoreFocus: true });
        }
      });
    }
    document.getElementById("fav-drawer-clear-offline")?.addEventListener("click", () => {
      const removed = clearOfflineFavoritesInScope();
      if (removed > 0) showToast(`已清除 ${removed} 筆本區已下架快照`);
      renderFavoritesDrawerContent(currentFavModalScope);
    });

    document.getElementById("blocked-hidden-hint")?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (isMobileSheetMode()) {
        if (state.openPanel !== "mobile") openFilterPanel("mobile");
        requestAnimationFrame(() => {
          document
            .querySelector(".blocked-authors-section")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      } else {
        if (state.openPanel !== "more") openFilterPanel("more");
        requestAnimationFrame(() => {
          document
            .querySelector(".blocked-authors-section")
            ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
    });

    // 慢速載入防呆：即時 JSON 尚未載入完成前點擊 SSR 卡片收藏鈕
    const itemsContainerEl = document.getElementById("items-container");
    if (itemsContainerEl) {
      itemsContainerEl.addEventListener("click", (e) => {
        const favBtn = e.target.closest("[data-fav-toggle]");
        if (!favBtn) return;
        if (ITEMS_BY_ID.size === 0) {
          e.preventDefault();
          e.stopPropagation();
          showToast("資料載入中，請稍候再試");
        }
      });
    }

    const themeToggleBtn = document.getElementById("theme-toggle");
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") || "light";
        const next = cur === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try {
          localStorage.setItem("taipei_market_theme", next);
          localStorage.setItem("twdr_theme", next);
          localStorage.setItem("ecoupon_theme", next);
        } catch (_) {}
        syncThemeIcons();
      });
    }

    const searchInput = document.getElementById("search-input");
    let searchTimer = null;
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        userInteractedBeforeLoad = true;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          state.search = e.target.value;
          resetToFirstPage();
          renderAll();
        }, 200);
      });
    }

    // 套用靜態專頁預設篩選條件（如 /ptt/trade/taipei/、/ptt/trade/taichung/、/ptt/trade/appliances/）
    const knownCities = getKnownCities();
    if (PAGE_CFG.defaultCity && knownCities.includes(PAGE_CFG.defaultCity)) {
      state.selectedCities.add(PAGE_CFG.defaultCity);
    }
    if (PAGE_CFG.defaultCategory) {
      state.category = PAGE_CFG.defaultCategory;
    }
    if (PAGE_CFG.defaultIntent) {
      state.intent = PAGE_CFG.defaultIntent;
      document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.intent === PAGE_CFG.defaultIntent);
      });
    }

    parseInitialUrlParams(searchInput);

    // 桌機與手機預設皆為卡片模式（與 SSR 輸出一致，消除手機首屏翻版 CLS）
    if (!userChoseView) {
      state.view = "card";
      syncSegGroupActive(".view-switcher .seg-btn", (b) => b.dataset.view === state.view);
    }

    document.addEventListener("keydown", (e) => {
      if (lb.isOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeLightbox();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (lb.index > 0) showSlide(lb.index - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          if (lb.index < lb.images.length - 1) showSlide(lb.index + 1);
        }
        return;
      }
      const isModalOpen = Boolean(modalEl && !modalEl.classList.contains("hidden"));
      if (
        e.key === "/" &&
        !isModalOpen &&
        !isFavDrawerOpen &&
        !state.openPanel &&
        searchInput &&
        document.activeElement !== searchInput &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === "Escape") {
        if (isFavDrawerOpen) {
          closeFavoritesDrawer({ restoreFocus: true });
          return;
        }
        if (state.openPanel) {
          closeFilterPanels(true);
        }
        closeModal();
      }
    });

    // 點擊外部關閉桌機 Popover（須相容 innerHTML 重繪後原始 e.target 脫離 DOM 的情況）
    document.addEventListener("click", (e) => {
      if (!state.openPanel || isMobileSheetMode()) return;
      const meta = PANEL_MAP[state.openPanel];
      if (!meta) return;
      const panel = document.getElementById(meta.panelId);
      const trigger = document.getElementById(meta.triggerId);
      const path = typeof e.composedPath === "function" ? e.composedPath() : [];
      if (panel && (panel.contains(e.target) || path.includes(panel))) return;
      if (trigger && (trigger.contains(e.target) || path.includes(trigger))) return;
      if (e.target && e.target.nodeType === 1 && !e.target.isConnected) return;
      closeFilterPanels(false);
    });

    const sheetBackdrop = document.getElementById("filter-sheet-backdrop");
    if (sheetBackdrop) {
      sheetBackdrop.addEventListener("click", () => {
        closeFilterPanels(false);
      });
      sheetBackdrop.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
        },
        { passive: false }
      );
      sheetBackdrop.addEventListener(
        "touchmove",
        (e) => {
          e.preventDefault();
        },
        { passive: false }
      );
    }

    document.getElementById("location-filter-btn")?.addEventListener("click", () => {
      openFilterPanel("location");
    });

    document.getElementById("category-filter-btn")?.addEventListener("click", () => {
      openFilterPanel("category");
    });

    document.getElementById("more-filter-btn")?.addEventListener("click", () => {
      openFilterPanel("more");
    });

    document.getElementById("mobile-filter-open-btn")?.addEventListener("click", () => {
      openFilterPanel("mobile");
    });
    document.getElementById("mobile-filter-summary-text")?.addEventListener("click", () => {
      openFilterPanel("mobile");
    });
    document.getElementById("mobile-filter-reset-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      resetAllFilters();
    });
    document.getElementById("mobile-drawer-close-btn")?.addEventListener("click", () => {
      closeFilterPanels(true);
    });
    document.getElementById("mobile-drawer-apply-btn")?.addEventListener("click", () => {
      closeFilterPanels(false);
    });
    document.getElementById("mobile-drawer-reset-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      resetAllFilters();
    });
    document.getElementById("mobile-loc-all-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      state.selectedCities.clear();
      state.selectedDistrictsByCity.clear();
      state.expandedDistrictCity = null;
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("cat-panel-close-btn")?.addEventListener("click", () => {
      closeFilterPanels(true);
    });
    document.getElementById("cat-panel-apply-btn")?.addEventListener("click", () => {
      closeFilterPanels(false);
    });
    document.getElementById("more-panel-close-btn")?.addEventListener("click", () => {
      closeFilterPanels(true);
    });
    document.getElementById("more-panel-apply-btn")?.addEventListener("click", () => {
      closeFilterPanels(false);
    });
    document.getElementById("more-panel-reset-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      state.source = "all";
      state.activeOnly = true;
      state.collapseAuthor = true;
      saveCollapseAuthorPref(true);
      const activeChk = document.getElementById("filter-active-only");
      if (activeChk) activeChk.checked = true;
      const collapseChk = document.getElementById("filter-collapse-author");
      if (collapseChk) collapseChk.checked = true;
      syncSegGroupActive("#source-switcher .seg-btn", (b) => b.dataset.source === "all");
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("shipping-filter-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      state.includeShipping = !state.includeShipping;
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("online-filter-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      state.includeOnline = !state.includeOnline;
      saveLocationPreference();
      resetToFirstPage();
      renderAll();
    });

    bindLocationPanelEvents();

    document.querySelectorAll("#intent-tabs .intent-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.intent = btn.dataset.intent;
        resetToFirstPage();
        renderAll();
      });
    });

    document.querySelectorAll("#source-switcher .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        userInteractedBeforeLoad = true;
        syncSegGroupActive("#source-switcher .seg-btn", (b) => b === btn);
        state.source = btn.dataset.source;
        resetToFirstPage();
        renderAll();
      });
    });

    document.getElementById("filter-active-only")?.addEventListener("change", (e) => {
      userInteractedBeforeLoad = true;
      state.activeOnly = e.target.checked;
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("filter-collapse-author")?.addEventListener("change", (e) => {
      userInteractedBeforeLoad = true;
      state.collapseAuthor = e.target.checked;
      saveCollapseAuthorPref(state.collapseAuthor);
      resetToFirstPage();
      renderAll();
    });

    const blockedInputEl = document.getElementById("blocked-author-input");
    const submitBlockedInput = () => {
      if (!blockedInputEl) return;
      const raw = String(blockedInputEl.value || "").trim();
      if (!raw) return;
      const tokens = raw.split(/[\s,，、;；]+/).filter(Boolean);
      if (tokens.length > 0) {
        blockAuthors(tokens);
      }
      blockedInputEl.value = "";
    };
    document.getElementById("blocked-author-add-btn")?.addEventListener("click", submitBlockedInput);
    blockedInputEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitBlockedInput();
      }
    });
    document.getElementById("blocked-authors-list")?.addEventListener("click", (e) => {
      const rmBtn = e.target.closest("[data-unblock-author]");
      if (!rmBtn) return;
      unblockAuthor(rmBtn.dataset.unblockAuthor);
    });
    document.getElementById("blocked-authors-clear-btn")?.addEventListener("click", () => {
      clearBlockedAuthors();
    });

    window.addEventListener("storage", (e) => {
      if (e.key === BLOCKED_AUTHORS_KEY) {
        blockedAuthors = loadBlockedAuthorsFromStorage();
        blockedAuthorsSet = new Set(blockedAuthors);
        renderBlockedAuthorsUI();
        updateHeaderStats();
        renderAll();
      } else if (e.key === FAVORITES_KEY) {
        favorites = loadFavoritesFromStorage();
        favoriteKeySet = new Set(favorites.map((f) => getFavKey(f.scope, f.id)));
        syncFavoritesHeaderBadge();
        favorites.forEach((f) => {
          if (f.scope === PAGE_CFG.scope) syncFavoriteButtonsInDom(f.id, f.scope);
        });
        if (isFavDrawerOpen) renderFavoritesDrawerContent(currentFavModalScope);
        renderItems();
      } else if (e.key === COLLAPSE_AUTHOR_KEY) {
        state.collapseAuthor = loadCollapseAuthorPref();
        const collapseChk = document.getElementById("filter-collapse-author");
        if (collapseChk) collapseChk.checked = Boolean(state.collapseAuthor);
        renderAll();
      }
    });

    document.getElementById("sort-select")?.addEventListener("change", (e) => {
      userInteractedBeforeLoad = true;
      state.sort = e.target.value;
      resetToFirstPage();
      renderFilterBarUI();
      renderItems();
    });

    const perPageSelect = document.getElementById("per-page-select");
    if (perPageSelect) {
      perPageSelect.addEventListener("change", (e) => {
        userInteractedBeforeLoad = true;
        const nextPer = Number.parseInt(e.target.value, 10);
        state.perPage = VALID_PER_PAGES.includes(nextPer) ? nextPer : 24;
        resetToFirstPage();
        renderItems();
      });
    }

    document.querySelectorAll(".view-switcher .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncSegGroupActive(".view-switcher .seg-btn", (b) => b === btn);
        userChoseView = true;
        state.view = btn.dataset.view;
        renderItems();
      });
    });

    document.getElementById("reset-filters-btn")?.addEventListener("click", () => {
      userInteractedBeforeLoad = true;
      resetAllFilters();
    });

    document.querySelectorAll('a[href="#board-rules"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        if (window.location.hash !== "#board-rules" && window.history?.replaceState) {
          window.history.replaceState(null, "", "#board-rules");
        }
        openBoardRulesIfNeeded(true);
      });
    });

    window.addEventListener("hashchange", () => {
      if (window.location.hash === "#board-rules") {
        openBoardRulesIfNeeded(true);
      }
    });

    if (window.location.hash === "#board-rules") {
      openBoardRulesIfNeeded(true);
    }

    document.getElementById("filter-bar-scroll")?.addEventListener(
      "scroll",
      syncFilterBarScrollFade,
      { passive: true }
    );

    if (typeof ResizeObserver === "function") {
      const topbarEl = document.querySelector(".sr-topbar");
      if (topbarEl) {
        new ResizeObserver(syncTopbarOffsetVar).observe(topbarEl);
      }
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        syncTopbarOffsetVar();
        syncFilterBarScrollFade();
      });
    }

    window.addEventListener("resize", () => {
      syncTopbarOffsetVar();
      syncFilterPanelsMount();
      syncFilterBarScrollFade();
      if (state.openPanel) {
        const mobile = isMobileSheetMode();
        if ((mobile && state.openPanel !== "mobile") || (!mobile && state.openPanel === "mobile")) {
          closeFilterPanels(false);
        } else {
          const backdrop = document.getElementById("filter-sheet-backdrop");
          if (backdrop) backdrop.classList.toggle("hidden", !mobile);
          setMobileDrawerLock(mobile);
          if (!mobile) positionDesktopPopover(state.openPanel);
        }
      }
      if (lb.isOpen && lb.scale > 1.01) {
        const clamped = clampPan(lb.tx, lb.ty, lb.scale);
        lb.tx = clamped.tx;
        lb.ty = clamped.ty;
        applyTransform(false);
      }
    });

    window.addEventListener(
      "scroll",
      () => {
        if (state.openPanel && !isMobileSheetMode()) {
          positionDesktopPopover(state.openPanel);
        }
      },
      { passive: true }
    );

    initLightboxEvents();

    const modalCloseBtn = document.getElementById("modal-close");
    if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
    if (modalEl) {
      modalEl.addEventListener("click", (e) => {
        if (e.target === modalEl) closeModal();
      });
    }

    syncFilterPanelsMount();

    if (ITEMS.length > 0) {
      hasLoadedLiveData = true;
      reconcileFavoritesWithLiveData();
      syncFavoritesHeaderBadge();
      updateHeaderStats();
      applySavedLocationPreferenceIfEligible();
      renderAll();
    } else {
      const loaded = await refreshLiveData();
      if (loaded || hasLoadedLiveData) {
        reconcileFavoritesWithLiveData();
        syncFavoritesHeaderBadge();
        if (!userInteractedBeforeLoad) {
          if (PAGE_CFG.defaultCity && !hasUrlLocationParam && getKnownCities().includes(PAGE_CFG.defaultCity)) {
            state.selectedCities.add(PAGE_CFG.defaultCity);
          }
          // Re-apply URL validation now that BOARDS and CATEGORIES have loaded
          parseInitialUrlParams(searchInput);
          applySavedLocationPreferenceIfEligible();
        }
        renderAll();
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
