"use strict";

// PingPet B1: one-shot migration from legacy electron-store `config.json`
// (PingPet 0.6.x / feat/pingpet-port-b01) into pingpet `pingpet-prefs.json`.
//
// B2: apply deferred `selectedPetId` → prefs.theme for users who already ran B1.
//
// Same Electron userData dir (`desktop-pet-mvp`) is shared because package.json
// name is kept. Formats differ, so we map overlapping keys explicitly, backup
// first, and leave `config.json` in place for rollback.

const fs = require("fs");
const path = require("path");
const {
  DEFAULT_PET_ID,
  DEFAULT_BUILTIN_THEME_ID,
  isOfficialPetId,
  normalizeOfficialPetId,
} = require("./pingpet-official-pets");

const MARKER_NAME = "pingpet-b1-migration.json";
const B2_MARKER_NAME = "pingpet-b2-pets.json";
const LEGACY_CONFIG_NAME = "config.json";
const PREFS_NAME = "pingpet-prefs.json";
const BACKUP_ROOT_NAME = "migration-backups";

/** Old PingPet agentHooks ids → pingpet prefs agents keys */
const AGENT_HOOK_MAP = Object.freeze({
  "claude-code": "claude-code",
  codex: "codex",
  "cursor-agent": "cursor-agent",
  "grok-build": "grok-build",
});

function markerPath(userDataDir) {
  return path.join(userDataDir, MARKER_NAME);
}

function b2MarkerPath(userDataDir) {
  return path.join(userDataDir, B2_MARKER_NAME);
}

function legacyConfigPath(userDataDir) {
  return path.join(userDataDir, LEGACY_CONFIG_NAME);
}

function prefsPath(userDataDir) {
  return path.join(userDataDir, PREFS_NAME);
}

function readJsonIfExists(fsImpl, filePath) {
  try {
    const text = fsImpl.readFileSync(filePath, "utf8");
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    if (error && error.code === "ENOENT") return { ok: false, missing: true };
    return { ok: false, error };
  }
}

function writeJsonAtomic(fsImpl, filePath, value) {
  fsImpl.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fsImpl.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8" });
  fsImpl.renameSync(tmp, filePath);
}

/**
 * Whether B2 should set prefs.theme from a legacy/marker selectedPetId.
 * Keeps user-chosen official skins and non-placeholder custom themes.
 */
function shouldApplySelectedPetTheme(currentTheme) {
  if (!currentTheme || currentTheme === "pingpet") return true;
  if (isOfficialPetId(currentTheme)) return false;
  return false;
}

function resolveThemeAppearanceForPet(themeMode, petThemeId) {
  if (themeMode !== "light" && themeMode !== "dark") return null;
  return { [petThemeId]: themeMode };
}

function remapThemeAppearanceKey(themeAppearance, fromId, toId) {
  if (!themeAppearance || typeof themeAppearance !== "object" || Array.isArray(themeAppearance)) {
    return themeAppearance;
  }
  if (!(fromId in themeAppearance)) return themeAppearance;
  const next = { ...themeAppearance };
  const mode = next[fromId];
  delete next[fromId];
  if ((mode === "light" || mode === "dark") && !(toId in next)) {
    next[toId] = mode;
  }
  return next;
}

/**
 * Pure mapper: legacy config.json object → patch for pingpet prefs snapshot.
 * Does not read/write disk. Unknown / unmappable fields are listed, not applied.
 */
