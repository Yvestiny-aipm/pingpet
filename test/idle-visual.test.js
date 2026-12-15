"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const {
  listIdleVisualOptions,
  resolveIdleVisualChoice,
  humanizeIdleVisualLabel,
} = require("../src/idle-visual");

function makeTheme(overrides = {}) {
  return {
    _id: "pingpet",
    states: { idle: ["pingpet-idle-follow.svg"] },
    idleAnimations: [
      { file: "pingpet-idle-look.svg", duration: 6500 },
      { file: "pingpet-idle-bubble.svg", duration: 13500 },
      { file: "pingpet-idle-reading.svg", duration: 14000 },
    ],
    ...overrides,
  };
}

describe("listIdleVisualOptions", () => {
  it("keeps every shipped theme's candidate list unchanged without the new field", () => {
    const builtins = [
      "claude", "dafeiyu", "gemini", "gpt", "grok", "kimi", "llama",
      "mimo", "naibao", "qianwen", "seed", "template", "zhipu",
    ];
    const themesDir = path.join(__dirname, "..", "themes");
  assert.deepStrictEqual(
      fs.readdirSync(themesDir).filter((id) =>
        fs.existsSync(path.join(themesDir, id, "theme.json"))).sort(),
      [...builtins].sort(),
    );
    for (const id of builtins) {
      const theme = JSON.parse(fs.readFileSync(path.join(themesDir, id, "theme.json"), "utf8"));
      assert.strictEqual(Object.hasOwn(theme, "idleVisualOptions"), false, id);
      const options = listIdleVisualOptions(theme).map((entry) => entry.file);
      assert.ok(options.length >= 1, id);
      assert.ok(options.every((file) => typeof file === "string" && file.length > 0), id);
    }
  });

  it("lists the theme default first, then idle pool entries", () => {
    const options = listIdleVisualOptions(makeTheme());
    assert.deepStrictEqual(options, [
      { file: "pingpet-idle-follow.svg", isThemeDefault: true },
      { file: "pingpet-idle-look.svg", isThemeDefault: false },
      { file: "pingpet-idle-bubble.svg", isThemeDefault: false },
      { file: "pingpet-idle-reading.svg", isThemeDefault: false },
    ]);
  });

  it("includes extra states.idle files and dedupes pool repeats", () => {
    const options = listIdleVisualOptions(makeTheme({
      states: { idle: ["a.svg", "b.svg"] },
      idleAnimations: [{ file: "b.svg", duration: 1000 }, { file: "c.svg", duration: 1000 }],
    }));
    assert.deepStrictEqual(options.map((o) => o.file), ["a.svg", "b.svg", "c.svg"]);
    assert.deepStrictEqual(options.map((o) => o.isThemeDefault), [true, false, false]);
  });

  it("appends selectable-only files after idle animations and dedupes all sources", () => {
    const theme = makeTheme({
      states: { idle: ["a.svg", "b.svg"] },
      idleAnimations: [{ file: "b.svg" }, { file: "c.svg" }],
      idleVisualOptions: [{ file: "c.svg" }, { file: "pool.apng" }, { file: "a.svg" }],
    });
    assert.deepStrictEqual(listIdleVisualOptions(theme), [
      { file: "a.svg", isThemeDefault: true },
      { file: "b.svg", isThemeDefault: false },
      { file: "c.svg", isThemeDefault: false },
      { file: "pool.apng", isThemeDefault: false },
    ]);
    assert.strictEqual(resolveIdleVisualChoice(theme, { pingpet: "pool.apng" }), "pool.apng");
  });

  it("skips malformed entries and tolerates missing collections", () => {
    assert.deepStrictEqual(listIdleVisualOptions(null), []);
    assert.deepStrictEqual(listIdleVisualOptions({}), []);
    const options = listIdleVisualOptions(makeTheme({
      idleAnimations: [null, { file: "" }, { duration: 5 }, { file: "ok.svg" }],
    }));
    assert.deepStrictEqual(options.map((o) => o.file), ["pingpet-idle-follow.svg", "ok.svg"]);
  });

  it("does not expose conditional easter eggs as persistent idle choices", () => {
    const options = listIdleVisualOptions(makeTheme({
      idleEasterEggs: [{
        file: "pingpet-outlaw-bender.svg",
        duration: 15000,
        chance: 0.05,
        cooldownMs: 1800000,
        requiresAccessories: { head: "cowboy-hat", mouth: "cigarette" },
      }],
    }));
    assert.ok(!options.some((option) => option.file === "pingpet-outlaw-bender.svg"));
  });
});

describe("resolveIdleVisualChoice", () => {
  const theme = makeTheme();

  it("returns the stored file when it is a valid non-default option", () => {
    assert.strictEqual(
      resolveIdleVisualChoice(theme, { pingpet: "pingpet-idle-reading.svg" }),
      "pingpet-idle-reading.svg"
    );
  });

  it("returns null when unset, for other themes, or for unknown files", () => {
    assert.strictEqual(resolveIdleVisualChoice(theme, {}), null);
    assert.strictEqual(resolveIdleVisualChoice(theme, null), null);
    assert.strictEqual(resolveIdleVisualChoice(theme, { calico: "calico-idle.svg" }), null);
    assert.strictEqual(resolveIdleVisualChoice(theme, { pingpet: "gone.svg" }), null);
    assert.strictEqual(resolveIdleVisualChoice(theme, { pingpet: 42 }), null);
    assert.strictEqual(resolveIdleVisualChoice(null, { pingpet: "pingpet-idle-look.svg" }), null);
  });

  it("treats a stored theme default as unset", () => {
    assert.strictEqual(resolveIdleVisualChoice(theme, { pingpet: "pingpet-idle-follow.svg" }), null);
  });

  it("ignores prototype keys", () => {
    const map = Object.create({ pingpet: "pingpet-idle-look.svg" });
    assert.strictEqual(resolveIdleVisualChoice(theme, map), null);
  });
});

describe("humanizeIdleVisualLabel", () => {
  it("strips theme prefix and extension, title-cases the rest", () => {
    assert.strictEqual(humanizeIdleVisualLabel("pingpet-idle-reading.svg", "pingpet"), "Idle Reading");
    assert.strictEqual(humanizeIdleVisualLabel("calico-idle-stretch.svg", "calico"), "Idle Stretch");
  });

  it("handles files without the theme prefix and odd separators", () => {
    assert.strictEqual(humanizeIdleVisualLabel("look_around.svg", "pingpet"), "Look Around");
    assert.strictEqual(humanizeIdleVisualLabel("assets/deep/idle-wave.svg", "other"), "Idle Wave");
  });

  it("returns empty string for invalid input", () => {
    assert.strictEqual(humanizeIdleVisualLabel(null, "pingpet"), "");
    assert.strictEqual(humanizeIdleVisualLabel("", "pingpet"), "");
  });
});
