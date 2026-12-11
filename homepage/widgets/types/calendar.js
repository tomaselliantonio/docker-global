(function () {
  var DG = window.DG;

  function iso(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function deadlines() {
    var out = {};
    DG.items().forEach(function (item) {
      if (item.type !== "countdown" || !item.data.date) return;
      out[item.data.date] = (out[item.data.date] ? out[item.data.date] + ", " : "") + (item.data.title || "Scadenza");
    });
    return out;
  }

  DG.register("calendar", {
    name: "Calendario",
    description: "Il mese, con le tue scadenze",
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

      function move(by) {
        offset = by ? offset + by : 0;
        paint();
        var label = by > 0 ? "Mese successivo" : by < 0 ? "Mese precedente" : "Torna a oggi";
        var button = body.querySelector('[aria-label^="' + label + '"]');
        if (button) button.focus({ preventScroll: true });
      }

      function month(marks) {
        var now = new Date();
        var first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
        var header = DG.el("div", { "class": "dgw-month" });
        var back = DG.button("‹", function () { move(-1); });
        back.setAttribute("aria-label", "Mese precedente");
        var name = first.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
        var title = DG.button(name, function () { move(0); }, "dgw-month-name");
        title.setAttribute("aria-label", "Torna a oggi, ora " + name);
        var next = DG.button("›", function () { move(1); });
        next.setAttribute("aria-label", "Mese successivo");
        header.appendChild(back);
        header.appendChild(title);
        header.appendChild(next);
        body.appendChild(header);

        var grid = DG.el("div", { "class": "dgw-days" });
        ["L", "M", "M", "G", "V", "S", "D"].forEach(function (day) { grid.appendChild(DG.el("b", { "aria-hidden": "true" }, day)); });
        var blank = (first.getDay() + 6) % 7;
        var length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        for (var i = 0; i < blank; i++) grid.appendChild(DG.el("span"));
        for (var n = 1; n <= length; n++) {
          var key = iso(new Date(first.getFullYear(), first.getMonth(), n));
          var cell = DG.el("span", {}, String(n));
          if (key === iso(now)) cell.setAttribute("aria-current", "date");
          if (marks[key]) {
            cell.className = "dgw-mark";
            cell.title = marks[key];
            cell.setAttribute("aria-label", n + ": " + marks[key]);
          }
          grid.appendChild(cell);
        }
        body.appendChild(grid);
      }

      function paint() {
        var marks = ctx.size === "s" ? {} : deadlines();
        var key = iso(new Date()) + "|" + offset + "|" + JSON.stringify(marks);
        if (key === shown) return;
        shown = key;
        body.textContent = "";
        if (ctx.size === "s") today();
        else month(marks);
      }

      paint();
      return { tick: paint };
    }
  });
})();
