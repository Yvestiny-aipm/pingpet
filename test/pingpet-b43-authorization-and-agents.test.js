"use strict";

/**
 * B4.3 acceptance coverage (盒上 / 静态 / 单测).
 * Maps to 验收清单 B4.3-1 … B4.3-13 where automatable without Electron GUI.
 */

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const os = require("os");

const registry = require("../agents/registry");
const { DEFAULT_INTEGRATION_INSTALLED_IDS } = require("../src/prefs");
const {
  shouldSyncAgentIntegration,
  isAgentEnabled,
  isAgentIntegrationInstalled,
} = require("../src/agent-gate");
const {
  classifyPermissionInteraction,
} = require("../src/permission-automation-policy");
const { deriveSessionBadge, isDoneEvent } = require("../src/state-session-snapshot");
const { SHORTCUT_ACTIONS } = require("../src/shortcut-actions");
const serverConfig = require("../hooks/server-config");
const {
  buildCodexNoDecisionOutput,
  runCodexHook,
} = require("../hooks/codex-hook");
const {
  registerGeminiHooks,
  unregisterGeminiHooks,
} = require("../hooks/gemini-install");
/** Canonical 29 agent ids (验收清单 2026-12-09). */
const B43_CANONICAL_AGENT_IDS = Object.freeze([
  "claude-code",
  "codex",
  "cursor-agent",
  "grok-build",
  "copilot-cli",
  "gemini-cli",
  "antigravity-cli",
  "codebuddy",
  "kiro-cli",
  "kiro-desktop",
  "kirocrew",
  "kimi-cli",
  "qwen-code",
  "zcode",
  "codewhale",
  "opencode",
  "mimocode",
  "pi",
  "omp",
  "openclaw",
  "hermes",
  "qoder",
  "reasonix",
  "qoderwork",
  "qwenwork",
  "workbuddy",
  "traecode",
  "minimax",
  "deepseek-harness",
]);

/** R3-3: agents where PingPet may answer permission (Allow/Deny). */
const B43_ANSWERABLE_AGENT_IDS = Object.freeze([
  "claude-code",
  "codex",
  "copilot-cli",
  "opencode",
  "qwen-code",
  "codebuddy",
  "mimocode",
  "zcode",
  "deepseek-harness",
  "hermes",
]);

/** Non-answerable samples for B4.3-10. */
const B43_NON_ANSWERABLE_SAMPLE_IDS = Object.freeze([
  "cursor-agent",
  "grok-build",
]);

const PINGPET_GEMINI_MARKER = "pingpet-gemini-hook.js";
const tempDirs = [];

function freshDefaultSnapshot() {
  const { getDefaults } = require("../src/prefs");
  return getDefaults();
}

function makeGeminiSettings(initial = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pingpet-b43-gemini-"));
  const settingsPath = path.join(tmpDir, "settings.json");
  fs.writeFileSync(settingsPath, JSON.stringify(initial, null, 2), "utf8");
  tempDirs.push(tmpDir);
  return settingsPath;
}

