"use strict";

/**
 * B4.6 acceptance coverage (盒上 / 静态 / 单测).
 * Scope: multi-session priority, session HUD, dashboard, focus back to terminal,
 * stale cleanup, startup recovery, quick-select shortcut — B4.6-1 … B4.6-10.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const registry = require("../agents/registry");
const { DEFAULT_INTEGRATION_INSTALLED_IDS } = require("../src/prefs");
const prefs = require("../src/prefs");
const serverConfig = require("../hooks/server-config");
const {
  STATE_PRIORITY,
  resolveDominantSessionState,
  resolveDisplayStateFromSessions,
} = require("../src/state-priority");
const { getStaleSessionDecision } = require("../src/state-stale-cleanup");
const {
  getDefaultShortcuts,
  isShortcutActionSupported,
  SHORTCUT_ACTIONS,
} = require("../src/shortcut-actions");
const { evaluateBaseEligible } = require("../src/session-hud").__test;
const { getSessionFocusTarget } = require("../src/session-focus");

const ROOT = path.join(__dirname, "..");
const HIT_RENDERER = fs.readFileSync(path.join(ROOT, "src", "hit-renderer.js"), "utf8");
const MAIN_SRC = fs.readFileSync(path.join(ROOT, "src", "main.js"), "utf8");
const STATE_SRC = fs.readFileSync(path.join(ROOT, "src", "state.js"), "utf8");
const DASHBOARD_RENDERER = fs.readFileSync(
  path.join(ROOT, "src", "dashboard-renderer.js"),
  "utf8",
);
const PERMISSION_SRC = fs.readFileSync(path.join(ROOT, "src", "permission.js"), "utf8");
const SETTINGS_SESSIONS = fs.readFileSync(
  path.join(ROOT, "src", "settings-tab-sessions.js"),
  "utf8",
);
const SETTINGS_I18N = fs.readFileSync(path.join(ROOT, "src", "settings-i18n.js"), "utf8");
const TICK_SRC = fs.readFileSync(path.join(ROOT, "src", "tick.js"), "utf8");

function sessionMap(entries) {
  return new Map(entries);
}

function rawSession(state, extra = {}) {
  return { state, headless: false, updatedAt: Date.now(), ...extra };
}

describe("B4.6 — multi-session tracking (B4.6-1)", () => {
  it("B4.6-1: resolveDominantSessionState picks highest priority across sessions", () => {
    const ordered = [
      "sleeping",
      "idle",
      "thinking",
      "working",
      "juggling",
      "carrying",
      "attention",
      "sweeping",
      "notification",
      "error",
    ];
    for (let i = 0; i < ordered.length - 1; i++) {
      const low = ordered[i];
      const high = ordered[i + 1];
      const sessions = sessionMap([
        ["lo", rawSession(low)],
        ["hi", rawSession(high)],
      ]);
      const result = resolveDominantSessionState(sessions, { statePriority: STATE_PRIORITY });
      const hiPri = STATE_PRIORITY[high] || 0;
      const rePri = STATE_PRIORITY[result] || 0;
      assert.ok(rePri >= hiPri, `expected ${high} to dominate ${low}, got ${result}`);
    }
  });

  it("B4.6-1: permission lock elevates pet display to notification", () => {
    const sessions = sessionMap([["s1", rawSession("working")]]);
    assert.strictEqual(
      resolveDisplayStateFromSessions(sessions, {
        statePriority: STATE_PRIORITY,
        permissionLocked: true,
      }),
      "notification",
    );
  });
});

describe("B4.6 — session HUD (B4.6-2, B4.6-3)", () => {
  it("B4.6-2: sessionHudEnabled defaults on and is configurable in Sessions settings", () => {
    assert.strictEqual(prefs.getDefaults().sessionHudEnabled, true);
    assert.match(SETTINGS_SESSIONS, /sessionHudEnabled/);
    assert.match(SETTINGS_I18N, /sectionSessionHud: "会话 HUD"/);
  });

  it("B4.6-2: HUD shows live sessions when enabled and pet visible", () => {
    assert.strictEqual(
      evaluateBaseEligible({
        snapshot: {
          sessions: [{ sessionId: "s1", state: "working", hiddenFromHud: false }],
        },
        sessionHudEnabled: true,
        petHidden: false,
        miniMode: false,
        miniTransitioning: false,
        showQuota: false,
        hiddenQuotaProviders: new Set(),
        shownQuotaProviders: new Set(),
      }),
      true,
    );
    assert.strictEqual(
      evaluateBaseEligible({
        snapshot: { sessions: [{ sessionId: "s1", state: "working", hiddenFromHud: false }] },
        sessionHudEnabled: false,
        petHidden: false,
        miniMode: false,
        miniTransitioning: false,
        showQuota: false,
        hiddenQuotaProviders: new Set(),
        shownQuotaProviders: new Set(),
      }),
      false,
    );
  });

  it("B4.6-3: single click reveals HUD; Cmd/Ctrl+click opens dashboard", () => {
    assert.match(HIT_RENDERER, /window\.hitAPI\.revealSessionHud\(\)/);
    assert.match(HIT_RENDERER, /const isDashboardShortcut = isMac \? e\.metaKey : \(e\.ctrlKey && !e\.metaKey\)/);
    assert.match(HIT_RENDERER, /window\.hitAPI\.showDashboard\(\)/);
    assert.match(HIT_RENDERER, /macOS Ctrl-click is the system right-click/);
  });
});

describe("B4.6 — session dashboard (B4.6-4)", () => {
  it("B4.6-4: dashboard lists events, alias editing, and jump-terminal action", () => {
    assert.match(DASHBOARD_RENDERER, /function appendEvent\(/);
    assert.match(DASHBOARD_RENDERER, /session\.lastEvent/);
    assert.match(DASHBOARD_RENDERER, /alias: edit\.draft/);
    assert.match(DASHBOARD_RENDERER, /dashboardJumpTerminal/);
    assert.match(DASHBOARD_RENDERER, /window\.dashboardAPI\.focusSession\(session\.id\)/);
    assert.match(MAIN_SRC, /openDashboard:/);
    assert.match(fs.readFileSync(path.join(ROOT, "src", "menu.js"), "utf8"), /openDashboard/);
  });
});

describe("B4.6 — focus back to terminal (B4.6-5, B4.6-6)", () => {
  it("B4.6-5: focus path uses focus.js focusTerminalWindow via focusDashboardSession", () => {
    assert.match(MAIN_SRC, /const _focus = require\("\.\/focus"\)/);
    assert.match(MAIN_SRC, /function focusDashboardSession\(/);
    assert.match(MAIN_SRC, /focusTerminalWindow\(/);
    assert.match(MAIN_SRC, /getSessionFocusTarget\(/);
    const target = getSessionFocusTarget(
      { id: "claude-code:demo", agentId: "claude-code", sourcePid: 4242, cwd: "/tmp" },
      { osPlatform: "linux", env: { XDG_SESSION_TYPE: "x11" } },
    );
    assert.strictEqual(target.type, "terminal");
    assert.strictEqual(target.canFocus, true);
  });

  it("B4.6-5: pet-body focus-terminal delegates to focusSession or dashboard when ambiguous", () => {
    assert.match(
      fs.readFileSync(path.join(ROOT, "src", "pet-interaction-ipc.js"), "utf8"),
      /on\("focus-terminal"/,
    );
    assert.match(
      fs.readFileSync(path.join(ROOT, "src", "pet-interaction-ipc.js"), "utf8"),
      /showDashboard\(\)/,
    );
    assert.match(
      fs.readFileSync(path.join(ROOT, "src", "pet-interaction-ipc.js"), "utf8"),
      /focusSession\(focusableIds\[0\]/,
    );
  });

  it("B4.6-6: permission / notify paths call focusTerminalForSession (pingpet handoff)", () => {
    assert.match(PERMISSION_SRC, /ctx\.focusTerminalForSession\(/);
    assert.match(PERMISSION_SRC, /dismissPermissionForTerminal/);
    assert.match(PERMISSION_SRC, /behavior === "kiro-desktop-focus"/);
  });
});

describe("B4.6 — stale sessions & startup recovery (B4.6-7, B4.6-8)", () => {
  it("B4.6-7: lifecycle sweep every 10s deletes agent-exit orphans", () => {
    assert.match(STATE_SRC, /staleCleanupTimer = setInterval\(cleanStaleSessions, 10000\)/);
    const decision = getStaleSessionDecision(
      {
        state: "working",
        updatedAt: Date.now(),
        pidReachable: true,
        agentPid: 999,
        sourcePid: 1000,
      },
      {
        now: Date.now(),
        isProcessAlive: () => false,
      },
    );
    assert.deepStrictEqual(decision, { action: "delete", reason: "agent-exit" });
  });

  it("B4.6-8: startup recovery keep-awake while agents still running", () => {
    assert.match(MAIN_SRC, /detectRunningAgentProcesses\(\(found\) =>/);
    assert.match(MAIN_SRC, /_startStartupRecovery\(\)/);
    assert.match(MAIN_SRC, /resetIdleTimer\(\)/);
    assert.match(MAIN_SRC, /restoreSessionsFromRecoveryLeases/);
    assert.match(TICK_SRC, /if \(ctx\.startupRecoveryActive\)/);
    assert.match(STATE_SRC, /const STARTUP_RECOVERY_MAX_MS = 300000/);
  });
});

describe("B4.6 — quick select shortcut (B4.6-9)", () => {
  it("B4.6-9: macOS offers quick select; default unbound; rebindable via shortcuts schema", () => {
    assert.strictEqual(SHORTCUT_ACTIONS.quickSelectSession.defaultAccelerator, null);
    assert.strictEqual(getDefaultShortcuts().quickSelectSession, null);
    assert.strictEqual(isShortcutActionSupported("quickSelectSession", "darwin"), true);
    assert.strictEqual(isShortcutActionSupported("quickSelectSession", "linux"), false);
    assert.ok(prefs.SCHEMA.shortcuts);
    assert.match(MAIN_SRC, /quickSelectSession: \(\) => showQuickSelect\(\)/);
  });
});

describe("B4.6 — regression (B4.6-10 … B4.6-11)", () => {
  it("B4.6-10: pingpet/23533, 29 agents, default four unchanged", () => {
    assert.strictEqual(serverConfig.PINGPET_SERVER_ID, "pingpet");
    assert.strictEqual(serverConfig.DEFAULT_SERVER_PORT, 23533);
    assert.strictEqual(registry.getAllAgents().length, 29);
    assert.deepStrictEqual(
      [...DEFAULT_INTEGRATION_INSTALLED_IDS].sort(),
      ["claude-code", "codex", "cursor-agent", "grok-build"].sort(),
    );
  });

  it("B4.6-11: package name remains desktop-pet-mvp", () => {
    assert.strictEqual(require("../package.json").name, "desktop-pet-mvp");
  });
});