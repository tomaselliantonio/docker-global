(function () {
  var DG = window.DG;

  DG.register("note", {
    name: "Nota rapida",
    description: "Un appunto che si salva da solo",
    icon: "M5 4h14v11l-5 5H5V4Zm14 11h-5v5M8 9h8M8 12.500h5",
    sizes: ["m", "s", "l"],
    filled: function (data) { return !!(data.text && data.text.trim()); },
    mount: function (body, ctx) {
      var area = DG.el("textarea", { maxlength: "5000", placeholder: "Scrivi qui…", "aria-label": "Nota" });
      area.value = ctx.data.text || "";
      area.addEventListener("input", function () {
        ctx.data.text = area.value;
        ctx.save();
      });
      body.appendChild(area);
    }
  });
})();
