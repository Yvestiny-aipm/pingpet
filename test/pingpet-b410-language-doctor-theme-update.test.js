"use strict";

/**
 * B4.10 acceptance coverage (盒上 / 静态 / 单测).
 * Language, Doctor, themes, animation/sound overrides, update entry, about,
 * settings sidebar & accent — B4.10-1 … B4.10-7.
 */

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const prefs = require("../src/prefs");
const themeLoader = require("../src/theme-loader");
const { SUPPORTED_LANGS, i18n } = require("../src/i18n");
const { OFFICIAL_PET_IDS_ORDERED, DEFAULT_PET_ID } = require("../src/pingpet-official-pets");
const doctor = require("../src/doctor");
const doctorReport = require("../src/doctor-report");
const themeOverrides = require("../src/settings-actions-theme-overrides");
const catalog = require("../src/official-theme-catalog");

const ROOT = path.join(__dirname, "..");
const SETTINGS_RENDERER = fs.readFileSync(path.join(ROOT, "src", "settings-renderer.js"), "utf8");
const SETTINGS_GENERAL = fs.readFileSync(path.join(ROOT, "src", "settings-tab-general.js"), "utf8");
const SETTINGS_CSS = fs.readFileSync(path.join(ROOT, "src", "settings.css"), "utf8");
const SETTINGS_I18N = fs.readFileSync(path.join(ROOT, "src", "settings-i18n.js"), "utf8");
const SETTINGS_AGENTS = fs.readFileSync(path.join(ROOT, "src", "settings-tab-agents.js"), "utf8");
const SETTINGS_ABOUT = fs.readFileSync(path.join(ROOT, "src", "settings-tab-about.js"), "utf8");
const SETTINGS_THEME = fs.readFileSync(path.join(ROOT, "src", "settings-tab-theme.js"), "utf8");
const DOCTOR_MODAL = fs.readFileSync(path.join(ROOT, "src", "settings-doctor-modal.js"), "utf8");
const DOCTOR_IPC = fs.readFileSync(path.join(ROOT, "src", "doctor-ipc.js"), "utf8");
const EFFECT_ROUTER = fs.readFileSync(path.join(ROOT, "src", "settings-effect-router.js"), "utf8");
const STATE_SRC = fs.readFileSync(path.join(ROOT, "src", "state.js"), "utf8");
const UPDATER_SRC = fs.readFileSync(path.join(ROOT, "src", "updater.js"), "utf8");
const PKG = require("../package.json");

