"use strict";
// Electron main process: creates the window and registers IPC handlers.
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
let sessionToken = null;
function createWindow() {
  const win = new BrowserWindow({ width: 1100, height: 760, webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.loadFile("renderer.html");
}
app.whenReady().then(() => {
  ipcMain.handle("auth:status", () => ({ signedIn: Boolean(sessionToken) }));
  ipcMain.handle("auth:logout", () => {
    sessionToken = null;
    return { signedIn: false };
  });
  createWindow();
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
