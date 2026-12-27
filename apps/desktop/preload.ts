import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("surface", {
  read: () => ipcRenderer.invoke("surface"),
  travel: (revision: number, to: string) =>
    ipcRenderer.invoke("surface", { revision, to }),
});
