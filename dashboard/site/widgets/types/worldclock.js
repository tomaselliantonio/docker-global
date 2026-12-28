(function () {
  var DG = window.DG;
  var CITIES = {
    "America/Los_Angeles": "San Francisco", "America/New_York": "New York", "America/Sao_Paulo": "San Paolo",
    "UTC": "UTC", "Europe/London": "Londra", "Europe/Rome": "Roma", "Europe/Helsinki": "Helsinki",
    "Africa/Cairo": "Il Cairo", "Asia/Dubai": "Dubai", "Asia/Kolkata": "India", "Asia/Shanghai": "Shanghai",
    "Asia/Tokyo": "Tokyo", "Australia/Sydney": "Sydney", "Pacific/Auckland": "Auckland"
  };
  var DEFAULTS = ["America/New_York", "Asia/Tokyo"];

  function wall(date, zone) {
    var parts = {};
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
      .formatToParts(date).forEach(function (part) { parts[part.type] = Number(part.value); });
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  }

  function difference(zone) {
    var now = new Date();
    var there = new Date(wall(now, zone));
    var here = new Date(wall(now));
    var minutes = Math.round((there - here) / 60000);
    var day = Math.round((Date.UTC(there.getUTCFullYear(), there.getUTCMonth(), there.getUTCDate()) - Date.UTC(here.getUTCFullYear(), here.getUTCMonth(), here.getUTCDate())) / 86400000);
    var size = Math.abs(minutes);
    var gap = !size ? "stessa ora" : (minutes > 0 ? "+" : "−") + Math.floor(size / 60) + (size % 60 ? ":" + String(size % 60).padStart(2, "0") : "") + " h";
    return (day > 0 ? "domani, " : day < 0 ? "ieri, " : "") + gap;
  }

  DG.register("worldclock", {
    name: "Orologi dal mondo",
    description: "Che ora è altrove",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    sizes: ["m", "s", "l"],
    mount: function (body, ctx) {
      var data = ctx.data;
      if (!Array.isArray(data.zones)) data.zones = DEFAULTS.slice();
      data.zones = data.zones.filter(function (zone) { return Object.prototype.hasOwnProperty.call(CITIES, zone); });
      var editing = false;
      var times = [];

      function edit() {
        body.textContent = "";
        times = [];
        var add = DG.el("select", { "aria-label": "Aggiungi una città" });
        add.appendChild(DG.el("option", { value: "" }, "Aggiungi una città…"));
        Object.keys(CITIES).forEach(function (zone) {
          if (data.zones.indexOf(zone) < 0) add.appendChild(DG.el("option", { value: zone }, CITIES[zone]));
        });
        add.addEventListener("change", function () {
          if (!add.value) return;
          data.zones.push(add.value);
          ctx.save();
          edit();
          body.querySelector("select").focus();
        });
        var list = DG.el("ul", { "class": "dgw-list" });
        data.zones.forEach(function (zone) {
          var item = DG.el("li");
          item.appendChild(DG.el("span", { "class": "dgw-clip" }, CITIES[zone]));
          var remove = DG.button("×", function () {
            data.zones.splice(data.zones.indexOf(zone), 1);
            ctx.save();
            edit();
          }, "dgw-x");
          remove.setAttribute("aria-label", "Togli " + CITIES[zone]);
          item.appendChild(remove);
          list.appendChild(item);
        });
        body.appendChild(add);
        body.appendChild(list);
        body.appendChild(DG.button("Fatto", function () {
          editing = false;
          show();
        }, "dgw-link"));
      }

      function show() {
        body.textContent = "";
        var list = DG.el("ul", { "class": "dgw-list" });
        times = data.zones.map(function (zone) {
          var item = DG.el("li");
          var text = DG.el("div", { "class": "dgw-name" });
          text.appendChild(DG.el("span", {}, CITIES[zone]));
          var gap = DG.el("small");
          text.appendChild(gap);
          var time = DG.el("time");
          item.appendChild(text);
          item.appendChild(time);
          list.appendChild(item);
          return { zone: zone, gap: gap, time: time };
        });
        if (!data.zones.length) list.appendChild(DG.el("li", { "class": "dgw-empty" }, "Nessuna città"));
        body.appendChild(list);
        body.appendChild(DG.button("Modifica città", function () {
          editing = true;
          edit();
        }, "dgw-link"));
        paint();
      }

      function paint() {
        if (editing) return;
        times.forEach(function (clock) {
          var text = new Date().toLocaleTimeString("it-IT", { timeZone: clock.zone, hour: "2-digit", minute: "2-digit" });
          if (clock.time.textContent === text) return;
          clock.time.textContent = text;
          clock.gap.textContent = difference(clock.zone);
        });
      }

      show();
      return { tick: paint };
    }
  });
})();
