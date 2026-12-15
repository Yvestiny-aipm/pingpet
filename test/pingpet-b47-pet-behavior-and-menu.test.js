"use strict";

/**
 * B4.7 acceptance coverage (盒上 / 静态 / 单测).
 * Scope: always-on-top, hit-through & drag, position/size, idle/mini/sleep/reactions,
 * menus & shortcuts, startup/tutorial, PingPet themes — B4.7-1 … B4.7-8.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const prefs = require("../src/prefs");
const themeLoader = require("../src/theme-loader");
const { OFFICIAL_PET_IDS_ORDERED, DEFAULT_PET_ID } = require("../src/pingpet-official-pets");
const {
  getDefaultShortcuts,
  SHORTCUT_ACTIONS,
} = require("../src/shortcut-actions");
const { STATE_PRIORITY } = require("../src/state-priority");
const createFloatingWindowRuntime = require("../src/floating-window-runtime");

const ROOT = path.join(__dirname, "..");
const MAIN_SRC = fs.readFileSync(path.join(ROOT, "src", "main.js"), "utf8");
const MENU_SRC = fs.readFileSync(path.join(ROOT, "src", "menu.js"), "utf8");
const UPDATER_SRC = fs.readFileSync(path.join(ROOT, "src", "updater.js"), "utf8");
const PET_WIN_SRC = fs.readFileSync(path.join(ROOT, "src", "pet-window-runtime.js"), "utf8");
const HIT_RENDERER = fs.readFileSync(path.join(ROOT, "src", "hit-renderer.js"), "utf8");
const SETTINGS_PET = fs.readFileSync(path.join(ROOT, "src", "settings-tab-pet.js"), "utf8");
const SETTINGS_GENERAL = fs.readFileSync(path.join(ROOT, "src", "settings-tab-general.js"), "utf8");
const SETTINGS_CSS = fs.readFileSync(path.join(ROOT, "src", "settings.css"), "utf8");
const SETTINGS_I18N = fs.readFileSync(path.join(ROOT, "src", "settings-i18n.js"), "utf8");
const FLOATING_SRC = fs.readFileSync(path.join(ROOT, "src", "floating-window-runtime.js"), "utf8");
const MINI_SRC = fs.readFileSync(path.join(ROOT, "src", "mini.js"), "utf8");
const TICK_SRC = fs.readFileSync(path.join(ROOT, "src", "tick.js"), "utf8");

describe("B4.7-1 — always on top & fullscreen hide (permission bubbles exempt)", () => {
  it("petAlwaysOnTop defaults on; Mac restart gate documented in settings copy", () => {
    assert.strictEqual(prefs.getDefaults().petAlwaysOnTop, true);
    assert.ok(prefs.SCHEMA.petAlwaysOnTop);
    assert.match(SETTINGS_I18N, /rowPetAlwaysOnTopDescMac/);
    assert.match(SETTINGS_I18N, /permission bubbles still appear/);
    assert.match(SETTINGS_PET, /isPetAlwaysOnTopRestartPending/);
  });

  it("fullscreen auto-hide can hide pet/HUD; permission surfaces skip when pref-only Mac top-off", () => {
    assert.match(MAIN_SRC, /getFullscreenAutoHide: \(\) => fullscreenAutoHideCached \|\| \(isMac && !getPetAlwaysOnTopEffective\(\)\)/);
    assert.match(MAIN_SRC, /includePermissionSurfaces: fullscreenAutoHideCached/);
    assert.match(FLOATING_SRC, /lowering the Mac pet must not hide approvals in a fullscreen/);
    let permissionFullscreenTouched = false;
    const runtime = createFloatingWindowRuntime({
      setPermissionSurfacesFullscreenSuppressed: (v) => {
        permissionFullscreenTouched = v;
      },
      suspendUpdateBubbleForFullscreen: () => {},
      resumeUpdateBubbleFromFullscreen: () => {},
    });
    runtime.setFullscreenSuppressedForPet(true, { includePermissionSurfaces: false });
    assert.strictEqual(permissionFullscreenTouched, false);
    runtime.setFullscreenSuppressedForPet(true, { includePermissionSurfaces: true });
    assert.strictEqual(permissionFullscreenTouched, true);
  });
});

describe("B4.7-2 — click-through and drag in any state", () => {
  it("render window ignores mouse; hit window owns interaction and drag reaction", () => {
    assert.match(PET_WIN_SRC, /renderWin\.setIgnoreMouseEvents\(true\)/);
    assert.match(PET_WIN_SRC, /hitWin\.setIgnoreMouseEvents/);
    assert.match(PET_WIN_SRC, /applyHitInputState/);
    assert.match(HIT_RENDERER, /endDragReaction/);
    assert.match(HIT_RENDERER, /playClickReaction/);
    assert.match(HIT_RENDERER, /beginDrag|dragging/);
  });
});

describe("B4.7-3 — position memory and size slider", () => {
  it("persists x/y/positionSaved and mini edge; size slider on Pet tab", () => {
    assert.ok(prefs.SCHEMA.positionSaved);
    assert.ok(prefs.SCHEMA.miniEdge);
    assert.match(MAIN_SRC, /function flushRuntimeStateToPrefs/);
    assert.match(MENU_SRC, /flushRuntimeStateToPrefs\(\)/);
    assert.match(SETTINGS_PET, /size-slider/);
    assert.match(SETTINGS_PET, /SIZE_UI_MIN/);
    assert.match(SETTINGS_PET, /keepSizeAcrossDisplays/);
  });
});

describe("B4.7-4 — mini, idle, roam fence, sleep, eyes, click/test reactions, subagents", () => {
  it("mini mode entry/exit and edge peek wired in mini.js", () => {
    assert.match(MINI_SRC, /enterMiniViaMenu|exitMiniMode/);
    assert.match(MINI_SRC, /mini-crabwalk/);
    assert.match(MINI_SRC, /peek/);
  });

  it("idle/roam/sleep and test reactions are prefs + Pet tab + tick/renderer", () => {
    assert.ok(prefs.SCHEMA.freeRoam);
    assert.ok(prefs.SCHEMA.idleActivities);
    assert.ok(prefs.SCHEMA.testReactionsEnabled);
    assert.match(SETTINGS_PET, /roamAreaChoose/);
    assert.match(SETTINGS_PET, /idleBehaviorRoam/);
    assert.match(TICK_SRC, /sleep/);
    assert.match(MAIN_SRC, /testReactionsEnabled/);
    assert.match(fs.readFileSync(path.join(ROOT, "src", "renderer.js"), "utf8"), /playTestReaction/);
  });

  it("subagent load uses juggling/carrying priority tier", () => {
    assert.ok(STATE_PRIORITY.juggling >= STATE_PRIORITY.working);
    assert.ok(STATE_PRIORITY.carrying >= STATE_PRIORITY.working);
  });

  it("eye tracking lives in tick + renderer (PingPet theme assets, not upstream defaults)", () => {
    assert.match(TICK_SRC, /eye/);
    assert.match(fs.readFileSync(path.join(ROOT, "src", "renderer.js"), "utf8"), /eyeTarget|eye tracking/i);
    themeLoader.init(path.join(ROOT, "src"), null);
    const theme = themeLoader.loadTheme("naibao", { strict: true });
    assert.notStrictEqual(theme._id, "pingpet");
  });
});

describe("B4.7-5 — tray, context, and update menu (not an upstream release URL)", () => {
  const requiredMenuHooks = [
    "openSettingsWindow",
    "openDashboard",
    "openRecap",
    "enableDoNotDisturb",
    "enterMiniViaMenu",
    "startMeetingMode",
    "openAtLogin",
    "getUpdateMenuItem",
    "setPetVisibility",
  ];

  it("tray and context menus expose pingpet-parity actions", () => {
    for (const hook of requiredMenuHooks) {
      assert.match(MENU_SRC, new RegExp(hook), `menu.js should reference ${hook}`);
    }
    assert.match(MENU_SRC, /buildTrayMenu/);
    assert.match(MENU_SRC, /buildContextMenu/);
    assert.match(MENU_SRC, /showPetContextMenu/);
  });

  it("packaged update check uses PingPet GitHub releases, not an upstream repository", () => {
    assert.match(UPDATER_SRC, /Yvestiny-aipm\/pingpet/);
    assert.doesNotMatch(UPDATER_SRC, /rullerzhou-afk/);
    assert.match(UPDATER_SRC, /GITHUB_RELEASES_API_PATH/);
  });
});

describe("B4.7-6 — show/hide pet shortcut", () => {
  it("default CommandOrControl+Shift+Alt+C; nullable for unbind", () => {
    assert.strictEqual(
      SHORTCUT_ACTIONS.togglePet.defaultAccelerator,
      "CommandOrControl+Shift+Alt+C",
    );
    assert.strictEqual(getDefaultShortcuts().togglePet, "CommandOrControl+Shift+Alt+C");
    const normalized = prefs.normalizeShortcuts({ togglePet: "" }, getDefaultShortcuts());
    assert.strictEqual(normalized.togglePet, null);
  });
});

describe("B4.7-7 — autostart, single instance, Claude autostart, low power, text scale, tutorial", () => {
  it("prefs and wiring for startup utilities", () => {
    assert.ok(prefs.SCHEMA.openAtLogin);
    assert.ok(prefs.SCHEMA.autoStartWithClaude);
    assert.ok(prefs.SCHEMA.lowPowerIdleMode);
    assert.ok(prefs.SCHEMA.textScale);
    assert.ok(prefs.SCHEMA.tutorialSeen);
    assert.match(MAIN_SRC, /requestSingleInstanceLock/);
    assert.match(MAIN_SRC, /showTutorial/);
    assert.match(MAIN_SRC, /tutorialSeen/);
    assert.match(SETTINGS_GENERAL, /showTutorial/);
    assert.match(SETTINGS_I18N, /textScale/);
    assert.match(PET_WIN_SRC, /textScale uses/);
  });
});

describe("B4.7-8 — default naibao, 12 PingPet themes, settings accent colors", () => {
  it("default theme naibao; twelve official pets; no builtin pingpet theme id", () => {
    assert.strictEqual(prefs.getDefaults().theme, "naibao");
    assert.strictEqual(DEFAULT_PET_ID, "naibao");
    themeLoader.init(path.join(ROOT, "src"), null);
    const builtins = themeLoader.discoverThemes().filter((t) => t.builtin);
    assert.strictEqual(builtins.length, 12);
    assert.deepStrictEqual(
      builtins.map((t) => t.id).sort(),
      [...OFFICIAL_PET_IDS_ORDERED].sort(),
    );
    assert.ok(!builtins.some((t) => t.id === "pingpet"));
  });

  it("settings UI uses light sky-blue / dark purple accent (not the old orange primary)", () => {
    assert.match(SETTINGS_CSS, /--accent: #0a84ff/);
    assert.match(SETTINGS_CSS, /--accent: #8b5cf6/);
    const aboutTab = fs.readFileSync(path.join(ROOT, "src", "settings-tab-about.js"), "utf8");
    assert.match(aboutTab, /about-crab-wrap/);
    assert.doesNotMatch(SETTINGS_I18N, /像素螃蟹/);
  });
});

describe("B4.7 regression (B4.7-9)", () => {
  it("package name remains desktop-pet-mvp", () => {
    assert.strictEqual(require("../package.json").name, "desktop-pet-mvp");
  });
});
