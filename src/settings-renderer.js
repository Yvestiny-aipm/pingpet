"use strict";

const core = globalThis.PingPetSettingsCore;

// Icons resolve via settings-icons.js at render time (keyed by tab id),
// not as emoji/unicode glyphs \u2014 those rendered inconsistently across
// system fonts and didn't dark-mode well.
const SIDEBAR_GROUP_LABEL_KEYS = {
  desktop: "sidebarGroupDesktop",
  capabilities: "sidebarGroupCapabilities",
  app: "sidebarGroupApp",
};
const SIDEBAR_TABS = [
  { id: "pet", labelKey: "sidebarPet", available: true, group: "desktop" },
  { id: "theme", labelKey: "sidebarTheme", available: true, group: "desktop" },
  { id: "animOverrides", labelKey: "sidebarAnimOverrides", available: true, group: "desktop" },
  { id: "notifications", labelKey: "sidebarNotifications", available: true, group: "desktop" },
  { id: "sessions", labelKey: "sidebarSessions", available: true, group: "desktop" },
  { id: "agents", labelKey: "sidebarAgents", available: true, group: "capabilities", groupStart: true },
  { id: "permissions", labelKey: "sidebarPermissions", available: true, group: "capabilities" },
  { id: "remote-ssh", labelKey: "sidebarRemoteSsh", available: true, group: "capabilities" },
  { id: "recap", labelKey: "sidebarRecap", available: true, group: "capabilities" },
  { id: "general", labelKey: "sidebarGeneral", available: true, group: "app", groupStart: true },
  { id: "shortcuts", labelKey: "sidebarShortcuts", available: true, group: "app" },
  { id: "about", labelKey: "sidebarAbout", available: true, group: "app" },
];

function getTabIcon(tabId) {
  const icons = globalThis.PingPetSettingsIcons;
  if (icons && typeof icons.getIcon === "function") return icons.getIcon(tabId);
  return "";
}

function getShellIcon(id) {
  const icons = globalThis.PingPetSettingsIcons;
  if (icons && typeof icons.getShellIcon === "function") return icons.getShellIcon(id);
  return "";
}

let sidebarTabs = null;

// Sidebar shell state that lives outside the settings snapshot.
const shellState = {
  logoUrl: "",
  appVersion: "",
  petHidden: null,
  petVisibilityBusy: false,
  pendingAppearance: null,
};
let sidebarShell = null;

function getAppearancePreference() {
  const appearance = globalThis.PingPetSettingsAppearance;
  if (!appearance) return "system";
  if (shellState.pendingAppearance) return shellState.pendingAppearance;
  const snapshot = core.state.snapshot;
  if (snapshot && typeof snapshot.settingsAppearance === "string") {
    return appearance.normalizeAppearance(snapshot.settingsAppearance);
  }
  return appearance.normalizeAppearance(window.settingsAPI && window.settingsAPI.initialAppearance);
}

let appliedAppearance = null;

function applyCurrentAppearance() {
  const appearance = globalThis.PingPetSettingsAppearance;
  const preference = getAppearancePreference();
  if (preference !== appliedAppearance && appearance && typeof appearance.applyAppearance === "function") {
    appearance.applyAppearance(document, preference);
    appliedAppearance = preference;
  }
  syncSidebarShell();
}

function chooseAppearance(value) {
  if (getAppearancePreference() === value) return;
  if (!window.settingsAPI || typeof window.settingsAPI.update !== "function") return;
  shellState.pendingAppearance = value;
  applyCurrentAppearance();
  const fail = (message) => {
    if (shellState.pendingAppearance !== value) return;
    shellState.pendingAppearance = null;
    applyCurrentAppearance();
    core.ops.showToast(core.helpers.t("toastSaveFailed") + (message || ""), { error: true });
  };
  Promise.resolve(window.settingsAPI.update("settingsAppearance", value)).then((result) => {
    if (!result || result.status !== "ok") fail(result && result.message);
  }, (err) => fail(err && err.message));
}

