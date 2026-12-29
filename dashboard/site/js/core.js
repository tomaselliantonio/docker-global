(function () {
  var app = (window.DG = {}).app = {};

  var ICONS = {
    agenda: "M4 6h16v14H4zM4 10h16M8.500 3.500v4M15.500 3.500v4M8 14h3",
    calendar: "M4 6h16v14H4zM4 10h16M8.500 3.500v4M15.500 3.500v4M8 14h3",
    home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z",
    projects: "M4 6h6l2 2h8v11H4z",
    tools: "M14.5 6a4 4 0 0 0 5 5L11 19.5 4.5 13 13 4.5a4 4 0 0 0 1.5 1.5ZM7.5 16.5h.01",
    settings: "M4 7h9m5 0h2M4 17h2m5 0h9M13 7a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 0 0-4.4 0ZM6.6 17a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 0 0-4.4 0Z",
    bell: "M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zm4 3a2 2 0 0 0 4 0",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4",
    guide: "M12 6.5C10 5 7 4.7 4 5.3v13c3-.6 6-.3 8 1.2 2-1.5 5-1.8 8-1.2v-13c-3-.6-6-.3-8 1.2Zm0 0v13",
    heart: "M12 20S4 15 4 9.500A4.200 4.200 0 0 1 12 7.500a4.200 4.200 0 0 1 8 2C20 15 12 20 12 20Z",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9h.01",
    plus: "M12 5v14M5 12h14",
    close: "M6 6l12 12M18 6 6 18",
    open: "M8 16 17 7m-8 0h8v8",
    link: "M10 14a4 4 0 0 0 6 .500l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.500l-3 3a4 4 0 0 0 5.700 5.700L12 17",
    excalidraw: "M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19zM14.500 6.500l3 3",
    "it-tools": "m8 7-5 5 5 5m8-10 5 5-5 5M14 5l-4 14",
    "stirling pdf": "M6 3h8l4 4v14H6zM14 3v4h4M9 13h6m-6 4h4",
    traefik: "M6 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM18 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Zm0 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM8.500 12H11c3 0 2-6 4.500-6M11 12c3 0 2 6 4.500 6"
  };

  app.el = function (tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text) node.textContent = text;
    return node;
  };

  app.icon = function (name) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var shape = document.createElementNS(ns, "path");
    shape.setAttribute("d", ICONS[String(name).toLowerCase()] || ICONS.link);
    svg.appendChild(shape);
    return svg;
  };

  app.button = function (className, label, run, iconName) {
    var node = app.el("button", { type: "button", "class": className });
    if (iconName) node.appendChild(app.icon(iconName));
    if (label) node.appendChild(app.el("span", {}, label));
    if (run) node.addEventListener("click", run);
    return node;
  };

  app.round = function (iconName, label, run) {
    var node = app.button("round", "", run, iconName);
    node.setAttribute("aria-label", label);
    node.title = label;
    return node;
  };

  app.read = function (key, fallback) {
    try {
      var value = JSON.parse(localStorage.getItem(key));
      return value === null || typeof value !== typeof fallback ? fallback : value;
    } catch (e) {
      return fallback;
    }
  };

  app.write = function (key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.warn("Dati non salvati", e); }
  };

  app.name = function () { return localStorage.getItem("dg-name") || ""; };

  app.initials = function (text) {
    var words = String(text).trim().split(/[\s_-]+/).filter(Boolean);
    return words.slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("") || "DG";
  };

  app.modal = function (label, build, className) {
    var dialog = app.el("dialog", { "class": "modal " + (className || ""), "aria-label": label });
    var closed = [];
    var handle = {
      node: dialog,
      close: function () { dialog.close(); },
      onClose: function (run) { closed.push(run); }
    };
    dialog.addEventListener("close", function () {
      dialog.remove();
      closed.forEach(function (run) { run(); });
    });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("keydown", function (e) { e.stopPropagation(); });
    build(dialog, handle);
    document.body.appendChild(dialog);
    dialog.showModal();
    app.motion.pop(dialog);
    return handle;
  };

  app.ask = function (title, hint, value, type, done) {
    app.modal(title, function (dialog, modal) {
      var form = app.el("form", { "class": "ask" });
      form.appendChild(app.el("h2", {}, title));
      form.appendChild(app.el("p", {}, hint));
      var input = app.el("input", { type: type, "aria-label": title, maxlength: "60", autocomplete: "off" });
      input.value = value;
      form.appendChild(input);
      var row = app.el("div", { "class": "row end" });
      row.appendChild(app.button("pill", "Annulla", modal.close));
      row.appendChild(app.el("button", { type: "submit", "class": "pill primary" }, "Salva"));
      form.appendChild(row);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        modal.close();
        done(input.value.replace(/\s+/g, " ").trim());
      });
      dialog.appendChild(form);
    }, "small");
  };
})();
