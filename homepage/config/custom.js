(function () {
  var KEY = "dg-look";
  var root = document.documentElement;
  var system = window.matchMedia("(prefers-color-scheme: dark)");
  var THEMES = { vetro: "Vetro", scrivania: "Scrivania", studio: "Studio", terminale: "Terminale" };
  var PHOTO = ["vetro", "scrivania"];
  var MODES = { light: "Chiara", dark: "Scura", auto: "Sistema" };
  var WALLS = { lago: "Lago", dune: "Dune", notte: "Notte", aurora: "Aurora", sabbia: "Sabbia", deserto: "Deserto" };
  var COLORS = { "#0a84ff": "Blu", "#30b0a0": "Turchese", "#32a852": "Verde", "#f5a623": "Ambra", "#ff6b3d": "Arancio", "#ff375f": "Rosa", "#8e8e93": "Grigio" };
  var PHOSPHORS = { verde: "#4be38a", ambra: "#ffb454", bianco: "#dfe4dc", ciano: "#5fd7e6" };
  var PHOSPHOR_NAMES = { verde: "Verde", ambra: "Ambra", bianco: "Bianco", ciano: "Ciano" };
  var DEFAULTS = { theme: "vetro", mode: "dark", wall: "lago", accent: "#0a84ff", term: "verde", frost: 42, colored: true, descr: false, links: true, clock: true };
  var TABS = { generale: "Generale", aspetto: "Aspetto" };
  var ICONS = {
    guide: "M12 6.5C10 5 7 4.7 4 5.3v13c3-.6 6-.3 8 1.2 2-1.5 5-1.8 8-1.2v-13c-3-.6-6-.3-8 1.2Zm0 0v13",
    look: "M4 7h9m5 0h2M4 17h2m5 0h9M13 7a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 0 0-4.4 0ZM6.6 17a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 0 0-4.4 0Z"
  };
  var prefs = load();
  var panel = null;
  var page = null;
  var customUrl = null;

  function has(list, key) { return Object.prototype.hasOwnProperty.call(list, key); }

  function load() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
    var frost = Number(saved.frost);
    return {
      theme: has(THEMES, saved.theme) ? saved.theme : DEFAULTS.theme,
      mode: has(MODES, saved.mode) ? saved.mode : DEFAULTS.mode,
      wall: saved.wall === "custom" || has(WALLS, saved.wall) ? saved.wall : DEFAULTS.wall,
      accent: has(COLORS, saved.accent) ? saved.accent : DEFAULTS.accent,
      term: has(PHOSPHORS, saved.term) ? saved.term : DEFAULTS.term,
      frost: frost >= 15 && frost <= 85 ? frost : DEFAULTS.frost,
      colored: saved.colored !== false,
      descr: saved.descr === true,
      links: saved.links !== false,
      clock: saved.clock !== false
    };
  }

  function change(key, value) {
    prefs[key] = value;
    localStorage.setItem(KEY, JSON.stringify(prefs));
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
    var img = document.getElementById("dg-wall");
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
    if (prefs.wall !== "custom") return show("/wallpapers/" + prefs.wall + ".webp?v=2");
    if (customUrl) return show(customUrl);
    store("readonly", function (files) { return files.get("wallpaper"); }).then(function (blob) {
      if (prefs.wall !== "custom") return;
      if (!blob) return change("wall", DEFAULTS.wall);
      customUrl = URL.createObjectURL(blob);
      show(customUrl);
    }).catch(function () { show("/wallpapers/" + DEFAULTS.wall + ".webp?v=2"); });
  }

  function apply() {
    root.dataset.theme = prefs.theme;
    var mode = prefs.mode === "auto" ? (system.matches ? "dark" : "light") : prefs.mode;
    root.dataset.mode = prefs.theme === "terminale" ? "dark" : mode;
    root.toggleAttribute("data-mono", !prefs.colored);
    root.toggleAttribute("data-desc", prefs.descr);
    root.toggleAttribute("data-nolinks", !prefs.links);
    root.toggleAttribute("data-noclock", !prefs.clock);
    root.style.setProperty("--dg-accent", prefs.theme === "terminale" ? PHOSPHORS[prefs.term] : prefs.accent);
    root.style.setProperty("--dg-frost", prefs.frost / 100);

    var link = document.getElementById("dg-theme");
    if (!link) {
      link = document.createElement("link");
      link.id = "dg-theme";
      link.rel = "stylesheet";
      link.onload = link.onerror = function () { root.setAttribute("data-ready", ""); };
      document.head.appendChild(link);
    }
    var href = "/themes/" + prefs.theme + ".css";
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);

    wallpaper();
    sync();
    document.dispatchEvent(new Event("dg-look"));
  }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text) node.textContent = text;
    return node;
  }

  function section(title, themes) {
    var box = el("div", themes ? { "data-for": themes } : {});
    box.appendChild(el("h3", {}, title));
    page.appendChild(box);
    return box;
  }

  function newPage(id) {
    page = el("div", { id: "dg-page-" + id, "class": "dg-page", role: "tabpanel" });
    panel.appendChild(page);
    return page;
  }

  function show(id) {
    Array.prototype.forEach.call(panel.querySelectorAll("[role=tab]"), function (b) {
      b.setAttribute("aria-selected", b.dataset.page === id);
    });
    Array.prototype.forEach.call(panel.querySelectorAll(".dg-page"), function (p) {
      p.hidden = p.id !== "dg-page-" + id;
    });
  }

  function action(label, run) {
    var button = el("button", { type: "button", "class": "dg-file" }, label);
    button.addEventListener("click", function () { run(button); });
    return button;
  }

  function choices(box, key, list, preview, className) {
    var group = el("div", { "class": className || "dg-choices" });
    Object.keys(list).forEach(function (value) {
      var button = el("button", { type: "button", "data-key": key, "data-value": value });
      if (preview) {
        button.className = "dg-choice";
        var sample = el("i", { "aria-hidden": "true" });
        sample.style.background = preview(value);
        button.appendChild(sample);
        button.appendChild(document.createTextNode(list[value]));
      } else {
        button.style.setProperty("--c", value);
        button.setAttribute("aria-label", list[value]);
        button.title = list[value];
      }
      button.addEventListener("click", function () { change(key, value); });
      group.appendChild(button);
    });
    box.appendChild(group);
  }

  function option(box, key, label, themes) {
    var button = el("button", { type: "button", role: "switch", "class": "dg-opt", "data-switch": key }, label);
    if (themes) button.setAttribute("data-for", themes);
    button.appendChild(el("i", { "aria-hidden": "true" }));
    button.addEventListener("click", function () { change(key, !prefs[key]); });
    box.appendChild(button);
  }

  function build() {
    panel = el("aside", { id: "dg-panel", "aria-label": "Impostazioni" });
    var header = el("header");
    header.appendChild(el("h2", {}, "Impostazioni"));
    var close = el("button", { type: "button", "class": "dg-close", "aria-label": "Chiudi" }, "×");
    close.addEventListener("click", function () { toggle(false); });
    header.appendChild(close);
    panel.appendChild(header);

    var tabs = el("nav", { "class": "dg-tabs", role: "tablist" });
    Object.keys(TABS).forEach(function (id) {
      var button = el("button", { type: "button", role: "tab", "data-page": id }, TABS[id]);
      button.addEventListener("click", function () { show(id); });
      tabs.appendChild(button);
    });
    panel.appendChild(tabs);

    newPage("generale");
    var who = section("Il tuo nome");
    who.appendChild(action("Cambia nome nel saluto", function () {
      toggle(false);
      document.dispatchEvent(new Event("dg-name"));
    }));
    var access = section("Codice di accesso");
    access.appendChild(action("Dimentica il codice salvato", function (button) {
      localStorage.removeItem("dg-projects-token");
      button.textContent = "Codice dimenticato";
    }));

    newPage("aspetto");
    var samples = {
      vetro: "url(/wallpapers/lago-mini.webp) center / cover",
      scrivania: "linear-gradient(#0000 68%, #ffffffb3 68% 84%, #0000 84%) center / 70% 100% no-repeat, url(/wallpapers/dune-mini.webp) center / cover",
      studio: "linear-gradient(90deg, #d9d9d5 30%, #0000 30%), repeating-linear-gradient(#fbfbfa 0 11px, #d9d9d5 11px 12px)",
      terminale: "repeating-linear-gradient(#090b0a 0 9px, #4be38a 9px 11px, #090b0a 11px 14px)"
    };
    choices(section("Stile"), "theme", THEMES, function (v) { return samples[v]; }, "dg-choices dg-two");
    choices(section("Modalità", "vetro scrivania studio"), "mode", MODES, function (v) {
      return v === "light" ? "linear-gradient(135deg,#fff,#dfe3ea)" : v === "dark" ? "linear-gradient(135deg,#3a4050,#151922)" : "linear-gradient(115deg,#eef0f4 50%,#1c212c 50%)";
    });

    var walls = section("Sfondo", PHOTO.join(" "));
    choices(walls, "wall", WALLS, function (v) { return "url(/wallpapers/" + v + "-mini.webp) center / cover"; });
    var label = el("label", { "class": "dg-file" }, "Usa una tua immagine");
    var input = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp" });
    var error = el("p", { "class": "dg-error", role: "status" });
    input.addEventListener("change", function () {
      var file = input.files[0];
      if (!file) return;
      error.textContent = "";
      importImage(file).then(function () {
        if (customUrl) URL.revokeObjectURL(customUrl);
        customUrl = null;
        change("wall", "custom");
      }).catch(function () { error.textContent = "Non riesco a usare questa immagine."; });
      input.value = "";
    });
    label.appendChild(input);
    walls.appendChild(label);
    walls.appendChild(error);

    choices(section("Colore", "vetro scrivania studio"), "accent", COLORS, null, "dg-swatches");
    var phosphors = {};
    Object.keys(PHOSPHORS).forEach(function (k) { phosphors[k] = PHOSPHOR_NAMES[k]; });
    choices(section("Colore del testo", "terminale"), "term", phosphors, null, "dg-swatches");
    Array.prototype.forEach.call(panel.querySelectorAll('[data-key="term"]'), function (b) {
      b.style.setProperty("--c", PHOSPHORS[b.dataset.value]);
    });

    var frost = el("input", { type: "range", min: "15", max: "85", "aria-label": "Opacità del vetro" });
    frost.addEventListener("input", function () { change("frost", Number(frost.value)); });
    section("Opacità del vetro", PHOTO.join(" ")).appendChild(frost);

    var view = section("Visualizzazione");
    option(view, "colored", "Icone colorate", "vetro scrivania studio");
    option(view, "descr", "Descrizioni");
    option(view, "clock", "Orologio");
    option(view, "links", "Link");

    panel.addEventListener("keydown", function (e) {
      if (e.key === "Escape") toggle(false);
      e.stopPropagation();
    });
    document.body.appendChild(panel);
    show("aspetto");
    sync();
  }

  function sync() {
    if (!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll("[data-key]"), function (b) {
      b.setAttribute("aria-pressed", prefs[b.dataset.key] === b.dataset.value);
    });
    Array.prototype.forEach.call(panel.querySelectorAll("[data-switch]"), function (b) {
      b.setAttribute("aria-checked", prefs[b.dataset.switch]);
    });
    panel.querySelector('input[type="range"]').value = prefs.frost;
    Array.prototype.forEach.call(panel.querySelectorAll("[data-for]"), function (node) {
      node.hidden = node.getAttribute("data-for").split(" ").indexOf(prefs.theme) < 0;
    });
  }

  function toggle(open) {
    if (!panel) build();
    var show = open === undefined ? !panel.classList.contains("open") : open;
    panel.classList.toggle("open", show);
    var button = document.getElementById("dg-look");
    if (button) button.setAttribute("aria-expanded", show);
    var target = show ? panel.querySelector(".dg-close") : button;
    if (target) setTimeout(function () { target.focus({ preventScroll: true }); }, 30);
  }

  function icon(path) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var shape = document.createElementNS(ns, "path");
    shape.setAttribute("d", path);
    svg.appendChild(shape);
    return svg;
  }

  function actions() {
    var search = document.querySelector(".information-widget-search input");
    if (search && search.placeholder !== "Cerca sul web") search.placeholder = "Cerca sul web";

    var stat = document.querySelector("#information-widgets .information-widget-resource");
    if (!stat || document.getElementById("dg-actions")) return;
    var box = el("div", { id: "dg-actions" });
    var guide = el("a", { id: "dg-guide", href: "/guida/", title: "Guida" });
    guide.appendChild(icon(ICONS.guide));
    guide.appendChild(el("span", {}, "Guida"));
    var look = el("button", { id: "dg-look", type: "button", title: "Impostazioni", "aria-expanded": "false" });
    look.appendChild(icon(ICONS.look));
    look.appendChild(el("span", {}, "Impostazioni"));
    look.addEventListener("click", function () { toggle(); });
    box.appendChild(guide);
    box.appendChild(look);
    stat.parentElement.appendChild(box);
  }

  document.addEventListener("click", function (e) {
    if (panel && panel.classList.contains("open") && !panel.contains(e.target) && !(e.target.closest && e.target.closest("#dg-look"))) toggle(false);
  });
  system.addEventListener("change", apply);
  window.addEventListener("storage", function (e) { if (e.key === KEY) { prefs = load(); apply(); } });

  apply();
  actions();
  setInterval(actions, 500);
})();