function togglePetVisibilityFromSidebar() {
  if (shellState.petHidden === null || shellState.petVisibilityBusy) return;
  if (!window.settingsAPI || typeof window.settingsAPI.setPetVisibility !== "function") return;
  shellState.petVisibilityBusy = true;
  syncSidebarShell();
  const done = () => {
    shellState.petVisibilityBusy = false;
    syncSidebarShell();
  };
  Promise.resolve(window.settingsAPI.setPetVisibility(shellState.petHidden)).then((result) => {
    if (result && result.status === "ok") {
      shellState.petHidden = result.hidden === true;
    } else {
      core.ops.showToast(core.helpers.t("toastSaveFailed") + ((result && result.message) || ""), { error: true });
    }
    done();
  }, (err) => {
    core.ops.showToast(core.helpers.t("toastSaveFailed") + ((err && err.message) || ""), { error: true });
    done();
  });
}

function buildSidebarBrand() {
  const brand = document.createElement("div");
  brand.className = "sidebar-brand";
  const logo = document.createElement("img");
  logo.className = "sidebar-brand-logo";
  logo.alt = "";
  logo.draggable = false;
  const name = document.createElement("strong");
  name.className = "sidebar-brand-name";
  name.textContent = "PingPet";
  brand.append(logo, name);
  return { brand, logo };
}

function insertSidebarGroupLabels(tablist) {
  let previousGroup = null;
  for (const button of Array.from(tablist.querySelectorAll("button"))) {
    const tab = SIDEBAR_TABS.find((entry) => entry.id === button.dataset.value);
    if (!tab || tab.group === previousGroup) continue;
    previousGroup = tab.group;
    const label = document.createElement("div");
    label.className = "sidebar-group-label";
    label.setAttribute("aria-hidden", "true");
    label.textContent = core.helpers.t(SIDEBAR_GROUP_LABEL_KEYS[tab.group]);
    tablist.insertBefore(label, button);
  }
}

function buildAppearanceButton(value, labelKey, iconId) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "sidebar-appearance-option";
  button.dataset.appearance = value;
  button.innerHTML =
    `<span class="sidebar-appearance-icon" aria-hidden="true">${getShellIcon(iconId)}</span>` +
    `<span>${core.helpers.escapeHtml(core.helpers.t(labelKey))}</span>`;
  button.addEventListener("click", () => chooseAppearance(value));
  return button;
}

function buildSidebarFooter() {
  const footer = document.createElement("div");
  footer.className = "sidebar-footer";

  const toggle = document.createElement("div");
  toggle.className = "sidebar-appearance-toggle";
  toggle.setAttribute("role", "group");
  toggle.setAttribute("aria-label", core.helpers.t("sidebarAppearanceLabel"));
  const lightButton = buildAppearanceButton("light", "sidebarAppearanceLight", "appearanceLight");
  const darkButton = buildAppearanceButton("dark", "sidebarAppearanceDark", "appearanceDark");
  toggle.append(lightButton, darkButton);

  const statusCard = document.createElement("button");
  statusCard.type = "button";
  statusCard.className = "sidebar-pet-status";
  const dot = document.createElement("span");
  dot.className = "sidebar-pet-status-dot";
  const copy = document.createElement("span");
  copy.className = "sidebar-pet-status-copy";
  const title = document.createElement("strong");
  const hint = document.createElement("em");
  copy.append(title, hint);
  statusCard.append(dot, copy);
  statusCard.addEventListener("click", togglePetVisibilityFromSidebar);

  footer.append(toggle, statusCard);
  return { footer, lightButton, darkButton, statusCard, dot, title, hint };
}

function syncSidebarShell() {
  if (!sidebarShell) return;
  const t = core.helpers.t;
  if (shellState.logoUrl && sidebarShell.logo.getAttribute("src") !== shellState.logoUrl) {
    sidebarShell.logo.setAttribute("src", shellState.logoUrl);
  }
  sidebarShell.logo.hidden = !shellState.logoUrl;

  const appearance = globalThis.PingPetSettingsAppearance;
  const resolved = appearance
    ? appearance.resolveAppearance(getAppearancePreference(), window)
    : "light";
  for (const button of [sidebarShell.lightButton, sidebarShell.darkButton]) {
    const active = button.dataset.appearance === resolved;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }

  const hidden = shellState.petHidden === true;
  const known = shellState.petHidden !== null;
  sidebarShell.statusCard.disabled = !known || shellState.petVisibilityBusy;
  sidebarShell.dot.classList.toggle("live", known && !hidden);
  sidebarShell.title.textContent = t(hidden ? "sidebarPetStatusHidden" : "sidebarPetStatusVisible");
  const hintText = t(hidden ? "sidebarPetStatusShowHint" : "sidebarPetStatusHideHint");
  sidebarShell.hint.textContent = shellState.appVersion ? `v${shellState.appVersion} · ${hintText}` : hintText;
}

