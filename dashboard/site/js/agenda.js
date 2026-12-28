(function () {
  var app = window.DG.app;
  var chosen = new Date();
  var compact = false;
  var painted = "";

  function view() { return document.getElementById("view-agenda"); }

  function capital(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

  function hours(event) { return event.time ? event.time + (event.end ? " – " + event.end : "") : "Tutto il giorno"; }

  function choose(date, focus) {
    chosen = date;
    paint();
    if (!focus) return;
    var cell = view().querySelector('[data-day="' + app.events.iso(date) + '"]');
    if (cell) cell.focus({ preventScroll: true });
  }

  function shift(by) { choose(new Date(chosen.getFullYear(), chosen.getMonth() + by, 1)); }

  function upcoming() {
    var out = [];
    var day = new Date();
    day.setHours(0, 0, 0, 0);
    for (var i = 1; i <= 365 && out.length < 4; i++) {
      day.setDate(day.getDate() + 1);
      app.events.of(day).forEach(function (event) {
        if (!event.lesson && out.length < 4) out.push({ date: new Date(day), event: event });
      });
    }
    return out;
  }

  function header() {
    var head = app.el("div", { "class": "view-head" });
    var titles = app.el("div");
    titles.appendChild(app.el("h1", {}, "Agenda"));
    titles.appendChild(app.el("p", {}, "Eventi, scadenze e lezioni"));
    head.appendChild(titles);
    var actions = app.el("div", { "class": "row" });
    actions.appendChild(app.button("round glass", "‹", function () { shift(-1); }));
    actions.lastChild.setAttribute("aria-label", "Mese precedente");
    actions.appendChild(app.el("span", { "class": "pill glass month" }, capital(chosen.toLocaleDateString("it-IT", { month: "long", year: "numeric" }))));
    actions.appendChild(app.button("round glass", "›", function () { shift(1); }));
    actions.lastChild.setAttribute("aria-label", "Mese successivo");
    actions.appendChild(app.button("pill glass", "Oggi", function () { choose(new Date()); }));
    actions.appendChild(app.button("pill primary", "Nuovo evento", function () { app.events.create(chosen); }, "plus"));
    head.appendChild(actions);
    return head;
  }

  function month() {
    var panel = app.el("div", { "class": "panel glass agenda-month" });
    var top = app.el("div", { "class": "row between" });
    top.appendChild(app.el("h2", {}, capital(chosen.toLocaleDateString("it-IT", { month: "long", year: "numeric" }))));
    var segments = app.el("div", { "class": "segments glass", role: "group", "aria-label": "Vista" });
    [["Dettagliata", false], ["Compatta", true]].forEach(function (choice) {
      var button = app.button("", choice[0], function () {
        compact = choice[1];
        Array.prototype.forEach.call(segments.querySelectorAll("button"), function (other) { other.setAttribute("aria-pressed", other === button); });
        app.motion.slide(segments);
        panel.classList.toggle("compact", compact);
      });
      button.setAttribute("aria-pressed", compact === choice[1]);
      segments.appendChild(button);
    });
    top.appendChild(segments);
    panel.appendChild(top);
    panel.classList.toggle("compact", compact);

    var grid = app.el("div", { "class": "month-grid" });
    ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"].forEach(function (name) { grid.appendChild(app.el("b", { "aria-hidden": "true" }, name)); });
    var first = new Date(chosen.getFullYear(), chosen.getMonth(), 1);
    for (var blank = (first.getDay() + 6) % 7; blank > 0; blank--) grid.appendChild(app.el("span"));
    var length = new Date(chosen.getFullYear(), chosen.getMonth() + 1, 0).getDate();
    var today = app.events.iso(new Date());
    var picked = app.events.iso(chosen);
    for (var n = 1; n <= length; n++) grid.appendChild(cell(new Date(chosen.getFullYear(), chosen.getMonth(), n), today, picked));
    panel.appendChild(grid);
    return panel;
  }

  function cell(date, today, picked) {
    var key = app.events.iso(date);
    // Le lezioni tornano ogni settimana: nel mese riempirebbero tutto, stanno nel dettaglio del giorno.
    var events = app.events.of(date).filter(function (e) { return !e.lesson; });
    var node = app.el("button", { type: "button", "class": "month-day", "data-day": key });
    var label = date.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
    node.setAttribute("aria-label", events.length ? label + ": " + events.map(function (e) { return e.title; }).join(", ") : label);
    node.setAttribute("aria-pressed", key === picked);
    if (key === today) node.setAttribute("aria-current", "date");
    node.appendChild(app.el("strong", {}, String(date.getDate())));
    events.slice(0, 2).forEach(function (event) {
      var chip = app.el("span", {}, event.title);
      chip.style.setProperty("--c", event.color);
      node.appendChild(chip);
    });
    if (events.length > 2) node.appendChild(app.el("small", {}, "+" + (events.length - 2)));
    node.addEventListener("click", function () { choose(date, true); });
    return node;
  }

  function day() {
    var events = app.events.of(chosen);
    var panel = app.el("div", { "class": "panel glass" });
    var top = app.el("div", { "class": "row between nowrap" });
    var titles = app.el("div");
    titles.appendChild(app.el("h2", {}, chosen.toLocaleDateString("it-IT", { day: "numeric", month: "long" })));
    titles.appendChild(app.el("p", { "class": "muted" }, events.length === 1 ? "1 evento" : events.length ? events.length + " eventi" : "Niente in programma"));
    top.appendChild(titles);
    top.appendChild(app.round("plus", "Aggiungi in questo giorno", function () { app.events.create(chosen); }));
    panel.appendChild(top);
    events.forEach(function (event) {
      var row = app.el("div", { "class": "meet" });
      row.style.setProperty("--c", event.color);
      var text = app.el("div");
      text.appendChild(app.el("small", {}, hours(event)));
      text.appendChild(app.el("strong", {}, event.title));
      if (!event.id) text.appendChild(app.el("small", {}, event.lesson ? "Dall'orario lezioni" : "Dal conto alla rovescia"));
      row.appendChild(text);
      if (event.id) row.appendChild(app.round("close", "Elimina " + event.title, function () { app.events.remove(event.id); }));
      panel.appendChild(row);
    });
    return panel;
  }

  function next() {
    var list = upcoming();
    var panel = app.el("div", { "class": "panel glass" });
    var titles = app.el("div");
    titles.appendChild(app.el("h2", {}, "In arrivo"));
    titles.appendChild(app.el("p", { "class": "muted" }, list.length ? "I prossimi appuntamenti" : "Niente in programma"));
    panel.appendChild(titles);
    list.forEach(function (item) {
      var row = app.button("meet", "", function () { choose(item.date); });
      row.style.setProperty("--c", item.event.color);
      var text = app.el("div");
      text.appendChild(app.el("strong", {}, item.event.title));
      text.appendChild(app.el("small", {}, item.date.toLocaleDateString("it-IT", { day: "numeric", month: "short" }) + " · " + hours(item.event)));
      row.appendChild(text);
      panel.appendChild(row);
    });
    return panel;
  }

  function state() {
    var out = [app.events.iso(chosen), app.events.iso(new Date())];
    var length = new Date(chosen.getFullYear(), chosen.getMonth() + 1, 0).getDate();
    for (var n = 1; n <= length; n++) out.push(app.events.of(new Date(chosen.getFullYear(), chosen.getMonth(), n)));
    out.push(upcoming());
    return JSON.stringify(out);
  }

  function paint() {
    var box = view();
    painted = state();
    box.textContent = "";
    box.appendChild(header());
    var layout = app.el("div", { "class": "agenda-layout" });
    layout.appendChild(month());
    var side = app.el("div", { "class": "agenda-side" });
    side.appendChild(day());
    side.appendChild(next());
    layout.appendChild(side);
    box.appendChild(layout);
    app.motion.slide(box.querySelector(".segments"));
  }

  function refresh() {
    if (document.body.dataset.page === "agenda" && state() !== painted) paint();
  }

  app.agenda = {
    paint: paint,
    open: function (date) {
      if (date) chosen = date;
      if (document.body.dataset.page === "agenda") paint();
      else app.go("agenda");
    },
    start: function () {
      app.events.onChange(refresh);
      setInterval(refresh, 5000);
    }
  };
})();
