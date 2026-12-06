/* Bot de pruebas de las campañas: juega partidas completas (una por campaña) eligiendo opciones al azar
   y comprueba que no hay errores, que salen las escenas propias de cada trama y que se llega a un final.

   node plato/dev/prueba_campanas.js [--campanas ignarax,peste] [--runs 1] [--heroes 2] [--dif facil] [--abismo] [--maxmin 6]
   (requiere playwright; construye antes con: python3 plato/construir.py) */
const { chromium } = require("playwright");
const path = require("path");
const args = process.argv.slice(2);
const opt = (k, def) => { const i = args.indexOf("--" + k); return i < 0 ? def : (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true); };
const INDEX = path.resolve(opt("index", path.join(__dirname, "..", "index.html")));
const HEROES = +opt("heroes", 2), DIF = opt("dif", "facil"), RUNS = +opt("runs", 1), MAXMIN = +opt("maxmin", 6), ABISMO = !!opt("abismo", false);
const TODAS = ["ignarax", "reliquia", "peste", "corona", "caravana", "estrellas"];
const LISTA = opt("campanas", null) ? String(opt("campanas")).split(",") : TODAS;

async function unaPartida(browser, clave, n) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errores = [];
  page.on("pageerror", e => errores.push(String((e && e.stack) || e)));
  page.on("console", m => { if (m.type() === "error") errores.push("console: " + m.text()); });
  await page.addInitScript(ab => {
    try {
      localStorage.setItem("dym-tuto", "1"); localStorage.setItem("dym-sonido", "0"); localStorage.setItem("dym-musica", "0");
      if (ab) localStorage.setItem("dym-meta", JSON.stringify({ runas: 0, logros: { dragon: true }, mejoras: {}, historial: [], records: {} }));
    } catch (e) {}
  }, ABISMO);
  await page.goto("file://" + INDEX + "#prueba-rapido");
  await page.waitForFunction(() => window.__dym);
  await page.evaluate(c => {
    window.__dym.auto = () => (Math.random() < 0.5 ? 2 : 1);
    window.__dym.campana = c;
    window.__bot = { escenas: [], jefes: [], origen: null, acusacion: false, eleccion: false, pistas: 0, actos: [] };
  }, clave);
  await page.evaluate(() => document.querySelector('[data-ui="local"]').click());
  await page.waitForTimeout(150);
  for (let i = 1; i < HEROES; i++) { await page.evaluate(() => document.querySelector('[data-ui="sel-anadir"]').click()); await page.waitForTimeout(40); }
  await page.evaluate(d => { const b = document.querySelector(`[data-ui="dif"][data-k="${d}"]`); if (b) b.click(); }, DIF);
  await page.evaluate(() => document.querySelector('[data-ui="sel-listo"]').click());
  const t0 = Date.now();
  let fin = null, derrotas = 0, ultimaClave = "", ultimoCambio = Date.now();
  while (Date.now() - t0 < MAXMIN * 60000) {
    const r = await page.evaluate(paso, { derrotas }).catch(e => ({ err: String(e) }));
    if (r.err) { errores.push("bot: " + r.err); break; }
    if (r.fin) { fin = r.fin; break; }
    if (r.derrota) derrotas++;
    const k = JSON.stringify(r.clave);
    if (k !== ultimaClave) { ultimaClave = k; ultimoCambio = Date.now(); }
    if (Date.now() - ultimoCambio > 20000) { errores.push("atascado: " + k); break; }
    await page.waitForTimeout(r.accion ? 12 : 20);
  }
  const res = await page.evaluate(() => {
    const S = window.__dym.estado(), B = window.__bot;
    return { campana: S && S.campana, final: S && S.final, acto: S && S.acto, abismo: S && S.abismo, bot: B,
      codas: [...document.querySelectorAll("#panel p")].map(p => p.textContent).slice(-12) };
  }).catch(e => ({ err: String(e) }));
  await ctx.close();
  return { clave, n, fin, derrotas, ms: Date.now() - t0, errores, res };
}