function renderSidebar() {
  document.title = core.helpers.t("settingsWindowTitle");
  const sidebar = document.getElementById("sidebar");
  if (!sidebar) return;
  const panels = sidebarTabs?.panels;
  if (sidebarTabs) sidebarTabs.dispose();
  sidebar.innerHTML = "";
  const { brand, logo } = buildSidebarBrand();
  sidebar.appendChild(brand);
  if (
    globalThis.PingPetSettingsDoctorModal
    && typeof globalThis.PingPetSettingsDoctorModal.renderSidebarIndicator === "function"
  ) {
    globalThis.PingPetSettingsDoctorModal.renderSidebarIndicator(sidebar, core);
  }
  sidebarTabs = core.helpers.buildTabs({
    id: "settings-navigation",
    ariaLabel: core.helpers.t("settingsWindowTitle"),
    orientation: "vertical",
    className: "settings-sidebar-tabs",
    buttonClassName: "sidebar-item",
    value: core.state.activeTab,
    panels,
    options: SIDEBAR_TABS.map((tab) => ({ ...tab, value: tab.id, disabled: !tab.available })),
    onChange: (value) => core.ops.selectTab(value),
    renderLabel(item, tab) {
      item.classList.toggle("sidebar-item-group-start", tab.groupStart === true);
      // Icons come from the bundled settings-icons.js, never user input.
      item.innerHTML =
        `<span class="sidebar-item-icon" aria-hidden="true">${getTabIcon(tab.id)}</span>` +
        `<span class="sidebar-item-label">${core.helpers.escapeHtml(core.helpers.t(tab.labelKey))}</span>` +
        (tab.available ? "" : `<span class="sidebar-item-soon">${core.helpers.escapeHtml(core.helpers.t("sidebarSoon"))}</span>`);
    },
  });
  insertSidebarGroupLabels(sidebarTabs.element);
  // The footer precedes the tablist in DOM order (CSS shows it at the bottom)
  // so Tab from the active tab still lands on its panel.
  const footer = buildSidebarFooter();
  sidebar.appendChild(footer.footer);
  sidebar.appendChild(sidebarTabs.element);
  sidebarShell = { logo, ...footer };
  syncSidebarShell();
}

function renderPlaceholder(parent) {
  const div = document.createElement("div");
  div.className = "placeholder";
  div.innerHTML =
    `<div class="placeholder-icon">${getTabIcon("placeholder")}</div>` +
    `<div class="placeholder-title">${core.helpers.escapeHtml(core.helpers.t("placeholderTitle"))}</div>` +
    `<div class="placeholder-desc">${core.helpers.escapeHtml(core.helpers.t("placeholderDesc"))}</div>`;
  parent.appendChild(div);
}

function renderContent() {
  const content = document.getElementById("content");
  if (!content) return;
  core.ops.clearMountedControls();
  content.innerHTML = "";
  if (!sidebarTabs) renderSidebar();
  sidebarTabs.setValue(core.state.activeTab);
  for (const panel of sidebarTabs.panels.values()) {
    panel.innerHTML = "";
    content.appendChild(panel);
  }
  const panel = sidebarTabs.panels.get(core.state.activeTab);
  const tab = core.tabs[core.state.activeTab];
  if (tab && typeof tab.render === "function") {
    tab.render(panel, core);
  } else {
    renderPlaceholder(panel);
  }
}

core.ops.installRenderHooks({
  sidebar: renderSidebar,
  content: renderContent,
});

globalThis.PingPetSettingsTabGeneral.init(core);
globalThis.PingPetSettingsTabPet.init(core);
globalThis.PingPetSettingsTabNotifications.init(core);
globalThis.PingPetSettingsTabSessions.init(core);
globalThis.PingPetSettingsTabPermissions.init(core);
globalThis.PingPetSettingsTabAgents.init(core);
globalThis.PingPetSettingsTabTheme.init(core);
// Not a top-level tab anymore — it provides the "on / off" subtab that
// PingPetSettingsTabAnimOverrides renders. init() just wires up the core refs.
globalThis.PingPetSettingsTabAnimMap.init(core);
globalThis.PingPetSettingsTabAnimOverrides.init(core);
globalThis.PingPetSettingsTabShortcuts.init(core);
if (globalThis.PingPetSettingsTabTelegramApproval) globalThis.PingPetSettingsTabTelegramApproval.init(core);
if (globalThis.PingPetSettingsTabRecap) globalThis.PingPetSettingsTabRecap.init(core);
globalThis.PingPetSettingsTabAbout.init(core);
if (globalThis.PingPetSettingsTabRemoteSsh) globalThis.PingPetSettingsTabRemoteSsh.init(core);
if (globalThis.PingPetSettingsTabMobile) globalThis.PingPetSettingsTabMobile.init(core);

