"use strict";

/**
 * B4.4 acceptance coverage (盒上 / 静态 / 单测).
 * Scope: permission automation modes, per-session grants, external review,
 * in-card elicitation — items B4.4-1 … B4.4-12 (narrowed checklist 2026-12-11).
 */

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { EventEmitter } = require("node:events");
const Module = require("node:module");

const registry = require("../agents/registry");
const { DEFAULT_INTEGRATION_INSTALLED_IDS } = require("../src/prefs");
const prefs = require("../src/prefs");
const {
  PERMISSION_AUTOMATION_MODE,
  INTERACTION_INTENT,
  AUTOMATION_ACTION,
  classifyPermissionInteraction,
  evaluatePermissionAutomation,
} = require("../src/permission-automation-policy");
const { createSessionAutomationStore } = require("../src/session-automation-store");
const { createSessionAutomationCoordinator } = require("../src/session-automation-coordinator");
const {
  normalizePermissionReviewCommand,
  DEFAULT_TIMEOUT_MS,
} = require("../src/permission-review-command");
const serverConfig = require("../hooks/server-config");
const { handlePermissionPost } = require("../src/server-route-permission");

const PERMISSION_MODULE_PATH = require.resolve("../src/permission");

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
const { shouldBypassCCBubble, shouldBypassFamilyBubble } = require("../src/server").__test;

const PERMISSIONS_TAB_OPTIONS = fs.readFileSync(
  path.join(__dirname, "../src/settings-tab-permissions.js"),
  "utf8",
);
const BUBBLE_SRC = fs.readFileSync(
  path.join(__dirname, "../src/bubble-renderer.js"),
  "utf8",
);
const SETTINGS_I18N = fs.readFileSync(
  path.join(__dirname, "../src/settings-i18n.js"),
  "utf8",
);

const B43_HOOK_WRAPPERS = [
  "pingpet-claude-hook.js",
  "pingpet-cursor-bridge.js",
  "pingpet-codex-hook.js",
  "pingpet-grok-hook.js",
];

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
    getPermissionReviewConfig: () => ({ command: [], timeoutMs: DEFAULT_TIMEOUT_MS }),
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

async function waitFor(predicate, timeoutMs = 3000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("timed out waiting for route");
}

const tempPaths = [];
afterEach(() => {
  while (tempPaths.length) {
    try {
      fs.unlinkSync(tempPaths.pop());
    } catch {}
  }
});

function makeTempPrefsPath() {
  const p = path.join(os.tmpdir(), `pingpet-b44-prefs-${Date.now()}-${Math.random()}.json`);
  tempPaths.push(p);
  return p;
}

describe("B4.4 — permission automation modes (B4.4-1 … B4.4-4)", () => {
  it("B4.4-1: settings expose three modes with zh 每次询问 / 仅提问弹窗 / 自动放行", () => {
    assert.ok(PERMISSIONS_TAB_OPTIONS.includes('{ id: "off", labelKey: "permissionAutomationOff" }'));
    assert.ok(PERMISSIONS_TAB_OPTIONS.includes('{ id: "auto-tools", labelKey: "permissionAutomationAutoTools" }'));
    assert.ok(PERMISSIONS_TAB_OPTIONS.includes('{ id: "unattended", labelKey: "permissionAutomationUnattended" }'));
    assert.match(SETTINGS_I18N, /permissionAutomationOff: "每次询问"/);
    assert.match(SETTINGS_I18N, /permissionAutomationAutoTools: "仅提问弹窗"/);
    assert.match(SETTINGS_I18N, /permissionAutomationUnattended: "自动放行"/);
  });

  it("B4.4-2: off mode defers supported tool approval (no auto-allow)", () => {
    const tool = classifyPermissionInteraction({ agentId: "claude-code", toolName: "Bash" });
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.OFF, interaction: tool }),
      AUTOMATION_ACTION.DEFER,
    );
  });

  it("B4.4-3: auto-tools auto-allows tools, defers questions and CodeBuddy decisions", () => {
    const tool = classifyPermissionInteraction({ agentId: "claude-code", toolName: "Bash" });
    const question = classifyPermissionInteraction({ agentId: "claude-code", toolName: "AskUserQuestion" });
    const cbQuestion = classifyPermissionInteraction({ agentId: "codebuddy", toolName: "AskUserQuestion" });
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.AUTO_TOOLS, interaction: tool }),
      AUTOMATION_ACTION.AUTO_ALLOW,
    );
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.AUTO_TOOLS, interaction: question }),
      AUTOMATION_ACTION.DEFER,
    );
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.AUTO_TOOLS, interaction: cbQuestion }),
      AUTOMATION_ACTION.DEFER,
    );
  });

  it("B4.4-4: unattended auto-handles tools/questions/plans; restart downgrades to auto-tools on disk", () => {
    const tool = classifyPermissionInteraction({ agentId: "claude-code", toolName: "Bash" });
    const question = classifyPermissionInteraction({ agentId: "claude-code", toolName: "AskUserQuestion" });
    const plan = classifyPermissionInteraction({ agentId: "claude-code", toolName: "ExitPlanMode" });
    const cbPlan = classifyPermissionInteraction({ agentId: "codebuddy", toolName: "ExitPlanMode" });
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.UNATTENDED, interaction: tool }),
      AUTOMATION_ACTION.AUTO_ALLOW,
    );
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.UNATTENDED, interaction: question }),
      AUTOMATION_ACTION.AUTO_ANSWER,
    );
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.UNATTENDED, interaction: plan }),
      AUTOMATION_ACTION.AUTO_ALLOW,
    );
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: PERMISSION_AUTOMATION_MODE.UNATTENDED, interaction: cbPlan }),
      AUTOMATION_ACTION.DEFER,
    );

    const prefsPath = makeTempPrefsPath();
    prefs.save(prefsPath, {
      ...prefs.getDefaults(),
      permissionAutomationMode: "unattended",
    });
    const onDisk = JSON.parse(fs.readFileSync(prefsPath, "utf8"));
    assert.strictEqual(onDisk.permissionAutomationMode, "auto-tools");
    assert.strictEqual(prefs.load(prefsPath).snapshot.permissionAutomationMode, "auto-tools");
  });
});

