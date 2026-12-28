(function () {
  var DG = window.DG;
  var app = DG.app;
  var KEY = "dg-events";
  var COLORS = { "#6fa0e0": "Blu", "#f06b6b": "Rosso", "#eab04a": "Giallo", "#6152e8": "Viola", "#3fbf8a": "Verde" };
  var listeners = [];

  function iso(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function all() {
    return app.read(KEY, []).filter(function (e) { return e && typeof e.date === "string" && typeof e.title === "string"; });
  }

  function save(list) {
    app.write(KEY, list);
    listeners.forEach(function (run) { run(); });
  }

  function of(date) {
    var key = iso(date);
    var out = all().filter(function (e) { return e.date === key; });
    DG.items().forEach(function (item) {
      if (item.type === "countdown" && item.data.date === key) out.push({ title: item.data.title || "Scadenza", time: "", color: "#f06b6b" });
      if (item.type !== "schedule") return;
      (item.data.lessons || []).forEach(function (lesson) {
        if (lesson.day === (date.getDay() + 6) % 7) out.push({ title: lesson.name, time: lesson.start, end: lesson.end, color: "#3fbf8a", lesson: true });
      });
    });
    return out.sort(function (a, b) { return String(a.time).localeCompare(String(b.time)); });
  }

  function create(date) {
    app.modal("Nuovo evento", function (dialog, modal) {
      var form = app.el("form", { "class": "ask" });
      form.appendChild(app.el("h2", {}, "Nuovo evento"));
      var title = app.el("input", { type: "text", maxlength: "60", required: "", placeholder: "Titolo", "aria-label": "Titolo" });
      var day = app.el("input", { type: "date", required: "", "aria-label": "Giorno" });
      day.value = iso(date || new Date());
      var hours = app.el("div", { "class": "row" });
      var from = app.el("input", { type: "time", "aria-label": "Inizio" });
      var to = app.el("input", { type: "time", "aria-label": "Fine" });
      hours.appendChild(from);
      hours.appendChild(to);
      var color = Object.keys(COLORS)[0];
      var swatches = app.el("div", { "class": "swatches" });
      Object.keys(COLORS).forEach(function (value) {
        var button = app.button("swatch", "", function () {
          color = value;
          Array.prototype.forEach.call(swatches.children, function (b) { b.setAttribute("aria-pressed", b === button); });
        });
        button.style.background = value;
        button.setAttribute("aria-label", COLORS[value]);
        button.setAttribute("aria-pressed", value === color);
        swatches.appendChild(button);
      });
      [title, day, hours, swatches].forEach(function (node) { form.appendChild(node); });
      var existing = app.el("div", { "class": "stack" });
      function paintExisting() {
        existing.textContent = "";
        all().filter(function (e) { return e.date === day.value; }).forEach(function (event) {
        var row = app.el("div", { "class": "line" });
        row.appendChild(app.el("span", {}, (event.time ? event.time + " · " : "") + event.title));
        row.appendChild(app.round("close", "Elimina " + event.title, function () {
          save(all().filter(function (e) { return e.id !== event.id; }));
          row.remove();
        }));
        existing.appendChild(row);
        });
      }
      day.addEventListener("input", paintExisting);
      paintExisting();
      var error = app.el("p", { role: "status" });
      form.appendChild(existing);
      form.appendChild(error);
      var row = app.el("div", { "class": "row end" });
      row.appendChild(app.button("pill", "Annulla", modal.close));
      row.appendChild(app.el("button", { type: "submit", "class": "pill primary" }, "Conferma"));
      form.appendChild(row);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!title.value.trim()) return;
        if (to.value && from.value && to.value <= from.value) {
          error.textContent = "La fine deve venire dopo l'inizio";
          return;
        }
        save(all().concat({ id: "e" + Date.now().toString(36), date: day.value, time: from.value, end: to.value, title: title.value.trim(), color: color }));
        modal.close();
      });
      dialog.appendChild(form);
    }, "small");
  }

  function remove(id) { save(all().filter(function (e) { return e.id !== id; })); }

  app.events = { iso: iso, of: of, create: create, remove: remove, onChange: function (run) { listeners.push(run); } };
})();
