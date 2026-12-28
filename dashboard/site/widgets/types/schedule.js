(function () {
  var DG = window.DG;
  var DAYS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

  function weekday() {
    return (new Date().getDay() + 6) % 7;
  }

  function clock() {
    var now = new Date();
    return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  }

  function finish(lesson) {
    if (lesson.end) return lesson.end;
    var minutes = Math.min(23 * 60 + 59, Number(lesson.start.slice(0, 2)) * 60 + Number(lesson.start.slice(3, 5)) + 60);
    return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
  }

  function next(lessons) {
    var today = weekday();
    var now = clock();
    for (var ahead = 0; ahead <= 7; ahead++) {
      var day = (today + ahead) % 7;
      var found = lessons.filter(function (l) { return l.day === day && (ahead || finish(l) > now); });
      if (found.length) return { day: day, ahead: ahead, lessons: found };
    }
    return null;
  }

  DG.register("schedule", {
    name: "Orario lezioni",
    description: "Le lezioni di oggi o le prossime",
    icon: "M3 9l9-4 9 4-9 4-9-4Zm4 2v5c3 2.500 7 2.500 10 0v-5M21 9v6",
    sizes: ["l", "m"],
    filled: function (data) { return Array.isArray(data.lessons) && data.lessons.length > 0; },
    mount: function (body, ctx) {
      var data = ctx.data;
      data.lessons = (Array.isArray(data.lessons) ? data.lessons : []).filter(function (l) {
        return l && DAYS[l.day] && /^\d\d:\d\d$/.test(l.start);
      });
      var editing = false;
      var shown = "";

      function sort() {
        data.lessons.sort(function (a, b) { return a.day - b.day || String(a.start).localeCompare(b.start); });
      }

      function row(lesson, detail) {
        var item = DG.el("li");
        var text = DG.el("div", { "class": "dgw-name" });
        text.appendChild(DG.el("span", {}, String(lesson.name)));
        text.appendChild(DG.el("small", {}, detail));
        item.appendChild(text);
        return item;
      }

      function hours(lesson) {
        return lesson.start + (lesson.end ? "–" + lesson.end : "") + (lesson.room ? " · " + lesson.room : "");
      }

      function edit() {
        body.textContent = "";
        var form = DG.el("form", { "class": "dgw-form" });
        var day = DG.el("select", { "aria-label": "Giorno" });
        DAYS.forEach(function (name, index) { day.appendChild(DG.el("option", { value: index }, name)); });
        day.value = data.last === undefined ? weekday() : data.last;
        var name = DG.el("input", { type: "text", maxlength: "40", required: "", placeholder: "Materia", "aria-label": "Materia" });
        var start = DG.el("input", { type: "time", required: "", "aria-label": "Inizio" });
        var end = DG.el("input", { type: "time", "aria-label": "Fine" });
        var room = DG.el("input", { type: "text", maxlength: "20", placeholder: "Aula", "aria-label": "Aula" });
        [[day, name], [start, end, room]].forEach(function (fields) {
          var line = DG.el("div", { "class": "dgw-row" });
          fields.forEach(function (field) { line.appendChild(field); });
          form.appendChild(line);
        });
        var buttons = DG.el("div", { "class": "dgw-row" });
        buttons.appendChild(DG.el("button", { type: "submit", "class": "dgw-button dgw-primary" }, "Aggiungi"));
        buttons.appendChild(DG.button("Chiudi", function () {
          editing = false;
          shown = "";
          paint();
        }));
        form.appendChild(buttons);
        var error = DG.el("p", { "class": "dgw-sub", role: "status" });
        form.appendChild(error);
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          if (!name.value.trim() || !start.value) {
            error.textContent = "Scrivi materia e orario di inizio";
            return;
          }
          if (end.value && end.value <= start.value) {
            error.textContent = "La fine deve venire dopo l'inizio";
            return;
          }
          data.last = Number(day.value);
          data.lessons.push({ day: data.last, name: name.value.trim(), start: start.value, end: end.value, room: room.value.trim() });
          sort();
          ctx.save();
          edit();
          body.querySelector('input[aria-label="Materia"]').focus();
        });

        var list = DG.el("ul", { "class": "dgw-list" });
        data.lessons.forEach(function (lesson) {
          var item = row(lesson, DAYS[lesson.day] + " · " + hours(lesson));
          var remove = DG.button("×", function () {
            data.lessons.splice(data.lessons.indexOf(lesson), 1);
            ctx.save();
            edit();
          }, "dgw-x");
          remove.setAttribute("aria-label", "Elimina " + lesson.name);
          item.appendChild(remove);
          list.appendChild(item);
        });
        var scroll = DG.el("div", { "class": "dgw-scroll" });
        scroll.appendChild(form);
        scroll.appendChild(list);
        body.appendChild(scroll);
      }

      function paint() {
        if (editing) return;
        var found = next(data.lessons);
        var now = clock();
        var key = JSON.stringify([found, data.lessons.length, found && found.lessons.map(function (l) { return l.start <= now; })]);
        if (key === shown) return;
        shown = key;
        body.textContent = "";
        var list = DG.el("ul", { "class": "dgw-list" });
        if (!found) {
          list.appendChild(DG.el("li", { "class": "dgw-empty" }, "Nessuna lezione in orario"));
        } else {
          var when = found.ahead === 0 ? "Oggi" : found.ahead === 1 ? "Domani" : DAYS[found.day];
          body.appendChild(DG.el("p", { "class": "dgw-sub" }, when));
          found.lessons.forEach(function (lesson) {
            var item = row(lesson, hours(lesson));
            if (found.ahead === 0 && lesson.start <= now) {
              item.className = "dgw-now";
              item.appendChild(DG.el("em", {}, "Ora"));
            }
            list.appendChild(item);
          });
        }
        body.appendChild(list);
        body.appendChild(DG.button("Modifica orario", function () {
          editing = true;
          edit();
        }, "dgw-link"));
      }

      paint();
      return { tick: paint };
    }
  });
})();
