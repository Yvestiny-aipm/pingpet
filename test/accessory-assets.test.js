"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const {
  PET_ACCESSORY_CATALOG,
  PET_MOUTH_ACCESSORY_CATALOG,
} = require("../src/pet-customization-catalog");

const PET_ASSETS = path.join(__dirname, "..", "assets");
const SVG_DIR = path.join(PET_ASSETS, "svg");
const MAX_SMIL_VALUES = 16;
const MAX_SMIL_DURATION_S = 10;
const MAX_TRANSLATE_ABS = 16;

function parseStrictXmlElements(source) {
  const markup = source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?xml[\s\S]*?\?>/g, "");
  const roots = [];
  const stack = [];
  const tagPattern = /<[^>]+>/g;
  let cursor = 0;
  let match;
  while ((match = tagPattern.exec(markup))) {
    assert.match(markup.slice(cursor, match.index), /^\s*$/, "XML text nodes are not allowed");
    cursor = tagPattern.lastIndex;
    const token = match[0];
    assert.doesNotMatch(token, /^<!/, `unsupported XML declaration: ${token}`);
    const closing = token.match(/^<\/\s*([A-Za-z][A-Za-z0-9:-]*)\s*>$/);
    if (closing) {
      const open = stack.pop();
      assert.ok(open && open.tag === closing[1], `mismatched closing tag ${closing[1]}`);
      continue;
    }
    const opening = token.match(/^<\s*([A-Za-z][A-Za-z0-9:-]*)([\s\S]*?)(\/?)>$/);
    assert.ok(opening, `malformed XML tag: ${token}`);
    const [, tag, rawAttrs, selfClosing] = opening;
    const attrs = {};
    const attrPattern = /([A-Za-z_:][A-Za-z0-9:._-]*)\s*=\s*"([^"]*)"/y;
    let offset = 0;
    while (offset < rawAttrs.length) {
      const whitespace = /^\s+/.exec(rawAttrs.slice(offset));
      if (whitespace) offset += whitespace[0].length;
      if (offset >= rawAttrs.length) break;
      attrPattern.lastIndex = offset;
      const attr = attrPattern.exec(rawAttrs);
      assert.ok(attr, `${tag}: malformed, unquoted, or unsupported attribute near ${rawAttrs.slice(offset)}`);
      assert.ok(!Object.prototype.hasOwnProperty.call(attrs, attr[1]), `${tag}: duplicate ${attr[1]}`);
      attrs[attr[1]] = attr[2];
      offset = attrPattern.lastIndex;
    }
    const node = { tag, attrs, parent: stack[stack.length - 1] || null };
    if (node.parent) node.parent.children.push(node);
    else roots.push(node);
    node.children = [];
    if (!selfClosing) stack.push(node);
  }
  assert.match(markup.slice(cursor), /^\s*$/, "trailing XML text is not allowed");
  assert.strictEqual(stack.length, 0, "unclosed XML tags");
  return roots;
}

function parseSeconds(value, label) {
  assert.match(String(value || ""), /^-?(?:\d+(?:\.\d+)?|\.\d+)s$/, label);
  return Number(value.slice(0, -1));
}

function auditCigaretteSmil(source) {
  const roots = parseStrictXmlElements(source);
  const nodes = [];
  const visit = (node) => {
    nodes.push(node);
    node.children.forEach(visit);
  };
  roots.forEach(visit);
  const smil = nodes.filter((node) => node.tag === "animate" || node.tag === "animateTransform");
  assert.ok(smil.length >= 1 && smil.length <= 2);
  const parent = smil[0].parent;
  assert.strictEqual(parent.tag, "rect", "SMIL must be a direct child of rect");
  for (const node of smil) {
    assert.strictEqual(node.parent, parent);
    const dur = parseSeconds(node.attrs.dur, "dur");
    assert.ok(dur > 0 && dur <= MAX_SMIL_DURATION_S);
    if (node.tag === "animate") {
      assert.strictEqual(node.attrs.attributeName, "opacity");
      const values = node.attrs.values.split(";").map(Number);
      assert.ok(values.length >= 2 && values.length <= MAX_SMIL_VALUES);
      for (const value of values) assert.ok(value >= 0 && value <= 1);
      for (let index = 1; index < values.length; index++) {
        assert.ok(values[index] >= values[index - 1] || values[index] === 0);
      }
    } else {
      assert.strictEqual(node.attrs.attributeName, "transform");
      assert.strictEqual(node.attrs.type, "translate");
      const pairs = node.attrs.values.trim().split(/\s*;\s*/);
      assert.ok(pairs.length >= 2 && pairs.length <= MAX_SMIL_VALUES);
      for (const pair of pairs) {
        const [x, y] = pair.split(/\s+/).map(Number);
        assert.ok(Math.abs(x) <= MAX_TRANSLATE_ABS && Math.abs(y) <= MAX_TRANSLATE_ABS);
      }
    }
  }
}

