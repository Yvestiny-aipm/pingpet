"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { EventEmitter } = require("node:events");
const deploy = require("../src/remote-ssh-deploy");
const runtime = require("../src/remote-ssh-runtime");
const node = require("../src/remote-ssh-node");

async function snapshots() {
  const { resolveRemoteRuntimeLayout } = require("../src/remote-ssh-layout");
  const layout = resolveRemoteRuntimeLayout({ remoteHome: "/home/remote", runtimeMode: "account-default" });
  const isolated = resolveRemoteRuntimeLayout({
    remoteHome: "/home/remote", runtimeMode: "profile-isolated", runtimeKey: "runtime_a",
  });
  const profile = {
    id: "p1", host: "user@remote", remoteForwardPort: 23533,
    runtimeMode: "account-default", runtimeKey: "account-default", layoutVersion: 1,
    installId: "a".repeat(64), remoteHome: "/home/remote", remotePlatform: "posix",
  };
  const d = deploy.__test;
  const bin = "/usr/bin/node";
  const lease = "b".repeat(32);
  const out = {};
  function spawn(_command, args) {
    const command = args.at(-1);
    out[command.startsWith("umask") ? "lockAcquire" : "lockRelease"] = command;
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.stdin = { end() {} };
    queueMicrotask(() => child.emit("close", 0, null));
    return child;
  }
  await d.acquireDeployLock({ profile, layout, installId: profile.installId, leaseId: lease, spawn, now: () => 123 });
  await d.releaseDeployLock({ profile, layout, leaseId: lease, remoteNode: bin, spawn });
  out.fence = d.fencedCommand(layout, lease, bin, "mkdir -p /home/remote/.pingpet");
  out.ownership = d.buildOwnershipPreflightScript({ profile, layout, installId: profile.installId });
  out.hermes = d.buildHermesPreflightLines(layout).join("");
  out.legacyMonitor = d.buildLegacyMonitorCleanupScript(layout);
  out.monitorVerification = d.buildMonitorVerificationCommand(layout, bin);
  out.installerEnvironment = d.buildRemoteInstallerEnv(layout);
  out.isolatedEnvironment = d.buildRemoteInstallerEnv(isolated);
  out.wrapper = d.buildIsolatedWrapper(isolated, "/usr/bin/claude", "CLAUDE_CONFIG_DIR", isolated.claudeConfigDir, isolated.claudeWrapperEvidenceFile);
  for (const step of ["installClaude", "installCodex", "installCopilot"]) {
    out[step] = d.buildInstallerVerificationCommand(step, layout, bin);
  }
  out.health = runtime.buildProbeCommand(23533, bin, { profile });
  out.healthPath = runtime.buildProbeCommand(23533, "node", { profile });
  out.readiness = runtime.buildPersistentReadinessCommand(23533, bin, { profile, challenge: "c".repeat(32) });
  out.nodeProbe = node.buildRemoteNodeProbeCommand();
  out.cachedNodeProbe = node.buildRemoteNodeProbeCommand(bin, "cache");
  out.nodeEval = node.buildRemoteNodeEvalCommand(bin, "console.log('中文 $HOME')");
  out.hook = node.buildRemoteHookNodeCommand(bin, "install.js", ["--remote"], { hooksDir: layout.claudeHooksDir });
  return out;
}

