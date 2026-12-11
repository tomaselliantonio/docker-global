(function () {
  var DG = window.DG;
  var L = DG.layout;
  var PEN = "M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19l-4 1ZM14.500 6.500l3 3";
  var THRESHOLD = 6;
  var tray = null;
  var status = null;
  var drag = null;

  function say(text) {
    if (status) status.textContent = text;
  }

  function item(id) {
    return DG.items().filter(function (i) { return i.id === id; })[0];
  }

  function focusWidget(id) {
    var handle = DG.board.querySelector('.dgw[data-id="' + id + '"] .dgw-handle');
    if (handle) handle.focus();
  }

  function onKey(e, id) {
    var arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      DG.remove(id);
      if (!item(id)) (DG.board.querySelector(".dgw-handle") || tray.querySelector(".dgw-done")).focus();
    } else if (arrows[e.key] && DG.columns() === L.COLS) {
      e.preventDefault();
      var spot = L.step(DG.items(), item(id), arrows[e.key][0], arrows[e.key][1], L.COLS);
      if (spot) DG.move(id, spot);
      focusWidget(id);
    }
  }

  DG.decorate = function (node, data) {
    if (node.querySelector(".dgw-edit")) return;
    var type = DG.types[data.type];
    var layer = DG.el("div", { "class": "dgw-edit" });
    var handle = DG.el("button", { type: "button", "class": "dgw-handle", "aria-label": "Sposta " + type.name + " con il mouse o con le frecce" });
    handle.addEventListener("pointerdown", function (e) { begin(e, { id: data.id }); });
    handle.addEventListener("keydown", function (e) { onKey(e, data.id); });
    layer.appendChild(handle);
    var remove = DG.button("×", function () { DG.remove(data.id); }, "dgw-remove");
    remove.setAttribute("aria-label", "Rimuovi " + type.name);
    layer.appendChild(remove);
    if (type.sizes.length > 1) {
      var resize = DG.button(L.SIZES[data.size].name, function () {
        if (!DG.resize(data.id)) return say("Non c'è spazio per un'altra dimensione");
        var next = DG.board.querySelector('.dgw[data-id="' + data.id + '"] .dgw-resize');
        if (next) next.focus();
      }, "dgw-resize");
      resize.title = "Cambia dimensione";
      layer.appendChild(resize);
    }
    node.querySelector(".dgw-body").inert = true;
    node.appendChild(layer);
  };

  DG.afterRender = function () {
    if (!tray) return;
    Array.prototype.forEach.call(tray.querySelectorAll("[data-add]"), function (tile) {
      var id = tile.getAttribute("data-add");
      tile.disabled = !!DG.types[id].single && DG.items().some(function (i) { return i.type === id; });
    });
    tray.querySelector(".dgw-hint").textContent = DG.columns() === L.COLS
      ? "Trascina un widget in uno spazio libero, oppure cliccalo."
      : "Clicca un widget per aggiungerlo. Per spostarli serve una finestra più larga.";
  };

  function begin(e, source) {
    if (drag || e.button !== 0) return;
    if (e.pointerType === "mouse") e.preventDefault();
    if (e.currentTarget.focus) e.currentTarget.focus({ preventScroll: true });
    drag = { source: source, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, pointer: e.pointerId, active: false, spot: null };
    window.addEventListener("pointermove", track);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", cancel);
  }

  function metrics() {
    var style = getComputedStyle(DG.board);
    var gap = parseFloat(style.columnGap) || 0;
    return {
      gap: gap,
      w: (DG.board.clientWidth - gap * (L.COLS - 1)) / L.COLS,
      h: parseFloat(style.getPropertyValue("--dg-row")) || 156
    };
  }

  function activate() {
    var source = drag.source;
    var size = source.id ? item(source.id).size : DG.types[source.type].sizes[0];
    var shape = L.SIZES[size];
    var m = metrics();
    var width = shape.w * m.w + (shape.w - 1) * m.gap;
    var height = shape.h * m.h + (shape.h - 1) * m.gap;
    drag.shape = shape;
    drag.active = true;
    if (source.id) {
      var node = DG.board.querySelector('.dgw[data-id="' + source.id + '"]');
      var box = node.getBoundingClientRect();
      drag.offsetX = drag.startX - box.left;
      drag.offsetY = drag.startY - box.top;
      node.classList.add("dgw-lifted");
    } else {
      drag.offsetX = width / 2;
      drag.offsetY = height / 2;
    }
    drag.ghost = DG.el("div", { id: "dg-ghost", "aria-hidden": "true" }, DG.types[source.id ? item(source.id).type : source.type].name);
    drag.ghost.style.width = width + "px";
    drag.ghost.style.height = height + "px";
    document.body.appendChild(drag.ghost);
    drag.slot = DG.el("div", { id: "dg-slot", "aria-hidden": "true" });
    DG.board.appendChild(drag.slot);
    document.documentElement.setAttribute("data-dragging", "");
    drag.scroll = requestAnimationFrame(autoscroll);
  }

  function aim() {
    drag.ghost.style.transform = "translate(" + (drag.x - drag.offsetX) + "px," + (drag.y - drag.offsetY) + "px)";
    var board = DG.board.getBoundingClientRect();
    var m = metrics();
    var overTray = !!document.elementFromPoint(drag.x, drag.y)?.closest("#dg-tray");
    var near = drag.x > board.left - 40 && drag.x < board.right + 40 && drag.y > board.top - 40 && drag.y < board.bottom + m.h;
    drag.spot = null;
    drag.slot.hidden = overTray || !near || DG.columns() !== L.COLS;
    if (drag.slot.hidden) return;
    var x = Math.round((drag.x - drag.offsetX - board.left) / (m.w + m.gap));
    var y = Math.round((drag.y - drag.offsetY - board.top) / (m.h + m.gap));
    x = Math.max(0, Math.min(L.COLS - drag.shape.w, x));
    y = Math.max(0, y);
    var ok = L.fits(DG.items(), { x: x, y: y, w: drag.shape.w, h: drag.shape.h }, L.COLS, drag.source.id);
    drag.slot.style.gridColumn = (x + 1) + " / span " + drag.shape.w;
    drag.slot.style.gridRow = (y + 1) + " / span " + drag.shape.h;
    drag.slot.toggleAttribute("data-blocked", !ok);
    if (ok) drag.spot = { x: x, y: y };
    DG.setRows(Math.max(3, L.rows(DG.items()) + 1, y + drag.shape.h));
    drag.ghost.toggleAttribute("data-blocked", !ok);
  }

  function autoscroll() {
    if (!drag) return;
    var bottom = tray.getBoundingClientRect().top;
    var speed = drag.y < 70 ? -12 : drag.y > bottom - 50 && drag.y < bottom ? 12 : 0;
    if (speed) {
      (document.getElementById("inner_wrapper") || document.scrollingElement).scrollBy(0, speed);
      aim();
    }
    drag.scroll = requestAnimationFrame(autoscroll);
  }

  function track(e) {
    if (e.pointerId !== drag.pointer) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!drag.active) {
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < THRESHOLD) return;
      if (DG.columns() !== L.COLS) return;
      activate();
    }
    e.preventDefault();
    aim();
  }

  function finish() {
    window.removeEventListener("pointermove", track);
    window.removeEventListener("pointerup", drop);
    window.removeEventListener("pointercancel", cancel);
    var done = drag;
    drag = null;
    if (!done || !done.active) return done;
    cancelAnimationFrame(done.scroll);
    done.ghost.remove();
    done.slot.remove();
    document.documentElement.removeAttribute("data-dragging");
    var lifted = DG.board.querySelector(".dgw-lifted");
    if (lifted) lifted.classList.remove("dgw-lifted");
    return done;
  }

  function drop(e) {
    if (e.pointerId !== drag.pointer) return;
    var done = finish();
    if (!done.active) return;
    if (done.source.type) {
      var swallow = function (click) { click.stopPropagation(); click.preventDefault(); };
      window.addEventListener("click", swallow, true);
      setTimeout(function () { window.removeEventListener("click", swallow, true); }, 0);
    }
    if (!done.spot) return DG.render();
    if (done.source.id) DG.move(done.source.id, done.spot);
    else DG.add(done.source.type, done.spot);
  }

  function cancel() {
    finish();
    DG.render();
  }

  function buildTray() {
    tray = DG.el("aside", { id: "dg-tray", "aria-label": "Modifica widget" });
    var header = DG.el("header");
    var titles = DG.el("div");
    titles.appendChild(DG.el("h2", {}, "Modifica widget"));
    titles.appendChild(DG.el("p", { "class": "dgw-hint" }));
    header.appendChild(titles);
    header.appendChild(DG.button("Fine", function () { toggle(false); }, "dgw-done"));
    tray.appendChild(header);
    var list = DG.el("div", { "class": "dgw-palette" });
    Object.keys(DG.types).forEach(function (id) {
      var type = DG.types[id];
      var tile = DG.button("", function () {
        var added = DG.add(id);
        if (!added) return say("Non c'è più spazio");
        say(type.name + " aggiunto");
        var node = DG.board.querySelector('.dgw[data-id="' + added.id + '"]');
        node.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }, "dgw-tile");
      tile.setAttribute("data-add", id);
      tile.appendChild(DG.icon(type.icon));
      tile.appendChild(DG.el("strong", {}, type.name));
      tile.appendChild(DG.el("span", {}, type.description));
      tile.addEventListener("pointerdown", function (e) { if (e.pointerType !== "touch") begin(e, { type: id }); });
      list.appendChild(tile);
    });
    tray.appendChild(list);
    status = DG.el("p", { "class": "dgw-status", role: "status" });
    tray.appendChild(status);
    tray.addEventListener("keydown", function (e) { if (e.key !== "Escape") e.stopPropagation(); });
    document.body.appendChild(tray);
  }

  DG.cancelDrag = function () {
    if (drag) finish();
  };

  DG.stopEditing = function () { toggle(false); };

  function toggle(open) {
    if (!DG.board) return;
    DG.editing = open === undefined ? !DG.editing : open;
    if (DG.editing) DG.goHome();
    if (DG.editing && !tray) buildTray();
    if (!DG.editing) {
      cancel();
      say("");
    }
    document.documentElement.toggleAttribute("data-editing", DG.editing);
    tray.hidden = !DG.editing;
    Array.prototype.forEach.call(DG.board.querySelectorAll(".dgw"), function (node) {
      if (DG.editing) return DG.decorate(node, item(node.getAttribute("data-id")));
      var layer = node.querySelector(".dgw-edit");
      if (layer) layer.remove();
      node.querySelector(".dgw-body").inert = false;
    });
    DG.render();
    var button = document.getElementById("dg-edit");
    if (button) button.setAttribute("aria-pressed", DG.editing);
    if (DG.editing) {
      var look = document.getElementById("dg-look");
      if (look && look.getAttribute("aria-expanded") === "true") look.click();
      DG.board.scrollIntoView({ block: "start", behavior: "smooth" });
      tray.querySelector(".dgw-done").focus({ preventScroll: true });
    } else if (button) {
      button.focus({ preventScroll: true });
    }
  }

  function addButton() {
    var actions = document.getElementById("dg-actions");
    if (!actions || document.getElementById("dg-edit")) return;
    var button = DG.el("button", { id: "dg-edit", type: "button", "aria-pressed": DG.editing });
    button.appendChild(DG.icon(PEN));
    button.appendChild(DG.el("span", {}, "Modifica widget"));
    button.addEventListener("click", function () { toggle(); });
    actions.insertBefore(button, document.getElementById("dg-look"));
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !DG.editing) return;
    if (drag) cancel();
    else toggle(false);
  });

  addButton();
  setInterval(addButton, 500);
})();
