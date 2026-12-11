(function () {
  var DG = window.DG;

  function address(value) {
    var text = value.trim();
    if (!text || (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text) && !/^https?:/i.test(text))) return null;
    if (!/^https?:\/\//i.test(text)) text = (/^[^\/]*(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(text) ? "http://" : "https://") + text;
    try {
      var url = new URL(text);
      return url.protocol === "http:" || url.protocol === "https:" ? url : null;
    } catch (e) {
      return null;
    }
  }

  DG.register("links", {
    name: "Link preferiti",
    description: "Le tue scorciatoie",
    icon: "M10 14a4 4 0 0 0 6 .500l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.500l-3 3a4 4 0 0 0 5.700 5.700L12 17",
    sizes: ["m", "s", "l"],
    filled: function (data) { return Array.isArray(data.links) && data.links.length > 0; },
    mount: function (body, ctx) {
      var data = ctx.data;
      if (!Array.isArray(data.links)) data.links = [];
      var editing = false;

      function edit() {
        body.textContent = "";
        var form = DG.el("form", { "class": "dgw-form" });
        var url = DG.el("input", { type: "text", maxlength: "500", required: "", placeholder: "Indirizzo", "aria-label": "Indirizzo" });
        var name = DG.el("input", { type: "text", maxlength: "30", placeholder: "Nome", "aria-label": "Nome" });
        var error = DG.el("p", { "class": "dgw-sub", role: "status" });
        form.appendChild(url);
        form.appendChild(name);
        var buttons = DG.el("div", { "class": "dgw-row" });
        buttons.appendChild(DG.el("button", { type: "submit", "class": "dgw-button dgw-primary" }, "Aggiungi"));
        buttons.appendChild(DG.button("Chiudi", function () {
          editing = false;
          show();
        }));
        form.appendChild(buttons);
        form.appendChild(error);
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var target = address(url.value);
          if (!target) {
            error.textContent = "Indirizzo non valido";
            return;
          }
          data.links.push({ url: target.href, name: name.value.trim() || target.hostname.replace(/^www\./, "") });
          ctx.save();
          edit();
          body.querySelector("input").focus();
        });

        var list = DG.el("ul", { "class": "dgw-list" });
        data.links.forEach(function (link) {
          var item = DG.el("li");
          item.appendChild(DG.el("span", { "class": "dgw-clip" }, String(link.name)));
          var remove = DG.button("×", function () {
            data.links.splice(data.links.indexOf(link), 1);
            ctx.save();
            edit();
          }, "dgw-x");
          remove.setAttribute("aria-label", "Elimina " + link.name);
          item.appendChild(remove);
          list.appendChild(item);
        });
        var scroll = DG.el("div", { "class": "dgw-scroll" });
        scroll.appendChild(form);
        scroll.appendChild(list);
        body.appendChild(scroll);
      }

      function show() {
        body.textContent = "";
        var grid = DG.el("div", { "class": "dgw-links" });
        data.links.forEach(function (link) {
          var target = address(String(link.url));
          if (!target) return;
          var anchor = DG.el("a", { href: target.href, target: "_blank", rel: "noopener noreferrer", title: target.href });
          anchor.appendChild(DG.el("i", { "aria-hidden": "true" }, String(link.name).charAt(0).toUpperCase()));
          anchor.appendChild(DG.el("span", {}, String(link.name)));
          grid.appendChild(anchor);
        });
        if (!data.links.length) grid.appendChild(DG.el("p", { "class": "dgw-sub" }, "Nessun link"));
        body.appendChild(grid);
        body.appendChild(DG.button("Modifica link", function () {
          editing = true;
          edit();
          body.querySelector("input").focus();
        }, "dgw-link"));
      }

      show();
    }
  });
})();
