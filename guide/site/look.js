(function () {
  "use strict";

  var KEY = "dg-glass";
  var WALLS = ["salotto", "lago", "dune", "notte", "aurora", "sabbia", "deserto"];
  var COLORS = ["#0a84ff", "#30b0a0", "#32a852", "#f5a623", "#ff6b3d", "#ff375f", "#8e8e93"];
  var custom = null;

  function load() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
    var number = function (value, low, high, fallback) {
      return typeof value === "number" && value >= low && value <= high ? value : fallback;
    };
    return {
      wall: saved.wall === "custom" || WALLS.indexOf(saved.wall) >= 0 ? saved.wall : "salotto",
      accent: COLORS.indexOf(saved.accent) >= 0 ? saved.accent : "#0a84ff",
      blur: number(saved.blur, 0, 60, 34),
      tint: number(saved.tint, 5, 70, 14),
      dim: number(saved.dim, 0, 70, 10),
      zoom: number(saved.zoom, 80, 125, 100),
      calm: saved.calm === true
    };
  }

  function customImage() {
    return new Promise(function (resolve, reject) {
      var open = indexedDB.open("docker-global", 1);
      open.onupgradeneeded = function () { open.result.createObjectStore("files"); };
      open.onerror = function () { reject(open.error); };
      open.onsuccess = function () {
        var db = open.result;
        var tx = db.transaction("files", "readonly");
        var request = tx.objectStore("files").get("wallpaper");
        tx.oncomplete = function () { db.close(); request.result ? resolve(request.result) : reject(new Error("immagine")); };
        tx.onerror = tx.onabort = function () { db.close(); reject(tx.error); };
      };
    });
  }

  function wallpaper(prefs) {
    var img = document.getElementById("wall");
    if (!img) return;
    var show = function (src) { if (img.getAttribute("src") !== src) img.setAttribute("src", src); };
    var included = function (name) { show("/wallpapers/" + name + ".webp"); };
    if (prefs.wall !== "custom") return included(prefs.wall);
    customImage().then(function (blob) {
      if (custom) URL.revokeObjectURL(custom);
      custom = URL.createObjectURL(blob);
      show(custom);
    }).catch(function () { included("salotto"); });
  }

  function apply() {
    var prefs = load();
    var root = document.documentElement;
    var auto = window.innerWidth > 900 ? Math.min(window.innerWidth / 1600, window.innerHeight / 900) : 1;
    root.style.setProperty("--dg-accent", prefs.accent);
    root.style.setProperty("--blur", prefs.blur + "px");
    root.style.setProperty("--tint", prefs.tint + "%");
    root.style.setProperty("--dim", prefs.dim / 100);
    root.style.setProperty("--zoom", Math.min(1.5, Math.max(0.8, auto)) * prefs.zoom / 100);
    root.toggleAttribute("data-calm", prefs.calm);
    wallpaper(prefs);
  }

  apply();
  document.addEventListener("DOMContentLoaded", apply);
  window.addEventListener("resize", apply);
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) apply(); });
})();
