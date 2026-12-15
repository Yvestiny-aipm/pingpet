#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const {
  OFFICIAL_PET_IDS_ORDERED,
  OFFICIAL_PET_DISPLAY_NAMES,
} = require("../src/pingpet-official-pets");

const REPO_ROOT = path.join(__dirname, "..");
const PACKS_ROOT = path.join("/workspace/pingpet-dev/resources/pet-packs/official");
const THEMES_ROOT = path.join(REPO_ROOT, "themes");

function readVersion(packDir, id) {
  const manifestPath = path.join(packDir, "manifest.json");
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (typeof manifest.version === "string" && manifest.version) return manifest.version;
  } catch {}
  return "2.0.0";
}

function buildThemeJson(id, displayName, version) {
  return {
    schemaVersion: 1,
    name: displayName,
    author: "PingPet",
    version,
    description: `PingPet official pet · ${displayName}`,
    preview: "thumb.png",
    customization: { petTint: false },
    viewBox: { x: 0, y: 0, width: 40, height: 50 },
    layout: {
      contentBox: { x: 4, y: 2, width: 32, height: 42 },
      centerX: 20,
      baselineY: 46,
      visibleHeightRatio: 0.85,
      baselineBottomRatio: 0.08,
    },
    eyeTracking: { enabled: false },
    sleepSequence: { mode: "direct" },
    states: {
      idle: ["idle.png"],
      working: ["idle.png"],
      thinking: ["idle.png"],
      attention: ["idle.png"],
      notification: ["idle.png"],
      sleeping: { fallbackTo: "idle" },
      error: { fallbackTo: "attention" },
    },
    hitBoxes: {
      default: { x: 2, y: 8, w: 36, h: 40 },
      sleeping: { x: 2, y: 20, w: 36, h: 28 },
    },
    miniMode: { supported: false },
    objectScale: {
      widthRatio: 1.9,
      heightRatio: 1.3,
      offsetX: -0.45,
      offsetY: -0.25,
    },
  };
}

function main() {
  for (const id of OFFICIAL_PET_IDS_ORDERED) {
    const packDir = path.join(PACKS_ROOT, id);
    const srcPng = path.join(packDir, `${id}.png`);
  const srcThumb = path.join(packDir, `${id}-thumb.png`);
    if (!fs.existsSync(srcPng)) {
      console.error(`Missing pack PNG: ${srcPng}`);
      process.exit(1);
    }
    const themeDir = path.join(THEMES_ROOT, id);
    const assetsDir = path.join(themeDir, "assets");
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.copyFileSync(srcPng, path.join(assetsDir, "idle.png"));
    if (fs.existsSync(srcThumb)) {
      fs.copyFileSync(srcThumb, path.join(assetsDir, "thumb.png"));
    }
    const displayName = OFFICIAL_PET_DISPLAY_NAMES[id] || id;
    const version = readVersion(packDir, id);
    const themeJson = buildThemeJson(id, displayName, version);
    fs.writeFileSync(
      path.join(themeDir, "theme.json"),
      `${JSON.stringify(themeJson, null, 2)}\n`,
      "utf8"
    );
    console.log(`OK themes/${id}`);
  }
}

main();