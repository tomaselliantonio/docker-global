(function () {
  var DG = window.DG;
  var WORDS = { running: "Attivo", starting: "Avvio…", stopping: "Spegnimento…", partial: "Parziale", error: "Non raggiungibile", missing: "Assente", stopped: "Fermo" };

  DG.register("projects", {
    name: "I miei progetti",
    description: "Stato e accensione in un riquadro",
    icon: "M12 3v8M7 6.500a8 8 0 1 0 10 0",
    sizes: ["m", "l"],
    single: true,
    mount: function (body) {
      var list = DG.el("ul", { "class": "dgw-list" });
      var shown = "";
      body.appendChild(list);

      function paint() {
        var projects = window.dgProjects ? window.dgProjects.all() : {};
        var key = JSON.stringify(Object.keys(projects).map(function (slug) {
          return [slug, projects[slug].name, projects[slug].state];
        }));
        if (key === shown) return;
        shown = key;
        var focused = list.contains(document.activeElement) && document.activeElement.getAttribute("data-slug");
        list.textContent = "";
        if (!Object.keys(projects).length) list.appendChild(DG.el("li", { "class": "dgw-empty" }, "Nessun progetto: aggiungine uno con onboard"));
        Object.keys(projects).forEach(function (slug) {
          var project = projects[slug];
          var state = project.state;
          var on = state === "running" || state === "partial" || state === "starting";
          var row = DG.el("li", { "data-state": state });
          var text = DG.el("div", { "class": "dgw-name" });
          text.appendChild(DG.el("span", {}, project.name));
          text.appendChild(DG.el("small", {}, WORDS[state] || "…"));
          row.appendChild(text);
          var button = DG.button(on ? "Spegni" : "Accendi", function () {
            window.dgProjects.toggle(slug);
            paint();
          });
          button.setAttribute("data-slug", slug);
          button.setAttribute("aria-label", (on ? "Spegni " : "Accendi ") + project.name);
          button.disabled = ["starting", "stopping", "error", "missing", ""].indexOf(state) >= 0;
          row.appendChild(button);
          list.appendChild(row);
          if (focused === slug) button.focus({ preventScroll: true });
        });
      }

      paint();
      return { tick: paint };
    }
  });
})();