function mapLegacyConfigToPrefsPatch(legacy, options = {}) {
  if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) {
    return {
      patch: null,
      applied: [],
      deferred: ["legacy root is not an object"],
      selectedPetId: null,
      themeMode: null,
    };
  }

  const patch = {};
  const applied = [];
  const deferred = [];
  const fallbackThemeId =
    typeof options.currentThemeId === "string" && options.currentThemeId
      ? options.currentThemeId
      : DEFAULT_BUILTIN_THEME_ID;

  if (
    legacy.petPosition
    && typeof legacy.petPosition === "object"
    && Number.isFinite(legacy.petPosition.x)
    && Number.isFinite(legacy.petPosition.y)
  ) {
    patch.x = Math.round(legacy.petPosition.x);
    patch.y = Math.round(legacy.petPosition.y);
    patch.positionSaved = true;
    applied.push("petPosition→x/y/positionSaved");
  }

  if (typeof legacy.bubblesEnabled === "boolean") {
    patch.hideBubbles = !legacy.bubblesEnabled;
    applied.push("bubblesEnabled→hideBubbles");
  }

  if (typeof legacy.petScale === "number" && Number.isFinite(legacy.petScale)) {
    // Best-effort: pingpet default P:9 ≈ PingPet scale 1.0.
    const ratio = Math.max(1, Math.min(75, Math.round(9 * legacy.petScale)));
    patch.size = `P:${ratio}`;
    applied.push(`petScale(${legacy.petScale})→size(P:${ratio})`);
  }

  if (typeof legacy.agentCompletionSoundEnabled === "boolean") {
    patch.soundMuted = !legacy.agentCompletionSoundEnabled;
    applied.push("agentCompletionSoundEnabled→soundMuted");
  }

  const themeMode = legacy.theme === "light" || legacy.theme === "dark" ? legacy.theme : null;

  const rawSelectedPetId =
    typeof legacy.selectedPetId === "string" && legacy.selectedPetId
      ? legacy.selectedPetId
      : null;
  const resolvedPetId = rawSelectedPetId
    ? normalizeOfficialPetId(rawSelectedPetId)
    : null;
  if (rawSelectedPetId && !isOfficialPetId(rawSelectedPetId)) {
    deferred.push(
      `selectedPetId=${rawSelectedPetId} (unknown id → ${resolvedPetId} for theme)`
    );
  }

  if (resolvedPetId && shouldApplySelectedPetTheme(fallbackThemeId)) {
    patch.theme = resolvedPetId;
    applied.push(`selectedPetId→theme(${resolvedPetId})`);
  } else if (resolvedPetId) {
    deferred.push(`selectedPetId=${resolvedPetId} (current theme kept: ${fallbackThemeId})`);
  }

  if (themeMode) {
    const appearanceThemeId =
      patch.theme
      || resolvedPetId
      || (isOfficialPetId(fallbackThemeId) ? fallbackThemeId : DEFAULT_PET_ID);
    patch.themeAppearance = resolveThemeAppearanceForPet(themeMode, appearanceThemeId);
    applied.push(`theme(${themeMode})→themeAppearance[${appearanceThemeId}]`);
  } else if (legacy.theme != null) {
    deferred.push(`theme=${JSON.stringify(legacy.theme)} (not light/dark)`);
  }

  if (legacy.agentHooks && typeof legacy.agentHooks === "object" && !Array.isArray(legacy.agentHooks)) {
    patch._agentHooks = legacy.agentHooks;
    applied.push("agentHooks→agents.*.integrationInstalled/enabled");
  }

  return {
    patch,
    applied,
    deferred,
    selectedPetId: rawSelectedPetId,
    themeMode,
  };
}

function applyAgentHooksToAgents(agents, agentHooks) {
  const base =
    agents && typeof agents === "object" && !Array.isArray(agents)
      ? { ...agents }
      : {};
  for (const [hookId, pingpetId] of Object.entries(AGENT_HOOK_MAP)) {
    const entry = agentHooks[hookId];
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.enabled !== "boolean") continue;
    const prev =
      base[pingpetId] && typeof base[pingpetId] === "object" && !Array.isArray(base[pingpetId])
        ? { ...base[pingpetId] }
        : {};
    prev.integrationInstalled = entry.enabled;
    prev.enabled = entry.enabled;
    base[pingpetId] = prev;
  }
  return base;
}

function mergePatchIntoSnapshot(snapshot, mapped) {
  const next = { ...snapshot };
  const { patch } = mapped;
  if (!patch) return next;

  for (const [key, value] of Object.entries(patch)) {
    if (key === "_agentHooks") continue;
    if (key === "themeAppearance") {
      next.themeAppearance = {
        ...(next.themeAppearance && typeof next.themeAppearance === "object"
          ? next.themeAppearance
          : {}),
        ...value,
      };
      continue;
    }
    next[key] = value;
  }

  if (patch._agentHooks) {
    next.agents = applyAgentHooksToAgents(next.agents, patch._agentHooks);
  }
  return next;
}

function copyFileIfExists(fsImpl, src, dest) {
  try {
    fsImpl.copyFileSync(src, dest);
    return true;
  } catch (error) {
    if (error && error.code === "ENOENT") return false;
    throw error;
  }
}

function readSelectedPetIdFromSources(fsImpl, userDataDir) {
  const legacyRead = readJsonIfExists(fsImpl, legacyConfigPath(userDataDir));
  if (legacyRead.ok && legacyRead.value && typeof legacyRead.value.selectedPetId === "string") {
    return legacyRead.value.selectedPetId;
  }
  const b1 = readJsonIfExists(fsImpl, markerPath(userDataDir));
  if (b1.ok && b1.value && typeof b1.value.selectedPetId === "string") {
    return b1.value.selectedPetId;
  }
  return null;
}

