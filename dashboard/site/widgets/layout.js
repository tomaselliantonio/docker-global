(function (root) {
  var COLS = 4;
  var NARROW = 2;
  var MAX_ROWS = 40;
  var SIZES = { s: { w: 1, h: 1, name: "Piccolo" }, m: { w: 2, h: 1, name: "Medio" }, l: { w: 2, h: 2, name: "Grande" } };

  function rect(item) {
    return { x: item.x, y: item.y, w: SIZES[item.size].w, h: SIZES[item.size].h };
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }

  function fits(items, box, cols, ignore) {
    if (box.x < 0 || box.y < 0 || box.x + box.w > cols || box.y + box.h > MAX_ROWS) return false;
    return items.every(function (item) { return item.id === ignore || !overlap(box, rect(item)); });
  }

  function firstFree(items, size, cols, ignore) {
    var w = Math.min(SIZES[size].w, cols);
    for (var y = 0; y < MAX_ROWS; y++) {
      for (var x = 0; x + w <= cols; x++) {
        if (fits(items, { x: x, y: y, w: w, h: SIZES[size].h }, cols, ignore)) return { x: x, y: y };
      }
    }
    return null;
  }

  function step(items, item, dx, dy, cols) {
    var box = rect(item);
    for (var n = 1; n < MAX_ROWS; n++) {
      var next = { x: box.x + dx * n, y: box.y + dy * n, w: box.w, h: box.h };
      if (next.x < 0 || next.y < 0 || next.x + next.w > cols || next.y + next.h > MAX_ROWS) return null;
      if (fits(items, next, cols, item.id)) return { x: next.x, y: next.y };
    }
    return null;
  }

  function compact(items, cols) {
    var placed = [];
    items.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; }).forEach(function (item) {
      var spot = firstFree(placed, item.size, cols);
      if (spot) placed.push({ id: item.id, size: item.size, x: spot.x, y: spot.y });
    });
    return placed;
  }

  function rows(items) {
    return items.reduce(function (max, item) { return Math.max(max, item.y + SIZES[item.size].h); }, 0);
  }

  function clean(saved, types) {
    var out = [];
    var seen = {};
    var single = {};
    (Array.isArray(saved) ? saved : []).forEach(function (item) {
      if (!item || typeof item.id !== "string" || seen[item.id] || !Object.prototype.hasOwnProperty.call(types, item.type)) return;
      var type = types[item.type];
      if (type.single && single[item.type]) return;
      var size = type.sizes.indexOf(item.size) < 0 ? type.sizes[0] : item.size;
      var spot = { x: item.x, y: item.y };
      var valid = Number.isInteger(spot.x) && Number.isInteger(spot.y) &&
        fits(out, { x: spot.x, y: spot.y, w: SIZES[size].w, h: SIZES[size].h }, COLS);
      if (!valid) spot = firstFree(out, size, COLS);
      if (!spot) return;
      seen[item.id] = single[item.type] = true;
      var data = item.data && typeof item.data === "object" ? item.data : {};
      out.push({ id: item.id, type: item.type, size: size, x: spot.x, y: spot.y, data: data });
    });
    return out;
  }

  var api = { COLS: COLS, NARROW: NARROW, SIZES: SIZES, rect: rect, fits: fits, firstFree: firstFree, step: step, compact: compact, rows: rows, clean: clean };
  if (typeof module === "object" && module.exports) module.exports = api;
  else (root.DG = root.DG || {}).layout = api;
})(this);
