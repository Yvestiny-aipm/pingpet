"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const themeLoader = require("../src/theme-loader");
const { OFFICIAL_PET_IDS_ORDERED } = require("../src/pingpet-official-pets");

const SRC_DIR = path.join(__dirname, "..", "src");
const REPO_ROOT = path.join(__dirname, "..");

describe("PingPet builtin official themes (B2)", () => {
  it("discovers exactly 12 official builtin themes (no pingpet placeholder)", () => {
    themeLoader.init(SRC_DIR, null);
    const discovered = themeLoader.discoverThemes().filter((t) => t.builtin);
    const ids = discovered.map((t) => t.id).sort();
    const expected = [...OFFICIAL_PET_IDS_ORDERED].sort();
    assert.deepStrictEqual(ids, expected);
    assert.ok(!ids.includes("pingpet"));
  });

  it("loads default naibao theme strictly", () => {
    themeLoader.init(SRC_DIR, null);
    const theme = themeLoader.loadTheme("naibao", { strict: true });
    assert.strictEqual(theme._id, "naibao");
    assert.strictEqual(theme.name, "奶包");
    const asset = path.join(REPO_ROOT, "themes", "naibao", "assets", "idle.png");
    assert.ok(fs.existsSync(asset));
  });
});