/* Dentro de la página: anota lo que se ve de la campaña y pulsa un botón. */
function paso(cfg) {
  const D = window.__dym, S = D.estado(), I = D.interno(), B = window.__bot;
  const vis = b => b && !b.disabled && !b.closest("[hidden]");
  const todos = sel => [...document.querySelectorAll(sel)].filter(vis);
  const uno = sel => todos(sel)[0];
  const azar = a => a[Math.floor(Math.random() * a.length)];
  const clave = S ? [S.acto, S.modo, S.esc && S.esc.tipo, S.esc && S.esc.titulo, S.fase, S.combate && S.combate.ronda, S.combate && S.combate.fase, S.mapa && S.mapa.fila, S.rev] : ["sin"];
  if (S && S.esc) {
    const e = S.esc, id = `${S.acto}|${e.tipo}|${e.titulo}`;
    if (e.trama && !B.escenas.includes(id)) B.escenas.push(id);
    if (e.eleccionTrama) B.eleccion = true;
    if (e.origen) B.origen = e.titulo;
    if (e.acusacion) B.acusacion = true;
    if (e.esJefe && !B.jefes.includes(e.titulo)) B.jefes.push(e.titulo);
    if (e.tipo === "relato" && !B.actos.includes(e.titulo)) B.actos.push(e.titulo);
    if (S.campana && S.campana.semillas) B.pistas = S.campana.semillas.pistas || 0;
  }
  const pulsa = (b, accion) => { b.click(); return { accion, clave }; };
  const capa = document.querySelector("#capa");
  if (capa && !capa.hidden) { const c = uno('#modal [data-ui="cerrar"]'); if (c) { c.click(); return { clave }; } }
  if (!S) return { clave };
  if (S.final) return { fin: "final", clave };
  if (S.derrota) {
    if (cfg.derrotas >= 12) return { fin: "derrota", clave };
    const b = uno('[data-juego="reintentar"]'); if (b) return Object.assign(pulsa(b, "reintentar"), { derrota: true });
    return { clave };
  }
  if (I.ocupado || I.resolviendo || I.certeroActivo || I.tiradaEnCurso) return { clave };
  let b;
  for (const k of ["talento", "aprender", "bendicion", "reliquia", "premio"]) if ((b = todos(`[data-juego="${k}"]`)).length) return pulsa(k === "aprender" ? b[b.length - 1] : azar(b), k);
  if ((b = todos('.chip-heroe.mejor[data-juego="equipar"]')).length) return pulsa(b[0], "equipar");
  if (S.combate && S.combate.fase === "plan") {
    if ((b = uno('[data-juego="equipo"]'))) return pulsa(b, "equipo");
    const habs = todos('[data-juego="hab"]');
    if (habs.length) { const dano = habs.filter(x => ["fisica", "arcana", "sagrada"].includes(x.dataset.tipo)); return pulsa(azar(dano.length && Math.random() < 0.85 ? dano : habs), "hab"); }
    for (const v of ["forcejeo", "concentrar"]) if ((b = uno(`[data-juego="accion"][data-v="${v}"]`))) return pulsa(b, v);
    if ((b = uno('[data-juego="objeto"]'))) return pulsa(b, "objeto");
    if ((b = uno('[data-ui="volver-menu"]'))) { b.click(); return { clave }; }
    return { clave };
  }
  if (S.combate) return { clave };
  if (S.tienda && S.esc && S.esc.tipo === "tienda" && S.fase !== "resultado") {
    const arts = todos('[data-juego="comprar"]');
    paso.n = (paso.n || 0) + 1;
    if (arts.length && paso.n % 4 && Math.random() < 0.5) return pulsa(azar(arts), "comprar");
    if ((b = uno('[data-juego="terminar"]'))) return pulsa(b, "terminar");
  }
  /* En la elección de trama, la forzada es la primera. */
  if (S.esc && S.esc.eleccionTrama && S.fase !== "resultado" && (b = uno('[data-juego="op"][data-v="0"]'))) return pulsa(b, "trama");
  if ((b = todos('[data-juego="op"]')).length) return pulsa(azar(b), "op");
  if ((b = todos('[data-juego="resp"]')).length) return pulsa(azar(b), "resp");
  if ((b = todos('[data-juego="final"]')).length) return pulsa(azar(b), "final");
  if ((b = uno('[data-juego="abrir"]'))) return pulsa(b, "abrir");
  if (S.modo === "mapa") {
    const ac = uno('[data-juego="acampar"]');
    if (ac && (S.players.some(p => p.alma <= 0) || Math.random() < 0.5)) return pulsa(ac, "acampar");
    if ((b = uno('.camino[data-juego="nodo"]'))) return pulsa(b, "nodo");
    if ((b = todos('[data-ui="ver-camino"]')).length) { azar(b).click(); return { clave }; }
  }
  if ((b = uno('[data-juego="continuar"]'))) return pulsa(b, "continuar");
  return { clave };
}

(async () => {
  const browser = await chromium.launch();
  const resumen = [];
  let fallos = 0;
  for (const clave of LISTA) for (let n = 0; n < RUNS; n++) {
    const r = await unaPartida(browser, clave, n);
    const c = (r.res && r.res.campana) || {}, B = (r.res && r.res.bot) || {};
    const finalOk = !!(r.res && r.res.final) && (clave === "ignarax" ? ["heroes", "codicia", "ignarax_juramento", "ignarax_pacto"].includes(r.res.final) : r.res.final.startsWith(clave));
    const checks = { sinErrores: r.errores.length === 0, trama: c.clave === clave, eleccion: !!B.eleccion, origen: !!B.origen, acusacion: !!B.acusacion,
      escenasTrama: (B.escenas || []).length >= (clave === "ignarax" ? 3 : 10), final: finalOk };
    const ok = Object.values(checks).every(Boolean);
    if (!ok) fallos++;
    resumen.push({ clave, ok, final: r.res && r.res.final, acto: r.res && r.res.acto, derrotas: r.derrotas, s: Math.round(r.ms / 1000), escenas: (B.escenas || []).length, pistas: B.pistas, jefes: B.jefes, flags: Object.keys(c.flags || {}) });
    console.log(`${ok ? "OK  " : "FALLO"} ${clave.padEnd(9)} final=${r.res && r.res.final} acto=${r.res && r.res.acto} derrotas=${r.derrotas} ${Math.round(r.ms / 1000)}s escenas=${(B.escenas || []).length} pistas=${B.pistas} origen="${B.origen}" acusación=${B.acusacion}`);
    console.log(`      jefes: ${(B.jefes || []).join(" · ")}`);
    console.log(`      marcas: ${Object.keys(c.flags || {}).join(", ")}`);
    if (!ok) console.log("      comprobaciones:", JSON.stringify(checks));
    r.errores.slice(0, 5).forEach(e => console.log("      ERR", e.slice(0, 500)));
  }
  await browser.close();
  console.log(`\n${resumen.length - fallos}/${resumen.length} partidas correctas.`);
  process.exit(fallos ? 1 : 0);
})();
