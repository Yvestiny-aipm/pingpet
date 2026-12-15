"use strict";

/**
 * B4.8 acceptance coverage (盒上 / 静态 / 单测).
 * Scope: quota ring beside pet, merge & alerts, reminder presets, pingpet sources,
 * recap entry/views/data — B4.8-1 … B4.8-6.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const prefs = require("../src/prefs");
const ringGeom = require("../src/quota-ring-geometry");
const { createAccountQuotaStore } = require("../src/state-account-quota");
const { normalizeQuotaAlertThresholds } = require("../src/quota-alerts");
const { evaluateBaseEligible } = require("../src/session-hud").__test;

const ROOT = path.join(__dirname, "..");
const SESSION_HUD_SRC = fs.readFileSync(path.join(ROOT, "src", "session-hud.js"), "utf8");
const SESSIONS_TAB = fs.readFileSync(path.join(ROOT, "src", "settings-tab-sessions.js"), "utf8");
const RECAP_TAB = fs.readFileSync(path.join(ROOT, "src", "settings-tab-recap.js"), "utf8");
const MENU_SRC = fs.readFileSync(path.join(ROOT, "src", "menu.js"), "utf8");
const SETTINGS_RENDERER = fs.readFileSync(path.join(ROOT, "src", "settings-renderer.js"), "utf8");
const RING_RENDERER = fs.readFileSync(path.join(ROOT, "src", "quota-ring-renderer.js"), "utf8");
const QUOTA_ALERTS_RT = fs.readFileSync(path.join(ROOT, "src", "quota-alerts-runtime.js"), "utf8");
const STATE_ACCOUNT_QUOTA = fs.readFileSync(path.join(ROOT, "src", "state-account-quota.js"), "utf8");
const RECAP_STORE = fs.readFileSync(path.join(ROOT, "src", "recap-store.js"), "utf8");
const RECAP_METRICS = fs.readFileSync(path.join(ROOT, "src", "recap-metrics.js"), "utf8");
const DASHBOARD_RENDERER = fs.readFileSync(path.join(ROOT, "src", "dashboard-renderer.js"), "utf8");
const SETTINGS_ACTIONS = fs.readFileSync(path.join(ROOT, "src", "settings-actions.js"), "utf8");

function drawableBucket(usedPercent, resetAt) {
  return { usedPercent, resetAt };
}

describe("B4.8-1 — quota ring beside pet (current + weekly, max 3, used/remaining, HUD-independent)", () => {
  it("draws rolling outer + weekly inner; caps at three coins; display mode prefs", () => {
    assert.match(SESSION_HUD_SRC, /quota-ring\.html/);
    assert.match(SESSION_HUD_SRC, /sibling floating window/);
    assert.strictEqual(ringGeom.constants.RING_MAX_COINS, 3);
    assert.match(RING_RENDERER, /MAX_COINS = 3/);
    const claude = ringGeom.RING_PROVIDERS.find((p) => p.key === "claudeQuota");
    assert.ok(claude.outer.includes("claudeFiveHour"));
    assert.ok(claude.inner.includes("claudeWeekly"));
    assert.match(RING_RENDERER, /displayMode/);
    assert.strictEqual(prefs.getDefaults().quotaRingDisplayMode, "used");
    assert.ok(prefs.validate({ quotaRingDisplayMode: "remaining" }).quotaRingDisplayMode === "remaining");
    assert.match(SESSIONS_TAB, /rowQuotaRingEnabled/);
    assert.match(SESSIONS_TAB, /quotaRingDisplayMode/);
  });

  it("Session HUD master off can still reveal ring when quota coins exist", () => {
    assert.match(SESSION_HUD_SRC, /HUD is gated by its own master switch, the ring by the quota switch/);
    const snapshot = {
      sessions: [],
      accountQuota: [{
        sourceKey: "",
        claudeQuota: {
          group: { claudeFiveHour: drawableBucket(50, Date.now() + 1e6) },
          updatedAt: 1,
          lastSeenAt: Date.now(),
        },
      }],
    };
    const eligible = evaluateBaseEligible({
      snapshot,
      sessionHudEnabled: false,
      petHidden: false,
      miniMode: false,
      miniTransitioning: false,
      showQuota: true,
      hiddenQuotaProviders: [],
      shownQuotaProviders: null,
    });
    assert.strictEqual(eligible, true);
  });

  it("Dashboard keeps all sources; ring collectQuotaCoins stops at three", () => {
    assert.match(DASHBOARD_RENDERER, /grouped per reporting source/);
    const sources = Array.from({ length: 5 }, (_, i) => ({
      sourceKey: `host-${i}`,
      host: `machine-${i}`,
      claudeQuota: {
        group: { claudeFiveHour: drawableBucket(10, Date.now() + 1e6) },
        updatedAt: 1,
        lastSeenAt: Date.now(),
      },
    }));
    const coins = ringGeom.collectQuotaCoins({ accountQuota: sources }, [], null);
    assert.strictEqual(coins.length, 3);
  });
});

describe("B4.8-2 — merge sources (latest wins); ring hidden does not gate alerts", () => {
  it("optional merge collapses machines; each bucket picks freshest seenAt", () => {
    assert.match(STATE_ACCOUNT_QUOTA, /mergeSources/);
    assert.match(STATE_ACCOUNT_QUOTA, /seenAt > bestSeenAt/);
    assert.strictEqual(prefs.getDefaults().quotaMergeSources, false);
    let nowMs = 60_000;
    const store = createAccountQuotaStore({ persistPath: null, now: () => nowMs });
    store.update(null, { claudeQuota: { claudeWeekly: { usedPercent: 80, resetAt: 2_000_000 } } });
    nowMs = 119_000;
    store.update("remote", { claudeQuota: { claudeWeekly: { usedPercent: 40, resetAt: 2_000_000 } } });
    const merged = store.snapshot({ mergeSources: true });
    assert.strictEqual(merged.length, 1);
    assert.strictEqual(merged[0].claudeQuota.group.claudeWeekly.usedPercent, 40);
  });

  it("quota alerts observe account quota snapshot, not ring visibility prefs", () => {
    assert.doesNotMatch(QUOTA_ALERTS_RT, /sessionHudShowQuota/);
    assert.doesNotMatch(QUOTA_ALERTS_RT, /quotaRingHiddenProviders/);
    assert.match(QUOTA_ALERTS_RT, /getAccountQuotaSnapshot/);
    assert.match(QUOTA_ALERTS_RT, /quotaAlertsEnabled/);
  });
});

describe("B4.8-3 — quota reminder thresholds and recovery toggle", () => {
  it("default thresholds [20, 10]; presets include 10-only and 30/50 tiers", () => {
    assert.deepStrictEqual(prefs.getDefaults().quotaAlertThresholds, [20, 10]);
    assert.deepStrictEqual(normalizeQuotaAlertThresholds([20, 10]), [20, 10]);
    assert.strictEqual(prefs.getDefaults().quotaRecoveryAlertsEnabled, true);
    assert.match(SESSIONS_TAB, /value: "10", thresholds: \[10\]/);
    assert.match(SESSIONS_TAB, /value: "20,10", thresholds: \[20, 10\]/);
    assert.match(SESSIONS_TAB, /value: "30,20,10"/);
    assert.match(SESSIONS_TAB, /value: "50,20,10"/);
    assert.match(SESSIONS_TAB, /quotaRecoveryAlertsEnabled/);
  });
});

describe("B4.8-4 — quota sources match pingpet provider set (no ad-hoc services)", () => {
  it("RING_PROVIDERS keys are the known pingpet quota integrations", () => {
    const keys = ringGeom.RING_PROVIDERS.map((p) => p.key).sort();
    assert.deepStrictEqual(keys, [
      "antigravityQuota",
      "claudeQuota",
      "codexQuota",
      "deepseekQuota",
      "kimiQuota",
    ]);
    assert.match(SETTINGS_ACTIONS, /kimiQuota|deepseekQuota|claudeQuota/);
  });
});

describe("B4.8-5 — recap entry and four period views", () => {
  it("settings sidebar and context menu open recap tab", () => {
    assert.match(SETTINGS_RENDERER, /id: "recap"/);
    assert.match(SETTINGS_RENDERER, /sidebarRecap/);
    assert.match(MENU_SRC, /openRecap/);
    assert.match(MENU_SRC, /tab: "recap"/);
  });

  it("recap tab exposes today, week, month, year", () => {
    assert.match(RECAP_TAB, /const PERIODS = \["today", "week", "month", "year"\]/);
    assert.match(RECAP_TAB, /recap-period/);
  });
});

describe("B4.8-6 — recap data: accepted activity only, agent highlight, refresh, clear, local-only", () => {
  it("metrics are explicit per-agent policies; sink records canonical events", () => {
    assert.match(RECAP_METRICS, /AGENT_METRIC_POLICIES/);
    assert.match(RECAP_METRICS, /must choose a proven boundary/);
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, "src", "recap-sink.js"), "utf8"), /fetch\(|https?:\/\//);
  });

  it("hover/lock highlights agent rows; popover shows percent share", () => {
    assert.match(RECAP_TAB, /hoverRowKey/);
    assert.match(RECAP_TAB, /applyHighlight/);
    assert.match(RECAP_TAB, /percent: formatNumber/);
    assert.match(RECAP_TAB, /applyDataChanged/);
  });

  it("storage under ~/.pingpet/recap-v1; clearRecap IPC wired", () => {
    assert.match(RECAP_STORE, /\.pingpet", "recap-v1"/);
    assert.match(RECAP_TAB, /settingsAPI\.clearRecap/);
    assert.ok(fs.readFileSync(path.join(ROOT, "src", "preload-settings.js"), "utf8").includes("settings:recap-clear"));
  });
});

describe("B4.8 regression (B4.8-7)", () => {
  it("package name remains desktop-pet-mvp", () => {
    assert.strictEqual(require("../package.json").name, "desktop-pet-mvp");
  });
});