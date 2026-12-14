(function () {
  const PAGE_CFG = window.PTT_MARKET_PAGE || { scope: "all" };
  let LAST_SYNC = "";
  let BOARDS = [];
  let CATEGORIES = ["全部"];
  let POSTS = {};
  let ITEMS = [];
  let BOARD_BY_ID = {};

  function applyMarketData(data) {
    if (!data) return;
    LAST_SYNC = data.LAST_SYNC || "";
    BOARDS = Array.isArray(data.BOARDS) ? data.BOARDS : [];
    CATEGORIES = Array.isArray(data.CATEGORIES) && data.CATEGORIES.length > 0 ? data.CATEGORIES : ["全部"];
    POSTS = data.POSTS || {};
    ITEMS = (data.ITEMS || []).filter((item) => {
      if (PAGE_CFG.scope === "give") return item.intent === "free";
      if (PAGE_CFG.scope === "trade") return item.intent === "sell" || item.intent === "swap";
      return true;
    });
    BOARD_BY_ID = Object.fromEntries(BOARDS.map((b) => [b.id, b]));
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
    寵物: "🐾",
  };

  const INTENT_META = {
    free: { label: "免費贈送", cls: "intent-free" },
    sell: { label: "二手出售", cls: "intent-sell" },
    swap: { label: "以物易物", cls: "intent-swap" },
  };

  const VALID_PER_PAGES = [24, 48, 96];

  const LAST_CITY_STORAGE_KEY = "twdr_market_last_city";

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

  const CITY_SHORT = {};
  for (const grp of REGION_GROUPS) {
    for (const entry of grp.cities || []) {
      if (entry && entry.city) CITY_SHORT[entry.city] = entry.short || entry.city;
    }
  }

  function getKnownCities() {
    const set = new Set(Object.keys(CITY_SHORT));
    for (const b of BOARDS) {
      if (b && b.city) set.add(b.city);
    }
    return Array.from(set);
  }

  let initialUrlCity = null;
  let hasUrlLocationParam = false;

  const state = {
    search: "",
    intent: "all",
    source: "all",
    city: "all", // all | 台北市 | 新北市 | 基隆市 | 桃園市 | 台中市 | 台南市 | 高雄市
    districts: new Set(),
    category: "全部",
    activeOnly: true,
    shippingOnly: false,
    hideReseller: true,
    sort: "newest",
    view: "card",
    filtersCollapsed: false,
    desktopSidebarCollapsed: false,
    districtsExpanded: false,
    categoriesExpanded: false,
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
      .replace(/"/g, "&quot;");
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

  function savePreferredCity(city) {
    if (PAGE_CFG.defaultCity) return;
    try {
      if (!city || city === "all") {
        localStorage.removeItem(LAST_CITY_STORAGE_KEY);
      } else {
        localStorage.setItem(LAST_CITY_STORAGE_KEY, city);
      }
    } catch (_) {}
  }

  function syncShippingCardUI() {
    const card = document.getElementById("shipping-quick-card");
    if (card) card.classList.toggle("is-active", Boolean(state.shippingOnly));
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

  function isOnlineItem(item) {
    return Boolean(item && item.deliveryMode === "online");
  }

  function isShippingOnlyItem(item) {
    return Boolean(item && item.deliveryMode === "shipping_only");
  }

  function isNonMeetupItem(item) {
    return isOnlineItem(item) || isShippingOnlyItem(item);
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

  function syncPaginationUrl() {
    if (typeof window === "undefined" || !window.history || !window.history.replaceState) return;
    try {
      const url = new URL(window.location.href);
      if (state.page > 1) url.searchParams.set("page", String(state.page));
      else url.searchParams.delete("page");

      if (state.perPage !== 24) url.searchParams.set("per", String(state.perPage));
      else url.searchParams.delete("per");

      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      const curUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== curUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    } catch (_) {}
  }

  function resetToFirstPage() {
    state.page = 1;
    syncPaginationUrl();
  }

  function scrollToItemsTop() {
    const mainArea = document.querySelector(".market-main-area") || document.getElementById("items-container");
    if (!mainArea) return;
    const topbar = document.querySelector(".sr-topbar");
    const offset = (topbar ? topbar.offsetHeight : 56) + 8;
    const top = Math.max(0, mainArea.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, behavior: "smooth" });
  }

  function getPostSiblings(postId) {
    return ITEMS.filter((it) => it.postId === postId);
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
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

  function matchesBaseFilters(item, overrides = {}) {
    const intent = overrides.intent ?? state.intent;
    const source = overrides.source ?? state.source;
    const city = overrides.city ?? state.city;
    const districts = overrides.districts ?? state.districts;
    const category = overrides.category ?? state.category;

    if (state.activeOnly && item.status !== "available" && item.status !== "pending") {
      return false;
    }
    if (state.shippingOnly && !item.shipping) return false;
    if (state.hideReseller && item.isReseller) return false;

    if (intent !== "all" && item.intent !== intent) return false;
    if (source !== "all" && item.sourceType !== source) return false;

    if (city !== "all") {
      const itemCities =
        Array.isArray(item.cities) && item.cities.length > 0
          ? item.cities
          : [BOARD_BY_ID[item.boards[0]]?.city].filter(Boolean);
      if (!itemCities.includes(city)) return false;
    }

    if (districts.size > 0) {
      const itemDistricts = Array.isArray(item.districts) ? item.districts : [];
      const hit = itemDistricts.some((d) => districts.has(d));
      if (!hit) return false;
    }

    if (category !== "全部" && item.category !== category) return false;

    const q = state.search.trim().toLowerCase();
    if (q) {
      const post = POSTS[item.postId];
      const deliverySearchText = isOnlineItem(item)
        ? "線上轉贈 無須面交"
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
        item.districts.join(" "),
        item.boards.join(" "),
        item.tags.join(" "),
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
      if (state.sort === "newest") return b.postedTs - a.postedTs;

      if (state.sort === "free-first") {
        const order = { free: 0, swap: 1, sell: 2 };
        if (order[a.intent] !== order[b.intent]) return order[a.intent] - order[b.intent];
        return b.postedTs - a.postedTs;
      }

      if (state.sort === "price-asc") {
        const pa = a.price == null ? Number.MAX_SAFE_INTEGER : a.price;
        const pb = b.price == null ? Number.MAX_SAFE_INTEGER : b.price;
        if (pa !== pb) return pa - pb;
        return b.postedTs - a.postedTs;
      }

      if (state.sort === "price-desc") {
        const pa = a.price == null ? -1 : a.price;
        const pb = b.price == null ? -1 : b.price;
        if (pa !== pb) return pb - pa;
        return b.postedTs - a.postedTs;
      }

      return 0;
    });

    return list;
  }

  function hasCustomFilters() {
    return (
      state.search.trim() !== "" ||
      state.intent !== "all" ||
      state.source !== "all" ||
      state.city !== "all" ||
      state.districts.size > 0 ||
      state.category !== "全部" ||
      !state.activeOnly ||
      state.shippingOnly ||
      !state.hideReseller
    );
  }

  // ---------- 渲染篩選器 ----------

  function getCityTotalCounts() {
    const counts = {};
    let total = 0;
    for (const it of ITEMS) {
      if (!matchesBaseFilters(it, {
        intent: "all",
        source: "all",
        city: "all",
        districts: new Set(),
        category: "全部",
      })) {
        continue;
      }
      total++;
      const cList =
        Array.isArray(it.cities) && it.cities.length > 0
          ? it.cities
          : [BOARD_BY_ID[it.boards[0]]?.city].filter(Boolean);
      for (const c of cList) {
        if (c) counts[c] = (counts[c] || 0) + 1;
      }
    }
    return { counts, total };
  }

  function applyCitySelection(nextCity, persist = true) {
    state.city = nextCity || "all";
    state.districts.clear();
    state.districtsExpanded = false;
    if (persist) savePreferredCity(state.city);
    resetToFirstPage();
    renderAll();
  }

  function renderCityTabs() {
    const switcher = document.getElementById("city-switcher");
    if (!switcher) return;

    const { counts, total } = getCityTotalCounts();
    const listedCities = new Set();
    const groupsToRender = REGION_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      cities: (g.cities || []).filter((c) => {
        listedCities.add(c.city);
        const cnt = counts[c.city] || 0;
        return (
          cnt > 0 ||
          c.city === PAGE_CFG.defaultCity ||
          c.city === initialUrlCity ||
          c.city === state.city
        );
      }),
    })).filter((g) => g.cities.length > 0);

    // 若資料中出現未定義在六大生活圈的額外縣市，補充在最後
    const extraCities = getKnownCities().filter((c) => {
      if (listedCities.has(c)) return false;
      const cnt = counts[c] || 0;
      return cnt > 0 || c === PAGE_CFG.defaultCity || c === initialUrlCity || c === state.city;
    });
    if (extraCities.length > 0) {
      groupsToRender.push({
        id: "other",
        label: "其他地區",
        cities: extraCities.map((c) => ({ city: c, short: CITY_SHORT[c] || c })),
      });
    }

    const allActive = state.city === "all";
    const allBtnHtml = `
      <button type="button" class="seg-btn city-all-btn ${allActive ? "active" : ""}" data-city="all" aria-label="全部地區" title="全部縣市地區">
        <span>全部地區</span>
        <span class="pill-count num">${total}</span>
      </button>
    `;

    const groupsHtml = groupsToRender
      .map((grp) => {
        const btns = grp.cities
          .map((c) => {
            const cnt = counts[c.city] || 0;
            const active = state.city === c.city;
            const distBadge =
              active && state.districts.size > 0
                ? `<span class="city-selected-dot num">${state.districts.size}</span>`
                : `<span class="pill-count num">${cnt}</span>`;
            return `
              <button type="button" class="seg-btn city-btn ${active ? "active" : ""}" data-city="${escapeHtml(
              c.city
            )}" aria-label="${escapeHtml(c.city)}" title="${escapeHtml(c.city)}（${cnt} 件）">
                <span>${escapeHtml(c.short)}</span>
                ${distBadge}
              </button>
            `;
          })
          .join("");
        return `
          <div class="region-group" data-region="${escapeHtml(grp.id)}">
            <div class="region-group-label">${escapeHtml(grp.label)}</div>
            <div class="region-city-grid">${btns}</div>
          </div>
        `;
      })
      .join("");

    switcher.innerHTML = `${allBtnHtml}${groupsHtml}`;
    switcher.querySelectorAll("[data-city]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextCity = btn.dataset.city || "all";
        applyCitySelection(nextCity, true);
      });
    });
  }

  function renderIntentCounts() {
    const intents = ["all", "free", "sell", "swap"];
    intents.forEach((key) => {
      const count = ITEMS.filter((it) => matchesBaseFilters(it, { intent: key })).length;
      const badge = document.querySelector(`[data-count-for="${key}"]`);
      if (badge) badge.textContent = count;
    });
  }

  function renderDistrictPills() {
    const el = document.getElementById("district-pills");
    const toggleBtn = document.getElementById("toggle-districts-btn");
    const toggleLabel = document.getElementById("toggle-districts-label");
    if (!el) return;

    if (state.city === "all" && state.districts.size === 0) {
      if (toggleBtn) toggleBtn.classList.add("hidden");
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const districtCounts = new Map();
    for (const it of ITEMS) {
      if (!matchesBaseFilters(it, { districts: new Set() })) continue;
      const dList = Array.isArray(it.districts) ? it.districts : [];
      const seenInItem = new Set();
      for (const rawD of dList) {
        const d = String(rawD || "").trim();
        if (!d || seenInItem.has(d)) continue;
        seenInItem.add(d);
        districtCounts.set(d, (districtCounts.get(d) || 0) + 1);
      }
    }

    // 保留使用者已勾選但目前受其他條件影響變 0 的項目以便取消，其餘 0 件強制隱藏
    for (const sel of state.districts) {
      if (!districtCounts.has(sel)) districtCounts.set(sel, 0);
    }

    const concrete = [];
    const unspecified = [];
    for (const [district, count] of districtCounts.entries()) {
      if (count <= 0 && !state.districts.has(district)) continue;
      if (/^全/.test(district)) unspecified.push({ district, count });
      else concrete.push({ district, count });
    }

    concrete.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.district.localeCompare(b.district, "zh-Hant");
    });
    unspecified.sort((a, b) => b.count - a.count);

    const entries = [...concrete, ...unspecified];
    const hideSubToggle = entries.length < 2 && state.districts.size === 0;
    if (toggleBtn) toggleBtn.classList.toggle("hidden", hideSubToggle);
    if (hideSubToggle) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const expanded = state.districtsExpanded;
    el.classList.toggle("hidden", !expanded);
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", String(expanded));
      toggleBtn.classList.toggle("has-selection", !expanded && state.districts.size > 0);
      const arrow = toggleBtn.querySelector(".sidebar-subtoggle-arrow");
      if (arrow) arrow.textContent = expanded ? "▴" : "▾";
    }
    if (toggleLabel) {
      const selCount = state.districts.size;
      if (expanded) {
        toggleLabel.textContent = selCount > 0 ? `收合行政區（已選 ${selCount} 區）` : "收合行政區";
      } else {
        toggleLabel.textContent =
          selCount > 0
            ? `展開行政區細選（已選 ${selCount} 區）`
            : `展開行政區細選（${entries.length} 區）`;
      }
    }

    const html = entries.map(({ district, count }) => {
      const active = state.districts.has(district);
      const label = formatDistrictPillLabel(district);
      const isEmpty = count === 0 && !active;
      return `
        <button type="button" class="pill-btn ${active ? "active" : ""} ${isEmpty ? "is-empty" : ""}" data-district="${escapeHtml(
        district
      )}" ${isEmpty ? 'disabled aria-disabled="true"' : ""}>
          <span>${escapeHtml(label)}</span>
          <span class="pill-count num">${count}</span>
        </button>
      `;
    });

    if (state.districts.size > 0) {
      html.push(`<button type="button" class="pill-btn pill-clear" id="clear-districts-btn">清除已選區域（${state.districts.size}）✕</button>`);
    }

    el.innerHTML = html.join("");

    el.querySelectorAll("[data-district]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const d = btn.dataset.district;
        if (state.districts.has(d)) state.districts.delete(d);
        else state.districts.add(d);
        resetToFirstPage();
        renderAll();
      });
    });

    const clearBtn = document.getElementById("clear-districts-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.districts.clear();
        resetToFirstPage();
        renderAll();
      });
    }
  }

  function renderCategoryPills() {
    const allWrap = document.getElementById("category-all-wrap");
    const el = document.getElementById("category-pills");
    const toggleBtn = document.getElementById("toggle-categories-btn");
    const toggleLabel = document.getElementById("toggle-categories-label");
    if (!el) return;

    const buildCatBtn = (cat) => {
      const active = state.category === cat;
      const count = ITEMS.filter((it) => matchesBaseFilters(it, { category: cat })).length;
      const emoji = cat === "全部" ? "" : `${CATEGORY_EMOJI[cat] || "📦"} `;
      return `
        <button type="button" class="pill-btn ${active ? "active" : ""}" data-category="${escapeHtml(cat)}">
          <span>${emoji}${escapeHtml(cat)}</span>
          <span class="pill-count num">${count}</span>
        </button>
      `;
    };

    const expanded = state.categoriesExpanded;
    el.classList.toggle("hidden", !expanded);
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", String(expanded));
      toggleBtn.classList.toggle("has-selection", !expanded && state.category !== "全部");
      const arrow = toggleBtn.querySelector(".sidebar-subtoggle-arrow");
      if (arrow) arrow.textContent = expanded ? "▴" : "▾";
    }
    if (toggleLabel) {
      if (expanded) {
        toggleLabel.textContent = "收合分類";
      } else {
        toggleLabel.textContent =
          state.category !== "全部" ? `展開細項分類（目前：${state.category}）` : "展開細項分類";
      }
    }

    if (allWrap) {
      allWrap.innerHTML = CATEGORIES.includes("全部") ? buildCatBtn("全部") : "";
      el.innerHTML = CATEGORIES.filter((cat) => cat !== "全部").map(buildCatBtn).join("");
    } else {
      el.innerHTML = CATEGORIES.map(buildCatBtn).join("");
    }

    const bindContainer = (container) => {
      if (!container) return;
      container.querySelectorAll("[data-category]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.category = btn.dataset.category;
          resetToFirstPage();
          renderAll();
        });
      });
    };
    bindContainer(allWrap);
    bindContainer(el);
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

    const formattedDistricts = (item.districts || []).map((d) => formatPlaceText(d));
    const districtLabel =
      formattedDistricts.length <= 2
        ? formattedDistricts.map((d) => d.replace("區", "")).join(" · ")
        : `${formattedDistricts
            .slice(0, 2)
            .map((d) => d.replace("區", ""))
            .join(" · ")} 等 ${formattedDistricts.length} 區`;

    const spotsText = formatMeetupSpots(item.meetupSpots || [], " ／ ");
    const mrtHtml = (item.mrtStations || [])
      .map((st) => `<span class="mrt-chip">🚆 ${escapeHtml(formatTransitLabel(st))}</span>`)
      .join("");

    const hasMetaRow = mrtHtml || timeHtml || constraintHtml;

    return `
      <div class="meetup-box">
        <div class="meetup-main-line">
          <span class="district-chip ${formattedDistricts.length > 1 ? "multi" : ""}">${escapeHtml(
      districtLabel
    )}</span>
          <span class="meetup-spots-text">${escapeHtml(spotsText)}</span>
        </div>
        ${hasMetaRow ? `<div class="meetup-meta-row">${mrtHtml}${timeHtml}${constraintHtml}</div>` : ""}
      </div>
    `;
  }

  function getItemRenderMeta(item) {
    const post = POSTS[item.postId];
    const intentMeta = INTENT_META[item.intent] || INTENT_META.sell;
    const siblings = getPostSiblings(item.postId);
    const siblingCount = item.sourceType === "article" ? siblings.length - 1 : 0;
    const isPinned = item.sourceType === "pinned_push";
    const firstBoard = BOARD_BY_ID[item.boards[0]];
    const boardShort = formatPlaceText(firstBoard ? firstBoard.short : item.boards[0] || "");
    const sourceText = isPinned ? `[置底串]` : `[${boardShort}]`;
    const priceDisplay = formatPriceDisplay(item);
    const priceClass =
      item.intent === "free" ? "is-free" : item.intent === "swap" ? "is-swap" : "";
    const hasImg = Array.isArray(item.images) && item.images.length > 0;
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
      priceDisplay,
      priceClass,
      hasImg,
      districtAlt,
    };
  }

  function buildCardMediaImagesHtml(src, alt, isHighPriority, fallbackId) {
    const safeSrc = escapeHtml(src);
    const fgLoadingAttr = isHighPriority ? 'fetchpriority="high"' : 'loading="lazy"';
    const bgLoadingAttr = isHighPriority ? "" : 'loading="lazy"';
    return (
      `<img class="card-media-bg" src="${safeSrc}" alt="" aria-hidden="true" ${bgLoadingAttr} decoding="async" referrerpolicy="no-referrer" />` +
      `<img class="card-media-fg" src="${safeSrc}" alt="${escapeHtml(alt)}" ${fgLoadingAttr} referrerpolicy="no-referrer" data-fallback-id="${escapeHtml(fallbackId)}" />`
    );
  }

  function renderCardItem(item, index) {
    const {
      post,
      intentMeta,
      siblingCount,
      isPinned,
      sourceText,
      priceDisplay,
      priceClass,
      hasImg,
      districtAlt,
    } = getItemRenderMeta(item);

    const mediaContent = hasImg
      ? buildCardMediaImagesHtml(item.images[0], `${item.title}｜${districtAlt}`, index < 3, item.id)
      : buildPlaceholderHtml(item);

    const mediaHtml = `<div class="card-media" data-open-item="${item.id}">
        ${mediaContent}
        <span class="board-tag-overlay num ${isPinned ? "is-pinned" : ""}">${escapeHtml(sourceText)}</span>
        ${renderStatusRibbon(item.status)}
        ${
          hasImg && item.images.length > 1
            ? `<span class="photo-count-badge num">${item.images.length}</span>`
            : ""
        }
      </div>`;

    const nonMeetupLabel = getNonMeetupLabel(item);
    const spotsCompact = formatMeetupSpots(item.meetupSpots || [], "／");
    const primaryPlace = nonMeetupLabel
      ? nonMeetupLabel
      : item.mrtStations && item.mrtStations.length > 0
      ? formatTransitLabel(item.mrtStations[0])
      : spotsCompact || districtAlt;
    const compactMetaText = `${primaryPlace} · ${item.condition || "二手"}`;

    return `
      <article class="item-card ${item.status === "closed" ? "is-closed" : ""}" data-card-item="${item.id}">
        ${mediaHtml}
        <div class="card-title card-title-heading">
          <button type="button" class="item-title-btn" data-open-item="${item.id}">
            ${escapeHtml(item.title)}
          </button>
        </div>
        <div class="card-price-row">
          <span class="price-text num ${priceClass}">${escapeHtml(priceDisplay)}</span>
          ${
            item.intent === "free"
              ? ""
              : `<span class="intent-badge ${intentMeta.cls}">${intentMeta.label}</span>`
          }
        </div>
        <div class="card-meta-pills">
          <span class="meta-pill-neutral card-meetup-line" title="${escapeHtml(compactMetaText)}">${escapeHtml(compactMetaText)}</span>
          ${
            item.pickupConstraints
              ? `<span class="constraint-chip">⚠ ${escapeHtml(item.pickupConstraints)}</span>`
              : ""
          }
          ${
            siblingCount > 0
              ? `<button type="button" class="bundle-btn" data-open-post="${item.postId}">同篇還有 ${siblingCount} 件 ▸</button>`
              : ""
          }
        </div>
        <div class="card-footer">
          <div class="author-meta">
            <span class="num">${escapeHtml(item.postedShort)}</span>
          </div>
          <div class="card-actions">
            <a class="origin-text-link num" href="${escapeHtml(
              post ? post.pttUrl : "#"
            )}" target="_blank" rel="nofollow noopener noreferrer" title="直接開啟 PTT 原文">原文 ↗</a>
          </div>
        </div>
      </article>
    `;
  }

  function renderListItem(item, index) {
    const {
      post,
      intentMeta,
      siblingCount,
      isPinned,
      sourceText,
      priceDisplay,
      priceClass,
      hasImg,
      districtAlt,
    } = getItemRenderMeta(item);

    const mediaContent = hasImg
      ? buildCardMediaImagesHtml(item.images[0], `${item.title}｜${districtAlt}`, index < 3, item.id)
      : buildPlaceholderHtml(item);

    return `
      <article class="item-card ${item.status === "closed" ? "is-closed" : ""} ${hasImg ? "" : "no-image"}" data-card-item="${item.id}">
        <div class="card-media" data-open-item="${item.id}">
          ${mediaContent}
          ${
            hasImg && item.images.length > 1
              ? `<span class="photo-count-badge num">${item.images.length}</span>`
              : ""
          }
        </div>

        <div class="card-body">
          <div class="list-top-meta">
            <div class="list-top-badges">
              <span class="intent-badge ${intentMeta.cls}">${intentMeta.label}</span>
              <span class="source-badge ${isPinned ? "is-pinned" : ""}">${escapeHtml(sourceText)}</span>
              ${
                item.status === "closed"
                  ? `<span class="list-status-pill is-closed">已結束</span>`
                  : item.status === "pending"
                  ? `<span class="list-status-pill is-pending">洽中</span>`
                  : ""
              }
              ${
                siblingCount > 0
                  ? `<button type="button" class="bundle-btn" data-open-post="${item.postId}">同篇還有 ${siblingCount} 件 ▸</button>`
                  : ""
              }
            </div>
          </div>

          <div class="card-title card-title-heading">
            <button type="button" class="item-title-btn" data-open-item="${item.id}">
              ${escapeHtml(item.title)}
            </button>
          </div>

          ${renderMeetupBox(item)}

          <div class="list-price-bar">
            <span class="condition-chip">${escapeHtml(item.condition || "二手")}</span>
            <span class="price-text num ${priceClass}">${escapeHtml(priceDisplay)}</span>
          </div>

          <div class="card-footer">
            <div class="author-meta">
              <span class="author-name">${escapeHtml(item.author)}</span>
              <span class="num">${escapeHtml(item.postedShort)}</span>
            </div>
            <div class="card-actions">
              <a class="origin-text-link num" href="${escapeHtml(
                post ? post.pttUrl : "#"
              )}" target="_blank" rel="nofollow noopener noreferrer" title="直接開啟 PTT 原文">原文 ↗</a>
            </div>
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
    const resetBtn = document.getElementById("reset-filters-btn");
    const mobileResetBtn = document.getElementById("mobile-filter-reset");

    container.className = `items-container view-${state.view}`;
    const allItems = getFilteredItems();
    const totalPages = Math.max(1, Math.ceil(allItems.length / state.perPage));
    if (state.page > totalPages) {
      state.page = 1;
      syncPaginationUrl();
    }

    const startIdx = (state.page - 1) * state.perPage;
    const items = allItems.slice(startIdx, startIdx + state.perPage);

    if (allItems.length === 0) {
      countEl.textContent = "顯示 0 件物件";
    } else if (totalPages > 1) {
      countEl.textContent = `顯示 ${startIdx + 1}–${startIdx + items.length} / 共 ${allItems.length} 件`;
    } else {
      countEl.textContent = `顯示 ${allItems.length} 件物件`;
    }

    const hasFilters = hasCustomFilters();
    if (resetBtn) resetBtn.classList.toggle("hidden", !hasFilters);
    if (mobileResetBtn) mobileResetBtn.disabled = !hasFilters;

    const mobileApplyBtn = document.getElementById("mobile-filter-apply");
    if (mobileApplyBtn) {
      mobileApplyBtn.textContent = `查看 ${allItems.length} 件結果`;
    }

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <strong>找不到符合條件的二手或贈送物件</strong>
          <p>試著取消部分行政區、切換「全部來源」，或取消勾選「隱藏已售出／已贈出」。</p>
        </div>
      `;
      renderPagination(0, 1);
      return;
    }

    const isList = state.view === "list";
    container.innerHTML = items
      .map((item, index) => (isList ? renderListItem(item, index) : renderCardItem(item, index)))
      .join("");

    renderPagination(allItems.length, totalPages);

    container.querySelectorAll("img[data-fallback-id]").forEach((img) => {
      const item = ITEMS.find((x) => x.id === img.dataset.fallbackId);
      const images =
        item && Array.isArray(item.images)
          ? Array.from(new Set(item.images.filter(Boolean)))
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
        if (e.target.closest("a") || e.target.closest("[data-open-post]")) return;
        lastTriggerEl = card;
        openItemModal(card.dataset.cardItem);
      });
    });

    container.querySelectorAll("[data-open-item]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        lastTriggerEl = e.currentTarget;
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
  }

  // ---------- 彈窗系統 ----------

  const modalEl = document.getElementById("detail-modal");
  const modalEyebrow = document.getElementById("modal-eyebrow");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");

  function showModal() {
    modalEl.classList.remove("hidden");
    document.body.classList.add("modal-open");
    document.getElementById("modal-close").focus();
  }

  function closeModal() {
    if (lb.isOpen) closeLightbox(false, true);
    if (modalEl.classList.contains("hidden")) return;
    modalEl.classList.add("hidden");
    document.body.classList.remove("modal-open");
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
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

    const url = lb.images[clampedIndex];
    const total = lb.images.length;
    const isSingle = total <= 1;
    lightboxEl.classList.toggle("is-single", isSingle);

    if (lightboxCounter) lightboxCounter.textContent = `${clampedIndex + 1} / ${total}`;
    if (lightboxOriginLink) lightboxOriginLink.href = url;
    if (lightboxErrorLink) lightboxErrorLink.href = url;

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
    lightboxImg.src = url;

    if (lightboxImg.complete && lightboxImg.naturalWidth > 0) {
      onLoaded();
    }
  }

  function openLightbox(images, startIndex, title, triggerEl) {
    if (!lightboxEl || !Array.isArray(images) || images.length === 0) return;
    if (lb.closeTimer) {
      clearTimeout(lb.closeTimer);
      lb.closeTimer = null;
    }
    lb.isOpen = true;
    lb.images = images;
    lb.title = title || "商品";
    lb.index = Math.min(images.length - 1, Math.max(0, startIndex || 0));
    lb.triggerEl = triggerEl || document.activeElement;
    lb.suppressBackdropClickUntil = 0;

    lightboxEl.classList.remove("hidden");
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
        lightboxImg.removeAttribute("src");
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
    if (!post || !post.boardUrls || post.boardUrls.length <= 1) return "";
    return `
      <div>
        <span class="muted-small">🔗 此賣家跨多板同步刊登，已自動合併（各板原文直連）：</span>
        <div class="cross-links-row">
          ${post.boardUrls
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
    const item = ITEMS.find((x) => x.id === itemId);
    if (!item) return;
    const post = POSTS[item.postId];
    const isPinned = item.sourceType === "pinned_push";
    const siblings = item.sourceType === "article" ? getPostSiblings(item.postId) : [];

    modalEyebrow.textContent = isPinned
      ? `📌 置底集中串推文 · ${item.boards.join(" / ")}板`
      : `${item.category} · ${item.boards.join(" / ")}板`;
    modalTitle.textContent = item.title;

    const modalImages = Array.isArray(item.images)
      ? Array.from(new Set(item.images.filter(Boolean)))
      : [];
    const galleryHtml =
      modalImages.length > 0
        ? `<div class="modal-gallery">${modalImages
            .map(
              (url, idx) =>
                `<a class="modal-gallery-link" data-gallery-url="${escapeHtml(url)}" href="${escapeHtml(
                  url
                )}" target="_blank" rel="nofollow noopener noreferrer" title="點擊放大檢視圖片（${
                  idx + 1
                } / ${modalImages.length}）">` +
                `<img class="card-media-bg" src="${escapeHtml(url)}" alt="" aria-hidden="true" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` +
                `<img class="card-media-fg" src="${escapeHtml(url)}" alt="${escapeHtml(
                  item.title
                )} 實拍照片 ${idx + 1}" loading="lazy" referrerpolicy="no-referrer" />` +
                `</a>`
            )
            .join("")}</div>`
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
          <h4 style="margin:0 0 8px; font-size:14px;">同篇貼文拆解（共 ${siblings.length} 件）</h4>
          <div class="modal-siblings">
            ${siblings
              .map(
                (sib) => `
              <div class="sibling-row ${sib.id === item.id ? "is-current" : ""}">
                <div>
                  <strong>${escapeHtml(sib.title)}</strong>
                  <div class="muted-small">${escapeHtml(sib.condition)} · ${escapeHtml(sib.category)}</div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <strong class="num">${escapeHtml(formatPriceDisplay(sib))}</strong>
                  ${
                    sib.id === item.id
                      ? `<span class="mini-tag">目前檢視</span>`
                      : `<button type="button" class="btn-detail" data-jump-item="${sib.id}">查看</button>`
                  }
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
        : "";

    const isOnline = isOnlineItem(item);
    const isShippingOnly = isShippingOnlyItem(item);
    const boardLabel = formatBoardLabels(item.boards, post?.boardShort);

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
      deliveryRowLabel = "詳細面交地點與區域";
      deliveryRowValue = `${formatDistrictAndSpots(item.districts, modalSpots, "｜")}${mrtText}`;
      timeRowLabel = "可面交時段／條件";
      timeRowValue = `${item.meetupTime || "站內信相約"}${
        item.pickupConstraints ? ` · ⚠ ${item.pickupConstraints}` : ""
      }`;
    }

    modalBody.innerHTML = `
      ${galleryHtml}
      ${pinnedBoxHtml}

      <div class="modal-info-grid">
        <div>
          <span class="label">價格／交換條件</span>
          <strong class="num" style="font-size:16px;">${escapeHtml(formatPriceDisplay(item))}</strong>
        </div>
        <div>
          <span class="label">物品狀況</span>
          <strong>${escapeHtml(item.condition)}</strong>
        </div>
        <div style="grid-column: 1 / -1;">
          <span class="label">${escapeHtml(deliveryRowLabel)}</span>
          <strong>${escapeHtml(deliveryRowValue)}</strong>
        </div>
        <div>
          <span class="label">${escapeHtml(timeRowLabel)}</span>
          <strong>${escapeHtml(timeRowValue)}</strong>
        </div>
        <div>
          <span class="label">賣家 PTT ID ／ 刊登日期</span>
          <strong class="num">${escapeHtml(item.author)} · ${escapeHtml(item.postedAt)}</strong>
        </div>
      </div>

      <div>
        <h4 style="margin:0 0 6px; font-size:14px;">物件說明摘要</h4>
        <p style="margin:0; font-size:13.5px; color:var(--text-secondary);">${escapeHtml(item.summary)}</p>
        ${renderCrossBoardLinks(post)}
      </div>

      ${siblingsHtml}

      <div class="modal-footer-bar">
        <button type="button" class="btn-copy" id="copy-author-btn">📋 複製賣家 ID（${escapeHtml(
          item.author
        )}）</button>
        <a class="btn-primary-link" href="${escapeHtml(
          post ? post.pttUrl : "#"
        )}" target="_blank" rel="nofollow noopener noreferrer">前往 PTT ${
      isPinned ? "置底集中串原文" : "文章本人"
    } ↗</a>
      </div>
    `;

    modalBody.querySelectorAll(".modal-gallery a.modal-gallery-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const gallery = modalBody.querySelector(".modal-gallery");
        const links = gallery ? Array.from(gallery.querySelectorAll("a.modal-gallery-link")) : [];
        const urls = links.map((a) => a.dataset.galleryUrl).filter(Boolean);
        if (urls.length === 0) return;
        const startIdx = Math.max(0, links.indexOf(link));
        openLightbox(urls, startIdx, item.title, link);
      });
    });

    modalBody.querySelectorAll(".modal-gallery img.card-media-bg").forEach((bg) => {
      bg.onerror = () => {
        bg.style.visibility = "hidden";
      };
    });

    modalBody.querySelectorAll(".modal-gallery img.card-media-fg").forEach((img) => {
      img.onerror = () => {
        img.onerror = null;
        const gallery = img.closest(".modal-gallery");
        img.closest("a.modal-gallery-link")?.remove();
        if (gallery && gallery.children.length === 0) {
          gallery.remove();
        }
      };
    });

    const copyBtn = document.getElementById("copy-author-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        copyText(item.author, "賣家 PTT ID");
      });
    }

    modalBody.querySelectorAll("[data-jump-item]").forEach((btn) => {
      btn.addEventListener("click", () => openItemModal(btn.dataset.jumpItem));
    });

    showModal();
  }

  function openPostModal(postId) {
    const post = POSTS[postId];
    if (!post) return;
    const siblings = getPostSiblings(postId);

    modalEyebrow.textContent = `一文多賣拆解 · ${post.boards.join(" / ")}板`;
    modalTitle.textContent = post.title;

    const allNonMeetup = siblings.length > 0 && siblings.every((it) => isNonMeetupItem(it));
    const allOnline = allNonMeetup && siblings.every((it) => isOnlineItem(it));
    const allShippingOnly = allNonMeetup && siblings.every((it) => isShippingOnlyItem(it));
    const postBoardLabel = formatBoardLabels(
      post.boards && post.boards.length ? post.boards : [post.board],
      post.boardShort
    );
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
          <strong>${escapeHtml(postDeliverySummary)}</strong> — ${escapeHtml(post.note)}
        </div>
      </div>

      ${renderCrossBoardLinks(post)}

      <div class="modal-siblings">
        ${siblings
          .map(
            (it) => `
          <div class="sibling-row">
            <div>
              <strong>${escapeHtml(it.title)}</strong>
              <div class="muted-small">${escapeHtml(it.condition)} · ${escapeHtml(it.summary)}</div>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
              <strong class="num">${escapeHtml(formatPriceDisplay(it))}</strong>
              <button type="button" class="btn-detail" data-jump-item="${it.id}">看詳情</button>
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="modal-footer-bar">
        <button type="button" class="btn-copy" id="copy-post-author">📋 複製賣家 ID（${escapeHtml(
          post.author
        )}）</button>
        <a class="btn-primary-link" href="${escapeHtml(
          post.pttUrl
        )}" target="_blank" rel="nofollow noopener noreferrer">前往 PTT 文章本人 ↗</a>
      </div>
    `;

    document.getElementById("copy-post-author").addEventListener("click", () => {
      copyText(post.author, "賣家 PTT ID");
    });

    modalBody.querySelectorAll("[data-jump-item]").forEach((btn) => {
      btn.addEventListener("click", () => openItemModal(btn.dataset.jumpItem));
    });

    showModal();
  }

  function openRulesModal() {
    modalEyebrow.textContent = "爬蟲排程與收錄口徑參考";
    modalTitle.textContent = `各地方板交易日與清文規則總表（目前收錄 ${BOARDS.length} 板）`;

    modalBody.innerHTML = `
      <p class="muted-small" style="margin:0;">
        以下整理自實測抓取之台灣 7 縣市（台北、新北、基隆、桃園、台中、台南、高雄）地方板規則。部分看板有特定買賣日或每週例行清文機制（如內湖、松山、文山每週清文；中壢、高雄買賣集中置底；台南 3C 與票券設雙置底串），因此排程會同步解析置底集中串推文。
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
            ${BOARDS.map(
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
            ).join("")}
          </tbody>
        </table>
      </div>
    `;

    showModal();
  }

  function openSubscribeModal() {
    modalEyebrow.textContent = "生活圈即時追蹤（原型預覽）";
    modalTitle.textContent = "訂閱目前篩選條件的新物件通知";

    const distText =
      state.districts.size > 0
        ? [...state.districts].map(formatDistrictPillLabel).join("、")
        : state.city !== "all"
        ? state.city
        : `全台 ${BOARDS.length || 35} 板`;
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

  // ---------- 主題與初始化 ----------

  function syncThemeIcons() {
    const theme = document.documentElement.getAttribute("data-theme") || "light";
    document.getElementById("theme-icon-moon").classList.toggle("hidden", theme === "dark");
    document.getElementById("theme-icon-sun").classList.toggle("hidden", theme !== "dark");
  }

  function ensureMobileFilterDrawerUI() {
    const body = document.getElementById("filter-collapsible-body");
    if (!body) return;

    if (!document.getElementById("mobile-filter-backdrop")) {
      const backdrop = document.createElement("div");
      backdrop.id = "mobile-filter-backdrop";
      backdrop.className = "mobile-filter-backdrop hidden";
      backdrop.setAttribute("aria-hidden", "true");
      backdrop.addEventListener("click", () => {
        state.filtersCollapsed = true;
        renderFilterCollapseUI();
      });
      document.body.appendChild(backdrop);
    }

    if (!body.querySelector(".mobile-drawer-head")) {
      const scrollWrap = document.createElement("div");
      scrollWrap.className = "mobile-drawer-scroll";
      while (body.firstChild) {
        scrollWrap.appendChild(body.firstChild);
      }

      const head = document.createElement("div");
      head.className = "mobile-drawer-head";
      head.innerHTML =
        `<div class="mobile-drawer-grabber" aria-hidden="true"></div>` +
        `<div class="mobile-drawer-head-row">` +
        `<strong>條件篩選</strong>` +
        `<button type="button" class="mobile-drawer-close" id="mobile-filter-close" aria-label="關閉篩選">✕</button>` +
        `</div>`;

      const foot = document.createElement("div");
      foot.className = "mobile-drawer-foot";
      foot.innerHTML =
        `<button type="button" class="mobile-drawer-reset" id="mobile-filter-reset">清除篩選</button>` +
        `<button type="button" class="mobile-drawer-apply" id="mobile-filter-apply">查看結果</button>`;

      body.appendChild(head);
      body.appendChild(scrollWrap);
      body.appendChild(foot);

      const closeDrawer = () => {
        state.filtersCollapsed = true;
        renderFilterCollapseUI();
      };
      document.getElementById("mobile-filter-close")?.addEventListener("click", closeDrawer);
      document.getElementById("mobile-filter-apply")?.addEventListener("click", closeDrawer);
      document.getElementById("mobile-filter-reset")?.addEventListener("click", () => {
        resetAllFilters();
      });
    }
  }

  function renderDesktopSidebarUI() {
    const workspace = document.querySelector(".market-workspace");
    const btn = document.getElementById("desktop-sidebar-toggle");
    const isDesktop = window.innerWidth > 960;
    const collapsed = isDesktop && state.desktopSidebarCollapsed;

    if (workspace) workspace.classList.toggle("is-sidebar-collapsed", collapsed);
    if (btn) {
      const label = collapsed ? "顯示篩選欄" : "隱藏篩選欄";
      btn.setAttribute("aria-expanded", String(!collapsed));
      btn.setAttribute("title", label);
      btn.setAttribute("aria-label", label);
      btn.classList.toggle("is-collapsed", collapsed);
    }
  }

  function renderFilterCollapseUI() {
    const panel = document.getElementById("filter-panel");
    const body = document.getElementById("filter-collapsible-body");
    const btn = document.getElementById("toggle-filters-btn");
    const label = document.getElementById("toggle-filters-label");
    const arrow = document.getElementById("toggle-filters-arrow");
    const badge = document.getElementById("toggle-filters-badge");
    const summaryEl = document.getElementById("collapsed-filter-summary");
    const backdropEl = document.getElementById("mobile-filter-backdrop");

    const isDesktop = window.innerWidth > 960;
    const effectiveCollapsed = isDesktop ? false : state.filtersCollapsed;
    const drawerOpen = !isDesktop && !effectiveCollapsed;

    if (panel) panel.classList.toggle("is-collapsed", effectiveCollapsed);
    if (body) body.classList.toggle("collapsed", effectiveCollapsed);
    if (btn) btn.setAttribute("aria-expanded", String(!effectiveCollapsed));
    if (label) label.textContent = effectiveCollapsed ? "展開篩選條件" : "收合篩選";
    if (arrow) arrow.textContent = effectiveCollapsed ? "▼" : "▲";
    document.body.classList.toggle("mobile-drawer-open", drawerOpen);
    if (backdropEl) backdropEl.classList.toggle("hidden", !drawerOpen);

    const activeChips = [];
    if (state.shippingOnly) activeChips.push("全台可寄送／線上");
    if (state.source === "article") activeChips.push("僅獨立文章");
    if (state.source === "pinned_push") activeChips.push("僅置底集中串");
    if (state.districts.size > 0) {
      const distNames = [...state.districts]
        .map((d) => formatDistrictPillLabel(d).replace("區", ""))
        .join("、");
      activeChips.push(`區域：${distNames}`);
    } else if (state.city !== "all") {
      activeChips.push(`縣市：${state.city}`);
    }
    if (state.category !== "全部") activeChips.push(`分類：${state.category}`);

    const activeCount =
      (state.shippingOnly ? 1 : 0) +
      (state.source !== "all" ? 1 : 0) +
      (state.districts.size > 0 ? state.districts.size : state.city !== "all" ? 1 : 0) +
      (state.category !== "全部" ? 1 : 0);

    badge.textContent = activeCount;
    badge.classList.toggle("hidden", activeCount === 0);

    if (state.filtersCollapsed && activeChips.length > 0) {
      summaryEl.innerHTML =
        `<span>已套用條件：</span>` +
        activeChips.map((c) => `<span class="summary-chip">${escapeHtml(c)}</span>`).join("");
      summaryEl.classList.remove("hidden");
    } else {
      summaryEl.classList.add("hidden");
      summaryEl.innerHTML = "";
    }
  }

  function renderAll() {
    renderCityTabs();
    renderIntentCounts();
    renderDistrictPills();
    renderCategoryPills();
    syncShippingCardUI();
    renderFilterCollapseUI();
    renderItems();
  }

  function updateHeaderStats() {
    const activeTotal = ITEMS.filter(
      (x) => (x.status === "available" || x.status === "pending") && !x.isReseller
    ).length;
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
    state.city = PAGE_CFG.defaultCity || "all";
    state.districts.clear();
    state.districtsExpanded = false;
    state.category = PAGE_CFG.defaultCategory || "全部";
    state.activeOnly = true;
    state.shippingOnly = false;
    state.hideReseller = true;
    savePreferredCity("all");
    resetToFirstPage();

    if (searchInput) searchInput.value = "";
    const activeChk = document.getElementById("filter-active-only");
    if (activeChk) activeChk.checked = true;
    const shipChk = document.getElementById("filter-shipping");
    if (shipChk) shipChk.checked = false;
    const resellerChk = document.getElementById("filter-hide-reseller");
    if (resellerChk) resellerChk.checked = true;
    syncShippingCardUI();

    document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.intent === state.intent);
    });
    document.querySelectorAll("#source-switcher .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.source === "all");
    });

    renderAll();
  }

  async function refreshLiveData() {
    if (window.location.protocol !== "http:" && window.location.protocol !== "https:") return false;
    const primaryUrl = PAGE_CFG.dataPath || "/ptt/data/market.json";
    const candidates = primaryUrl === "/ptt/data/market.json"
      ? [primaryUrl]
      : [primaryUrl, "/ptt/data/market.json"];
    for (const dataUrl of candidates) {
      try {
        const res = await fetch(dataUrl, { cache: "no-cache" });
        if (!res.ok) continue;
        const fresh = await res.json();
        if (fresh && Array.isArray(fresh.ITEMS) && fresh.ITEMS.length > 0) {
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

  function applySavedCityPreferenceIfEligible() {
    if (PAGE_CFG.defaultCity || hasUrlLocationParam || state.city !== "all") return;
    try {
      const savedCity = localStorage.getItem(LAST_CITY_STORAGE_KEY);
      if (!savedCity) return;
      const known = getKnownCities();
      const { counts } = getCityTotalCounts();
      if (known.includes(savedCity) && (counts[savedCity] || 0) > 0) {
        state.city = savedCity;
      }
    } catch (_) {}
  }

  async function init() {
    syncThemeIcons();
    updateHeaderStats();

    const brandTopLink = document.getElementById("brand-top-link");
    if (brandTopLink) {
      brandTopLink.addEventListener("click", (e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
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
      state.city = PAGE_CFG.defaultCity;
    }
    if (PAGE_CFG.defaultCategory && CATEGORIES.includes(PAGE_CFG.defaultCategory)) {
      state.category = PAGE_CFG.defaultCategory;
    }
    if (PAGE_CFG.defaultIntent) {
      const defaultTab = document.querySelector(
        `#intent-tabs .intent-tab[data-intent="${CSS.escape(PAGE_CFG.defaultIntent)}"]`
      );
      if (defaultTab) {
        state.intent = PAGE_CFG.defaultIntent;
        document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => {
          b.classList.toggle("active", b === defaultTab);
        });
      }
    }

    // 解析 URL 查詢參數（供 SEO 分類與縣市靜態連結直接帶入篩選；優先權高於預設縣市與 localStorage）
    const params = new URLSearchParams(window.location.search);
    const paramCity = params.get("city");
    if (paramCity && knownCities.includes(paramCity)) {
      state.city = paramCity;
      initialUrlCity = paramCity;
      hasUrlLocationParam = true;
    }
    const paramDistrict = params.get("district");
    if (paramDistrict && paramDistrict.trim()) {
      state.districts.add(paramDistrict.trim());
      hasUrlLocationParam = true;
    }
    const paramCategory = params.get("category");
    if (paramCategory && CATEGORIES.includes(paramCategory)) {
      state.category = paramCategory;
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

    // 手機版預設列表模式，桌機預設卡片模式
    if (!userChoseView) {
      state.view = window.innerWidth <= 768 ? "list" : "card";
      document.querySelectorAll(".view-switcher .seg-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.view === state.view);
      });
    }
    const paramIntent = params.get("intent");
    if (paramIntent) {
      const matchingTab = document.querySelector(`#intent-tabs .intent-tab[data-intent="${CSS.escape(paramIntent)}"]`);
      if (matchingTab) {
        state.intent = paramIntent;
        document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => {
          b.classList.toggle("active", b === matchingTab);
        });
      }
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
      if (
        e.key === "/" &&
        searchInput &&
        document.activeElement !== searchInput &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === "Escape") {
        if (window.innerWidth <= 960 && !state.filtersCollapsed) {
          state.filtersCollapsed = true;
          renderFilterCollapseUI();
        }
        closeModal();
      }
    });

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
        document.querySelectorAll("#source-switcher .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.source = btn.dataset.source;
        resetToFirstPage();
        renderAll();
      });
    });

    document.getElementById("filter-active-only")?.addEventListener("change", (e) => {
      state.activeOnly = e.target.checked;
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("filter-shipping")?.addEventListener("change", (e) => {
      state.shippingOnly = e.target.checked;
      let autoClearedCity = false;
      if (state.shippingOnly && (state.city !== "all" || state.districts.size > 0)) {
        state.city = "all";
        state.districts.clear();
        state.districtsExpanded = false;
        autoClearedCity = true;
      }
      syncShippingCardUI();
      resetToFirstPage();
      renderAll();
      if (autoClearedCity) {
        showToast("已切換為全台範圍，顯示可寄送／線上物件");
      }
    });

    document.getElementById("filter-hide-reseller")?.addEventListener("change", (e) => {
      state.hideReseller = e.target.checked;
      resetToFirstPage();
      renderAll();
    });

    document.getElementById("sort-select")?.addEventListener("change", (e) => {
      state.sort = e.target.value;
      resetToFirstPage();
      renderItems();
    });

    if (perPageSelect) {
      perPageSelect.addEventListener("change", (e) => {
        const nextPer = Number.parseInt(e.target.value, 10);
        state.perPage = VALID_PER_PAGES.includes(nextPer) ? nextPer : 24;
        resetToFirstPage();
        renderItems();
      });
    }

    document.querySelectorAll(".view-switcher .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".view-switcher .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        userChoseView = true;
        state.view = btn.dataset.view;
        renderItems();
      });
    });

    document.getElementById("reset-filters-btn")?.addEventListener("click", resetAllFilters);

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

    const openRulesBtn = document.getElementById("open-rules-btn");
    if (openRulesBtn) {
      openRulesBtn.addEventListener("click", (e) => {
        lastTriggerEl = e.currentTarget;
        openRulesModal();
      });
    }

    const openAlertBtn = document.getElementById("open-alert-btn");
    if (openAlertBtn) {
      openAlertBtn.addEventListener("click", (e) => {
        lastTriggerEl = e.currentTarget;
        openSubscribeModal();
      });
    }

    ensureMobileFilterDrawerUI();

    // 載入篩選面板收合狀態（行動裝置 <=960px 預設永遠收合，避免蓋住首屏）
    if (window.innerWidth <= 960) {
      state.filtersCollapsed = true;
    } else {
      try {
        const savedCollapse = localStorage.getItem("taipei_market_filter_collapsed");
        state.filtersCollapsed = savedCollapse === "1";
      } catch (_) {
        state.filtersCollapsed = false;
      }
    }

    const toggleFiltersBtn = document.getElementById("toggle-filters-btn");
    if (toggleFiltersBtn) {
      toggleFiltersBtn.addEventListener("click", () => {
        state.filtersCollapsed = !state.filtersCollapsed;
        if (window.innerWidth > 960) {
          try {
            localStorage.setItem("taipei_market_filter_collapsed", state.filtersCollapsed ? "1" : "0");
          } catch (_) {}
        }
        renderFilterCollapseUI();
      });
    }

    try {
      state.desktopSidebarCollapsed = localStorage.getItem("twdr_market_sidebar_collapsed") === "1";
    } catch (_) {
      state.desktopSidebarCollapsed = false;
    }
    renderDesktopSidebarUI();

    document.getElementById("desktop-sidebar-toggle")?.addEventListener("click", () => {
      state.desktopSidebarCollapsed = !state.desktopSidebarCollapsed;
      try {
        localStorage.setItem("twdr_market_sidebar_collapsed", state.desktopSidebarCollapsed ? "1" : "0");
      } catch (_) {}
      renderDesktopSidebarUI();
    });

    document.getElementById("toggle-districts-btn")?.addEventListener("click", () => {
      state.districtsExpanded = !state.districtsExpanded;
      renderDistrictPills();
    });

    document.getElementById("toggle-categories-btn")?.addEventListener("click", () => {
      state.categoriesExpanded = !state.categoriesExpanded;
      renderCategoryPills();
    });

    window.addEventListener("resize", () => {
      renderFilterCollapseUI();
      renderDesktopSidebarUI();
      if (lb.isOpen && lb.scale > 1.01) {
        const clamped = clampPan(lb.tx, lb.ty, lb.scale);
        lb.tx = clamped.tx;
        lb.ty = clamped.ty;
        applyTransform(false);
      }
    });

    initLightboxEvents();

    const modalCloseBtn = document.getElementById("modal-close");
    if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
    if (modalEl) {
      modalEl.addEventListener("click", (e) => {
        if (e.target === modalEl) closeModal();
      });
    }

    if (ITEMS.length > 0) {
      applySavedCityPreferenceIfEligible();
      renderAll();
    } else {
      const loaded = await refreshLiveData();
      if (loaded || ITEMS.length > 0) {
        applySavedCityPreferenceIfEligible();
        renderAll();
      } else {
        renderCityTabs();
        renderDistrictPills();
        renderCategoryPills();
        syncShippingCardUI();
        renderFilterCollapseUI();
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
