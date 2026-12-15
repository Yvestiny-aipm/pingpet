"use strict";

const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const os = require("os");

const { registerGeminiHooks, unregisterGeminiHooks, GEMINI_HOOK_EVENTS } = require("../hooks/gemini-install");
const { registerKimiHooks, unregisterKimiHooks } = require("../hooks/kimi-install");
const serverConfig = require("../hooks/server-config");

const PINGPET_GEMINI_MARKER = "pingpet-gemini-hook.js";
const PINGPET_KIMI_MARKER = "pingpet-kimi-hook.js";
const PINGPET_GEMINI_SCRIPT = "gemini-hook.js";
const PINGPET_KIMI_SCRIPT = "kimi-hook.js";

const tempDirs = [];

function makeGeminiSettings(initial = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pingpet-b42-gemini-"));
  const settingsPath = path.join(tmpDir, "settings.json");
  fs.writeFileSync(settingsPath, JSON.stringify(initial, null, 2), "utf8");
  tempDirs.push(tmpDir);
  return settingsPath;
}

function makeKimiSettings(initial = "") {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pingpet-b42-kimi-"));
  const settingsPath = path.join(tmpDir, "config.toml");
  fs.writeFileSync(settingsPath, initial || 'default_model = "test"\n', "utf8");
  tempDirs.push(tmpDir);
  return settingsPath;
}

afterEach(() => {
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  }
});

describe("B4.2 command hook basename coexistence", () => {
  it("Gemini registers pingpet wrapper, not bare gemini-hook.js as the sole owned path", () => {
    const settingsPath = makeGeminiSettings({});
    registerGeminiHooks({
      silent: true,
      settingsPath,
      nodeBin: "/usr/local/bin/node",
    });
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    const command = settings.hooks.SessionStart[0].hooks[0].command;
    assert.ok(command.includes(PINGPET_GEMINI_MARKER), command);
    assert.ok(!command.endsWith(`"${PINGPET_GEMINI_SCRIPT}" SessionStart`));
  });

  it("Gemini keeps pingpet gemini-hook.js entry when pingpet installs alongside", () => {
    const pingpetCommand = '"/usr/bin/node" "/opt/pingpet/hooks/gemini-hook.js" SessionStart';
    const settingsPath = makeGeminiSettings({
      hooks: {
        SessionStart: [
          {
            matcher: "*",
            hooks: [{ name: "pingpet", type: "command", command: pingpetCommand }],
          },
        ],
      },
    });
    registerGeminiHooks({ silent: true, settingsPath, nodeBin: "/usr/bin/node" });
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    const commands = settings.hooks.SessionStart.map((entry) => entry.hooks[0].command);
    assert.ok(commands.some((c) => c.includes(PINGPET_GEMINI_MARKER)));
    assert.ok(commands.some((c) => c.includes(PINGPET_GEMINI_SCRIPT) && c.includes("/opt/pingpet/")));
    assert.strictEqual(commands.length, 2);
  });

  it("Gemini uninstall removes only pingpet-owned registration", () => {
    const settingsPath = makeGeminiSettings({
      hooks: {
        Stop: [
          {
            matcher: "*",
            hooks: [
              { name: "pingpet", type: "command", command: 'node "/opt/pingpet/gemini-hook.js" Stop' },
              {
                name: "pingpet",
                type: "command",
                command: `"/usr/bin/node" "/app/hooks/${PINGPET_GEMINI_MARKER}" Stop`,
              },
            ],
          },
        ],
      },
    });
    unregisterGeminiHooks({ silent: true, settingsPath });
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    assert.strictEqual(settings.hooks.Stop.length, 1);
    assert.ok(settings.hooks.Stop[0].hooks[0].command.includes(PINGPET_GEMINI_SCRIPT));
  });

  it("Kimi registers pingpet-kimi-hook.js in generated TOML", () => {
    const settingsPath = makeKimiSettings();
    registerKimiHooks({
      silent: true,
      settingsPath,
      nodeBin: "/usr/local/bin/node",
    });
    const content = fs.readFileSync(settingsPath, "utf8");
    assert.ok(content.includes(PINGPET_KIMI_MARKER));
    assert.ok(!content.match(/hooks\/kimi-hook\.js"?\s*$/m));
  });

  it("Kimi uninstall leaves foreign kimi-hook.js command lines", () => {
    const settingsPath = makeKimiSettings(
      'default_model = "k"\n\n[[hooks]]\nevent = "Stop"\n'
      + 'command = \'"/usr/bin/node" "/foreign/kimi-hook.js"\'\nmatcher = ""\ntimeout = 30\n\n'
      + '[[hooks]]\nevent = "Stop"\n'
      + `command = '"/usr/bin/node" "/app/hooks/${PINGPET_KIMI_MARKER}"'\nmatcher = ""\ntimeout = 30\n`
    );
    unregisterKimiHooks({ silent: true, settingsPath });
    const content = fs.readFileSync(settingsPath, "utf8");
    assert.ok(content.includes("/foreign/kimi-hook.js"));
    assert.ok(!content.includes(PINGPET_KIMI_MARKER));
  });

  it("server identity remains pingpet on 23533", () => {
    assert.strictEqual(serverConfig.PINGPET_SERVER_ID, "pingpet");
    assert.strictEqual(serverConfig.DEFAULT_SERVER_PORT, 23533);
  });

  it("default four agents keep B4.1 markers (sample)", () => {
    assert.ok(fs.readFileSync(path.join(__dirname, "../hooks/install.js"), "utf8").includes("pingpet-claude-hook.js"));
    assert.ok(fs.readFileSync(path.join(__dirname, "../hooks/cursor-install.js"), "utf8").includes("pingpet-cursor-bridge.js"));
    assert.ok(fs.readFileSync(path.join(__dirname, "../hooks/grok-install.js"), "utf8").includes("pingpet-on-desk.json"));
    assert.ok(fs.readFileSync(path.join(__dirname, "../hooks/codex-install-utils.js"), "utf8").includes("pingpet-hooks"));
    for (const event of GEMINI_HOOK_EVENTS.slice(0, 1)) {
      assert.ok(event);
    }
  });
});