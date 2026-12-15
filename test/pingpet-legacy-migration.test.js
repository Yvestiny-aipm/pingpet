"use strict";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const os = require("os");

const prefs = require("../src/prefs");
const migration = require("../src/pingpet-legacy-migration");
const pets = require("../src/pingpet-official-pets");

const tempDirs = [];

function makeUserData() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pingpet-b1-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe("pingpet-official-pets", () => {
  it("lists 12 official ids with naibao default", () => {
    assert.strictEqual(pets.OFFICIAL_PET_IDS_ORDERED.length, 12);
    assert.strictEqual(pets.DEFAULT_PET_ID, "naibao");
    assert.ok(pets.isOfficialPetId("naibao"));
    assert.strictEqual(pets.normalizeOfficialPetId("not-a-pet"), "naibao");
    assert.strictEqual(pets.normalizeOfficialPetId("gpt"), "gpt");
  });
});

describe("mapLegacyConfigToPrefsPatch", () => {
  it("maps position, bubbles, scale, sound, theme, agentHooks", () => {
    const { patch, applied, deferred, selectedPetId } = migration.mapLegacyConfigToPrefsPatch(
      {
        petPosition: { x: 10.2, y: 20.8 },
        bubblesEnabled: false,
        petScale: 0.7,
        agentCompletionSoundEnabled: true,
        theme: "dark",
        selectedPetId: "naibao",
        agentHooks: {
          "claude-code": { enabled: true },
          codex: { enabled: true },
          "cursor-agent": { enabled: true },
          "grok-build": { enabled: true },
        },
      },
      { currentThemeId: "pingpet" }
    );
    assert.strictEqual(patch.x, 10);
    assert.strictEqual(patch.y, 21);
    assert.strictEqual(patch.positionSaved, true);
    assert.strictEqual(patch.hideBubbles, true);
    assert.strictEqual(patch.size, "P:6");
    assert.strictEqual(patch.soundMuted, false);
    assert.strictEqual(patch.theme, "naibao");
    assert.deepStrictEqual(patch.themeAppearance, { naibao: "dark" });
    assert.ok(patch._agentHooks["cursor-agent"].enabled);
    assert.strictEqual(selectedPetId, "naibao");
    assert.ok(applied.some((d) => d.includes("selectedPetId")));
    assert.ok(!deferred.some((d) => d.includes("wait B2")));
    assert.ok(applied.length >= 5);
  });

  it("normalizes invalid selectedPetId to naibao theme", () => {
    const { patch } = migration.mapLegacyConfigToPrefsPatch(
      { selectedPetId: "unknown-pet" },
      { currentThemeId: "pingpet" }
    );
    assert.strictEqual(patch.theme, "naibao");
  });
});

