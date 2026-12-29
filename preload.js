"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vaultApi", {
  authStatus: () => ipcRenderer.invoke("auth:status"),
  logout: () => ipcRenderer.invoke("auth:logout"),
});