/**
 * B2: one-shot apply of deferred selectedPetId → prefs.theme for users who
 * already completed B1 while theme was still the pingpet placeholder default.
 */
function runPingPetB2PetThemeMigration(options = {}) {
  const fsImpl = options.fs || fs;
  const prefsModule = options.prefsModule;
  const userDataDir = options.userDataDir;
  const now = typeof options.now === "function" ? options.now : Date.now;
  const log =
    typeof options.log === "function"
      ? options.log
      : (msg) => {
          try {
            console.log(msg);
          } catch {}
        };

  if (typeof userDataDir !== "string" || !userDataDir) {
    return { status: "error", detail: { reason: "userDataDir required" } };
  }
  if (!prefsModule || typeof prefsModule.getDefaults !== "function" || typeof prefsModule.validate !== "function") {
    return { status: "error", detail: { reason: "prefsModule with getDefaults/validate required" } };
  }

  const b2File = b2MarkerPath(userDataDir);
  const existingB2 = readJsonIfExists(fsImpl, b2File);
  if (existingB2.ok && existingB2.value && existingB2.value.status) {
    return { status: "skipped", detail: { reason: "b2-already-applied", marker: existingB2.value } };
  }

  const prefsFile = prefsPath(userDataDir);
  const prefsRead = readJsonIfExists(fsImpl, prefsFile);
  const baseline =
    prefsRead.ok && prefsRead.value && typeof prefsRead.value === "object"
      ? prefsModule.validate({ ...prefsModule.getDefaults(), ...prefsRead.value })
      : prefsModule.getDefaults();

  const rawSelected = readSelectedPetIdFromSources(fsImpl, userDataDir);
  const targetTheme = normalizeOfficialPetId(rawSelected || DEFAULT_PET_ID);

  if (!shouldApplySelectedPetTheme(baseline.theme)) {
    const marker = {
      version: 1,
      status: "skipped-user-theme",
      at: new Date(now()).toISOString(),
      currentTheme: baseline.theme,
      selectedPetId: rawSelected,
      note: "User already on a non-placeholder theme; theme left unchanged.",
    };
    writeJsonAtomic(fsImpl, b2File, marker);
    return { status: "skipped", detail: marker };
  }

  const next = { ...baseline, theme: targetTheme };
  if (baseline.themeAppearance && typeof baseline.themeAppearance === "object") {
    next.themeAppearance = remapThemeAppearanceKey(baseline.themeAppearance, "pingpet", targetTheme);
  }

  const validated = prefsModule.validate(next);
  if (validated.theme === baseline.theme) {
    const marker = {
      version: 1,
      status: "skipped-unchanged",
      at: new Date(now()).toISOString(),
      theme: baseline.theme,
    };
    writeJsonAtomic(fsImpl, b2File, marker);
    return { status: "skipped", detail: marker };
  }

  try {
    if (typeof prefsModule.save === "function") {
      prefsModule.save(prefsFile, validated);
    } else {
      writeJsonAtomic(fsImpl, prefsFile, validated);
    }
    const marker = {
      version: 1,
      status: "applied",
      at: new Date(now()).toISOString(),
      previousTheme: baseline.theme,
      theme: validated.theme,
      selectedPetId: rawSelected,
      normalizedFrom: rawSelected && !isOfficialPetId(rawSelected) ? targetTheme : undefined,
    };
    writeJsonAtomic(fsImpl, b2File, marker);
    log(`PingPet B2: applied legacy selectedPetId → theme ${validated.theme}`);
    return { status: "applied", detail: marker };
  } catch (error) {
    return {
      status: "error",
      detail: { reason: "write-failed", message: String(error && error.message) },
    };
  }
}

/**
 * Run once per userData dir. Safe to call every launch.
 * @returns {{ status: string, detail?: object }}
 */
