(function () {
  var DG = window.DG;

  function daysTo(value) {
    var parts = value.split("-").map(Number);
    var now = new Date();
    return Math.round((Date.UTC(parts[0], parts[1] - 1, parts[2]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  }

  DG.register("countdown", {
    name: "Conto alla rovescia",
    description: "Giorni a un esame o a una consegna",
    icon: "M5 6h14v14H5V6Zm0 4h14M8.500 3.500v4M15.500 3.500v4",
    sizes: ["s", "m"],
    filled: function (data) { return !!data.date; },
    mount: function (body, ctx) {
      var data = ctx.data;
      var shown = "";

      function edit() {
        body.textContent = "";
        shown = "";
        var form = DG.el("form", { "class": "dgw-form" });
        var title = DG.el("input", { type: "text", maxlength: "40", placeholder: "Che cosa aspetti?", "aria-label": "Nome" });
        var date = DG.el("input", { type: "date", required: "", "aria-label": "Data" });
        title.value = data.title || "";
        date.value = data.date || "";
        form.appendChild(title);
        form.appendChild(date);
        form.appendChild(DG.el("button", { type: "submit", "class": "dgw-button dgw-primary" }, "Salva"));
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          if (!date.value) return;
          data.title = title.value.trim();
          data.date = date.value;
          ctx.save();
          show();
        });
        body.appendChild(form);
      }

      function show() {
        var days = daysTo(data.date);
        var key = data.date + "|" + days + "|" + data.title;
        if (key === shown) return;
        shown = key;
        body.textContent = "";
        body.appendChild(DG.el("div", { "class": "dgw-big" }, days === 0 ? "Oggi" : String(Math.abs(days))));
        var unit = Math.abs(days) === 1 ? "giorno" : "giorni";
        var when = days > 0 ? unit + " a" : days < 0 ? unit + " da" : "è il giorno di";
        var day = new Date(data.date + "T00:00").toLocaleDateString("it-IT", { day: "numeric", month: "long" });
        body.appendChild(DG.el("p", { "class": "dgw-sub" }, when + " " + (data.title || day)));
        var change = DG.button("Modifica", edit, "dgw-link");
        change.title = day;
        body.appendChild(change);
      }

      if (data.date) show();
      else edit();
      return { tick: function () { if (shown) show(); } };
    }
  });
})();