describe("B4.10-1 — seven languages; settings, menus, bubbles follow lang", () => {
  it("SUPPORTED_LANGS matches product list", () => {
    assert.deepStrictEqual(SUPPORTED_LANGS, ["en", "zh", "zh-TW", "ko", "ja", "pt-BR", "es"]);
  });

  it("General settings tab wires all languages to prefs.lang", () => {
    for (const lang of SUPPORTED_LANGS) {
      assert.match(SETTINGS_GENERAL, new RegExp(`"${lang}"`));
    }
    assert.match(SETTINGS_GENERAL, /settingsAPI\.update\("lang"/);
  });

  it("lang change rebuilds tray/context menus (bubble copy uses same i18n)", () => {
    assert.match(EFFECT_ROUTER, /MENU_AFFECTING_KEYS = new Set\(\[/);
    assert.match(EFFECT_ROUTER, /"lang",/);
    assert.match(fs.readFileSync(path.join(ROOT, "src", "menu.js"), "utf8"), /createTranslator\(\(\) => ctx\.lang\)/);
    for (const lang of SUPPORTED_LANGS) {
      assert.ok(i18n[lang] && typeof i18n[lang].settings === "string", `menu/bubble strings for ${lang}`);
    }
  });
});

describe("B4.10-2 — Doctor: local entry, checks, redacted report, no upload", () => {
  it("runDoctorChecks covers local server and agent integrations", () => {
    const result = doctor.runDoctorChecks({ prefs: prefs.getDefaults(), server: null });
    assert.ok(result && Array.isArray(result.checks));
    const ids = result.checks.map((c) => c.id);
    assert.ok(ids.includes("local-server"));
    assert.ok(ids.some((id) => id.includes("agent") || id === "agent-integrations"));
  });

  it("diagnostic report formatter states local-only privacy", () => {
    const text = doctorReport.formatDiagnosticReport(
      { generatedAt: new Date().toISOString(), overall: { status: "pass", issueCount: 0 }, checks: [] },
      { version: "0.0.0-test" },
    );
    assert.match(text, /does not upload/i);
    assert.match(text, /generated locally/i);
    assert.match(DOCTOR_IPC, /doctor:get-report/);
    assert.doesNotMatch(DOCTOR_IPC, /https:\/\//);
  });

  it("Agents tab opens Doctor modal; copy report control exists", () => {
    assert.match(SETTINGS_AGENTS, /openDoctorModal/);
    assert.match(DOCTOR_MODAL, /getReport/);
    assert.match(DOCTOR_MODAL, /doctorCopyReport/);
    assert.match(SETTINGS_I18N, /doctorPrivacy:.*redacted before copying/);
  });
});

describe("B4.10-3 — PingPet themes; import/custom; no pingpet copyright shop skins; default 奶包", () => {
  it("default naibao; twelve builtins; no pingpet id", () => {
    assert.strictEqual(prefs.getDefaults().theme, "naibao");
    assert.strictEqual(DEFAULT_PET_ID, "naibao");
    themeLoader.init(path.join(ROOT, "src"), null);
    const builtins = themeLoader.discoverThemes().filter((t) => t.builtin);
    assert.strictEqual(builtins.length, 12);
    assert.deepStrictEqual(builtins.map((t) => t.id).sort(), [...OFFICIAL_PET_IDS_ORDERED].sort());
    assert.ok(!builtins.some((t) => t.id === "pingpet" || t.id === "calico" || t.id === "cloudling"));
  });

  it("theme tab keeps import zip and user theme paths", () => {
    assert.match(SETTINGS_THEME, /importUserThemeZip/);
    assert.match(SETTINGS_THEME, /handleImportUserThemeZip/);
  });

  it("official downloadable catalog is empty and not fetched from pingpet-themes", () => {
    const parsed = catalog.parseCatalogText(
      fs.readFileSync(path.join(ROOT, "src", "official-theme-catalog-snapshot.json"), "utf8"),
    );
    assert.strictEqual(parsed.ok, true);
    assert.strictEqual(parsed.catalog.themes.length, 0);
    assert.strictEqual(catalog.CATALOG_URL, "");
    assert.doesNotMatch(catalog.CATALOG_URL, /pingpet-themes/);
    const themesRoot = path.join(ROOT, "themes");
    for (const name of ["hash-sage", "whale-chan", "pingpet", "calico", "cloudling"]) {
      assert.ok(!fs.existsSync(path.join(themesRoot, name)), `no bundled pingpet official theme dir ${name}`);
    }
  });
});

describe("B4.10-4 — disable disturbance animations; replace sounds (without upstream copyrighted defaults)", () => {
  it("oneshot disable skips visuals in state machine while events still flow", () => {
    assert.match(STATE_SRC, /isOneshotDisabled\(state\)/);
    assert.match(STATE_SRC, /skip visual \+ sound/);
    assert.match(fs.readFileSync(path.join(ROOT, "src", "main.js"), "utf8"), /isOneshotDisabled:/);
  });

  it("themeOverrides supports per-state disabled and custom sound files", () => {
    assert.ok(themeOverrides.ONESHOT_OVERRIDE_STATES.has("notification"));
    assert.strictEqual(typeof themeOverrides.setSoundOverride, "function");
    const snap = { ...prefs.getDefaults(), themeOverrides: {} };
    const disabled = themeOverrides.setThemeOverrideDisabled(
      { themeId: "naibao", stateKey: "notification", disabled: true },
      { snapshot: snap },
    );
    assert.strictEqual(disabled.status, "ok");
    assert.strictEqual(
      disabled.commit.themeOverrides.naibao.states.notification.disabled,
      true,
    );
  });

  it("bundled sounds documented; freesound source retained for tests", () => {
    const license = fs.readFileSync(path.join(ROOT, "assets", "LICENSE"), "utf8");
    assert.match(license, /freesound-510287/);
    assert.ok(fs.existsSync(path.join(ROOT, "assets", "source", "freesound-510287", "deletraz-notification-hq.mp3")));
    assert.match(SETTINGS_I18N, /sidebarAnimOverrides/);
  });
});

describe("B4.10-5 — update check uses PingPet GitHub releases, not upstream releases", () => {
  it("updater points at Yvestiny-aipm/pingpet with its own electron release feed", () => {
    assert.match(UPDATER_SRC, /RELEASES_LATEST_URL = "https:\/\/github\.com\/Yvestiny-aipm\/pingpet\/releases\/latest"/);
    assert.match(UPDATER_SRC, /Yvestiny-aipm\/pingpet\/releases\/latest/);
    assert.doesNotMatch(UPDATER_SRC, /rullerzhou-afk/);
    assert.deepStrictEqual(PKG.build && PKG.build.publish, [{
      provider: "github",
      owner: "Yvestiny-aipm",
      repo: "pingpet",
    }]);
    assert.match(UPDATER_SRC, /if \(repoRoot && !manual\) return gitCheckForUpdates/);
  });

  it("theme tab hides official store when catalog fetch is disabled", () => {
    assert.match(SETTINGS_THEME, /officialThemeCatalogDisabled/);
    assert.match(SETTINGS_THEME, /officialThemeCatalogStatus === "disabled"/);
  });
});

describe("B4.10-6 — about: version, confirmed cleanup, no crab subtitle", () => {
  it("about tab shows version and requires confirm before cleanupIntegrations", () => {
    assert.match(SETTINGS_ABOUT, /aboutVersionLabel/);
    assert.match(SETTINGS_ABOUT, /showSettingsConfirmModal/);
    assert.match(SETTINGS_ABOUT, /aboutCleanupConfirmTitle/);
    assert.match(SETTINGS_ABOUT, /cleanupIntegrations/);
    assert.doesNotMatch(SETTINGS_I18N, /陪你写代码的像素螃蟹/);
    assert.match(SETTINGS_I18N, /aboutSubtitle:\s*""/);
    assert.match(SETTINGS_ABOUT, /about-crab-wrap/);
  });
});

describe("B4.10-7 — settings sidebar partitions and accent colors", () => {
  const expectedGroups = {
    desktop: ["pet", "theme", "animOverrides", "notifications", "sessions"],
    capabilities: ["agents", "permissions", "remote-ssh", "recap"],
    app: ["general", "shortcuts", "about"],
  };

  it("sidebar keeps all 12 tabs in the PingPet desktop / capabilities / app groups", () => {
    const block = SETTINGS_RENDERER.match(/const SIDEBAR_TABS = \[([\s\S]*?)\];/)?.[1] || "";
    const entries = [...block.matchAll(/id:\s*"([^"]+)"[^}]*group:\s*"([^"]+)"/g)]
      .map((m) => ({ id: m[1], group: m[2] }));
    assert.strictEqual(entries.length, 12);
    assert.deepStrictEqual(entries.map((entry) => entry.id), Object.values(expectedGroups).flat());
    for (const [group, ids] of Object.entries(expectedGroups)) {
      assert.deepStrictEqual(entries.filter((entry) => entry.group === group).map((entry) => entry.id), ids);
    }
    assert.match(SETTINGS_RENDERER, /desktop: "sidebarGroupDesktop"/);
    assert.match(SETTINGS_RENDERER, /capabilities: "sidebarGroupCapabilities"/);
    assert.match(SETTINGS_RENDERER, /app: "sidebarGroupApp"/);
  });

  it("light sky-blue and dark purple accents (D-031)", () => {
    assert.match(SETTINGS_CSS, /--accent: #0a84ff/);
    assert.match(SETTINGS_CSS, /--accent: #8b5cf6/);
  });
});

describe("B4.10-8 — regression guard", () => {
  it("package name remains desktop-pet-mvp", () => {
    assert.strictEqual(PKG.name, "desktop-pet-mvp");
  });
});
