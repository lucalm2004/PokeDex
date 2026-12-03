// Reproductor para ver la pieza en un navegador normal (lo carga index.php).
// HyperFrames no usa este archivo: al renderizar el MP4 él mismo mueve la línea de tiempo y el sonido.
(function () {
  const root = document.getElementById("root");
  const tl = window.__timelines.main;
  const timed = (el) => ({ el, start: Number(el.dataset.start), end: Number(el.dataset.start) + Number(el.dataset.duration) });
  const clips = [...root.querySelectorAll(".clip:not(audio)")].map(timed);
  const sounds = [...root.querySelectorAll("audio")].map(timed);
  sounds.forEach((s) => (s.el.volume = Math.min(1, Number(s.el.dataset.volume || 1))));

  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    root.style.transformOrigin = "0 0";
    root.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
  }
  function frame() {
    const t = tl.time();
    clips.forEach((c) => (c.el.style.visibility = t >= c.start && t < c.end ? "visible" : "hidden"));
    sounds.forEach((s) => {
      const on = tl.isActive() && t >= s.start && t < s.end;
      if (on && s.el.paused) {
        s.el.currentTime = t - s.start;
        s.el.play().catch(() => {});
      } else if (!on && !s.el.paused) s.el.pause();
    });
  }
  document.documentElement.style.cssText = "width:100%;height:100%;background:#050a18";
  document.body.style.cssText = "width:100%;height:100%;margin:0;overflow:hidden;background:#050a18;cursor:pointer";
  addEventListener("resize", fit);
  fit();
  tl.eventCallback("onUpdate", frame);
  tl.eventCallback("onComplete", () => sounds.forEach((s) => s.el.pause()));
  frame();

  // El navegador solo deja sonar tras un clic: clic para empezar o volver a empezar.
  document.body.addEventListener("click", () => {
    sounds.forEach((s) => s.el.pause());
    tl.restart();
  });
})();
