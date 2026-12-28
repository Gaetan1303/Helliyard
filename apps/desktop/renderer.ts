(() => {
  type Intent = import("./backend").Intent;
  type Reply = import("./backend").Reply;
  const api = (
    window as unknown as {
      surface: { read(): Promise<Reply>; send(intent: Intent): Promise<Reply> };
    }
  ).surface;
  const el = (id: string) => document.getElementById(id)!;
  const names: Record<string, string> = {
    helliyard: "Helliyard",
    city: "La Ville",
    "hameau-des-passeurs": "Hameau des Passeurs",
    snare: "Collet armé au 3e étage",
    streets: "Rues basses · Ino",
    discover: "Rumeur de Pierre-Muette",
  };
  const time = (n: number) =>
    [Math.floor(n / 60), n % 60]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
  const routes = el("routes");
  function button(label: string, run: () => void, to?: string) {
    const b = document.createElement("button");
    b.textContent = label;
    if (to) b.dataset.to = to;
    b.onclick = run;
    routes.append(b);
  }
  async function render(intent?: Intent) {
    routes.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      const view = await (intent ? api.send(intent) : api.read());
      if ("error" in view) throw new Error(view.error);
      el("place").textContent = names[view.position];
      el("clock").textContent = time(view.minute);
      el("progress").textContent = [
        view.gold + " or",
        view.snare ? "Collet armé au 3e étage" : "",
        view.investigation === "discovered"
          ? "Rumeur de Pierre-Muette découverte"
          : "",
      ]
        .filter(Boolean)
        .join(" · ");
      el("log").replaceChildren(
        ...view.events
          .slice()
          .reverse()
          .map((e) => {
            const li = document.createElement("li");
            li.textContent =
              time(e.minute) +
              "   ·   " +
              names[e.type === "arrival" ? e.to : e.type];
            return li;
          }),
      );
      el("info").textContent = view.choices.length
        ? "Le temps du retour est réservé."
        : "Aucun autre aller-retour possible avant 20 h.";
      routes.replaceChildren();
      const revision = view.revision;
      for (const { id: type, label, minutes } of view.actions) {
        button(
          label + (minutes ? " · " + minutes + " min" : ""),
          () => render({ revision, id: crypto.randomUUID(), type }),
          type,
        );
      }
      for (const { to, minutes } of view.choices) {
        button(
          names[to] + " · " + minutes + " min →",
          () =>
            render({ revision, id: crypto.randomUUID(), type: "travel", to }),
          to,
        );
      }
    } catch (e) {
      el("info").textContent = String(e);
      routes.replaceChildren();
      if (intent) button("Réessayer la même action", () => render(intent));
      button("Relire la sauvegarde", () => render());
    }
  }
  void render();
})();
