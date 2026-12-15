const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const MAIN = path.join(ROOT, "src", "main.js");
const SETTINGS_IPC = path.join(ROOT, "src", "settings-ipc.js");
const TUTORIAL_HERO = path.join(ROOT, "assets", "icon.png");
const PINGPET_LOGO = path.join(ROOT, "assets", "svg", "pingpet-logo.png");
const pkg = require("../package.json");

test("first-run tutorial hero image is packaged", () => {
  assert.ok(fs.existsSync(TUTORIAL_HERO), "assets/icon.png should exist");
  assert.ok(
    pkg.build.files.includes("assets/icon.png"),
    "build.files should include assets/icon.png"
  );
});

test("first-run tutorial hero source matches packaged asset", () => {
  const source = fs.readFileSync(MAIN, "utf8");
  assert.ok(
    source.includes('path.join(__dirname, "..", "assets", "icon.png")'),
    "main.js should point the tutorial hero at assets/icon.png"
  );
});

test("PingPet logo for the tutorial last step and About page is a packaged PNG", () => {
  const bytes = fs.readFileSync(PINGPET_LOGO);
  assert.deepStrictEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(pkg.build.files.includes("assets/svg/**/*"), "build.files should include assets/svg/**/*");
});

test("tutorial last step and About page both point at the PingPet logo", () => {
  const logoPath = 'path.join(__dirname, "..", "assets", "svg", "pingpet-logo.png")';
  const main = fs.readFileSync(MAIN, "utf8");
  assert.ok(main.includes(`const PINGPET_LOGO_PATH = ${logoPath};`));
  assert.match(main, /pathToFileURL\(PINGPET_LOGO_PATH\)/);
  assert.match(main, /aboutHeroImagePath: PINGPET_LOGO_PATH,/);
  assert.doesNotMatch(main, /pingpet-about-hero\.svg/);
  assert.ok(fs.readFileSync(SETTINGS_IPC, "utf8").includes(logoPath));
});