core.ops.restoreNavigationState();
if (window.settingsAPI?.companions) {
  const refresh = () => globalThis.PingPetSettingsCompanions.refresh(core);
  window.settingsAPI.onCompanionsChanged(refresh);
  void refresh();
}
function selectRequestedTab(tab) {
  if (tab === "companions") {
    core.ops.selectTab("pet", { persist: false });
    requestAnimationFrame(() => {
      const field = document.getElementById("companion-name-input");
      (field || document.querySelector(".companion-master .switch"))?.focus();
    });
    return;
  }
  if (tab === "recap" || tab === "sessions") {
    core.ops.selectTab(tab, { persist: false });
  }
}
if (window.settingsAPI && typeof window.settingsAPI.onRequestedTab === "function") {
  window.settingsAPI.onRequestedTab(selectRequestedTab);
}
if (window.settingsAPI && typeof window.settingsAPI.consumeRequestedTab === "function") {
  selectRequestedTab(window.settingsAPI.consumeRequestedTab());
}
if (typeof window.addEventListener === "function") {
  window.addEventListener("beforeunload", () => {
    core.ops.persistNavigationState();
    if (sidebarTabs) sidebarTabs.dispose();
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onChanged === "function") {
  window.settingsAPI.onChanged((payload) => {
    core.ops.applyChanges(payload);
    const changes = payload && payload.changes;
    if (changes && Object.prototype.hasOwnProperty.call(changes, "settingsAppearance")) {
      shellState.pendingAppearance = null;
    }
    applyCurrentAppearance();
  });
}

applyCurrentAppearance();
if (globalThis.PingPetSettingsAppearance) {
  globalThis.PingPetSettingsAppearance.onSystemAppearanceChange(window, () => {
    appliedAppearance = null;
    applyCurrentAppearance();
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onPetVisibilityChanged === "function") {
  window.settingsAPI.onPetVisibilityChanged((payload) => {
    if (!payload || typeof payload.hidden !== "boolean") return;
    shellState.petHidden = payload.hidden;
    syncSidebarShell();
  });
}

if (window.settingsAPI && typeof window.settingsAPI.getPetVisibility === "function") {
  Promise.resolve(window.settingsAPI.getPetVisibility()).then((result) => {
    if (shellState.petHidden === null) shellState.petHidden = !!(result && result.hidden === true);
    syncSidebarShell();
  }).catch((err) => {
    console.warn("settings: getPetVisibility failed", err);
  });
}

if (window.settingsAPI && typeof window.settingsAPI.getAboutInfo === "function") {
  Promise.resolve(window.settingsAPI.getAboutInfo()).then((info) => {
    if (!info || typeof info !== "object") return;
    shellState.logoUrl = typeof info.heroImageUrl === "string" ? info.heroImageUrl : "";
    shellState.appVersion = typeof info.version === "string" ? info.version : "";
    syncSidebarShell();
  }).catch((err) => {
    console.warn("settings: getAboutInfo for sidebar failed", err);
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onQuotaRingProvidersChanged === "function") {
  window.settingsAPI.onQuotaRingProvidersChanged((providers) => {
    const tab = core.tabs.sessions;
    if (tab && typeof tab.applyQuotaRingProviders === "function") tab.applyQuotaRingProviders(providers);
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onDeepseekBalanceStatusChanged === "function") {
  window.settingsAPI.onDeepseekBalanceStatusChanged((status) => {
    const tab = core.tabs.agents;
    if (tab && typeof tab.applyDeepseekBalanceStatus === "function") tab.applyDeepseekBalanceStatus(status);
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onAgentActivity === "function") {
  window.settingsAPI.onAgentActivity((payload) => {
    const tab = core.tabs.agents;
    if (tab && typeof tab.applyAgentActivity === "function") tab.applyAgentActivity(payload);
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onRecapChanged === "function") {
  window.settingsAPI.onRecapChanged(() => {
    const tab = core.tabs.recap;
    if (tab && typeof tab.applyDataChanged === "function") tab.applyDataChanged();
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onAnimationPreviewPosterReady === "function") {
  window.settingsAPI.onAnimationPreviewPosterReady((payload) => core.ops.applyAnimationPreviewPoster(payload));
}

if (window.settingsAPI && typeof window.settingsAPI.onShortcutRecordKey === "function") {
  window.settingsAPI.onShortcutRecordKey((payload) => core.ops.handleShortcutRecordKey(payload));
}

if (window.settingsAPI && typeof window.settingsAPI.onShortcutFailuresChanged === "function") {
  window.settingsAPI.onShortcutFailuresChanged((failures) => core.ops.applyShortcutFailures(failures));
}

if (window.settingsAPI && typeof window.settingsAPI.onRemoteApprovalStatusChanged === "function") {
  window.settingsAPI.onRemoteApprovalStatusChanged((payload) => {
    const tab = core.tabs[core.state.activeTab];
    if (tab && typeof tab.refreshRuntimeStatus === "function") {
      tab.refreshRuntimeStatus(payload);
    }
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onUpdateCheckStatus === "function") {
  window.settingsAPI.onUpdateCheckStatus((snapshot) => {
    core.runtime.about.updateCheckSnapshot = snapshot || { state: "idle" };
    const tab = core.tabs.about;
    if (tab && typeof tab.applyUpdateCheckStatus === "function") {
      tab.applyUpdateCheckStatus(core.runtime.about.updateCheckSnapshot);
    }
  });
}

if (window.settingsAPI && typeof window.settingsAPI.onOfficialThemeProgress === "function") {
  window.settingsAPI.onOfficialThemeProgress((progress) => core.ops.applyOfficialThemeProgress(progress));
}

if (window.settingsAPI && typeof window.settingsAPI.getShortcutFailures === "function") {
  window.settingsAPI.getShortcutFailures().then((failures) => {
    core.ops.applyShortcutFailures(failures);
  }).catch((err) => {
    console.warn("settings: getShortcutFailures failed", err);
  });
}

if (window.settingsAPI && typeof window.settingsAPI.getSnapshot === "function") {
  const tintOptionsPromise =
    typeof window.settingsAPI.getPetTintOptions === "function"
      ? window.settingsAPI.getPetTintOptions().catch((err) => {
        console.warn("settings: getPetTintOptions failed", err);
        return [];
      })
      : Promise.resolve([]);
  const accessoryOptionsPromise =
    typeof window.settingsAPI.getPetAccessoryOptions === "function"
      ? window.settingsAPI.getPetAccessoryOptions().catch((err) => {
        console.warn("settings: getPetAccessoryOptions failed", err);
        return [];
      })
      : Promise.resolve([]);
  const mouthAccessoryOptionsPromise =
    typeof window.settingsAPI.getPetMouthAccessoryOptions === "function"
      ? window.settingsAPI.getPetMouthAccessoryOptions().catch((err) => {
        console.warn("settings: getPetMouthAccessoryOptions failed", err);
        return [];
      })
      : Promise.resolve([]);
  Promise.all([
    window.settingsAPI.getSnapshot(),
    tintOptionsPromise,
    accessoryOptionsPromise,
    mouthAccessoryOptionsPromise,
  ]).then(([snapshot, petTintOptions, petAccessoryOptions, petMouthAccessoryOptions]) => {
    core.runtime.petTintOptions = Array.isArray(petTintOptions) ? petTintOptions : [];
    core.runtime.petAccessoryOptions = Array.isArray(petAccessoryOptions)
      ? petAccessoryOptions
      : [];
    core.runtime.petMouthAccessoryOptions = Array.isArray(petMouthAccessoryOptions)
      ? petMouthAccessoryOptions
      : [];
    core.ops.applyBootstrap(snapshot);
    applyCurrentAppearance();
  });
}

if (window.settingsAPI && typeof window.settingsAPI.listAgents === "function") {
  window.settingsAPI.listAgents().then((list) => {
    core.ops.applyAgentMetadata(list);
  }).catch((err) => {
    console.warn("settings: listAgents failed", err);
    core.ops.applyAgentMetadata([]);
  });
}
