/* Dados y Mazmorras · modos de juego: Cuento (sin muerte permanente) y Desafío diario.
   Se carga antes de juego.js; juego.js lo llama con ganchos marcados [MODOS] y le da sus piezas con MODOS.conectar(api).

   · Cuento: una dificultad más («cuento» en DIFICULTADES de juego.js). Los caídos se levantan con 1 PG al
     terminar cada combate y, si cae todo el grupo, la pelea se repite desde el principio con el grupo curado
     en vez de acabar la partida. Enemigos algo más blandos, acampar barato y una poción extra. Pensado para
     jugar en familia; funciona en línea porque todo lo decide el anfitrión y vive en S (S.dificultad, S.cuento).

   · Desafío diario: la misma partida para todo el mundo cada día. Grupo fijo de tres héroes sacado de la fecha,
     dificultad Héroe, sin mejoras del altar ni grado de leyenda y sin Acto V. Mientras se juega (solo en este
     móvil), Math.random se cambia por un generador con semilla (mulberry32). La semilla se «ancla» de nuevo
     en puntos fijos: al empezar, al empezar cada acto (antes de generar el mapa), al pisar cada casilla, antes de
     cada escena encadenada, al elegir una opción (misma opción, misma tirada) y al ganar un combate (mismo botín). Así el mapa de cada acto y lo que hay en cada casilla son iguales para todos
     aunque las animaciones también tiren de Math.random entre medias.
     Límites (aceptados): los dados de combate dependen de cuántas veces se llamó a Math.random desde el último
     ancla (animaciones, minijuegos, velocidad del móvil), así que dos personas que pisan la misma casilla ven
     el mismo encuentro pero los golpes pueden caer distinto. Las tiendas y premios de la casilla sí coinciden.
     La fecha es la local del móvil (como el augurio del día).
     Puntuación = puntuacion() de juego.js. Se guarda el mejor resultado del día en este móvil (dym-reto) y,
     si hay base de datos (claude.ai), en retos/<fecha>/puntos/<id del jugador>. Sin window.claude solo se ve
     el récord local. S.reto = { fecha, semilla } (JSON plano). */
