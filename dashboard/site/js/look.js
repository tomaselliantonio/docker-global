(function () {
  var DG = window.DG;
  var app = DG.app;
  var KEY = "dg-glass";
  var WALLS = { salotto: "Salotto", lago: "Lago", dune: "Dune", notte: "Notte", aurora: "Aurora", sabbia: "Sabbia", deserto: "Deserto" };
  var COLORS = { "#0a84ff": "Blu", "#30b0a0": "Turchese", "#32a852": "Verde", "#f5a623": "Ambra", "#ff6b3d": "Arancio", "#ff375f": "Rosa", "#8e8e93": "Grigio" };
  var SLIDERS = {
    blur: { name: "Sfocatura del vetro", min: 0, max: 60, unit: "px" },
    tint: { name: "Intensità del vetro", min: 5, max: 70, unit: "%" },
    dim: { name: "Oscura lo sfondo", min: 0, max: 70, unit: "%" },
    zoom: { name: "Zoom interfaccia", min: 80, max: 125, unit: "%" }
  };
  var DEFAULTS = { wall: "salotto", accent: "#0a84ff", blur: 34, tint: 14, dim: 10, zoom: 100, calm: false };
  var prefs = load();
  var customUrl = null;

  function has(list, key) { return Object.prototype.hasOwnProperty.call(list, key); }

  function load() {
    var saved = app.read(KEY, {});
    var out = {
      wall: saved.wall === "custom" || has(WALLS, saved.wall) ? saved.wall : DEFAULTS.wall,
      accent: has(COLORS, saved.accent) ? saved.accent : DEFAULTS.accent,
      calm: saved.calm === true
    };
    Object.keys(SLIDERS).forEach(function (key) {
      var value = saved[key];
      out[key] = typeof value === "number" && value >= SLIDERS[key].min && value <= SLIDERS[key].max ? value : DEFAULTS[key];
    });
    return out;
  }

  function change(key, value) {
    prefs[key] = value;
    app.write(KEY, prefs);
    apply();
  }

  function store(mode, action) {
    return new Promise(function (resolve, reject) {
      var open = indexedDB.open("docker-global", 1);
      open.onupgradeneeded = function () { open.result.createObjectStore("files"); };
      open.onerror = function () { reject(open.error); };
      open.onsuccess = function () {
        var db = open.result;
        var tx = db.transaction("files", mode);
        var request = action(tx.objectStore("files"));
        tx.oncomplete = function () { db.close(); resolve(request.result); };
        tx.onerror = tx.onabort = function () { db.close(); reject(tx.error); };
      };
    });
  }

  function importImage(file) {
    return createImageBitmap(file).then(function (image) {
      var scale = Math.min(1, 2560 / Math.max(image.width, image.height));
      var canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error("immagine")); }, "image/webp", 0.85);
      });
    }).then(function (blob) {
      return store("readwrite", function (files) { return files.put(blob, "wallpaper"); });
    });
  }

  function wallpaper() {
    var img = document.getElementById("wall");
    var show = function (src) { if (img.getAttribute("src") !== src) img.setAttribute("src", src); };
    if (prefs.wall !== "custom") return show("/wallpapers/" + prefs.wall + ".webp");
    if (customUrl) return show(customUrl);
    store("readonly", function (files) { return files.get("wallpaper"); }).then(function (blob) {
      if (prefs.wall !== "custom") return;
      if (!blob) return change("wall", DEFAULTS.wall);
      customUrl = URL.createObjectURL(blob);
      show(customUrl);
    }).catch(function () { show("/wallpapers/" + DEFAULTS.wall + ".webp"); });
  }

  function fit() {
    var auto = window.innerWidth > 900 ? Math.min(window.innerWidth / 1600, window.innerHeight / 900) : 1;
    document.documentElement.style.setProperty("--zoom", Math.min(1.5, Math.max(0.8, auto)) * prefs.zoom / 100);
  }

  function apply() {
    var style = document.documentElement.style;
    style.setProperty("--dg-accent", prefs.accent);
    style.setProperty("--blur", prefs.blur + "px");
    style.setProperty("--tint", prefs.tint + "%");
    style.setProperty("--dim", prefs.dim / 100);
    fit();
    document.documentElement.toggleAttribute("data-calm", prefs.calm);
    wallpaper();
  }

  function card(title, hint) {
    var box = app.el("div", { "class": "setting" });
    box.appendChild(app.el("h3", {}, title));
    if (hint) box.appendChild(app.el("p", {}, hint));
    return box;
  }

  function appearance(panel, redraw) {
    var grid = app.el("div", { "class": "setting-grid" });
    Object.keys(SLIDERS).forEach(function (key) {
      var slider = SLIDERS[key];
      var box = card(slider.name);
      var value = app.el("output", {}, prefs[key] + slider.unit);
      var input = app.el("input", { type: "range", min: slider.min, max: slider.max, "aria-label": slider.name });
      input.value = prefs[key];
      input.addEventListener("input", function () { value.textContent = input.value + slider.unit; });
      input.addEventListener(key === "zoom" ? "change" : "input", function () { change(key, Number(input.value)); });
      box.appendChild(value);
      box.appendChild(input);
      grid.appendChild(box);
    });
    var calm = card("Riduci il movimento", "Spegne le transizioni");
    var toggle = app.button("switch", "", function () {
      change("calm", !prefs.calm);
      toggle.setAttribute("aria-checked", prefs.calm);
    });
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", prefs.calm);
    toggle.setAttribute("aria-label", "Riduci il movimento");
    calm.appendChild(toggle);
    grid.appendChild(calm);
    panel.appendChild(grid);

    var colors = card("Colore d'accento");
    var swatches = app.el("div", { "class": "swatches" });
    Object.keys(COLORS).forEach(function (color) {
      var button = app.button("swatch", "", function () {
        change("accent", color);
        redraw();
      });
      button.style.background = color;
      button.setAttribute("aria-label", COLORS[color]);
      button.setAttribute("aria-pressed", prefs.accent === color);
      swatches.appendChild(button);
    });
    colors.appendChild(swatches);
    panel.appendChild(colors);

    var walls = card("Sfondo");
    var thumbs = app.el("div", { "class": "thumbs" });
    Object.keys(WALLS).forEach(function (wall) {
      var button = app.button("thumb", WALLS[wall], function () {
        change("wall", wall);
        redraw();
      });
      var img = app.el("img", { src: "/wallpapers/" + wall + "-mini.webp", alt: "" });
      button.insertBefore(img, button.firstChild);
      button.setAttribute("aria-pressed", prefs.wall === wall);
      thumbs.appendChild(button);
    });
    walls.appendChild(thumbs);
    var upload = app.el("label", { "class": "pill upload" }, "Usa una tua immagine");
    var input = app.el("input", { type: "file", accept: "image/png,image/jpeg,image/webp" });
    var error = app.el("p", { role: "status" });
    input.addEventListener("change", function () {
      var file = input.files[0];
      if (!file) return;
      importImage(file).then(function () {
        if (customUrl) URL.revokeObjectURL(customUrl);
        customUrl = null;
        change("wall", "custom");
        redraw();
      }).catch(function () { error.textContent = "Non riesco a usare questa immagine."; });
      input.value = "";
    });
    upload.appendChild(input);
    walls.appendChild(upload);
    walls.appendChild(error);
    panel.appendChild(walls);
  }

  app.look = {
    apply: apply,
    appearance: appearance,
    reset: function () {
      prefs = Object.assign({}, DEFAULTS);
      app.write(KEY, prefs);
      apply();
    }
  };

  window.addEventListener("storage", function (e) {
    if (e.key !== KEY) return;
    prefs = load();
    apply();
  });
  window.addEventListener("resize", fit);
  apply();
})();
