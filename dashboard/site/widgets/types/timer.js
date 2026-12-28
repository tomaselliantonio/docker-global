(function () {
  var DG = window.DG;
  var MODES = { focus: { name: "Focus", seconds: 25 * 60 }, pause: { name: "Pausa", seconds: 5 * 60 } };
  var audio = null;

  function unlock() {
    if (!window.AudioContext) return;
    if (!audio) audio = new window.AudioContext();
    if (audio.state === "suspended") audio.resume();
  }

  function beep() {
    if (!audio || audio.state !== "running") return;
    [0, 0.25, 0.5].forEach(function (delay) {
      var tone = audio.createOscillator();
      var volume = audio.createGain();
      var at = audio.currentTime + delay;
      tone.frequency.value = 880;
      volume.gain.setValueAtTime(0.12, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.2);
    });
  }

  function day(time) {
    return new Date(time).toDateString();
  }

  DG.register("timer", {
    name: "Timer focus",
    description: "25 minuti di studio, 5 di pausa",
    icon: "M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z",
    sizes: ["s", "m"],
    single: true,
    mount: function (body, ctx) {
      var data = ctx.data;
      if (!MODES[data.mode]) data.mode = "focus";
      var time = DG.el("div", { "class": "dgw-big", role: "timer" });
      var info = DG.el("p", { "class": "dgw-sub" });
      var row = DG.el("div", { "class": "dgw-row" });
      var main = DG.button("", function () {
        unlock();
        if (data.endsAt) {
          data.left = remaining();
          delete data.endsAt;
        } else {
          data.endsAt = Date.now() + remaining() * 1000;
        }
        ctx.save();
        paint();
        schedule();
      }, "dgw-button dgw-primary");
      var alarm = null;
      var other = DG.button("", function () {
        if (data.endsAt || data.left) reset(data.mode);
        else reset(data.mode === "focus" ? "pause" : "focus");
      });
      row.appendChild(main);
      row.appendChild(other);
      body.appendChild(time);
      body.appendChild(info);
      body.appendChild(row);

      function remaining() {
        if (data.endsAt) return Math.max(0, Math.ceil((data.endsAt - Date.now()) / 1000));
        return data.left || MODES[data.mode].seconds;
      }

      function schedule() {
        clearTimeout(alarm);
        if (data.endsAt) alarm = setTimeout(paint, Math.max(0, data.endsAt - Date.now()) + 20);
      }

      function reset(mode) {
        clearTimeout(alarm);
        data.mode = mode;
        delete data.endsAt;
        delete data.left;
        ctx.save();
        paint();
      }

      function paint() {
        if (data.endsAt && remaining() === 0) {
          if (data.mode === "focus") {
            var ended = day(data.endsAt);
            if (data.day !== ended) data.done = 0;
            data.day = ended;
            data.done = (data.done || 0) + 1;
          }
          if (Date.now() - data.endsAt < 90000) beep();
          return reset(data.mode === "focus" ? "pause" : "focus");
        }
        var left = remaining();
        time.textContent = String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
        var done = data.day === day(Date.now()) ? data.done : 0;
        info.textContent = MODES[data.mode].name + " · oggi " + (done || 0);
        main.textContent = data.endsAt ? "Pausa" : data.left ? "Riprendi" : "Avvia";
        other.textContent = data.endsAt || data.left ? "Azzera" : data.mode === "focus" ? "Pausa 5′" : "Focus 25′";
      }

      function wake() {
        if (data.endsAt) unlock();
      }

      document.addEventListener("pointerdown", wake);
      paint();
      schedule();
      return {
        tick: paint,
        destroy: function () {
          clearTimeout(alarm);
          document.removeEventListener("pointerdown", wake);
        }
      };
    }
  });
})();