const MODOS = (() => {
  "use strict";
  let A = null;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const leerLS = (k, def) => { try { const v = localStorage.getItem(k); return v === null ? def : v; } catch (e) { return def; } };
  const escribirLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* =========================== Cuento =========================== */
  const esCuento = S => !!S && S.dificultad === "cuento";
  /* Al empezar: una poción de regalo. */
  function alEmpezarCuento(S) {
    if (!esCuento(S)) return;
    S.cuento = { reintentos: 0 };
    S.zurron.pocion += 1;
    A.log("Modo cuento: aquí nadie muere de verdad. Los caídos se levantan tras cada pelea y, si caéis todos, se vuelve a intentar.", "esc");
  }
  /* Tras ganar un combate, los caídos se levantan con 1 PG (antes de curas de bardo, raíces, etc.). */
  function alVencer(S) {
    /* Desafío: el botín de cada casilla es el mismo para todos aunque el combate haya ido distinto. */
    if (S.reto && S.mapa) anclar("victoria", S.acto, S.mapa.fila, S.mapa.col);
    if (!esCuento(S)) return;
    const levantados = S.players.filter(p => p.alma <= 0);
    if (!levantados.length) return;
    levantados.forEach(p => { p.alma = 1; p.est = {}; });
    A.log(`${levantados.map(p => p.nombre).join(" y ")} se levanta${levantados.length > 1 ? "n" : ""} con un susto y 1 PG.`, "ok");
  }
  /* Cae todo el grupo en combate: en vez de perder, el cuento vuelve atrás y la pelea se repite. */
  function alCaerGrupo(S) {
    if (!esCuento(S) || !S.combate || !S.esc) return false;
    const pelea = JSON.parse(JSON.stringify(S.esc));
    S.combate = null; S.bloqueo = null;
    A.soltar();
    S.players.forEach(p => { p.alma = A.maxAlma(p); p.pm = A.pmMax(p); p.est = {}; });
    S.cuento = S.cuento || { reintentos: 0 };
    S.cuento.reintentos++;
    S.modo = "escena"; S.fase = "elegir"; S.resultado = null;
    S.esc = { tipo: "relato", fondo: pelea.fondo, titulo: "El cuento no acaba así",
      texto: `«…y cuando parecía que todo estaba perdido», dice el narrador, «los héroes se levantaron.» Pasa la página hacia atrás: la pelea contra <b>${esc(pelea.titulo || "el enemigo")}</b> vuelve a empezar y estáis curados del todo.`,
      boton: "Volver a intentarlo" };
    S.siguiente = [{ cuento: pelea }].concat(S.siguiente || []);
    A.log("Todo el grupo ha caído… pero esto es un cuento. Volvéis a intentarlo.", "esc");
    A.fx({ tipo: "anuncio", texto: "¡Otra vez!", sub: "El cuento no acaba así", tono: "turno" });
    A.guardar(); A.render();
    return true;
  }

  /* =========================== Generador con semilla =========================== */
  /* FNV-1a de 32 bits para pasar textos a semillas. */
  function hash(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(a) {
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const RNG = { original: Math.random, gen: null, fecha: null, activo: false };
  function instalar(fecha, clave) {
    RNG.fecha = fecha;
    RNG.gen = mulberry32(hash(`${fecha}|${clave}`));
    if (!RNG.activo) { RNG.original = Math.random; Math.random = () => RNG.gen(); RNG.activo = true; }
  }
  function desinstalar() {
    if (!RNG.activo) return;
    Math.random = RNG.original; RNG.activo = false; RNG.gen = null;
  }
  /* Punto fijo de la partida: desde aquí la secuencia es la misma para todos. */
  function anclar(...partes) { if (RNG.activo && RNG.fecha) RNG.gen = mulberry32(hash(`${RNG.fecha}|${partes.join(":")}`)); }

  /* =========================== Desafío diario =========================== */
  const hoy = () => { const f = new Date(); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`; };
  const fechaBonita = f => { const [y, m, d] = f.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); };
  let empezando = false;
  /* Grupo del día: tres clases distintas y razas sin desbloqueo, sacados de la fecha. */
  function grupoDelDia(fecha = hoy()) {
    const r = mulberry32(hash(fecha + "|grupo"));
    const D = DATOS, pick = a => a[Math.floor(r() * a.length)];
    const clases = Object.keys(D.CLASES).slice();
    for (let i = clases.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [clases[i], clases[j]] = [clases[j], clases[i]]; }
    const razas = Object.keys(D.RAZAS).filter(k => !D.RAZAS[k].bloqueada && HEROES.RAZAS[k]);
    const nombres = D.NOMBRES.slice();
    return clases.slice(0, 3).map(clase => {
      const raza = pick(razas), vis = HEROES.RAZAS[raza];
      const nombre = nombres.splice(Math.floor(r() * nombres.length), 1)[0];
      return { nombre, raza, clase, alin: "N",
        look: { piel: pick(vis.pieles), pelo: vis.pelos.length ? pick(vis.pelos) : null, tela: HEROES.TELA_CLASE[clase], peinado: pick(["corto", "largo", "recogido", "rizado"]), barba: r() < 0.3 } };
    });
  }
  /* El botón «Jugar el desafío»: la partida empieza con el generador ya puesto. */
  function empezarReto() {
    const fecha = hoy();
    empezando = true;
    instalar(fecha, "inicio");
    try { A.nuevaPartida(grupoDelDia(fecha), null, "normal"); }
    finally { empezando = false; }
  }
  /* nuevaPartida pregunta esto para no aplicar mejoras del altar ni leyenda (cada móvil tiene las suyas). */
  const sinMejoras = () => empezando;
  function alEmpezar(S) {
    alEmpezarCuento(S);
    if (!empezando) return;
    S.reto = { fecha: RNG.fecha || hoy(), semilla: hash(RNG.fecha || hoy()) };
    S.abismo = false;
    S.leyenda = 0;
    A.log(`Desafío del ${fechaBonita(S.reto.fecha)}: el mismo mapa y los mismos encuentros para todo el mundo.`, "esc");
  }
  /* Se llama en cada render: el generador solo está puesto mientras se juega un desafío en este móvil. */
  function sincronizar(S, mando) {
    if (empezando) return;
    const quiere = !!(S && S.reto && !S.online && mando && !S.final && !S.derrota);
    if (quiere && !RNG.activo) instalar(S.reto.fecha, `carga:${S.acto}:${S.mapa ? S.mapa.fila : -1}:${S.rev || 0}`);
    else if (!quiere && RNG.activo) desinstalar();
  }

  /* ---------- Récords: local y en la base de datos ---------- */
  const tabla = { fecha: null, filas: null, cargando: false, error: false, nombres: {}, yo: null, t: 0 };
  const local = () => { try { return JSON.parse(leerLS("dym-reto", "{}")) || {}; } catch (e) { return {}; } };
  const mejorLocal = (fecha = hoy()) => { const l = local(); return l.fecha === fecha ? l : null; };
  async function usuario() {
    if (tabla.yo !== null) return tabla.yo;
    try {
      const u = window.claude && window.claude.use ? await window.claude.use("user") : null;
      const yo = u ? await u.me() : null;
      tabla.usuario = u;
      tabla.yo = yo && yo.id ? yo : false;
    } catch (e) { tabla.yo = false; }
    return tabla.yo;
  }
  const coleccion = fecha => `retos/${fecha}/puntos`;
  function alTerminar(S, fin) {
    if (!S || !S.reto || S.reto.enviado) return;
    S.reto.enviado = true;
    const puntos = S.puntos || 0, fecha = S.reto.fecha;
    const l = local(), previo = l.fecha === fecha ? l : { fecha, mejor: 0, partidas: 0 };
    previo.partidas = (previo.partidas || 0) + 1;
    if (puntos >= (previo.mejor || 0)) { previo.mejor = puntos; previo.acto = S.acto; previo.fin = fin; }
    escribirLS("dym-reto", JSON.stringify(previo));
    A.log(`Desafío del día: ${puntos} puntos${puntos >= previo.mejor ? " (tu mejor marca de hoy)" : ` (tu mejor: ${previo.mejor})`}.`, "nivel");
    enviar(fecha, { puntos, acto: S.acto, fin, grupo: S.players.map(p => p.nombre).join(", ") });
  }
  async function enviar(fecha, fila) {
    const db = A && A.db();
    if (!db) return;
    const yo = await usuario();
    if (!yo) return;
    try {
      const ref = db.doc(`${coleccion(fecha)}/${yo.id}`);
      const ya = await ref.get();
      const antes = ya.exists ? ya.data() : null;
      if (antes && (antes.puntos || 0) >= fila.puntos) return;
      await ref.set(Object.assign({ uid: yo.id, t: Date.now() }, fila));
      tabla.t = 0; cargarTabla(true);
    } catch (e) { /* sin permiso o sin conexión: queda el récord local */ }
  }
  /* Top 10 del día (una consulta cada minuto como mucho, con tiempo límite de 10 s). */
  async function cargarTabla(forzar) {
    const fecha = hoy(), db = A && A.db();
    if (!db || tabla.cargando) return;
    if (!forzar && tabla.fecha === fecha && Date.now() - tabla.t < 60000) return;
    tabla.cargando = true; tabla.fecha = fecha; tabla.t = Date.now();
    const reloj = setTimeout(() => { if (tabla.cargando) { tabla.cargando = false; tabla.error = true; repintar(); } }, 10000);
    try {
      const snap = await db.collection(coleccion(fecha)).orderBy("puntos", "desc").limit(10).get();
      tabla.filas = snap.docs.map(d => d.data()).filter(x => x && typeof x.puntos === "number");
      tabla.error = false;
      await usuario();
      const ids = tabla.filas.map(f => f.uid).filter(Boolean);
      if (ids.length && tabla.usuario && tabla.usuario.profiles) {
        try { const ps = await tabla.usuario.profiles(ids); Object.keys(ps || {}).forEach(id => { tabla.nombres[id] = (ps[id] && ps[id].name) || ""; }); } catch (e) {}
      }
    } catch (e) { tabla.error = true; }
    clearTimeout(reloj);
    tabla.cargando = false;
    repintar();
  }
  function repintar() {
    const el = document.getElementById("reto-tabla"); if (el) el.innerHTML = htmlTabla();
    const po = document.getElementById("reto-podio"); if (po) po.innerHTML = htmlPodio();
  }
  /* Los tres primeros, en pequeño, para la tarjeta de la portada. */
  function htmlPodio() {
    if (!tabla.filas || !tabla.filas.length) return "";
    const yo = tabla.yo && tabla.yo.id;
    return `<ol class="reto-podio">${tabla.filas.slice(0, 3).map((f, i) => `<li class="${f.uid === yo ? "yo" : ""}"><span class="pos">${i + 1}</span><span class="quien">${esc(tabla.nombres[f.uid] || (f.uid === yo && tabla.yo.name) || "Aventurero")}</span><b>${f.puntos}</b></li>`).join("")}</ol>`;
  }
  function htmlTabla() {
    const ml = mejorLocal();
    const db = A && A.db();
    if (!db) return `<p class="reto-vacio">${ml ? `Tu mejor marca de hoy: <b>${ml.mejor}</b> puntos.` : "Aún no has jugado el desafío de hoy."} La clasificación se ve al abrir el juego en claude.ai.</p>`;
    if (!tabla.filas) return `<p class="reto-vacio">${tabla.error ? "No se pudo cargar la clasificación." : "Cargando la clasificación…"}</p>`;
    if (!tabla.filas.length) return `<p class="reto-vacio">Nadie ha jugado aún el desafío de hoy. ¡Sé el primero!</p>`;
    const yo = tabla.yo && tabla.yo.id;
    return `<ol class="reto-lista">${tabla.filas.map((f, i) => `<li class="${f.uid === yo ? "yo" : ""}"><span class="pos">${i + 1}</span><span class="quien">${esc(tabla.nombres[f.uid] || (f.uid === yo && tabla.yo.name) || "Aventurero")}<small>${esc(f.grupo || "")} · ${f.fin === "derrota" ? `cayó en el acto ${DATOS.ROMANOS[Math.max(0, f.acto || 0)]}` : f.fin ? "¡lo terminó!" : `acto ${DATOS.ROMANOS[Math.max(0, f.acto || 0)]}`}</small></span><b>${f.puntos}</b></li>`).join("")}</ol>`;
  }
  /* Tarjeta de la portada: grupo del día, tu marca y el podio. */
  function htmlInicio() {
    cargarTabla();
    const fecha = hoy(), ml = mejorLocal(fecha), g = grupoDelDia(fecha), C = DATOS.CLASES;
    return `<section class="reto-card" aria-label="Desafío de hoy">
      <header><b>Desafío de hoy</b><span>${esc(fechaBonita(fecha))}</span></header>
      <div class="reto-grupo">${g.map(h => `<span><canvas class="mini" data-tam="26" data-look='${esc(JSON.stringify(Object.assign({ raza: h.raza, clase: h.clase }, h.look)))}'></canvas><small>${esc(h.nombre)}<i>${esc(C[h.clase].nombre)}</i></small></span>`).join("")}</div>
      <div id="reto-podio">${htmlPodio()}</div>
      <div class="reto-pie"><span>${ml ? `Tu mejor: <b>${ml.mejor}</b>` : "Mismo mapa para todos"}</span>
        <button type="button" class="boton sec mini" data-ui="reto-tabla">Clasificación</button>
        <button type="button" class="boton mini" data-ui="reto-jugar">Jugar</button></div>
    </section>`;
  }
  /* Ventana con el top 10 y las reglas. */
  function htmlModal() {
    cargarTabla();
    const fecha = hoy(), g = grupoDelDia(fecha), C = DATOS.CLASES, R = DATOS.RAZAS;
    return `<h2>Desafío de hoy</h2>
      <p class="quien">${esc(fechaBonita(fecha))} · dificultad Héroe · grupo fijo · sin mejoras del altar</p>
      <div class="reto-grupo grande">${g.map(h => `<span><canvas class="mini" data-tam="34" data-look='${esc(JSON.stringify(Object.assign({ raza: h.raza, clase: h.clase }, h.look)))}'></canvas><small>${esc(h.nombre)}<i>${esc(C[h.clase].nombre)}</i><i>${esc(R[h.raza].nombre)}</i></small></span>`).join("")}</div>
      <h3>Los diez mejores</h3>
      <div id="reto-tabla">${htmlTabla()}</div>
      <p class="reto-nota">Todos jugáis el mismo mapa, con los mismos encuentros en cada casilla. Los dados de los combates pueden caer distinto.</p>
      <button type="button" class="boton" data-ui="reto-jugar">Jugar el desafío</button>`;
  }

  /* =========================== Interfaz =========================== */
  /* Clics propios (los de juego.js no los conocen). */
  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest("button[data-ui]");
    if (!b || b.disabled || !A) return;
    if (b.dataset.ui === "reto-jugar") { A.cerrarModal(); empezarReto(); }
    else if (b.dataset.ui === "reto-tabla") { tabla.t = 0; A.abrirModal({ tipo: "reto" }); }
  });

  return {
    conectar: api => { A = api; },
    esCuento, alVencer, alCaerGrupo, anclar, sincronizar, sinMejoras, alEmpezar, alTerminar,
    htmlInicio, htmlModal, cargarTabla, grupoDelDia, hoy,
    /* Para las pruebas: */ _rng: RNG, _hash: hash, _mulberry32: mulberry32
  };
})();
