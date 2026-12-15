"use strict";

/** PingPet built-in official pet theme ids (order fixed for product / R2). */
const OFFICIAL_PET_IDS_ORDERED = Object.freeze([
  "dafeiyu",
  "gpt",
  "grok",
  "gemini",
  "kimi",
  "qianwen",
  "seed",
  "naibao",
  "claude",
  "mimo",
  "zhipu",
  "llama",
]);

const OFFICIAL_PET_DISPLAY_NAMES = Object.freeze({
  dafeiyu: "大肥鱼",
  gpt: "GPT",
  grok: "Grok",
  gemini: "Gemini",
  kimi: "kimi",
  qianwen: "千问",
  seed: "seed",
  naibao: "奶包",
  claude: "Claude",
  mimo: "mimo",
  zhipu: "智谱",
  llama: "llama",
});

const OFFICIAL_PET_IDS = new Set(OFFICIAL_PET_IDS_ORDERED);

const DEFAULT_PET_ID = "naibao";

/** Default pingpet-base / PingPet built-in theme when prefs or loader need a fallback. */
const DEFAULT_BUILTIN_THEME_ID = DEFAULT_PET_ID;

function isOfficialPetId(id) {
  return typeof id === "string" && OFFICIAL_PET_IDS.has(id);
}

function normalizeOfficialPetId(id) {
  return isOfficialPetId(id) ? id : DEFAULT_PET_ID;
}

module.exports = {
  OFFICIAL_PET_IDS_ORDERED,
  OFFICIAL_PET_DISPLAY_NAMES,
  OFFICIAL_PET_IDS,
  DEFAULT_PET_ID,
  DEFAULT_BUILTIN_THEME_ID,
  isOfficialPetId,
  normalizeOfficialPetId,
};