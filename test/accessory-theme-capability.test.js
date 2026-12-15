"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const themeLoader = require("../src/theme-loader");
const { buildThemeMetadata } = require("../src/theme-metadata");
const {
  buildCapabilities,
  collectRequiredAssetFiles,
  projectThemeVisualUsages,
} = require("../src/theme-schema");
const { loadBuiltinTheme, SHIPPED_IDLE_ASSET } = require("./helpers/rich-theme-fixture");

const ROOT = path.join(__dirname, "..");
const REMOVED_THEME_DIRS = ["pingpet", "calico", "cloudling"].map((id) => path.join(ROOT, "themes", id));

themeLoader.init(path.join(ROOT, "src"));

describe("built-in accessory capability contracts", () => {
  it("keeps raw metadata and normalized runtime capability aligned for shipped builtins", () => {
    for (const themeId of ["naibao", "claude", "gemini"]) {
      const theme = themeLoader.loadTheme(themeId);
      const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "themes", themeId, "theme.json"), "utf8"));
      const metadata = buildThemeMetadata(themeId, raw, true, path.join(ROOT, "themes", themeId));
      assert.strictEqual(metadata.capabilities.accessories, false, `${themeId} metadata`);
      assert.strictEqual(theme._capabilities.accessories, false, `${themeId} runtime`);
      assert.strictEqual(metadata.capabilities.accessories, theme._capabilities.accessories);
    }
  });

  it("removed PingPet-era builtin theme directories are not shipped", () => {
    for (const dir of REMOVED_THEME_DIRS) {
      assert.strictEqual(
        fs.existsSync(dir),
        false,
        `${path.relative(ROOT, dir)} must not exist in PingPet builtins`
      );
    }
  });

  it("does not ship legacy assets/accessories tree", () => {
    assert.strictEqual(
      fs.existsSync(path.join(ROOT, "assets", "accessories")),
      false,
      "assets/accessories must stay removed in PingPet"
    );
  });

  it("projects shipped builtin visuals to theme-local raster idle art only", () => {
    const normalized = loadBuiltinTheme("naibao");
    assert.strictEqual(normalized._capabilities.accessories, false);
    assert.strictEqual(normalized.miniMode && normalized.miniMode.supported, false);
    assert.ok(!normalized.workingTiers || normalized.workingTiers.length === 0);
    assert.ok(!normalized.jugglingTiers || normalized.jugglingTiers.length === 0);

    const raw = JSON.parse(JSON.stringify(normalized));
    delete raw._capabilities;
    delete raw._stateBindings;
    delete raw._themeDir;
    delete raw._builtin;
    delete raw._id;
    delete raw._marginEnvelopeFiles;

    const usages = projectThemeVisualUsages(raw);
    const files = collectRequiredAssetFiles(raw);
    assert.ok(usages.length > 0);
    assert.ok(files.includes(SHIPPED_IDLE_ASSET));
    assert.ok(!usages.some((usage) => usage.source === "rendering.objectChannelFiles"));
    for (const file of files) {
      assert.ok(
        file === SHIPPED_IDLE_ASSET || file.endsWith(".png"),
        `${file} should be shipped builtin raster art`
      );
    }
  });
});