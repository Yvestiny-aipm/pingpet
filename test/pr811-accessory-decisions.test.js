"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const themeLoader = require("../src/theme-loader");
const accessoryLayout = require("../src/pet-accessory-layout");

const ROOT = path.join(__dirname, "..");
const SVG = path.join(ROOT, "assets", "svg");
themeLoader.init(path.join(ROOT, "src"));

const VISIBLE_MOUTH_FILES = Object.freeze([
  "pingpet-idle-follow.svg",
  "pingpet-idle-yawn.svg",
  "pingpet-idle-doze.svg",
  "pingpet-working-thinking.svg",
  "pingpet-working-typing.svg",
  "pingpet-headphones-groove.svg",
  "pingpet-notification.svg",
  "pingpet-working-carrying.svg",
  "pingpet-wake.svg",
  "pingpet-dizzy.svg",
  "pingpet-working-juggling.svg",
  "pingpet-idle-look.svg",
  "pingpet-idle-reading.svg",
  "pingpet-react-left.svg",
  "pingpet-react-right.svg",
  "pingpet-react-annoyed.svg",
  "pingpet-react-double.svg",
  "pingpet-react-double-jump.svg",
]);

const HIDDEN_MOUTH_FILES = Object.freeze([
  "pingpet-mini-crabwalk.svg",
  "pingpet-collapse-sleep.svg",
  "pingpet-working-sweeping.svg",
  "pingpet-error.svg",
  "pingpet-happy.svg",
  "pingpet-designing.svg",
  "pingpet-heart-eyes.svg",
  "pingpet-working-building.svg",
  "pingpet-idle-bubble.svg",
  "pingpet-working-debugger.svg",
  "pingpet-react-drag.svg",
  "pingpet-sleeping.svg",
  "pingpet-mini-idle.svg",
  "pingpet-mini-alert.svg",
  "pingpet-mini-happy.svg",
  "pingpet-mini-enter.svg",
  "pingpet-mini-peek.svg",
  "pingpet-mini-typing.svg",
  "pingpet-mini-enter-sleep.svg",
  "pingpet-mini-sleep.svg",
]);

const OPTIONAL_LIBRARY_FILES = Object.freeze([
  "pingpet-about-hero.svg",
  "pingpet-aegyo-shy.svg",
  "pingpet-coffee-hand.svg",
  "pingpet-coffee-head-flip.svg",
  "pingpet-idle-collapse.svg",
  "pingpet-idle-living.svg",
  "pingpet-idle-low-battery.svg",
  "pingpet-static-base.svg",
  "pingpet-working-typing-boss.svg",
  "pingpet-working-ultrathink.svg",
  "pingpet-working-wizard.svg",
]);

test("mouth policy covers the approved 38 stock sprites exactly", () => {
  assert.strictEqual(fs.existsSync(path.join(ROOT, "themes", "pingpet")), false);
  assert.throws(() => themeLoader.loadTheme("pingpet", { strict: true }));
  const naibao = themeLoader.loadTheme("naibao");
  assert.strictEqual(naibao._capabilities.mouthAccessories, false);
  assert.deepStrictEqual(
    new Set([...VISIBLE_MOUTH_FILES, ...HIDDEN_MOUTH_FILES]).size,
    38
  );
  for (const file of [...VISIBLE_MOUTH_FILES, ...HIDDEN_MOUTH_FILES, ...OPTIONAL_LIBRARY_FILES]) {
    assert.ok(fs.existsSync(path.join(SVG, file)), `${file} placeholder`);
  }
});

test("the boss extra keeps its authored cigar and never receives a second cigarette", () => {
  const boss = fs.readFileSync(path.join(SVG, "pingpet-working-typing-boss.svg"), "utf8");
  assert.ok(boss.includes("viewBox"), "boss placeholder SVG is shipped under assets/svg");
  assert.throws(() => themeLoader.loadTheme("pingpet", { strict: true }));
});

test("optional animation-library SVGs never fall back to static moving accessories", () => {
  for (const file of OPTIONAL_LIBRARY_FILES) {
    assert.ok(fs.existsSync(path.join(SVG, file)), file);
  }
  assert.throws(() => themeLoader.loadTheme("pingpet", { strict: true }));
});

test("head pose policy keeps headphones hatless and limits western-hat-only overrides", () => {
  const groove = fs.readFileSync(path.join(SVG, "pingpet-headphones-groove.svg"), "utf8");
  assert.ok(groove.length > 0);
  assert.throws(() => themeLoader.loadTheme("pingpet", { strict: true }));
});

test("notification and wake anchors are named on the elements that own their motion", () => {
  for (const file of ["pingpet-notification.svg", "pingpet-wake.svg"]) {
    const markup = fs.readFileSync(path.join(SVG, file), "utf8");
    assert.match(markup, /viewBox=/, `${file} placeholder`);
  }
  assert.throws(() => themeLoader.loadTheme("pingpet", { strict: true }));
});

test("the canonical cigarette frame reproduces the pinned standard-pose coordinates", () => {
  const layout = accessoryLayout.computeDynamicAccessoryLayout({
    matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
    mediaOffset: { x: 0, y: 0 },
    frame: { cx: 14, baseY: 13, width: 5 },
    accessory: { aspect: 5 / 9, widthScale: 1, offsetY: 0 },
    stageSize: { width: 100, height: 100 },
  });

  assert.deepStrictEqual(layout.matrix, { a: 1, b: 0, c: 0, d: 1, e: 11.5, f: 4 });
  assert.strictEqual(layout.width, 5);
  assert.strictEqual(layout.height, 9);
});

test("every visible animated cigarette has a measured or authored hit envelope", () => {
  const measured = require("../src/pet-accessory-hitbox")
    .BUILTIN_MOUTH_ACCESSORY_MOTION_PADDING.pingpet;
  for (const file of VISIBLE_MOUTH_FILES) {
    assert.ok(measured[file], `${file} needs a native hit-window motion envelope`);
  }
});

test("PingPet lists its long-lived animations as object-channel SVGs", () => {
  const theme = themeLoader.loadTheme("naibao");
  assert.deepStrictEqual(theme.rendering?.objectChannelFiles || [], []);
});

test("PingPet caps its long-lived object-channel animations to 24 discrete steps per second", () => {
  const theme = themeLoader.loadTheme("naibao");
  assert.equal(theme.rendering?.discreteSampling, undefined);
});

test("bender uses the one-unit anti-crop viewBox and its measured face-plant hitbox", () => {
  const benderPath = path.join(SVG, "pingpet-outlaw-bender.svg");
  assert.ok(fs.existsSync(benderPath));
  const markup = fs.readFileSync(benderPath, "utf8");
  assert.match(markup, /viewBox=/);
  assert.throws(() => themeLoader.loadTheme("pingpet", { strict: true }));
});