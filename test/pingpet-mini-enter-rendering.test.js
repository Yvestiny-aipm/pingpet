"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const REPO_ROOT = path.join(__dirname, "..");
const {
  loadPingPetFixtureTheme,
  loadCloudlingFixtureTheme,
} = require("./helpers/rich-theme-fixture");

describe("mini enter SVG rendering", () => {
  it("does not ship pingpet mini-enter assets on current builtins", () => {
    assert.strictEqual(fs.existsSync(path.join(REPO_ROOT, "themes", "pingpet")), false);

    const naibao = loadPingPetFixtureTheme();
    const gemini = loadCloudlingFixtureTheme();

    assert.strictEqual(naibao.miniMode.supported, false);
    assert.strictEqual(gemini.miniMode.supported, false);
    assert.strictEqual(naibao.miniMode.states && naibao.miniMode.states["mini-enter"], undefined);
    assert.strictEqual(gemini.miniMode.states && gemini.miniMode.states["mini-enter"], undefined);
  });
});