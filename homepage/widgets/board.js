(function () {
  var DG = window.DG;
  var L = DG.layout;
  var KEY = "dg-widgets";
  var NARROW_BELOW = 640;
  var types = {};
  var items = [];
  var live = {};
  var board = null;

  DG.types = types;
  DG.editing = false;

  DG.register = function (id, type) { types[id] = type; };

  DG.el = function (tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text) node.textContent = text;
    return node;
  };

  DG.button = function (label, run, className) {
    var node = DG.el("button", { type: "button", "class": className || "dgw-button" }, label);
    node.addEventListener("click", run);
    return node;
  };

  DG.icon = function (path) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var shape = document.createElementNS(ns, "path");
    shape.setAttribute("d", path);
    svg.appendChild(shape);
    return svg;
  };

  function load() {
    var saved = [];
    try { saved = JSON.parse(localStorage.getItem(KEY)).items; } catch (e) { saved = []; }
    items = L.clean(saved, types);
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ items: items })); } catch (e) { console.warn("Widget non salvati", e); }
  }

  function find(id) {
    return items.filter(function (item) { return item.id === id; })[0];
  }

  function columns() {
    return board && board.clientWidth && board.clientWidth < NARROW_BELOW ? L.NARROW : L.COLS;
  }

  function mount(item) {
    var type = types[item.type];
    var node = DG.el("section", { "class": "dgw", "data-id": item.id, "data-type": item.type, "data-size": item.size, "aria-label": type.name });
    node.appendChild(DG.el("h3", { "class": "dgw-title" }, type.name));
    var body = DG.el("div", { "class": "dgw-body" });
    node.appendChild(body);
    var instance = type.mount(body, {
      data: item.data,
      size: item.size,
      save: function () { save(); }
    }) || {};
    live[item.id] = { node: node, body: body, size: item.size, instance: instance };
    board.appendChild(node);
    if (DG.editing) DG.decorate(node, item);
  }

  function unmount(id) {
    if (live[id].instance.destroy) live[id].instance.destroy();
    live[id].node.remove();
    delete live[id];
  }

  function place(node, box, cols) {
    node.style.gridColumn = (box.x + 1) + " / span " + Math.min(L.SIZES[box.size].w, cols);
    node.style.gridRow = (box.y + 1) + " / span " + L.SIZES[box.size].h;
  }

  function setRows(rows) {
    var wanted = DG.editing && columns() === L.COLS ? rows * L.COLS : 0;
    var cells = board.querySelectorAll(".dgw-cell");
    for (var i = cells.length; i > wanted; i--) cells[i - 1].remove();
    for (var n = cells.length; n < wanted; n++) {
      var cell = DG.el("i", { "class": "dgw-cell", "aria-hidden": "true" });
      cell.style.gridColumn = n % L.COLS + 1;
      cell.style.gridRow = Math.floor(n / L.COLS) + 1;
      var all = board.querySelectorAll(".dgw-cell");
      board.insertBefore(cell, all.length ? all[all.length - 1].nextSibling : board.firstChild);
    }
    board.style.setProperty("--dg-rows", rows);
  }

  function atHome() {
    var tabs = document.querySelectorAll("#myTab button");
    return !tabs.length || tabs[0].getAttribute("aria-selected") === "true";
  }

  function visibility() {
    if (DG.editing && !atHome()) return DG.stopEditing();
    board.hidden = !atHome() || (!items.length && !DG.editing);
  }

  function render() {
    if (!board) return;
    Object.keys(live).forEach(function (id) {
      var item = find(id);
      if (!item || item.size !== live[id].size) unmount(id);
    });
    visibility();
    var cols = columns();
    var shown = cols === L.COLS ? items : L.compact(items, cols);
    board.style.setProperty("--dg-cols", cols);
    board.toggleAttribute("data-narrow", cols !== L.COLS);
    setRows(DG.editing && cols === L.COLS ? Math.max(3, L.rows(items) + 1) : Math.max(1, L.rows(shown)));
    shown.forEach(function (box) {
      var item = find(box.id);
      if (!live[item.id]) mount(item);
      place(live[item.id].node, box, cols);
    });
    if (DG.afterRender) DG.afterRender();
  }

  function attach() {
    var anchor = document.getElementById("information-widgets");
    if (!anchor) return;
    if (!board) {
      board = DG.el("div", { id: "dg-board" });
      board.addEventListener("keydown", function (e) { if (e.key !== "Escape") e.stopPropagation(); });
      new ResizeObserver(function () {
        if (board.hasAttribute("data-narrow") !== (columns() !== L.COLS)) render();
      }).observe(board);
      DG.board = board;
    }
    if (board.previousElementSibling === anchor) return visibility();
    anchor.insertAdjacentElement("afterend", board);
    render();
  }

  DG.items = function () { return items; };
  DG.render = render;
  DG.columns = columns;
  DG.setRows = setRows;
  DG.goHome = function () {
    if (!atHome()) document.querySelector("#myTab button").click();
  };

  function sync() {
    var before = {};
    items.forEach(function (item) { before[item.id] = item; });
    load();
    items.forEach(function (item) {
      var old = before[item.id];
      if (!old) return;
      if (JSON.stringify(old.data) === JSON.stringify(item.data)) item.data = old.data;
      else if (live[item.id]) unmount(item.id);
    });
    if (DG.cancelDrag) DG.cancelDrag();
    render();
  }

  DG.add = function (typeId, spot) {
    var type = types[typeId];
    if (type.single && items.some(function (item) { return item.type === typeId; })) return null;
    var size = type.sizes[0];
    var at = spot || L.firstFree(items, size, L.COLS);
    if (!at) return null;
    var item = { id: "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: typeId, size: size, x: at.x, y: at.y, data: {} };
    items.push(item);
    save();
    render();
    return item;
  };

  DG.move = function (id, spot) {
    var item = find(id);
    if (!item) return;
    item.x = spot.x;
    item.y = spot.y;
    save();
    render();
  };

  DG.resize = function (id) {
    var item = find(id);
    if (!item) return false;
    var sizes = types[item.type].sizes;
    for (var n = 1; n < sizes.length; n++) {
      var size = sizes[(sizes.indexOf(item.size) + n) % sizes.length];
      var shape = L.SIZES[size];
      var here = { x: Math.min(item.x, L.COLS - shape.w), y: item.y, w: shape.w, h: shape.h };
      var spot = L.fits(items, here, L.COLS, id) ? here : L.firstFree(items, size, L.COLS, id);
      if (!spot) continue;
      item.size = size;
      item.x = spot.x;
      item.y = spot.y;
      save();
      render();
      return true;
    }
    return false;
  };

  DG.remove = function (id) {
    var item = find(id);
    if (!item) return;
    var type = types[item.type];
    if (type.filled && type.filled(item.data) && !window.confirm("Rimuovere \"" + type.name + "\"? Il suo contenuto andrà perso.")) return;
    items.splice(items.indexOf(item), 1);
    save();
    render();
  };

  DG.start = function () {
    load();
    attach();
    setInterval(attach, 500);
    document.addEventListener("click", function () { setTimeout(attach, 50); });
    setInterval(function () {
      Object.keys(live).forEach(function (id) { if (live[id].instance.tick) live[id].instance.tick(); });
    }, 1000);
    window.addEventListener("storage", function (e) {
      if (e.key === KEY) sync();
    });
  };
})();
