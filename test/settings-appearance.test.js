"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const appearance = require("../src/settings-appearance");
const prefs = require("../src/prefs");
const { updateRegistry } = require("../src/settings-actions");

function mediaRule(mediaText, cssRules = []) {
  return { media: { mediaText }, cssRules };
}

function fakeDocument({ systemDark = false, sheets }) {
  const listeners = [];
  const win = {
    matchMedia(query) {
      assert.equal(query, "(prefers-color-scheme: dark)");
      return {
        matches: systemDark,
        addEventListener: (type, cb) => listeners.push([type, cb]),
        removeEventListener: (type, cb) => {
          const index = listeners.findIndex((entry) => entry[0] === type && entry[1] === cb);
          if (index >= 0) listeners.splice(index, 1);
        },
      };
    },
  };
  return {
    doc: { styleSheets: sheets, defaultView: win, documentElement: { dataset: {} } },
    win,
    listeners,
  };
}

test("settingsAppearance defaults to following the system and only accepts three values", () => {
  assert.equal(prefs.getDefaults().settingsAppearance, "system");
  for (const value of ["system", "light", "dark"]) {
    assert.equal(updateRegistry.settingsAppearance(value).status, "ok");
  }
  for (const value of ["auto", "", null, true]) {
    assert.equal(updateRegistry.settingsAppearance(value).status, "error");
  }
});

test("pinning an appearance rewrites only dark media rules and restores them for system", () => {
  const dark = mediaRule("(prefers-color-scheme: dark)");
  const combined = mediaRule("(prefers-color-scheme: dark) and (max-width: 720px)");
  const narrow = mediaRule("(max-width: 720px)");
  const plain = { selectorText: ".x" };
  const nested = mediaRule("(prefers-color-scheme: dark)");
  const wrapper = { cssRules: [nested] };
  const blocked = {};
  Object.defineProperty(blocked, "cssRules", { get() { throw new Error("cross-origin"); } });
  const { doc } = fakeDocument({ sheets: [{ cssRules: [plain, dark, narrow, combined] }, { cssRules: [wrapper] }, blocked] });

  assert.equal(appearance.applyAppearance(doc, "dark"), 3);
  assert.equal(dark.media.mediaText, "(min-width: 0px)");
  assert.equal(combined.media.mediaText, "(min-width: 0px) and (max-width: 720px)");
  assert.equal(nested.media.mediaText, "(min-width: 0px)");
  assert.equal(narrow.media.mediaText, "(max-width: 720px)");
  assert.equal(doc.documentElement.dataset.appearance, "dark");

  appearance.applyAppearance(doc, "light");
  assert.equal(dark.media.mediaText, "(max-width: 0px) and (min-width: 1px)");
  assert.equal(combined.media.mediaText, "(max-width: 0px) and (min-width: 1px) and (max-width: 720px)");
  assert.equal(doc.documentElement.dataset.appearance, "light");

  appearance.applyAppearance(doc, "system");
  assert.equal(dark.media.mediaText, "(prefers-color-scheme: dark)");
  assert.equal(combined.media.mediaText, "(prefers-color-scheme: dark) and (max-width: 720px)");
  assert.equal(nested.media.mediaText, "(prefers-color-scheme: dark)");
  assert.equal(narrow.media.mediaText, "(max-width: 720px)");
});

test("system appearance resolves through the OS preference and unknown values fall back to system", () => {
  const darkSystem = fakeDocument({ systemDark: true, sheets: [] });
  assert.equal(appearance.resolveAppearance("system", darkSystem.win), "dark");
  assert.equal(appearance.resolveAppearance("light", darkSystem.win), "light");
  assert.equal(appearance.resolveAppearance("bogus", darkSystem.win), "dark");
  assert.equal(appearance.normalizeAppearance("bogus"), "system");
  appearance.applyAppearance(darkSystem.doc, "system");
  assert.equal(darkSystem.doc.documentElement.dataset.appearance, "dark");

  const lightSystem = fakeDocument({ systemDark: false, sheets: [] });
  assert.equal(appearance.resolveAppearance("system", lightSystem.win), "light");
  assert.equal(appearance.resolveAppearance("system", null), "light");
});

test("system appearance changes can be observed and unsubscribed", () => {
  const { win, listeners } = fakeDocument({ sheets: [] });
  const off = appearance.onSystemAppearanceChange(win, () => {});
  assert.equal(listeners.length, 1);
  assert.equal(listeners[0][0], "change");
  off();
  assert.equal(listeners.length, 0);
  assert.equal(typeof appearance.onSystemAppearanceChange(null, () => {}), "function");
});
