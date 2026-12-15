const { describe, it, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert");
const path = require("path");

const themeLoader = require("../src/theme-loader");
const { loadPingPetFixtureTheme, SHIPPED_IDLE_ASSET } = require("./helpers/rich-theme-fixture");
themeLoader.init(path.join(__dirname, "..", "src"));
const _defaultTheme = loadPingPetFixtureTheme();

function shippedTheme() {
  return structuredClone(_defaultTheme);
}

function makeCtx(overrides = {}) {
  return {
    theme: _defaultTheme,
    doNotDisturb: false,
    miniTransitioning: false,
    miniMode: false,
    mouseOverPet: false,
    idlePaused: false,
    forceEyeResend: false,
    mouseStillSince: Date.now(),
    playSound() {},
    sendToRenderer() {},
    syncHitWin() {},
    sendToHitWin() {},
    miniPeekIn() {},
    miniPeekOut() {},
    buildContextMenu() {},
    buildTrayMenu() {},
    pendingPermissions: [],
    resolvePermissionEntry() {},
    t: (k) => k,
    focusTerminalWindow() {},
    ...overrides,
  };
}

describe("display_svg session hints (updateSession path)", () => {
  let api;
  const pid = process.pid;

  beforeEach(() => {
    api = require("../src/state")(makeCtx({ theme: shippedTheme() }));
  });

  function baseOpts(overrides = {}) {
    return {
      cwd: "/tmp",
      editor: "cursor",
      agentPid: pid,
      agentId: "cursor-agent",
      ...overrides,
    };
  }

  it("uses allowlisted display_svg for working state", () => {
    assert.deepStrictEqual(_defaultTheme.displayHintMap || {}, {});
    api.updateSession("c1", "working", "PreToolUse", baseOpts({ displayHint: "pingpet-working-building.svg" }));
    assert.strictEqual(api.sessions.get("c1").displayHint, null);
    assert.strictEqual(api.getSvgOverride("working"), SHIPPED_IDLE_ASSET);
  });

  it("falls back to getWorkingSvg when no hint", () => {
    api.updateSession("c1", "working", "PreToolUse", baseOpts());
    assert.strictEqual(api.getCurrentState(), "working");
    assert.strictEqual(api.getSvgOverride("working"), SHIPPED_IDLE_ASSET);
  });

  it("ignores non-allowlisted svg and falls back", () => {
    api.updateSession("c1", "working", "PreToolUse", baseOpts({ displayHint: "evil.svg" }));
    assert.strictEqual(api.sessions.get("c1").displayHint, null);
    assert.strictEqual(api.getSvgOverride("working"), SHIPPED_IDLE_ASSET);
  });

  it("picks the most recently updated session among working sessions", async () => {
    api.updateSession("a", "working", "PreToolUse", baseOpts({ cwd: "/a", displayHint: "pingpet-working-building.svg" }));
    await new Promise((r) => setTimeout(r, 5));
    api.updateSession("b", "working", "PostToolUse", baseOpts({ cwd: "/b", displayHint: "pingpet-idle-reading.svg" }));
    assert.strictEqual(api.sessions.get("b").displayHint, null);
    assert.strictEqual(api.getSvgOverride("working"), SHIPPED_IDLE_ASSET);
  });

  it("clears hint when display_svg is null", () => {
    api.updateSession("c1", "working", "PreToolUse", baseOpts({ displayHint: "pingpet-working-building.svg" }));
    assert.strictEqual(api.getSvgOverride("working"), SHIPPED_IDLE_ASSET);
    api.updateSession("c1", "working", "PostToolUse", baseOpts({ displayHint: null }));
    assert.strictEqual(api.sessions.get("c1").displayHint, null);
    assert.strictEqual(api.getSvgOverride("working"), SHIPPED_IDLE_ASSET);
  });

  it("applies thinking hint for thinking state", () => {
    api.updateSession("c1", "thinking", "AfterAgentThought", baseOpts({ displayHint: "pingpet-working-thinking.svg" }));
    assert.strictEqual(api.sessions.get("c1").displayHint, null);
    assert.strictEqual(api.getSvgOverride("thinking"), SHIPPED_IDLE_ASSET);
  });

  it("shows painting for /design and heart eyes at its Claude Stop", async () => {
    const previousDebounce = process.env.PINGPET_COMPLETION_DEBOUNCE_MS;
    process.env.PINGPET_COMPLETION_DEBOUNCE_MS = "0";
    try {
      const claude = baseOpts({ agentId: "claude-code" });
      api.updateSession("design", "thinking", "UserPromptExpansion", { ...claude, displayHint: "claude-design" });
      assert.strictEqual(api.sessions.get("design").displayHint, null);
      assert.strictEqual(api.getSvgOverride("thinking"), SHIPPED_IDLE_ASSET);
      api.updateSession("design", "working", "PreToolUse", claude);
      assert.strictEqual(api.getSvgOverride("working"), SHIPPED_IDLE_ASSET);
      api.updateSession("design", "attention", "Stop", claude);
      await new Promise((resolve) => setTimeout(resolve, 1050));
      assert.strictEqual(api.getCurrentState(), "attention");
      assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    } finally {
      if (previousDebounce === undefined) delete process.env.PINGPET_COMPLETION_DEBOUNCE_MS;
      else process.env.PINGPET_COMPLETION_DEBOUNCE_MS = previousDebounce;
    }
  });

  it("keeps painting during the completion hold, then shows heart eyes", async () => {
    const previousDebounce = process.env.PINGPET_COMPLETION_DEBOUNCE_MS;
    process.env.PINGPET_COMPLETION_DEBOUNCE_MS = "1000";
    try {
      const claude = baseOpts({ agentId: "claude-code" });
      api.updateSession("design-held", "thinking", "UserPromptExpansion", {
        ...claude, displayHint: "claude-design",
      });
      api.updateSession("design-held", "attention", "Stop", claude);
      assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
      await new Promise((resolve) => setTimeout(resolve, 2150));
      assert.strictEqual(api.getCurrentState(), "attention");
      assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    } finally {
      if (previousDebounce === undefined) delete process.env.PINGPET_COMPLETION_DEBOUNCE_MS;
      else process.env.PINGPET_COMPLETION_DEBOUNCE_MS = previousDebounce;
    }
  });
});

// #509: user-selected default idle visual flows through state.js
describe("default idle visual (getIdleVisualChoice ctx hook)", () => {
  it("getSvgOverride('idle') returns the user choice when set", () => {
    const ctx = makeCtx();
    ctx.getIdleVisualChoice = () => "pingpet-idle-reading.svg";
    const api = require("../src/state")(ctx);
    assert.strictEqual(api.getSvgOverride("idle"), "pingpet-idle-reading.svg");
  });

  it("getSvgOverride('idle') falls back to the follow sprite when unset", () => {
    const ctx = makeCtx();
    ctx.getIdleVisualChoice = () => null;
    const api = require("../src/state")(ctx);
    assert.strictEqual(api.getSvgOverride("idle"), SHIPPED_IDLE_ASSET);

    const apiNoHook = require("../src/state")(makeCtx());
    assert.strictEqual(apiNoHook.getSvgOverride("idle"), SHIPPED_IDLE_ASSET);
  });

  it("applyState('idle') with no override rests on the user choice", () => {
    const ctx = makeCtx();
    ctx.getIdleVisualChoice = () => "pingpet-idle-reading.svg";
    const api = require("../src/state")(ctx);
    api.applyState("idle");
    assert.strictEqual(api.getCurrentSvg(), "pingpet-idle-reading.svg");
  });

  it("applyState('idle') without the hook keeps today's behavior", () => {
    const api = require("../src/state")(makeCtx());
    api.applyState("idle");
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
  });

  it("an explicit svgOverride still wins over the user choice", () => {
    const ctx = makeCtx();
    ctx.getIdleVisualChoice = () => "pingpet-idle-reading.svg";
    const api = require("../src/state")(ctx);
    api.applyState("idle", "pingpet-idle-bubble.svg");
    assert.strictEqual(api.getCurrentSvg(), "pingpet-idle-bubble.svg");
  });
});


describe("Claude design turn continuity", () => {
  let api;
  let savedDebounce;
  const claude = { cwd: "/tmp", agentId: "claude-code", agentPid: process.pid };

  beforeEach(() => {
    mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
    savedDebounce = process.env.PINGPET_COMPLETION_DEBOUNCE_MS;
    process.env.PINGPET_COMPLETION_DEBOUNCE_MS = "0";
    const ctx = makeCtx();
    ctx.theme = shippedTheme();
    // Skip visual minimum holds so assertions inspect the event's own cue.
    ctx.theme.timings.minDisplay = Object.fromEntries(
      Object.keys(ctx.theme.timings.minDisplay).map((state) => [state, 0]),
    );
    api = require("../src/state")(ctx);
  });

  afterEach(() => {
    api.cleanup();
    mock.timers.reset();
    if (savedDebounce === undefined) delete process.env.PINGPET_COMPLETION_DEBOUNCE_MS;
    else process.env.PINGPET_COMPLETION_DEBOUNCE_MS = savedDebounce;
  });

  function startDesign(opts = claude) {
    api.updateSession("design", "thinking", "UserPromptExpansion", {
      ...opts, displayHint: "claude-design",
    });
    api.updateSession("design", "working", "PreToolUse", opts);
  }

  function finishDesign() {
    api.updateSession("design", "working", "PreToolUse", claude);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    api.updateSession("design", "attention", "Stop", claude);
    assert.strictEqual(api.getCurrentState(), "attention");
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    assert.strictEqual(api.sessions.get("design").displayHint, null);
  }

  for (const [event, state] of [
    ["PostToolUseFailure", "error"],
    ["Notification", "notification"],
    ["Elicitation", "notification"],
    ["PreCompact", "sweeping"],
    ["WorktreeCreate", "carrying"],
  ]) {
    it(`retains the turn hint through ${event}, while showing its normal cue`, () => {
      startDesign();
      api.updateSession("design", state, event, claude);
      assert.strictEqual(api.getCurrentState(), state);
      assert.strictEqual(api.sessions.get("design").state, "idle");
      assert.strictEqual(api.sessions.get("design").displayHint, null);
      assert.strictEqual(api.getSvgOverride("idle"), SHIPPED_IDLE_ASSET);
      finishDesign();
    });
  }

  it("preserves the hint across a complete automatic compaction lifecycle", () => {
    startDesign();
    api.updateSession("design", "sweeping", "PreCompact", claude);
    api.updateSession("design", "idle", "SessionStart", { ...claude, sessionStartSource: "compact" });
    assert.strictEqual(api.sessions.get("design").displayHint, null);
    api.updateSession("design", "thinking", "PostCompact", claude);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    finishDesign();
  });

  it("keeps the completion hint when a notification arrives in the Stop debounce window", () => {
    process.env.PINGPET_COMPLETION_DEBOUNCE_MS = "1000";
    startDesign();
    api.updateSession("design", "attention", "Stop", claude);
    api.updateSession("design", "notification", "Notification", claude);
    assert.strictEqual(api.getCurrentState(), "notification");
    mock.timers.tick(1000);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    assert.strictEqual(api.sessions.get("design").displayHint, null);
  });

  for (const [event, state, extra] of [
    ["StopFailure", "error", {}],
    ["ApiError", "error", {}],
    ["SessionEnd", "sleeping", {}],
    ["SessionStart", "idle", { sessionStartSource: "startup" }],
    ["SessionStart", "idle", { sessionStartSource: "clear" }],
  ]) {
    it(`clears the design hint at ${event}/${extra.sessionStartSource || state}`, () => {
      startDesign();
      api.updateSession("design", state, event, { ...claude, ...extra });
      assert.notStrictEqual(api.sessions.get("design")?.displayHint, "claude-design");
      assert.notStrictEqual(api.getCurrentSvg(), "pingpet-heart-eyes.svg");
      api.updateSession("design", "working", "PreToolUse", claude);
      api.updateSession("design", "attention", "Stop", claude);
      assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    });
  }

  it("clears the hint on the next ordinary prompt and honors explicit null on an interruption", () => {
    startDesign();
    api.updateSession("design", "notification", "Notification", claude);
    api.updateSession("design", "thinking", "UserPromptSubmit", { ...claude, displayHint: null });
    assert.strictEqual(api.sessions.get("design").displayHint, null);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    startDesign();
    api.updateSession("design", "notification", "Notification", { ...claude, displayHint: null });
    assert.strictEqual(api.sessions.get("design").displayHint, null);
  });

  it("does not preserve a Claude turn hint for another agent", () => {
    const opts = { ...claude, agentId: "cursor-agent" };
    startDesign(opts);
    api.updateSession("design", "notification", "Notification", opts);
    assert.strictEqual(api.sessions.get("design").displayHint, null);
    api.updateSession("design", "working", "PreToolUse", opts);
    api.updateSession("design", "attention", "Stop", opts);
    assert.notStrictEqual(api.getCurrentSvg(), "pingpet-heart-eyes.svg");
  });

  it("does not let a child Stop consume the parent's design completion", () => {
    startDesign();
    api.updateSession("design", "attention", "Stop", { ...claude, subagentId: "child-design" });
    assert.notStrictEqual(api.getCurrentSvg(), "pingpet-heart-eyes.svg");
    assert.strictEqual(api.sessions.get("design").displayHint, null);
  });

  it("does not retain an ordinary per-tool visual hint across a notification", () => {
    api.updateSession("tool", "working", "PreToolUse", {
      ...claude, displayHint: "pingpet-working-building.svg",
    });
    api.updateSession("tool", "notification", "Notification", claude);
    assert.strictEqual(api.sessions.get("tool").displayHint, null);
  });
});

describe("multi-file thinking / working pools", () => {
  let api;
  let random;
  const opts = { cwd: "/tmp", editor: "cursor", agentPid: process.pid, agentId: "cursor-agent" };
  function poolTheme() {
    const theme = structuredClone(_defaultTheme);
    theme.timings.minDisplay = Object.fromEntries(
      Object.keys(theme.timings.minDisplay).map((state) => [state, 0]),
    );
    return theme;
  }

  function useRolls(...values) {
    random = mock.method(Math, "random", () => (values.length > 0 ? values.shift() : 0));
  }

  beforeEach(() => {
    mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
  });

  afterEach(() => {
    if (api) api.cleanup();
    api = null;
    mock.timers.reset();
    mock.restoreAll();
  });

  it("keeps one drawn clip while the state lasts and draws again on re-entry", () => {
    useRolls(0, 0.99, 0.99);
    api = require("../src/state")({ ...makeCtx(), theme: poolTheme() });

    api.updateSession("s1", "thinking", "UserPromptSubmit", opts);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    api.updateSession("s1", "thinking", "UserPromptSubmit", opts);
    assert.strictEqual(api.getSvgOverride("thinking"), SHIPPED_IDLE_ASSET);

    api.updateSession("s1", "working", "PreToolUse", opts);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    for (const event of ["PostToolUse", "PreToolUse", "PostToolUse"]) {
      api.updateSession("s1", "working", event, opts);
      assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    }
    assert.strictEqual(random.mock.callCount(), 0);

    api.updateSession("s1", "thinking", "UserPromptSubmit", opts);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    assert.strictEqual(random.mock.callCount(), 0);
  });

  it("draws again when the working tier changes", () => {
    useRolls(0, 0.99, 0.99);
    api = require("../src/state")({ ...makeCtx(), theme: poolTheme() });

    api.updateSession("s1", "working", "PreToolUse", opts);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    api.updateSession("s2", "working", "PreToolUse", { ...opts, cwd: "/tmp/other" });
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    api.updateSession("s2", "working", "PostToolUse", { ...opts, cwd: "/tmp/other" });
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    assert.strictEqual(random.mock.callCount(), 0);
  });

  it("forgets held picks when the theme is refreshed", () => {
    useRolls(0, 0.99);
    api = require("../src/state")({ ...makeCtx(), theme: poolTheme() });
    assert.strictEqual(api.getSvgOverride("thinking"), SHIPPED_IDLE_ASSET);
    assert.strictEqual(api.getSvgOverride("thinking"), SHIPPED_IDLE_ASSET);
    api.refreshTheme();
    assert.strictEqual(api.getSvgOverride("thinking"), SHIPPED_IDLE_ASSET);
  });

  it("never draws for single-file states and file-only tiers", () => {
    useRolls(0.99);
    const ctx = makeCtx();
    ctx.theme = structuredClone(_defaultTheme);
    ctx.theme.timings.minDisplay = Object.fromEntries(
      Object.keys(ctx.theme.timings.minDisplay).map((state) => [state, 0]),
    );
    api = require("../src/state")(ctx);
    api.updateSession("s1", "thinking", "UserPromptSubmit", opts);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    api.updateSession("s1", "working", "PreToolUse", opts);
    assert.strictEqual(api.getCurrentSvg(), SHIPPED_IDLE_ASSET);
    assert.strictEqual(random.mock.callCount(), 0);
  });
});
