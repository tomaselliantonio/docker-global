(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function el(tag, text, className) {
    var node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  $$("pre").forEach(function (pre) {
    var button = el("button", "Copia", "copy");
    button.type = "button";
    button.addEventListener("click", function () {
      var done = function (label) {
        button.textContent = label;
        setTimeout(function () { button.textContent = "Copia"; }, 1500);
      };
      navigator.clipboard.writeText($("code", pre).textContent)
        .then(function () { done("Copiato"); }, function () { done("Non riuscito"); });
    });
    pre.appendChild(button);
  });

  var form = $("#generatore");

  function quote(value) {
    if (/^[A-Za-z0-9_.\/\\:-]+$/.test(value)) return value;
    if (/["$`!%\r\n]/.test(value) || /\\$/.test(value)) throw new Error('Togli i caratteri " $ ` ! % dai campi.');
    return '"' + value + '"';
  }

  function build() {
    var field = function (name) { return form.elements[name].value.trim(); };
    var tipo = field("tipo");
    var porta = field("porta");
    var nome = field("nome");
    var parts = [field("sistema"), "onboard"];

    if (porta && !(/^\d+$/.test(porta) && +porta > 0 && +porta < 65536)) throw new Error("La porta è un numero da 1 a 65535.");

    if (tipo === "url") {
      if (!porta || !nome) throw new Error("Servono la porta e il nome.");
      parts.push("--url", porta, "--name", quote(nome));
    } else {
      if (!field("cartella")) throw new Error("Indica la cartella del progetto.");
      parts.push(quote(field("cartella")));
      if (tipo === "manuale") {
        if (!field("immagine") || !field("comando") || !porta) throw new Error("Servono immagine, comando e porta.");
        parts.push("--image", quote(field("immagine")), "--command", quote(field("comando")));
      }
      if (porta) parts.push("--port", porta);
      if (nome) parts.push("--name", quote(nome));
    }
    if (field("gruppo")) parts.push("--group", quote(field("gruppo")));
    if (form.elements.anteprima.checked) parts.push("--dry-run");
    return parts.join(" ");
  }

  function update() {
    var tipo = form.elements.tipo.value;
    $$("[data-tipi]", form).forEach(function (node) {
      node.hidden = node.getAttribute("data-tipi").split(" ").indexOf(tipo) < 0;
    });
    var out = $("#comando");
    var warning = $("#avviso");
    try {
      out.textContent = build();
      warning.textContent = "";
      out.parentElement.hidden = false;
    } catch (e) {
      warning.textContent = e.message;
      out.parentElement.hidden = true;
    }
  }

  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  if (!/Win/.test(navigator.platform)) form.elements.sistema.value = "python3";
  update();

  var sections = $$("main section");
  $("#cerca").addEventListener("input", function () {
    var words = this.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;
    sections.forEach(function (section) {
      var text = section.textContent.toLowerCase();
      var match = words.every(function (w) { return text.indexOf(w) >= 0; });
      section.hidden = !match;
      $('#indice a[href="#' + section.id + '"]').parentElement.hidden = !match;
      $$("details", section).forEach(function (d) {
        var body = d.textContent.toLowerCase();
        d.open = words.length > 0 && words.every(function (w) { return body.indexOf(w) >= 0; });
      });
      if (match) shown++;
    });
    $("#nessuno").hidden = shown > 0;
  });

  function markCurrent() {
    var visible = sections.filter(function (s) { return !s.hidden; });
    var current = visible[0];
    visible.forEach(function (s) { if (s.getBoundingClientRect().top < window.innerHeight * 0.35) current = s; });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2) current = visible[visible.length - 1];
    $$("#indice a").forEach(function (a) {
      a.setAttribute("aria-current", current && a.hash === "#" + current.id ? "true" : "false");
    });
  }
  window.addEventListener("scroll", markCurrent, { passive: true });
  markCurrent();

  function inline(node, text) {
    text.split(/(`[^`]+`)/).forEach(function (piece) {
      if (/^`[^`]+`$/.test(piece)) node.appendChild(el("code", piece.slice(1, -1)));
      else if (piece) node.appendChild(document.createTextNode(piece));
    });
    return node;
  }

  function renderChangelog(markdown) {
    var box = $("#rilasci");
    box.textContent = "";
    var release = null, list = null, latest = null;
    markdown.split(/\r?\n/).forEach(function (line) {
      var head = line.match(/^## \[([^\]]+)\](?: - (\d{4}-\d{2}-\d{2}))?/);
      if (head) {
        release = el("article", "", "release");
        var title = el("h3", head[2] ? "v" + head[1] : head[1]);
        if (head[2]) {
          var time = el("time", head[2].split("-").reverse().join("/"));
          time.dateTime = head[2];
          title.appendChild(time);
          latest = latest || head[1];
        }
        release.appendChild(title);
        box.appendChild(release);
        list = null;
      } else if (release && /^### /.test(line)) {
        release.appendChild(el("h4", line.slice(4)));
        list = null;
      } else if (release && /^- /.test(line)) {
        if (!list) { list = el("ul"); release.appendChild(list); }
        list.appendChild(inline(el("li"), line.slice(2)));
      } else if (release && line.trim()) {
        release.appendChild(inline(el("p"), line));
        list = null;
      }
    });
    if (!release) box.appendChild(el("p", "Nessuna versione pubblicata."));
    if (latest) {
      var badge = $("#versione");
      badge.textContent = "v" + latest;
      badge.hidden = false;
    }
  }

  fetch("CHANGELOG.md", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(renderChangelog)
    .catch(function () { $("#rilasci").textContent = "Cronologia non disponibile: controlla il file CHANGELOG.md."; })
    .then(function () {
      var target = location.hash && document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
      markCurrent();
    });
})();
