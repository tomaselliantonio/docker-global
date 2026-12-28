(function () {
  var DG = window.DG;
  var app = DG.app;
  var PAGES = { home: "Home", projects: "Progetti", tools: "Strumenti", settings: "Impostazioni", agenda: "Agenda" };
  var API = "http://proj-ctl.localhost";
  var tools = app.read("dg-tools-cache", []);
  var popover = null;
  var bell = null;
  var avatar = null;
  var section = "appearance";
  var painted = false;

  function $(id) { return document.getElementById(id); }

  function show(page, again) {
    var moved = again || document.body.dataset.page !== page;
    document.body.dataset.page = page;
    Object.keys(PAGES).forEach(function (id) { $("view-" + id).hidden = id !== page; });
    if (page === "settings") settings();
    if (page === "agenda") app.agenda.paint();
    if (DG.board) DG.render();
    if (moved) app.motion.enter($("view-" + page));
  }

  app.go = function (page) {
    if (!PAGES[page]) page = "home";
    Array.prototype.forEach.call($("tabs").children, function (tab) {
      if (tab.dataset.page === page) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    if (location.hash !== "#" + page) window.history.replaceState(null, "", "#" + page);
    closePopover();
    var from = document.body.dataset.page;
    if (!painted || (page === from && !app.motion.busy())) return show(page);
    app.motion.leave($("view-" + from), function () { show(page, true); });
  };

  function tabs() {
    // L'agenda si apre dal dock e dal calendario, non ha una scheda in alto.
    Object.keys(PAGES).filter(function (page) { return page !== "agenda"; }).forEach(function (page) {
      var tab = app.button("tab glass", PAGES[page], function () { app.go(page); }, page);
      tab.dataset.page = page;
      tab.setAttribute("aria-label", PAGES[page]);
      $("tabs").appendChild(tab);
    });
  }

  function closePopover() {
    if (!popover) return;
    popover.node.remove();
    popover.owner.setAttribute("aria-expanded", "false");
    popover = null;
  }

  function openPopover(owner, label, build) {
    var again = popover && popover.owner === owner;
    closePopover();
    if (again) return;
    var node = app.el("div", { "class": "popover", role: "dialog", "aria-label": label });
    build(node);
    document.body.appendChild(node);
    app.motion.pop(node);
    owner.setAttribute("aria-expanded", "true");
    popover = { node: node, owner: owner };
  }

  function ago(time) {
    var minutes = Math.round((Date.now() - time) / 60000);
    if (minutes < 1) return "adesso";
    if (minutes < 60) return minutes + " min fa";
    if (minutes < 1440) return Math.round(minutes / 60) + " h fa";
    return Math.round(minutes / 1440) + " g fa";
  }

  function notifications() {
    openPopover(bell, "Notifiche", function (node) {
      var all = app.projects.notes();
      var head = app.el("div", { "class": "row between" });
      head.appendChild(app.el("h3", {}, "Notifiche"));
      head.appendChild(app.button("pill", "Segna come lette", function () {
        app.projects.markRead();
        closePopover();
      }));
      node.appendChild(head);
      if (!all.length) node.appendChild(app.el("p", { "class": "muted" }, "Qui compaiono accensioni, spegnimenti ed errori."));
      all.forEach(function (entry) {
        var row = app.el("div", { "class": "line" });
        row.appendChild(app.el("i", { "class": entry.read ? "dot" : "dot new" }));
        var text = app.el("span");
        text.appendChild(app.el("strong", {}, entry.text));
        text.appendChild(app.el("small", {}, ago(entry.at)));
        row.appendChild(text);
        node.appendChild(row);
      });
    });
  }

  function rename() {
    app.ask("Come ti chiami?", "Il nome compare nel saluto e resta solo in questo browser.", app.name(), "text", function (value) {
      localStorage.setItem("dg-name", value.slice(0, 30));
      greet();
    });
  }

  function account() {
    openPopover(avatar, "Menu account", function (node) {
      node.appendChild(app.el("h3", {}, app.name() || "Il tuo spazio"));
      [["Cambia nome", "home", rename],
        ["Cerca", "search", palette],
        ["Aspetto", "settings", function () { section = "appearance"; app.go("settings"); }],
        ["Guida", "guide", function () { location.href = "/guida/"; }]].forEach(function (item) {
        node.appendChild(app.button("menu", item[0], function () {
          closePopover();
          item[2]();
        }, item[1]));
      });
    });
  }

  function rightSide() {
    bell = app.round("bell", "Notifiche", notifications);
    bell.appendChild(app.el("b", { "class": "badge" }));
    var find = app.round("search", "Cerca (Ctrl+K)", palette);
    avatar = app.button("avatar", "", account);
    avatar.setAttribute("aria-label", "Menu account");
    [bell, find, avatar].forEach(function (node) { $("tools-right").appendChild(node); });
  }

  function badge() {
    var unread = app.projects.notes().filter(function (n) { return !n.read; }).length;
    var mark = bell.querySelector(".badge");
    mark.textContent = unread > 9 ? "9+" : unread;
    mark.hidden = !unread;
  }

  function greet() {
    var now = new Date();
    var hour = now.getHours();
    var word = hour >= 5 && hour < 13 ? "Buongiorno" : hour >= 13 && hour < 18 ? "Buon pomeriggio" : "Buonasera";
    var date = now.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
    $("hello").textContent = app.name() ? word + ", " + app.name() : word;
    $("today").textContent = date.charAt(0).toUpperCase() + date.slice(1);
    avatar.textContent = app.initials(app.name());
  }

  function json(path) {
    return fetch(API + path, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  function external(tool, className) {
    return app.el("a", { "class": className, href: tool.href, target: "_blank", rel: "noopener noreferrer", title: tool.name });
  }

  function paintTools() {
    var dock = $("dock");
    dock.textContent = "";
    var agenda = app.round("calendar", "Agenda", function () { app.agenda.open(); });
    agenda.classList.add("to-agenda");
    dock.appendChild(agenda);
    tools.forEach(function (tool) {
      var link = external(tool, "round");
      link.setAttribute("aria-label", tool.name);
      link.appendChild(app.icon(tool.name));
      dock.appendChild(link);
    });
    var guide = app.el("a", { "class": "round", href: "/guida/", title: "Guida", "aria-label": "Guida" });
    guide.appendChild(app.icon("guide"));
    dock.appendChild(guide);

    var view = $("view-tools");
    view.textContent = "";
    var head = app.el("div", { "class": "view-head" });
    var titles = app.el("div");
    titles.appendChild(app.el("h1", {}, "Strumenti"));
    titles.appendChild(app.el("p", {}, "I servizi sempre a disposizione"));
    head.appendChild(titles);
    view.appendChild(head);
    var grid = app.el("div", { "class": "tools" });
    tools.forEach(function (tool) {
      var card = external(tool, "tool glass");
      var mark = app.el("i");
      mark.appendChild(app.icon(tool.name));
      card.appendChild(mark);
      card.appendChild(app.el("strong", {}, tool.name));
      card.appendChild(app.el("span", {}, tool.description));
      card.appendChild(app.el("em", { "class": tool.running ? "chip on" : "chip" }, tool.running ? "Attivo" : "Spento"));
      grid.appendChild(card);
    });
    view.appendChild(grid);
  }

  function loadTools() {
    json("/api/tools").then(function (next) {
      if (JSON.stringify(next) === JSON.stringify(tools)) return;
      tools = next.sort(function (a, b) { return (a.group !== "Strumenti") - (b.group !== "Strumenti"); });
      app.write("dg-tools-cache", tools);
      paintTools();
    }).catch(function () {});
  }

  function commands() {
    var out = Object.keys(PAGES).map(function (page) {
      return { group: "Pagine", icon: page === "agenda" ? "calendar" : page, name: PAGES[page], run: function () { app.go(page); } };
    });
    app.projects.list().forEach(function (project) {
      out.push({ group: "Progetti", icon: "info", name: project.name, hint: "Dettagli", run: function () { app.projects.detail(project.slug); } });
      out.push({ group: "Progetti", icon: "projects", name: (app.projects.isOn(project.state) ? "Spegni " : "Accendi ") + project.name, run: function () { app.projects.toggle(project.slug); } });
      project.services.forEach(function (service) {
        out.push({ group: "Apri", icon: "open", name: project.name + " · " + service.name, run: function () { window.open(service.href, "_blank", "noopener"); } });
      });
    });
    tools.forEach(function (tool) {
      out.push({ group: "Strumenti", icon: tool.name, name: tool.name, hint: tool.description, run: function () { window.open(tool.href, "_blank", "noopener"); } });
    });
    out.push({ group: "Azioni", icon: "plus", name: "Nuovo progetto", run: app.projects.create });
    out.push({ group: "Azioni", icon: "guide", name: "Guida", run: function () { location.href = "/guida/"; } });
    return out;
  }

  function palette() {
    if (document.querySelector("dialog[open]")) return;
    closePopover();
    app.modal("Cerca", function (dialog, modal) {
      var input = app.el("input", { type: "text", placeholder: "Cerca pagine, progetti, strumenti o sul web…", "aria-label": "Cerca", autocomplete: "off" });
      var results = app.el("div", { "class": "results" });
      var found = [];
      var at = 0;

      function run(command) {
        modal.close();
        command.run();
      }

      function select(next) {
        if (!found.length) return;
        at = (next + found.length) % found.length;
        var rows = results.querySelectorAll("button");
        Array.prototype.forEach.call(rows, function (row, i) { row.classList.toggle("selected", i === at); });
        rows[at].scrollIntoView({ block: "nearest" });
      }

      function paint() {
        var text = input.value.trim().toLowerCase();
        found = commands().filter(function (c) { return c.name.toLowerCase().indexOf(text) >= 0; });
        if (text) {
          found.push({ group: "Web", icon: "search", name: "Cerca “" + input.value.trim() + "” sul web", run: function () {
            window.open("https://www.google.com/search?q=" + encodeURIComponent(input.value.trim()), "_blank", "noopener");
          } });
        }
        results.textContent = "";
        var group = "";
        found.forEach(function (command) {
          if (command.group !== group) results.appendChild(app.el("h4", {}, group = command.group));
          var row = app.button("menu", command.name, function () { run(command); }, command.icon);
          if (command.hint) row.appendChild(app.el("small", {}, command.hint));
          results.appendChild(row);
        });
        at = 0;
        select(0);
      }

      input.addEventListener("input", paint);
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          select(at + (e.key === "ArrowDown" ? 1 : -1));
        } else if (e.key === "Enter" && found[at]) {
          e.preventDefault();
          run(found[at]);
        }
      });
      dialog.appendChild(input);
      dialog.appendChild(results);
      paint();
    }, "palette");
  }

  var BACKUP = ["dg-widgets", "dg-name", "dg-glass", "dg-favorites", "dg-events"];

  function backup() {
    var keys = BACKUP;
    var out = {};
    keys.forEach(function (key) { if (localStorage.getItem(key) !== null) out[key] = localStorage.getItem(key); });
    var link = app.el("a", { download: "docker-global-backup.json", href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" })) });
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function restore(file, status) {
    file.text().then(function (text) {
      var saved = JSON.parse(text);
      var keys = BACKUP.filter(function (key) { return typeof saved[key] === "string"; });
      if (!keys.length) throw new Error("vuoto");
      keys.forEach(function (key) { localStorage.setItem(key, saved[key]); });
      location.reload();
    }).catch(function () { status.textContent = "Questo file non è un backup di Docker Global."; });
  }

  var SECTIONS = {
    appearance: { name: "Aspetto", hint: "Vetro, sfondo e movimento", icon: "settings", build: function (panel) { app.look.appearance(panel, settings); } },
    profile: { name: "Profilo", hint: "Nome e codice di accesso", icon: "home", build: function (panel) {
      var row = app.el("div", { "class": "row" });
      row.appendChild(app.button("pill", "Cambia nome", rename));
      var forget = app.button("pill", "Dimentica il codice di accesso", function () {
        localStorage.removeItem("dg-projects-token");
        forget.textContent = "Codice dimenticato";
      });
      row.appendChild(forget);
      panel.appendChild(row);
    } },
    data: { name: "Dati", hint: "Salva e ripristina", icon: "disk", build: function (panel) {
      panel.appendChild(app.el("p", { "class": "muted" }, "Widget, nome, preferiti e aspetto vivono in questo browser. Il backup non contiene il codice di accesso né l'immagine di sfondo."));
      var row = app.el("div", { "class": "row" });
      row.appendChild(app.button("pill primary", "Scarica il backup", backup));
      var label = app.el("label", { "class": "pill upload" }, "Ripristina da file");
      var input = app.el("input", { type: "file", accept: "application/json" });
      var status = app.el("p", { role: "status" });
      input.addEventListener("change", function () { if (input.files[0]) restore(input.files[0], status); });
      label.appendChild(input);
      row.appendChild(label);
      panel.appendChild(row);
      panel.appendChild(status);
    } }
  };

  function settings() {
    var view = $("view-settings");
    view.textContent = "";
    var head = app.el("div", { "class": "view-head" });
    var titles = app.el("div");
    titles.appendChild(app.el("h1", {}, "Impostazioni"));
    titles.appendChild(app.el("p", {}, "Le modifiche si applicano subito"));
    head.appendChild(titles);
    head.appendChild(app.button("pill", "Ripristina aspetto", function () {
      app.look.reset();
      settings();
    }));
    view.appendChild(head);
    var layout = app.el("div", { "class": "settings" });
    var menu = app.el("nav", { "class": "glass panel", "aria-label": "Sezioni delle impostazioni" });
    Object.keys(SECTIONS).forEach(function (id) {
      var button = app.button("menu", "", function () {
        section = id;
        settings();
      }, SECTIONS[id].icon);
      var text = app.el("span", {}, SECTIONS[id].name);
      text.appendChild(app.el("small", {}, SECTIONS[id].hint));
      button.appendChild(text);
      button.setAttribute("aria-pressed", section === id);
      menu.appendChild(button);
    });
    layout.appendChild(menu);
    var panel = app.el("div", { "class": "glass panel" });
    panel.appendChild(app.el("h2", {}, SECTIONS[section].name));
    SECTIONS[section].build(panel);
    layout.appendChild(panel);
    view.appendChild(layout);
  }

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      palette();
    } else if (e.key === "Escape") closePopover();
  });
  document.addEventListener("pointerdown", function (e) {
    if (popover && !popover.node.contains(e.target) && !popover.owner.contains(e.target)) closePopover();
  });
  window.addEventListener("hashchange", function () { app.go(location.hash.slice(1)); });

  tabs();
  rightSide();
  paintTools();
  app.projects.onChange(badge);
  greet();
  badge();
  DG.start($("board-slot"));
  app.go(location.hash.slice(1));
  app.home.start();
  app.agenda.start();
  app.projects.start();
  loadTools();
  painted = true;
  app.motion.enter($("view-" + document.body.dataset.page));
  setInterval(greet, 1000);
  setInterval(function () { if (!document.hidden) loadTools(); }, 15000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) loadTools(); });
})();