afterEach(() => {
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe("B4.3 — 29 agents registry & defaults", () => {
  it("B4.3-1: registry lists exactly the canonical 29 agents", () => {
    const ids = registry.getAllAgents().map((a) => a.id).sort();
    assert.deepStrictEqual(ids, [...B43_CANONICAL_AGENT_IDS].sort());
    for (const agent of registry.getAllAgents()) {
      assert.ok(agent.id && agent.name && agent.eventSource);
      assert.ok(agent.capabilities && typeof agent.capabilities === "object");
    }
  });

  it("B4.3-2: only Claude / Codex / Cursor / Grok default installed and enabled", () => {
    assert.deepStrictEqual(
      [...DEFAULT_INTEGRATION_INSTALLED_IDS].sort(),
      ["claude-code", "codex", "cursor-agent", "grok-build"].sort(),
    );
    const defaultInstalled = new Set(DEFAULT_INTEGRATION_INSTALLED_IDS);
    const snapshot = freshDefaultSnapshot();
    for (const agent of registry.getAllAgents()) {
      const entry = snapshot.agents[agent.id];
      assert.ok(entry, `missing prefs default for ${agent.id}`);
      const expectInstalled = defaultInstalled.has(agent.id);
      assert.strictEqual(entry.integrationInstalled, expectInstalled, agent.id);
      assert.strictEqual(entry.enabled, expectInstalled, agent.id);
      if (!expectInstalled) {
        assert.strictEqual(entry.integrationInstalled, false, agent.id);
      }
    }
  });

  it("B4.3-3: Agents settings tab has no terminal / VS Code / client environment sub-switches", () => {
    const agentsTabSrc = fs.readFileSync(
      path.join(__dirname, "../src/settings-tab-agents.js"),
      "utf8",
    );
    const agentsI18nSrc = fs.readFileSync(
      path.join(__dirname, "../src/settings-i18n.js"),
      "utf8",
    );
    const forbidden = ["VS Code 环境", "终端环境", "客户端环境", "rowAgentTerminal", "rowAgentVscode", "rowAgentClient"];
    for (const needle of forbidden) {
      assert.ok(!agentsTabSrc.includes(needle), `settings-tab-agents must not contain ${needle}`);
      assert.ok(!agentsI18nSrc.includes(needle), `settings-i18n must not contain ${needle}`);
    }
  });

  it("B4.3-4: install writes pingpet hooks only; uninstall removes only pingpet-owned rows", () => {
    const pingpetCommand = '"/usr/bin/node" "/opt/pingpet/hooks/gemini-hook.js" SessionStart';
    const settingsPath = makeGeminiSettings({
      hooks: {
        SessionStart: [{
          matcher: "*",
          hooks: [{ name: "pingpet", type: "command", command: pingpetCommand }],
        }],
      },
    });
    registerGeminiHooks({ silent: true, settingsPath, nodeBin: "/usr/bin/node" });
    let settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    const commands = settings.hooks.SessionStart.map((e) => e.hooks[0].command);
    assert.ok(commands.some((c) => c.includes(PINGPET_GEMINI_MARKER)));
    assert.ok(commands.some((c) => c.includes("gemini-hook.js") && c.includes("/opt/pingpet/")));

    unregisterGeminiHooks({ silent: true, settingsPath });
    settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    assert.strictEqual(settings.hooks.SessionStart.length, 1);
    assert.ok(settings.hooks.SessionStart[0].hooks[0].command.includes("gemini-hook.js"));
    assert.ok(!settings.hooks.SessionStart[0].hooks[0].command.includes(PINGPET_GEMINI_MARKER));
  });

  it("B4.3-5: disabling agent skips integration sync without clearing integrationInstalled", () => {
    const snapshot = {
      agents: {
        "gemini-cli": { integrationInstalled: true, enabled: false },
      },
    };
    assert.strictEqual(isAgentIntegrationInstalled(snapshot, "gemini-cli"), true);
    assert.strictEqual(isAgentEnabled(snapshot, "gemini-cli"), false);
    assert.strictEqual(shouldSyncAgentIntegration(snapshot, "gemini-cli"), false);
  });

  it("B4.3-6: no legacy Codex shadow / visual-arbitration settings in product UI strings", () => {
    const repoRoot = path.join(__dirname, "..");
    const scanRoots = ["src/settings-i18n.js", "src/settings-tab-agents.js", "src/prefs.js"];
    for (const rel of scanRoots) {
      const text = fs.readFileSync(path.join(repoRoot, rel), "utf8");
      assert.ok(!text.includes("影子对照"), rel);
      assert.ok(!text.includes("视觉仲裁"), rel);
    }
  });
});

describe("B4.3 — permission bubble & shortcuts", () => {
  const bubbleSrc = fs.readFileSync(
    path.join(__dirname, "../src/bubble-renderer.js"),
    "utf8",
  );

  it("B4.3-7: generic permission card title and allow/deny actions (zh)", () => {
    assert.match(bubbleSrc, /permissionRequest: "\\u6743\\u9650\\u8BF7\\u6C42"/);
    assert.match(bubbleSrc, /let titleKey = "permissionRequest";/);
    assert.match(bubbleSrc, /bubbleText\(data\.lang, "allow"\)/);
    assert.match(bubbleSrc, /bubbleText\(data\.lang, "deny"\)/);
    assert.match(bubbleSrc, /allow: "\\u6279\\u51C6"/);
    assert.match(bubbleSrc, /deny: "\\u62D2\\u7EDD"/);
  });

  it("B4.3-8: always-allow supplemental action uses pingpet zh 始终允许", () => {
    assert.match(bubbleSrc, /alwaysAllow: "\\u59CB\\u7EC8\\u5141\\u8BB8"/);
    assert.match(bubbleSrc, /alwaysAllowRule:/);
  });

  it("B4.3-9: default permission hotkeys are ephemeral and configurable via shortcut actions", () => {
    assert.strictEqual(SHORTCUT_ACTIONS.permissionAllow.defaultAccelerator, "CommandOrControl+Shift+Y");
    assert.strictEqual(SHORTCUT_ACTIONS.permissionDeny.defaultAccelerator, "CommandOrControl+Shift+N");
    assert.strictEqual(SHORTCUT_ACTIONS.permissionAllow.persistent, false);
    assert.strictEqual(SHORTCUT_ACTIONS.permissionDeny.persistent, false);
  });

  it("B4.3-10: non-answerable agents have no interactive permission approval capability", () => {
    for (const agentId of B43_NON_ANSWERABLE_SAMPLE_IDS) {
      const agent = registry.getAgent(agentId);
      assert.ok(agent, agentId);
      assert.strictEqual(agent.capabilities.permissionApproval, false);
      const interaction = classifyPermissionInteraction({
        agentId,
        toolName: "Bash",
      });
      assert.strictEqual(interaction.capabilities.allowDeny, false, agentId);
    }
    assert.match(bubbleSrc, /goToTerminal/);
    assert.match(bubbleSrc, /btnAllow\.textContent = bubbleText\(data\.lang, "goToTerminal"\);/);
  });

  it("R3-3: ten answerable agents expose allow/deny on ordinary tool approval", () => {
    for (const agentId of B43_ANSWERABLE_AGENT_IDS) {
      const agent = registry.getAgent(agentId);
      assert.ok(agent, agentId);
      assert.strictEqual(agent.capabilities.permissionApproval, true, agentId);
      const interaction = classifyPermissionInteraction({
        agentId,
        toolName: "Bash",
      });
      assert.strictEqual(interaction.capabilities.allowDeny, true, agentId);
    }
  });
});

describe("B4.3 — handoff & regression", () => {
  it("B4.3-11: Codex permission hook emits no-decision when PingPet is unreachable", async () => {
    assert.strictEqual(buildCodexNoDecisionOutput(), "{}");
    const result = await runCodexHook({
      hook_event_name: "PermissionRequest",
      session_id: "b43-offline",
      turn_id: "T1",
      cwd: "/repo",
      tool_name: "Bash",
      tool_input: { command: "true" },
    }, {
      platform: "linux",
      env: {},
      createPidResolver: () => () => ({ pid: 1, chain: [1] }),
      postPermission(_body, _opts, callback) {
        callback(false, null, "");
      },
    });
    assert.strictEqual(result.stdout, "{}");
    assert.strictEqual(result.posted, false);
  });

  it("B4.3-12: interrupt counts as completion (done), not error badge", () => {
    assert.strictEqual(isDoneEvent("Interrupt"), true);
    const badge = deriveSessionBadge({
      state: "idle",
      recentEvents: [{ event: "Interrupt", state: "idle", at: 1 }],
    });
    assert.strictEqual(badge, "done");
  });

  it("B4.3-13 / B4.3-15: pingpet identity on 23533; package name desktop-pet-mvp; B4.2 hook wrappers present", () => {
    assert.strictEqual(serverConfig.PINGPET_SERVER_ID, "pingpet");
    assert.strictEqual(serverConfig.DEFAULT_SERVER_PORT, 23533);
    assert.strictEqual(require("../package.json").name, "desktop-pet-mvp");
    const hooksDir = path.join(__dirname, "../hooks");
    for (const wrapper of [
      "pingpet-claude-hook.js",
      "pingpet-cursor-bridge.js",
      "pingpet-codex-hook.js",
      "pingpet-grok-hook.js",
    ]) {
      assert.ok(fs.existsSync(path.join(hooksDir, wrapper)), wrapper);
    }
    assert.ok(fs.readFileSync(path.join(hooksDir, "install.js"), "utf8").includes("pingpet-claude-hook.js"));
    assert.ok(fs.readFileSync(path.join(hooksDir, "grok-install.js"), "utf8").includes("pingpet-on-desk.json"));
  });
});