(function () {
  var API = "http://proj-ctl.localhost";
  var NAMES = "dg-projects";
  var data = remembered();
  var inflight = false;
  var timer = null;
  var KEY = "dg-projects-token";
  var HELP = "Codice di accesso per accendere e spegnere i progetti.\n" +
    "Lo trovi lanciando nella cartella docker-global:\n\n" +
    "docker compose exec projects-ctl cat /data/token";

  function getToken() {
    var token = localStorage.getItem(KEY);
    if (!token) {
      token = (window.prompt(HELP) || "").trim();
      if (token) localStorage.setItem(KEY, token);
    }
    return token;
  }

  function unreachable(name) {
    return { name: name, state: "error", progress: 0, stage: "Controllo non raggiungibile", seconds: 0 };
  }

  function remembered() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(NAMES)) || {}; } catch (e) { saved = {}; }
    var out = {};
    Object.keys(saved).forEach(function (slug) {
      if (typeof saved[slug] === "string") out[slug] = { name: saved[slug], state: "", progress: 0, stage: "…", seconds: 0 };
    });
    return out;
  }

  function remember() {
    var names = {};
    Object.keys(data).forEach(function (slug) { names[slug] = data[slug].name; });
    localStorage.setItem(NAMES, JSON.stringify(names));
  }

  function pending() {
    return Object.keys(data).some(function (slug) {
      var g = groupEl(data[slug].name);
      return g && (!g.classList.contains("dg-project") || !g.querySelector(".proj-strip"));
    });
  }

  function groupEl(name) {
    var names = document.querySelectorAll(".service-group-name");
    for (var i = 0; i < names.length; i++) {
      if (names[i].textContent.trim() === name) return names[i].closest(".services-group");
    }
    return null;
  }

  function strip(name, slug) {
    var g = groupEl(name);
    if (!g) return null;
    g.classList.add("dg-project");
    var s = g.querySelector(".proj-strip");
    if (s) return s;
    var header = g.querySelector("button");
    if (!header) return null;
    s = document.createElement("div");
    s.className = "proj-strip grp";
    s.innerHTML =
      '<button type="button" class="kc-btn" disabled>…</button>' +
      '<div class="kc-bar"><i></i></div>' +
      '<span class="kc-txt"></span>';
    s.querySelector(".kc-btn").addEventListener("click", function () { onClick(slug); });
    header.insertAdjacentElement("afterend", s);
    return s;
  }

  function render() {
    Object.keys(data).forEach(function (slug) {
      var s = strip(data[slug].name, slug);
      if (!s) return;
      var st = data[slug];
      var busy = st.state === "starting" || st.state === "stopping";
      var running = st.state === "running";
      var on = running || st.state === "partial";
      var b = s.querySelector(".kc-btn");
      b.textContent = on ? "Spegni" : st.state === "starting" ? "Avvio…" : st.state === "stopping" ? "Spegnimento…" : "Accendi";
      b.disabled = busy || st.state === "error" || st.state === "missing" || st.state === "";
      b.classList.toggle("stop", on);
      b.setAttribute("role", "switch");
      b.setAttribute("aria-checked", on || st.state === "starting");
      b.setAttribute("aria-label", "Accendi o spegni " + st.name);
      var word = { running: "ATTIVO", starting: "AVVIO", stopping: "STOP", partial: "PARZIALE", error: "ERRORE", missing: "ASSENTE", stopped: "FERMO" }[st.state] || "…";
      if (b.dataset.word !== word) b.dataset.word = word;
      var group = s.parentElement;
      if (group.dataset.state !== st.state) group.dataset.state = st.state;
      s.querySelector(".kc-bar").classList.toggle("go", busy);
      s.querySelector(".kc-bar i").style.width = (st.progress || 0) + "%";
      s.querySelector(".kc-txt").textContent = (st.stage || "") + (busy && st.seconds ? " · " + st.seconds + "s" : "");
    });
  }

  function busyAny() {
    return Object.keys(data).some(function (k) { return data[k].state === "starting" || data[k].state === "stopping"; });
  }

  function poll() {
    if (inflight) return;
    inflight = true;
    clearTimeout(timer);
    fetch(API + "/api/projects", { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (j) { data = j; remember(); })
      .catch(function () {
        Object.keys(data).forEach(function (slug) { data[slug] = unreachable(data[slug].name); });
      })
      .then(function () {
        inflight = false;
        render();
        timer = setTimeout(poll, busyAny() ? 700 : 3000);
      });
  }

  function send(path, token) {
    return fetch(API + path, { method: "POST", headers: { "X-Projects-Token": token } })
      .then(function (r) {
        if (r.status === 401) {
          localStorage.removeItem(KEY);
          window.alert("Codice errato. Premi di nuovo il pulsante per riprovare.");
        }
      })
      .then(poll);
  }

  function onClick(slug) {
    var st = data[slug] || {};
    var action = st.state === "running" || st.state === "partial" ? "stop" : "start";
    var token = getToken();
    if (!token) return;
    data[slug] = { name: st.name, state: action === "stop" ? "stopping" : "starting", progress: 5, stage: "…", seconds: 0 };
    render();
    send("/api/projects/" + slug + "/" + action, token);
  }

  window.dgProjects = { all: function () { return data; }, toggle: onClick };
  setInterval(render, 1500);
  document.addEventListener("dg-look", render);
  new MutationObserver(function () { if (pending()) render(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  poll();
})();

(function () {
  var KEY = "dg-name";
  var MAX = 30;
  var dialog = null;

  function greeting() {
    return document.querySelector(".information-widget-greeting span");
  }

  function apply() {
    var span = greeting();
    if (!span || !span.firstChild) return;
    if (!span.hasAttribute("role")) {
      span.tabIndex = 0;
      span.setAttribute("role", "button");
      span.title = "Cambia nome";
    }
    var name = localStorage.getItem(KEY);
    var now = new Date();
    var hour = now.getHours();
    var word = hour >= 5 && hour < 13 ? "Buongiorno" : hour >= 13 && hour < 18 ? "Buon pomeriggio" : "Buonasera";
    var text = name ? word + ", " + name : word;
    var date = now.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
    date = date.charAt(0).toUpperCase() + date.slice(1);
    if (span.dataset.date !== date) span.dataset.date = date;
    if (span.firstChild.nodeValue !== text) span.firstChild.nodeValue = text;
    showClock(span, now);
    if (name === null && !dialog) ask();
  }

  function showClock(span, now) {
    var clock = document.getElementById("dg-clock");
    if (!clock) {
      clock = document.createElement("time");
      clock.id = "dg-clock";
      span.parentElement.insertBefore(clock, span);
    }
    var time = now.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    if (clock.textContent !== time) {
      clock.textContent = time;
      clock.setAttribute("datetime", time);
    }
  }

  function ask() {
    dialog = document.createElement("dialog");
    dialog.id = "dg-name";
    dialog.setAttribute("aria-labelledby", "dg-name-title");
    dialog.innerHTML =
      '<form method="dialog">' +
      '<h2 id="dg-name-title">Come ti chiami?</h2>' +
      '<label for="dg-name-input">Il nome compare nel saluto in alto</label>' +
      '<input id="dg-name-input" type="text" autocomplete="given-name" maxlength="' + MAX + '">' +
      '<p>Resta solo in questo browser. Per cambiarlo, clicca sul saluto.</p>' +
      '<div><button type="button" value="skip">Salta</button><button type="submit">Salva</button></div>' +
      "</form>";
    document.body.appendChild(dialog);
    var input = dialog.querySelector("input");
    var current = localStorage.getItem(KEY);
    input.value = current || "";

    function close(name) {
      if (name !== null) localStorage.setItem(KEY, name);
      dialog.close();
      dialog.remove();
      dialog = null;
      apply();
    }
    function skip() { close(current === null ? "" : null); }

    dialog.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      close(input.value.replace(/\s+/g, " ").trim().slice(0, MAX));
    });
    dialog.querySelector('button[value="skip"]').addEventListener("click", skip);
    dialog.addEventListener("cancel", function (e) { e.preventDefault(); skip(); });
    dialog.addEventListener("keydown", function (e) { e.stopPropagation(); });
    dialog.showModal();
    input.focus();
  }

  function onActivate(e) {
    if (dialog || !e.target.closest || !e.target.closest(".information-widget-greeting span")) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    ask();
  }
  document.addEventListener("click", onActivate);
  document.addEventListener("keydown", onActivate);

  new MutationObserver(apply).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  document.addEventListener("dg-look", apply);
  document.addEventListener("dg-name", function () { if (!dialog) ask(); });
  setInterval(apply, 1000);
  apply();
})();

(function () {
  var FILES = ["layout", "board", "types/timer", "types/todo", "types/note", "types/countdown", "types/projects", "types/calendar", "types/schedule", "types/links", "types/worldclock", "edit"];
  var style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/widgets/widgets.css";
  document.head.appendChild(style);
  FILES.forEach(function (name) {
    var script = document.createElement("script");
    script.src = "/widgets/" + name + ".js";
    script.async = false;
    if (name === "edit") script.onload = function () { window.DG.start(); };
    document.head.appendChild(script);
  });
})();
