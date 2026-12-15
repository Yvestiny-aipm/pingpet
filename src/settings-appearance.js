"use strict";

// Settings window light/dark palette chosen from the sidebar footer.
//
// The stylesheets express dark mode as `@media (prefers-color-scheme: dark)`
// blocks, and language-picker.css is shared with Dashboard and the tutorial,
// so instead of duplicating every block under an attribute selector this
// rewrites the media condition of those rules in this document only:
// "system" restores the original query, "light"/"dark" pin it to a constant.
// Rule order and selector specificity stay exactly as authored.
function buildSettingsAppearanceExports() {
  const APPEARANCES = ["system", "light", "dark"];
  const DARK_FEATURE = /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi;
  const DARK_QUERY = "(prefers-color-scheme: dark)";
  const ALWAYS_TRUE = "(min-width: 0px)";
  const ALWAYS_FALSE = "(max-width: 0px) and (min-width: 1px)";
  const originalMediaText = new WeakMap();

  function normalizeAppearance(value) {
    return APPEARANCES.includes(value) ? value : "system";
  }

  function systemPrefersDark(win) {
    try {
      return !!(win && typeof win.matchMedia === "function" && win.matchMedia(DARK_QUERY).matches);
    } catch {
      return false;
    }
  }

  function resolveAppearance(value, win) {
    const appearance = normalizeAppearance(value);
    if (appearance !== "system") return appearance;
    return systemPrefersDark(win) ? "dark" : "light";
  }

  function mediaTextFor(original, appearance) {
    if (appearance === "system") return original;
    const replacement = appearance === "dark" ? ALWAYS_TRUE : ALWAYS_FALSE;
    return original.replace(DARK_FEATURE, replacement);
  }

  function readRules(container) {
    try {
      return container && container.cssRules ? Array.from(container.cssRules) : [];
    } catch {
      return [];
    }
  }

  function visitRules(rules, appearance) {
    let rewritten = 0;
    for (const rule of rules) {
      const media = rule && rule.media;
      if (media && typeof media.mediaText === "string") {
        const original = originalMediaText.has(rule) ? originalMediaText.get(rule) : media.mediaText;
        DARK_FEATURE.lastIndex = 0;
        if (DARK_FEATURE.test(original)) {
          originalMediaText.set(rule, original);
          const next = mediaTextFor(original, appearance);
          if (media.mediaText !== next) media.mediaText = next;
          rewritten += 1;
        }
      }
      rewritten += visitRules(readRules(rule), appearance);
    }
    return rewritten;
  }

  // Returns the number of dark media rules now following `value`.
  function applyAppearance(doc, value) {
    if (!doc) return 0;
    const appearance = normalizeAppearance(value);
    let rewritten = 0;
    for (const sheet of Array.from(doc.styleSheets || [])) {
      rewritten += visitRules(readRules(sheet), appearance);
    }
    const win = doc.defaultView;
    if (doc.documentElement && doc.documentElement.dataset) {
      doc.documentElement.dataset.appearance = resolveAppearance(appearance, win);
    }
    return rewritten;
  }

  function onSystemAppearanceChange(win, callback) {
    if (!win || typeof win.matchMedia !== "function" || typeof callback !== "function") return () => {};
    let query;
    try { query = win.matchMedia(DARK_QUERY); } catch { return () => {}; }
    if (!query || typeof query.addEventListener !== "function") return () => {};
    query.addEventListener("change", callback);
    return () => query.removeEventListener("change", callback);
  }

  return {
    APPEARANCES,
    normalizeAppearance,
    resolveAppearance,
    applyAppearance,
    onSystemAppearanceChange,
  };
}

const settingsAppearanceExports = buildSettingsAppearanceExports();

if (typeof module !== "undefined" && module.exports) {
  module.exports = settingsAppearanceExports;
}
if (typeof globalThis !== "undefined") {
  globalThis.PingPetSettingsAppearance = settingsAppearanceExports;
}
