(function () {
  var app = window.DG.app;
  var OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
  var SOFT = "cubic-bezier(0.22, 1, 0.36, 1)";
  var MOVE = "cubic-bezier(0.5, 0, 0.15, 1)";
  var LEAVE = "cubic-bezier(0.55, 0, 0.75, 0.2)";
  var PANELS = ".panel, .tool, .dgw";
  var ITEMS = ".slot, .project, .meet, .month-day";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var leaving = null;

  function quiet() { return reduced.matches || document.documentElement.hasAttribute("data-calm") || !document.body.animate; }

  function run(node, frames, duration, easing, delay, fill) {
    return node.animate(frames, { duration: duration, easing: easing, delay: delay || 0, fill: fill || "backwards" });
  }

  function each(root, selector, draw) { Array.prototype.forEach.call(root.querySelectorAll(selector), draw); }

  function panels(root) {
    return Array.prototype.filter.call(root.querySelectorAll(PANELS), function (node) { return !node.parentElement.closest(PANELS); });
  }

  function items(root, selector, start) {
    each(root, selector, function (node, i) {
      run(node, [{ opacity: 0, transform: "scale(1.075)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
        620, OUT, start + Math.min(i, 9) * 45);
    });
  }

  function enter(view) {
    if (quiet()) return;
    each(view, ".view-head > div:first-child", function (node) {
      run(node, [{ opacity: 0, transform: "scale(1.18)", filter: "blur(14px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], 780, OUT);
    });
    each(view, ".view-head > :not(:first-child) > *", function (node, i) {
      run(node, [{ opacity: 0, transform: "scale(1.3)" }, { opacity: 1, transform: "none" }], 700, SOFT, i * 60);
    });
    panels(view).forEach(function (panel, i) {
      var wait = Math.min(i, 7) * 75;
      run(panel, [{ transform: "translateY(-20px) scale(1.5)" }, { transform: "none" }], 780, MOVE, wait);
      run(panel, [{ opacity: 0 }, { opacity: 1 }], 700, SOFT, wait + 150);
      Array.prototype.forEach.call(panel.children, function (node) {
        run(node, [{ filter: "blur(12px)" }, { filter: "blur(0)" }], 780, "ease-out", wait);
      });
    });
    items(view, ITEMS, 535);
  }

  function leave(view, done) {
    if (quiet()) return done();
    if (leaving) {
      leaving.done = done;
      return;
    }
    var running = [];
    var blur = [{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(14px)" }];
    each(view, ".view-head > div:first-child", function (node) { running.push(run(node, blur, 500, "ease", 0, "forwards")); });
    each(view, ".view-head > :not(:first-child) > *", function (node) {
      running.push(run(node, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.85)" }], 500, LEAVE, 0, "forwards"));
    });
    panels(view).forEach(function (panel, i) {
      var wait = Math.min(i, 4) * 60;
      running.push(run(panel, [{ transform: "none" }, { transform: "scale(0.8)" }], 500, LEAVE, wait, "forwards"));
      running.push(run(panel, [{ opacity: 1 }, { opacity: 0 }], 440, "ease", wait + 60, "forwards"));
      Array.prototype.forEach.call(panel.children, function (node) { running.push(run(node, blur, 425, "ease", wait, "forwards")); });
    });
    leaving = { done: done };
    setTimeout(function () {
      var next = leaving.done;
      leaving = null;
      next();
      running.forEach(function (animation) { animation.cancel(); });
    }, 500);
  }

  function pop(node) {
    if (quiet()) return;
    run(node, [{ transform: "translateY(-6px) scale(0.92)" }, { transform: "none" }], 560, OUT);
    run(node, [{ opacity: 0 }, { opacity: 1 }], 300, SOFT);
    Array.prototype.forEach.call(node.children, function (child) { run(child, [{ filter: "blur(12px)" }, { filter: "blur(0)" }], 560, "ease-out"); });
    items(node, ".line, .menu", 60);
  }

  // Selettore a pillola: il fondo bianco scorre fino alla voce scelta.
  function slide(group) {
    var chosen = group.querySelector('[aria-pressed="true"]');
    if (!chosen || !chosen.offsetWidth) return;
    var pick = group.querySelector(".pick");
    if (!pick) {
      pick = app.el("i", { "class": "pick", "aria-hidden": "true" });
      group.insertBefore(pick, group.firstChild);
      group.classList.add("sliding");
    }
    pick.style.width = chosen.offsetWidth + "px";
    pick.style.transform = "translateX(" + chosen.offsetLeft + "px)";
  }

  app.motion = { busy: function () { return !!leaving; }, enter: enter, leave: leave, pop: pop, slide: slide };
})();
