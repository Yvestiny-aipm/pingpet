const { describe, it } = require("node:test");
const assert = require("node:assert");
const path = require("path");

const themeLoader = require("../src/theme-loader");
const hitGeometry = require("../src/hit-geometry");
const {
  getThemeMarginBox,
  computeThemeAnchorRect,
  collectThemeEnvelopeFiles,
  computeStableVisibleContentMargins,
  getLooseDragMargins,
  getRestClampMargins,
} = require("../src/visible-margins");

themeLoader.init(path.join(__dirname, "..", "src"));
const {
  loadPingPetFixtureTheme,
  loadCalicoFixtureTheme,
  SHIPPED_IDLE_ASSET,
} = require("./helpers/rich-theme-fixture");

describe("visible margin envelopes", () => {
  const bounds = { x: 0, y: 0, width: 280, height: 280 };

  it("uses layout.contentBox when shipped naibao has no marginBox", () => {
    const naibao = loadPingPetFixtureTheme();
    assert.strictEqual(naibao.layout.marginBox, undefined);
    assert.deepStrictEqual(getThemeMarginBox(naibao), naibao.layout.contentBox);
  });

  it("collects a non-mini envelope file set from shipped builtins", () => {
    const naibao = loadPingPetFixtureTheme();
    const files = collectThemeEnvelopeFiles(naibao);

    assert.ok(files.includes(SHIPPED_IDLE_ASSET));
    assert.ok(!files.includes("pingpet-mini-idle.svg"));
    assert.ok(!files.some((file) => file.startsWith("mini-")));
    assert.strictEqual(naibao.miniMode.supported, false);
  });

  it("uses the minimum top and bottom margins across a theme envelope", () => {
    const alternate = loadCalicoFixtureTheme();
    const files = collectThemeEnvelopeFiles(alternate);
    assert.ok(files.includes("idle.png"), "shipped claude theme envelope is idle.png");
    const expected = files.reduce((acc, file) => {
      const rect = hitGeometry.getContentRectScreen(alternate, bounds, null, file, {
        box: alternate.layout.contentBox,
      });
      if (!rect) return acc;
      return {
        top: Math.min(acc.top, Math.max(0, Math.round(rect.top - bounds.y))),
        bottom: Math.min(acc.bottom, Math.max(0, Math.round(bounds.y + bounds.height - rect.bottom))),
      };
    }, { top: Infinity, bottom: Infinity });

    const stable = computeStableVisibleContentMargins(alternate, bounds);
    assert.deepStrictEqual(stable, expected);
  });

  it("builds the update anchor from contentBox and the idle file", () => {
    const naibao = loadPingPetFixtureTheme();
    const expected = hitGeometry.getContentRectScreen(naibao, bounds, "idle", naibao.states.idle[0], {
      box: naibao.layout.contentBox,
    });

    assert.deepStrictEqual(computeThemeAnchorRect(naibao, bounds), expected);
  });

  it("prefers updateBubbleAnchorBox over layout-derived boxes when present", () => {
    const pingpet = structuredClone(loadPingPetFixtureTheme());
    pingpet.updateBubbleAnchorBox = { x: -2, y: -1, width: 12, height: 11 };

    assert.deepStrictEqual(
      computeThemeAnchorRect(pingpet, bounds),
      hitGeometry.getContentRectScreen(pingpet, bounds, "idle", pingpet.states.idle[0], {
        box: pingpet.updateBubbleAnchorBox,
      })
    );
  });

  it("keeps a stable update anchor for a second shipped built-in theme", () => {
    const alternate = loadCalicoFixtureTheme();
    const anchor = computeThemeAnchorRect(alternate, bounds);
    assert.deepStrictEqual(
      anchor,
      hitGeometry.getContentRectScreen(alternate, bounds, "idle", alternate.states.idle[0], {
        box: alternate.layout.contentBox,
      })
    );
  });

  it("returns null for the update anchor when the theme has no layout", () => {
    const theme = structuredClone(themeLoader.loadTheme("naibao"));
    delete theme.layout;
    assert.strictEqual(computeThemeAnchorRect(theme, bounds), null);
  });

  it("still returns an anchor without layout when updateBubbleAnchorBox is present", () => {
    const theme = structuredClone(themeLoader.loadTheme("naibao"));
    delete theme.layout;
    theme.updateBubbleAnchorBox = { x: 0, y: 0, width: 20, height: 10 };

    assert.deepStrictEqual(
      computeThemeAnchorRect(theme, bounds),
      hitGeometry.getContentRectScreen(theme, bounds, "idle", theme.states.idle[0], {
        box: theme.updateBubbleAnchorBox,
      })
    );
  });
});

