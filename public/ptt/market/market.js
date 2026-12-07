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
    visibleLimit: 30,
  };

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
      const haystack = [
        item.title,
        item.summary,
        item.category,
        item.condition,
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
    const visibleBoards =
      state.city === "all" ? BOARDS : BOARDS.filter((b) => b.city === state.city);

    const html = visibleBoards.map((b) => {
      const active = state.districts.has(b.district);
      const count = ITEMS.filter((it) =>
        matchesBaseFilters(it, { city: "all", districts: new Set([b.district]) })
      ).length;
      return `
        <button type="button" class="pill-btn ${active ? "active" : ""}" data-district="${escapeHtml(
        b.district
      )}" title="${escapeHtml(b.city)} ${escapeHtml(b.id)}（${escapeHtml(b.tradeDays)}）">
          <span>${escapeHtml(b.short)}</span>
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
        const d = btn.dataset.district;
        if (state.districts.has(d)) state.districts.delete(d);
        else state.districts.add(d);
        state.visibleLimit = 30;
        renderAll();
      });
    });

    const clearBtn = document.getElementById("clear-districts-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.districts.clear();
        state.visibleLimit = 30;
        renderAll();
      });
    }
  }

  function renderCategoryPills() {
    const el = document.getElementById("category-pills");
    el.innerHTML = CATEGORIES.map((cat) => {
      const active = state.category === cat;
      const count = ITEMS.filter((it) => matchesBaseFilters(it, { category: cat })).length;
      const emoji = cat === "全部" ? "" : `${CATEGORY_EMOJI[cat] || "📦"} `;
      return `
        <button type="button" class="pill-btn ${active ? "active" : ""}" data-category="${escapeHtml(cat)}">
          <span>${emoji}${escapeHtml(cat)}</span>
          <span class="pill-count num">${count}</span>
        </button>
      `;
    }).join("");

    el.querySelectorAll("[data-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.dataset.category;
        renderAll();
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
        <span class="placeholder-sub">${isPinned ? "文字刊登・點此看原推文" : "賣家未附實品圖"}</span>
      </div>
    `;
  }

  function renderStatusRibbon(status) {
    if (status === "pending") return `<span class="status-ribbon status-pending">洽談中</span>`;
    if (status === "closed") return `<span class="status-ribbon status-closed">已贈出／售出</span>`;
    return "";
  }

  function renderMeetupBox(item) {
    const districtLabel =
      item.districts.length <= 2
        ? item.districts.map((d) => d.replace("區", "")).join(" · ")
        : `${item.districts
            .slice(0, 2)
            .map((d) => d.replace("區", ""))
            .join(" · ")} 等 ${item.districts.length} 區`;

    const spotsText = (item.meetupSpots || []).join(" ／ ");
    const mrtHtml = (item.mrtStations || [])
      .map((st) => `<span class="mrt-chip">🚇 ${escapeHtml(st)}</span>`)
      .join("");

    const showTimeChip =
      item.meetupTime &&
      item.meetupTime !== "站內信相約" &&
      item.meetupTime !== "已贈出" &&
      item.meetupTime !== "線上轉贈";
    const timeHtml = showTimeChip
      ? `<span class="time-chip">⏰ ${escapeHtml(item.meetupTime)}</span>`
      : "";

    const constraintHtml = item.pickupConstraints
      ? `<span class="constraint-chip">⚠ ${escapeHtml(item.pickupConstraints)}</span>`
      : "";

    const hasMetaRow = mrtHtml || timeHtml || constraintHtml;

    return `
      <div class="meetup-box">
        <div class="meetup-main-line">
          <span class="district-chip ${item.districts.length > 1 ? "multi" : ""}">${escapeHtml(
      districtLabel
    )}</span>
          <span class="meetup-spots-text">${escapeHtml(spotsText)}</span>
        </div>
        ${hasMetaRow ? `<div class="meetup-meta-row">${mrtHtml}${timeHtml}${constraintHtml}</div>` : ""}
      </div>
    `;
  }

  function renderItems() {
    const container = document.getElementById("items-container");
    const countEl = document.getElementById("result-count");
    const resetBtn = document.getElementById("reset-filters-btn");
    const loadMoreWrap = document.getElementById("load-more-wrap");
    const loadMoreBtn = document.getElementById("load-more-btn");

    container.className = `items-container view-${state.view}`;
    const allItems = getFilteredItems();
    const items = allItems.slice(0, state.visibleLimit);

    countEl.textContent = `顯示 ${allItems.length} 件物件`;
    resetBtn.classList.toggle("hidden", !hasCustomFilters());

    if (loadMoreWrap && loadMoreBtn) {
      const remaining = allItems.length - items.length;
      loadMoreWrap.classList.toggle("hidden", remaining <= 0);
      loadMoreBtn.textContent = `載入更多物件（尚有 ${remaining} 件）`;
    }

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
      return;
    }

    const htmlParts = [];
    items.forEach((item, index) => {
      const post = POSTS[item.postId];
      const intentMeta = INTENT_META[item.intent] || INTENT_META.sell;
      const siblings = getPostSiblings(item.postId);
      const siblingCount = item.sourceType === "article" ? siblings.length - 1 : 0;
      const isPinned = item.sourceType === "pinned_push";
      const firstBoard = BOARD_BY_ID[item.boards[0]];
      const boardShort = firstBoard ? firstBoard.short : item.boards[0] || "";
      const sourceText = isPinned
        ? `[置底串]`
        : `[${boardShort}]`;

      const hasImg = item.images && item.images.length > 0;
      const mediaContent = hasImg
        ? `<img src="${escapeHtml(item.images[0])}" alt="${escapeHtml(item.title)}｜${escapeHtml(
            (item.districts || []).join("、") || "雙北面交"
          )}" ${index < 3 ? 'fetchpriority="high"' : 'loading="lazy"'} referrerpolicy="no-referrer" data-fallback-id="${item.id}" />`
        : buildPlaceholderHtml(item);

      const priceClass =
        item.intent === "free" ? "is-free" : item.intent === "swap" ? "is-swap" : "";

      const primaryPlace =
        (item.mrtStations && item.mrtStations.length > 0
          ? `捷運${item.mrtStations[0]}`
          : (item.meetupSpots && item.meetupSpots[0]) || (item.districts && item.districts[0]) || "雙北面交");
      const compactMetaText = `${primaryPlace} · ${item.condition || "二手"}`;

      htmlParts.push(`
          <article class="item-card ${item.status === "closed" ? "is-closed" : ""}" data-card-item="${item.id}">
            <div class="card-media" data-open-item="${item.id}">
              ${mediaContent}
              <span class="board-tag-overlay num ${isPinned ? "is-pinned" : ""}">${escapeHtml(sourceText)}</span>
              ${renderStatusRibbon(item.status)}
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
                </div>
              </div>

              <div class="card-main-top">
                <div class="card-title card-title-heading">
                  <button type="button" class="item-title-btn" data-open-item="${item.id}">
                    ${escapeHtml(item.title)}
                  </button>
                </div>
                <div class="card-price-row">
                  <span class="price-text num ${priceClass}">${escapeHtml(item.priceDisplay)}</span>
                </div>
              </div>

              ${renderMeetupBox(item)}

              <div class="card-meta-pills">
                <span class="meta-pill-neutral">${escapeHtml(compactMetaText)}</span>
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

              <div class="list-price-bar">
                <span class="condition-chip">${escapeHtml(item.condition)}</span>
                <span class="price-text num ${priceClass}">${escapeHtml(item.priceDisplay)}</span>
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
        `);
    });

    container.innerHTML = htmlParts.join("");

    container.querySelectorAll("img[data-fallback-id]").forEach((img) => {
      img.addEventListener("error", () => {
        const item = ITEMS.find((x) => x.id === img.dataset.fallbackId);
        if (!item || !img.parentElement) return;
        const wrapper = document.createElement("div");
        wrapper.innerHTML = buildPlaceholderHtml(item);
        img.replaceWith(wrapper.firstElementChild);
      });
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
                  <strong class="num">${escapeHtml(sib.priceDisplay)}</strong>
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

    const mrtText = item.mrtStations && item.mrtStations.length > 0
      ? `（近捷運 ${item.mrtStations.join("、")}）`
      : "";

    modalBody.innerHTML = `
      ${galleryHtml}
      ${pinnedBoxHtml}

      <div class="modal-info-grid">
        <div>
          <span class="label">價格／交換條件</span>
          <strong class="num" style="font-size:16px;">${escapeHtml(item.priceDisplay)}</strong>
        </div>
        <div>
          <span class="label">物品狀況</span>
          <strong>${escapeHtml(item.condition)}</strong>
        </div>
        <div style="grid-column: 1 / -1;">
          <span class="label">詳細面交地點與區域</span>
          <strong>${escapeHtml(item.districts.join("、"))}｜${escapeHtml(
      (item.meetupSpots || []).join(" ／ ")
    )}${escapeHtml(mrtText)}</strong>
        </div>
        <div>
          <span class="label">可面交時段／條件</span>
          <strong>${escapeHtml(item.meetupTime || "站內信相約")}${
      item.pickupConstraints ? ` · ⚠ ${escapeHtml(item.pickupConstraints)}` : ""
    }</strong>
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
      img.addEventListener("error", () => {
        img.parentElement.remove();
      });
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
          <span class="label">詳細面交地點與備註</span>
          <strong>${escapeHtml(post.meetupSummary)}</strong> — ${escapeHtml(post.note)}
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
              <strong class="num">${escapeHtml(it.priceDisplay)}</strong>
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
    modalTitle.textContent = `雙北 ${BOARDS.length} 個地方板交易／贈送規則總覽`;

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
                <td>${escapeHtml(b.district)}</td>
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
      foot.innerHTML = `<button type="button" class="mobile-drawer-apply" id="mobile-filter-apply">查看結果</button>`;

      body.appendChild(head);
      body.appendChild(scrollWrap);
      body.appendChild(foot);

      const closeDrawer = () => {
        state.filtersCollapsed = true;
        renderFilterCollapseUI();
      };
      document.getElementById("mobile-filter-close")?.addEventListener("click", closeDrawer);
      document.getElementById("mobile-filter-apply")?.addEventListener("click", closeDrawer);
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
      const distNames = [...state.districts].map((d) => d.replace("區", "")).join("、");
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
    if (headerSyncEl) headerSyncEl.textContent = LAST_SYNC;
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
        renderAll();
      });
    });

    document.querySelectorAll("#source-switcher .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#source-switcher .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.source = btn.dataset.source;
        renderAll();
      });
    });

    document.getElementById("filter-active-only").addEventListener("change", (e) => {
      state.activeOnly = e.target.checked;
      renderAll();
    });

    document.getElementById("filter-shipping").addEventListener("change", (e) => {
      state.shippingOnly = e.target.checked;
      renderAll();
    });

    document.getElementById("filter-hide-reseller").addEventListener("change", (e) => {
      state.hideReseller = e.target.checked;
      renderAll();
    });

    document.getElementById("sort-select").addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderItems();
    });

    document.querySelectorAll(".view-switcher .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".view-switcher .seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.view = btn.dataset.view;
        renderItems();
      });
    });

    document.querySelectorAll("#city-switcher .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.city = btn.dataset.city;
        state.visibleLimit = 30;
        renderAll();
      });
    });

    const loadMoreBtn = document.getElementById("load-more-btn");
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", () => {
        state.visibleLimit += 30;
        renderItems();
      });
    }

    document.getElementById("reset-filters-btn").addEventListener("click", () => {
      state.search = "";
      state.intent = PAGE_CFG.defaultIntent || "all";
      state.source = "all";
      state.city = PAGE_CFG.defaultCity || "all";
      state.districts.clear();
      state.category = PAGE_CFG.defaultCategory || "全部";
      state.activeOnly = true;
      state.shippingOnly = false;
      state.hideReseller = true;
      state.visibleLimit = 30;

      searchInput.value = "";
      document.getElementById("filter-active-only").checked = true;
      document.getElementById("filter-shipping").checked = false;
      document.getElementById("filter-hide-reseller").checked = true;

      document.querySelectorAll("#intent-tabs .intent-tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.intent === state.intent);
      });
      document.querySelectorAll("#source-switcher .seg-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.source === "all");
      });

      renderAll();
    });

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

    window.addEventListener("resize", () => {
      renderFilterCollapseUI();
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