describe("B4.4 — per-session automation & external review (B4.4-5 … B4.4-6)", () => {
  it("B4.4-5: live session supports off vs auto-tools; cleared on session end and agent disable", () => {
    const store = createSessionAutomationStore();
    const sessions = new Map([
      ["local|claude-code|s1", {
        agentId: "claude-code",
        sessionAutomationIdentity: { eligible: true, reason: "verified" },
      }],
    ]);
    const coordinator = createSessionAutomationCoordinator({
      store,
      getSession: (id) => sessions.get(id) || null,
      listPending: () => [],
      getGlobalMode: () => "off",
      canAutoResolvePendingPermission: () => false,
      resolvePermissionEntry: () => {},
      beginConfirmation: () => false,
      endConfirmation: () => {},
      restoreBubble: () => {},
      isWarningDismissed: () => true,
      showWarning: async () => ({ confirmed: true }),
      rememberWarning: () => {},
    });
    const entry = {
      agentId: "claude-code",
      sessionId: "local|claude-code|s1",
      sessionAutomationIdentity: { eligible: true, reason: "verified" },
      interaction: { intent: "tool-approval" },
    };
    store.compareAndSet(
      { agentId: entry.agentId, sessionId: entry.sessionId },
      "auto-tools",
      { expectedGrantId: null, nextGrantId: "grant-1" },
    );
    assert.strictEqual(coordinator.getEffectiveMode(entry), "auto-tools");
    coordinator.onSessionLifecycleEnd({
      agentId: "claude-code",
      sessionId: "local|claude-code|s1",
    });
    assert.strictEqual(coordinator.getEffectiveMode(entry), "off");
    store.compareAndSet(
      { agentId: entry.agentId, sessionId: entry.sessionId },
      "auto-tools",
      { expectedGrantId: null, nextGrantId: "grant-2" },
    );
    coordinator.clearAgent("claude-code");
    assert.strictEqual(store.list().length, 0);
    assert.strictEqual(
      store.get({ agentId: "claude-code", sessionId: "local|claude-code|s1" }),
      null,
    );
  });

  it("B4.4-6: permissionReviewCommand is prefs-only, commandOnly; reviewHold only narrows auto-allow", () => {
    const actionsSrc = fs.readFileSync(path.join(__dirname, "../src/settings-actions.js"), "utf8");
    assert.match(actionsSrc, /permissionReviewCommand:[\s\S]*commandOnly: true/);
    assert.ok(!fs.readFileSync(path.join(__dirname, "../src/settings-tab-permissions.js"), "utf8")
      .includes("permissionReviewCommand"));

    assert.deepStrictEqual(prefs.getDefaults().permissionReviewCommand, []);
    assert.deepStrictEqual(
      normalizePermissionReviewCommand(["python", "-u", "gate.py"]),
      ["python", "-u", "gate.py"],
    );
    assert.strictEqual(prefs.getDefaults().permissionReviewTimeoutMs, DEFAULT_TIMEOUT_MS);

    const tool = classifyPermissionInteraction({ agentId: "claude-code", toolName: "Bash" });
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: "auto-tools", interaction: tool, reviewHold: true }),
      AUTOMATION_ACTION.DEFER,
    );
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: "auto-tools", interaction: tool, reviewHold: false }),
      AUTOMATION_ACTION.AUTO_ALLOW,
    );
    const question = classifyPermissionInteraction({ agentId: "claude-code", toolName: "AskUserQuestion" });
    assert.strictEqual(
      evaluatePermissionAutomation({ mode: "unattended", interaction: question, reviewHold: true }),
      AUTOMATION_ACTION.AUTO_ANSWER,
    );
  });
});