// SHA-256 snapshots of exact UTF-8 command bytes from the unchanged POSIX
// implementation at 41d40d22. A whitespace or quoting change changes the hash.
const EXPECTED = {
  "lockAcquire": "fd8abf27185a53441f39981e6ae6d2435491448e94264af29e2359e4955151c6",
  "lockRelease": "09ad054a9c1192fc5a98281dcca2072c194291dbe93956930241aaa78937a1a2",
  "fence": "7c93512237f9bb25044c1a37988b9c77eff09396aafcbca747720791de2444f0",
  "ownership": "7e5ed9476266159a1a632c7d9a0ab29d9ebcb5b1b8e77e0158736a61812451e3",
  "hermes": "2943821756df048a8363b812c621db2805f7839714ea63d9dbb9e4cae0c797f6",
  "legacyMonitor": "955e0060284ea2025bf75772d7ebf25ffe01f7cbba4925183d33a632af0d87b3",
  "monitorVerification": "a335b5677959a2c2c49d38d885c196a7864ceefb4779a9dcb8513b0fe91e4c2f",
  "installerEnvironment": "39d6124299378ac7c1f11a16f606492dab504abbd973b41d2e760c2ab2db3346",
  "isolatedEnvironment": "9c85f71c2e328bbefbea52ab174f16b1dbe75efb5c46a12b895760b439712844",
  "wrapper": "278fb44b4a0662e7abe731db657d2e310a68bd7aaf3d0b80b3e74a3569a7b0e4",
  "installClaude": "c9fc7b9c58664202594ec532ab328a8987bd61bf3ef253bdfabf406a7478291b",
  "installCodex": "9e0289e004d7f80f5c19102360ad983fb3256b4bf1fa0102d80de94660802770",
  "installCopilot": "45ebf2a86a201f65f93027f887b76d0c452fd172c84be59d9011d2342cd79f1e",
  "health": "8951cd061fd7733419463e504def9be30291d72a03ddc1343a388c65703facd1",
  "healthPath": "130665370dc4a3e4a86e99fc5d93d4392eb5fb4e99b16f2d962f0dc425ed65a4",
  "readiness": "70e29293b61ade73608c82989f26f71cc70555c40118a6c293b1a96affa6e7d1",
  "nodeProbe": "b91a588764089867d608e5a9b10362458fb9bc2f0a7e6bb91aa96e19d7616285",
  "cachedNodeProbe": "adf3d320d7a6c73462c9ad578a328ee482f3a1def07ff05c0a294f46beaedc29",
  "nodeEval": "54a7ab54df3c15033f0c5e6441056f95b43caaaa7c3613f5b57a5b04f8eadf82",
  "hook": "c33fe7e0cd20ed5f32f1d71e2fb1cacd7531d346d2ccba2410dd31540e98244a"
};

test("issue #1316: POSIX command bytes match the pre-Windows baseline", async () => {
  const commands = await snapshots();
  assert.deepEqual(Object.keys(commands), Object.keys(EXPECTED));
  for (const [name, command] of Object.entries(commands)) {
    assert.equal(crypto.createHash("sha256").update(command).digest("hex"), EXPECTED[name], name);
  }
});

test("issue #1316: POSIX monitor stop, home resolution and CLI probe match the original command bytes", async () => {
  const { resolveRemoteRuntimeLayout } = require("../src/remote-ssh-layout");
  const profile = {
    id: "p1", host: "user@remote", remoteForwardPort: 23533,
    runtimeMode: "account-default", runtimeKey: "account-default", layoutVersion: 1,
    installId: "a".repeat(64), remoteHome: "/home/remote", remotePlatform: "posix",
  };
  const layout = resolveRemoteRuntimeLayout(profile);
  const isolated = resolveRemoteRuntimeLayout({ remoteHome: profile.remoteHome, runtimeMode: "profile-isolated", runtimeKey: "runtime_a" });
  const commands = { secureMonitorStop: deploy.__test.secureMonitorStopCommand(layout) };
  let operation;
  const spawn = (_tool, args) => {
    commands[operation] = args.at(-1);
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.stdin = { end() {} };
    queueMicrotask(() => {
      child.stdout.emit("data", Buffer.from(operation === "resolveHome" ? "PINGPET_REMOTE_HOME=/home/remote\n" : "{}\n"));
      child.emit("close", 0, null);
    });
    return child;
  };
  operation = "resolveHome";
  assert.equal((await deploy.__test.resolveRemoteHome({ profile, spawn })).ok, true);
  operation = "cliCapabilities";
  assert.equal((await deploy.__test.probeRemoteCliCapabilities({
    profile: { ...profile, runtimeMode: "profile-isolated", runtimeKey: "runtime_a" },
    layout: isolated, remoteNode: "/usr/bin/node", spawn,
  })).ok, true);
  // Extracted from git show 41d40d22 in an isolated temporary directory,
  // including that revision's remote helper dependencies.
  const expected = {
    secureMonitorStop: "fb891d31a179558fff27dd43a38e5b6f64ec00d78bb18dd2ba1fd5aa0296caf4",
    resolveHome: "c3ad05d062e434da9269899c74230ebf6f3769edae6cffdcdd7a7b439f997279",
    cliCapabilities: "c06cb40531bc63209435bcff63d1b63abe7f11adbe2af097c8819b4628811268",
  };
  assert.deepEqual(Object.keys(commands), Object.keys(expected));
  for (const [name, command] of Object.entries(commands)) {
    assert.equal(crypto.createHash("sha256").update(command).digest("hex"), expected[name], name);
  }
});
