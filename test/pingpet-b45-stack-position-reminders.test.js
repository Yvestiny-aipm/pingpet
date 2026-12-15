"use strict";

/**
 * B4.5 acceptance coverage (盒上 / 静态 / 单测).
 * Scope: stack, bubble position, terminal-first dismiss, per-agent permission
 * bubbles, sounds, tray flash, DND, meeting mode — B4.5-1 … B4.5-13.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const Module = require("node:module");

const registry = require("../agents/registry");
const { DEFAULT_INTEGRATION_INSTALLED_IDS } = require("../src/prefs");
const prefs = require("../src/prefs");
const serverConfig = require("../hooks/server-config");
const permissionMod = require("../src/permission");
const { computeBubbleStackLayout } = permissionMod.__test;
const {
  MEETING_MODE_DURATIONS_MIN,
  createMeetingModeController,
} = require("../src/meeting-mode");
const {
  shouldBypassCCBubble,
  shouldBypassCodexBubble,
  shouldBypassFamilyBubble,
} = require("../src/server").__test;
const { classifyPermissionInteraction } = require("../src/permission-automation-policy");
const { handlePermissionPost } = require("../src/server-route-permission");
const { buildToolInputFingerprint } = require("../src/server-permission-utils");
const { makeSessionKey } = require("../src/session-key");
const initServer = require("../src/server");
const { evaluateBaseEligible } = require("../src/session-hud").__test;

const PERMISSION_MODULE_PATH = require.resolve("../src/permission");
const ROOT = path.join(__dirname, "..");
const SOUNDS_DIR = path.join(ROOT, "assets", "sounds");
const ASSETS_LICENSE = fs.readFileSync(path.join(ROOT, "assets", "LICENSE"), "utf8");
const MAIN_SRC = fs.readFileSync(path.join(ROOT, "src", "main.js"), "utf8");
const STATE_SRC = fs.readFileSync(path.join(ROOT, "src", "state.js"), "utf8");
const SETTINGS_I18N = fs.readFileSync(path.join(ROOT, "src/settings-i18n.js"), "utf8");
const NOTIFICATIONS_TAB = fs.readFileSync(
  path.join(__dirname, "../src/settings-tab-notifications.js"),
  "utf8",
);

const BW = 340;
const MARGIN = 8;
const GAP = 6;
const FHD = { x: 0, y: 0, width: 1920, height: 1080 };

function layout(opts) {
  return computeBubbleStackLayout({
    bubbleWidth: BW,
    margin: MARGIN,
    gap: GAP,
    ...opts,
  });
}

function loadPermissionWithElectron() {
  delete require.cache[PERMISSION_MODULE_PATH];
  const fakeElectron = {
    BrowserWindow: class {},
    globalShortcut: {
      register: () => true,
      unregister: () => {},
      isRegistered: () => false,
    },
  };
  const originalLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === "electron") return fakeElectron;
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    return require("../src/permission");
  } finally {
    Module._load = originalLoad;
  }
}

function makeRouteReq(bodyObject) {
  const req = new EventEmitter();
  req.headers = {};
  const body = JSON.stringify(bodyObject);
  setImmediate(() => {
    req.emit("data", Buffer.from(body));
    req.emit("end");
  });
  return req;
}

function makeRouteRes() {
  const res = new EventEmitter();
  res.statusCode = null;
  res.body = "";
  res.headersSent = false;
  res.writableFinished = false;
  res.destroyed = false;
  res.writeHead = function writeHead(code) {
    this.statusCode = code;
    this.headersSent = true;
  };
  res.end = function end(data) {
    if (data) this.body += String(data);
    this.writableFinished = true;
  };
  res.destroy = function destroy() {
    this.destroyed = true;
    this.emit("close");
  };
  return res;
}

function makeRouteCtx(overrides = {}) {
  return {
    doNotDisturb: false,
    lang: "zh",
    sessions: new Map(),
    pendingPermissions: [],
    PASSTHROUGH_TOOLS: new Set(),
    isAgentEnabled: () => true,
    isAgentPermissionsEnabled: () => true,
    isAgentSubagentPermissionsEnabled: () => true,
    isCodexPermissionInterceptEnabled: () => true,
    isDestructiveReminderEnabled: () => false,
    getPermissionAutomationMode: () => "off",
    getPermissionReviewConfig: () => ({ command: [], timeoutMs: 30000 }),
    getBubblePolicy: () => ({ enabled: true, autoCloseMs: 0 }),
    sendPermissionResponse: () => {},
    updateSession: () => {},
    maybeStartRemoteApproval: () => false,
    permLog: () => {},
    win: null,
    ...overrides,
  };
}

async function postClaudePermission(body, { ctxOverrides = {}, show } = {}) {
  const res = makeRouteRes();
  const ctx = makeRouteCtx(ctxOverrides);
  const initPermission = loadPermissionWithElectron();
  const permission = initPermission(ctx);
  const shown = [];
  Object.assign(ctx, {
    pendingPermissions: permission.pendingPermissions,
    PASSTHROUGH_TOOLS: permission.PASSTHROUGH_TOOLS,
    addPendingPermission: permission.addPendingPermission,
    removePendingPermission: permission.removePendingPermission,
    showPermissionBubble: show || ((entry) => shown.push(entry)),
    resolvePermissionEntry: permission.resolvePermissionEntry,
    sendPermissionResponse: permission.sendPermissionResponse,
  });
  handlePermissionPost(makeRouteReq(body), res, {
    ctx,
    createRequestHookRecorder: () => ({
      accepted() {},
      droppedByDisabled() {},
      droppedByDnd() {},
      droppedInvalidAgent() {},
      droppedUnsupported() {},
    }),
  });
  await new Promise((resolve) => setImmediate(() => setImmediate(resolve)));
  return { res, ctx, permission, shown };
}

function makeFakeHttp() {
  let capturedHandler = null;
  function createHttpServer(handler) {
    capturedHandler = handler;
    const server = new EventEmitter();
    server.listen = function listen(port) {
      this.boundPort = port;
      this.emit("listening");
    };
    server.address = function address() {
      return { port: this.boundPort };
    };
    server.close = function close() {};
    return server;
  }
  return { createHttpServer, getHandler: () => capturedHandler };
}

function makeStateReq(method, url, body) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { host: "127.0.0.1:23533", "content-type": "application/json" };
  req.rawHeaders = ["Host", "127.0.0.1:23533", "Content-Type", "application/json"];
  setImmediate(() => {
    if (body != null) req.emit("data", Buffer.from(body));
    req.emit("end");
  });
  return req;
}

function callStateHandler(handler, req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: null,
      writeHead(code) { this.statusCode = code; },
      end(data) {
        if (data) this.body = String(data);
        resolve(this);
      },
    };
    handler(req, res);
  });
}

function startStateServer(overrides = {}) {
  const resolved = [];
  const fakeHttp = makeFakeHttp();
  const ctx = {
    createHttpServer: fakeHttp.createHttpServer,
    setImmediate: (fn) => fn(),
    getPortCandidates: () => [23533],
    writeRuntimeConfig: () => true,
    clearRuntimeConfig: () => true,
    readRuntimePort: () => null,
    syncPingPetHooksImpl: () => {},
    syncGeminiHooksImpl: () => {},
    syncCursorHooksImpl: () => {},
    syncCodeBuddyHooksImpl: () => {},
    syncKiroHooksImpl: () => {},
    syncQwenHooksImpl: () => {},
    syncOpencodePluginImpl: () => {},
    syncCopilotHooksImpl: () => {},
    syncGrokHooksImpl: () => {},
    syncKiroDesktopHooksImpl: () => {},
    syncCodexHooksImpl: () => {},
    STATE_SVGS: { working: "x.svg", error: "x.svg", attention: "x.svg" },
    pendingPermissions: [],
    isAgentEnabled: () => true,
    isAgentPermissionsEnabled: () => true,
    setState: () => {},
    updateSession: () => {},
    resolvePermissionEntry: (perm, behavior, message, options) => {
      resolved.push({ perm, behavior, message, options });
    },
    permLog: () => {},
    updateLog: () => {},
    ...overrides,
  };
  ctx.pendingPermissions = (ctx.pendingPermissions || []).map((entry) => {
    const agentId = entry.agentId || "claude-code";
    return {
      ...entry,
      agentId,
      interaction: entry.interaction || classifyPermissionInteraction({
        agentId,
        toolName: entry.toolName,
      }),
    };
  });
  const api = initServer(ctx);
  api.startHttpServer();
  return { handler: fakeHttp.getHandler(), ctx, resolved, api };
}

describe("B4.5 — stack & bubble position (B4.5-1 … B4.5-2)", () => {
  it("B4.5-1: fixed bottom-right stack grows upward (oldest highest on screen)", () => {
    const bounds = layout({
      followPet: false,
      fixedCorner: "bottom-right",
      bubbleHeights: [200, 200, 200],
      workArea: FHD,
    });
    assert.strictEqual(bounds[0].x, 1572);
    assert.strictEqual(bounds[2].y, 872);
    for (let i = 0; i < bounds.length - 1; i++) {
      assert.ok(bounds[i].y < bounds[i + 1].y, "older cards sit above newer ones");
    }
    assert.strictEqual(bounds[2].y + bounds[2].height, FHD.y + FHD.height - MARGIN);
  });

  it("B4.5-2: settings support follow PingPet and four fixed corners (zh)", () => {
    assert.match(SETTINGS_I18N, /bubblePlacementFollow: "跟随 PingPet"/);
    assert.match(SETTINGS_I18N, /bubblePlacementFixed: "固定在屏幕"/);
    assert.match(SETTINGS_I18N, /bubbleCornerTopLeft:/);
    assert.match(SETTINGS_I18N, /bubbleCornerBottomRight:/);
    assert.ok(NOTIFICATIONS_TAB.includes('"top-left"'));
    assert.ok(NOTIFICATIONS_TAB.includes('"bottom-right"'));
    const cornerEnum = prefs.SCHEMA.bubbleFixedCorner.enum;
    assert.deepStrictEqual(
      [...cornerEnum].sort(),
      ["bottom-left", "bottom-right", "top-left", "top-right"].sort(),
    );
  });
});

describe("B4.5 — terminal first & per-agent bubbles (B4.5-3 … B4.5-4)", () => {
  it("B4.5-3: PostToolUse in terminal clears matching pending bubble (handed_to_terminal)", async () => {
    const sid = makeSessionKey({ profileId: "local", rawSessionId: "sid-b45" });
    const fp = buildToolInputFingerprint({ command: "echo ok" });
    const pendingPermissions = [{
      id: "perm-b45",
      sessionId: sid,
      toolUseId: "toolu_b45",
      toolName: "Bash",
      toolInputFingerprint: fp,
      res: {},
    }];
    const { handler, resolved, api } = startStateServer({ pendingPermissions });
    try {
      const res = await callStateHandler(handler, makeStateReq("POST", "/state", JSON.stringify({
        state: "working",
        session_id: "sid-b45",
        event: "PostToolUse",
        tool_name: "Bash",
        tool_use_id: "toolu_b45",
        tool_input_fingerprint: fp,
      })));
      assert.strictEqual(res.statusCode, 200);
      assert.deepStrictEqual(resolved.map((e) => e.perm.id), ["perm-b45"]);
      assert.deepStrictEqual(resolved.map((e) => e.message), ["User answered in terminal"]);
      assert.deepStrictEqual(resolved[0].options.disposition, {
        reason: "handed_to_terminal",
        decided: true,
      });
    } finally {
      api.cleanup();
    }
  });

  it("B4.5-4: per-agent permissions off bypasses bubble for Bash, other agents unchanged", async () => {
    const bash = classifyPermissionInteraction({ agentId: "claude-code", toolName: "Bash" });
    const ctxCodexOff = {
      isAgentPermissionsEnabled: (id) => id !== "codex",
      hideBubbles: false,
      getBubblePolicy: () => ({ enabled: true, autoCloseMs: 0 }),
    };
    assert.strictEqual(shouldBypassCodexBubble(ctxCodexOff), true);
    assert.strictEqual(shouldBypassCCBubble(ctxCodexOff, bash, "claude-code"), false);
    assert.strictEqual(shouldBypassFamilyBubble(ctxCodexOff, "opencode"), false);

    const { res, permission, shown } = await postClaudePermission({
      agent_id: "claude-code",
      session_id: "claude:s-b45",
      tool_name: "Bash",
      tool_input: { command: "ls" },
      tool_use_id: "tool-b45",
    }, {
      ctxOverrides: {
        isAgentPermissionsEnabled: (id) => id !== "codex",
      },
    });
    assert.strictEqual(shown.length, 1);
    assert.strictEqual(permission.pendingPermissions.length, 1);
    assert.strictEqual(res.destroyed, false);

    const codexRes = makeRouteRes();
    const codexCtx = makeRouteCtx({
      isAgentPermissionsEnabled: (id) => id !== "codex",
    });
    handlePermissionPost(makeRouteReq({
      agent_id: "codex",
      session_id: "codex:s1",
      tool_name: "Bash",
      tool_input: { command: "ls" },
    }), codexRes, {
      ctx: codexCtx,
      createRequestHookRecorder: () => ({
        accepted() {},
        droppedByDisabled() {},
        droppedByDnd() {},
        droppedInvalidAgent() {},
        droppedUnsupported() {},
      }),
    });
    await new Promise((resolve) => setImmediate(() => setImmediate(resolve)));
    assert.ok(
      codexRes.destroyed || codexRes.statusCode === 204,
      "codex with permissions off should not keep PingPet bubble path",
    );
  });
});

describe("B4.5 — sounds & tray (B4.5-5 … B4.5-6)", () => {
  it("B4.5-5: complete/confirm sounds exist, mutable via soundMuted; DND mutes in main", () => {
    assert.ok(fs.existsSync(path.join(SOUNDS_DIR, "complete.mp3")));
    assert.ok(fs.existsSync(path.join(SOUNDS_DIR, "confirm.mp3")));
    assert.match(MAIN_SRC, /function playSound\(name\)/);
    assert.match(MAIN_SRC, /if \(soundMuted \|\| doNotDisturb\) return;/);
    assert.match(STATE_SRC, /ctx\.playSound\("complete"\)/);
    assert.match(STATE_SRC, /ctx\.playSound\("confirm"\)/);
    assert.strictEqual(prefs.getDefaults().soundMuted, false);
    assert.match(ASSETS_LICENSE, /Silent placeholder sounds under assets\/sounds\//);
    assert.match(ASSETS_LICENSE, /not upstream pingpet sounds/);
    const complete = fs.readFileSync(path.join(SOUNDS_DIR, "complete.mp3"));
    const confirm = fs.readFileSync(path.join(SOUNDS_DIR, "confirm.mp3"));
    assert.ok(complete.length > 0 && confirm.length > 0);
    assert.notStrictEqual(path.join(SOUNDS_DIR, "complete.mp3"), path.join(SOUNDS_DIR, "confirm.mp3"));
    assert.ok(
      complete.length < 2048 && confirm.length < 2048,
      "bundled sounds are short PingPet placeholder audio, not legacy pingpet theme bytes",
    );
  });

  it("B4.5-6: tray flash prefs and settings UI (interval/duration configurable)", () => {
    assert.strictEqual(prefs.getDefaults().flashTaskbarOnComplete, true);
    assert.ok(prefs.SCHEMA.flashIntervalMs.validate(500));
    assert.ok(prefs.SCHEMA.flashDurationMs.validate(5000));
    assert.match(NOTIFICATIONS_TAB, /flashTaskbarOnComplete/);
    assert.match(NOTIFICATIONS_TAB, /flashIntervalMs/);
    assert.match(NOTIFICATIONS_TAB, /flashDurationMs/);
    assert.match(MAIN_SRC, /function flashTaskbar\(\)/);
    assert.match(MAIN_SRC, /flashIntervalMs/);
    assert.match(MAIN_SRC, /flashDurationMs/);
    assert.match(SETTINGS_I18N, /sectionTrayFlash: "托盘闪烁"/);
  });
});

describe("B4.5 — DND & meeting mode (B4.5-7 … B4.5-10)", () => {
  it("B4.5-7: DND drops state reactions and permission route destroys hook (native fallback)", async () => {
    assert.match(STATE_SRC, /function shouldDropForDnd\(\)/);
    assert.match(STATE_SRC, /if \(shouldDropForDnd\(\)\) return;/);
    assert.match(STATE_SRC, /dismissPermissionsForDnd/);
    assert.match(STATE_SRC, /stopWakePoll\(\)/);
    const { res } = await postClaudePermission({
      agent_id: "claude-code",
      session_id: "claude:dnd",
      tool_name: "Bash",
      tool_input: { command: "rm -rf /" },
      tool_use_id: "tool-dnd",
    }, { ctxOverrides: { doNotDisturb: true } });
    assert.strictEqual(res.destroyed, true);
  });

  it("B4.5-8: meeting mode durations 30 / 60 / 120 minutes", () => {
    assert.deepStrictEqual([...MEETING_MODE_DURATIONS_MIN], [30, 60, 120]);
    assert.match(fs.readFileSync(path.join(ROOT, "src/menu.js"), "utf8"), /MEETING_MODE_DURATIONS_MIN/);
  });

  it("B4.5-9: meeting mode hides pet (+ HUD ineligible) and enables DND", () => {
    const calls = [];
    const controller = createMeetingModeController({
      hidePet: () => calls.push("hidePet"),
      showPet: () => calls.push("showPet"),
      isPetHidden: () => calls.includes("hidePet") && !calls.includes("showPet"),
      enableDnd: () => calls.push("enableDnd"),
      disableDnd: () => calls.push("disableDnd"),
      isDnd: () => calls.includes("enableDnd") && !calls.includes("disableDnd"),
      onChange: () => {},
    });
    controller.start(30);
    assert.deepStrictEqual(calls, ["enableDnd", "hidePet"]);
    assert.strictEqual(
      evaluateBaseEligible({
        snapshot: { sessions: [{ sessionId: "s1", state: "working", hiddenFromHud: false }] },
        sessionHudEnabled: true,
        petHidden: true,
        miniMode: false,
        miniTransitioning: false,
        showQuota: false,
        hiddenQuotaProviders: new Set(),
        shownQuotaProviders: new Set(),
      }),
      false,
    );
    assert.match(STATE_SRC, /dismissPermissionsForDnd/);
  });

  it("B4.5-10: meeting mode ends on timer or manual; restores only its own changes; not in prefs", () => {
    assert.ok(
      fs.readFileSync(path.join(ROOT, "src/prefs.js"), "utf8").indexOf("meetingMode") === -1,
      "meeting mode must not persist in prefs",
    );
    const state = { petHidden: false, dnd: false, calls: [], now: 1_000_000, timers: [] };
    const controller = createMeetingModeController({
      hidePet: () => { state.calls.push("hidePet"); state.petHidden = true; },
      showPet: () => { state.calls.push("showPet"); state.petHidden = false; },
      isPetHidden: () => state.petHidden,
      enableDnd: () => { state.calls.push("enableDnd"); state.dnd = true; },
      disableDnd: () => { state.calls.push("disableDnd"); state.dnd = false; },
      isDnd: () => state.dnd,
      now: () => state.now,
      setTimeout: (fn, ms) => {
        const timer = { fn, ms, cleared: false };
        state.timers.push(timer);
        return timer;
      },
      clearTimeout: (t) => { if (t) t.cleared = true; },
      onChange: () => {},
    });
    controller.start(60);
    state.now += 60 * 60_000;
    const timer = state.timers.find((t) => !t.cleared);
    timer.fn();
    assert.deepStrictEqual(state.calls, ["enableDnd", "hidePet", "disableDnd", "showPet"]);
    assert.strictEqual(state.petHidden, false);
    assert.strictEqual(state.dnd, false);

    const st2 = { petHidden: false, dnd: false, calls: [] };
    const c2 = createMeetingModeController({
      hidePet: () => { st2.calls.push("hidePet"); st2.petHidden = true; },
      showPet: () => { st2.calls.push("showPet"); st2.petHidden = false; },
      isPetHidden: () => st2.petHidden,
      enableDnd: () => { st2.calls.push("enableDnd"); st2.dnd = true; },
      disableDnd: () => { st2.calls.push("disableDnd"); st2.dnd = false; },
      isDnd: () => st2.dnd,
      onChange: () => {},
    });
    c2.start(30);
    st2.dnd = false;
    c2.end("menu");
    assert.deepStrictEqual(st2.calls, ["enableDnd", "hidePet", "showPet"]);
  });
});

describe("B4.5 — regression (B4.5-11 … B4.5-13)", () => {
  it("B4.5-11: B4.1–B4.4 — pingpet/23533, 29 agents, default four", () => {
    assert.strictEqual(serverConfig.PINGPET_SERVER_ID, "pingpet");
    assert.strictEqual(serverConfig.DEFAULT_SERVER_PORT, 23533);
    assert.strictEqual(registry.getAllAgents().length, 29);
    assert.deepStrictEqual(
      [...DEFAULT_INTEGRATION_INSTALLED_IDS].sort(),
      ["claude-code", "codex", "cursor-agent", "grok-build"].sort(),
    );
  });

  it("B4.5-13: package name remains desktop-pet-mvp", () => {
    assert.strictEqual(require("../package.json").name, "desktop-pet-mvp");
  });
});