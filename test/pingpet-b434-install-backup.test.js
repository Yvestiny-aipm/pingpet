const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const os = require("os");

const { registerGeminiHooks, unregisterGeminiHooks, GEMINI_HOOK_EVENTS } = require("../hooks/gemini-install");
const { registerKimiHooks, unregisterKimiHooks, FLAVOR_LEGACY } = require("../hooks/kimi-install");
const { registerReasonixHooks, unregisterReasonixHooks } = require("../hooks/reasonix-install");
const { registerCopilotHooks, unregisterCopilotHooks } = require("../hooks/copilot-install");
const { registerAntigravityHooks, unregisterAntigravityHooks } = require("../hooks/antigravity-install");

const PINGPET_GEMINI = "pingpet-gemini-hook.js";
const PINGPET_KIMI = "pingpet-kimi-hook.js";
const tempRoots = [];

function makeTempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempRoots.push(dir);
  return dir;
}

function installBackupNames(filePath) {
  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  return fs.readdirSync(dir).filter((name) => name.startsWith(`${base}.pingpet-cleanup-`) && name.endsWith(".bak"));
}

function readUtf8(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function readJson(filePath) {
  return JSON.parse(readUtf8(filePath));
}

afterEach(() => {
  while (tempRoots.length) {
    fs.rmSync(tempRoots.pop(), { recursive: true, force: true });
  }
});

describe("B4.3-4 install-time config backup", () => {
  it("Gemini: backs up existing settings before adding PingPet hooks", () => {
    const dir = makeTempDir("pp-b434-gemini-");
    const geminiDir = path.join(dir, ".gemini");
    fs.mkdirSync(geminiDir, { recursive: true });
    const settingsPath = path.join(geminiDir, "settings.json");
    const legacyPingPet = {
      hooks: {
        SessionStart: [
          { type: "command", command: '"node" "gemini-hook.js"', name: "pingpet" },
        ],
      },
    };
    fs.writeFileSync(settingsPath, `${JSON.stringify(legacyPingPet, null, 2)}\n`, "utf8");
    const beforeText = readUtf8(settingsPath);

    registerGeminiHooks({
      silent: true,
      settingsPath,
      homeDir: dir,
      nodeBin: "/usr/local/bin/node",
    });

    const backups = installBackupNames(settingsPath);
    assert.equal(backups.length, 1, "expected one install backup");
    assert.equal(readUtf8(path.join(geminiDir, backups[0])), beforeText);

    const after = readJson(settingsPath);
    assert.ok(
      GEMINI_HOOK_EVENTS.every((event) =>
        after.hooks[event]?.some((entry) =>
          (entry.hooks || []).some((h) => h.command?.includes(PINGPET_GEMINI))
          || entry.command?.includes(PINGPET_GEMINI)
        )
      ),
      "PingPet Gemini hooks should be registered"
    );
    assert.ok(
      after.hooks.SessionStart.some((e) => e.command?.includes("gemini-hook.js")),
      "legacy pingpet hook entry should remain"
    );

    unregisterGeminiHooks({ silent: true, settingsPath });
    const postUninstall = readJson(settingsPath);
    assert.equal(
      postUninstall.hooks.SessionStart.filter((e) =>
        JSON.stringify(e).includes(PINGPET_GEMINI)
      ).length,
      0,
      "uninstall should remove only PingPet hooks"
    );
    assert.ok(
      postUninstall.hooks.SessionStart.some((e) => e.command?.includes("gemini-hook.js")),
      "legacy pingpet hook should survive uninstall"
    );
  });

  it("Gemini: no backup on fresh file; idempotent re-run creates no extra backup", () => {
    const dir = makeTempDir("pp-b434-gemini-fresh-");
    const geminiDir = path.join(dir, ".gemini");
    fs.mkdirSync(geminiDir, { recursive: true });
    const settingsPath = path.join(geminiDir, "settings.json");

    registerGeminiHooks({
      silent: true,
      settingsPath,
      homeDir: dir,
      nodeBin: "/usr/local/bin/node",
    });
    assert.deepEqual(installBackupNames(settingsPath), []);

    registerGeminiHooks({
      silent: true,
      settingsPath,
      homeDir: dir,
      nodeBin: "/usr/local/bin/node",
    });
    assert.deepEqual(installBackupNames(settingsPath), []);
  });

  it("Kimi: backs up existing config.toml before adding PingPet hooks", () => {
    const dir = makeTempDir("pp-b434-kimi-");
    const kimiDir = path.join(dir, ".kimi");
    fs.mkdirSync(kimiDir, { recursive: true });
    const settingsPath = path.join(kimiDir, "config.toml");
    const beforeText = [
      'default_model = "kimi-for-coding"',
      "",
      "[[hooks]]",
      'event = "SessionStart"',
      'command = \'"node" "kimi-hook.js"\'',
      'matcher = ""',
      "timeout = 30",
      "",
    ].join("\n");
    fs.writeFileSync(settingsPath, beforeText, "utf8");

    registerKimiHooks({
      silent: true,
      settingsPath,
      flavor: FLAVOR_LEGACY,
      nodeBin: "/usr/local/bin/node",
    });

    const backups = installBackupNames(settingsPath);
    assert.equal(backups.length, 1);
    assert.equal(readUtf8(path.join(kimiDir, backups[0])), beforeText);
    assert.ok(readUtf8(settingsPath).includes(PINGPET_KIMI));
    assert.ok(readUtf8(settingsPath).includes("kimi-hook.js"), "legacy hook block should remain");

    unregisterKimiHooks({ silent: true, settingsPath });
    const after = readUtf8(settingsPath);
    assert.ok(!after.includes(PINGPET_KIMI));
    assert.ok(after.includes("kimi-hook.js"));
  });

  it("Kimi: no backup when config.toml is created by installer", () => {
    const dir = makeTempDir("pp-b434-kimi-new-");
    const kimiDir = path.join(dir, ".kimi");
    fs.mkdirSync(kimiDir, { recursive: true });
    const settingsPath = path.join(kimiDir, "config.toml");

    registerKimiHooks({
      silent: true,
      settingsPath,
      flavor: FLAVOR_LEGACY,
      nodeBin: "/usr/local/bin/node",
    });
    assert.deepEqual(installBackupNames(settingsPath), []);
    assert.ok(fs.existsSync(settingsPath));
  });

  it("Reasonix: backs up existing settings.json on install", () => {
    const dir = makeTempDir("pp-b434-reasonix-");
    const home = path.join(dir, ".reasonix");
    fs.mkdirSync(home, { recursive: true });
    const settingsPath = path.join(home, "settings.json");
    const original = { hooks: { Stop: [{ command: '"node" "reasonix-hook.js"', name: "pingpet" }] } };
    fs.writeFileSync(settingsPath, JSON.stringify(original, null, 2), "utf8");

    registerReasonixHooks({ silent: true, settingsPath, nodeBin: "/usr/local/bin/node" });

    const backups = installBackupNames(settingsPath);
    assert.equal(backups.length, 1);
    assert.deepEqual(readJson(path.join(home, backups[0])), original);
    assert.ok(readUtf8(settingsPath).includes("pingpet-reasonix-hook.js"));
  });

  it("Copilot: backs up existing hooks.json on install", () => {
    const dir = makeTempDir("pp-b434-copilot-");
    const copilotHome = path.join(dir, ".copilot");
    const hooksDir = path.join(copilotHome, "hooks");
    fs.mkdirSync(hooksDir, { recursive: true });
    const hooksPath = path.join(hooksDir, "hooks.json");
    const original = {
      version: 1,
      hooks: {
        sessionStart: [{ bash: "echo legacy-copilot-hook" }],
      },
    };
    fs.writeFileSync(hooksPath, JSON.stringify(original, null, 2), "utf8");

    registerCopilotHooks({ silent: true, homeDir: dir, hooksPath, nodeBin: "/usr/local/bin/node" });

    const backups = installBackupNames(hooksPath);
    assert.equal(backups.length, 1);
    assert.deepEqual(readJson(path.join(hooksDir, backups[0])), original);
    assert.ok(readUtf8(hooksPath).includes("pingpet-copilot-hook.js"));
    assert.ok(readUtf8(hooksPath).includes("legacy-copilot-hook"));
  });

  it("Antigravity: backs up existing hooks.json on install", () => {
    const dir = makeTempDir("pp-b434-agy-");
    const configDir = path.join(dir, ".gemini", "config");
    fs.mkdirSync(configDir, { recursive: true });
    const configPath = path.join(configDir, "hooks.json");
    const original = { userMarker: true, otherGroup: { Stop: [] } };
    fs.writeFileSync(configPath, JSON.stringify(original, null, 2), "utf8");

    registerAntigravityHooks({
      silent: true,
      homeDir: dir,
      configPath,
      nodeBin: "/usr/local/bin/node",
    });

    const backups = installBackupNames(configPath);
    assert.equal(backups.length, 1);
    assert.deepEqual(readJson(path.join(configDir, backups[0])), original);
    assert.ok(readUtf8(configPath).includes("pingpet-antigravity-hook.js"));
    assert.ok(readJson(configPath).userMarker);

    unregisterAntigravityHooks({ silent: true, homeDir: dir, configPath });
    const after = readJson(configPath);
    assert.ok(!JSON.stringify(after).includes("pingpet-antigravity-hook.js"));
    assert.equal(after.userMarker, true);
  });
});