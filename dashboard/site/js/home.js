(function () {
  var app = window.DG.app;
  var painted = "";

  function today() {
    var now = new Date();
    var list = app.events.of(now);
    var key = JSON.stringify([list, now.getDate()]);
    if (key === painted) return;
    painted = key;
    var box = document.getElementById("agenda");
    box.textContent = "";
    var head = app.el("div", { "class": "row between" });
    var titles = app.el("div");
    titles.appendChild(app.el("h2", {}, "Oggi"));
    titles.appendChild(app.el("p", { "class": "muted" }, now.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "short" })));
    head.appendChild(titles);
    head.appendChild(app.round("plus", "Nuovo evento", function () { app.events.create(); }));
    box.appendChild(head);
    var lines = app.el("div", { "class": "stack" });
    list.forEach(function (event) {
      var row = app.el("div", { "class": "slot" });
      row.appendChild(app.el("time", {}, event.time || "––:––"));
      var item = app.el("div");
      item.style.setProperty("--c", event.color);
      item.appendChild(app.el("strong", {}, event.title));
      item.appendChild(app.el("small", {}, event.time ? event.time + (event.end ? " – " + event.end : "") : "Tutto il giorno"));
      row.appendChild(item);
      lines.appendChild(row);
    });
    if (!list.length) lines.appendChild(app.el("p", { "class": "muted" }, "Niente in programma."));
    box.appendChild(lines);
  }

  app.home = {
    start: function () {
      app.events.onChange(today);
      today();
      setInterval(today, 5000);
    }
  };
})();
