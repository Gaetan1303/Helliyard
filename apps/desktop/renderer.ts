(() => {
  type View = import("./backend").View;
  const api = (
    window as unknown as {
      surface: {
        read(): Promise<View>;
        travel(r: number, to: string): Promise<View>;
      };
    }
  ).surface;
  const el = (s: string) => document.getElementById(s)!;
  const names: Record<string, string> = {
    helliyard: "Helliyard",
    city: "La Ville",
    "hameau-des-passeurs": "Hameau des Passeurs",
  };
  const time = (n: number) =>
    [Math.floor(n / 60), n % 60]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
  async function render(request: Promise<View>) {
    el("routes").replaceChildren();
    try {
      const view = await request;
      if ("error" in view) throw new Error(String(view.error));
      el("place").textContent = names[view.position];
      el("clock").textContent = time(view.minute);
      el("log").replaceChildren(
        ...view.events
          .slice()
          .reverse()
          .map((e) => {
            const li = document.createElement("li");
            li.textContent = time(e.minute) + "   ·   " + names[e.to];
            return li;
          }),
      );
      el("info").textContent = view.choices.length
        ? "Le temps du retour est réservé."
        : "Aucun autre aller-retour possible avant 20 h.";
      for (const { to, minutes } of view.choices) {
        const button = document.createElement("button");
        button.textContent = names[to] + "   ·   " + minutes + " min    →";
        button.dataset.to = to;
        button.onclick = () => render(api.travel(view.revision, to));
        el("routes").append(button);
      }
    } catch (e) {
      el("info").textContent = String(e);
    }
  }
  void render(api.read());
})();