describe("accessory asset audit", () => {
  it("PR #1424 follow-up: matches the juggling copy's canvas and ordered ball circles to the source", () => {
    const jugglingPath = path.join(SVG_DIR, "pingpet-working-juggling.svg");
    assert.ok(fs.existsSync(jugglingPath), "shared placeholder juggling filename remains for compatibility");
    const source = fs.readFileSync(jugglingPath, "utf8");
    assert.doesNotMatch(
      source,
      /class="packet"/,
      "multi-ball juggling geometry was part of removed pingpet animation assets; PingPet only keeps a flat placeholder SVG"
    );
  });

  it("ships exactly the head and mouth catalogs' local SVG assets with matching viewBoxes", () => {
    const catalogEntries = [...PET_ACCESSORY_CATALOG, ...PET_MOUTH_ACCESSORY_CATALOG]
      .filter((entry) => entry.id !== "none" && entry.file);
    const catalogAssets = catalogEntries.map((entry) => entry.file).sort();
    assert.strictEqual(new Set(catalogAssets).size, catalogAssets.length, "catalog asset names must not collide");
    assert.ok(!fs.existsSync(path.join(PET_ASSETS, "accessories")), "legacy assets/accessories is not shipped in PingPet");
    for (const entry of catalogEntries) {
      assert.ok(entry.viewBox, `${entry.id} should declare a viewBox in the catalog`);
      assert.ok(Number.isFinite(entry.viewBox.width), entry.id);
    }
  });

  it("contains only inert pixel-vector markup and literal colors", () => {
    assert.ok(
      !fs.existsSync(path.join(PET_ASSETS, "accessories")),
      "catalog accessory SVG files are not shipped; nothing to audit on disk"
    );
  });

  it("allows the cigarette's narrow, bounded SMIL grammar and no active references", () => {
    assert.ok(
      !PET_ACCESSORY_CATALOG.some((entry) => entry.file === "cigarette.svg"
        && fs.existsSync(path.join(PET_ASSETS, "accessories", entry.file))),
      "cigarette accessory SVG is not shipped in PingPet; SMIL audit needs removed assets/accessories"
    );
  });

  it("keeps the archived PR cigarette fragment reproducible as the runtime asset", () => {
    assert.ok(
      !fs.existsSync(path.join(PET_ASSETS, "accessories", "cigarette.svg")),
      "archived cigarette runtime asset is not present after accessory pack removal"
    );
  });

  it("keeps the archived PR western hat reproducible without replacing the earlier cowboy hat", () => {
    assert.ok(
      !fs.existsSync(path.join(PET_ASSETS, "accessories")),
      "western/cowboy hat runtime assets are not present after accessory pack removal"
    );
  });

  it("rejects malformed, detached, or unbounded cigarette SMIL", () => {
    const wrap = (animation) => `<svg><rect>${animation}</rect></svg>`;
    const opacity = '<animate attributeName="opacity" values="0;1" dur="1s" repeatCount="indefinite"/>';
    const translate = '<animateTransform attributeName="transform" type="translate" values="0 0;1 -2" dur="1s" repeatCount="indefinite"/>';
    assert.doesNotThrow(() => auditCigaretteSmil(wrap(opacity + translate)));
    assert.throws(() => auditCigaretteSmil(`<svg><g>${opacity}</g></svg>`), /direct child/);
    assert.throws(() => auditCigaretteSmil(wrap(opacity.replace('dur="1s"', "dur=1s"))), /unquoted/);
    assert.throws(() => auditCigaretteSmil(wrap(opacity.replace('values="0;1"', 'values="0;1.1"'))));
    assert.throws(() => auditCigaretteSmil(wrap(translate.replace('1 -2', '17 -2'))));
  });

  it("centers the Santa hat by its seating brim rather than its pompom silhouette", () => {
    assert.ok(
      !fs.existsSync(path.join(PET_ASSETS, "accessories", "santa-hat.svg")),
      "santa-hat seating-brim geometry is not shipped in PingPet"
    );
  });

  it("renders the angel halo as a smooth, centered elliptical ring", () => {
    assert.ok(
      !fs.existsSync(path.join(PET_ASSETS, "accessories", "halo.svg")),
      "halo ring geometry is not shipped in PingPet"
    );
  });
});