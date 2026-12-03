// Reproductor para ver la pieza en un navegador normal (lo carga index.php).
// HyperFrames no usa este archivo: al renderizar el MP4 él mismo mueve la línea de tiempo.
(function () {
  const root = document.getElementById("root");
  const tl = window.__timelines.main;
  const total = Number(root.dataset.duration);
  const clips = [...root.querySelectorAll(".clip")].map((el) => ({
    el,
    start: Number(el.dataset.start),
    end: Number(el.dataset.start) + Number(el.dataset.duration),
  }));
  const audio = window.__MUSIC ? new Audio(window.__MUSIC) : null;

  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    root.style.transformOrigin = "0 0";
    root.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
  }
  function show(t) {
    clips.forEach((c) => (c.el.style.visibility = t >= c.start && t < c.end ? "visible" : "hidden"));
  }
  document.documentElement.style.cssText = "width:100%;height:100%;background:#050a18";
  document.body.style.cssText = "width:100%;height:100%;margin:0;overflow:hidden;background:#050a18;cursor:pointer";
  addEventListener("resize", fit);
  fit();

  tl.eventCallback("onUpdate", () => show(tl.time()));
  tl.eventCallback("onComplete", () => {
    if (audio) audio.pause();
  });
  show(0);

  let started = false;
  function start() {
    started = true;
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
    tl.restart();
  }
  // Clic: empieza (con sonido) o vuelve a empezar. Sin música arranca sola.
  document.body.addEventListener("click", start);
  if (!audio) start();
  else if (!started) tl.pause(0);
  void total;
})();