describe("B4.4 — in-card elicitation (B4.4-7 … B4.4-9)", () => {
  const sampleQuestions = [
    {
      question: "Pick one",
      header: "Choice",
      multiSelect: false,
      options: [{ label: "A", description: "alpha" }, { label: "B", description: "beta" }],
    },
  ];

  it("B4.4-7: answerable AskUserQuestion has capabilities + bubble UI strings (zh 前往终端 / 上一步 / 下一步 / 提交)", async () => {
    const interaction = classifyPermissionInteraction({
      agentId: "claude-code",
      toolName: "AskUserQuestion",
    });
    assert.strictEqual(interaction.intent, INTERACTION_INTENT.HUMAN_QUESTION);
    assert.strictEqual(interaction.capabilities.answerQuestions, true);
    assert.match(BUBBLE_SRC, /goToTerminal: "\\u524D\\u5F80\\u7EC8\\u7AEF"/);
    assert.match(BUBBLE_SRC, /submitAnswer: "\\u63D0\\u4EA4\\u56DE\\u7B54"/);
    assert.match(BUBBLE_SRC, /nextQuestion: "\\u4E0B\\u4E00\\u6B65"/);
    assert.match(BUBBLE_SRC, /previousQuestion: "\\u4E0A\\u4E00\\u6B65"/);
    assert.ok(BUBBLE_SRC.includes("function renderElicitationForm"));
    assert.ok(BUBBLE_SRC.includes("function renderElicitationStep"));

    const { permission, shown } = await postClaudePermission({
      agent_id: "claude-code",
      session_id: "claude:s1",
      tool_name: "AskUserQuestion",
      tool_input: { questions: sampleQuestions },
      tool_use_id: "tool-ask-1",
    });
    await waitFor(() => shown.length === 1);
    assert.strictEqual(permission.pendingPermissions.length, 1);
    assert.strictEqual(shown[0].isElicitation, true);
    assert.strictEqual(shown[0].interaction.capabilities.answerQuestions, true);
  });

  it("B4.4-8: Codex native user input is notification-only, not answerable in-card", () => {
    const interaction = classifyPermissionInteraction({
      agentId: "codex",
      eventKind: "native-question",
      toolName: "CodexUserInput",
    });
    assert.strictEqual(interaction.intent, INTERACTION_INTENT.NOTIFICATION);
    assert.strictEqual(interaction.capabilities.answerQuestions, false);
    assert.strictEqual(interaction.capabilities.nativeFallback, true);
  });

  it("B4.4-9: disabled agent drops Claude elicitation to native; family /question bypasses when permissions off", async () => {
    const { res, permission, shown } = await postClaudePermission({
      agent_id: "claude-code",
      session_id: "claude:s1",
      tool_name: "AskUserQuestion",
      tool_input: { questions: sampleQuestions },
      tool_use_id: "tool-ask-2",
    }, {
      ctxOverrides: { isAgentEnabled: (id) => id !== "claude-code" },
    });
    assert.strictEqual(permission.pendingPermissions.length, 0);
    assert.strictEqual(shown.length, 0);
    assert.strictEqual(res.destroyed, true);

    const ccInteraction = classifyPermissionInteraction({
      agentId: "claude-code",
      toolName: "AskUserQuestion",
    });
    const ctxOff = {
      isAgentPermissionsEnabled: () => false,
      hideBubbles: false,
      getBubblePolicy: () => ({ enabled: true, autoCloseMs: null }),
    };
    assert.strictEqual(
      shouldBypassCCBubble(ctxOff, ccInteraction, "claude-code"),
      false,
      "pingpet keeps AskUserQuestion path when only per-agent permission bubble is off (avoids CC hang)",
    );
    assert.strictEqual(
      shouldBypassFamilyBubble({ isAgentPermissionsEnabled: () => false }, "opencode"),
      true,
    );
  });
});

describe("B4.4 — regression (B4.4-10 … B4.4-12)", () => {
  it("B4.4-10: B4.1–B4.3 — pingpet/23533, 29 agents, default four, permission bubble zh", () => {
    assert.strictEqual(serverConfig.PINGPET_SERVER_ID, "pingpet");
    assert.strictEqual(serverConfig.DEFAULT_SERVER_PORT, 23533);
    assert.strictEqual(registry.getAllAgents().length, 29);
    assert.deepStrictEqual(
      [...DEFAULT_INTEGRATION_INSTALLED_IDS].sort(),
      ["claude-code", "codex", "cursor-agent", "grok-build"].sort(),
    );
    assert.match(BUBBLE_SRC, /allow: "\\u6279\\u51C6"/);
    assert.match(BUBBLE_SRC, /deny: "\\u62D2\\u7EDD"/);
    const hooksDir = path.join(__dirname, "../hooks");
    for (const wrapper of B43_HOOK_WRAPPERS) {
      assert.ok(fs.existsSync(path.join(hooksDir, wrapper)), wrapper);
    }
  });

  it("B4.4-12: package name remains desktop-pet-mvp", () => {
    assert.strictEqual(require("../package.json").name, "desktop-pet-mvp");
  });
});