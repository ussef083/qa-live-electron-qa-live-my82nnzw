"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
for (const f of ["main.js", "preload.js", "renderer.js", "desktop-server.js"]) {
  new Function(fs.readFileSync(path.join(root, f), "utf8"));
}

// Smoke check: auth:logout IPC handler is registered and clears the session.
const handlers = new Map();
const electron = {
  app: { whenReady: () => Promise.resolve(), on: () => {}, quit: () => {} },
  BrowserWindow: class { loadFile() {} },
  ipcMain: { handle: (channel, fn) => handlers.set(channel, fn) },
};
const sandbox = {
  require: (id) => (id === "electron" ? electron : require(id)),
  __dirname: root,
  process,
  console,
};
vm.runInNewContext(fs.readFileSync(path.join(root, "main.js"), "utf8"), sandbox, { filename: "main.js" });

(async () => {
  await Promise.resolve();
  assert.ok(handlers.has("auth:status"), "auth:status handler registered");
  assert.ok(handlers.has("auth:logout"), "auth:logout handler registered");
  assert.equal((await handlers.get("auth:logout")()).signedIn, false);
  assert.equal(handlers.get("auth:status")().signedIn, false);

  const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
  assert.match(preload, /logout\s*:\s*\(\)\s*=>\s*ipcRenderer\.invoke\("auth:logout"\)/, "preload exposes vaultApi.logout()");

  const renderer = fs.readFileSync(path.join(root, "renderer.js"), "utf8");
  assert.match(renderer, /getElementById\("logout"\)/, "renderer finds Sign out button");
  assert.match(renderer, /vaultApi\.logout\(\)/, "renderer calls vaultApi.logout()");
  assert.match(renderer, /addEventListener\("click"/, "renderer wires click handler");

  console.log("smoke ok");
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
