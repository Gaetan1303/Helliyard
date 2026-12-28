import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("surface", {
  read: () => ipcRenderer.invoke("surface"),
  send: (intent: import("./backend").Intent) =>
    ipcRenderer.invoke("surface", intent),
});
