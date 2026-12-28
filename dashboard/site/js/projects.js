(function () {
  var DG = window.DG;
  var app = DG.app;
  var API = "http://proj-ctl.localhost";
  var TOKEN = "dg-projects-token";
  var FAVORITES = "dg-favorites";
  var LOG = "dg-notifications";
  var HUES = ["#e0a62f", "#4a8fe0", "#e2606a", "#8b6fe8", "#2fae8c", "#d9728f"];
  var WORDS = { running: "Attivo", starting: "Avvio…", stopping: "Spegnimento…", partial: "Parziale", error: "Non raggiungibile", missing: "Assente", stopped: "Spento" };
  var data = app.read("dg-projects-cache", {});
  var listeners = [];
  var inflight = false;
  var timer = null;
  var known = false;
  var filter = "all";
  var rejected = false;

  function list() {
    return Object.keys(data).map(function (slug) { return Object.assign({ slug: slug }, data[slug]); })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  function hue(slug) {
    return HUES[Math.max(0, Object.keys(data).sort().indexOf(slug)) % HUES.length];
  }

  function isOn(state) { return state === "running" || state === "partial" || state === "starting"; }

  function locked(state) { return ["starting", "stopping", "error", "missing", ""].indexOf(state) >= 0; }

  function favorites() { return app.read(FAVORITES, []); }

  function favorite(slug) {
    var saved = favorites();
    var at = saved.indexOf(slug);
    if (at < 0) saved.push(slug);
    else saved.splice(at, 1);
    app.write(FAVORITES, saved);
    emit();
  }

  function notes() { return app.read(LOG, []); }

  function note(text) {
    var saved = notes();
    saved.unshift({ text: text, at: Date.now(), read: false });
    app.write(LOG, saved.slice(0, 40));
  }

  function compare(next) {
    Object.keys(next).forEach(function (slug) {
      var before = data[slug];
      var state = next[slug].state;
      if (!before || before.state === state || before.state === "") return;
      if (state === "running") note(next[slug].name + " è acceso");
      if (state === "stopped") note(next[slug].name + " è spento");
      if (state === "partial" && before.state !== "stopping") note(next[slug].name + " è partito solo in parte");
    });
  }

  function emit() { listeners.forEach(function (run) { run(); }); }

  function poll() {
    if (inflight) return;
    inflight = true;
    clearTimeout(timer);
    fetch(API + "/api/projects", { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (next) {
        if (known) compare(next);
        known = true;
        data = next;
        app.write("dg-projects-cache", data);
      })
      .catch(function () {
        known = false;
        Object.keys(data).forEach(function (slug) {
          data[slug] = Object.assign({}, data[slug], { state: "error", progress: 0, stage: "Controllo non raggiungibile" });
        });
      })
      .then(function () {
        inflight = false;
        emit();
        var busy = list().some(function (p) { return p.state === "starting" || p.state === "stopping"; });
        // A scheda nascosta si controlla solo mentre un progetto si accende o si spegne.
        if (busy || !document.hidden) timer = setTimeout(poll, busy ? 700 : 3000);
      });
  }

  document.addEventListener("visibilitychange", function () { if (!document.hidden) poll(); });

  function send(slug, action, token) {
    data[slug] = Object.assign({}, data[slug], { state: action === "stop" ? "stopping" : "starting", progress: 5, stage: "…" });
    emit();
    fetch(API + "/api/projects/" + encodeURIComponent(slug) + "/" + action, { method: "POST", headers: { "X-Projects-Token": token } })
      .then(function (r) {
        if (r.status !== 401) return;
        localStorage.removeItem(TOKEN);
        rejected = true;
        setTimeout(function () { toggle(slug); }, 800);
      })
      .catch(function () { note("Controllo dei progetti non raggiungibile"); })
      .then(poll);
  }

  function toggle(slug) {
    var project = data[slug];
    if (!project || locked(project.state)) return;
    var action = project.state === "stopped" ? "start" : "stop";
    var token = localStorage.getItem(TOKEN);
    if (token) return send(slug, action, token);
    var hint = (rejected ? "Codice errato, riprova. " : "") + "Lo trovi lanciando nella cartella docker-global: docker compose exec projects-ctl cat /data/token";
    rejected = false;
    app.ask("Codice di accesso", hint, "", "password", function (value) {
      if (!value) return;
      localStorage.setItem(TOKEN, value);
      send(slug, action, value);
    });
  }

  function heart(project) {
    var on = favorites().indexOf(project.slug) >= 0;
    var button = app.round("heart", on ? "Togli dai preferiti" : "Aggiungi ai preferiti", function (e) {
      e.stopPropagation();
      favorite(project.slug);
    });
    button.classList.add("heart");
    button.setAttribute("data-key", "heart-" + project.slug);
    button.setAttribute("aria-pressed", on);
    return button;
  }

  function avatars(project) {
    var box = app.el("div", { "class": "avatars" });
    project.services.slice(0, 5).forEach(function (service) {
      var link = app.el("a", { href: service.href, target: "_blank", rel: "noopener noreferrer", title: "Apri " + service.name, "data-key": "open-" + service.href }, app.initials(service.name));
      link.addEventListener("click", function (e) { e.stopPropagation(); });
      box.appendChild(link);
    });
    return box;
  }

  function bar(project) {
    var box = app.el("div", { "class": "bar" });
    var fill = app.el("i");
    fill.style.width = (project.progress || 0) + "%";
    box.appendChild(fill);
    return box;
  }

  function projectCard(project) {
    var node = app.el("article", { "class": "project", "data-state": project.state });
    node.style.setProperty("--hue", hue(project.slug));
    var head = app.el("div", { "class": "row between nowrap" });
    head.appendChild(app.el("span", { "class": "chip" }, project.stage || "…"));
    head.appendChild(heart(project));
    node.appendChild(head);
    var open = app.button("title", project.name, function () { detail(project.slug); });
    open.setAttribute("data-key", "detail-" + project.slug);
    node.appendChild(open);
    var state = app.el("div", { "class": "row between nowrap" });
    state.appendChild(app.el("span", { "class": "soft" }, "Stato"));
    var chips = app.el("div", { "class": "row nowrap" });
    chips.appendChild(app.el("span", { "class": "chip" }, (project.progress || 0) + "%"));
    chips.appendChild(app.el("span", { "class": "chip" }, WORDS[project.state] || "…"));
    state.appendChild(chips);
    node.appendChild(state);
    node.appendChild(bar(project));
    var foot = app.el("div", { "class": "row between nowrap" });
    foot.appendChild(avatars(project));
    var action = app.button("chip action", isOn(project.state) ? "Spegni" : "Accendi", function () { toggle(project.slug); });
    action.setAttribute("role", "switch");
    action.setAttribute("aria-checked", isOn(project.state));
    action.setAttribute("aria-label", (isOn(project.state) ? "Spegni " : "Accendi ") + project.name);
    action.setAttribute("data-key", "switch-" + project.slug);
    action.disabled = locked(project.state);
    foot.appendChild(action);
    node.appendChild(foot);
    node.addEventListener("click", function (e) { if (!e.target.closest("button, a")) detail(project.slug); });
    return node;
  }

  function keepFocus(root, draw) {
    var key = root.contains(document.activeElement) && document.activeElement.getAttribute("data-key");
    draw();
    if (!key) return;
    var again = root.querySelector('[data-key="' + CSS.escape(key) + '"]');
    if (again) again.focus({ preventScroll: true });
  }

  function detail(slug) {
    if (!data[slug]) return;
    app.modal(data[slug].name, function (dialog, modal) {
      var shown = "";
      function paint() {
        if (!data[slug]) return modal.close();
        var project = Object.assign({ slug: slug }, data[slug]);
        var key = JSON.stringify([project, favorites()]);
        if (key === shown) return;
        shown = key;
        keepFocus(dialog, function () {
          dialog.textContent = "";
          dialog.style.setProperty("--hue", hue(slug));
          var head = app.el("header", { "class": "detail-head" });
          var titles = app.el("div");
          titles.appendChild(app.el("span", { "class": "chip" }, WORDS[project.state] || "…"));
          titles.appendChild(app.el("h2", {}, project.name));
          titles.appendChild(app.el("p", {}, project.stage || ""));
          head.appendChild(titles);
          var ring = app.el("div", { "class": "ring" }, (project.progress || 0) + "%");
          ring.style.setProperty("--value", (project.progress || 0) + "%");
          head.appendChild(ring);
          var close = app.round("close", "Chiudi", modal.close);
          close.setAttribute("data-key", "close");
          head.appendChild(close);
          dialog.appendChild(head);

          var body = app.el("div", { "class": "detail-body" });
          body.appendChild(app.el("h4", {}, "Servizi"));
          if (!project.services.length) body.appendChild(app.el("p", { "class": "muted" }, "Nessuna pagina web dichiarata."));
          project.services.forEach(function (service) {
            var row = app.el("a", { "class": "line", href: service.href, target: "_blank", rel: "noopener noreferrer", "data-key": "line-" + service.href });
            row.appendChild(app.el("i", { "class": service.running ? "dot on" : "dot" }));
            var text = app.el("span");
            text.appendChild(app.el("strong", {}, service.name));
            text.appendChild(app.el("small", {}, service.href.replace(/^https?:\/\//, "")));
            row.appendChild(text);
            row.appendChild(app.icon("open"));
            body.appendChild(row);
          });
          dialog.appendChild(body);

          var foot = app.el("footer", { "class": "row between" });
          foot.appendChild(heart(project));
          var on = isOn(project.state);
          var action = app.button("pill primary", on ? "Spegni" : "Accendi", function () {
            modal.close();
            toggle(slug);
          });
          action.setAttribute("data-key", "action");
          action.disabled = locked(project.state);
          foot.appendChild(action);
          dialog.appendChild(foot);
        });
      }
      listeners.push(paint);
      modal.onClose(function () { listeners.splice(listeners.indexOf(paint), 1); });
      paint();
    });
  }

  function quote(text) {
    return /^[\w./:\\-]+$/.test(text) ? text : '"' + text.replace(/["`$]/g, "") + '"';
  }

  function create() {
    app.modal("Nuovo progetto", function (dialog, modal) {
      var box = app.el("div", { "class": "ask" });
      box.appendChild(app.el("h2", {}, "Nuovo progetto"));
      box.appendChild(app.el("p", {}, "Compila, copia il comando e lancialo nella cartella docker-global."));
      var folder = app.el("input", { type: "text", placeholder: "Cartella, es. ../mio-sito", "aria-label": "Cartella" });
      var name = app.el("input", { type: "text", placeholder: "Nome (facoltativo)", "aria-label": "Nome" });
      var port = app.el("input", { type: "text", inputmode: "numeric", placeholder: "Porta (facoltativa)", "aria-label": "Porta" });
      var code = app.el("code");
      function paint() {
        var parts = ["python onboard", quote(folder.value.trim() || "../mio-sito")];
        if (name.value.trim()) parts.push("--name " + quote(name.value.trim()));
        if (/^\d+$/.test(port.value.trim())) parts.push("--port " + port.value.trim());
        code.textContent = parts.join(" ");
      }
      [folder, name, port].forEach(function (input) {
        input.addEventListener("input", paint);
        box.appendChild(input);
      });
      box.appendChild(code);
      var row = app.el("div", { "class": "row end" });
      row.appendChild(app.button("pill", "Chiudi", modal.close));
      var copy = app.button("pill primary", "Copia il comando", function () {
        navigator.clipboard.writeText(code.textContent).then(function () { copy.textContent = "Copiato"; });
      });
      row.appendChild(copy);
      box.appendChild(row);
      paint();
      dialog.appendChild(box);
    }, "small");
  }

  var FILTERS = {
    all: { name: "Tutti", keep: function () { return true; } },
    on: { name: "Accesi", keep: function (p) { return isOn(p.state); } },
    off: { name: "Spenti", keep: function (p) { return !isOn(p.state); } },
    favorites: { name: "Preferiti", keep: function (p) { return favorites().indexOf(p.slug) >= 0; } }
  };

  function sorted() {
    var saved = favorites();
    return list().sort(function (a, b) { return (saved.indexOf(b.slug) >= 0) - (saved.indexOf(a.slug) >= 0); });
  }

  function grid(projects, empty) {
    var box = app.el("div", { "class": "projects" });
    projects.forEach(function (project) { box.appendChild(projectCard(project)); });
    if (!projects.length) box.appendChild(app.el("p", { "class": "muted" }, list().length ? empty : "Nessun progetto: aggiungine uno con onboard."));
    return box;
  }

  function paintPage() {
    var view = document.getElementById("view-projects");
    keepFocus(view, function () {
      view.textContent = "";
      var head = app.el("div", { "class": "view-head" });
      var titles = app.el("div");
      titles.appendChild(app.el("h1", {}, "Progetti"));
      titles.appendChild(app.el("p", {}, list().filter(FILTERS.on.keep).length + " accesi su " + list().length));
      head.appendChild(titles);
      var actions = app.el("div", { "class": "row" });
      var segments = app.el("div", { "class": "segments glass" });
      Object.keys(FILTERS).forEach(function (key) {
        var button = app.button("", FILTERS[key].name, function () {
          filter = key;
          paintPage();
        });
        button.setAttribute("aria-pressed", filter === key);
        button.setAttribute("data-key", "filter-" + key);
        segments.appendChild(button);
      });
      actions.appendChild(segments);
      var add = app.button("pill primary", "Nuovo progetto", create, "plus");
      add.setAttribute("data-key", "new");
      actions.appendChild(add);
      head.appendChild(actions);
      view.appendChild(head);
      var panel = app.el("div", { "class": "panel glass" });
      panel.appendChild(grid(sorted().filter(FILTERS[filter].keep), "Nessun progetto in questo filtro."));
      view.appendChild(panel);
    });
    app.motion.slide(view.querySelector(".segments"));
  }

  function paintHome() {
    var box = document.getElementById("home-projects");
    keepFocus(box, function () {
      box.textContent = "";
      var head = app.el("div", { "class": "row between" });
      head.appendChild(app.el("h2", {}, "I miei progetti"));
      var all = app.button("pill", "Gestisci", function () { app.go("projects"); });
      all.setAttribute("data-key", "all");
      head.appendChild(all);
      box.appendChild(head);
      box.appendChild(grid(sorted(), ""));
    });
  }

  var painted = "";
  listeners.push(function () {
    var key = JSON.stringify([data, favorites()]);
    if (key === painted) return;
    painted = key;
    paintHome();
    paintPage();
  });

  app.projects = {
    list: list,
    toggle: toggle,
    detail: detail,
    create: create,
    notes: notes,
    isOn: isOn,
    onChange: function (run) { listeners.push(run); },
    markRead: function () {
      app.write(LOG, notes().map(function (n) { return Object.assign({}, n, { read: true }); }));
      emit();
    },
    start: function () {
      emit();
      poll();
    }
  };

})();