describe("runPingPetLegacyMigration", () => {
  it("migrates config.json into pingpet-prefs and writes marker + backup", () => {
    const userDataDir = makeUserData();
    const legacy = {
      selectedPetId: "naibao",
      petScale: 1,
      bubblesEnabled: false,
      petPosition: { x: 100, y: 200 },
      theme: "dark",
      agentCompletionSoundEnabled: false,
      agentHooks: {
        "claude-code": { enabled: true },
        codex: { enabled: true },
        "cursor-agent": { enabled: true },
        "grok-build": { enabled: true },
      },
    };
    fs.writeFileSync(path.join(userDataDir, "config.json"), JSON.stringify(legacy, null, 2));
    const prior = prefs.getDefaults();
    prior.agents["cursor-agent"].integrationInstalled = false;
    prior.agents["cursor-agent"].enabled = false;
    prior.agents["grok-build"].integrationInstalled = false;
    prior.agents["grok-build"].enabled = false;
    prior.x = 999;
    prior.y = 999;
    prefs.save(path.join(userDataDir, "pingpet-prefs.json"), prior);

    const first = migration.runPingPetLegacyMigration({
      userDataDir,
      prefsModule: prefs,
      log: () => {},
    });
    assert.strictEqual(first.status, "migrated");
    assert.ok(first.detail.backupDir);
    assert.ok(fs.existsSync(path.join(first.detail.backupDir, "config.json")));
    assert.ok(fs.existsSync(path.join(first.detail.backupDir, "pingpet-prefs.json")));

    const loaded = prefs.load(path.join(userDataDir, "pingpet-prefs.json")).snapshot;
    assert.strictEqual(loaded.x, 100);
    assert.strictEqual(loaded.y, 200);
    assert.strictEqual(loaded.positionSaved, true);
    assert.strictEqual(loaded.hideBubbles, true);
    assert.strictEqual(loaded.soundMuted, true);
    assert.strictEqual(loaded.theme, "naibao");
    assert.strictEqual(loaded.themeAppearance.naibao, "dark");
    assert.strictEqual(loaded.agents["cursor-agent"].enabled, true);
    assert.strictEqual(loaded.agents["cursor-agent"].integrationInstalled, true);
    assert.strictEqual(loaded.agents["grok-build"].enabled, true);
    assert.strictEqual(loaded.agents["grok-build"].integrationInstalled, true);

    assert.ok(fs.existsSync(path.join(userDataDir, "config.json")));

    const second = migration.runPingPetLegacyMigration({
      userDataDir,
      prefsModule: prefs,
      log: () => {},
    });
    assert.strictEqual(second.status, "skipped");
  });

  it("skips when no legacy config.json", () => {
    const userDataDir = makeUserData();
    const result = migration.runPingPetLegacyMigration({
      userDataDir,
      prefsModule: prefs,
      log: () => {},
    });
    assert.strictEqual(result.status, "skipped");
    assert.strictEqual(result.detail.status, "skipped-no-legacy");
    assert.ok(fs.existsSync(path.join(userDataDir, migration.MARKER_NAME)));
  });
});

describe("runPingPetB2PetThemeMigration", () => {
  it("applies B1 marker selectedPetId when prefs still use pingpet placeholder", () => {
    const userDataDir = makeUserData();
    const prior = prefs.getDefaults();
    prior.theme = "pingpet";
    prior.themeAppearance = { pingpet: "dark" };
    prefs.save(path.join(userDataDir, "pingpet-prefs.json"), prior);
    fs.writeFileSync(
      path.join(userDataDir, migration.MARKER_NAME),
      JSON.stringify({ version: 1, status: "migrated", selectedPetId: "gpt" }, null, 2)
    );

    const result = migration.runPingPetB2PetThemeMigration({
      userDataDir,
      prefsModule: prefs,
      log: () => {},
    });
    assert.strictEqual(result.status, "applied");
    const loaded = prefs.load(path.join(userDataDir, "pingpet-prefs.json")).snapshot;
    assert.strictEqual(loaded.theme, "gpt");
    assert.strictEqual(loaded.themeAppearance.gpt, "dark");
    assert.strictEqual(loaded.themeAppearance.pingpet, undefined);
    assert.ok(fs.existsSync(path.join(userDataDir, migration.B2_MARKER_NAME)));
  });

  it("does not override an official theme the user already chose", () => {
    const userDataDir = makeUserData();
    const prior = prefs.getDefaults();
    prior.theme = "kimi";
    prefs.save(path.join(userDataDir, "pingpet-prefs.json"), prior);
    fs.writeFileSync(
      path.join(userDataDir, migration.MARKER_NAME),
      JSON.stringify({ version: 1, status: "migrated", selectedPetId: "gpt" }, null, 2)
    );

    const result = migration.runPingPetB2PetThemeMigration({
      userDataDir,
      prefsModule: prefs,
      log: () => {},
    });
    assert.strictEqual(result.status, "skipped");
    const loaded = prefs.load(path.join(userDataDir, "pingpet-prefs.json")).snapshot;
    assert.strictEqual(loaded.theme, "kimi");
  });
});