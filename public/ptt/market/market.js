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

  const state = {
    search: "",
    intent: "all",
    source: "all",
    city: "all", // all | 台北市 | 新北市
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

    if (districts.size > 0) {
      const hit = item.districts.some((d) => districts.has(d));
      if (!hit) return false;
    } else if (city !== "all") {
      const itemCities = item.cities || [BOARD_BY_ID[item.boards[0]]?.city].filter(Boolean);
      if (!itemCities.includes(city)) return false;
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

  function renderCityTabs() {
    const switcher = document.getElementById("city-switcher");
    if (!switcher) return;
    const selectedByCity = { 台北市: 0, 新北市: 0 };
    for (const d of state.districts) {
      const b = BOARDS.find((x) => x.district === d);
      if (b && selectedByCity[b.city] != null) selectedByCity[b.city]++;
    }

    switcher.querySelectorAll(".seg-btn").forEach((btn) => {
      const c = btn.dataset.city;
      btn.classList.toggle("active", state.city === c);
      if (c === "台北市" || c === "新北市") {
        const cnt = selectedByCity[c];
        btn.innerHTML = cnt > 0 ? `${c}<span class="city-selected-dot num">${cnt}</span>` : c;
      }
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
        toggleLabel.textContent = selCount > 0 ? `展開行政區細選（已選 ${selCount} 區）` : "展開行政區細選";
      }
    }

    const visibleBoards =
      state.city === "all" ? BOARDS : BOARDS.filter((b) => b.city === state.city);

    const html = visibleBoards.map((b) => {
      const active = state.districts.has(b.district);
      const count = ITEMS.filter((it) =>
        matchesBaseFilters(it, { city: "all", districts: new Set([b.district]) })
      ).length;
      const isEmpty = count === 0 && !active;
      const shortLabel = formatPlaceText(b.short);
      return `
        <button type="button" class="pill-btn ${active ? "active" : ""} ${isEmpty ? "is-empty" : ""}" data-district="${escapeHtml(
        b.district
      )}" ${isEmpty ? 'disabled aria-disabled="true"' : ""} title="${escapeHtml(b.city)} ${escapeHtml(b.id)}（${escapeHtml(b.tradeDays)}）">
          <span>${escapeHtml(shortLabel)}</span>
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
      .map((st) => `<span class="mrt-chip">🚇 ${escapeHtml(st)}</span>`)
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
      : (item.districts || []).map((d) => formatPlaceText(d)).join("、") || "雙北面交";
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
      ? `<img src="${escapeHtml(item.images[0])}" alt="${escapeHtml(item.title)}｜${escapeHtml(
          districtAlt
        )}" ${index < 3 ? 'fetchpriority="high"' : 'loading="lazy"'} referrerpolicy="no-referrer" data-fallback-id="${item.id}" />`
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
      ? `捷運${item.mrtStations[0]}`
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
      ? `<img src="${escapeHtml(item.images[0])}" alt="${escapeHtml(item.title)}｜${escapeHtml(
          districtAlt
        )}" ${index < 3 ? 'fetchpriority="high"' : 'loading="lazy"'} referrerpolicy="no-referrer" data-fallback-id="${item.id}" />`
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
      let currentIdx = 0;

      img.onerror = () => {
        currentIdx += 1;
        if (currentIdx < images.length) {
          img.src = images[currentIdx];
          return;
        }
        img.onerror = null;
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
    if (modalEl.classList.contains("hidden")) return;
    modalEl.classList.add("hidden");
    document.body.classList.remove("modal-open");
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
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

    const galleryHtml =
      item.images && item.images.length > 0
        ? `<div class="modal-gallery">${item.images
            .map(
              (url) =>
                `<a href="${escapeHtml(url)}" target="_blank" rel="nofollow noopener noreferrer"><img src="${escapeHtml(
                  url
                )}" alt="${escapeHtml(item.title)} 實拍照片" loading="lazy" referrerpolicy="no-referrer" /></a>`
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
          ? `（近捷運 ${item.mrtStations.join("、")}）`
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

    modalBody.querySelectorAll(".modal-gallery img").forEach((img) => {
      img.onerror = () => {
        img.onerror = null;
        const gallery = img.closest(".modal-gallery");
        img.parentElement?.remove();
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
        以下整理自實測抓取之台北市（cls/9249）與新北市（cls/9250）地方板規則。內湖、松山、文山板主每週例行清空買賣文；新店限週六、林口限週五，因此週末會提高排程頻率並同步解析置底集中串。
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

    const distText = state.districts.size > 0 ? [...state.districts].join("、") : "全台北 13 板";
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
    if (state.source === "article") activeChips.push("僅獨立文章");
    if (state.source === "pinned_push") activeChips.push("僅置底集中串");
    if (state.districts.size > 0) {
      const distNames = [...state.districts]
        .map((d) => formatPlaceText(d).replace("區", ""))
        .join("、");
      activeChips.push(`區域：${distNames}`);
    } else if (state.city !== "all") {
      activeChips.push(`縣市：${state.city}`);
    }
    if (state.category !== "全部") activeChips.push(`分類：${state.category}`);

    const activeCount =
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
    state.category = PAGE_CFG.defaultCategory || "全部";
    state.activeOnly = true;
    state.shippingOnly = false;
    state.hideReseller = true;
    resetToFirstPage();

    if (searchInput) searchInput.value = "";
    const activeChk = document.getElementById("filter-active-only");
    if (activeChk) activeChk.checked = true;
    const shipChk = document.getElementById("filter-shipping");
    if (shipChk) shipChk.checked = false;
    const resellerChk = document.getElementById("filter-hide-reseller");
    if (resellerChk) resellerChk.checked = true;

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
    try {
      const dataUrl = PAGE_CFG.dataPath || "/ptt/data/market.json";
      const res = await fetch(dataUrl, { cache: "no-cache" });
      if (!res.ok) return false;
      const fresh = await res.json();
      if (fresh && Array.isArray(fresh.ITEMS) && fresh.ITEMS.length > 0) {
        applyMarketData(fresh);
        updateHeaderStats();
        return true;
      }
    } catch (_) {
      // 若網路中斷或離線開啟，維持已載入或 SSR 內容
    }
    return false;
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

    // 套用靜態專頁預設篩選條件（如 /ptt/trade/taipei/、/ptt/trade/appliances/）
    if (PAGE_CFG.defaultCity === "台北市" || PAGE_CFG.defaultCity === "新北市") {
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

    // 解析 URL 查詢參數（供 SEO 分類與縣市靜態連結直接帶入篩選）
    const params = new URLSearchParams(window.location.search);
    const paramCity = params.get("city");
    if (paramCity === "台北市" || paramCity === "新北市") {
      state.city = paramCity;
    }
    const paramDistrict = params.get("district");
    if (paramDistrict && paramDistrict.trim()) {
      state.districts.add(paramDistrict.trim());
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
      resetToFirstPage();
      renderAll();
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

    document.querySelectorAll("#city-switcher .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.city = btn.dataset.city;
        resetToFirstPage();
        renderAll();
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
    });

    const modalCloseBtn = document.getElementById("modal-close");
    if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
    if (modalEl) {
      modalEl.addEventListener("click", (e) => {
        if (e.target === modalEl) closeModal();
      });
    }

    if (ITEMS.length > 0) {
      renderAll();
    } else {
      const loaded = await refreshLiveData();
      if (loaded || ITEMS.length > 0) {
        renderAll();
      } else {
        renderDistrictPills();
        renderCategoryPills();
        renderFilterCollapseUI();
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