function runPingPetLegacyMigration(options = {}) {
  const fsImpl = options.fs || fs;
  const prefsModule = options.prefsModule;
  const userDataDir = options.userDataDir;
  const now = typeof options.now === "function" ? options.now : Date.now;
  const log =
    typeof options.log === "function"
      ? options.log
      : (msg) => {
          try {
            console.log(msg);
          } catch {}
        };

  if (typeof userDataDir !== "string" || !userDataDir) {
    return { status: "error", detail: { reason: "userDataDir required" } };
  }
  if (!prefsModule || typeof prefsModule.getDefaults !== "function" || typeof prefsModule.validate !== "function") {
    return { status: "error", detail: { reason: "prefsModule with getDefaults/validate required" } };
  }

  const markerFile = markerPath(userDataDir);
  const existingMarker = readJsonIfExists(fsImpl, markerFile);
  if (existingMarker.ok && existingMarker.value && existingMarker.value.status) {
    return { status: "skipped", detail: { reason: "already-migrated", marker: existingMarker.value } };
  }

  const legacyFile = legacyConfigPath(userDataDir);
  const legacyRead = readJsonIfExists(fsImpl, legacyFile);
  if (legacyRead.missing) {
    const marker = {
      version: 1,
      status: "skipped-no-legacy",
      at: new Date(now()).toISOString(),
      note: "No config.json; fresh install or already pingpet-only.",
    };
    writeJsonAtomic(fsImpl, markerFile, marker);
    return { status: "skipped", detail: marker };
  }
  if (!legacyRead.ok) {
    return {
      status: "error",
      detail: { reason: "legacy-unreadable", message: String(legacyRead.error && legacyRead.error.message) },
    };
  }

  const prefsFile = prefsPath(userDataDir);
  const prefsRead = readJsonIfExists(fsImpl, prefsFile);
  if (prefsRead.error && !prefsRead.missing) {
    return {
      status: "error",
      detail: { reason: "prefs-unreadable", message: String(prefsRead.error && prefsRead.error.message) },
    };
  }

  const stamp = new Date(now()).toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(userDataDir, BACKUP_ROOT_NAME, `b1-${stamp}`);
  fsImpl.mkdirSync(backupDir, { recursive: true });

  const backedUp = {
    configJson: copyFileIfExists(fsImpl, legacyFile, path.join(backupDir, LEGACY_CONFIG_NAME)),
    pingpetPrefs: copyFileIfExists(fsImpl, prefsFile, path.join(backupDir, PREFS_NAME)),
  };

  const baseline =
    prefsRead.ok && prefsRead.value && typeof prefsRead.value === "object"
      ? prefsModule.validate({ ...prefsModule.getDefaults(), ...prefsRead.value })
      : prefsModule.getDefaults();

  const mapped = mapLegacyConfigToPrefsPatch(legacyRead.value, {
    currentThemeId: typeof baseline.theme === "string" && baseline.theme ? baseline.theme : DEFAULT_BUILTIN_THEME_ID,
  });
  const merged = mergePatchIntoSnapshot(baseline, mapped);
  const validated = prefsModule.validate(merged);

  let wrotePrefs = false;
  try {
    // Prefer prefs.save when available (same formatting / light validate).
    if (typeof prefsModule.save === "function") {
      prefsModule.save(prefsFile, validated);
    } else {
      writeJsonAtomic(fsImpl, prefsFile, validated);
    }
    wrotePrefs = true;

    const marker = {
      version: 1,
      status: "migrated",
      at: new Date(now()).toISOString(),
      backupDir,
      backedUp,
      applied: mapped.applied,
      deferred: mapped.deferred,
      selectedPetId: mapped.selectedPetId,
      legacyPath: legacyFile,
      prefsPath: prefsFile,
      note: "config.json kept in place. Delete marker + restore backupDir files to roll back.",
    };
    writeJsonAtomic(fsImpl, markerFile, marker);
    log(`PingPet B1: migrated legacy config.json → pingpet-prefs.json (backup: ${backupDir})`);
    return { status: "migrated", detail: marker };
  } catch (error) {
    // Best-effort restore of prefs from backup if we overwrote.
    if (wrotePrefs && backedUp.pingpetPrefs) {
      try {
        fsImpl.copyFileSync(path.join(backupDir, PREFS_NAME), prefsFile);
      } catch {}
    } else if (wrotePrefs && !backedUp.pingpetPrefs) {
      try {
        fsImpl.unlinkSync(prefsFile);
      } catch {}
    }
    return {
      status: "error",
      detail: {
        reason: "write-failed",
        message: String(error && error.message),
        backupDir,
        backedUp,
      },
    };
  }
}

module.exports = {
  AGENT_HOOK_MAP,
  MARKER_NAME,
  B2_MARKER_NAME,
  LEGACY_CONFIG_NAME,
  PREFS_NAME,
  BACKUP_ROOT_NAME,
  markerPath,
  b2MarkerPath,
  legacyConfigPath,
  prefsPath,
  shouldApplySelectedPetTheme,
  normalizeOfficialPetId,
  mapLegacyConfigToPrefsPatch,
  applyAgentHooksToAgents,
  mergePatchIntoSnapshot,
  runPingPetLegacyMigration,
  runPingPetB2PetThemeMigration,
};