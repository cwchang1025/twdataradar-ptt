(() => {
  "use strict";

  const STORAGE_KEYS = ["twdr_theme", "taipei_market_theme", "ecoupon_theme"];

  function getSavedTheme() {
    for (const key of STORAGE_KEYS) {
      try {
        const val = localStorage.getItem(key);
        if (val === "dark" || val === "light") return val;
      } catch (_) {}
    }
    return "light";
  }

  function saveTheme(theme) {
    for (const key of STORAGE_KEYS) {
      try {
        localStorage.setItem(key, theme);
      } catch (_) {}
    }
  }

  function syncThemeIcons() {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    const moon = document.getElementById("theme-icon-moon");
    const sun = document.getElementById("theme-icon-sun");
    if (moon) moon.classList.toggle("hidden", cur === "dark");
    if (sun) sun.classList.toggle("hidden", cur !== "dark");
    const btn = document.getElementById("theme-toggle");
    if (btn) btn.setAttribute("aria-pressed", String(cur === "dark"));
  }

  function initThemeToggle() {
    const initial = document.documentElement.getAttribute("data-theme") || getSavedTheme();
    document.documentElement.setAttribute("data-theme", initial);
    syncThemeIcons();

    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      saveTheme(next);
      syncThemeIcons();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initThemeToggle);
  } else {
    initThemeToggle();
  }
})();
