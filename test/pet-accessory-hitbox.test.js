"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const themeLoader = require("../src/theme-loader");
const hitGeometry = require("../src/hit-geometry");
const {
  PET_ACCESSORY_IDS,
  PET_MOUTH_ACCESSORY_IDS,
  buildPetMouthAccessoryPayload,
  resolvePetAccessoryPayload,
} = require("../src/pet-customization-catalog");
const {
  BUILTIN_ACCESSORY_MOTION_PADDING,
  BUILTIN_MOUTH_ACCESSORY_MOTION_PADDING,
  resolveAccessoryAwareHitBox,
} = require("../src/pet-accessory-hitbox");
const { loadBuiltinTheme } = require("./helpers/rich-theme-fixture");

const ROOT = path.join(__dirname, "..");
const EPSILON = 1e-9;
const SVG_DIR = path.join(ROOT, "assets", "svg");
themeLoader.init(path.join(ROOT, "src"));

function baseHitBox(theme, file) {
  return theme.fileHitBoxes[file] || theme.hitBoxes.default;
}

function syntheticAccessoryTheme() {
  return structuredClone(loadBuiltinTheme("naibao"));
}

describe("accessory-aware hit boxes", () => {
  it("shipped builtins do not expose accessory customization", () => {
    for (const themeId of ["naibao", "claude"]) {
      const theme = themeLoader.loadTheme(themeId);
      assert.strictEqual(theme._capabilities.accessories, false);
      assert.strictEqual(theme._capabilities.mouthAccessories, false);
    }
    assert.strictEqual(fs.existsSync(path.join(ROOT, "themes", "pingpet")), false);
    assert.throws(() => themeLoader.loadTheme("pingpet", { strict: true }));
  });

  it("does not add a transparent hat region when no accessory is worn", () => {
    const theme = loadBuiltinTheme("naibao");
    for (const file of [
      "pingpet-working-typing.svg",
      "pingpet-headphones-groove.svg",
      "pingpet-working-building.svg",
    ]) {
      const base = baseHitBox(theme, file);
      assert.strictEqual(
        resolveAccessoryAwareHitBox(
          theme,
          "working",
          file,
          base,
          resolvePetAccessoryPayload("none", theme)
        ),
        base,
        file
      );
    }
  });

  it("keeps selected-accessory geometry size-aware without a one-size-fits-all envelope", () => {
    const theme = syntheticAccessoryTheme();
    assert.strictEqual(theme._capabilities.accessories, false);
    assert.strictEqual(theme.customization.accessories, null);
    for (const file of ["idle.png"]) {
      const base = baseHitBox(theme, file);
      const tops = new Set();
      const heights = new Set();
      for (const id of PET_ACCESSORY_IDS.filter((value) => value !== "none")) {
        const resolved = resolveAccessoryAwareHitBox(
          theme,
          "working",
          file,
          base,
          resolvePetAccessoryPayload(id, theme)
        );
        assert.ok(resolved.x <= base.x + EPSILON, `${file}/${id} must preserve the base left edge`);
        assert.ok(resolved.y <= base.y + EPSILON, `${file}/${id} must preserve the base top edge`);
        assert.ok(resolved.x + resolved.w + EPSILON >= base.x + base.w, `${file}/${id} must preserve the base right edge`);
        assert.ok(resolved.y + resolved.h + EPSILON >= base.y + base.h, `${file}/${id} must preserve the base bottom edge`);
        tops.add(resolved.y);
        heights.add(resolved.h);
      }
      assert.equal(tops.size, 1, `${file} shipped theme has no accessory dimensions to react to`);
      assert.equal(heights.size, 1);
      for (const id of PET_ACCESSORY_IDS.filter((value) => value !== "none")) {
        assert.deepStrictEqual(
          resolveAccessoryAwareHitBox(theme, "working", file, base, resolvePetAccessoryPayload(id, theme)),
          base
        );
      }
    }
  });

  it("no longer ships pingpet-specific building helmet hitbox overrides", () => {
    const theme = loadBuiltinTheme("naibao");
    assert.strictEqual(theme.fileHitBoxes && theme.fileHitBoxes["pingpet-working-building.svg"], undefined);
  });

  it("keeps legacy motion envelope tables aligned with assets/svg placeholders", () => {
    const theme = loadBuiltinTheme("naibao");
    assert.strictEqual(fs.existsSync(path.join(ROOT, "themes", "pingpet")), false);
    assert.strictEqual(fs.existsSync(path.join(ROOT, "themes", "cloudling")), false);
    const measured = BUILTIN_ACCESSORY_MOTION_PADDING.pingpet || {};
    assert.ok(Object.keys(measured).length > 0, "pingpet padding table");
    for (const file of Object.keys(measured)) {
      if (!fs.existsSync(path.join(SVG_DIR, file))) continue;
      const viewBox = hitGeometry.resolveViewBox(theme, "idle", file);
      assert.ok(viewBox && viewBox.width > 0, `pingpet/${file}: effective viewBox`);
    }
    assert.ok(
      Object.keys(measured).some((file) => fs.existsSync(path.join(SVG_DIR, file))),
      "at least one pingpet padding entry should map to a shipped placeholder"
    );
  });

  it("keeps headphones hatless policy in synthetic descriptors", () => {
    const theme = syntheticAccessoryTheme();
    assert.strictEqual(theme.customization.accessories, null);
    assert.strictEqual(theme.customization.mouthAccessories, null);
    assert.strictEqual(fs.existsSync(path.join(ROOT, "assets", "accessories")), false);
    assert.strictEqual(fs.existsSync(path.join(ROOT, "themes", "pingpet")), false);
  });

  it("keeps mouth catalog ids stable", () => {
    assert.deepStrictEqual(PET_MOUTH_ACCESSORY_IDS, ["none", "cigarette"]);
    const measured = BUILTIN_MOUTH_ACCESSORY_MOTION_PADDING.pingpet;
    assert.ok(Object.keys(measured).length > 0);
  });

  it("unions head and mouth hit geometry without reviving hidden slots", () => {
    const theme = syntheticAccessoryTheme();
    const file = "pingpet-working-typing.svg";
    const base = baseHitBox(theme, file);
    const head = resolvePetAccessoryPayload("wizard-hat", theme);
    const mouth = buildPetMouthAccessoryPayload("cigarette", theme);
    const headOnly = resolveAccessoryAwareHitBox(theme, "working", file, base, { head, mouth: null });
    const mouthOnly = resolveAccessoryAwareHitBox(theme, "working", file, base, { head: null, mouth });
    const both = resolveAccessoryAwareHitBox(theme, "working", file, base, { head, mouth });

    for (const box of [headOnly, mouthOnly]) {
      assert.ok(both.x <= box.x + EPSILON);
      assert.ok(both.y <= box.y + EPSILON);
      assert.ok(both.x + both.w + EPSILON >= box.x + box.w);
      assert.ok(both.y + both.h + EPSILON >= box.y + box.h);
    }

    const hiddenFile = "pingpet-working-building.svg";
    const hiddenBase = baseHitBox(theme, hiddenFile);
    assert.deepStrictEqual(
      resolveAccessoryAwareHitBox(
        theme,
        "working",
        hiddenFile,
        hiddenBase,
        { head: null, mouth }
      ),
      hiddenBase
    );
  });

  it("keeps hidden accessories from changing the animation hitbox", () => {
    const theme = syntheticAccessoryTheme();
    const file = "pingpet-collapse-sleep.svg";
    const base = baseHitBox(theme, file);
    assert.strictEqual(
      resolveAccessoryAwareHitBox(
        theme,
        "collapsing",
        file,
        base,
        resolvePetAccessoryPayload("wizard-hat", theme)
      ),
      base
    );
  });
});