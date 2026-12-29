(function () {
  var app = window.DG.app;
  var TASKS = "dg-tasks";
  var NOTE = "dg-note";

  // Liste e appunti scritti nei vecchi widget passano qui la prima volta.
  function migrate() {
    var old = app.read("dg-widgets", {}).items || [];
    var data = function (type) {
      return old.filter(function (w) { return w.type === type && w.data; }).map(function (w) { return w.data; });
    };
    if (localStorage.getItem(TASKS) === null) {
      var list = data("todo").reduce(function (all, d) { return all.concat(Array.isArray(d.list) ? d.list : []); }, []);
      if (list.length) app.write(TASKS, list);
    }
    if (localStorage.getItem(NOTE) === null) {
      var text = data("note").map(function (d) { return d.text || ""; }).filter(Boolean).join("\n\n");
      if (text) app.write(NOTE, text);
    }
  }

  function tasks() {
    return app.read(TASKS, []).filter(function (t) { return t && typeof t.text === "string"; });
  }

  function panel(title, subtitle) {
    var node = app.el("div", { "class": "panel glass agenda-extra" });
    var titles = app.el("div");
    titles.appendChild(app.el("h2", {}, title));
    titles.appendChild(app.el("p", { "class": "muted" }, subtitle));
    node.appendChild(titles);
    return node;
  }

  function todo() {
    var node = panel("Cose da fare", "La tua lista");
    var list = app.el("ul", { "class": "tasks" });
    var form = app.el("form", { "class": "row nowrap" });
    var input = app.el("input", { type: "text", maxlength: "120", placeholder: "Nuova attività", "aria-label": "Nuova attività" });
    form.appendChild(input);
    var add = app.el("button", { type: "submit", "class": "round", "aria-label": "Aggiungi" });
    add.appendChild(app.icon("plus"));
    form.appendChild(add);

    function change(run) {
      var saved = tasks();
      run(saved);
      app.write(TASKS, saved);
      paint();
    }

    function paint() {
      var saved = tasks();
      list.textContent = "";
      if (!saved.length) list.appendChild(app.el("li", { "class": "muted" }, "Niente in lista."));
      saved.forEach(function (task, i) {
        var row = app.el("li");
        var label = app.el("label");
        var check = app.el("input", { type: "checkbox" });
        check.checked = !!task.done;
        check.addEventListener("change", function () {
          change(function (all) { all[i].done = check.checked; });
          var again = list.querySelectorAll("input")[i];
          if (again) again.focus({ preventScroll: true });
        });
        label.appendChild(check);
        label.appendChild(app.el("span", {}, task.text));
        row.appendChild(label);
        row.appendChild(app.round("close", "Elimina " + task.text, function () {
          change(function (all) { all.splice(i, 1); });
          input.focus({ preventScroll: true });
        }));
        list.appendChild(row);
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      change(function (all) { all.push({ text: text, done: false }); });
      list.scrollTop = list.scrollHeight;
    });
    node.appendChild(list);
    node.appendChild(form);
    window.addEventListener("storage", function (e) { if (e.key === TASKS || e.key === null) paint(); });
    paint();
    return node;
  }

  function note() {
    var node = panel("Nota rapida", "Si salva da sola");
    var area = app.el("textarea", { "class": "note", maxlength: "5000", placeholder: "Scrivi qui…", "aria-label": "Nota" });
    area.value = app.read(NOTE, "");
    area.addEventListener("input", function () { app.write(NOTE, area.value); });
    window.addEventListener("storage", function (e) { if (e.key === NOTE || e.key === null) area.value = app.read(NOTE, ""); });
    node.appendChild(area);
    return node;
  }

  app.tasks = {
    build: function () {
      migrate();
      var box = app.el("div", { "class": "agenda-extras" });
      box.appendChild(todo());
      box.appendChild(note());
      return box;
    }
  };
})();
