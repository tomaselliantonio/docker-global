(function () {
  "use strict";

  var KEY = "dg-look";
  var THEMES = ["vetro", "scrivania", "studio", "terminale"];
  var PHOTO = ["vetro", "scrivania"];
  var PHOSPHORS = { verde: "#4be38a", ambra: "#ffb454", bianco: "#dfe4dc", ciano: "#5fd7e6" };
  var WALLS = ["lago", "dune", "notte", "aurora", "sabbia", "deserto"];
  var COLORS = ["#0a84ff", "#30b0a0", "#32a852", "#f5a623", "#ff6b3d", "#ff375f", "#8e8e93"];
  var root = document.documentElement;
  var system = window.matchMedia("(prefers-color-scheme: dark)");
  var custom = null;

  function load() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
    var frost = Number(saved.frost);
    var theme = THEMES.indexOf(saved.theme) >= 0 ? saved.theme : "vetro";
    var light = saved.mode === "light" || (saved.mode === "auto" && !system.matches);
    var term = Object.prototype.hasOwnProperty.call(PHOSPHORS, saved.term) ? saved.term : "verde";
    var accent = COLORS.indexOf(saved.accent) >= 0 ? saved.accent : "#0a84ff";
    return {
      theme: theme,
      mode: light && theme !== "terminale" ? "light" : "dark",
      wall: saved.wall === "custom" || WALLS.indexOf(saved.wall) >= 0 ? saved.wall : "lago",
      accent: theme === "terminale" ? PHOSPHORS[term] : accent,
      frost: frost >= 15 && frost <= 85 ? frost : 42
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
    var img = document.getElementById("dg-wall");
    if (!document.body) return;
    if (PHOTO.indexOf(prefs.theme) < 0) {
      if (img) img.remove();
      return;
    }
    if (!img) {
      img = document.createElement("img");
      img.id = "dg-wall";
      img.alt = "";
      document.body.insertBefore(img, document.body.firstChild);
    }
    var show = function (src) { if (img.getAttribute("src") !== src) img.setAttribute("src", src); };
    var included = function (name) { show("/wallpapers/" + name + ".webp?v=2"); };
    if (prefs.wall !== "custom") return included(prefs.wall);
    customImage().then(function (blob) {
      if (custom) URL.revokeObjectURL(custom);
      custom = URL.createObjectURL(blob);
      show(custom);
    }).catch(function () { included("lago"); });
  }

  function apply() {
    var prefs = load();
    root.dataset.theme = prefs.theme;
    root.dataset.mode = prefs.mode;
    root.style.setProperty("--dg-accent", prefs.accent);
    root.style.setProperty("--dg-frost", prefs.frost / 100);
    var link = document.getElementById("dg-theme");
    var href = prefs.theme + ".css";
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    wallpaper(prefs);
  }

  apply();
  document.addEventListener("DOMContentLoaded", apply);
  system.addEventListener("change", apply);
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) apply(); });
})();
