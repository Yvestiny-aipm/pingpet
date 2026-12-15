"use strict";

const path = require("node:path");
const themeLoader = require("../../src/theme-loader");

const REPO_ROOT = path.join(__dirname, "..", "..");

let loaderInitialized = false;

function ensureThemeLoaderInit() {
  if (!loaderInitialized) {
    themeLoader.init(path.join(REPO_ROOT, "src"));
    loaderInitialized = true;
  }
}

function loadBuiltinTheme(themeId) {
  ensureThemeLoaderInit();
  return themeLoader.loadTheme(themeId);
}

/** Built-in naibao idle asset basename (all logical states map here on shipped builtins). */
const SHIPPED_IDLE_ASSET = "idle.png";

/**
 * @deprecated Shipped builtins no longer use an in-memory tier contract; returns naibao.
 */
function loadRichTierContractTheme() {
  return loadBuiltinTheme("naibao");
}

/** Default built-in pet (naibao). */
function loadPingPetFixtureTheme() {
  return loadBuiltinTheme("naibao");
}

/** Alternate shipped built-in for hot-swap cases (formerly calico). */
function loadCalicoFixtureTheme() {
  return loadBuiltinTheme("claude");
}

/** Third shipped built-in (formerly cloudling); mini mode is not supported. */
function loadCloudlingFixtureTheme() {
  return loadBuiltinTheme("gemini");
}

function loadMergedFixtureTheme(_fixtureDirName, themeId) {
  if (themeId === "pingpet-tier-contract" || themeId === "pingpet-state-rich" || themeId === "pingpet-fixture") {
    return loadBuiltinTheme("naibao");
  }
  if (themeId === "naibao" || themeId === "claude" || themeId === "gemini") {
    return loadBuiltinTheme(themeId);
  }
  if (themeId === "pingpet-state-calico" || themeId === "calico-fixture") return loadCalicoFixtureTheme();
  if (themeId === "pingpet-state-cloudling" || themeId === "cloudling-fixture") return loadCloudlingFixtureTheme();
  throw new Error(`loadMergedFixtureTheme: unknown runtime id ${themeId}`);
}

module.exports = {
  loadBuiltinTheme,
  loadRichTierContractTheme,
  loadPingPetFixtureTheme,
  loadCalicoFixtureTheme,
  loadCloudlingFixtureTheme,
  loadMergedFixtureTheme,
  SHIPPED_IDLE_ASSET,
};