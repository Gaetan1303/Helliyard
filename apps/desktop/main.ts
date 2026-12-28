import { app, BrowserWindow, ipcMain } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { backend, Intent } from "./backend";
import { player } from "./unity";
import { setTimeout as delay } from "node:timers/promises";
const smoke = process.argv.includes("--smoke");
if (!app.requestSingleInstanceLock()) app.quit();
else
  app
    .whenReady()
    .then(async () => {
      const slot = process.env.HELLIYARD_SLOT ?? "journey";
      if (!/^[a-zA-Z0-9_-]{1,48}$/.test(slot)) throw Error("Invalid save slot");
      const engine = backend(join(app.getPath("userData"), slot + ".save"));
      const unity = process.env.HELLIYARD_PLAYER
        ? player(process.env.HELLIYARD_PLAYER)
        : undefined;
      const win = new BrowserWindow({
        show: !smoke,
        width: 940,
        height: 700,
        backgroundColor: "#101c21",
        autoHideMenuBar: true,
        webPreferences: {
          preload: join(__dirname, "preload.js"),
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      const index = join(__dirname, "../apps/desktop/index.html");
      win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      win.webContents.on("will-navigate", (e) => e.preventDefault());
      ipcMain.handle("surface", async (e, x?: Intent) => {
        if (
          e.sender !== win.webContents ||
          e.senderFrame !== win.webContents.mainFrame ||
          e.senderFrame.url !== pathToFileURL(index).href
        )
          throw Error("origin");

        const v = await engine.ask(x);
        if (!("error" in v)) unity?.publish(v);
        return v;
      });
      let closing = false,
        finished = false;
      app.on("before-quit", (event) => {
        if (finished) return;
        event.preventDefault();
        if (closing) return;
        closing = true;
        void Promise.all([engine.stop(), unity?.stop()]).finally(() => {
          finished = true;
          app.quit();
        });
      });
      app.on("window-all-closed", () => app.quit());
      await win.loadFile(index);
      if (smoke) {
        const path = ["snare", "city", "streets", "discover", "helliyard"];
        for (let i = 0; i < 200; i++) {
          const state = await win.webContents.executeJavaScript(
            `(()=>{const b=document.querySelector('[data-to="${path[0]}"]');if(b&&!b.disabled){b.click();return "clicked"}return document.body.innerText})()`,
          );
          if (state === "clicked") path.shift();
          if (
            !path.length &&
            state.includes("09:55") &&
            state.includes("900 or") &&
            state.includes("Pierre-Muette") &&
            (!unity || unity.ack() === "5")
          ) {
            console.log("SMOKE OK", unity ? "Unity ACK" : "Electron");
            app.quit();
            return;
          }
          await delay(100);
        }
        throw Error("No validated arrival");
      }
    })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
      app.quit();
    });
