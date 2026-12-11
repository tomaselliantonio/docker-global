(function () {
  var DG = window.DG;

  DG.register("todo", {
    name: "Cose da fare",
    description: "Una lista con le spunte",
    icon: "M4 6.500 5.500 8 8.500 5M4 16.500 5.500 18l3-3M12 7h8M12 17h8",
    sizes: ["l", "m"],
    filled: function (data) { return Array.isArray(data.list) && data.list.length > 0; },
    mount: function (body, ctx) {
      var data = ctx.data;
      if (!Array.isArray(data.list)) data.list = [];
      var list = DG.el("ul", { "class": "dgw-list" });
      var form = DG.el("form", { "class": "dgw-row" });
      var input = DG.el("input", { type: "text", maxlength: "120", placeholder: "Nuova attività", "aria-label": "Nuova attività" });
      form.appendChild(input);
      form.appendChild(DG.el("button", { type: "submit", "class": "dgw-button", "aria-label": "Aggiungi" }, "+"));
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var text = input.value.trim();
        if (!text) return;
        data.list.push({ text: text, done: false });
        input.value = "";
        ctx.save();
        paint();
        list.scrollTop = list.scrollHeight;
      });
      body.appendChild(list);
      body.appendChild(form);

      function paint() {
        list.textContent = "";
        if (!data.list.length) list.appendChild(DG.el("li", { "class": "dgw-empty" }, "Niente in lista"));
        data.list.forEach(function (task) {
          var row = DG.el("li");
          var label = DG.el("label");
          var check = DG.el("input", { type: "checkbox" });
          check.checked = !!task.done;
          check.addEventListener("change", function () {
            task.done = check.checked;
            ctx.save();
          });
          label.appendChild(check);
          label.appendChild(DG.el("span", {}, String(task.text)));
          row.appendChild(label);
          var remove = DG.button("×", function () {
            data.list.splice(data.list.indexOf(task), 1);
            ctx.save();
            paint();
          }, "dgw-x");
          remove.setAttribute("aria-label", "Elimina " + task.text);
          row.appendChild(remove);
          list.appendChild(row);
        });
      }

      paint();
    }
  });
})();
