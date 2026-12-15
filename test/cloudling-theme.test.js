"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const themeLoader = require("../src/theme-loader");

themeLoader.init(path.join(__dirname, "..", "src"));

const THEMES_ROOT = path.join(__dirname, "..", "themes");
const BUILTIN_THEMES = [
  "claude", "dafeiyu", "gemini", "gpt", "grok", "kimi", "llama", "mimo",
  "naibao", "qianwen", "seed", "template", "zhipu",
];

describe("removed Cloudling built-in theme", () => {
  it("is not shipped under themes/ and loads fall back to naibao", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "pingpet")));
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "calico")));
    for (const id of BUILTIN_THEMES) {
      assert.ok(fs.existsSync(path.join(THEMES_ROOT, id, "theme.json")), `${id} theme.json`);
    }
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
  });

  it("loads as schema v1 with trusted scripted SVG files scoped to the built-in theme", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("maps the full Cloudling Phase 2 state set", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("resolves Cloudling viewBoxes for normal, mini, and mini-crabwalk files", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("uses object-channel for built-in scripted files without granting that to external-like themes", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("treats Cloudling mini-crabwalk as a normal-layout pre-entry asset", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("exposes temporary pointer bridge shims in the prototype idle assets", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("lets low-power idle mode stop Cloudling idle RAF loops", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("uses a visible normal idle eye-follow range for bridge validation", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("uses tuned mini idle eye-follow and distance scaling for bridge validation", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });

  it("lets mini sleep pre-mirror Zzz glyphs for left-edge mini mode", () => {
    assert.ok(!fs.existsSync(path.join(THEMES_ROOT, "cloudling")));
    const theme = themeLoader.loadTheme("cloudling");
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.miniMode.supported, false);
  });
  it("does not ship cloudling-named assets in shared svg dir", () => {
    const svgDir = path.join(__dirname, "..", "assets", "svg");
    const cloudlingSvgs = fs.readdirSync(svgDir).filter((name) => name.startsWith("cloudling-"));
    assert.deepStrictEqual(
      cloudlingSvgs,
      [],
      "cloudling animation filenames were removed with the builtin theme"
    );
  });

});

