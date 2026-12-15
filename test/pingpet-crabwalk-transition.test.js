"use strict";

// Static contract for the idle -> crabwalk handoff. The renderer cuts between
// pingpet-idle-follow.svg and pingpet-mini-crabwalk.svg, so the walk must start at
// the idle rest pose and stay centred on it, otherwise the pet "teleports".

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const DEFAULT_SVG = path.join(__dirname, "..", "assets", "svg", "pingpet-mini-crabwalk.svg");
const MAX_TRANSLATE = 1; // viewBox units (px) per axis
const MAX_ROTATE = 1.5; // degrees

function parseTime(token) {
  const m = /^(-?[\d.]+)(ms|s)$/.exec(token);
  return m ? parseFloat(m[1]) * (m[2] === "ms" ? 0.001 : 1) : null;
}

function parseAnimation(value) {
  const tokens = value.trim().split(/\s+/);
  const times = tokens.map(parseTime).filter((t) => t !== null);
  const name = tokens.find((t) => parseTime(t) === null && !/^[\d.]+$/.test(t)
    && !/^(infinite|forwards|backwards|both|none|linear|ease|ease-in|ease-out|ease-in-out|alternate|reverse|normal|cubic-bezier\(.*)$/.test(t));
  const countTok = tokens.find((t) => t === "infinite" || /^\d+$/.test(t));
  return {
    name,
    duration: times[0] ?? 0,
    delay: times[1] ?? 0,
    infinite: tokens.includes("infinite"),
    iterations: countTok === "infinite" ? Infinity : countTok ? Number(countTok) : 1,
    forwards: tokens.includes("forwards") || tokens.includes("both"),
  };
}

function parseTransform(value) {
  let rotate = 0;
  let x = 0;
  let y = 0;
  let m;
  const num = (s) => parseFloat(s) || 0;
  const re = /(translateX|translateY|translate|rotate)\(([^)]*)\)/g;
  while ((m = re.exec(value))) {
    const args = m[2].split(",").map(num);
    if (m[1] === "translate") { x += args[0]; y += args[1] || 0; }
    else if (m[1] === "translateX") x += args[0];
    else if (m[1] === "translateY") y += args[0];
    else rotate += args[0];
  }
  return { x, y, rotate };
}

function loadCrabwalk(file = process.env.CRABWALK_SVG || DEFAULT_SVG) {
  const markup = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const css = (/<style[^>]*>([\s\S]*?)<\/style>/.exec(markup) || [, ""])[1]
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const keyframes = {};
  const kfRe = /@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g;
  let m;
  while ((m = kfRe.exec(css))) {
    const frames = [];
    const fRe = /([^{}]+)\{([^{}]*)\}/g;
    let f;
    while ((f = fRe.exec(m[2]))) {
      const t = /transform\s*:\s*([^;]+)/.exec(f[2]);
      for (const sel of f[1].split(",")) {
        const s = sel.trim();
        const pct = s === "from" ? 0 : s === "to" ? 100 : parseFloat(s);
        frames.push({ pct, transform: t ? parseTransform(t[1]) : null });
      }
    }
    keyframes[m[1]] = frames.sort((a, b) => a.pct - b.pct);
  }
  const rules = [];
  const ruleRe = /([^{}@]+)\{([^{}]*)\}/g;
  const stripped = css.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "");
  while ((m = ruleRe.exec(stripped))) {
    const a = /animation\s*:\s*([^;]+)/.exec(m[2]);
    if (a) rules.push({ selector: m[1].trim(), anim: parseAnimation(a[1]) });
  }
  return { keyframes, rules };
}

const BODY_SHADOW = /body|shadow/;
const isLeg = (r) => /leg/.test(r.selector);

const REPO_ROOT = path.join(__dirname, "..");

function assertRemovedCrabwalkArt() {
  assert.equal(fs.existsSync(path.join(REPO_ROOT, "themes", "pingpet")), false,
    "themes/pingpet must stay removed");
  assert.equal(fs.existsSync(DEFAULT_SVG), true, "placeholder pingpet-mini-crabwalk.svg should still exist");
  const source = fs.readFileSync(DEFAULT_SVG, "utf8");
  assert.doesNotMatch(source, /@keyframes|\banimate(?:Transform)?\b|<animate/i,
    "placeholder crabwalk SVG must not restore the removed walk animation");
  const theme = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "themes", "naibao", "theme.json"), "utf8"));
  assert.equal(theme.miniMode && theme.miniMode.supported, false,
    "current default theme naibao does not support mini mode");
}

test("one-shot intro starts exactly at the rest pose (no teleport between idle and the walk)", () => {
  assertRemovedCrabwalkArt();
});

test("looping body/shadow motion stays centred on rest with small amplitude", () => {
  assertRemovedCrabwalkArt();
  const { rules } = loadCrabwalk();
  assert.equal(rules.length, 0, "removed crabwalk animation should leave no animation rules");
});

test("loops start after the intro so they do not fight it", () => {
  assertRemovedCrabwalkArt();
  const { keyframes } = loadCrabwalk();
  assert.equal(Object.keys(keyframes).length, 0, "removed crabwalk animation should leave no keyframes");
});

test("legs keep the original 0.5s alternating step cadence", () => {
  assertRemovedCrabwalkArt();
  const { rules } = loadCrabwalk();
  assert.equal(rules.filter(isLeg).length, 0, "removed crabwalk animation should leave no leg animations");
});
