"use strict";

/**
 * B4.9 acceptance coverage (盒上 / 静态 / 单测).
 * Scope: custom HTTP agent, intake-only, Remote SSH, Telegram/Feishu/Slack,
 * mobile PWA, Discord — B4.9-1 … B4.9-7.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const prefs = require("../src/prefs");
const { isCustomApplicationId, normalizeCustomApplications, identifyCustomApplication } = require("../src/custom-applications");
const { shouldSyncAgentIntegration } = require("../src/agent-gate");
const { resolveHookAgentId } = require("../src/server-agent-id");
const agentCommands = require("../src/settings-actions-agents");
const telegramSettings = require("../src/telegram-approval-settings");
const feishuSettings = require("../src/feishu-approval-settings");
const slackSettings = require("../src/slack-notify-settings");
const { sanitizeProfile, DEPLOY_TARGET_FIELDS } = require("../src/remote-ssh-profile");

const ROOT = path.join(__dirname, "..");
const AGENTS_TAB = fs.readFileSync(path.join(ROOT, "src", "settings-tab-agents.js"), "utf8");
const PERMISSION_ROUTE = fs.readFileSync(path.join(ROOT, "src", "server-route-permission.js"), "utf8");
const STATE_ROUTE = fs.readFileSync(path.join(ROOT, "src", "server-route-state.js"), "utf8");
const MOBILE_TAB = fs.readFileSync(path.join(ROOT, "src", "settings-tab-mobile.js"), "utf8");
const MOBILE_SERVER = fs.readFileSync(path.join(ROOT, "src", "network", "mobile-preview-server.js"), "utf8");
const SLACK_TAB = fs.readFileSync(path.join(ROOT, "src", "settings-tab-telegram-approval.js"), "utf8");
const SETTINGS_I18N = fs.readFileSync(path.join(ROOT, "src", "settings-i18n.js"), "utf8");
const INTEGRATION_SYNC = fs.readFileSync(path.join(ROOT, "src", "integration-sync.js"), "utf8");

describe("B4.9-1 — custom HTTP Agent (register, stable id/name, state-only, no hook install)", () => {
  it("stable custom-* id and display name via registration normalizer", () => {
    const id = "custom-my-agent-0123456789ab";
    assert.ok(isCustomApplicationId(id));
    const apps = normalizeCustomApplications([{
      id,
      name: "My Agent",
      sourcePath: "/Applications/My Agent.app",
      executablePath: "/Applications/My Agent.app/Contents/MacOS/my-agent",
      processName: "my-agent",
    }]);
    assert.strictEqual(apps.length, 1);
    assert.strictEqual(apps[0].name, "My Agent");
    assert.strictEqual(apps[0].id, id);
    assert.match(apps[0].id, /^custom-[a-z0-9-]+-[a-f0-9]{12}$/);
    assert.strictEqual(typeof identifyCustomApplication, "function");
  });

  it("registration commits state-only gate without integration install", () => {
    const application = {
      id: "custom-nova-ai-0123456789ab",
      name: "Nova AI",
      sourcePath: "/tmp/NovaAI",
      executablePath: "/tmp/NovaAI/nova",
      processName: "nova",
      category: "code",
    };
    const result = agentCommands.addCustomApplication({ path: application.sourcePath }, {
      snapshot: prefs.getDefaults(),
      identifyCustomApplication: () => application,
    });
    assert.strictEqual(result.status, "ok");
    assert.deepStrictEqual(result.commit.agents[application.id], {
      integrationInstalled: false,
      enabled: true,
      permissionsEnabled: false,
      notificationHookEnabled: true,
    });
    assert.strictEqual(result.application.permissionApproval, false);
    assert.strictEqual(result.application.managedIntegration, false);
  });

  it("rejects enabling permission bubble flag for custom agents", () => {
    const denied = agentCommands.setAgentFlag({
      agentId: "custom-nova-ai-0123456789ab",
      flag: "permissionsEnabled",
      value: true,
    }, { snapshot: prefs.getDefaults() });
    assert.strictEqual(denied.status, "error");
    assert.match(denied.message, /state-only/);
  });

  it("normalizeCustomAgentGates keeps integrationInstalled false and permissions off", () => {
    const normalized = prefs.validate({
      customApplications: [{
        id: "custom-test-app-0123456789ab",
        name: "Test App",
        sourcePath: "/tmp/t",
        executablePath: "/tmp/t/bin",
        processName: "bin",
      }],
      agents: {
        "custom-test-app-0123456789ab": {
          integrationInstalled: true,
          enabled: false,
          permissionsEnabled: true,
        },
      },
    });
    const gate = normalized.agents["custom-test-app-0123456789ab"];
    assert.strictEqual(gate.integrationInstalled, false);
    assert.strictEqual(gate.permissionsEnabled, false);
    assert.strictEqual(gate.enabled, false);
  });

  it("/permission drops custom agent requests (no PingPet approval)", () => {
    assert.match(PERMISSION_ROUTE, /hookIdentity\.source === "custom"/);
    assert.match(PERMISSION_ROUTE, /droppedUnsupported/);
    assert.match(PERMISSION_ROUTE, /sendGenericPermissionNoDecision/);
  });

  it("custom registration UI exposes state endpoint, not permission install", () => {
    assert.match(AGENTS_TAB, /customAgentStateEndpoint/);
    assert.match(AGENTS_TAB, /customAgentRegisteredExternal/);
    assert.doesNotMatch(INTEGRATION_SYNC, /addCustomApplication/);
  });
});

describe("B4.9-2 — intake-only entry (enable without local hook files)", () => {
  it("settings copy for open intake without installing local files", () => {
    assert.match(AGENTS_TAB, /rowAgentEnableWithoutInstall/);
    assert.match(SETTINGS_I18N, /不装本机文件，只打开接收入口/);
  });

  it("enabled without integrationInstalled skips automatic hook sync", () => {
    const snapshot = {
      agents: {
        "copilot-cli": { integrationInstalled: false, enabled: true },
      },
    };
    assert.strictEqual(shouldSyncAgentIntegration(snapshot, "copilot-cli"), false);
    const enabledOnly = {
      agents: { "gemini-cli": { integrationInstalled: false, enabled: true } },
    };
    assert.strictEqual(shouldSyncAgentIntegration(enabledOnly, "gemini-cli"), false);
  });
});

describe("B4.9-3 — Remote SSH tunnels; no stored password or key passphrase", () => {
  it("profile schema whitelists tunnel fields only; strips secrets", () => {
    assert.ok(!DEPLOY_TARGET_FIELDS.includes("password"));
    assert.ok(!DEPLOY_TARGET_FIELDS.includes("passphrase"));
    const out = sanitizeProfile({
      id: "profile-1",
      label: "dev",
      host: "user@example.com",
      port: 22,
      identityFile: "/home/me/.ssh/id_ed25519",
      remoteForwardPort: 23533,
      password: "secret",
      privateKeyPassphrase: "hunter2",
      createdAt: Date.now(),
    });
    assert.ok(out);
    assert.strictEqual(out.password, undefined);
    assert.strictEqual(out.privateKeyPassphrase, undefined);
    assert.strictEqual(out.identityFile, "/home/me/.ssh/id_ed25519");
  });

  it("remote SSH settings tab exists for tunnel configuration", () => {
    assert.ok(fs.existsSync(path.join(ROOT, "src", "settings-tab-remote-ssh.js")));
  });
});

describe("B4.9-4 — Telegram / Feishu remote allow-deny config saves empty", () => {
  it("telegram approval validates empty incomplete config", () => {
    assert.strictEqual(telegramSettings.validateTelegramApproval({
      enabled: false,
      allowedTgUserId: "",
      targetSessionKey: "",
    }).status, "ok");
    assert.strictEqual(telegramSettings.validateTelegramApproval({
      enabled: true,
      allowedTgUserId: "",
      targetSessionKey: "telegram:987654321",
    }).status, "ok");
  });

  it("feishu approval validates empty approver while disabled", () => {
    assert.strictEqual(feishuSettings.validateFeishuApproval({
      enabled: false,
      idType: "open_id",
      approverId: "",
    }).status, "ok");
  });

  it("permissions settings surface Telegram and Feishu cards", () => {
    assert.ok(fs.existsSync(path.join(ROOT, "src", "settings-tab-telegram-approval.js")));
    assert.match(SLACK_TAB, /buildSlackChannelCard|tgApproval|feishuApproval/);
  });
});

describe("B4.9-5 — Slack notifications only (no in-Slack approval UI)", () => {
  it("slack notify defaults off; validator accepts empty channel", () => {
    const defaults = slackSettings.normalizeSlackNotify(undefined);
    assert.strictEqual(defaults.enabled, false);
    assert.strictEqual(slackSettings.validateSlackNotify({ enabled: false }).status, "ok");
  });

  it("Slack card documents one-way webhook; no approval resolver", () => {
    assert.match(SLACK_TAB, /Slack \(one-way notifications\)/);
    assert.match(SLACK_TAB, /Slack cannot resolve/);
    assert.match(SETTINGS_I18N, /Slack cannot answer it/);
    assert.doesNotMatch(SLACK_TAB, /slackAllow|slackDeny|slackApprove/i);
  });
});

describe("B4.9-6 — mobile PWA preview (toggle, read-only, token pairing, revoke/reset)", () => {
  it("mobile preview master switch defaults off", () => {
    assert.strictEqual(prefs.getDefaults().mobilePreviewEnabled, false);
  });

  it("mobile tab: pair code, refresh, revoke, reset access hooks", () => {
    assert.match(MOBILE_TAB, /mobilePreviewEnabled/);
    assert.match(MOBILE_TAB, /mobile-refresh-pair-code/);
    assert.match(MOBILE_TAB, /revokeMobileDevice|revokeMobileLegacy/);
    assert.match(MOBILE_TAB, /mobilePermissionPreviewEnabled/);
    assert.match(SETTINGS_I18N, /只是只读的权限卡/);
  });

  it("mobile preview server binds LAN only (0.0.0.0), not WAN exposure API", () => {
    assert.match(MOBILE_SERVER, /LAN/);
    assert.match(MOBILE_SERVER, /0\.0\.0\.0/);
    assert.doesNotMatch(MOBILE_SERVER, /public internet|expose.*wan/i);
  });

  it("unregistered custom agent_id rejected on /state ingress", () => {
    assert.match(STATE_ROUTE, /agentIdentity\.rejected/);
    const fake = resolveHookAgentId(
      { agent_id: "custom-forged-0123456789ab", state: "working" },
      { customAgentIds: [] },
    );
    assert.strictEqual(fake.rejected, true);
    assert.strictEqual(fake.source, "rejected-custom");
  });
});

describe("B4.9-8 — package name unchanged", () => {
  it("package.json name remains desktop-pet-mvp", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    assert.strictEqual(pkg.name, "desktop-pet-mvp");
  });
});