describe("edge pinning margin policy", () => {
  it("keeps OFF drag bottom rubber band but caps total top overflow at half the window", () => {
    const margins = getLooseDragMargins({
      width: 200,
      height: 280,
      visibleMargins: { top: 100, bottom: 50 },
      allowEdgePinning: false,
    });

    assert.deepStrictEqual(margins, {
      marginX: 50,
      marginTop: 140, // capped to round(280 * 0.5)
      marginBottom: 70, // round(280 * 0.25), bottom drag OFF ignores visibleMargins.bottom
    });
  });

  it("OFF drag keeps the full 0.25h top overshoot when headroom is modest", () => {
    const margins = getLooseDragMargins({
      width: 200,
      height: 280,
      visibleMargins: { top: 40, bottom: 50 },
      allowEdgePinning: false,
    });

    assert.deepStrictEqual(margins, {
      marginX: 50,
      marginTop: 110, // 40 + round(280 * 0.25)
      marginBottom: 70,
    });
  });

  it("OFF drag stops adding extra top overshoot once rest headroom already exceeds half the window", () => {
    const margins = getLooseDragMargins({
      width: 200,
      height: 280,
      visibleMargins: { top: 170, bottom: 50 },
      allowEdgePinning: false,
    });

    assert.deepStrictEqual(margins, {
      marginX: 50,
      marginTop: 170,
      marginBottom: 70,
    });
  });

  it("ON drag uses height ratios 0.6/0.25 (Peter hitRect parity) regardless of visibleMargins", () => {
    const margins = getLooseDragMargins({
      width: 200,
      height: 280,
      visibleMargins: { top: 100, bottom: 50 }, // should be ignored when ON
      allowEdgePinning: true,
    });

    assert.deepStrictEqual(margins, {
      marginX: 50,
      marginTop: 168, // round(280 * 0.6)
      marginBottom: 70, // round(280 * 0.25)
    });
  });

  it("ON drag caps bottom slack by display inset", () => {
    const margins = getLooseDragMargins({
      width: 200,
      height: 280,
      visibleMargins: { top: 100, bottom: 50 },
      allowEdgePinning: true,
      bottomInset: 48,
    });

    assert.deepStrictEqual(margins, {
      marginX: 50,
      marginTop: 168,
      marginBottom: 48,
    });
  });

  it("OFF rest clamp keeps the visibleMargins verbatim", () => {
    assert.deepStrictEqual(
      getRestClampMargins({
        height: 280,
        visibleMargins: { top: 22, bottom: 14 },
        allowEdgePinning: false,
      }),
      { top: 22, bottom: 14 }
    );
  });

  it("ON rest clamp matches ON drag (no rubber-band bounce-back)", () => {
    const height = 280;
    const drag = getLooseDragMargins({
      width: 200,
      height,
      visibleMargins: { top: 22, bottom: 14 },
      allowEdgePinning: true,
    });
    const rest = getRestClampMargins({
      height,
      visibleMargins: { top: 22, bottom: 14 },
      allowEdgePinning: true,
    });

    assert.strictEqual(rest.top, drag.marginTop);
    assert.strictEqual(rest.bottom, drag.marginBottom);
    assert.deepStrictEqual(rest, { top: 168, bottom: 70 });
  });

  it("ON rest clamp caps bottom slack by display inset", () => {
    assert.deepStrictEqual(
      getRestClampMargins({
        height: 280,
        visibleMargins: { top: 500, bottom: 500 },
        allowEdgePinning: true,
        bottomInset: 48,
      }),
      { top: 168, bottom: 48 }
    );
  });

  it("ON cap uses the smaller of ratio and inset", () => {
    assert.deepStrictEqual(
      getRestClampMargins({
        height: 280,
        visibleMargins: { top: 500, bottom: 500 },
        allowEdgePinning: true,
        bottomInset: 120,
      }),
      { top: 168, bottom: 70 }
    );
  });

  it("ON bottom can clamp fully to zero when no physical inset is available", () => {
    const drag = getLooseDragMargins({
      width: 200,
      height: 280,
      visibleMargins: { top: 22, bottom: 14 },
      allowEdgePinning: true,
      bottomInset: 0,
    });
    const rest = getRestClampMargins({
      height: 280,
      visibleMargins: { top: 22, bottom: 14 },
      allowEdgePinning: true,
      bottomInset: 0,
    });

    assert.strictEqual(drag.marginBottom, 0);
    assert.strictEqual(rest.bottom, 0);
  });

  it("ON rest clamp ignores visibleMargins and uses height ratios", () => {
    assert.deepStrictEqual(
      getRestClampMargins({
        height: 280,
        visibleMargins: { top: 500, bottom: 500 }, // should be ignored
        allowEdgePinning: true,
      }),
      { top: 168, bottom: 70 }
    );
  });
});
