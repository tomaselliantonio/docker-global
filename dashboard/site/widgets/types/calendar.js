(function () {
  var DG = window.DG;

  function iso(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  var bubble = null;

  function eventsByDay(first) {
    var out = {};
    var length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    for (var n = 1; n <= length; n++) {
      var date = new Date(first.getFullYear(), first.getMonth(), n);
      out[iso(date)] = DG.app.events.of(date);
    }
    return out;
  }

  function closeBubble() {
    if (!bubble) return;
    bubble.remove();
    bubble = null;
  }

  // Fumetto del giorno, sopra la tessera scelta.
  function openBubble(tile, date, events) {
    closeBubble();
    var app = DG.app;
    bubble = DG.el("div", { "class": "day-pop", role: "dialog", "aria-label": "Eventi del giorno" });
    bubble.appendChild(DG.el("strong", {}, date.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })));
    bubble.appendChild(DG.el("small", {}, events.length === 1 ? "1 evento" : events.length ? events.length + " eventi" : "Niente in programma"));
    events.forEach(function (event) {
      var row = DG.el("div", { "class": "day-event" });
      row.style.setProperty("--c", event.color);
      row.appendChild(DG.el("b", {}, event.title));
      row.appendChild(DG.el("small", {}, event.time ? event.time + (event.end ? " – " + event.end : "") : "Tutto il giorno"));
      bubble.appendChild(row);
    });
    var foot = DG.el("div", { "class": "row between" });
    var open = function () { closeBubble(); app.events.create(date); };
    foot.appendChild(app.button("pill", "Aggiungi", open, "plus"));
    foot.appendChild(app.button("pill light", "Agenda →", function () { closeBubble(); app.agenda.open(date); }));
    bubble.appendChild(foot);
    bubble.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeBubble(); tile.focus(); } });
    document.body.appendChild(bubble);

    var zoom = Number(getComputedStyle(document.documentElement).getPropertyValue("--zoom")) || 1;
    var at = tile.getBoundingClientRect();
    var size = bubble.getBoundingClientRect();
    var left = Math.max(8, Math.min(at.left + at.width / 2 - size.width / 2, window.innerWidth - size.width - 8));
    var top = at.top - size.height - 8;
    if (top < 8) top = at.bottom + 8;
    bubble.style.left = left / zoom + "px";
    bubble.style.top = top / zoom + "px";
    app.motion.pop(bubble);
    foot.firstChild.focus({ preventScroll: true });
  }

  document.addEventListener("pointerdown", function (e) { if (bubble && !bubble.contains(e.target)) closeBubble(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeBubble(); });
  window.addEventListener("scroll", closeBubble, { passive: true });
  window.addEventListener("hashchange", closeBubble);

  DG.register("calendar", {
    name: "Calendario",
    description: "Il mese, con eventi e scadenze",
    icon: "M4 6h16v14H4V6Zm0 4h16M8.500 3.500v4M15.500 3.500v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01",
    sizes: ["l", "s"],
    mount: function (body, ctx) {
      var offset = 0;
      var shown = "";

      function today() {
        var now = new Date();
        body.appendChild(DG.el("div", { "class": "dgw-big" }, String(now.getDate())));
        body.appendChild(DG.el("p", { "class": "dgw-sub" }, now.toLocaleDateString("it-IT", { weekday: "long" })));
        body.appendChild(DG.el("p", { "class": "dgw-sub" }, now.toLocaleDateString("it-IT", { month: "long", year: "numeric" })));
      }

      var chosen = "";

      function move(by) {
        offset = by ? offset + by : 0;
        chosen = "";
        closeBubble();
        paint();
        var button = body.querySelector('[aria-label="' + (by > 0 ? "Mese successivo" : by < 0 ? "Mese precedente" : "Torna a oggi") + '"]');
        if (button) button.focus({ preventScroll: true });
      }

      function arrow(text, label, by) {
        var button = DG.el("button", { type: "button", "class": "cal-arrow", "aria-label": label }, text);
        button.addEventListener("click", function () { move(by); });
        return button;
      }

      function month(first, byDay) {
        var today = iso(new Date());
        var head = DG.el("div", { "class": "cal-head" });
        var add = DG.app.round("plus", "Nuovo evento", function () { DG.app.events.create(); });
        head.appendChild(DG.el("h3", {}, "Calendario"));
        head.appendChild(add);
        body.appendChild(head);

        var header = DG.el("div", { "class": "cal-month" });
        var name = first.toLocaleDateString("it-IT", first.getFullYear() === new Date().getFullYear() ? { month: "long" } : { month: "long", year: "numeric" });
        var title = DG.el("button", { type: "button", "class": "cal-name", "aria-label": "Torna a oggi" }, name);
        title.addEventListener("click", function () { move(0); });
        header.appendChild(arrow("←", "Mese precedente", -1));
        header.appendChild(title);
        header.appendChild(arrow("→", "Mese successivo", 1));
        body.appendChild(header);

        var grid = DG.el("div", { "class": "cal-grid" });
        Object.keys(byDay).forEach(function (key, i) {
          var date = new Date(first.getFullYear(), first.getMonth(), i + 1);
          var events = byDay[key];
          var own = events.filter(function (e) { return !e.lesson; });
          var tile = DG.el("button", { type: "button", "class": "cal-day" }, String(i + 1));
          var label = date.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
          if (own.length) {
            tile.classList.add("busy");
            tile.style.setProperty("--c", own[0].color);
            label += ": " + own.map(function (e) { return e.title; }).join(", ");
          } else if (events.length) tile.classList.add("lesson");
          if (key === today) tile.setAttribute("aria-current", "date");
          if (key === (chosen || today)) tile.classList.add("chosen");
          tile.title = label;
          tile.setAttribute("aria-label", label);
          tile.addEventListener("click", function () {
            chosen = key;
            Array.prototype.forEach.call(grid.children, function (other) { other.classList.toggle("chosen", other === tile); });
            openBubble(tile, date, events);
          });
          grid.appendChild(tile);
        });
        body.appendChild(grid);
      }

      function paint() {
        var now = new Date();
        var first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
        var byDay = ctx.size === "s" ? {} : eventsByDay(first);
        var key = iso(new Date()) + "|" + offset + "|" + JSON.stringify(byDay);
        if (key === shown) return;
        shown = key;
        body.textContent = "";
        if (ctx.size === "s") today();
        else month(first, byDay);
      }

      paint();
      return { tick: paint };
    }
  });
})();
