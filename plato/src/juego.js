/* Dados y Mazmorras · el juego: selección de personajes con cuenta atrás, mapa de caminos por actos,
   combates por iniciativa, sucesos, tiendas y jefes. En línea, el móvil del anfitrión lleva la partida:
   guarda el estado en db y los demás le mandan sus jugadas por la presencia de la sala (room). */
(() => {
"use strict";
const D = DATOS;
const { STATS, ABREV, ROMANOS, NIVELES, NOMBRES, RAZAS, CLASES, ALINEAMIENTOS, HABILIDADES, APRENDE, TALENTOS, ENTRENAMIENTO, OBJETOS, RAREZAS, rareza, BOTIN, RANURAS, TIENDAS, TIPOS_DANO, ENEMIGOS, ACTOS, EVENTOS, HOGUERA, FINALES, EPILOGOS, LORE } = D;
const RP = PX.RAMPAS;

const CLAVE = "dym-partida-v5";
const CLAVE_MESA = "dym-mesa-v5";
const MAX_HEROES = 4;
const SEGUNDOS = 90;
const $ = s => document.querySelector(s);
const d = n => 1 + Math.floor(Math.random() * n);
const tirar = (c, s, b = 0) => { let t = b; for (let i = 0; i < c; i++) t += d(s); return t; };
/* Igual que tirar, pero guarda cada dado para enseñarlo en pantalla. */
const tirarVer = (c, s, b = 0) => { const dados = []; for (let i = 0; i < c; i++) dados.push(d(s)); return { total: dados.reduce((a, x) => a + x, b), dados, caras: s, bono: b }; };
const fmt = n => (n >= 0 ? "+" : "−") + Math.abs(n);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const azarDe = a => a[Math.floor(Math.random() * a.length)];
const reducido = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
/* Solo para pruebas automáticas: #prueba-rapido acelera las esperas. */
const RAPIDO = /rapido/.test(location.hash);
const CONSUMIBLES = TIENDA.ZURRON;
const RELIQUIAS = TIENDA.RELIQUIAS;
/* [MECÁNICAS] elementos y reacciones, vínculos, campamento, contratos y grados de leyenda (mecanicas.js). */
const MEC = typeof MECANICAS !== "undefined" ? MECANICAS : null;
/* [VILLABRUMA] pueblo entre partidas, misiones personales y legado (pueblo.js hace de fachada de misiones_heroe.js y legado.js). */
const VB = typeof PUEBLO !== "undefined" ? PUEBLO : null;
const leer = (k, def) => { try { const v = localStorage.getItem(k); return v === null ? def : v; } catch (e) { return def; } };
const escribir = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

/* Cada pestaña tiene su propia identidad de jugador (sobrevive a recargar la página). */
let miId = (() => {
  try { let v = sessionStorage.getItem("dym-id"); if (!v) { v = "j" + Math.random().toString(36).slice(2, 10); sessionStorage.setItem("dym-id", v); } return v; }
  catch (e) { return "j" + Math.random().toString(36).slice(2, 10); }
})();

let S = null;
let vista = "inicio";
let ocupado = false, submenu = null, modal = null, esperandoHost = false, remoto = null;
let dadoVisto = 0, efectosVistos = 0;
let escJuego = null, escSel = null, escInicio = null;
/* «Ver todo»: oculta la interfaz para contemplar el escenario o el mapa entero. */
let verTodo = false;

/* Bendiciones: mejoras permanentes para todo el grupo que se eligen (1 de 3) tras vencer a un jefe o a una élite. */
const BENDICIONES = {
  filo: { nombre: "Filo bendito", desc: "+2 al daño físico de todo el grupo." },
  arcano: { nombre: "Chispa arcana", desc: "+2 al daño mágico y sagrado." },
  vigor: { nombre: "Vigor de gigante", desc: "+6 PG máximos para todos, desde ya." },
  ojo: { nombre: "Ojo de halcón", desc: "+2 a todas las tiradas de ataque." },
  respiro: { nombre: "Segundo respiro", desc: "Tras cada victoria, todos recuperan un 30 % de sus PG." },
  primer: { nombre: "Emboscada", desc: "Al empezar cada combate, el enemigo recibe 2d6 de daño." },
  reservas: { nombre: "Reservas", desc: "+30 % de maná máximo para todos." },
  fortuna: { nombre: "Fortuna", desc: "+50 % de oro en cada recompensa." },
  piedra: { nombre: "Piel de piedra", desc: "Recibís 1 punto menos de daño por golpe." },
  pulso: { nombre: "Pulso firme", desc: "La zona perfecta del golpe certero es el doble de grande." },
  vampiro: { nombre: "Sed de sangre", desc: "Cada crítico cura 4 PG a quien lo hace." }
};
const tiene = k => !!(S && S.bendiciones && S.bendiciones.includes(k));
/* Reliquias de la partida (tienda.js) y augurio del día. */
const reliquia = k => !!(S && S.reliquias && S.reliquias.includes(k));
const augurio = k => !!(S && S.augurio === k);
/* Marcador de la partida (para la puntuación y algunos logros). */
function anotar(k, n = 1) { if (!S) return 0; S.marcador = S.marcador || {}; S.marcador[k] = (S.marcador[k] || 0) + n; return S.marcador[k]; }
function ofrecerBendiciones() {
  const libres = Object.keys(BENDICIONES).filter(k => !S.bendiciones.includes(k));
  const oferta = [];
  while (oferta.length < (S.opcionesB || 3) && libres.length) oferta.push(libres.splice(Math.floor(Math.random() * libres.length), 1)[0]);
  S.ofertaB = oferta.length ? oferta : null;
}
function elegirBendicion(id) {
  if (!S.ofertaB || !S.ofertaB.includes(id)) return;
  S.bendiciones.push(id);
  if (id === "vigor") S.players.forEach(p => { p.almaBase += 6; if (p.alma > 0) p.alma += 6; });
  S.ofertaB = null;
  log(`Bendición: ${BENDICIONES[id].nombre}.`, "nivel");
  fx({ tipo: "nivel", texto: BENDICIONES[id].nombre, sub: "Nueva bendición" });
  guardar(); render();
}

/* ---------- Progreso entre partidas: runas, logros y mejoras (se guardan en cada móvil) ---------- */
const LOGROS = {
  trol: { nombre: "Matatroles", desc: "Vence al trol del puente." },
  liche: { nombre: "Rompefilacterias", desc: "Destruye a Malakar, el liche." },
  vampiro: { nombre: "Alba roja", desc: "Acaba con Lord Varkhul." },
  dragon: { nombre: "Matadragones", desc: "Mata a Ignárax, el dragón rojo." },
  intactos: { nombre: "Nadie se queda atrás", desc: "Vence a un jefe sin que caiga nadie." },
  certero: { nombre: "Pulso de acero", desc: "5 golpes perfectos en un mismo combate." },
  combos: { nombre: "Trabajo en equipo", desc: "3 combos en un mismo combate." },
  muro: { nombre: "Muro viviente", desc: "Bloquea 15 ataques en total." },
  legendario: { nombre: "Tesoro de leyenda", desc: "Encuentra un objeto legendario." },
  nivel10: { nombre: "Leyenda viva", desc: "Llega a nivel 10." },
  pesadilla: { nombre: "Sin miedo", desc: "Termina la aventura en Pesadilla." },
  mimico: { nombre: "¿Era un cofre?", desc: "Derrota a un mímico." },
  devorador: { nombre: "Apagaestrellas", desc: "Vence a Nhazgul, el Devorador de Estrellas, en el Abismo." },
  estados: { nombre: "Alquimista del dolor", desc: "Ten a un enemigo con 3 estados a la vez." },
  racha5: { nombre: "Imparables", desc: "Gana 5 combates seguidos sin que caiga nadie." },
  coleccion: { nombre: "Coleccionista", desc: "Reúne 4 reliquias en una misma partida." },
  derroche: { nombre: "Buen cliente", desc: "Gasta 250 po en tiendas en una misma partida." },
  gracia: { nombre: "Golpe de gracia", desc: "Remata a 10 enemigos de un solo golpe en una partida." },
  record: { nombre: "Nuevo récord", desc: "Supera tu mejor puntuación." },
  huida: { nombre: "Retirada táctica", desc: "Huye de un combate con una bomba de humo." }
};
if (MEC) Object.assign(LOGROS, MEC.LOGROS); /* [MECÁNICAS] logros nuevos */
const MEJORAS = {
  alforjas: { nombre: "Alforjas", desc: "+1 poción al empezar.", coste: 6, max: 3 },
  herencia: { nombre: "Herencia", desc: "+10 po por héroe al empezar.", coste: 6, max: 3 },
  linaje: { nombre: "Linaje fuerte", desc: "+2 PG máximos por héroe.", coste: 10, max: 3 },
  favor: { nombre: "Favor divino", desc: "Empezáis con una bendición al azar.", coste: 20, max: 1 },
  abanico: { nombre: "Más donde elegir", desc: "Las bendiciones ofrecen 4 opciones.", coste: 15, max: 1 },
  provisiones: { nombre: "Provisiones", desc: "+1 ración al empezar.", coste: 6, max: 2 },
  companero: { nombre: "Compañero fiel", desc: "Empezáis con una mascota al azar.", coste: 20, max: 1 },
  veterania: { nombre: "Veteranía", desc: "Los héroes empiezan a nivel 2 con un talento.", coste: 30, max: 1 },
  satiro: { nombre: "Raza: sátiro", desc: "Desbloquea al sátiro (+2 CAR, +1 SAB; el grupo recupera maná al ganar).", coste: 25, max: 1 },
  regateo: { nombre: "Regateo", desc: "Todo cuesta un 10 % menos en las tiendas.", coste: 12, max: 1 },
  amuleto: { nombre: "Reliquia de familia", desc: "Empezáis con una reliquia común al azar.", coste: 22, max: 1 },
  botin: { nombre: "Ojo para el botín", desc: "Los premios tras cada combate ofrecen una carta más.", coste: 18, max: 1 }
};
/* Razas que se pueden elegir en este móvil (alguna se desbloquea en el altar). */
const razasDisponibles = () => Object.keys(RAZAS).filter(k => !RAZAS[k].bloqueada || (meta().mejoras[k] || 0) > 0);
/* Salón de los héroes: las últimas aventuras y los récords de este móvil. */
/* Puntuación de la partida: bajas, élites, jefes, oro ganado, reliquias, racha y actos, por la dificultad. */
function puntuacion() {
  if (!S) return 0;
  const m = S.marcador || {}, a = Math.max(0, S.acto) + (S.final ? 1 : 0);
  const base = (m.bajas || 0) * 10 + (m.elites || 0) * 40 + (m.jefes || 0) * 150 + Math.floor((m.oro || 0) / 2) + (S.reliquias || []).length * 25 + (m.rachaMax || 0) * 20 + a * 100 + (S.final ? 300 : 0) - (S.intentos || 0) * 75;
  return Math.max(0, Math.round(base * ({ cuento: 0.4, facil: 0.6, normal: 1, dificil: 1.6 }[S.dificultad] || 1) /* [MODOS] cuento puntúa menos */ * (MEC ? MEC.multPuntos() : 1))); /* [MECÁNICAS] leyenda */
}
function htmlPuntos() {
  if (!S || S.puntos === undefined) return "";
  return `<p class="puntos">Puntuación: <b>${S.puntos}</b>${S.nuevoRecord ? " · <b>¡nuevo récord!</b>" : S.recordPrevio ? ` · récord: ${S.recordPrevio}` : ""}</p>` + (VB ? VB.htmlFin(S) : ""); /* [VILLABRUMA] oro para las arcas */
}
function registrarAventura(fin) {
  if (!S || S.registrada) return;
  S.registrada = true;
  const m = meta(), st = S.stats || [];
  S.puntos = puntuacion();
  const previo = (m.records && m.records.puntos) || 0;
  S.recordPrevio = previo; S.nuevoRecord = S.puntos > previo;
  if (S.nuevoRecord && previo > 0) fx({ tipo: "logro", id: "record" });
  m.historial = m.historial || []; m.records = m.records || {};
  const mejor = st.reduce((a, x, i) => (x && x.mejor > a.v ? { v: x.mejor, q: S.players[i] && S.players[i].nombre } : a), { v: 0, q: "" });
  const bajas = st.reduce((a, x) => a + ((x && x.bajas) || 0), 0);
  m.historial.unshift({ f: Date.now(), fin, acto: S.acto, dif: S.dificultad, leyenda: S.leyenda || 0, grupo: S.players.map(p => `${p.nombre} (${CLASES[p.clase].nombre} ${p.nivel})`), bajas, mejor, puntos: S.puntos });
  m.historial = m.historial.slice(0, 8);
  const R_ = m.records;
  R_.aventuras = (R_.aventuras || 0) + 1;
  if (fin !== "derrota") R_.victorias = (R_.victorias || 0) + 1;
  R_.actoMax = Math.max(R_.actoMax || 0, S.acto + 1);
  if (!R_.golpe || mejor.v > R_.golpe.v) R_.golpe = mejor;
  R_.bajas = Math.max(R_.bajas || 0, bajas);
  R_.puntos = Math.max(R_.puntos || 0, S.puntos);
  guardarMeta(m);
  if (VB) VB.alTerminar(S, fin); /* [VILLABRUMA] arcas del pueblo y leyenda de la partida (después de guardar m) */
  if (MEC) MEC.alTerminar(fin); /* [MECÁNICAS] desbloquea el siguiente grado de leyenda */
  if (typeof MODOS !== "undefined") MODOS.alTerminar(S, fin); /* [MODOS] marca del desafío diario */
}
function meta() {
  const base = { runas: 0, logros: {}, mejoras: {}, bloqueos: 0, historial: [], records: {} };
  try { return Object.assign(base, JSON.parse(leer("dym-meta", "{}")) || {}); } catch (e) { return base; }
}
function guardarMeta(m) { escribir("dym-meta", JSON.stringify(m)); }
function ganarLogro(id) {
  const m = meta();
  if (!LOGROS[id] || m.logros[id]) return;
  m.logros[id] = Date.now(); m.runas += 5;
  guardarMeta(m);
  setTimeout(() => { festejar("¡Logro!", `${LOGROS[id].nombre} · +5 runas`, "logro"); sonar("nivel"); }, 900);
}
function comprarMejora(k) {
  const m = meta(), mj = MEJORAS[k], nivel = m.mejoras[k] || 0;
  if (!mj || nivel >= mj.max || m.runas < mj.coste) return;
  m.runas -= mj.coste; m.mejoras[k] = nivel + 1;
  guardarMeta(m); sonar("botin");
  renderModal(); renderInicio();
}
function htmlAltar() {
  const m = meta();
  return `<h2>Altar de runas</h2><p class="runas-total"><b>${m.runas}</b> runas</p>
    <p class="quien">Ganas runas al vencer jefes y élites, al caer y con cada logro. Las mejoras sirven para las partidas que empieces desde este móvil.</p>
    <div class="menu">${Object.keys(MEJORAS).map(k => { const mj = MEJORAS[k], n = m.mejoras[k] || 0;
      return boton(`data-ui="mejora" data-k="${k}" data-tipo="apoyo"`, `${mj.nombre}${mj.max > 1 ? ` · ${n}/${mj.max}` : n ? " · ✓" : ""}`, n >= mj.max ? "Hecho" : `${mj.coste} ᚱ`, mj.desc, n >= mj.max || m.runas < mj.coste); }).join("")}</div>
    ${(() => {
      const R_ = m.records || {}, H_ = m.historial || [];
      if (!R_.aventuras) return "";
      return `<h3>Salón de los héroes</h3>
        <p class="quien">${R_.aventuras} aventura${R_.aventuras > 1 ? "s" : ""} · ${R_.victorias || 0} victoria${R_.victorias === 1 ? "" : "s"} · hasta el acto ${ROMANOS[Math.max(0, (R_.actoMax || 1) - 1)]}${R_.puntos ? ` · récord: ${R_.puntos} puntos` : ""}${R_.golpe && R_.golpe.v ? ` · mejor golpe: ${R_.golpe.v} (${esc(R_.golpe.q)})` : ""} · más bajas: ${R_.bajas || 0}</p>
        <ul class="lista-habs salon">${H_.map(a => `<li><p><b>${a.fin === "derrota" ? "Cayeron" : a.fin === "codicia" ? "Se lo quedaron todo" : "Vencieron"} · acto ${ROMANOS[Math.max(0, a.acto)]}</b><span>${new Date(a.f).toLocaleDateString("es")}</span></p><small>${a.grupo.map(esc).join(", ")}</small></li>`).join("")}</ul>`;
    })()}
    ${MEC ? MEC.htmlAltar() : ""}
    <h3>Logros · ${Object.keys(m.logros).length}/${Object.keys(LOGROS).length}</h3>
    <ul class="logros">${Object.keys(LOGROS).map(k => `<li class="${m.logros[k] ? "ok" : ""}"><b>${m.logros[k] ? "★" : "☆"} ${LOGROS[k].nombre}</b><span>${LOGROS[k].desc}</span></li>`).join("")}</ul>`;
}

/* ---------- Música: chiptune generado al vuelo, distinto en cada acto y más intenso con los jefes ---------- */
const MUSICA = { on: leer("dym-musica", "1") === "1", pista: null, iv: null, paso: 0, t: 0, salida: null };
const PISTAS = {
  taberna: { bpm: 104, raiz: 50, modo: [0, 2, 4, 5, 7, 9, 11], acordes: [0, 3, 4, 0], semilla: 3 },
  0: { bpm: 92, raiz: 52, modo: [0, 2, 3, 5, 7, 8, 10], acordes: [0, 5, 3, 6], semilla: 7 },
  1: { bpm: 78, raiz: 45, modo: [0, 1, 3, 5, 7, 8, 10], acordes: [0, 1, 0, 6], semilla: 11 },
  2: { bpm: 88, raiz: 48, modo: [0, 2, 3, 5, 7, 8, 11], acordes: [0, 5, 4, 0], semilla: 5 },
  3: { bpm: 100, raiz: 46, modo: [0, 1, 4, 5, 7, 8, 10], acordes: [0, 1, 0, 6], semilla: 13 },
  4: { bpm: 70, raiz: 43, modo: [0, 1, 3, 5, 6, 8, 10], acordes: [0, 6, 5, 1], semilla: 23 },
  jefe: { bpm: 138, raiz: 45, modo: [0, 1, 3, 5, 7, 8, 10], acordes: [0, 1, 5, 4], semilla: 17 }
};
function melodia(P) {
  if (P.mel) return P.mel;
  let x = P.semilla * 97;
  const azar = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  let g = 2;
  P.mel = Array.from({ length: 32 }, (_, i) => {
    if (azar() < (i % 4 === 0 ? 0.15 : 0.42)) return null;
    g = Math.max(-2, Math.min(7, g + Math.round((azar() - 0.5) * 4)));
    return g;
  });
  return P.mel;
}
function tonoEn(f, dur, tipo, vol, t, salida) {
  const a = SONIDO.ctx, o = a.createOscillator(), g = a.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(salida); o.start(t); o.stop(t + dur + 0.02);
}
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function musicaTick() {
  const a = SONIDO.ctx;
  if (MUSICA.m) { if (a && a.state === "running") try { MUSICA.m.tick(); } catch (e) {} return; }
  if (!a || a.state !== "running" || MUSICA.pista === null || !MUSICA.salida) return;
  const P = PISTAS[MUSICA.pista], paso = 60 / P.bpm / 2, mel = melodia(P);
  if (MUSICA.t < a.currentTime) MUSICA.t = a.currentTime + 0.05;
  while (MUSICA.t < a.currentTime + 0.25) {
    const i = MUSICA.paso % 32, acorde = P.acordes[Math.floor(MUSICA.paso / 8) % 4];
    const nota = gr => P.raiz + P.modo[((gr % 7) + 7) % 7] + 12 * Math.floor(gr / 7);
    if (i % 2 === 0) tonoEn(hz(nota(acorde) - 12), paso * 1.7, "triangle", 0.09, MUSICA.t, MUSICA.salida);
    if (i % 4 === 1) tonoEn(hz(nota(acorde + 2)), paso * 0.8, "square", 0.018, MUSICA.t, MUSICA.salida);
    if (mel[i] !== null) tonoEn(hz(nota(acorde + mel[i]) + 12), paso * 0.95, "square", 0.03, MUSICA.t, MUSICA.salida);
    if (MUSICA.pista === "jefe" && i % 2 === 1) tonoEn(90, 0.05, "square", 0.04, MUSICA.t, MUSICA.salida);
    MUSICA.t += paso; MUSICA.paso++;
  }
}
function musica(pista) {
  const on = MUSICA.on && SONIDO.on && pista !== null;
  if (!on) {
    if (MUSICA.m) { try { MUSICA.m.parar(); } catch (e) {} }
    else if (MUSICA.salida) { try { MUSICA.salida.disconnect(); } catch (e) {} MUSICA.salida = null; }
    MUSICA.pista = null; clearInterval(MUSICA.iv); MUSICA.iv = null;
    return;
  }
  const a = audio();
  if (!a) return;
  /* Música medieval de sonido.js (laúd, arpa, órgano, tambores…), si está. */
  if (typeof SONIDO_MED !== "undefined") {
    if (!MUSICA.m) MUSICA.m = new SONIDO_MED.Musica(a);   // cadena maestra: EQ, reverb, compresor, limitador
    if (MUSICA.pista !== pista) { MUSICA.pista = pista; try { MUSICA.m.pista(pista); } catch (e) {} }
    if (!MUSICA.iv) MUSICA.iv = setInterval(musicaTick, 80);
    return;
  }
  if (!MUSICA.salida) { MUSICA.salida = a.createGain(); MUSICA.salida.gain.value = 0.5; MUSICA.salida.connect(a.destination); }
  if (MUSICA.pista !== pista) { MUSICA.pista = pista; MUSICA.paso = 0; MUSICA.t = a.currentTime + 0.1; }
  if (!MUSICA.iv) MUSICA.iv = setInterval(musicaTick, 80);
}
function pistaActual() {
  if (vista !== "juego" || !S) return "taberna";
  if (S.final) return "taberna";
  if (S.combate && S.combate.jefe) return "jefe";
  if (S.combate && typeof SONIDO_MED !== "undefined") return "combate";
  if (S.tienda && typeof SONIDO_MED !== "undefined") return "tienda";
  if (S.modo === "mapa" && typeof SONIDO_MED !== "undefined") return "mapa";
  return Math.max(0, S.acto);
}

/* ---------- Héroes ---------- */
function heroeAlAzar(i = 0) {
  const razas = razasDisponibles(), clases = Object.keys(CLASES);
  const raza = razas[(i * 3 + Math.floor(Math.random() * 8)) % razas.length], clase = clases[(i * 5 + Math.floor(Math.random() * 8)) % clases.length];
  const vis = HEROES.RAZAS[raza];
  return {
    nombre: NOMBRES[(i * 7 + Math.floor(Math.random() * NOMBRES.length)) % NOMBRES.length], raza, clase, alin: "N",
    look: { piel: azarDe(vis.pieles), pelo: vis.pelos.length ? azarDe(vis.pelos) : null, tela: HEROES.TELA_CLASE[clase], peinado: azarDe(["corto", "largo", "recogido", "rizado"]), barba: Math.random() < 0.3 }
  };
}
function nuevoHeroe(def) {
  const raza = RAZAS[def.raza] ? def.raza : "humano", clase = CLASES[def.clase] ? def.clase : "guerrero";
  const c = CLASES[clase], r = RAZAS[raza];
  const base = {};
  for (const k of Object.keys(STATS)) base[k] = c.stats[k] + (r.mods[k] || 0);
  const almaBase = c.alma + r.alma;
  return {
    nombre: String(def.nombre || "").trim().slice(0, 16) || "Anónimo", raza, clase, alin: ALINEAMIENTOS[def.alin] ? def.alin : "N",
    look: Object.assign({}, def.look || {}), uid: def.uid || null, base, almaBase, alma: almaBase, xp: 0, nivel: 1, oro: 15,
    equipo: { arma: null, armadura: null, talisman: null }, habs: APRENDE[clase][1].slice(), usosH: {}, est: {}, fl: {}
  };
}
/* Equipo visible en los sprites (PJ_CEN y HEROES_CHIBI): forma del arma equipada, su calidad (1-4) y su elemento,
   y la calidad de la armadura (pone yelmo, hombreras, escudo y metal mejor). Si falta algo, el sprite es el de siempre. */
const FORMA_ARMA = { espada: "espada", vorpal: "espada", flamigera: "espada", colmillo: "espada", estelar: "espada", amanecer: "espada", hacha: "hacha", llama: "hacha", arco: "arco", varita: "varita", laud: "laud", baculo: "baston", baculo_mana: "baston", tormentas: "baston", cetro: "baston_sol", daga: "dagas", ponzona: "dagas", sangrante: "dagas", martillo: "martillo", helado: "martillo", trueno: "martillo", grimorio: "libro" };
const ELEM_ARMA = { flamigera: "fuego", llama: "fuego", helado: "hielo", trueno: "rayo", tormentas: "rayo", colmillo: "sombra", grimorio: "sombra", amanecer: "luz", estelar: "luz", cetro: "luz", ponzona: "veneno", sangrante: "sangre", baculo_mana: "magia" };
const ESTILO_ARMADURA = { escamas: "dragon", egida: "oro", astral: "astral", elfica: "elfico", espinas: "espinas" };
function equipoVisible(p) {
  const v = {};
  try {
    const nivel = o => (o.rareza === "legendario" ? 4 : o.precio >= 80 ? 3 : o.precio >= 40 ? 2 : 1);
    const a = p.equipo && OBJETOS[p.equipo.arma], ar = p.equipo && OBJETOS[p.equipo.armadura];
    if (a) {
      const id = p.equipo.arma, n = String(a.nombre || "").toLowerCase();
      const forma = FORMA_ARMA[id] || (/espada|hoja/.test(n) ? "espada" : /hacha/.test(n) ? "hacha" : /martillo/.test(n) ? "martillo" : /daga/.test(n) ? "dagas" : /arco/.test(n) ? "arco" : /b[aá]culo|bast[oó]n/.test(n) ? "baston" : /cetro/.test(n) ? "baston_sol" : /varita/.test(n) ? "varita" : /la[uú]d/.test(n) ? "laud" : /grimorio|libro/.test(n) ? "libro" : null);
      if (forma) v.eqArma = forma;
      v.eqNivel = nivel(a);
      const el = ELEM_ARMA[id] || ({ fuego: "fuego", hielo: "hielo", trueno: "rayo", veneno: "veneno", sangre: "sangre", vampiro: "sombra", amanecer: "luz", tormentas: "rayo", mana: "magia" })[a.especial];
      if (el) v.eqElem = el;
    }
    if (ar) {
      v.eqArmadura = ar.rareza === "legendario" ? 4 : Math.max(1, Math.min(4, ar.ca || 1));
      const es = ESTILO_ARMADURA[p.equipo.armadura] || ESTILO_ARMADURA[ar.especial];
      if (es) v.eqEstilo = es;
    }
  } catch (e) { /* sin equipo visible */ }
  return v;
}
const lookDe = p => Object.assign({ raza: p.raza, clase: p.clase }, p.look, equipoVisible(p));
const obj = id => (id ? OBJETOS[id] : null);
function stat(p, k) { const t = obj(p.equipo.talisman); return p.base[k] + (t && t.stat === k ? 1 : 0); }
function maxAlma(p) { const a = obj(p.equipo.armadura); return p.almaBase + (a && a.alma ? a.alma : 0) + pasivas(p).alma; }
function ca(p) {
  const a = obj(p.equipo.armadura), t = obj(p.equipo.talisman);
  return 10 + stat(p, "ani") + (a && a.ca ? a.ca : 0) + (t && t.ca ? t.ca : 0) + (p.clase === "guerrero" ? 2 : 0) + pasivas(p).ca + (p.est && p.est.provocando ? 2 : 0)
    + (S && S.combate && S.combate.ronda === 1 && objEspecial(p, "centinela") ? 3 : 0);
}
function iniMod(p) { const t = obj(p.equipo.talisman); return stat(p, "tem") + (t && t.ini ? t.ini : 0) + pasivas(p).ini; }
function critMin(p) { const t = obj(p.equipo.talisman); return (t && t.critico ? t.critico : 20) - pasivas(p).critico; }
/* ---------- Árbol de talentos ---------- */
/* Los nodos se nombran «rama.posición» (p. ej. "1.2"); "e" es un entrenamiento cuando no queda nada a tu nivel. */
const nivelNodo = k => 2 + 2 * k;
/* Especializaciones (especialidades.js): a nivel 3 se elige una de dos; su rama propia es la 3 (niveles 4, 6, 8 y 10). */
const SUBC = clase => ((D.SUBCLASES || {})[clase] || []);
const nivelSub = k => 4 + 2 * k;
function nodoTal(clase, id, p) {
  if (id === "e") return Object.assign({ id, rama: -1, k: 0, nivel: 1 }, ENTRENAMIENTO);
  if (String(id).startsWith("sub:")) {
    const i = +String(id).slice(4), sc = SUBC(clase)[i];
    return sc ? { id, rama: 3, k: -1, nivel: 3, sub: i, nombre: sc.nombre, desc: `${sc.lema ? sc.lema + " " : ""}${sc.desc || ""}`.trim(), pas: sc.pas || {} } : null;
  }
  const [r, k] = String(id).split(".").map(Number);
  if (r === 3) {
    const sub = p && p.subclase !== undefined ? p.subclase : (p && (p.talentos || []).find(x => String(x).startsWith("sub:")) ? +p.talentos.find(x => String(x).startsWith("sub:")).slice(4) : null);
    const sc = sub === null || sub === undefined ? null : SUBC(clase)[sub], n = sc && sc.nodos[k];
    if (!n) return null;
    const h = n.hab && H(n.hab);
    return Object.assign({ id, rama: 3, k, nivel: nivelSub(k), nombre: h ? h.nombre : n.nombre, desc: h ? h.desc : n.desc }, n);
  }
  const ramas = TALENTOS[clase];
  const n = ramas && ramas[r] && ramas[r].nodos[k];
  if (!n) return null;
  const h = n.hab && H(n.hab);
  return Object.assign({ id, rama: r, k, nivel: nivelNodo(k), nombre: h ? h.nombre : n.nombre, desc: h ? h.desc : n.desc }, n);
}
function pasivas(p) {
  const t = { alma: 0, pm: 0, ca: 0, ini: 0, critico: 0, dano: {}, cura: 0, regen: 0, meditar: 0, remate: 0, racha: 0, vampiro: 0, defensa: 1, ataqueMini: 1, reduccion: 0, esquivar: 0, oro: 0 };
  if (p && p.equipo) {
    if (objEspecial(p, "egida")) t.reduccion += 1;
    if (objEspecial(p, "astral")) t.esquivar += 0.2;
    if (objEspecial(p, "rey_loco")) { t.racha += 2; t.ataqueMini *= 1.25; t.defensa *= 1.25; }
  }
  /* Reliquias con pasivas para todo el grupo. */
  if (S && S.reliquias) for (const k of S.reliquias) { const R = RELIQUIAS[k]; if (R && R.pas) for (const [kk, v] of Object.entries(R.pas)) t[kk] += v; }
  if (VB && p) VB.pasivas(S, p, t); /* [VILLABRUMA] poder único de la misión personal y muralla */
  for (const id of (p && p.talentos) || []) {
    const n = nodoTal(p.clase, id, p);
    if (!n || !n.pas) continue;
    for (const [k, v] of Object.entries(n.pas)) {
      if (k === "dano") for (const [tp, x] of Object.entries(v)) t.dano[tp] = (t.dano[tp] || 0) + x;
      else if (k === "defensa" || k === "ataqueMini") t[k] *= v;
      else if (k === "remate") t.remate = Math.max(t.remate, v);
      else t[k] += v;
    }
  }
  return t;
}
/* Nodos que puede elegir ahora: el siguiente de cada rama, si ya tiene nivel para él. */
function opcionesTalento(p) {
  const ramas = TALENTOS[p.clase] || [], tom = new Set(p.talentos || []), out = [];
  ramas.forEach((r, ri) => { const k = r.nodos.findIndex((_, j) => !tom.has(`${ri}.${j}`)); if (k >= 0 && nivelNodo(k) <= p.nivel) out.push(`${ri}.${k}`); });
  const subs = SUBC(p.clase);
  if (subs.length) {
    if (p.subclase === undefined || p.subclase === null) { if (p.nivel >= 3) out.unshift(...subs.map((_, i) => `sub:${i}`)); }
    else { const k = subs[p.subclase].nodos.findIndex((_, j) => !tom.has(`3.${j}`)); if (k >= 0 && nivelSub(k) <= p.nivel) out.push(`3.${k}`); }
  }
  return out.length ? out : ["e"];
}
function nombreRama(p, r) {
  if (r === 3) { const sc = SUBC(p.clase)[p.subclase]; return sc ? sc.nombre : "Especialización"; }
  return r >= 0 && TALENTOS[p.clase] && TALENTOS[p.clase][r] ? TALENTOS[p.clase][r].nombre : "Entrenamiento";
}
function elegirTalento(id) {
  const a = S.aprender[0];
  if (!a || !a.talento) return;
  const p = S.players[a.i];
  if (!opcionesTalento(p).includes(id)) return;
  const n = nodoTal(p.clase, id, p);
  p.talentos = p.talentos || [];
  if (n.sub !== undefined) { p.subclase = n.sub; p.talentos = p.talentos.filter(x => !String(x).startsWith("sub:")); }
  p.talentos.push(id);
  S.aprender.shift();
  if (n.hab) {
    if (p.habs.includes(n.hab)) log(`${p.nombre} perfecciona ${H(n.hab).nombre}.`, "nivel");
    else if (p.habs.length < 4) { p.habs.push(n.hab); log(`${p.nombre} aprende ${H(n.hab).nombre} (${nombreRama(p, n.rama)}).`, "nivel"); }
    else S.aprender.unshift({ i: a.i, hab: n.hab });
  } else {
    log(`${p.nombre} gana el talento ${n.nombre}: ${n.desc}`, "nivel");
    if (n.pas.alma && p.alma > 0) p.alma = Math.min(maxAlma(p), p.alma + n.pas.alma);
    if (n.pas.pm) p.pm = Math.min(pmMax(p), (p.pm || 0) + n.pas.pm);
  }
  fx({ tipo: "nivel", texto: n.nombre, sub: `${p.nombre} · ${n.sub !== undefined ? "¡Especialización!" : nombreRama(p, n.rama)}` });
  guardar(); render();
}
const H = id => HABILIDADES[id];
const ABR_TIPO = { fisica: "físico", arcana: "mágico", sagrada: "sagrado" };
/* Resumen corto de una habilidad para los botones: «1d8+3 físico», «Cura 1d8+2»… */
function resumenHab(id, p) {
  const h = H(id), m = h.stat ? statHab(p, h) : 0;
  const dados = h.dado ? `${h.golpes ? h.golpes + "×" : ""}${h.dado[0]}d${h.dado[1]}${fmt(m + (h.bono || 0))}` : "";
  const extras = [h.ejecuta ? "remata heridos" : "", h.roba ? "roba oro" : "", h.rabia ? "+daño si estás herido" : "", h.limpia ? "purifica" : "", h.veneno ? "envenena" : "", h.debilita ? "debilita" : "", h.maldice ? "maldice" : "", h.aplica ? `${ESTADOS[h.aplica[0]].verbo}${h.aplica[2] < 1 ? ` ${Math.round(h.aplica[2] * 100)} %` : ""}` : ""].filter(Boolean);
  if (h.efecto === "dano") return `${dados} ${ABR_TIPO[h.tipo]}${h.tirada ? "" : " · seguro"}${h.area ? " · a todos" : ""}${extras.length ? " · " + extras.join(" · ") : ""}`;
  if (h.efecto === "cura") return `Cura ${dados}${h.a === "grupo" ? " al grupo" : h.a === "yo" ? " a ti" : ""}${h.regen ? " · regenera" : ""}${h.limpia ? " · purifica" : ""}`;
  return { escudo: "Bloquea un ataque", aturde: "Paraliza 1 turno", maldice: "Maldice: +2 daño recibido", debilita: "Debilita: −2 a su ataque", veneno: `Envenena ${h.turnos} turnos`,
    provocar: "Te atacan a ti · +2 CA", roca: "−3 daño recibido", inspirar: "Grupo: +2 ataque y daño", mana: "+5 PM a un aliado", pacto: "−4 PG → +6 PM", trampa: "Trampa: 2d6 y paraliza" }[h.efecto] + (h.area ? " · a todos" : "");
}
function statHab(p, h) { return h.stat ? stat(p, h.stat) : 0; }
/* Maná: las habilidades fuertes cuestan PM; solo se recupera del todo descansando. */
function pmMax(p) { return Math.round((6 + 2 * p.nivel) * (tiene("reservas") ? 1.3 : 1)) + pasivas(p).pm; }
function costeHab(p, h) {
  if (!h.usos) return 0;
  const base = h.usos >= 3 ? 2 : h.usos === 2 ? 3 : 5, a = obj(p.equipo.arma);
  return Math.max(1, base - (a && a.especial === "mana" ? 1 : 0));
}
/* Próxima habilidad que aprenderá el héroe. */
function proximaHab(p) {
  const t = APRENDE[p.clase];
  const n = Object.keys(t).map(Number).filter(l => l > p.nivel).sort((a, b) => a - b)[0];
  return n ? { nivel: n, ids: t[n] } : null;
}
const nombreRazaClase = p => `${CLASES[p.clase].nombre} ${RAZAS[p.raza].nombre.toLowerCase()}`;
const EJEMPLO = [
  { nombre: "Aldric", raza: "humano", clase: "guerrero", look: { piel: "oliva", pelo: "castano", tela: "granate", peinado: "corto", barba: true } },
  { nombre: "Lyra", raza: "elfo", clase: "mago", look: { piel: "clara", pelo: "rubio", tela: "azul", peinado: "largo" } },
  { nombre: "Borin", raza: "enano", clase: "clerigo", look: { piel: "morena", pelo: "cobrizo", tela: "blanco", peinado: "corto", barba: true } }
];

/* ---------- Estado local, en línea y turnos ---------- */
const red = { vistoEn: {}, listo: false, db: null, room: null, sala: null, mesa: null, doc: null, peers: [], subs: [], ultimo: null, pendiente: null, escribiendo: false, vistoAcc: {}, empezando: false };
const sel = { heroes: [heroeAlAzar(0)], actual: 0, listo: false, fin: 0, online: false, dif: leer("dym-dif", "normal"), leyenda: +leer("dym-leyenda", "0") || 0 };

const esHost = () => !!red.doc && red.doc.host === miId;
/* ¿Puede actuar ahora este dispositivo (o el jugador remoto cuyo turno ejecuta el anfitrión)? */
function puedoActuar() {
  if (!S || !S.online) return true;
  const p = S.players[S.turno];
  return !!p && p.uid === (remoto || miId);
}
/* Un jugador lleva más de 10 s sin estar en la sala: el anfitrión juega su turno por él. */
const ausente = uid => !!S && S.online && uid !== miId && !red.peers.some(p => p.presence && p.presence.id === uid) && Date.now() - (red.vistoEn[uid] || 0) > 10000;
const turnoMio = () => !S || !S.online || (!!S.players[S.turno] && (S.players[S.turno].uid === miId || (esHost() && ausente(S.players[S.turno].uid))));

function guardar() {
  if (!S) return;
  S.rev = (S.rev || 0) + 1;
  if (S.online) {
    if (!esHost()) return;
    if (S.efectos && S.efectos.lista.length) S.efectos.seq++;
    escribirPartida();
    if (S.efectos) S.efectos.lista = [];
    return;
  }
  escribir(CLAVE, JSON.stringify(S));
}
function cargar() {
  try {
    const g = JSON.parse(leer(CLAVE, "null"));
    if (!g || g.v !== 5 || g.online) return null;
    g.bloqueo = null;
    /* Partidas guardadas antes de las rondas simultáneas: el combate pasa a planificarse. */
    if (g.combate && !g.combate.fase) { g.combate.fase = "plan"; g.combate.planes = {}; g.combate.pos = 0; g.combate.hecho = -1; g.combate.enemigoActua = false; }
    if (g.combate && g.combate.fase === "resolver") g.combate.enemigoActua = false;
    return g;
  } catch (e) { return null; }
}

function avisar(t) {
  const a = $("#aviso");
  a.textContent = t || ""; a.hidden = !t;
  clearTimeout(avisar.t);
  if (t) avisar.t = setTimeout(() => { a.hidden = true; }, 6000);
}
function avisarError(e) {
  const code = e && e.code;
  if (code === "invalid_argument") avisar("Tu cuenta no puede crear partidas en este juego. Únete con el código de quien lo compartió.");
  else if (code === "quota_exceeded") avisar("El almacén de partidas está lleno.");
  else avisar("No se pudo guardar la jugada. Revisa la conexión.");
}

async function conectar() {
  if (!window.claude || !window.claude.use) { red.listo = true; return render(); }
  const [db, room] = await Promise.all(["db", "room"].map(n => window.claude.use(n).catch(() => null)));
  red.db = db; red.room = room; red.listo = true;
  const recordada = leer(CLAVE_MESA, null);
  if (recordada && red.db && red.room && !S) return entrarPartida(recordada, true);
  render();
}

async function crearPartida() {
  if (!red.db || !red.room) return avisar("Para jugar en línea hay que abrir el juego en claude.ai con tu cuenta.");
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let c = "";
  for (let i = 0; i < 4; i++) c += letras[Math.floor(Math.random() * letras.length)];
  try {
    await red.db.doc(`partidas/${c}`).set({ v: 5, codigo: c, host: miId, estado: "seleccion", fin: Date.now() + SEGUNDOS * 1000, creada: Date.now(), juego: null });
    entrarPartida(c);
  } catch (e) { avisarError(e); }
}

function entrarPartida(codigo, silencioso) {
  salirPartida(true);
  if (!red.db || !red.room) { vista = "inicio"; render(); return avisar("Para jugar en línea hay que abrir el juego en claude.ai con tu cuenta."); }
  red.mesa = codigo; sel.online = true; sel.listo = false;
  /* Si ya jugaste en esta mesa desde este móvil, se recuerda quién eras para recuperar tu héroe. */
  red.uidPrevio = leer(`dym-uid-${codigo}`, null);
  if (!red.uidPrevio) escribir(`dym-uid-${codigo}`, miId);
  sel.heroes = [sel.heroes[sel.actual] || heroeAlAzar(0)]; sel.actual = 0;
  escribir(CLAVE_MESA, codigo);
  vista = "seleccion"; render();
  let confirmado = false;
  const reloj = setTimeout(() => { if (!confirmado) avisar("La partida tarda en responder. Revisa la conexión."); }, 10000);
  red.subs.push(red.db.doc(`partidas/${codigo}`).onSnapshot(snap => {
    if (!snap.metadata.fromCache && !confirmado) { confirmado = true; clearTimeout(reloj); }
    if (!snap.exists) {
      if (confirmado) { salirPartida(); if (!silencioso) avisar(`No hay ninguna partida con el código ${codigo}.`); }
      return;
    }
    recibirPartida(snap.data());
  }, e => { clearTimeout(reloj); avisarError(e); }));
  red.room.join(`p-${codigo.toLowerCase()}`).then(r => {
    if (red.mesa !== codigo) return r.leave();
    red.sala = r;
    publicarPresencia();
    red.subs.push(r.onPeers(ch => {
      red.peers = ch.peers.slice();
      const ahora = Date.now();
      red.peers.forEach(x => { if (x.presence && x.presence.id) red.vistoEn[x.presence.id] = ahora; });
      procesarAcciones();
      if (S) { if (S.combate) render(); else renderGrupo(); comprobarPlanes(); } else render();
    }, () => {}));
  }).catch(() => avisar("No se pudo entrar en la sala. Comprueba que tienes la sesión iniciada en claude.ai."));
}
function salirPartida(silencioso) {
  soltarCombateLocal();
  red.subs.forEach(u => u()); red.subs = [];
  if (red.sala) red.sala.leave().catch(() => {});
  red.sala = null; red.peers = []; red.doc = null; red.ultimo = null; red.vistoAcc = {}; red.empezando = false;
  if (S && S.online) S = null;
  red.mesa = null; sel.online = false;
  escribir(CLAVE_MESA, null);
  if (!silencioso) { vista = "inicio"; render(); }
}
function publicarPresencia(extra = {}) {
  if (!red.sala) return;
  const h = sel.heroes[0];
  red.sala.presence(Object.assign({ id: miId, heroe: { nombre: h.nombre, raza: h.raza, clase: h.clase, look: h.look }, listo: sel.listo, dif: sel.dif, leyenda: sel.leyenda || 0, pueblo: VB ? VB.resumen() : "" }, extra)).catch(() => {});
}
/* Jugadores de la sala con héroe elegido (yo incluido); el anfitrión primero. */
function jugadoresSala() {
  const vistos = new Map();
  vistos.set(miId, { id: miId, heroe: sel.heroes[0], listo: sel.listo, host: esHost() });
  for (const p of red.peers) {
    const pr = p.presence || {};
    if (!pr.id || !pr.heroe || vistos.has(pr.id)) continue;
    vistos.set(pr.id, { id: pr.id, heroe: pr.heroe, listo: !!pr.listo, host: !!red.doc && red.doc.host === pr.id });
  }
  return [...vistos.values()].sort((a, b) => b.host - a.host).slice(0, MAX_HEROES);
}
function hostConectado() { return esHost() || red.peers.some(p => p.presence && red.doc && p.presence.id === red.doc.host); }

const conectado = uid => uid === miId || red.peers.some(p => p.presence && p.presence.id === uid);
/* Te conviertes en anfitrión (por relevo): se sueltan las banderas locales y la partida sigue desde el último estado. */
function tomarMando() {
  soltarCombateLocal();
  red.vistoAcc = {};
  if (S && S.combate) {
    S.bloqueo = null;
    if (S.combate.fase === "plan") S.combate.planFin = Date.now() + PLAN_MS;
  }
  if (S && S.votacion) S.votacion.fin = Date.now() + 15000;
  if (S) { log("El anfitrión se ha ido: este móvil lleva ahora la partida.", "esc"); guardar(); }
  avisar("El anfitrión se ha ido. Ahora llevas tú la partida.");
  render(); comprobarPlanes(); procesarAcciones();
}
/* Si el anfitrión lleva 12 s fuera, el jugador conectado con el identificador más bajo toma el relevo. */
function comprobarRelevo() {
  if (!S || !S.online || !red.doc || !red.sala || esHost() || S.final) { red.sinHostDesde = 0; return; }
  if (hostConectado()) { red.sinHostDesde = 0; return; }
  const ahora = Date.now();
  if (!red.sinHostDesde) { red.sinHostDesde = ahora; return; }
  if (ahora - red.sinHostDesde < 12000) return;
  const candidatos = S.players.map(p => p.uid).filter(u => u && conectado(u)).sort();
  if (candidatos[0] !== miId) return;
  red.sinHostDesde = ahora + 20000;
  red.db.doc(`partidas/${red.mesa}`).update({ host: miId, relevo: ahora }).catch(avisarError);
}
/* Recupera tu héroe si vuelves con otra pestaña o tras cerrar el navegador. */
function recuperarIdentidad() {
  if (!S || !S.online || S.players.some(p => p.uid === miId)) return;
  const prev = red.uidPrevio;
  if (prev && prev !== miId && S.players.some(p => p.uid === prev) && !red.peers.some(p => p.presence && p.presence.id === prev)) {
    miId = prev;
    try { sessionStorage.setItem("dym-id", prev); } catch (e) {}
    publicarPresencia();
    avisar("Has vuelto a tu héroe.");
  }
}
function recibirPartida(m) {
  const hostAntes = red.doc && red.doc.host;
  red.doc = m;
  if (hostAntes && m.host === miId && hostAntes !== miId && S && S.online) { if (m.juego && m.juego !== red.ultimo) { try { const n = JSON.parse(m.juego); if ((n.rev || 0) > (S.rev || 0)) { S = n; red.ultimo = m.juego; } } catch (e) {} } tomarMando(); return; }
  if (m.estado === "seleccion" || !m.juego) {
    sel.fin = m.fin || Date.now();
    if (S && S.online) { S = null; red.empezando = false; sel.listo = false; }
    vista = "seleccion";
    return render();
  }
  if (m.juego === red.ultimo) return;
  let nuevo;
  try { nuevo = JSON.parse(m.juego); } catch (e) { return; }
  const primero = !S || !S.online;
  if (!primero && (nuevo.rev || 0) <= (S.rev || 0)) return;
  if (primero) soltarCombateLocal();
  S = nuevo; red.ultimo = m.juego; esperandoHost = false; vista = "juego";
  recuperarIdentidad();
  if (VB) VB.alRecibir(S); /* [VILLABRUMA] los invitados ingresan en sus arcas lo de sus héroes al acabar */
  if (red.mesa && S.players.some(p => p.uid === miId)) escribir(`dym-uid-${red.mesa}`, miId);
  if (S.rechazo && S.rechazo.uid === miId && S.rechazo.n !== recibirPartida.rechazo) { recibirPartida.rechazo = S.rechazo.n; avisar(S.rechazo.texto); }
  /* El anfitrión que vuelve renueva la cuenta atrás: nadie pudo planear mientras no estaba. */
  if (primero && esHost() && S.combate && S.combate.fase === "plan" && S.combate.planFin) { S.combate.planFin = Date.now() + PLAN_MS; S.bloqueo = null; guardar(); }
  const t = S.dado;
  const lista = S.efectos && S.efectos.seq > efectosVistos ? S.efectos.lista : [];
  if (S.efectos) efectosVistos = S.efectos.seq;
  const reproducir = () => { if (!primero && escJuego) lista.forEach((e, k) => setTimeout(() => efectoLocal(e), k * 240)); };
  if (t && !primero && t.seq > dadoVisto && !ocupado) {
    dadoVisto = t.seq; render();
    return tirarDado(t.n, t.caras || 20, () => { mostrarTirada(t.texto, t.ok, false); reproducir(); }, t.det || undefined);
  }
  if (t) { dadoVisto = t.seq; ESCENARIO.dibujarDado($("#dado"), t.n); mostrarTirada(t.texto, t.ok, false); }
  render(); reproducir();
}
function escribirPartida() {
  red.pendiente = JSON.stringify(S);
  red.ultimo = red.pendiente;
  if (!red.escribiendo) vaciarCola();
}
async function vaciarCola() {
  red.escribiendo = true;
  while (red.pendiente && red.mesa) {
    const juego = red.pendiente;
    red.pendiente = null;
    const datos = { juego, estado: JSON.parse(juego).final ? "fin" : "jugando", actualizada: Date.now() };
    for (let intento = 0; intento < 2; intento++) {
      try { await red.db.doc(`partidas/${red.mesa}`).update(datos); break; }
      catch (e) {
        if (e.code === "unavailable" && intento === 0) { await new Promise(r => setTimeout(r, 700)); continue; }
        avisarError(e); break;
      }
    }
  }
  red.escribiendo = false;
}
/* El anfitrión ejecuta las jugadas que los demás publican en su presencia. */
function procesarAcciones() {
  if (!S || !S.online || !esHost()) return;
  let pendiente = false;
  for (const p of red.peers) {
    const pr = p.presence || {};
    if (!pr.id || pr.id === miId) continue;
    const visto = red.vistoAcc[pr.id] || 0;
    if (!pr.acc || pr.acc.n <= visto) continue;
    if (ocupado && pr.acc.k !== "bloquear") { pendiente = true; continue; }
    red.vistoAcc[pr.id] = pr.acc.n;
    /* De alguien sin historial (p. ej. tras recargar el anfitrión) solo se acepta una jugada hecha sobre el estado actual;
       las de combate llevan su ronda (#n) y se validan solas. */
    const deCombate = typeof pr.acc.v === "string" && pr.acc.v.includes("#");
    if (!visto && pr.acc.rev !== S.rev && pr.acc.k !== "bloquear" && !deCombate) continue;
    /* Solo vale si quien la manda puede hacerla ahora (una jugada vieja se descarta). */
    if (pr.acc.k === "reintentar" || !permitido(pr.acc.k, pr.id)) continue;
    remoto = pr.id;
    try { ejecutar(pr.acc.k, pr.acc.v); } finally { remoto = null; }
  }
  if (pendiente) { clearTimeout(procesarAcciones.t); procesarAcciones.t = setTimeout(procesarAcciones, 300); }
}
/* ¿Puede el jugador uid hacer la jugada k? Equipar botín vale para cualquiera; aprender, para el dueño del héroe. */
function permitido(k, uid) {
  if (!S || !S.online) return true;
  if (k === "equipar") return S.players.some(p => p.uid === uid);
  if (k === "aprender" || k === "talento") return !!S.aprender[0] && S.players[S.aprender[0].i].uid === uid;
  if (k === "bloquear") return !!S.bloqueo && S.players[S.bloqueo.i].uid === uid;
  if (k === "votar") return S.players.some(p => p.uid === uid);
  if (k === "reclamar") return !S.players.some(p => p.uid === uid);
  if (S.combate && S.combate.fase === "plan" && ["hab", "equipo", "objeto", "accion", "suceso"].includes(k)) return heroePlan(uid) >= 0;
  const p = S.players[S.turno];
  return !!p && (p.uid === uid || (!!red.doc && red.doc.host === uid && ausente(p.uid)));
}
/* Votaciones: en línea, el camino y las decisiones las vota el grupo (15 s; si hay empate, manda quien tiene el turno). */
const VOTABLES = new Set(["nodo", "op", "resp", "final", "maz"]); /* [MAZMORRA] moverse por la mazmorra también se vota */
const hayVotacion = () => !!(S && S.online && S.players.length > 1);
const contextoVoto = () => `${S.modo}:${S.mapa ? S.mapa.fila : ""}:${S.esc ? S.esc.titulo : ""}:${S.fase}`;
function votantes() {
  const conectados = new Set([miId, ...red.peers.map(p => p.presence && p.presence.id).filter(Boolean)]);
  return [...new Set(S.players.map(p => p.uid))].filter(u => conectados.has(u));
}
function votar(uid, k, v) {
  if (!VOTABLES.has(k) || !S.players.some(p => p.uid === uid)) return;
  const ctx = contextoVoto();
  if (!S.votacion || S.votacion.ctx !== ctx || S.votacion.k !== k) S.votacion = { k, ctx, votos: {}, fin: Date.now() + 15000 };
  S.votacion.votos[uid] = String(v);
  if (votantes().every(u => S.votacion.votos[u] !== undefined)) return cerrarVotacion();
  guardar(); render();
  clearTimeout(votar.t);
  votar.t = setTimeout(cerrarVotacion, Math.max(0, S.votacion.fin - Date.now()) + 60);
}
function cerrarVotacion() {
  const vt = S && S.votacion;
  if (!vt || ocupado) return;
  clearTimeout(votar.t);
  S.votacion = null;
  if (vt.ctx !== contextoVoto()) { guardar(); return render(); }
  const cuenta = {};
  Object.values(vt.votos).forEach(v => { cuenta[v] = (cuenta[v] || 0) + 1; });
  const max = Math.max(...Object.values(cuenta));
  const empatados = Object.keys(cuenta).filter(v => cuenta[v] === max);
  const delTurno = vt.votos[S.players[S.turno].uid];
  const gana = empatados.includes(delTurno) ? delTurno : empatados[0];
  log(`El grupo vota (${Object.keys(vt.votos).length} votos).`, "esc");
  ejecutar(vt.k, gana);
}
/* Votos que lleva cada opción y si es la mía. */
function votosDe(k, v) {
  const vt = S && S.votacion;
  if (!vt || vt.k !== k) return { n: 0, mio: false };
  const vals = Object.entries(vt.votos);
  return { n: vals.filter(([, x]) => x === String(v)).length, mio: vt.votos[miId] === String(v) };
}
function lineaVotacion() {
  const vt = S && S.votacion;
  if (!hayVotacion()) return "";
  const n = vt ? Object.keys(vt.votos).length : 0, total = votantes().length;
  return `<p class="votacion"><b>Votación</b> · ${n}/${total} votos${vt ? ` · <span class="cuenta-voto">${Math.max(0, Math.ceil((vt.fin - Date.now()) / 1000))} s</span>` : " · toca una opción para votar"}</p>`;
}
setInterval(() => {
  if (!S) return;
  comprobarRelevo();
  const cb = S.combate, mando = !S.online || esHost();
  if (cb && cb.fase === "plan" && cb.planFin) {
    const el = document.querySelector(".cuenta-plan");
    const quedan = Math.max(0, Math.ceil((cb.planFin - Date.now()) / 1000));
    if (el) { el.textContent = `${quedan} s`; el.classList.toggle("urgente", quedan <= 5); }
    if (mando && !resolviendo && !(S.online && !hostConectado()) && Date.now() > cb.planFin + 300) resolverRonda();
  }
  /* Si el anfitrión recargó a mitad de una resolución, la ronda sigue desde el último que terminó. */
  if (cb && cb.fase === "resolver" && !resolviendo && mando && !ocupado && !tiradaEnCurso && vista === "juego" && !S.derrota && !S.final) resolverRonda(true);
  if (!S.votacion) return;
  const c = document.querySelector(".cuenta-voto");
  if (c) c.textContent = `${Math.max(0, Math.ceil((S.votacion.fin - Date.now()) / 1000))} s`;
  if (esHost() && Date.now() > S.votacion.fin + 500) cerrarVotacion();
}, 500);

/* El bloqueo no espera respuesta: va directo y sin bloquear la pantalla. */
function enviarBloqueo(q = 0) {
  if (!red.sala) return;
  red.sala.presence({ acc: { n: Date.now(), k: "bloquear", v: String(q), rev: S.rev } }).catch(() => {});
}
function enviarJugada(k, v) {
  if (!red.sala) return avisar("Sin conexión con la sala.");
  if (!hostConectado()) return avisar("El anfitrión no está conectado.");
  red.sala.presence({ acc: { n: Date.now(), k, v, rev: S.rev } }).catch(() => avisar("No se pudo enviar la jugada."));
  esperandoHost = true; render();
  clearTimeout(enviarJugada.t);
  enviarJugada.t = setTimeout(() => { if (esperandoHost) { esperandoHost = false; avisar("El anfitrión no responde. Comprobad que tiene el juego abierto."); render(); } }, 8000);
}
function comenzarEnLinea() {
  if (!esHost() || red.empezando) return;
  red.empezando = true;
  nuevaPartida(jugadoresSala().map(j => Object.assign({}, j.heroe, { uid: j.id })), red.mesa, sel.dif);
}

/* ---------- Utilidades de partida ---------- */
function log(t, cls = "") { S.log.push({ t, cls }); if (S.log.length > 120) S.log.shift(); }
function vivos() { return S.players.map((p, i) => i).filter(i => S.players[i].alma > 0); }
function siguienteVivo(desde) {
  const n = S.players.length;
  for (let k = 0; k < n; k++) { const i = (((desde + k) % n) + n) % n; if (S.players[i].alma > 0) return i; }
  return 0;
}
function masHerido() { const v = S.players.filter(p => p.alma > 0); return (v.length ? v : S.players).slice().sort((a, b) => a.alma / maxAlma(a) - b.alma / maxAlma(b))[0]; }
function curar(p, n) { const antes = p.alma; p.alma = Math.min(maxAlma(p), p.alma + Math.max(0, n)); return p.alma - antes; }
/* ---------- Sonido, vibración y celebraciones ---------- */
const SONIDO = { on: leer("dym-sonido", "1") === "1", ctx: null };
function audio() {
  if (!SONIDO.on) return null;
  try {
    if (!SONIDO.ctx) SONIDO.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "balanced" });
    if (SONIDO.ctx.state !== "running") {   // "suspended" o "interrupted" (iOS)
      if (typeof SONIDO_MED !== "undefined" && SONIDO_MED.desbloquear) SONIDO_MED.desbloquear(SONIDO.ctx); else SONIDO.ctx.resume();
    }
    return SONIDO.ctx;
  } catch (e) { return null; }
}
function tono(f, dur, tipo = "square", vol = 0.05, cuando = 0, hasta) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + cuando, o = a.createOscillator(), g = a.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function vibrar(p) { if (SONIDO.on && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
const SONIDOS = {
  dado: () => tono(700 + Math.random() * 500, 0.03, "square", 0.025),
  golpe: () => tono(200, 0.12, "sawtooth", 0.06, 0, 60),
  herido: () => { tono(150, 0.18, "sawtooth", 0.07, 0, 45); vibrar(45); },
  magia: () => tono(480, 0.3, "triangle", 0.05, 0, 1300),
  cura: () => { tono(520, 0.12, "sine", 0.07); tono(780, 0.2, "sine", 0.06, 0.1); },
  fallo: () => tono(230, 0.1, "triangle", 0.04, 0, 150),
  victoria: () => [523, 659, 784, 1047].forEach((f, k) => tono(f, 0.2, "square", 0.04, k * 0.11)),
  nivel: () => { [392, 523, 659, 784, 1047].forEach((f, k) => tono(f, 0.22, "square", 0.04, k * 0.08)); vibrar([30, 40, 30]); },
  botin: () => [880, 1175, 1568].forEach((f, k) => tono(f, 0.15, "triangle", 0.05, k * 0.07)),
  derrota: () => [392, 330, 262, 196].forEach((f, k) => tono(f, 0.32, "triangle", 0.05, k * 0.18)),
  perfecto: () => { [784, 1175, 1568].forEach((f, k) => tono(f, 0.1, "square", 0.045, k * 0.05)); vibrar([15, 25, 15]); },
  bien: () => tono(660, 0.08, "square", 0.04)
};
function temblar() {
  const c = $("#caja-juego");
  if (!c || reducido) return;
  c.classList.remove("temblor"); void c.offsetWidth; c.classList.add("temblor");
  vibrar(30);
}
/* ---------- Minijuegos: cada tipo de ataque y de defensa tiene el suyo. Devuelven 0 (mal), 1 (bien) o 2 (perfecto). ---------- */
let certeroActivo = false;
const TITULOS_MINI = {
  barra: "¡Para la marca en el centro!", diana: "¡Toca el blanco!", runas: "¡Toca las runas en orden!", pulso: "¡Toca cuando el anillo encaje!",
  carga: "¡Mantén pulsado y suelta en la zona!", frenesi: "¡Toca sin parar!", combo: "¡Repite la secuencia!", trazo: "¡Traza la runa sin levantar el dedo!",
  ritmo: "¡Toca al compás!", debil: "¡Toca los puntos débiles!", flujo: "¡Sigue la luz con el dedo!",
  bloqueo: "¡BLOQUEA cuando el anillo encaje!", esquiva: "¡Esquiva hacia la flecha!", disipar: "¡Toca las runas para disipar!",
  parada: "¡Desliza hacia el tajo!", contra: "¡Memoriza y repite las runas!", zafarse: "¡Te atrapa! ¡Toca rápido!"
};
const RESULTADOS_MINI = {
  ataque: ["Fuera de ritmo", "¡Bien! +2", "¡PERFECTO! +5"], cura: ["Te tiembla el pulso", "¡Bien!", "¡PERFECTO! ×1,4"],
  bloqueo: ["Sin bloquear", "¡Bloqueo!", "¡PARADA PERFECTA!"], esquiva: ["¡Te alcanza!", "Esquiva a medias", "¡ESQUIVA LIMPIA!"], disipar: ["El hechizo pasa", "Lo debilitas", "¡DISIPADO!"],
  parada: ["¡Te alcanza!", "¡Parado!", "¡PARADA Y RÉPLICA!"], contra: ["El hechizo pasa", "Lo debilitas", "¡CONTRAHECHIZO!"], zafarse: ["Te atrapa", "Te zafas a medias", "¡LIBRE!"]
};
const DEFENSAS = ["bloqueo", "esquiva", "disipar", "parada", "contra", "zafarse"];
/* Familia de cada defensa: cuánto daño quita y qué premia una perfecta. */
const FAMILIA_DEF = { bloqueo: "bloqueo", parada: "bloqueo", esquiva: "esquiva", zafarse: "esquiva", disipar: "disipar", contra: "disipar" };
/* Cada clase tiene tres minijuegos; cada habilidad usa siempre el mismo, así se aprende y no se repite. */
const POOL_MINI = {
  guerrero: ["barra", "carga", "combo"], barbaro: ["frenesi", "carga", "barra"], picaro: ["combo", "debil", "diana"], explorador: ["diana", "debil", "ritmo"],
  mago: ["runas", "trazo", "debil"], brujo: ["trazo", "runas", "combo"], clerigo: ["pulso", "ritmo", "trazo"], bardo: ["ritmo", "combo", "pulso"]
};
function tipoMinijuego(p, h) {
  if (h.efecto === "cura") return "flujo";
  const pool = POOL_MINI[p.clase] || ["barra", "diana", "runas"];
  let x = 7;
  for (const ch of h.nombre || "") x = (x * 31 + ch.charCodeAt(0)) % 9973;
  return pool[x % pool.length];
}
/* Semillas deterministas para que el anfitrión y el dueño del héroe vean lo mismo. */
function rngDe(semilla) { let x = (semilla % 233280) + 1; return () => (x = (x * 9301 + 49297) % 233280) / 233280; }
function minijuego(tipo, o, cb) {
  if (window.__dym && window.__dym.auto) { setTimeout(() => cb(window.__dym.auto()), 15); return; }
  const el = $("#precision");
  certeroActivo = true;
  const defensa = DEFENSAS.includes(tipo);
  const timers = [], luego = (f, ms) => timers.push(setTimeout(f, ms));
  const generoso = (tiene("pulso") ? 1.8 : 1) * (o.generoso || 1);
  const dur = o.dur || 3000, t0 = performance.now(), azar = rngDe(o.semilla || Date.now());
  let hecho = false, raf = 0;
  const fin = q => {
    if (hecho) return;
    hecho = true; cancelAnimationFrame(raf); clearTimeout(limite);
    el.querySelector(".prec-res").textContent = RESULTADOS_MINI[defensa ? tipo : tipo === "flujo" ? "cura" : "ataque"][q];
    el.dataset.q = q; el.classList.add("hecho");
    sonar(["fallo", "bien", "perfecto"][q]);
    if (q === 2) vibrar([15, 25, 15]);
    el.onpointerdown = el.onpointerup = el.onpointermove = el.onpointercancel = null;
    timers.forEach(clearTimeout);
    setTimeout(() => { if (hecho) { el.hidden = true; certeroActivo = false; } }, 420);
    cb(q);
  };
  el.className = `precision m-${tipo}${defensa ? " defensa" : ""}`; delete el.dataset.q;
  const zona = {
    barra: `<div class="prec-barra"><span class="prec-bien"></span><span class="prec-perfecto"></span><i class="prec-marca"></i></div>`,
    diana: `<div class="prec-zona"><i class="blanco"><b></b></i><i class="impacto" hidden></i></div>`,
    runas: `<div class="prec-zona"></div>`,
    pulso: `<div class="prec-zona centro"><i class="anillo-obj"></i><i class="anillo"></i></div>`,
    bloqueo: `<div class="prec-zona centro"><i class="anillo-obj escudo"><b>¡BLOQUEA!</b></i><i class="anillo"></i></div>`,
    esquiva: `<div class="prec-zona esquiva"><b class="flecha-dir">${o.dir === "izq" ? "⟵" : "⟶"}</b><button type="button" class="lado" data-lado="izq">⟵</button><button type="button" class="lado" data-lado="der">⟶</button></div>`,
    disipar: `<div class="prec-zona"></div>`,
    carga: `<div class="carga"><i class="c-bien"></i><i class="c-perf"></i><i class="c-lleno"></i></div><p class="mj-ayuda">Mantén el dedo… y suelta</p>`,
    frenesi: `<div class="prec-zona frenesi"><b class="f-n">0</b><i class="f-barra"><b></b></i></div>`,
    zafarse: `<div class="prec-zona frenesi zafa"><b class="f-n">0</b><i class="f-barra"><b></b></i></div>`,
    combo: `<div class="secuencia"></div><div class="flechas4">${["izq", "arr", "aba", "der"].map(d => `<button type="button" class="lado" data-d="${d}">${FLECHAS[d]}</button>`).join("")}</div>`,
    trazo: `<div class="prec-zona trazo"><svg class="t-svg" viewBox="0 0 100 100" preserveAspectRatio="none"></svg></div>`,
    ritmo: `<div class="prec-zona pista"><i class="golpe-linea"></i></div>`,
    debil: `<div class="prec-zona debil">${o.rival ? `<canvas class="mj-rival" data-rival="${o.rival}" data-tam="140"></canvas>` : ""}</div>`,
    flujo: `<div class="prec-zona flujo"><i class="luz"></i><i class="dedo" hidden></i></div><p class="mj-ayuda">Mantén el dedo sobre la luz</p>`,
    parada: `<div class="prec-zona parada"><b class="flecha-dir grande" hidden></b><p class="mj-ayuda">Desliza el dedo</p></div>`,
    contra: `<div class="prec-zona contra">${[0, 1, 2, 3].map(k => `<button type="button" class="runa r${k}" data-k="${k}"><b>${["ᚠ", "ᚱ", "ᛟ", "ᛉ"][k]}</b></button>`).join("")}</div><p class="mj-ayuda c-fase">Memoriza…</p>`
  }[tipo];
  el.innerHTML = `<div class="prec-caja"><p class="prec-tit">${TITULOS_MINI[tipo]}</p>${o.sub ? `<p class="prec-sub">${esc(o.sub)}</p>` : ""}${zona}<i class="prec-tiempo" style="animation-duration:${dur}ms"></i><p class="prec-res" aria-live="polite"></p></div>`;
  el.hidden = false;
  if (tipo === "debil") pintarRetratos(el);
  const ahora = () => performance.now() - t0;
  let limite = setTimeout(() => fin(0), dur);
  const zonaEl = el.querySelector(".prec-zona");
  if (tipo === "barra") {
    const pf = 0.06 * generoso, bien = pf + 0.13, marca = el.querySelector(".prec-marca");
    el.style.setProperty("--perf", `${pf * 200}%`); el.style.setProperty("--bien", `${bien * 200}%`);
    const pos = () => { const f = (ahora() % 1640) / 820; return f <= 1 ? f : 2 - f; };
    const animar = () => { marca.style.left = pos() * 100 + "%"; raf = requestAnimationFrame(animar); };
    animar();
    el.onpointerdown = e => { e.preventDefault(); const dd = Math.abs(pos() - 0.5); fin(dd <= pf ? 2 : dd <= bien ? 1 : 0); };
  }
  if (tipo === "diana") {
    const z = el.querySelector(".prec-zona"), bl = el.querySelector(".blanco"), imp = el.querySelector(".impacto");
    const pos = () => { const t = ahora() / 1000; return [0.5 + 0.36 * Math.sin(t * 2.4), 0.5 + 0.3 * Math.sin(t * 3.5 + 1)]; };
    const animar = () => { const [x, y] = pos(); bl.style.left = x * 100 + "%"; bl.style.top = y * 100 + "%"; raf = requestAnimationFrame(animar); };
    animar();
    el.onpointerdown = e => {
      e.preventDefault();
      const r = z.getBoundingClientRect(), [x, y] = pos();
      const dd = Math.hypot(e.clientX - (r.left + x * r.width), e.clientY - (r.top + y * r.height));
      imp.hidden = false; imp.style.left = e.clientX - r.left + "px"; imp.style.top = e.clientY - r.top + "px";
      fin(dd <= 13 * generoso ? 2 : dd <= 32 * generoso ? 1 : 0);
    };
  }
  if (tipo === "runas" || tipo === "disipar") {
    const z = el.querySelector(".prec-zona");
    const celdas = [[18, 28], [50, 24], [82, 30], [22, 74], [52, 72], [80, 76]].sort(() => azar() - 0.5).slice(0, 3);
    z.innerHTML = celdas.map(([x, y], k) => `<button type="button" class="runa" data-o="${k + 1}" style="left:${x}%;top:${y}%"${tipo === "disipar" ? " hidden" : ""}><b>${k + 1}</b></button>`).join("");
    if (tipo === "runas") {
      let siguiente = 1;
      el.onpointerdown = e => {
        const b = e.target.closest(".runa");
        if (!b) return;
        e.preventDefault();
        if (+b.dataset.o !== siguiente) return fin(0);
        b.classList.add("ok"); sonar("dado"); siguiente++;
        if (siguiente > 3) fin(ahora() < 1500 * generoso ? 2 : 1);
      };
    } else {
      let tocadas = 0, vistas = 0;
      const paso = dur / 3.4, runas = [...z.querySelectorAll(".runa")];
      runas.forEach((b, k) => {
        setTimeout(() => { if (hecho) return; b.hidden = false; vistas++; }, k * paso);
        setTimeout(() => { if (!b.classList.contains("ok")) b.hidden = true; if (k === 2 && !hecho) fin(tocadas === 3 ? 2 : tocadas === 2 ? 1 : 0); }, k * paso + paso * 1.05);
      });
      el.onpointerdown = e => {
        const b = e.target.closest(".runa");
        if (!b || b.hidden || b.classList.contains("ok")) return;
        e.preventDefault(); b.classList.add("ok"); tocadas++; sonar("dado");
        if (tocadas === 3) fin(2);
      };
    }
  }
  if (tipo === "pulso" || tipo === "bloqueo") {
    const an = el.querySelector(".anillo"), objetivo = 1, total = tipo === "bloqueo" ? dur * 0.92 : 1150;
    const escala = () => 2.6 - (2.6 - 0.3) * Math.min(1, ahora() / total);
    const animar = () => { const s = escala(); an.style.transform = `translate(-50%, -50%) scale(${s})`; if (s <= 0.3) return fin(0); raf = requestAnimationFrame(animar); };
    animar();
    el.onpointerdown = e => { e.preventDefault(); const dd = Math.abs(escala() - objetivo); fin(dd <= 0.12 * generoso ? 2 : dd <= 0.38 * generoso ? 1 : 0); };
  }
  if (tipo === "esquiva") {
    el.onpointerdown = e => {
      const b = e.target.closest(".lado");
      if (!b) return;
      e.preventDefault();
      fin(b.dataset.lado !== o.dir ? 0 : ahora() < dur * 0.5 ? 2 : 1);
    };
  }
  /* Carga: se llena mientras pulsas; pasarse de la zona lo desborda. */
  if (tipo === "carga") {
    const lleno = el.querySelector(".c-lleno"), T = 1150;
    const z0 = 0.66, z1 = 0.9, p0 = 0.76 - 0.03 * (generoso - 1), p1 = 0.84 + 0.03 * (generoso - 1);
    el.style.setProperty("--z0", z0 * 100 + "%"); el.style.setProperty("--z1", z1 * 100 + "%"); el.style.setProperty("--p0", p0 * 100 + "%"); el.style.setProperty("--p1", p1 * 100 + "%");
    let desde = -1, f = 0;
    const animar = () => {
      if (desde >= 0) { f = (ahora() - desde) / T; lleno.style.width = Math.min(1, f) * 100 + "%"; if (f >= 1.02) { lleno.classList.add("rebosa"); return fin(0); } }
      raf = requestAnimationFrame(animar);
    };
    animar();
    el.onpointerdown = e => { e.preventDefault(); if (desde < 0) desde = ahora(); };
    el.onpointerup = el.onpointercancel = e => { if (desde < 0) return; e.preventDefault(); fin(f >= p0 && f <= p1 ? 2 : f >= z0 && f <= z1 ? 1 : 0); };
  }
  /* Frenesí y zafarse: cuantos más toques, mejor. */
  if (tipo === "frenesi" || tipo === "zafarse") {
    const meta = (tipo === "frenesi" ? 15 : 11) / generoso, bien = (tipo === "frenesi" ? 9 : 6) / generoso, T = tipo === "frenesi" ? 2300 : Math.min(dur, 2100);
    const num = el.querySelector(".f-n"), barra = el.querySelector(".f-barra b");
    let n = 0;
    clearTimeout(limite); limite = setTimeout(() => fin(n >= meta ? 2 : n >= bien ? 1 : 0), T);
    el.querySelector(".prec-tiempo").style.animationDuration = T + "ms";
    el.onpointerdown = e => {
      e.preventDefault(); n++;
      num.textContent = n; barra.style.width = Math.min(100, (100 * n) / meta) + "%";
      num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop");
      if (n % 2) sonar("dado");
      if (n >= meta) fin(2);
    };
  }
  /* Combo: repite cuatro flechas en orden, sin fallar. */
  if (tipo === "combo") {
    const dirs = ["izq", "arr", "aba", "der"], sec = [0, 1, 2, 3].map(() => dirs[Math.floor(azar() * 4)]);
    const caja = el.querySelector(".secuencia");
    caja.innerHTML = sec.map(d => `<i>${FLECHAS[d]}</i>`).join("");
    let k = 0;
    el.onpointerdown = e => {
      const b = e.target.closest("[data-d]");
      if (!b) return;
      e.preventDefault();
      if (b.dataset.d !== sec[k]) { caja.children[k].classList.add("mal"); return fin(0); }
      caja.children[k].classList.add("ok"); sonar("dado"); k++;
      if (k >= sec.length) fin(ahora() < 2100 * generoso ? 2 : 1);
    };
  }
  /* Trazo: une los puntos en orden sin levantar el dedo. */
  if (tipo === "trazo") {
    const formas = [[[20, 75], [50, 22], [80, 75], [20, 45]], [[18, 25], [82, 25], [18, 75], [82, 75]], [[50, 18], [82, 50], [50, 82], [18, 50]], [[15, 70], [38, 30], [62, 70], [85, 30]], [[25, 22], [75, 40], [25, 60], [75, 80]]];
    const pts = formas[Math.floor(azar() * formas.length)];
    const svg = el.querySelector(".t-svg");
    svg.innerHTML = `<polyline class="guia" points="${pts.map(p => p.join(",")).join(" ")}"/><polyline class="hecha" points=""/>`;
    zonaEl.insertAdjacentHTML("beforeend", pts.map(([x, y], k) => `<i class="punto${k ? "" : " primero"}" style="left:${x}%;top:${y}%"><b>${k + 1}</b></i>`).join(""));
    const marcas = [...zonaEl.querySelectorAll(".punto")], hecha = svg.querySelector(".hecha");
    let k = 0, activo = false, inicio = 0;
    const cerca = (e, i) => { const r = zonaEl.getBoundingClientRect(); return Math.hypot(e.clientX - (r.left + (pts[i][0] / 100) * r.width), e.clientY - (r.top + (pts[i][1] / 100) * r.height)) <= 30 * generoso; };
    const marcar = () => { marcas[k].classList.add("ok"); k++; hecha.setAttribute("points", pts.slice(0, k).map(p => p.join(",")).join(" ")); sonar("dado"); if (k < marcas.length) marcas[k].classList.add("sig"); };
    el.onpointerdown = e => { e.preventDefault(); if (!activo && cerca(e, 0)) { activo = true; inicio = ahora(); k = 0; marcar(); } };
    el.onpointermove = e => { if (!activo) return; e.preventDefault(); if (k < pts.length && cerca(e, k)) { marcar(); if (k >= pts.length) fin(ahora() - inicio < 1500 * generoso ? 2 : 1); } };
    el.onpointerup = el.onpointercancel = () => { if (activo && k < pts.length) fin(k >= 3 ? 1 : 0); };
  }
  /* Ritmo: cuatro notas llegan a la línea; tócalas al compás. */
  if (tipo === "ritmo") {
    const VIAJE = 1100, golpes = [0, 1, 2, 3].map(k => 950 + k * (430 + Math.floor(azar() * 3) * 90));
    zonaEl.insertAdjacentHTML("beforeend", golpes.map((_, k) => `<i class="nota-r" data-k="${k}"></i>`).join(""));
    const notas = [...zonaEl.querySelectorAll(".nota-r")], juicio = golpes.map(() => null);
    const cerrar = () => { const perf = juicio.filter(j => j === 2).length, buenos = juicio.filter(j => j >= 1).length; fin(buenos === 4 && perf >= 3 ? 2 : buenos >= 3 ? 1 : 0); };
    clearTimeout(limite); limite = setTimeout(cerrar, golpes[3] + 350);
    el.querySelector(".prec-tiempo").style.animationDuration = golpes[3] + 350 + "ms";
    const animar = () => {
      const t = ahora();
      notas.forEach((n, k) => {
        const x = 1 - (t - (golpes[k] - VIAJE)) / VIAJE;
        n.style.left = 14 + x * 80 + "%";
        n.style.opacity = x > 1.05 || juicio[k] !== null ? 0 : 1;
        if (juicio[k] === null && t - golpes[k] > 200) { juicio[k] = 0; n.classList.add("mal"); }
      });
      raf = requestAnimationFrame(animar);
    };
    animar();
    el.onpointerdown = e => {
      e.preventDefault();
      const t = ahora();
      let mejor = -1;
      golpes.forEach((g, k) => { if (juicio[k] === null && Math.abs(t - g) < 300 && (mejor < 0 || Math.abs(t - g) < Math.abs(t - golpes[mejor]))) mejor = k; });
      if (mejor < 0) return;
      const dd = Math.abs(t - golpes[mejor]);
      juicio[mejor] = dd <= 85 * generoso ? 2 : dd <= 170 * generoso ? 1 : 0;
      zonaEl.classList.remove("toque"); void zonaEl.offsetWidth; zonaEl.classList.add("toque");
      sonar(juicio[mejor] ? "dado" : "fallo");
      if (juicio.every(j => j !== null)) cerrar();
    };
  }
  /* Punto débil: tres grietas brillan un instante sobre el enemigo. */
  if (tipo === "debil") {
    const sitios = [[30, 30], [62, 26], [44, 52], [70, 58], [28, 70], [56, 76], [40, 36], [66, 42]].sort(() => azar() - 0.5).slice(0, 3);
    zonaEl.insertAdjacentHTML("beforeend", sitios.map(([x, y]) => `<button type="button" class="grieta" style="left:${x}%;top:${y}%" hidden></button>`).join(""));
    const gs = [...zonaEl.querySelectorAll(".grieta")], vis = 620 * generoso, paso = 820;
    let tocadas = 0;
    gs.forEach((g, k) => {
      luego(() => { g.hidden = false; }, 250 + k * paso);
      luego(() => { if (!g.classList.contains("ok")) g.hidden = true; if (k === 2) fin(tocadas === 3 ? 2 : tocadas === 2 ? 1 : 0); }, 250 + k * paso + vis);
    });
    clearTimeout(limite); limite = setTimeout(() => fin(tocadas === 3 ? 2 : tocadas === 2 ? 1 : 0), 250 + 2 * paso + vis + 50);
    el.querySelector(".prec-tiempo").style.animationDuration = 250 + 2 * paso + vis + "ms";
    el.onpointerdown = e => {
      const g = e.target.closest(".grieta");
      if (!g || g.hidden || g.classList.contains("ok")) return;
      e.preventDefault(); g.classList.add("ok"); tocadas++; sonar("bien");
      if (tocadas === 3) fin(2);
    };
  }
  /* Flujo (curas): mantén el dedo sobre la luz mientras se mueve. */
  if (tipo === "flujo") {
    const luz = el.querySelector(".luz"), dedo = el.querySelector(".dedo"), T = 2200, fase = azar() * 6;
    let pulsado = false, px = 0, py = 0, dentro = 0, total = 0;
    clearTimeout(limite);
    el.querySelector(".prec-tiempo").style.animationDuration = T + "ms";
    const pos = t => [0.5 + 0.34 * Math.sin(t / 520 + fase), 0.5 + 0.3 * Math.sin(t / 380 + fase * 1.7)];
    const animar = () => {
      const t = ahora(), [x, y] = pos(t), r = zonaEl.getBoundingClientRect();
      luz.style.left = x * 100 + "%"; luz.style.top = y * 100 + "%";
      if (t > 250) {
        total++;
        const ok = pulsado && Math.hypot(px - (r.left + x * r.width), py - (r.top + y * r.height)) <= 34 * generoso;
        if (ok) dentro++;
        luz.classList.toggle("tocada", ok);
      }
      if (t >= T) return fin(total && dentro / total >= 0.78 ? 2 : total && dentro / total >= 0.45 ? 1 : 0);
      raf = requestAnimationFrame(animar);
    };
    animar();
    const mover = e => { px = e.clientX; py = e.clientY; const r = zonaEl.getBoundingClientRect(); dedo.hidden = false; dedo.style.left = px - r.left + "px"; dedo.style.top = py - r.top + "px"; };
    el.onpointerdown = e => { e.preventDefault(); pulsado = true; mover(e); };
    el.onpointermove = e => { if (pulsado) { e.preventDefault(); mover(e); } };
    el.onpointerup = el.onpointercancel = () => { pulsado = false; dedo.hidden = true; };
  }
  /* Parada: aparece la dirección del tajo; desliza hacia ella. */
  if (tipo === "parada") {
    const dir = ["izq", "der", "arr", "aba"][(o.semilla || 0) % 4], fl = el.querySelector(".flecha-dir");
    fl.textContent = FLECHAS[dir];
    let visible = 0, desde = null;
    luego(() => { fl.hidden = false; visible = ahora(); }, 200);
    el.onpointerdown = e => { e.preventDefault(); desde = [e.clientX, e.clientY]; };
    el.onpointerup = e => {
      if (!desde || !visible) return;
      const dx = e.clientX - desde[0], dy = e.clientY - desde[1];
      desde = null;
      if (Math.hypot(dx, dy) < 28) return;
      const d = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "izq" : "der") : dy < 0 ? "arr" : "aba";
      fin(d !== dir ? 0 : ahora() - visible < (dur - 200) * 0.55 ? 2 : 1);
    };
  }
  /* Contrahechizo: memoriza tres runas que se iluminan y repítelas. */
  if (tipo === "contra") {
    const sec = [0, 1, 2].map(() => Math.floor(azar() * 4)), runas = [...el.querySelectorAll(".contra .runa")], ayuda = el.querySelector(".c-fase");
    const MOSTRAR = 420;
    let k = 0, listo = false;
    sec.forEach((r, i) => { luego(() => runas[r].classList.add("brilla"), 250 + i * MOSTRAR); luego(() => runas[r].classList.remove("brilla"), 250 + i * MOSTRAR + MOSTRAR * 0.7); });
    luego(() => { listo = true; ayuda.textContent = "¡Ahora tú!"; el.classList.add("turno-mio"); }, 250 + sec.length * MOSTRAR);
    const t1 = 250 + sec.length * MOSTRAR;
    el.onpointerdown = e => {
      const b = e.target.closest(".runa");
      if (!b || !listo) return;
      e.preventDefault();
      if (+b.dataset.k !== sec[k]) { b.classList.add("mal"); return fin(0); }
      b.classList.add("ok"); luego(() => b.classList.remove("ok"), 160); sonar("dado"); k++;
      if (k >= sec.length) fin(ahora() - t1 < 1300 * generoso ? 2 : 1);
    };
  }
}
const FLECHAS = { izq: "⟵", der: "⟶", arr: "↑", aba: "↓" };
function necesitaCertero(v) {
  const c = S && S.combate;
  if (!c || c.fase !== "plan") return false;
  const p = S.players[heroeVista()], id = p && p.habs[+v], h = id && H(id);
  return !!h && (h.efecto === "dano" || h.efecto === "cura") && (p.pm || 0) >= costeHab(p, h);
}
function sonar(k) {
  if (!SONIDO.on) return;
  if (typeof SONIDO_MED !== "undefined") { const a = audio(); if (a) { try { SONIDO_MED.efecto(k, a, a.destination); } catch (e) {} } if (k === "herido") vibrar(45); if (k === "nivel") vibrar([30, 40, 30]); if (k === "perfecto") vibrar([15, 25, 15]); return; }
  if (SONIDOS[k]) try { SONIDOS[k](); } catch (e) {}
}
function festejar(titulo, sub, clase = "") {
  const el = $("#festejo");
  if (!el) return;
  el.className = "festejo " + clase;
  el.innerHTML = `<i class="rayos" aria-hidden="true"></i><p>${esc(titulo)}</p>${sub ? `<small>${esc(sub)}</small>` : ""}`;
  el.hidden = false;
  clearTimeout(festejar.t);
  festejar.t = setTimeout(() => { el.hidden = true; }, 1900);
}
const EFECTOS_ESCENA = new Set(["encuentro", "ir", "viaje", "conjuro", "numero", "golpe", "ataque", "magia", "cura", "muerte", "proyectil", "tajo", "destello"]);
/* Un efecto se ve en el escenario y además suena y, si toca, se celebra (también en los móviles de los demás). */
/* Rótulo sobre el escenario con el nombre del ataque y quién lo hace. */
function anunciar(e) {
  const el = $("#anuncio");
  if (!el) return;
  el.className = "anuncio t-" + (e.tono || "apoyo");
  el.innerHTML = `<b>${esc(e.texto)}</b>${e.sub ? `<small>${esc(e.sub)}</small>` : ""}`;
  el.hidden = false;
  void el.offsetWidth; el.classList.add("ver");
  clearTimeout(anunciar.t);
  anunciar.t = setTimeout(() => { el.hidden = true; }, 1500);
}
/* Los retratos del grupo reaccionan: se sacuden al recibir daño, brillan al curarse y saltan al ganar. */
const GESTOS = {};
const CARA_DE_GESTO = { "g-herido": "dolor", "g-victoria": "alegre", "g-curado": "alegre", "g-furia": "furia" };
/* Cara de cada héroe en este momento (la dibuja heroes.js). */
function gestoDe(i) {
  const g = GESTOS[i], p = S && S.players[i];
  if (!p || p.alma <= 0) return null;
  if (g && g.hasta > performance.now()) return CARA_DE_GESTO[g.clase] || null;
  if (p.alma / maxAlma(p) <= 0.3) return "dolor";
  if (S.combate && i === S.turno && !S.combate.enemigoActua) return "furia";
  return null;
}
const lookConGesto = i => { const g = gestoDe(i), l = lookDe(S.players[i]); if (g) l.gesto = g; return l; };
function gesto(i, clase) {
  const chips = document.querySelectorAll("#grupo .heroe");
  (i === "*" ? [...chips.keys()] : [i]).forEach(k => {
    GESTOS[k] = { clase, hasta: performance.now() + 650 };
    const ch = chips[k];
    if (ch) { ch.classList.remove("g-herido", "g-curado", "g-victoria", "g-furia"); void ch.offsetWidth; ch.classList.add(clase); }
  });
  if (S && escJuego && vista === "juego") { sincronizarEscenario(); clearTimeout(gesto.t); gesto.t = setTimeout(() => { if (S && escJuego && vista === "juego") { sincronizarEscenario(); renderGrupo(); } }, 720); }
}
function efectoLocal(e) {
  if (MEC && MEC.efecto(e)) return; /* [MECÁNICAS] descubrimientos del bestiario y grados de leyenda */
  if (escJuego && (EFECTOS_ESCENA.has(e.tipo) || e.tipo === "salto")) escJuego.efecto(e);
  /* Al elegir camino, la interfaz se aparta y solo se ve al grupo andando por el mapa. */
  if (e.tipo === "ir" && !RAPIDO) { const pj = $("#p-juego"); pj.classList.add("andando"); clearTimeout(fx.tAndar); fx.tAndar = setTimeout(() => pj.classList.remove("andando"), 1700); }
  if (e.tipo === "anuncio") anunciar(e);
  if (e.tipo === "dano") mostrarDano(e);
  if (e.tipo === "tiradaEnemigo") animarTirada(e.n, Object.assign({ enemigo: true }, e.det), Math.round(420 / VEL));
  if (e.tipo === "golpe" && String(e.objetivo)[0] === "h") gesto(+String(e.objetivo).slice(1), "g-herido");
  if (e.tipo === "cura" && String(e.objetivo)[0] === "h") gesto(+String(e.objetivo).slice(1), "g-curado");
  if (e.tipo === "salto" || e.tipo === "victoria") gesto("*", "g-victoria");
  if (e.tipo === "ataque" && /^h\d$/.test(String(e.actor))) gesto(+String(e.actor).slice(1), "g-furia");
  if (e.tipo === "golpe") sonar(e.fuerte ? "critico" : String(e.objetivo)[0] === "e" ? "golpe" : "herido");
  else if (e.tipo === "magia") sonar(e.rampa === RP.fuego ? "fuego" : "magia");
  else if (e.tipo === "cura") sonar("cura");
  else if (e.tipo === "muerte") sonar("golpe");
  else if (e.tipo === "victoria") { if (MUSICA.m && MUSICA.m.jingle) { try { MUSICA.m.jingle("victoria"); } catch (x) { sonar("victoria"); } } else sonar("victoria"); festejar("¡Victoria!", "", "victoria"); }
  else if (e.tipo === "fase") { sonar("derrota"); festejar(e.texto, e.sub, "fase"); vibrar([60, 40, 60]); }
  else if (e.tipo === "bloqueo") { sonar("bloqueo"); vibrar(20); }
  else if (e.tipo === "proyectil" || e.tipo === "tajo") sonar(e.forma === "flecha" ? "dado" : "magia");
  else if (e.tipo === "logro") ganarLogro(e.id);
  else if (e.tipo === "runas") { const m = meta(); m.runas += e.n; guardarMeta(m); }
  else if (e.tipo === "bloqueos") { const m = meta(); m.bloqueos = (m.bloqueos || 0) + e.n; guardarMeta(m); if (m.bloqueos >= 15) ganarLogro("muro"); }
  else if (e.tipo === "numero" && e.texto === "FALLO") sonar("fallo");
  if (e.tipo === "numero" && e.grande) temblar();
  else if (e.tipo === "nivel") { sonar("subida"); festejar(e.texto, e.sub, "nivel"); }
  else if (e.tipo === "botin") { sonar("botin"); if (e.rz === "epico" || e.rz === "legendario") festejar(e.texto, e.sub, "r-" + e.rz); }
  else if (e.tipo === "derrota") sonar("derrota");
  else if (e.tipo === "descanso") { sonar("cura"); festejar(e.texto, e.sub, "descanso"); }
}
function fx(e) {
  efectoLocal(e);
  if (S && S.online) { S.efectos = S.efectos || { seq: 0, lista: [] }; S.efectos.lista.push(e); if (S.efectos.lista.length > 24) S.efectos.lista.shift(); }
}
const idx = p => S.players.indexOf(p);

function ganarXp(n) {
  const out = [];
  if (!n) return out;
  if (n > 0 && (reliquia("anteojos") || augurio("eruditos"))) n = Math.ceil(n * (reliquia("anteojos") && augurio("eruditos") ? 1.5 : 1.25));
  out.push(`${fmt(n)} PX`);
  S.players.forEach(p => {
    p.xp = Math.max(0, p.xp + n + (n > 0 && p.raza === "humano" ? 1 : 0));
    while (p.nivel < NIVELES.length && p.xp >= NIVELES[p.nivel]) subirNivel(p, out);
  });
  return out;
}
function subirNivel(p, out) {
  p.nivel++; p.almaBase += 3; if (p.alma > 0) p.alma = Math.min(maxAlma(p), p.alma + 3); p.pm = Math.min(pmMax(p), (p.pm || 0) + 2);
  if (p.nivel % 2 === 0) {
    const bajo = Object.keys(STATS).reduce((a, k) => (p.base[k] < p.base[a] ? k : a), "raz");
    if (p.base[bajo] < 5) p.base[bajo]++;
  }
  const t = `${p.nombre} sube a nivel ${p.nivel}`;
  log(t, "nivel"); out.push(t);
  if (p.nivel >= 10) fx({ tipo: "logro", id: "nivel10" });
  fx({ tipo: "nivel", texto: `¡Nivel ${p.nivel}!`, sub: `${p.nombre} · +3 PG máximos` });
  /* Cada nivel, un talento del árbol de su clase. */
  S.aprender.push({ i: idx(p), talento: true });
  out.push(`${p.nombre} elige talento`);
}
/* Aprender una habilidad nueva olvidando otra (slot 0-3), o renunciar a ella (-1). */
function aprender(slot) {
  const a = S.aprender[0];
  if (!a || a.talento) return;
  const p = S.players[a.i];
  if (slot >= 0 && slot < p.habs.length) {
    log(`${p.nombre} olvida ${H(p.habs[slot]).nombre} y aprende ${H(a.hab).nombre}.`, "nivel");
    p.habs[slot] = a.hab;
  } else log(`${p.nombre} decide no aprender ${H(a.hab).nombre}.`);
  S.aprender.shift();
  guardar(); render();
}
function aplicarFx(f = {}, actor) {
  const out = [];
  const vida = (p, n) => { if (p.alma <= 0) return; p.alma = Math.max(1, Math.min(maxAlma(p), p.alma + n)); };
  if (f.alma && actor) { vida(actor, f.alma); out.push(`${fmt(f.alma)} PG ${actor.nombre}`); }
  if (f.almaTodos) { S.players.forEach(p => vida(p, f.almaTodos)); out.push(`${fmt(f.almaTodos)} PG al grupo`); }
  if (f.maxTodos) { S.players.forEach(p => { p.almaBase = Math.max(4, p.almaBase + f.maxTodos); p.alma = Math.min(p.alma, maxAlma(p)); }); out.push(`${fmt(f.maxTodos)} PG máx.`); }
  if (f.curaPct) { S.players.forEach(p => { p.alma = Math.max(1, p.alma); curar(p, Math.ceil(maxAlma(p) * f.curaPct)); }); out.push("Recuperáis PG"); }
  if (f.curarTodo) { S.players.forEach(p => { p.alma = maxAlma(p); }); out.push("PG al máximo"); }
  ["pocion", "bendicion", "superior", "sueno"].forEach(k => { if (f[k]) { S.zurron[k] = Math.max(0, S.zurron[k] + f[k]); out.push(`${fmt(f[k])} ${OBJETOS[k].nombre}`); } });
  if (f.oro) {
    const oro = f.oro > 0 ? Math.ceil(f.oro * (tiene("fortuna") ? 1.5 : 1) * (reliquia("herradura") ? 1.1 : 1) * (augurio("oro") ? 1.3 : 1)) : f.oro;
    S.players.forEach(p => { p.oro = Math.max(0, p.oro + oro); }); out.push(`${fmt(oro)} po c/u`);
    if (oro > 0) anotar("oro", oro);
  }
  if (f.anillo) { S.anillo = true; out.push("Anillo de invisibilidad"); }
  if (f.marca) S.memoria[f.marca] = true;
  if (f.quita) delete S.memoria[f.quita];
  if (f.botin) { S.botin.push(sacarBotin(true)); anunciarBotin(); out.push("¡Un objeto!"); }
  if (f.bendicionB) { ofrecerBendiciones(); out.push("¡Bendición!"); }
  if (f.comida) { const n = f.comida > 0 ? Math.max(1, Math.floor(f.comida / 2)) : f.comida; S.zurron.racion = Math.max(0, (S.zurron.racion || 0) + n); out.push(`${fmt(n)} comida`); }
  if (f.pm) { S.players.forEach(p => { p.pm = Math.max(0, Math.min(pmMax(p), (p.pm || 0) + f.pm)); }); out.push(`${fmt(f.pm)} PM`); }
  if (f.curaPct) S.players.forEach(p => { p.pm = pmMax(p); });
  if (f.combate && ENEMIGOS[f.combate]) { S.siguiente = S.siguiente || []; S.siguiente.unshift({ pelea: f.combate }); out.push(`¡Pelea contra ${ENEMIGOS[f.combate].nombre}!`); }
  /* Rutas: pelea con encuadre ({ enemigo, titulo, texto, ventaja, desventaja, esbirros, victoria… }) y efectos en el mundo. */
  if (f.pelea && ENEMIGOS[f.pelea.enemigo]) { S.siguiente = S.siguiente || []; S.siguiente.unshift({ pelea: f.pelea.enemigo, extra: f.pelea }); out.push(f.pelea.ventaja ? "¡Con ventaja!" : f.pelea.desventaja ? "¡Os sorprenden!" : `¡Pelea contra ${f.pelea.titulo || ENEMIGOS[f.pelea.enemigo].nombre}!`); }
  if (f.mundo) aplicarMundo(f.mundo, out);
  /* Reputación con facciones desde cualquier escena: { rep: { gremio: 1, alba: -1 } }; rumores: { rumor: "fiable" | "dudoso" }. */
  if (f.rep && typeof f.rep === "object") Object.keys(f.rep).forEach(k => { const t = cambiarReputacion(S, k, f.rep[k]); if (t) out.push(t); });
  if (f.rumor && S.mapa && S.mapa.rutas) revelarRumor(f.rumor, out);
  if (f.encargo) aceptarEncargo(f.encargo, out);
  if (f.tienda && TIENDAS[f.tienda]) { S.siguiente = S.siguiente || []; S.siguiente.unshift({ tienda: f.tienda }); }
  if (f.companero) unirCompanero(f.companero, out);
  if (f.mejora) { S.players.forEach(p => { p.mejora = Math.min(5, (p.mejora || 0) + f.mejora); }); out.push(`+${f.mejora} al daño de las armas`); }
  if (f.talento && actor) { const i = idx(actor); for (let k = 0; k < f.talento; k++) S.aprender.push({ i, talento: true }); out.push(`${actor.nombre}: talento extra`); }
  if (f.mascota) { adoptarMascota(f.mascota); out.push(`Mascota: ${MASCOTAS_DEF[f.mascota] ? MASCOTAS_DEF[f.mascota].nombre : f.mascota}`); }
  if (f.moral && actor) {
    const antes = actor.alin;
    actor.alin = D.moverMoral(actor.alin, f.moral);
    if (actor.alin !== antes) out.push(`${actor.nombre}: ${ALINEAMIENTOS[actor.alin].toLowerCase()}`);
  }
  if (MEC) MEC.aplicarFx(f, actor, out); /* [MECÁNICAS] vínculo, receta, guiso, guardia */
  /* Campañas (campanas.js): efectos campana, cmarca, cquita, cpista y cadios. */
  if (typeof CAMPANAS !== "undefined") CAMPANAS.aplicarFx(S, f, out, actor);
  if (VB) VB.aplicarFx(S, f, actor, out); /* [VILLABRUMA] fx.mh: pasos de la misión personal */
  /* [COMPAÑEROS] lealtad, cadios y contratos · [MAZMORRA] llaves, salas resueltas y bolsa de la mazmorra. */
  if (typeof COMPANEROS_X !== "undefined") COMPANEROS_X.aplicarFx(S, f, out, actor);
  if (typeof MAZMORRA !== "undefined") MAZMORRA.aplicarFx(S, f, out);
  out.push(...ganarXp(f.xp));
  return out;
}

/* ---------- Dados ---------- */
/* El d20 rueda en grande por la pantalla, cae y enseña el resultado (en todos los móviles). */
let tiradaN = 0;
const objEspecial = (p, k) => ["arma", "armadura", "talisman"].some(r => { const o = obj(p.equipo[r]); return !!o && o.especial === k; });
function veredicto(final, det) {
  if (det.crit) return ["¡CRÍTICO!", "crit"];
  if (final === 1) return ["¡PIFIA!", "pifia"];
  if (det.enemigo) return det.ok ? ["¡TE ALCANZA!", "pifia"] : ["FALLA", "ok"];
  if (det.ok) return [det.tipo === "prueba" ? "¡ÉXITO!" : "¡IMPACTO!", "ok"];
  return [det.tipo === "prueba" ? "FRACASO" : "FALLO", "ko"];
}
function mostrarResultadoTirada(final, det) {
  const el = $("#tirada");
  if (!el || !det) return;
  const [txt, cls] = veredicto(final, det);
  el.querySelector(".t-quien").textContent = [det.quien, det.accion].filter(Boolean).join(" · ");
  const g = el.querySelector(".t-grupo");
  g.innerHTML = det.grupo ? det.grupo.map(x => `<span class="${x.mejor ? "mejor" : ""}">${esc(x.n)} <b>${x.r}</b>→${x.tot}</span>`).join("") : "";
  el.querySelector(".t-calc").innerHTML = `${final} <span>${fmt(det.mod)}</span> = <b>${det.total}</b> vs ${esc(det.contra)}`;
  const v = el.querySelector(".t-veredicto");
  v.textContent = txt; v.className = "t-veredicto " + cls;
  el.dataset.res = cls;
  el.classList.add("caida");
  sonar(cls === "crit" ? "perfecto" : cls === "ok" ? "bien" : "fallo");
  if (cls === "crit") { vibrar([30, 40, 60]); temblar(); } else if (cls === "pifia") vibrar(80);
}
/* Anima el d20 grande; alCaer se llama cuando el dado se para. */
function animarTirada(final, det, ms, alCaer) {
  const el = $("#tirada"), grande = $("#dado-grande"), cv = $("#dado");
  if (!el || !grande || !det || reducido || RAPIDO || vista !== "juego") { if (alCaer) alCaer(); return; }
  const n = ++tiradaN;
  el.className = "tirada rodando" + (det.enemigo ? " enemigo" : ""); delete el.dataset.res; el.hidden = false; el.dataset.accion = det.accion || "";
  el.querySelector(".t-veredicto").textContent = ""; el.querySelector(".t-calc").textContent = ""; el.querySelector(".t-quien").textContent = "";
  el.querySelector(".t-grupo").innerHTML = ""; el.querySelector(".t-dano").innerHTML = "";
  let k = 0;
  const iv = setInterval(() => {
    k++;
    if (k % 2) sonar("dado");
    const x = d(20);
    ESCENARIO.dibujarDado(grande, x, k % 2, (k % 3) - 1, k % 2 ? -1 : 0);
    if (cv) ESCENARIO.dibujarDado(cv, x, k % 2);
  }, 55);
  setTimeout(() => {
    clearInterval(iv);
    ESCENARIO.dibujarDado(grande, final);
    if (cv) ESCENARIO.dibujarDado(cv, final);
    el.classList.remove("rodando");
    mostrarResultadoTirada(final, det);
    if (alCaer) setTimeout(alCaer, 260);
    setTimeout(() => { if (tiradaN === n) el.hidden = true; }, det.enemigo ? 1100 : 1700);
  }, ms);
}
/* Los dados de daño ruedan un momento y se suman delante de todos. */
function mostrarDano(e) {
  const el = $("#tirada");
  if (!el || reducido || RAPIDO || vista !== "juego") return;
  const fila = el.querySelector(".t-dano");
  const forma = { 4: "d4", 6: "d6", 8: "d8", 10: "d10", 12: "d12" }[e.caras] || "d6";
  if (el.hidden || (e.accion && el.dataset.accion !== e.accion)) {
    el.className = "tirada solo-dano"; el.hidden = false; el.dataset.accion = e.accion || "";
    ["t-calc", "t-veredicto"].forEach(c => { el.querySelector("." + c).textContent = ""; }); el.querySelector(".t-grupo").innerHTML = "";
    el.querySelector(".t-quien").textContent = [e.quien, e.accion].filter(Boolean).join(" · ");
  }
  fila.innerHTML = `<span class="t-dados">${e.dados.map(() => `<i class="dado-mini ${forma}"><b>?</b></i>`).join("")}</span>${e.bono ? `<span class="t-bono">${fmt(e.bono)}</span>` : ""}<span class="t-total">= <b>…</b></span>`;
  fila.className = "t-dano t-" + (e.color || "fisica") + (e.crit ? " crit" : "");
  const caras = [...fila.querySelectorAll(".dado-mini b")];
  let k = 0;
  const iv = setInterval(() => { k++; caras.forEach(c => { c.textContent = d(e.caras); }); if (k % 2) sonar("dado"); }, 50);
  const n = ++tiradaN;
  setTimeout(() => {
    clearInterval(iv);
    const tot = fila.querySelector(".t-total b");
    if (tiradaN !== n || !tot) return;
    caras.forEach((c, i) => { c.textContent = e.dados[i]; c.parentNode.classList.add("quieto"); });
    tot.textContent = `${e.total} de daño`;
    fila.classList.add("listo");
    setTimeout(() => { if (tiradaN === n) el.hidden = true; }, 1300);
  }, 380);
}
let tiradaEnCurso = false;
function tirarDado(final, caras, cb, det) {
  const cv = $("#dado");
  ocupado = true; document.body.classList.add("ocupado"); tiradaEnCurso = true;
  mostrarTirada.det = det ? Object.assign({ n: final }, det) : null;
  const terminar = () => {
    if (cv) ESCENARIO.dibujarDado(cv, final);
    tiradaEnCurso = false;
    if (!resolviendo) { ocupado = false; document.body.classList.remove("ocupado"); }
    cb();
  };
  if (!reducido && !RAPIDO && det && vista === "juego" && $("#tirada")) return animarTirada(final, det, Math.round(760 / VEL), terminar);
  if (reducido || RAPIDO || !cv || cv.offsetParent === null) return terminar();
  let k = 0;
  const iv = setInterval(() => { k++; if (k % 2) sonar("dado"); ESCENARIO.dibujarDado(cv, d(caras), k % 2, (k % 3) - 1, k % 2 ? -1 : 0); }, 70);
  setTimeout(() => { clearInterval(iv); terminar(); }, 450);
}
function mostrarTirada(texto, ok, enPartida = true) {
  const info = $("#dado-info");
  info.textContent = texto;
  info.className = ok === true ? "ok" : ok === false ? "ko" : "";
  if (enPartida && S) {
    const seq = ((S.dado && S.dado.seq) || 0) + 1;
    S.dado = { seq, n: mostrarTirada.ultimo || 20, caras: 20, texto, ok, det: mostrarTirada.det || null };
    mostrarTirada.det = null;
    dadoVisto = seq;
  }
}
function tiradaD20(p, sinTrebol) {
  let r = d(20), nota = "";
  /* Dado trucado (tienda): la próxima tirada es un 20 natural. */
  if (S && S.dadoTrucado) { S.dadoTrucado = false; r = 20; nota = " (¡dado trucado!)"; mostrarTirada.ultimo = r; return { r, nota }; }
  if (r === 1 && p.raza === "mediano") { const r2 = d(20); nota = ` (afortunado: ${r2})`; r = r2; }
  if (!sinTrebol) { const t = usarTrebol(r); if (t) { nota += t.nota; r = t.r; } }
  mostrarTirada.ultimo = r;
  return { r, nota };
}
/* Trébol de cuatro hojas: con 5 o menos se gasta y se repite la tirada (se queda la mejor). */
function usarTrebol(r) {
  if (!S || r > 5 || !(S.zurron.trebol > 0)) return null;
  S.zurron.trebol--;
  const r2 = d(20);
  return { r: Math.max(r, r2), nota: ` (trébol: ${r} → ${r2})` };
}
function usarOlivo() { if (S.olivoActivo && S.zurron.bendicion > 0) { S.zurron.bendicion--; S.olivoActivo = false; return 2; } return 0; }
function lineaTirada(quien, accion, r, mod, bono, total, contra, crit) {
  let t = `${quien} ${accion}: ${r} ${fmt(mod)}${bono ? " " + fmt(bono) : ""} = ${total} vs ${contra}`;
  if (crit) t += " · ¡crítico!";
  else if (r === 1) t += " · ¡pifia!";
  return t;
}

/* ---------- Mapa de caminos ---------- */
/* El mapa de cada acto: rutas con nombre (rutas.js) o, si un acto no las trae, la rejilla clásica. */
function generarMapa() {
  const todas = rutasActo();
  const m = todas.length >= 2 ? generarMapaRutas(todas) : generarMapaClasico();
  colocarTrama(m);
  return m;
}
function generarMapaClasico() {
  const lugaresUsados = new Set();
  /* 6 filas de caminos entre la salida y el jefe, de 2 a 4 nodos cada una. */
  const filas = [[{ tipo: "inicio", sig: [] }]];
  let elites = 0;
  for (let f = 1; f <= 6; f++) {
    const r = Math.random();
    const n = f === 1 ? 3 : f === 6 ? 2 + (r < 0.5 ? 1 : 0) : r < 0.25 ? 2 : r < 0.7 ? 3 : 4;
    const fila = [];
    for (let i = 0; i < n; i++) fila.push({ tipo: f === 1 || Math.random() < 0.5 ? "combate" : "evento", sig: [] });
    const libres = () => fila.filter(x => x.tipo === "combate" || x.tipo === "evento");
    if (f === 2 || (f === 5 && Math.random() < 0.5)) azarDe(libres()).tipo = "tesoro";
    if (f === 3) azarDe(libres()).tipo = "tienda";
    /* Un segundo mercader a veces, ya cerca del jefe (siempre se ven en el mapa). */
    if (f === 5 && n >= 3 && Math.random() < 0.45) azarDe(libres()).tipo = "tienda";
    if (augurio("cofres") && f >= 2 && f <= 5 && Math.random() < 0.5 && libres().length) azarDe(libres()).tipo = "tesoro";
    if (f === 4 && Math.random() < 0.6) azarDe(libres()).tipo = "altar";
    if (f >= 3 && f <= 5 && elites < 2 && Math.random() < 0.45 && libres().length) { azarDe(libres()).tipo = "elite"; elites++; }
    if (f >= 2 && f <= 5) libres().forEach(x => { if (Math.random() < 0.18) x.tipo = "misterio"; });
    if (f >= 2 && f <= 5) [["forja", 0.22], ["santuario", 0.2], ["ruinas", 0.24]].forEach(([t, pr]) => { if (Math.random() < pr && libres().length > 1) azarDe(libres()).tipo = t; });
    if (f === 6) fila[Math.floor(Math.random() * n)].tipo = "hoguera";
    fila.forEach(x => { if (Math.random() < 0.32) x.rasgo = azarDe(Object.keys(RASGOS)); });
    const usadas = new Set();
    fila.forEach(x => { for (let k = 0; k < 6; k++) { x.pista = pistaDe(x.tipo); if (!usadas.has(x.pista)) break; } usadas.add(x.pista); });
    /* Cada camino lleva a un lugar con nombre del acto, distinto en la misma fila y a ser posible sin repetir. */
    const LUG = lugaresActo();
    if (LUG.length) fila.forEach(x => {
      const enFila = new Set(fila.map(y => y.lugar).filter(Boolean));
      const valen = LUG.filter(l => !enFila.has(l.id) && (!l.tipos || l.tipos.includes(x.tipo)));
      const nuevos = valen.filter(l => !lugaresUsados.has(l.id));
      const l = azarDe(nuevos.length ? nuevos : valen.length ? valen : LUG.filter(l2 => !enFila.has(l2.id)));
      if (!l) return;
      x.lugar = l.id; lugaresUsados.add(l.id);
      if (l.pistas && l.pistas.length && Math.random() < 0.85) x.pista = azarDe(l.pistas);
    });
    /* Clima de cada camino (solo se nota al aire libre). */
    fila.forEach(x => { const r = Math.random(); x.clima = r < 0.14 ? "lluvia" : r < 0.22 ? "tormenta" : r < 0.3 ? "niebla" : null; });
    filas.push(fila);
  }
  filas.push([{ tipo: "jefe", sig: [] }]);
  for (let f = 0; f < filas.length - 1; f++) {
    const a = filas[f], b = filas[f + 1];
    a.forEach((nodo, i) => {
      const centro = a.length === 1 ? (b.length - 1) / 2 : (i * (b.length - 1)) / (a.length - 1);
      nodo.sig = b.map((_, j) => j).filter(j => Math.abs(j - centro) <= 1);
    });
    b.forEach((_, j) => { if (!a.some(x => x.sig.includes(j))) a[Math.min(a.length - 1, Math.round((j * (a.length - 1)) / Math.max(1, b.length - 1)))].sig.push(j); });
  }
  filas[0][0].hecho = true;
  /* Cada camino tiene su paisaje: se ve al elegirlo y es donde ocurre lo que haya. */
  const A = ACTOS[Math.max(0, S ? S.acto : 0)];
  filas.forEach((fila, f) => {
    const fs = A.fondos.slice().sort(() => Math.random() - 0.5);
    fila.forEach((x, j) => { const l = lugarDe(x); x.fondo = x.tipo === "jefe" ? A.fondoJefe : l && l.fondo ? l.fondo : fs[j % fs.length]; });
  });
  return { filas, fila: 0, col: 0 };
}
/* ---------- Rutas (rutas.js): tres rutas con nombre por acto que se cruzan en algunos tramos ----------
   Cada casilla lleva ruta (carril), lugar, y si es pelea, el enemigo ya decidido: así las pistas dicen la verdad.
   S.mundo = { rep: {faccion: n}, aliados: [], salvados: [], perdidos: [], limpias: ["acto:ruta"], pendientes: [{acto, escena}] } */
const rutasActo = () => ((D.RUTAS || {})[Math.max(0, S ? S.acto : 0)] || []);
const rutaDe = n => { const r = n && n.ruta !== undefined && S && S.mapa && S.mapa.rutas && S.mapa.rutas[n.ruta]; return r ? rutasActo().find(x => x.id === r.id) || null : null; };
const conArticulo = s => String(s || "").replace(/^(El|La|Los|Las) /, a => a.toLowerCase());
const mayuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const contraer = s => String(s).replace(/\b([Dd]e|[Aa]) el /g, (m, p) => (p.toLowerCase() === "de" ? (p[0] === "D" ? "Del " : "del ") : p[0] === "A" ? "Al " : "al "));
function pesoAzar(pesos) {
  const ks = Object.keys(pesos).filter(k => pesos[k] > 0);
  if (!ks.length) return null;
  let t = ks.reduce((a, k) => a + pesos[k], 0) * Math.random();
  for (const k of ks) { t -= pesos[k]; if (t <= 0) return k; }
  return ks[ks.length - 1];
}
function mundo() {
  if (!S) return null;
  const M = S.mundo = S.mundo || {};
  ["aliados", "salvados", "perdidos", "limpias", "pendientes"].forEach(k => { if (!Array.isArray(M[k])) M[k] = []; });
  /* Partidas de antes de S.reputacion: la reputación vivía en S.mundo.rep. */
  if (!S.reputacion) S.reputacion = Object.assign({}, M.rep || {});
  delete M.rep;
  return M;
}
const repDe = id => (S && S.reputacion && S.reputacion[id]) || 0;
/* Cambia la reputación con una facción (−3…+3). Sirve también desde campanas.js y otras escenas: cambiarReputacion(S, "alba", 1, "Porque…").
   Devuelve el texto del cambio (o "" si no cambia). */
function cambiarReputacion(est, faccion, delta, motivo) {
  const F = D.FACCIONES && D.FACCIONES[faccion];
  if (!est || !F || !delta) return "";
  est.reputacion = est.reputacion || {};
  const antes = est.reputacion[faccion] || 0, ahora = Math.max(-3, Math.min(3, antes + delta));
  est.reputacion[faccion] = ahora;
  if (ahora === antes) return "";
  const txt = `${F.corto}: ${D.FAMA[ahora]}`;
  if (est === S) log(`${motivo ? motivo + " " : ""}${F.nombre}: ${D.FAMA[ahora]} (${ahora > 0 ? "+" : ""}${ahora}).`, delta > 0 ? "ok" : "ko");
  return txt;
}
const rutaLimpia = R => !!R && !!S && !!S.mundo && (S.mundo.limpias || []).includes(`${Math.max(0, S.acto)}:${R.id}`);
const faccionesActo = () => Object.keys(D.FACCIONES || {}).filter(k => D.FACCIONES[k].acto === Math.max(0, S ? S.acto : 0));
const faccionDeEnemigo = (k, R) => {
  const ids = faccionesActo().filter(id => (D.FACCIONES[id].enemigos || []).includes(k));
  return R && R.faccion && ids.includes(R.faccion) ? R.faccion : ids[0] || null;
};
/* Señal honesta de lo que hay en una casilla. */
function pistaHonesta(n, R) {
  if (n.guarida && R && R.guarida) return R.guarida.pista;
  if ((n.tipo === "combate" || n.tipo === "elite") && n.enemigo && D.PISTAS_ENEMIGO && D.PISTAS_ENEMIGO[n.enemigo]) return azarDe(D.PISTAS_ENEMIGO[n.enemigo]);
  const P = D.PISTAS || PISTAS_BASE;
  return azarDe((D.PISTAS_RUTA || {})[n.tipo] || P[n.tipo] || PISTAS_BASE[n.tipo] || ["Un sendero cualquiera"]);
}
/* Tres rutas: siempre la segura y la peligrosa, más una intermedia; el orden de izquierda a derecha, al azar. */
function elegirRutas(todas) {
  const de = p => todas.filter(r => r.peligro === p).sort(() => Math.random() - 0.5);
  const sel = [de(1)[0], de(3)[0]].filter(Boolean);
  const resto = todas.filter(r => !sel.includes(r)).sort(() => Math.random() - 0.5);
  while (sel.length < 3 && resto.length) sel.push(resto.shift());
  return sel.sort(() => Math.random() - 0.5);
}
function enemigoDeRuta(R, lg, evitar) {
  const fauna = (R.fauna || []).filter(k => ENEMIGOS[k]);
  const aqui = lg && lg.enemigos ? fauna.filter(k => lg.enemigos.includes(k)) : [];
  const pool = aqui.length ? aqui : fauna.length ? fauna : ACTOS[Math.max(0, S.acto)].enemigos;
  const sin = pool.filter(k => k !== evitar);
  return azarDe(sin.length ? sin : pool);
}
function generarMapaRutas(todas) {
  const acto = Math.max(0, S.acto), A = ACTOS[acto], LUG = lugaresActo();
  const rutas = elegirRutas(todas), lugar = id => LUG.find(l => l.id === id) || null;
  /* Cruces: tramos tras los que se puede cambiar de ruta (dos, a veces tres). */
  const c1 = 1 + Math.floor(Math.random() * 2), c2 = 3 + Math.floor(Math.random() * 2);
  const cruces = [c1, c2].concat(c2 === 3 && Math.random() < 0.5 ? [5] : []);
  const filaGuarida = 3 + Math.floor(Math.random() * 2);
  const filas = [[{ tipo: "inicio", sig: [], hecho: true }]];
  let tiendas = 0, desvios = 0, elites = 0;
  const tipoPara = (R, lg, f, previos) => {
    const p = Object.assign({}, R.tipos || { combate: 1, evento: 1 });
    if (f === 1) Object.keys(p).forEach(k => { if (!["combate", "evento", "tesoro", "santuario", "misterio"].includes(k)) delete p[k]; });
    if (f < 2 || f > 5 || tiendas >= 2) delete p.tienda;
    if (f < 4) delete p.hoguera;
    /* Lo que el lugar admite (en la taberna no hay monstruos; en el campamento goblin no hay santuario). */
    if (lg && lg.tipos) Object.keys(p).forEach(k => { if (!lg.tipos.includes(k) && !["evento", "misterio"].includes(k)) delete p[k]; });
    previos.forEach(t => { if (t !== "combate" && p[t]) p[t] = Math.max(0, p[t] - 2); });
    return pesoAzar(p) || "evento";
  };
  for (let f = 1; f <= 6; f++) {
    const fila = [];
    rutas.forEach((R, L) => {
      const lid = R.lugares[Math.min(R.lugares.length - 1, Math.floor(((f - 1) * R.lugares.length) / 6))], lg = lugar(lid);
      const previos = filas[f - 1].filter(x => x.ruta === L).map(x => x.tipo);
      const n = { tipo: "evento", sig: [], ruta: L };
      if (lg) n.lugar = lid;
      if (R.guarida && f === filaGuarida) { Object.assign(n, { tipo: "elite", guarida: true, enemigo: R.guarida.enemigo }); if (lugar(R.guarida.lugar)) n.lugar = R.guarida.lugar; elites++; }
      else if (f === 6 && R.peligro === 1) n.tipo = "hoguera";
      else if (R.peligro >= 2 && !R.guarida && (f === 4 || f === 5) && elites < 2 && Math.random() < 0.22 && (!lg || !lg.tipos || lg.tipos.includes("elite") || lg.tipos.includes("combate"))) { n.tipo = "elite"; elites++; }
      else n.tipo = tipoPara(R, lg, f, previos);
      if (n.tipo === "tienda") tiendas++;
      fila.push(n);
      /* Desvío: durante un tramo la ruta se abre en dos (un rodeo con algo que ver). */
      if (f >= 2 && f <= 5 && desvios < 2 && !n.guarida && Math.random() < 0.26) {
        const p = { tesoro: 3, misterio: 2, ruinas: 2, altar: 1, santuario: 1, evento: 1 };
        delete p[n.tipo];
        if (lg && lg.tipos) Object.keys(p).forEach(k => { if (!lg.tipos.includes(k) && k !== "misterio" && k !== "evento") delete p[k]; });
        const t = pesoAzar(p);
        if (t) { fila.push({ tipo: t, sig: [], ruta: L, lugar: n.lugar, desvio: true }); desvios++; }
      }
    });
    filas.push(fila);
  }
  filas.push([{ tipo: "jefe", sig: [] }]);
  /* Siempre hay al menos un mercader en el acto: en la ruta segura, a media marcha. */
  if (!tiendas) { const L = Math.max(0, rutas.findIndex(r => r.peligro === 1)), n = filas[3].find(x => x.ruta === L && !x.desvio && !x.guarida); if (n) n.tipo = "tienda"; }
  /* Conexiones: dentro de la ruta, todo con todo; en los cruces, también con la casilla principal de las rutas vecinas. */
  for (let f = 0; f < filas.length - 1; f++) {
    const a = filas[f], b = filas[f + 1];
    a.forEach(n => {
      if (f === 0 || f === filas.length - 2) { n.sig = b.map((_, j) => j); return; }
      const sig = b.map((x, j) => (x.ruta === n.ruta ? j : -1)).filter(j => j >= 0);
      if (cruces.includes(f)) [n.ruta - 1, n.ruta + 1].forEach(L => { const j = b.findIndex(x => x.ruta === L && !x.desvio); if (j >= 0) sig.push(j); });
      n.sig = [...new Set(sig)].sort((x, y) => x - y).slice(0, 4);
    });
  }
  /* Quien pide ayuda: justo después del primer cruce, para que se pueda acudir desde la ruta vecina. */
  const AX = (D.AUXILIOS || {})[acto];
  if (AX) {
    const f = Math.min(5, c1 + 1);
    let L = rutas.findIndex(r => r.peligro < 3 && r.lugares.includes(AX.lugar));
    if (L < 0) L = Math.max(0, rutas.findIndex(r => r.peligro === 1));
    const n = filas[f].find(x => x.ruta === L && !x.desvio && !x.guarida && x.tipo !== "tienda") || filas[f].find(x => x.ruta === L && !x.guarida);
    if (n) { Object.assign(n, { tipo: "auxilio", auxilio: AX.id, enemigo: AX.enemigo }); if (lugar(AX.lugar)) n.lugar = AX.lugar; }
  }
  /* Favores de las grandes facciones: en la fila tras el último cruce, dos rutas ofrecen el favor de facciones rivales (solo se puede hacer uno). */
  const fF = Math.min(5, c2 + 1), gl = ["gremio", "alba", "circulo"].filter(k => D.FACCIONES && D.FACCIONES[k] && D.FAVORES && D.FAVORES[k]).sort(() => Math.random() - 0.5);
  if (gl.length >= 2) {
    const aptoF = x => x && !x.desvio && !x.guarida && !x.auxilio && !["tienda", "hoguera", "elite"].includes(x.tipo);
    const lanes = rutas.map((_, L) => L).filter(L => aptoF(filas[fF].find(x => x.ruta === L && !x.desvio))).sort(() => Math.random() - 0.5).slice(0, 2);
    if (lanes.length === 2) lanes.forEach((L, k) => {
      const n = filas[fF].find(x => x.ruta === L && !x.desvio), fa = gl[k], rv = gl[1 - k];
      Object.assign(n, { tipo: "favor", favor: fa, rival: rv, favorI: Math.floor(Math.random() * D.FAVORES[fa].length) });
      delete n.enemigo;
    });
  }
  /* Secretos: casillas que no salen en el mapa hasta que alguien os habla de ellas (dos ciertas y una que es mentira). */
  if (D.SECRETOS) {
    const ids = Object.keys(D.SECRETOS).sort(() => Math.random() - 0.5), usadas = [];
    for (let k = 0; k < 3; k++) {
      const op = [];
      for (let f = 2; f <= 5; f++) rutas.forEach((_, L) => {
        if (usadas.some(u => u.f === f || u.L === L && Math.abs(u.f - f) < 2)) return;
        const fuentes = filas[f - 1].filter(x => x.ruta === L), base = filas[f].find(x => x.ruta === L && !x.desvio);
        if (base && fuentes.length && fuentes.every(x => x.sig.length < 4)) op.push({ f, L, base, fuentes });
      });
      if (!op.length) break;
      const { f, L, base, fuentes } = azarDe(op), fila = filas[f];
      let pos = 0;
      fila.forEach((x, i) => { if (x.ruta <= L) pos = i + 1; });
      /* Ermitaños y sendas de cazadores, al aire libre; bajo tierra, contrabandistas y alijos. */
      const lgB = lugar(base.lugar), fuera = !lgB || !lgB.fondo || (D.AIRE_LIBRE || []).includes(lgB.fondo);
      const okIds = ids.filter(id => fuera || !["ermitano", "senda"].includes(id)), sid = okIds.find(id => !usadas.some(u => u.id === id)) || azarDe(okIds.length ? okIds : ids);
      fila.splice(pos, 0, { tipo: "secreto", secreto: sid, oculto: true, falso: k === 2, ruta: L, lugar: base.lugar, sig: base.sig.slice() });
      filas[f - 1].forEach(x => { x.sig = x.sig.map(j => (j >= pos ? j + 1 : j)); if (x.sigOculta) x.sigOculta = x.sigOculta.map(j => (j >= pos ? j + 1 : j)); });
      fuentes.forEach(x => { x.sigOculta = (x.sigOculta || []).concat(pos); });
      usadas.push({ f, L, id: sid });
    }
  }
  /* Enemigos, pistas honestas, rasgos, clima, paisaje y lo que cuesta en comida cada tramo. */
  const largos = { 0: [], 1: [3], 2: [2, 5] };
  filas.forEach((fila, f) => fila.forEach(n => {
    if (n.ruta === undefined) { n.fondo = n.tipo === "jefe" ? A.fondoJefe : A.fondos[0]; return; }
    const R = rutas[n.ruta], lg = lugar(n.lugar), previo = (filas[f - 1] || []).find(x => x.ruta === n.ruta && x.enemigo);
    /* Las élites sueltas son la bestia emblema de la ruta (la primera de su fauna). */
    if ((n.tipo === "combate" || n.tipo === "elite") && !n.enemigo) n.enemigo = enemigoDeRuta(n.tipo === "elite" ? Object.assign({}, R, { fauna: R.fauna.slice(0, 1) }) : R, n.tipo === "elite" ? null : lg, previo && previo.enemigo);
    /* De noche, por la misma ruta rondan otros. */
    if (n.tipo === "combate" && !n.guarida && D.NOCHE) { const nk = (D.NOCHE[acto] || []).filter(k => ENEMIGOS[k] && k !== n.enemigo); if (nk.length && Math.random() < 0.7) n.enemigoNoche = azarDe(nk); }
    if ((largos[R.largo] || []).includes(f)) n.comida = 1;
    if (Math.random() < 0.3 && R.rasgos && !["tienda", "hoguera", "elite", "auxilio"].includes(n.tipo)) {
      const r = azarDe(R.rasgos);
      if (RASGOS[r] && !["secreto", "favor"].includes(n.tipo) && (!["trampas", "emboscada"].includes(r) || ["combate", "evento", "tesoro", "misterio", "ruinas"].includes(n.tipo))) n.rasgo = r;
    }
    n.pista = n.tipo === "auxilio" ? AX.pista : n.tipo === "secreto" ? (D.SECRETOS[n.secreto] || {}).pista || "" : n.tipo === "favor" ? `${D.FACCIONES[n.favor].nombre} os pide un favor` : pistaHonesta(n, R);
    /* Única fuente de engaño: quien prepara una emboscada borra sus huellas (un pícaro o un explorador lo notan). */
    if (n.rasgo === "emboscada") { n.pistaReal = n.pista; n.pista = azarDe((D.PISTAS || PISTAS_BASE).engano || PISTAS_BASE.engano); }
    n.fondo = lg && lg.fondo ? lg.fondo : A.fondos[(f + n.ruta) % A.fondos.length];
    if ((D.AIRE_LIBRE || []).includes(n.fondo)) { const r = Math.random(); n.clima = r < 0.12 ? "lluvia" : r < 0.18 ? "tormenta" : r < 0.27 ? "niebla" : null; }
  }));
  const resumen = rutas.map(R => ({ id: R.id, nombre: R.nombre, lema: R.lema, gentes: R.gentes, peligro: R.peligro, botin: R.botin, largo: R.largo, faccion: R.faccion || null }));
  return { filas, fila: 0, col: 0, rutas: resumen, cruces };
}
/* Trama de la campaña (campanas.js): CAMPANAS.nodosTrama(S, acto) → [{ id, titulo, pista, ruta?, fila?, obligatorio? }].
   Se coloca al generar el mapa o, si la trama aún no está elegida (Acto I), al volver al mapa. */
function colocarTrama(m) {
  if (!m || m.trama || !S || typeof CAMPANAS === "undefined" || typeof CAMPANAS.nodosTrama !== "function") return;
  if (S.acto === 0 && !(S.campana && S.campana.elegida)) return;
  m.trama = true;
  let lista = [];
  try { lista = CAMPANAS.nodosTrama(S, Math.max(0, S.acto)) || []; } catch (e) { lista = []; }
  const nr = (m.rutas || []).length;
  lista.forEach(t => {
    if (!t || !t.id) return;
    const min = Math.max(1, (m.fila || 0) + 1), max = m.filas.length - 2;
    if (min > max) return;
    const f = Math.max(min, Math.min(max, Number.isFinite(+t.fila) && t.fila !== null && t.fila !== undefined ? +t.fila : min + Math.floor(Math.random() * (max - min + 1))));
    let L = -1;
    if (nr) {
      if (typeof t.ruta === "number") L = Math.max(0, Math.min(nr - 1, t.ruta));
      else if (typeof t.ruta === "string" && t.ruta) { const q = t.ruta.toLowerCase(); L = m.rutas.findIndex(r => r.id === t.ruta || r.nombre.toLowerCase().includes(q)); }
      if (L < 0) L = Math.floor(Math.random() * nr);
    }
    const fila = m.filas[f], aptas = n => !n.trama && !n.guarida && !n.auxilio && !n.oculto && n.tipo !== "tienda";
    const destinos = t.obligatorio ? fila.filter(n => !n.trama && !n.oculto) : [fila.find(n => (L < 0 || n.ruta === L) && !n.desvio && aptas(n)) || fila.find(n => (L < 0 || n.ruta === L) && !n.trama && !n.oculto) || fila.find(aptas)].filter(Boolean);
    destinos.forEach(n => {
      Object.assign(n, { tipo: "trama", trama: t.id, titulo: t.titulo || "La trama", pista: t.pista || n.pista || "", revelado: true });
      delete n.rasgo; delete n.enemigo; delete n.pistaReal; delete n.guarida; delete n.auxilio; delete n.comida;
    });
  });
}
/* Quién del grupo lee qué en el cruce: el explorador, el tipo de casilla y quién hay; el pícaro, trampas y emboscadas;
   alguien sabio (SAB 3+), lo que la niebla esconde. */
const vivoDe = (...cl) => S.players.find(p => p.alma > 0 && cl.includes(p.clase));
const sabio = () => S.players.find(p => p.alma > 0 && stat(p, "tem") >= 3);
function reconocer(n) {
  const ex = vivoDe("explorador"), pi = vivoDe("picaro", "explorador"), sa = sabio();
  return { tipo: !!ex || conocido(n), enemigo: !!ex || (n.revelado && !!n.enemigo), trampa: !!pi, niebla: !!sa || !!ex, quien: ex || pi || sa || null };
}
/* Lo que pasa al pisar una casilla de ruta: comida del tramo, quien pedía ayuda y no fue atendido. */
function alPisarRuta(nodo) {
  const m = S.mapa, M = mundo();
  pasarTiempo(1);
  if (nodo.comida) {
    if ((S.zurron.racion || 0) >= nodo.comida) { S.zurron.racion -= nodo.comida; log(`Tramo largo: gastáis ${nodo.comida} ración${nodo.comida > 1 ? "es" : ""} de comida.`, "esc"); }
    else {
      S.players.forEach((p, i) => { if (p.alma > 1) { const d = Math.min(p.alma - 1, Math.ceil(maxAlma(p) * 0.15)); p.alma -= d; fx({ tipo: "numero", objetivo: "h" + i, texto: "-" + d, color: RP.sangre[4] }); } });
      porque("Hambre", "Porque no quedaba comida para un tramo tan largo, el grupo pasa hambre: −15 % PG.", "ko");
    }
  }
  /* Un auxilio en esta fila que no habéis atendido se pierde. */
  m.filas[m.fila].forEach(x => {
    if (!x.auxilio || x === nodo || M.salvados.includes(x.auxilio) || M.perdidos.includes(x.auxilio)) return;
    perderAuxilio(x.auxilio, true);
  });
}
function porque(titulo, texto, tono = "turno") {
  log(texto, tono === "ko" ? "ko" : "esc");
  fx({ tipo: "anuncio", texto: titulo, sub: texto, tono });
}
const auxilioDe = id => { const a = (D.AUXILIOS || {})[Math.max(0, S.acto)]; return a && a.id === id ? a : Object.values(D.AUXILIOS || {}).find(x => x.id === id) || null; };
function perderAuxilio(id, deLejos) {
  const M = mundo(), AX = auxilioDe(id);
  if (!AX || M.perdidos.includes(id) || M.salvados.includes(id)) return;
  M.perdidos.push(id);
  const AL = D.ALIADOS && D.ALIADOS[AX.aliado];
  if (AL && AL.faccion) cambiarReputacion(S, AL.faccion, -2, "Porque no acudisteis:");
  /* El lugar cambia en el mapa: donde estaba, ahora hay humo. */
  if (S.mapa) S.mapa.filas.forEach((fila, f) => fila.forEach(n => { if (f > S.mapa.fila && n.lugar === AX.lugar && !n.hecho && !["secreto", "favor", "trama"].includes(n.tipo)) { n.pista = AX.perdido.pista; n.humo = true; } }));
  M.pendientes.push({ acto: Math.max(0, S.acto), escena: escenaPerdido(AX) });
  porque(AX.titulo, AX.perdido.aviso + (deLejos ? " No acudisteis." : ""), "ko");
}
function escenaPerdido(AX) {
  const a = Math.max(0, S.acto), AL = D.ALIADOS && D.ALIADOS[AX.aliado], fa = AL && AL.faccion;
  const rep = fa ? { [fa]: 1 } : {};
  return { tipo: "prueba", titulo: AX.perdido.titulo, texto: AX.perdido.texto, opciones: [
    { txt: "Compartir vuestra comida (−2 comida)", stat: null, ok: { t: "Comen en silencio. Al terminar, os dan las gracias con la cabeza.", fx: { comida: -2, xp: 3 + a, moral: 1, mundo: { rep } } } },
    { txt: `Darles algo de oro (−${6 + 2 * a} po c/u)`, stat: null, ok: { t: "Cogen el oro sin mirar. No es suficiente, pero es algo.", fx: { oro: -(6 + 2 * a), xp: 2 + a, mundo: { rep } } } },
    { txt: "Seguir de largo", stat: null, ok: { t: "No miráis atrás. Ellos tampoco os miran a vosotros.", fx: { moral: -1 } } }] };
}
function salvarAuxilio(id, out) {
  const M = mundo(), AX = auxilioDe(id);
  if (!AX || M.salvados.includes(id)) return;
  M.salvados.push(id);
  M.perdidos = M.perdidos.filter(x => x !== id);
  const AL = D.ALIADOS && D.ALIADOS[AX.aliado];
  if (!AL) return;
  if (!M.aliados.includes(AX.aliado)) M.aliados.push(AX.aliado);
  if (AL.faccion) { const t = cambiarReputacion(S, AL.faccion, 2); if (t) out.push(t); }
  out.push(`Aliados: ${AL.nombre}`);
  if (AL.regalo) out.push(...aplicarFx(AL.regalo));
  if (AL.eco) M.pendientes.push({ acto: AL.eco.acto, escena: { tipo: "prueba", titulo: AL.eco.titulo, texto: AL.eco.texto, opciones: [{ txt: "Dar las gracias", stat: null, ok: { t: `${AL.nombre} no olvidan. Vosotros tampoco.`, fx: AL.eco.fx } }] } });
  log(`${AL.nombre} os deben una: ${[AL.descuento ? "precio de amigos en la tienda del acto" : "", AL.jefe ? "os ayudarán contra el jefe" : "", AL.revela ? "os contarán qué hay más adelante" : ""].filter(Boolean).join(", ")}.`, "ok");
}
/* Efecto «mundo» de las opciones y victorias: { rep: {faccion: n}, salva, pierde, limpia, revela }. */
function aplicarMundo(w, out) {
  const M = mundo();
  if (w.rep) Object.keys(w.rep).forEach(k => { const t = cambiarReputacion(S, k, w.rep[k]); if (t) out.push(t); });
  if (w.rumor) revelarRumor(w.rumor, out);
  if (w.esperar) { const r = reloj(); pasarTiempo(4 - (r.t % 4)); subirAmenaza(1, "Porque esperasteis al alba"); out.push("Amanece"); }
  if (w.atajo) { const r = reloj(); if (r.amenaza > 0) { r.amenaza--; out.push("Amenaza −1"); } else out.push("Ganáis tiempo"); }
  if (w.salva) salvarAuxilio(w.salva, out);
  if (w.pierde) perderAuxilio(w.pierde, false);
  if (w.limpia) {
    const k = `${Math.max(0, S.acto)}:${w.limpia}`;
    if (!M.limpias.includes(k)) { M.limpias.push(k); out.push("Ruta despejada"); }
  }
  if (w.revela && S.mapa && S.mapa.filas[S.mapa.fila + 1]) { S.mapa.filas[S.mapa.fila + 1].forEach(n => { n.revelado = true; if (n.pistaReal) { n.pista = n.pistaReal; delete n.pistaReal; } }); out.push("Sabéis qué hay más adelante"); }
}
/* Precio en la tienda según la reputación del acto y los aliados. */
function multPrecioMundo() {
  if (!S || !S.mundo || !S.tienda) return 1;
  const fa = faccionesActo().find(k => D.FACCIONES[k].tienda === S.tienda.clave);
  let m = (fa ? 1 - 0.08 * repDe(fa) : 1) * (1 - 0.05 * repDe("gremio")) * (S.mundo.reloj && S.mundo.reloj.carestia && S.mundo.reloj.acto === S.acto ? 1.15 : 1);
  (S.mundo.aliados || []).forEach(a => { const AL = D.ALIADOS[a]; if (AL && AL.descuento && AL.acto === S.acto) m *= 1 - AL.descuento; });
  return Math.max(0.6, Math.min(1.4, m));
}
const verbo = (fa, uno, varios) => (D.FACCIONES[fa] && D.FACCIONES[fa].pl === false ? uno : varios);
function avisoTienda() {
  const m = multPrecioMundo();
  if (Math.abs(m - 1) < 0.01) return;
  const fa = faccionesActo().find(k => D.FACCIONES[k].tienda === S.tienda.clave), rep = fa ? repDe(fa) : 0;
  const AL = (S.mundo.aliados || []).map(a => D.ALIADOS[a]).find(x => x && x.descuento && x.acto === S.acto);
  const AXp = (S.mundo.perdidos || []).map(auxilioDe).find(x => x && D.ALIADOS[x.aliado] && D.ALIADOS[x.aliado].faccion === fa);
  const razon = AL ? `${conArticulo(AL.nombre)} han corrido la voz` : !fa ? "se os ve forasteros" : rep < 0 && AXp ? `no acudisteis cuando os necesitaban («${AXp.titulo}») y ${conArticulo(D.FACCIONES[fa].nombre)} no lo ${verbo(fa, "olvida", "olvidan")}` : rep > 0 ? `${conArticulo(D.FACCIONES[fa].nombre)} os ${verbo(fa, "aprecia", "aprecian")}` : rep < 0 ? `${conArticulo(D.FACCIONES[fa].nombre)} ${verbo(fa, "recela", "recelan")} de vosotros` : repDe("gremio") ? `el Gremio de Ladrones ${repDe("gremio") > 0 ? "os echa una mano" : "os pone trabas"}` : "el enemigo corta los caminos";
  porque(m < 1 ? "Precio de amigos" : "Precios de forastero", `Porque ${razon}: precios ${m < 1 ? "−" : "+"}${Math.round(Math.abs(1 - m) * 100)} %.`, m < 1 ? "cura" : "ko");
}
/* Pelea con encuadre: quién, dónde y por qué; a veces, antes de luchar, se decide cómo. */
function escenaEncuentro(n, R, esElite) {
  const a = Math.max(0, S.acto), L = lugarDe(n), donde = L ? conArticulo(L.nombre) : "el camino";
  /* De noche rondan otros (el reloj del mundo); la guarida es la misma de día y de noche. */
  const nocheK = !n.guarida && esNoche(reloj().t) && n.enemigoNoche && ENEMIGOS[n.enemigoNoche];
  const k = nocheK ? n.enemigoNoche : n.enemigo && ENEMIGOS[n.enemigo] ? n.enemigo : enemigoDeRuta(R, L, S.ultimoEnemigo);
  S.ultimoEnemigo = k;
  const G = n.guarida && R.guarida ? R.guarida : null, fa = faccionDeEnemigo(k, R), F = fa ? D.FACCIONES[fa] : null, rep = fa ? repDe(fa) : 0;
  const nombreRival = G ? G.nombreRival : D.NOMBRES_RIVAL && D.NOMBRES_RIVAL[k] ? azarDe(D.NOMBRES_RIVAL[k]) : null;
  const bot = [0.8, 1, 1.3][Math.max(0, Math.min(2, (R.botin || 2) - 1))];
  const enc = (nocheK ? "Ha caído la noche. " : "") + (G ? G.texto : contraer(azarDe((D.ENCUADRES || {})[k] || ["{Lugar}: algo os cierra el paso."]).replace("{lugar}", donde).replace("{Lugar}", mayuscula(donde))));
  const encC = contraer(enc);
  const vfx = esElite ? { xp: 9 + a * 3, oro: Math.round((15 + a * 5) * bot) } : { xp: 5 + a * 2 + (R.peligro >= 3 ? 1 : 0), oro: Math.round((8 + a * 4) * bot), pocion: Math.random() < 0.35 ? 1 : 0 };
  if (G) vfx.mundo = { limpia: R.id, rep: fa ? { [fa]: -2 } : {} };
  else if (fa) vfx.mundo = { rep: { [fa]: -1 } };
  const titulo = nombreRival || ENEMIGOS[k].nombre;
  const P = { enemigo: k, titulo: esElite && !G ? `Élite: ${titulo}` : titulo, texto: enc, esElite: !!esElite, nombreRival, esbirros: (R.esbirros || []).filter(x => NOMBRE_ESBIRRO[x]),
    victoria: { t: G ? G.despejado : esElite ? "Una victoria difícil. El enemigo guardaba algo valioso." : azarDe(VICTORIAS), fx: vfx } };
  const odio = F && rep <= -2;
  const conDes = Object.assign({}, P, odio ? { desventaja: true } : {});
  const textoE = enc + (odio ? ` <b>Porque ${conArticulo(F.nombre)} os la tienen jurada, os estaban esperando.</b>` : rep >= 1 && F ? ` <b>${F.nombre} ${D.FAMA[rep]}.</b>` : "");
  /* Casi siempre se decide cómo entrar; a veces os caen encima sin aviso. */
  if (!G && !F && Math.random() < 0.3) return Object.assign({ tipo: "combate", fondo: n.fondo }, P, { texto: enc });
  const cdS = 11 + a + (odio ? 2 : 0);
  const ops = [
    { txt: G ? "Asaltar de frente" : "¡A por ellos!", stat: null, ok: { t: odio ? "Os estaban esperando. Toca pelear cuesta arriba." : "Desenvaináis y cargáis.", fx: { pelea: conDes } } },
    { txt: G ? "Infiltrarse de noche" : "Tenderles una emboscada", stat: "tem", cd: cdS, ok: { t: "Les caéis encima antes de que se den cuenta: pierden su primer turno.", fx: { pelea: Object.assign({}, P, { ventaja: true }) } },
      ko: { t: "Os oyen llegar. Ahora son ellos los que golpean primero.", fx: { pelea: Object.assign({}, P, { desventaja: true }) } } }
  ];
  if (!G) {
    ops.push({ txt: "Rodearlos en silencio", stat: "tem", cd: 13 + a + (odio ? 2 : 0), ok: { t: "Pasáis de largo conteniendo la respiración. Sin pelea… y sin botín.", fx: { xp: 3 + a } },
      ko: { t: "Una rama cruje. Os han visto.", fx: { pelea: Object.assign({}, P, { desventaja: true }) } } });
    const ex = vivoDe("explorador", "picaro");
    if (ex) ops.push({ txt: `${ex.nombre} guía al grupo por donde no miran`, clase: [ex.clase], etiqueta: `${CLASES[ex.clase].nombre} · sin tirar`, stat: null, ok: { t: "Ni os huelen. Seguís adelante sin un rasguño.", fx: { xp: 3 + a } } });
    const PR = D.PARLEY && D.PARLEY[k];
    if (PR && (!F || F.parlamento)) {
      const rp = fa ? { [fa]: 1 } : {};
      if (rep >= 1) ops.push({ txt: "Os conocen: pedir paso franco", stat: null, etiqueta: `${F ? F.corto : ""} ${D.FAMA[rep]}`.trim(), ok: { t: PR.ok, fx: { xp: 3 + a, mundo: { revela: 1, rep: rp } } } });
      else ops.push({ txt: PR.txt, stat: "elo", cd: 12 + a + Math.max(0, -rep) * 2, ok: { t: PR.ok, fx: { xp: 4 + a, mundo: { revela: 1, rep: rp } } }, ko: { t: PR.ko, fx: { pelea: conDes } } });
      const gremio = repDe("gremio") >= 2;
      if (PR.peaje && rep > -3) ops.push({ txt: gremio ? `${PR.peaje}: lo paga el Gremio` : `${PR.peaje} (−${6 + 3 * a} po c/u)`, etiqueta: gremio ? "Gremio de Ladrones" : "", stat: null, ok: { t: PR.tPeaje, fx: { oro: gremio ? 0 : -(6 + 3 * a), mundo: { rep: rp } } } });
    }
    /* El Círculo Druida: con su favor, las bestias os dejan pasar. */
    if (["lobo", "osolechuza", "arana", "rata"].includes(k) && repDe("circulo") >= 2) ops.push({ txt: "Calmar a las bestias con la seña del Círculo", etiqueta: "Círculo Druida", stat: null, ok: { t: "Las bestias olfatean la seña del Círculo, bajan las orejas y se apartan.", fx: { xp: 3 + a } } });
  } else {
    const ex = vivoDe("picaro", "explorador");
    if (ex) ops.push({ txt: `${ex.nombre} abre un hueco en la empalizada`, clase: [ex.clase], etiqueta: `${CLASES[ex.clase].nombre} · sin tirar`, stat: null, ok: { t: "Entráis por donde nadie vigila: pierden su primer turno.", fx: { pelea: Object.assign({}, P, { ventaja: true }) } } });
  }
  return { tipo: "prueba", encuentro: true, fondo: n.fondo, pnj: k, titulo: G ? G.titulo : P.titulo, texto: textoE, opciones: ops };
}
/* Alguien pide ayuda: acudir lo salva; pasar de largo tiene consecuencias. */
function escenaAuxilio(n) {
  const AX = auxilioDe(n.auxilio), a = Math.max(0, S.acto);
  if (!AX) return null;
  const P = { enemigo: AX.enemigo, titulo: AX.nombreRival || ENEMIGOS[AX.enemigo].nombre, nombreRival: AX.nombreRival, texto: AX.texto,
    esbirros: ((rutaDe(n) || {}).esbirros || []).filter(x => NOMBRE_ESBIRRO[x]),
    victoria: { t: AX.salvado, fx: { xp: 6 + a * 2, oro: 6 + a * 3, mundo: { salva: AX.id } } } };
  const ops = [
    { txt: AX.defender, stat: null, ok: { t: "No hay tiempo para planes: ¡adelante!", fx: { pelea: P } } },
    { txt: AX.sacar, stat: AX.stat || "tem", cd: 12 + a, ok: { t: AX.salvado, fx: { xp: 5 + a * 2, mundo: { salva: AX.id } } }, ko: { t: "No sale como esperabais: toca pelear, y con desventaja.", fx: { pelea: Object.assign({}, P, { desventaja: true }) } } }
  ];
  const q = AX.clase && vivoDe(...AX.clase);
  if (q) ops.push({ txt: `${q.nombre}: ${AX.txtClase.replace(/^./, x => x.toLowerCase())}`, clase: [q.clase], etiqueta: `${CLASES[q.clase].nombre} · sin tirar`, stat: null, ok: { t: AX.salvado, fx: { xp: 6 + a * 2, mundo: { salva: AX.id } } } });
  ops.push({ txt: "No es asunto vuestro", stat: null, ok: { t: "Dais media vuelta. Los gritos os siguen un buen rato.", fx: { moral: -1, mundo: { pierde: AX.id } } } });
  return { tipo: "prueba", auxilio: true, fondo: n.fondo, pnj: AX.enemigo, titulo: AX.titulo, texto: AX.texto, opciones: ops };
}
/* Una ruta despejada: donde había pelea, ahora hay restos y calma. */
function escenaDespejada(n, R) {
  const a = Math.max(0, S.acto);
  return { tipo: "prueba", fondo: n.fondo, titulo: "Un camino despejado", texto: `Porque acabasteis con ${conArticulo(R.guarida.nombreRival)}: ${R.guarida.despejado.replace(/^./, x => x.toLowerCase())} Queda un puesto de vigilancia abandonado.`,
    opciones: [{ txt: "Registrar el puesto", stat: null, ok: { t: "Alguien se fue con prisa y dejó la bolsa.", fx: { oro: 6 + 3 * a, xp: 2 + a } } },
      { txt: "Aprovechar la calma para curarse", stat: null, ok: { t: "Por una vez, nadie os persigue.", fx: { almaTodos: 4 + a } } }] };
}
/* Lo que el mundo os guardaba para el siguiente suceso: supervivientes, ecos de quien salvasteis. */
function escenaPendiente() {
  const M = S && S.mundo;
  if (!M || !M.pendientes || !M.pendientes.length) return null;
  const i = M.pendientes.findIndex(p => p.acto <= S.acto);
  if (i < 0) return null;
  return JSON.parse(JSON.stringify(M.pendientes.splice(i, 1)[0].escena));
}
/* ---------- Reloj del mundo: cada tramo pasa medio día; acampar o esperar deja que el enemigo avance ----------
   S.mundo.reloj = { acto, t (tramos), amenaza 0-4, hitos: [], carestia, jefeFuerte }. Fases: mañana, tarde, noche, madrugada. */
const FASES_DIA = ["Mañana", "Tarde", "Noche", "Madrugada"];
const esNoche = t => t % 4 >= 2;
const horaDe = t => [0.1, 0.5, 0.95, 0.88][((t % 4) + 4) % 4];
function reloj() {
  const M = mundo(), a = Math.max(0, S.acto);
  if (!M.reloj || M.reloj.acto !== a) M.reloj = { acto: a, t: 0, amenaza: 0, hitos: [] };
  return M.reloj;
}
const villanoActo = () => (typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida && CAMPANAS.jefeDelActo ? CAMPANAS.jefeDelActo(S).nombre : ENEMIGOS[ACTOS[Math.max(0, S.acto)].jefe].nombre);
function pasarTiempo(n) {
  const r = reloj(), antes = esNoche(r.t);
  r.t += n;
  if (!antes && esNoche(r.t)) log("Cae la noche: de noche rondan otros, y las tiendas cierran.", "esc");
  else if (antes && !esNoche(r.t)) log("Amanece.", "esc");
}
/* La amenaza del villano del acto: 2 → cae quien pedía ayuda; 3 → carestía (precios +15 %); 4 → el jefe se prepara. */
function subirAmenaza(n, motivo) {
  if (!S.mapa || !S.mapa.rutas) return;
  const r = reloj(), V = villanoActo();
  r.amenaza = Math.min(4, r.amenaza + n);
  log(`${motivo ? motivo + ", " : ""}${V} avanza (amenaza ${r.amenaza}/4).`, "ko");
  const hito = (k, f) => { if (r.amenaza >= k && !r.hitos.includes(k)) { r.hitos.push(k); f(); } };
  hito(2, () => {
    const AX = (D.AUXILIOS || {})[Math.max(0, S.acto)], M = mundo();
    if (AX && !M.salvados.includes(AX.id) && !M.perdidos.includes(AX.id)) { perderAuxilio(AX.id, false); porque("Demasiado tarde", `Porque os entretuvisteis, los secuaces de ${V} llegaron antes: «${AX.titulo}» ya no tiene remedio.`, "ko"); }
    else { r.carestia = true; porque("Caminos cortados", `Porque os entretuvisteis, los secuaces de ${V} cortan los caminos: precios +15 %.`, "ko"); }
  });
  hito(3, () => { r.carestia = true; porque("Carestía", `Porque ${V} controla los caminos, todo escasea: precios +15 %.`, "ko"); });
  hito(4, () => { r.jefeFuerte = true; porque(`${V} se prepara`, `Porque le habéis dado tiempo, ${V} os esperará más fuerte (+25 % de vida).`, "ko"); });
}
/* ---------- Rumores y secretos: casillas ocultas que aparecen si alguien os habla de ellas ---------- */
function secretosOcultos(incluirFalsos) {
  const m = S.mapa;
  if (!m || !m.rutas) return [];
  const l = [];
  m.filas.forEach((fila, f) => fila.forEach((n, j) => { if (n.oculto && !n.descubierto && f > m.fila && (incluirFalsos || !n.falso)) l.push({ n, f, j }); }));
  return l;
}
function revelarRumor(fuente, out) {
  const dudoso = fuente === "dudoso", pool = secretosOcultos(dudoso);
  if (!pool.length) { out.push("Nada que no supierais"); return; }
  const falsos = pool.filter(x => x.n.falso), x = dudoso && falsos.length && Math.random() < 0.5 ? falsos[0] : azarDe(pool.filter(y => !y.n.falso).length ? pool.filter(y => !y.n.falso) : pool);
  const m = S.mapa, { n, f, j } = x;
  n.descubierto = true; n.revelado = true; n.rumor = dudoso ? "dudoso" : "fiable";
  /* Abre el paso desde las casillas de su ruta en la fila anterior. */
  (m.filas[f - 1] || []).forEach(p => { if ((p.sigOculta || []).includes(j) && !p.sig.includes(j) && p.sig.length < 4) { p.sig.push(j); p.sig.sort((a, b) => a - b); } });
  const SE = D.SECRETOS[n.secreto] || {}, R = m.rutas[n.ruta];
  out.push(`Rumor: ${SE.nombre || "un secreto"}`);
  log(`Rumor${dudoso ? " (fuente dudosa: puede ser mentira)" : ""}: ${SE.nombre || "un secreto"} en ${R ? conArticulo(R.nombre) : "el camino"}, a ${f - m.fila} tramo${f - m.fila > 1 ? "s" : ""}. Ya sale en el mapa.`, "esc");
}
/* En tabernas, aldeas y mercados (y junto a algunas hogueras) se puede pagar por rumores. */
function ofrecerRumores(sc, nd) {
  if (!sc || sc.tipo !== "prueba" || sc.historia || !Array.isArray(sc.opciones) || sc.rumores || !S.mapa || !S.mapa.rutas || !secretosOcultos(true).length) return;
  const L = lugarDe(nd), hoguera = nd && nd.tipo === "hoguera";
  const taberna = L && (["taberna", "aldea", "encrucijada"].includes(L.fondo) || (L.tipos || []).includes("tienda"));
  if (!taberna && !(hoguera && Math.random() < 0.6)) return;
  const a = Math.max(0, S.acto);
  sc.rumores = true;
  const tab = L && L.fondo === "taberna";
  sc.opciones.push({ txt: hoguera ? "Escuchar a un viajero junto al fuego" : tab ? `Invitar a una ronda y escuchar rumores (−${2 + a} po c/u)` : `Pagar a un buhonero por noticias del camino (−${2 + a} po c/u)`, etiqueta: "Rumor fiable", stat: null,
    ok: { t: tab ? "Entre trago y trago, alguien habla de un sitio que no sale en ningún mapa." : "El buhonero baja la voz y os habla de un sitio que no sale en ningún mapa.", fx: { oro: hoguera ? 0 : -(2 + a), mundo: { rumor: "fiable" } } } });
  if (!hoguera) sc.opciones.push({ txt: tab ? "Comprarle un secreto al encapuchado del rincón (−1 po c/u)" : "Comprarle un secreto a un encapuchado que pasaba (−1 po c/u)", etiqueta: "Fuente dudosa", stat: null,
    ok: { t: "Os susurra un secreto con aliento a vino. Quizá sea verdad.", fx: { oro: -1, mundo: { rumor: "dudoso" } } } });
}
function escenaSecreto(n, R) {
  const a = Math.max(0, S.acto), SE = D.SECRETOS[n.secreto] || {};
  if (n.falso) {
    /* El rumor era mentira: os esperaban. */
    const e = escenaEncuentro(Object.assign({}, n, { guarida: false, enemigo: enemigoDeRuta(R, lugarDe(n), null) }), R, false);
    const P = e.tipo === "combate" ? e : e.opciones[0].ok.fx.pelea;
    return { tipo: "prueba", fondo: n.fondo, titulo: "El rumor era mentira", texto: `Ni ${conArticulo(SE.nombre || "el secreto").toLowerCase()} ni nada: el encapuchado os vendió a quien os esperaba aquí.`,
      opciones: [{ txt: "¡A las armas!", stat: null, ok: { t: "Os han tendido una emboscada.", fx: { pelea: Object.assign({}, P, { tipo: undefined, desventaja: true }) } } }] };
  }
  if (n.secreto === "ermitano") return { tipo: "prueba", fondo: n.fondo, pnj: "forastero", titulo: SE.nombre, texto: "Un ermitaño con barba de musgo os invita a sopa de setas. «Pocos encuentran mi choza. Los que lo hacen, la necesitan.»",
    opciones: [{ txt: "Dejar que os cure", stat: null, ok: { t: "Sus emplastos huelen fatal y funcionan de maravilla.", fx: { curaPct: 0.5, pm: 4 } } },
      { txt: "Preguntarle por el camino", stat: null, ok: { t: "Os dibuja en la tierra lo que hay más adelante.", fx: { xp: 3 + a, mundo: { revela: 1 } } } },
      { txt: "Ayudarle con su huerto (Círculo Druida)", stat: null, ok: { t: "El Círculo cuida de los suyos, y él es de los suyos.", fx: { comida: 4, rep: { circulo: 1 } } } }] };
  if (n.secreto === "contrabandistas") return { tipo: "prueba", fondo: n.fondo, pnj: "mercader", titulo: SE.nombre, texto: "Cajas sin sello, barriles sin dueño y una docena de miradas desconfiadas. «¿Quién os ha hablado de este sitio?»",
    opciones: [{ txt: "Comerciar con ellos", stat: null, ok: { t: "Abren las cajas. Nada tiene precio fijo.", fx: { tienda: azarDe(Object.keys(TIENDAS)), rep: { gremio: 1 } } } },
      { txt: "Hacerles un trabajo (Gremio de Ladrones)", stat: "ani", cd: 12 + a, ok: { t: "Cargáis cajas toda la noche. Pagan en oro y en confianza.", fx: { oro: 12 + 4 * a, rep: { gremio: 2, alba: -1 } } }, ko: { t: "Se os cae una caja. De cristal.", fx: { oro: -5 } } },
      { txt: "Denunciarlos a la Orden del Alba", stat: null, ok: { t: "La Orden os da las gracias. El Gremio, no.", fx: { xp: 4 + a, bendicion: 1, rep: { alba: 2, gremio: -2 } } } }] };
  if (n.secreto === "senda") return { tipo: "prueba", fondo: n.fondo, titulo: SE.nombre, texto: "Un sendero de cazadores, escondido entre zarzas, corta por donde nadie mira. Llegaréis antes de lo que el enemigo espera.",
    opciones: [{ txt: "Tomar el atajo", stat: null, ok: { t: "Ganáis un día de marcha.", fx: { xp: 2 + a, mundo: { atajo: 1 } } } }, { txt: "Cazar por el camino", stat: "tem", cd: 12, ok: { t: "Un ciervo. Cena para días.", fx: { comida: 6, mundo: { atajo: 1 } } }, ko: { t: "El ciervo os ve primero.", fx: { mundo: { atajo: 1 } } } }] };
  return null;
}
/* ---------- Favores de las grandes facciones: aceptar uno enfada a la rival ---------- */
function escenaFavor(n) {
  const a = Math.max(0, S.acto), F = D.FACCIONES[n.favor], Rv = D.FACCIONES[n.rival], fav = ((D.FAVORES || {})[n.favor] || [])[n.favorI || 0];
  if (!F || !fav) return null;
  const L = lugarDe(n), donde = L ? conArticulo(L.nombre) : "el camino";
  const escala = fx => { const o = Object.assign({}, fx); if (o.oro > 0) o.oro = Math.round(o.oro * (1 + 0.4 * a)); return o; };
  const rp = Object.assign({ [n.favor]: 2 }, Rv ? { [n.rival]: -1 } : {});
  const T = fav.tirada;
  return { tipo: "prueba", fondo: n.fondo, titulo: `${fav.titulo} · ${F.corto}`, texto: `${contraer(fav.texto.replace("{lugar}", donde))} <b>${F.nombre}: ${F.efecto}</b>${Rv ? ` <b>${Rv.nombre} no lo verá con buenos ojos.</b>` : ""}`,
    opciones: [{ txt: fav.aceptar, etiqueta: `${F.corto} +2${Rv ? ` · ${Rv.corto} −1` : ""}`, stat: null, ok: { t: fav.tAceptar, fx: Object.assign(escala(fav.premio), { rep: rp, xp: (fav.premio.xp || 0) + 2 + a }) } },
      { txt: T.txt, stat: T.stat, cd: T.cd + a, ok: { t: T.ok, fx: Object.assign(escala(T.fx), { rep: rp }) }, ko: { t: T.ko, fx: Object.assign(escala(T.kfx || {}), { rep: { [n.favor]: 1 } }) } },
      { txt: "Rechazar el favor", stat: null, ok: { t: "«Vosotros os lo perdéis.»", fx: {} } }] };
}
/* Pistas de los caminos: describen lo que se intuye, no lo que hay (y a veces engañan). */
const PISTAS_BASE = {
  combate: ["Huellas recientes y ramas rotas", "Se oyen gruñidos a lo lejos", "Huele a sangre seca"], elite: ["Huesos apilados junto al camino", "Algo enorme ha dormido aquí"],
  evento: ["Una luz entre los árboles", "Voces que cantan bajito"], tesoro: ["Algo brilla entre el barro", "Un camino que nadie ha pisado"],
  tienda: ["Huele a pan y a forja", "Se oye regatear"], hoguera: ["Un claro resguardado del viento", "Humo de una lumbre tranquila"],
  altar: ["Un frío que no es del viento", "Piedras con runas rotas"], misterio: ["Niebla espesa y silencio", "El camino se pierde de vista"],
  forja: ["Se oye un martillo a lo lejos", "Huele a carbón y a hierro", "Una columna de humo negro"], santuario: ["Flores frescas junto al camino", "Una campana suena sola", "Luz dorada entre los árboles"],
  ruinas: ["Piedras talladas entre la maleza", "Runas que brillan en la oscuridad", "Un arco caído sin muro"],
  engano: ["Un sendero como cualquier otro", "Pisadas que van y vienen", "El viento cambia de dirección"]
};
function pistaDe(tipo) {
  if (tipo === "jefe" || tipo === "inicio") return "";
  const P = D.PISTAS || PISTAS_BASE, lista = Math.random() < 0.18 ? P.engano || PISTAS_BASE.engano : P[tipo] || PISTAS_BASE[tipo] || PISTAS_BASE.engano;
  return azarDe(lista);
}
/* Caminos que se ven en el mapa sin haberlos pisado: tiendas, élites y hogueras siempre;
   lo demás con la brújula, el mapa del tesoro o la linterna. */
const conocido = n => !!n && (n.hecho || n.revelado || n.tipo === "jefe" || ["tienda", "elite", "hoguera", "trama", "auxilio", "favor", "secreto", "mazmorra"].includes(n.tipo) || !!(S && S.mapa && S.mapa.revelado) || reliquia("linterna"));
const NOMBRE_NODO = { combate: "Combate", elite: "Élite", evento: "Suceso", misterio: "Misterio", altar: "Altar maldito", tesoro: "Cofre", tienda: "Tienda", hoguera: "Hoguera", jefe: "Jefe", inicio: "Salida", forja: "Forja", santuario: "Santuario", ruinas: "Ruinas", trama: "Trama", auxilio: "¡Auxilio!", favor: "Favor", secreto: "Secreto", mazmorra: "Mazmorra", compa: "Compañía" };
/* Rasgos de los caminos: se ven en la tarjeta y pasan algo al llegar. */
const RASGOS = {
  trampas: { nombre: "Trampas", desc: "El suelo esconde cepos" },
  hierbas: { nombre: "Hierbas", desc: "Crecen hierbas medicinales" },
  monedas: { nombre: "Monedas", desc: "Un rastro de monedas perdidas" },
  bendito: { nombre: "Tierra bendita", desc: "El aire huele a limpio" },
  provisiones: { nombre: "Campamento", desc: "Un campamento abandonado" },
  emboscada: { nombre: "Emboscada", desc: "Algo os vigila" }
};
const hayClase = (...cl) => S.players.find(p => p.alma > 0 && cl.includes(p.clase));
/* Al pisar un camino con rasgo: según quién vaya en el grupo, sale mejor o peor. */
function aplicarRasgo(n) {
  const R_ = RASGOS[n.rasgo];
  if (!R_) return;
  const a = Math.max(0, S.acto);
  let t = "";
  if (n.rasgo === "trampas") {
    const q = hayClase("picaro", "explorador");
    if (q) { S.players.forEach(p => { p.oro += 6; }); t = `${q.nombre} (${CLASES[q.clase].nombre.toLowerCase()}) desarma los cepos y vende las piezas: +6 po c/u.`; }
    else { S.players.forEach((p, i) => { if (p.alma > 0) { const d = Math.min(p.alma - 1, 2 + a + Math.floor(Math.random() * 3)); p.alma -= d; fx({ tipo: "numero", objetivo: "h" + i, texto: "-" + d, color: RP.sangre[4] }); } }); t = "¡Cepos! Nadie los ha visto venir: el grupo pierde PG."; }
  }
  if (n.rasgo === "hierbas") { const q = hayClase("clerigo", "explorador"), k = q ? 2 : 1; S.zurron.pocion += k; t = `${q ? `${q.nombre} sabe qué recoger: ` : "Recogéis hierbas: "}+${k} poción${k > 1 ? "es" : ""}.`; }
  if (n.rasgo === "monedas") { const q = hayClase("picaro"), k = (5 + Math.floor(Math.random() * 6)) * (q ? 2 : 1); S.players.forEach(p => { p.oro += k; }); t = `${q ? `${q.nombre} olfatea más bolsas: ` : ""}+${k} po c/u.`; }
  if (n.rasgo === "bendito") { S.players.forEach(p => { if (p.alma > 0) { curar(p, Math.ceil(maxAlma(p) * 0.25)); Object.keys(p.est || {}).forEach(k => { if (!BUENOS.includes(k)) delete p.est[k]; }); } }); t = "La tierra bendita os cura un poco y limpia los males."; }
  if (n.rasgo === "provisiones") { S.zurron.racion = (S.zurron.racion || 0) + 1; t = "Entre los restos del campamento: +1 ración."; }
  if (n.rasgo === "emboscada") {
    const q = hayClase("explorador", "guerrero");
    if (q) { t = `${q.nombre} ve la emboscada venir y la deshace: +${5 + a} PX.`; log(t, "ok"); fx({ tipo: "anuncio", texto: R_.nombre, sub: t, tono: "turno" }); ganarXp(5 + a); return; }
    const i = vivos()[Math.floor(Math.random() * vivos().length)], p = S.players[i];
    if (p) { const d = Math.min(p.alma - 1, 3 + a * 2); p.alma -= d; t = `¡Emboscada! Una flecha alcanza a ${p.nombre}: −${d} PG.`; }
  }
  log(`${R_.nombre}: ${t}`, "esc");
  fx({ tipo: "anuncio", texto: R_.nombre, sub: t, tono: n.rasgo === "trampas" || n.rasgo === "emboscada" ? "ko" : "cura" });
}
/* Afinidad de clase con cada característica: en los sucesos, quien la tiene puede resolver sin tirar. */
const AFINIDAD = { ani: ["guerrero", "barbaro", "picaro"], raz: ["mago", "picaro"], elo: ["bardo", "brujo"], tem: ["clerigo", "explorador"] };
function opcionDeClase(sc) {
  if (!sc || !sc.opciones || sc.opciones.some(o => o.clase) || Math.random() < 0.3) return sc;
  for (const op of sc.opciones) {
    if (!op.stat || !AFINIDAD[op.stat]) continue;
    const q = S.players.find(p => p.alma > 0 && AFINIDAD[op.stat].includes(p.clase));
    if (!q) continue;
    sc.opciones.push(Object.assign({}, JSON.parse(JSON.stringify(op)), { stat: null, clase: q.clase, etiqueta: `${CLASES[q.clase].nombre} · sin tirar`, txt: `${q.nombre}: ${op.txt.replace(/^./, x => x.toLowerCase())}` }));
    break;
  }
  return sc;
}
const VICTORIAS = ["Cae el último golpe. El camino queda libre.", "Recogéis el botín y seguís adelante.", "Victoria. Os curáis las heridas como podéis.", "El enemigo cae. Hay monedas entre los restos."];
const VICTORIAS_JEFE = [
  "El trol cae al barranco. Al otro lado del puente empieza la mazmorra.",
  "Malakar se deshace en polvo y rompéis su filacteria. Un pasadizo sube hacia un castillo.",
  "Lord Varkhul arde al primer rayo de sol. El paso hacia el Pico Cenizo está abierto.",
  "Ignárax cae sobre su tesoro con un rugido que hace temblar la montaña. El dragón ha muerto.",
  "El ojo de Nhazgul se apaga como una estrella vieja. El vacío se cierra y, por primera vez en mil años, Valdren duerme tranquila."
];

function crearEscena(tipo) {
  /* [MAZMORRA] y [COMPAÑEROS]: escenas propias (mazmorra.js y companeros.js). */
  if (tipo === "mazmorra" && typeof MAZMORRA !== "undefined") return MAZMORRA.escena(S);
  if (tipo === "compa" && typeof COMPANEROS_X !== "undefined") return COMPANEROS_X.escena(S);
  const A = ACTOS[S.acto];
  const nd = nodoActual(), R = rutaDe(nd);
  /* Trama de la campaña (campanas.js); si no hay escena, es un suceso. */
  if (tipo === "trama") {
    const e = typeof CAMPANAS !== "undefined" && typeof CAMPANAS.escenaTrama === "function" && CAMPANAS.escenaTrama(S, nd);
    if (e) return Object.assign({ fondo: (nd && nd.fondo) || azarDe(A.fondos) }, e);
    tipo = "evento";
  }
  if (tipo === "auxilio") { const e = nd && escenaAuxilio(nd); if (e) return e; tipo = "evento"; }
  if (tipo === "favor") { const e = nd && escenaFavor(nd); if (e) return e; tipo = "evento"; }
  if (tipo === "secreto") {
    const e = nd && escenaSecreto(nd, R);
    if (e) return e;
    if (nd && nd.secreto === "escondite") return { tipo: "tesoro", fondo: nd.fondo || azarDe(A.fondos), titulo: "El escondite olvidado", texto: "Bajo una piedra marcada con una cruz, justo donde decía el rumor, asoma la tapa de un cofre." };
    tipo = "evento";
  }
  /* De noche las tiendas cierran: o llamáis a la puerta, o esperáis al alba (y el enemigo avanza). */
  if (tipo === "tienda" && R && esNoche(reloj().t) && !(nd && nd.abierta)) {
    if (nd) nd.abierta = true;
    const T = TIENDAS[A.tienda], aa = Math.max(0, S.acto);
    return { tipo: "prueba", fondo: (nd && nd.fondo) || azarDe(A.fondos), pnj: T.pnj, titulo: `${T.nombre} · cerrado`, texto: "Es de noche y la contraventana está echada. Dentro se oye roncar.",
      opciones: [{ txt: "Llamar a la puerta con buenas palabras", stat: "elo", cd: 11 + aa, ok: { t: "«Está bien, está bien… pasad, pero no hagáis ruido.»", fx: { tienda: A.tienda } }, ko: { t: "«¡Volved de día!» Una bacinilla vuela por la ventana.", fx: {} } },
        { txt: "Esperar al alba", etiqueta: "Amenaza +1", stat: null, ok: { t: "Dormís al raso junto a la puerta. Amanece, y la tienda abre.", fx: { almaTodos: 2, tienda: A.tienda, mundo: { esperar: 1 } } } },
        { txt: "Seguir camino", stat: null, ok: { t: "Ya compraréis en otro sitio.", fx: {} } }] };
  }
  if (tipo === "misterio") {
    const r = Math.random();
    tipo = r < 0.35 ? "combate" : r < 0.75 ? "evento" : "tesoro";
    log(`El misterio resulta ser: ${NOMBRE_NODO[tipo].toLowerCase()}.`, "esc");
  }
  const deClase = ops => ops.filter(o => !o.clase || hayClase(...o.clase)).map(o => (o.clase ? Object.assign(o, { etiqueta: o.clase.map(k => CLASES[k].nombre).join(" / ") }) : o));
  if (tipo === "forja") return { tipo: "prueba", fondo: azarDe(A.fondos), pnj: "herrero", titulo: "La forja del camino",
    texto: "Un enano ha montado un yunque junto al sendero. El fuego ruge y el martillo espera.",
    opciones: deClase([
      { txt: "Afilar todas las armas (−10 po c/u)", stat: null, ok: { t: "Thrain trabaja hasta el alba. Vuestras armas cortan mejor (+1 al daño).", fx: { oro: -10, mejora: 1 } } },
      { txt: "Forjar con tus propias manos", clase: ["guerrero", "barbaro"], stat: null, ok: { t: "Golpe a golpe, el acero canta. +2 al daño de todas las armas.", fx: { mejora: 2, xp: 3 } } },
      { txt: "Ajustar las armaduras", clase: ["guerrero", "clerigo"], stat: null, ok: { t: "Correas nuevas y remaches: +3 PG máximos al grupo.", fx: { maxTodos: 3 } } },
      { txt: "Vender chatarra", stat: null, ok: { t: "El enano paga bien por el hierro viejo.", fx: { oro: 8 } } }]) };
  if (tipo === "santuario") return { tipo: "prueba", fondo: azarDe(A.fondos), titulo: "Un santuario de Solara",
    texto: "Una estatua de la diosa del sol, cubierta de flores frescas. Alguien la cuida todavía.",
    opciones: deClase([
      { txt: "Rezar en silencio", stat: null, ok: { t: "Una calma cálida os llena. Recuperáis el maná.", fx: { pm: 99, almaTodos: 4 } } },
      { txt: "Oficiar un rito", clase: ["clerigo"], stat: null, ok: { t: "La estatua brilla. Solara os bendice.", fx: { curarTodo: 1, pm: 99, bendicion: 2 } } },
      { txt: "Cantar un himno", clase: ["bardo"], stat: null, ok: { t: "Los pájaros callan para escucharos.", fx: { pm: 99, almaTodos: 6, xp: 3 } } },
      { txt: "Dejar una ofrenda (−15 po c/u)", stat: null, ok: { t: "La diosa acepta. Os sentís más fuertes.", fx: { oro: -15, maxTodos: 3, pm: 99 } } }].concat(R && repDe("alba") >= 1 ? [{ txt: "Pedir la bendición de la Orden del Alba", etiqueta: "Alba", stat: null, ok: { t: "Porque la Orden os aprecia, la custodia del santuario os unge con aceite santo.", fx: { bendicion: 1, curaPct: 0.3, pm: 99 } } }] : [])) };
  if (tipo === "ruinas") return { tipo: "prueba", fondo: azarDe(A.fondos), titulo: "Ruinas con runas",
    texto: "Columnas caídas y un arco cubierto de runas que aún brillan. Aquí se enseñó algo, hace siglos.",
    opciones: deClase([
      { txt: "Descifrar las runas", stat: "raz", cd: 14, ok: { t: "Las runas se ordenan en tu cabeza: aprendes algo nuevo.", fx: { talento: 1, xp: 4 } }, ko: { t: "Las runas se defienden con un fogonazo.", fx: { almaTodos: -4 } } },
      { txt: "Leer el idioma perdido", clase: ["mago", "brujo"], stat: null, ok: { t: "Lo entiendes todo: una lección olvidada.", fx: { talento: 1, xp: 6 } } },
      { txt: "Buscar compartimentos secretos", clase: ["picaro", "explorador"], stat: null, ok: { t: "Una losa suelta esconde un alijo.", fx: { oro: 15, botin: true } } },
      { txt: "Pasar de largo", stat: null, ok: { t: "No todo hay que tocarlo.", fx: {} } }]) };
  if (tipo === "altar") return { tipo: "prueba", fondo: azarDe(A.fondos), titulo: "Un altar maldito",
    texto: "Una piedra negra late como un corazón. Promete poder a cambio de algo vuestro.",
    opciones: [
      { txt: "Ofrecer vuestra sangre (−3 PG máx. a todos)", stat: null, ok: { t: "La piedra bebe. Algo os cambia por dentro.", fx: { maxTodos: -3, bendicionB: true, moral: -1 } } },
      { txt: "Ofrecer oro (−15 po cada uno)", stat: null, ok: { t: "El oro se funde en la piedra y escupe un objeto.", fx: { oro: -15, botin: true } } },
      { txt: "Destrozar el altar", stat: "ani", cd: 13, ok: { t: "La piedra estalla y libera la luz atrapada.", fx: { xp: 6, almaTodos: 4, moral: 1 } }, ko: { t: "La piedra se defiende con fuego negro.", fx: { almaTodos: -4 } } }] };
  if (tipo === "evento") {
    /* Campañas: a veces el suceso es de la trama (o una pista del traidor). */
    /* Consecuencias que el mundo os guardaba (supervivientes, ecos de quien salvasteis). */
    const pe = escenaPendiente();
    if (pe) return Object.assign({ fondo: azarDe(A.fondos) }, pe);
    const ce = typeof CAMPANAS !== "undefined" && CAMPANAS.escenaEvento(S);
    if (ce) return Object.assign({ fondo: azarDe(A.fondos) }, ce);
    const mem = S.memoria || {};
    const lugar = (nodoActual() || {}).lugar;
    const base = EVENTOS.filter(e => !S.vistosEv.includes(e.id) && (e.requiere ? !!mem[e.requiere] && e.actos.includes(S.acto) : (e.acto === S.acto || e.acto === null) && !e.lugar));
    const propios = lugar ? EVENTOS.filter(e => e.lugar === lugar && !S.vistosEv.includes(e.id)) : [];
    const pool = propios.length && Math.random() < 0.8 ? propios.concat(base.filter(e => e.requiere)) : base;
    const consecuencias = pool.filter(e => e.requiere);
    if (pool.length) {
      const ev = consecuencias.length && Math.random() < 0.5 ? azarDe(consecuencias) : azarDe(pool);
      S.vistosEv.push(ev.id);
      const esc0 = Object.assign({ fondo: azarDe(A.fondos) }, JSON.parse(JSON.stringify(ev)));
      /* Las respuestas de los acertijos se barajan cada vez: no vale memorizar la posición. */
      if (esc0.tipo === "enigma" && esc0.respuestas) {
        const buena = esc0.respuestas[esc0.correcta];
        for (let k = esc0.respuestas.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [esc0.respuestas[k], esc0.respuestas[j]] = [esc0.respuestas[j], esc0.respuestas[k]]; }
        esc0.correcta = esc0.respuestas.indexOf(buena);
      }
      return esc0;
    }
    /* Sin sucesos que contar: en un sitio sin monstruos (una taberna, una capilla) no sale una pelea de la nada. */
    const Lq = lugarDe(nd);
    if (Lq && Lq.tipos && !Lq.tipos.includes("combate") && !Lq.tipos.includes("elite"))
      return { tipo: "prueba", fondo: azarDe(A.fondos), titulo: `Un rato tranquilo en ${conArticulo(Lq.nombre)}`, texto: "Nada que contar, por una vez. Os sentáis, coméis algo y recuperáis el resuello.",
        opciones: [{ txt: "Descansar un rato", stat: null, ok: { t: "Os sienta bien.", fx: { almaTodos: 3 + S.acto, xp: 1 } } }, { txt: "Preguntar por el camino", stat: "elo", cd: 11, ok: { t: "Os cuentan qué hay más adelante.", fx: { xp: 2, mundo: { revela: 1 } } }, ko: { t: "Nadie sabe nada. O nadie quiere saberlo.", fx: {} } }] };
    tipo = "combate";
  }
  /* Rutas: las peleas salen de la fauna del lugar y la ruta, con encuadre y a veces con elección previa. */
  if ((tipo === "combate" || tipo === "elite") && R) {
    if (tipo === "combate" && R.guarida && rutaLimpia(R) && !(nd && nd.guarida)) return escenaDespejada(nd, R);
    return escenaEncuentro(nd, R, tipo === "elite");
  }
  if (tipo === "combate") {
    const L = lugarDe(nodoActual()), lista = L && L.enemigos && L.enemigos.length ? L.enemigos.filter(x => ENEMIGOS[x]) : A.enemigos;
    const k = azarDe(lista.filter(x => x !== S.ultimoEnemigo).length ? lista.filter(x => x !== S.ultimoEnemigo) : lista);
    S.ultimoEnemigo = k;
    return { tipo: "combate", enemigo: k, fondo: azarDe(A.fondos), titulo: ENEMIGOS[k].nombre,
      victoria: { t: azarDe(VICTORIAS), fx: { xp: 5 + S.acto * 2, oro: 8 + S.acto * 4, pocion: Math.random() < 0.35 ? 1 : 0 } } };
  }
  if (tipo === "elite") {
    const L = lugarDe(nodoActual()), k = azarDe(L && L.enemigos && L.enemigos.length ? L.enemigos.filter(x => ENEMIGOS[x]) : A.enemigos);
    return { tipo: "combate", esElite: true, enemigo: k, fondo: azarDe(A.fondos), titulo: `Élite: ${ENEMIGOS[k].nombre}`,
      victoria: { t: "Una victoria difícil. El enemigo guardaba algo valioso.", fx: { xp: 9 + S.acto * 3, oro: 15 + S.acto * 5 } } };
  }
  if (tipo === "tesoro") return { tipo: "tesoro", fondo: azarDe(A.fondos), titulo: "Un cofre olvidado", texto: azarDe(COFRES) };
  if (tipo === "tienda") return { tipo: "tienda", tienda: A.tienda, fondo: azarDe(A.fondos), pnj: TIENDAS[A.tienda].pnj, titulo: TIENDAS[A.tienda].nombre };
  if (tipo === "hoguera") return Object.assign({ tipo: "prueba", fondo: azarDe(A.fondos) }, JSON.parse(JSON.stringify(HOGUERA)));
  const jefe = { tipo: "combate", esJefe: true, enemigo: A.jefe, fondo: A.fondoJefe, titulo: ENEMIGOS[A.jefe].nombre, texto: A.jefeTexto,
    victoria: { t: VICTORIAS_JEFE[S.acto], fx: { xp: 10 + S.acto * 3, oro: 25, superior: 1 } } };
  /* Campañas: el jefe cambia de nombre, texto, victoria y a veces de monstruo según la trama. */
  return typeof CAMPANAS !== "undefined" ? CAMPANAS.ajustarJefe(S, jefe) : jefe;
}

const COFRES = [
  "Medio enterrado entre raíces hay un cofre con remaches de hierro. La cerradura está oxidada.",
  "Junto a un esqueleto con armadura descansa un cofre cerrado. Nadie ha vuelto a por él.",
  "Un cofre de roble con runas talladas espera en un rincón, cubierto de polvo.",
  "Tras una losa suelta aparece un pequeño cofre. Alguien lo escondió con prisa."
];
/* ---------- Botín ---------- */
const PESO_RAREZA = { comun: 50, raro: 30, epico: 14, legendario: 6 };
function sacarBotin(bueno) {
  const pool = BOTIN[Math.max(0, S.acto)].filter(id => !bueno || rareza(id) !== "comun");
  let t = pool.reduce((a, id) => a + PESO_RAREZA[rareza(id)], 0) * Math.random();
  for (const id of pool) { t -= PESO_RAREZA[rareza(id)]; if (t <= 0) return id; }
  return pool[pool.length - 1];
}
function abrirCofre() {
  const sc = S.esc;
  if (ocupado || !sc || sc.tipo !== "tesoro" || S.fase === "resultado") return;
  /* La ganzúa maestra (tienda) asegura que no muerde y saca algo de más. */
  const ganzua = (S.zurron.ganzua || 0) > 0;
  if (ganzua) S.zurron.ganzua--;
  if (!ganzua && S.acto >= 1 && Math.random() < 0.25) {
    log("¡El cofre tenía dientes! Es un mímico.", "ko");
    S.esc = { tipo: "combate", enemigo: "mimico", fondo: sc.fondo, titulo: ENEMIGOS.mimico.nombre, botinSeguro: true, unico: true,
      victoria: { t: "El mímico cae. Dentro de su panza hay de todo.", fx: { xp: 5 + S.acto * 2, oro: 12 } } };
    return iniciarCombate(S.esc);
  }
  S.botin = [sacarBotin(false)];
  if (S.acto >= 2 && Math.random() < 0.5) S.botin.push(sacarBotin(false));
  if (ganzua) { S.botin.push(sacarBotin(true)); log("La ganzúa maestra abre un doble fondo.", "ok"); }
  anunciarBotin();
  const efectos = aplicarFx({ oro: 6 + S.acto * 4, pocion: Math.random() < 0.5 ? 1 : 0, xp: 2 });
  S.fase = "resultado";
  S.resultado = { ok: true, tipo: "cofre", texto: "La tapa cede con un crujido. ¡Hay algo dentro!", efectos };
  log(`${S.players[S.turno].nombre} abre el cofre: ${S.botin.map(id => OBJETOS[id].nombre).join(", ")}.`, "ok");
  guardar(); render();
}
/* Darle a un héroe un objeto del botín (se vende lo que llevaba). */
function equipar(k, i) {
  /* k puede ser el id del objeto (así dos jugadores repartiendo a la vez no se pisan). */
  if (isNaN(+k)) { const pos = S.botin.indexOf(k); if (pos < 0) return rechazar("Otro jugador ya se ha llevado ese objeto."); k = pos; }
  const id = S.botin[k], p = S.players[i];
  if (!id || !p || ocupado) return;
  const o = OBJETOS[id], viejo = p.equipo[o.tipo];
  p.equipo[o.tipo] = id; S.botin.splice(k, 1);
  let t = `${p.nombre} se equipa ${o.nombre}`;
  if (viejo) { const v = Math.floor(OBJETOS[viejo].precio / 2); p.oro += v; t += ` y vende ${OBJETOS[viejo].nombre} (+${v} po)`; }
  if (p.alma > 0) p.alma = Math.min(p.alma + (o.alma || 0), maxAlma(p));
  fx({ tipo: "magia", objetivo: "h" + i, rampa: RP.bronce });
  log(t + ".", "ok"); avisar(t + ".");
  guardar(); render();
}
function anunciarBotin() {
  const mejor = S.botin.slice().sort((a, b) => OBJETOS[b].precio - OBJETOS[a].precio)[0];
  if (S.botin.some(id => rareza(id) === "legendario")) fx({ tipo: "logro", id: "legendario" });
  if (mejor) fx({ tipo: "botin", rz: rareza(mejor), texto: `¡Botín ${RAREZAS[rareza(mejor)].toLowerCase()}!`, sub: OBJETOS[mejor].nombre });
}
function venderSobrante() {
  if (!S.botin.length) return;
  const total = S.botin.reduce((a, id) => a + Math.floor(OBJETOS[id].precio / 2), 0), cada = Math.max(1, Math.floor(total / S.players.length));
  S.players.forEach(p => { p.oro += cada; });
  log(`Vendéis lo que nadie quiere: +${cada} po cada uno.`, "ok");
  S.botin = [];
}

/* ---------- Flujo de partida ---------- */
function nuevaPartida(defs, codigo, dificultad = "normal") {
  soltarCombateLocal();
  S = {
    v: 5, online: codigo ? { codigo } : null, rev: 0, dado: null, efectos: codigo ? { seq: 0, lista: [] } : null,
    players: defs.slice(0, MAX_HEROES).map(nuevoHeroe),
    zurron: { racion: 1, pocion: 2, superior: 0, bendicion: 0, fuego: 0, sueno: 0 }, olivoActivo: false, anillo: false,
    acto: -1, mapa: null, modo: "escena", esc: null, turno: 0, fase: "elegir", resultado: null, combate: null, tienda: null,
    derrota: false, final: null, guardadoActo: null, aprender: [], botin: [], bendiciones: [], ofertaB: null, log: [], vistos: { bestias: [], lugares: [] }, vistosEv: [], ultimoEnemigo: null,
    dificultad: DIFICULTADES[dificultad] ? dificultad : "normal", memoria: {}, opcionesB: 3, bloqueo: null, votacion: null,
    reliquias: [], marcador: {}, rachaV: 0, augurio: TIENDA.augurioDelDia(),
    abismo: dificultad === "dificil" || !!meta().logros.dragon, stats: defs.slice(0, MAX_HEROES).map(() => ({ dano: 0, mejor: 0, curado: 0, bloqueos: 0, criticos: 0, perfectos: 0, bajas: 0, recibido: 0 }))
  };
  S.players.forEach(p => { p.pm = pmMax(p); });
  /* Mejoras compradas con runas en el altar de este móvil. */
  /* [MODOS] El desafío diario se juega sin las mejoras del altar de este móvil. */
  const mj = typeof MODOS !== "undefined" && MODOS.sinMejoras() ? {} : meta().mejoras;
  S.zurron.pocion += mj.alforjas || 0;
  S.players.forEach(p => { p.oro += 10 * (mj.herencia || 0); p.almaBase += 2 * (mj.linaje || 0); p.alma = p.almaBase; });
  if (mj.abanico) S.opcionesB = 4;
  if (mj.favor) S.bendiciones.push(azarDe(Object.keys(BENDICIONES).filter(k => k !== "vigor")));
  S.zurron.racion += mj.provisiones || 0;
  if (mj.companero && typeof MASCOTAS_DEF !== "undefined") adoptarMascota(azarDe(Object.keys(MASCOTAS_DEF)));
  if (mj.veterania) S.players.forEach(p => { p.xp = Math.max(p.xp, NIVELES[1]); subirNivel(p, []); p.alma = maxAlma(p); p.pm = pmMax(p); });
  if (mj.regateo) S.regateo = true;
  if (mj.botin) S.premioExtra = true;
  const comunes = Object.keys(RELIQUIAS).filter(k => rareza(k) === "comun");
  if (mj.amuleto) ganarReliquia(azarDe(comunes));
  if (augurio("reliquia")) ganarReliquia(azarDe(Object.keys(RELIQUIAS).filter(k => !reliquia(k) && !RELIQUIAS[k].maldita && rareza(k) !== "legendario")));
  const AG = TIENDA.AUGURIOS[S.augurio];
  if (AG) log(`Augurio del día · ${AG.nombre}: ${AG.desc}`, "esc");
  log(`Comienza la aventura (${DIFICULTADES[S.dificultad].nombre}): ${S.players.map(p => `${p.nombre} (${nombreRazaClase(p)})`).join(", ")}.`);
  if (S.players.length === 1) { const p = S.players[0]; p.almaBase += 4; p.alma += 4; }
  if (MEC) MEC.iniciarPartida(typeof MODOS !== "undefined" && MODOS.sinMejoras() ? 0 : sel.leyenda); /* [MECÁNICAS] grado de leyenda y vínculos */
  if (typeof MODOS !== "undefined") MODOS.alEmpezar(S); /* [MODOS] cuento y desafío diario */
  if (VB) VB.alEmpezar(S); /* [VILLABRUMA] ventajas de los edificios del pueblo de este móvil (el anfitrión) */
  submenu = null; modal = null; vista = "juego";
  siguienteActo();
  if (AG && S.esc && S.esc.tipo === "relato") { S.esc.texto += ` <b>Augurio del día · ${AG.nombre}:</b> ${AG.desc}`; guardar(); render(); }
}
/* El Acto V (el Abismo) se desbloquea tras matar al dragón una vez en este móvil, y siempre en Pesadilla. */
const ultimoActo = () => (S && S.abismo ? 4 : 3);
function siguienteActo() {
  S.modo = "escena"; S.fase = "elegir"; S.resultado = null; S.combate = null; S.tienda = null;
  if (S.acto >= ultimoActo()) {
    /* Campañas: cada trama tiene su escena final (las opciones dependen de las decisiones). */
    const fc = typeof CAMPANAS !== "undefined" && CAMPANAS.escenaFinal(S);
    if (fc) { S.esc = fc; guardar(); return render(); }
    const abismo = S.acto >= 4;
    S.esc = { tipo: "final", fondo: abismo ? "ruinas" : "guarida", titulo: abismo ? "La luz vuelve" : "El tesoro del dragón",
      texto: (abismo ? "Subís del Abismo con las manos vacías y los ojos llenos de estrellas. Arriba sigue el tesoro del dragón. " : "Oro de mil reinos. ") + "Villabruma está medio quemada y los enanos llevan cien años sin hogar. ¿Qué hacéis con él?",
      opciones: [{ txt: "Repartirlo con Villabruma y los enanos", final: "heroes" }, { txt: "Quedároslo todo", final: "codicia" }] };
    guardar(); return render();
  }
  S.acto++;
  S.descanso = null;
  { const A = ACTOS[S.acto]; ESCENARIO.precalentar([...A.fondos.map(f => ["fondo", f]), ["fondo", A.fondoJefe], ...A.enemigos.map(e => ["enemigo", e]), ["enemigo", A.jefe], ...S.players.map(p => ["heroe", lookDe(p)])]); }
  if (typeof MODOS !== "undefined") MODOS.anclar("acto", S.acto); /* [MODOS] desafío: mismo mapa para todos */
  S.mapa = generarMapa();
  /* Rutas: quien salvasteis en el acto anterior os cuenta qué hay al principio de este. */
  if (S.mundo && S.acto > 0) (S.mundo.aliados || []).forEach(a => {
    const AL = D.ALIADOS && D.ALIADOS[a];
    if (!AL || !AL.revela || AL.acto !== S.acto - 1) return;
    S.mapa.filas.slice(1, 3).forEach(f => f.forEach(n => { n.revelado = true; if (n.pistaReal) { n.pista = n.pistaReal; delete n.pistaReal; } }));
    log(`Porque salvasteis a ${conArticulo(AL.nombre)}, sabéis qué os espera en los primeros tramos de este acto.`, "ok");
  });
  if (typeof MAZMORRA !== "undefined") MAZMORRA.insertar(S.mapa, S.acto); /* [MAZMORRA] un camino opcional con mazmorra desde el Acto II */
  if (typeof COMPANEROS_X !== "undefined") COMPANEROS_X.alEmpezarActo(S); /* [COMPAÑEROS] crecen con el acto y se curan */
  if (!S.vistos.lugares.includes(S.acto)) S.vistos.lugares.push(S.acto);
  /* Los caídos no se levantan solos: hay que descansar (o pasar por una hoguera). */
  S.historia = S.historia || {};
  const H = D.HISTORIA && D.HISTORIA[S.acto];
  S.siguiente = H && H.intro ? [{ historia: "intro" }] : [];
  S.esc = { tipo: "relato", fondo: typeof MUNDO !== "undefined" ? "mundo" : ACTOS[S.acto].fondos[0], titulo: `Acto ${ROMANOS[S.acto]}: ${ACTOS[S.acto].nombre}`, texto: ACTOS[S.acto].intro, boton: S.siguiente.length ? "Continuar" : "Ver el mapa" };
  /* Campañas: en el Acto I se elige trama; en cada acto, su relato y lo que se encadena después. */
  if (typeof CAMPANAS !== "undefined") CAMPANAS.alEmpezarActo(S);
  if (VB) VB.alEmpezarActo(S); /* [VILLABRUMA] la biblioteca enseña tramos del mapa; rumor de la taberna */
  S.guardadoActo = null; S.guardadoActo = JSON.stringify(S);
  log(`Acto ${ROMANOS[S.acto]} · ${typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida ? CAMPANAS.nombreActo(S, S.acto) : ACTOS[S.acto].nombre}`, "esc");
  guardar(); render();
}
/* Acampar: gasta comida; cura la mitad, levanta a los caídos, quita estados y recarga el maná. Una vez por tramo. */
/* La comida escasea: acampar cuesta raciones y hay que dejar pasar tres tramos entre descansos. */
const costeAcampar = () => (S.dificultad === "dificil" ? 3 : S.dificultad === "facil" || S.dificultad === "cuento" ? 1 : 2);
const tramosParaAcampar = () => (S.descanso === null || S.descanso === undefined ? 0 : Math.max(0, 3 - (S.mapa.fila - S.descanso)));
const puedeAcampar = () => !!S && S.modo === "mapa" && !S.combate && tramosParaAcampar() === 0 && (S.zurron.racion || 0) >= costeAcampar();
function acampar() {
  if (ocupado || !puedeAcampar()) return;
  S.zurron.racion -= costeAcampar();
  S.descanso = S.mapa.fila;
  const levantados = S.players.filter(p => p.alma <= 0).map(p => p.nombre);
  S.players.forEach(p => { curar(p, Math.ceil(maxAlma(p) * (MEC ? MEC.curaAcampar() : 0.4))); p.pm = Math.min(pmMax(p), (p.pm || 0) + Math.ceil(pmMax(p) * 0.7)); p.est = {}; });
  log(`Acampáis y coméis algo caliente${levantados.length ? `. ${levantados.join(" y ")} vuelve${levantados.length > 1 ? "n" : ""} en sí` : ""}.`, "ok");
  fx({ tipo: "descanso", texto: "Acampáis", sub: levantados.length ? `${levantados.join(" y ")} se levanta${levantados.length > 1 ? "n" : ""}` : "+40 % PG · +70 % maná" });
  S.players.forEach((p, i) => fx({ tipo: "cura", objetivo: "h" + i }));
  if (S.mapa && S.mapa.rutas) { pasarTiempo(2); subirAmenaza(1, "Porque acampasteis"); } /* rutas: descansar da tiempo al enemigo */
  if (MEC) MEC.escenaCampamento(); /* [MECÁNICAS] escena junto al fuego con decisiones */
  guardar(); render();
}
function volverAlMapa() {
  S.modo = "mapa"; S.esc = null; S.resultado = null; S.combate = null; S.tienda = null; S.fase = "elegir";
  colocarTrama(S.mapa); /* la trama del Acto I se elige después de generar el mapa */
  submenu = null;
  guardar(); render();
}
/* Al elegir camino no se sabe qué hay: por el camino puede pasar algo, la historia avanza a mitad de acto y antes del jefe. */
function elegirNodo(j) {
  if (ocupado || S.modo !== "mapa") return;
  const m = S.mapa, actual = m.filas[m.fila][m.col];
  if (!actual.sig.includes(j)) return;
  if (typeof CENITAL !== "undefined" && !RAPIDO && !reducido && !elegirNodo.yendo) {
    const rama = actual.sig.slice().sort((a, b) => a - b).indexOf(j);
    elegirNodo.yendo = true; ocupado = true; document.body.classList.add("ocupado");
    fx({ tipo: "ir", rama }); sonar("pasos"); guardar();
    setTimeout(() => { ocupado = false; document.body.classList.remove("ocupado"); try { elegirNodo(j); } finally { elegirNodo.yendo = false; } }, Math.round(1100 / Math.min(VEL, 1.6)));
    return;
  }
  m.fila++; m.col = j;
  if (typeof MODOS !== "undefined") MODOS.anclar("nodo", S.acto, m.fila, j); /* [MODOS] desafío: misma casilla, mismo encuentro */
  const nodo = m.filas[m.fila][j];
  nodo.hecho = true;
  const cola = [];
  const H = D.HISTORIA && D.HISTORIA[S.acto];
  S.historia = S.historia || {};
  if (H && H.medio && m.fila === 3 && !S.historia[`${S.acto}:medio`]) cola.push({ historia: "medio" });
  if (H && H.antesJefe && nodo.tipo === "jefe" && !S.historia[`${S.acto}:antesJefe`]) cola.push({ historia: "antesJefe" });
  if (!["jefe", "hoguera", "trama", "auxilio"].includes(nodo.tipo) && !cola.length && Math.random() < 0.3) cola.push({ viaje: true });
  if (VB) VB.alElegirNodo(S, cola, nodo); /* [VILLABRUMA] paso de misión personal o eco de otra partida */
  cola.push({ nodo: nodo.tipo });
  S.siguiente = cola;
  const rutaN = m.rutas && nodo.ruta !== undefined ? m.rutas[nodo.ruta] : null;
  log(`${S.players[S.turno].nombre} elige ${rutaN ? `${conArticulo(rutaN.nombre)}${lugarDe(nodo) ? `, hacia ${conArticulo(lugarDe(nodo).nombre)}` : ""}` : `el camino: «${nodo.pista || NOMBRE_NODO[nodo.tipo]}»`}.`, "esc");
  if (nodo.rasgo) aplicarRasgo(nodo);
  if (m.rutas) alPisarRuta(nodo); /* rutas: comida del tramo y quien pedía ayuda */
  avanzarEncargo("visitar", nodo.tipo);
  sonar("pasos");
  fx({ tipo: "viaje" });
  procesarSiguiente();
}
function escenaHistoria(parte) {
  const H = D.HISTORIA[S.acto][parte];
  S.historia[`${S.acto}:${parte}`] = true;
  /* Campañas: la trama elegida pone sus propias escenas (la de Ignárax usa las de siempre). */
  const cs = typeof CAMPANAS !== "undefined" && CAMPANAS.escenaHistoria(S, parte);
  if (cs) return cs;
  const v = (H.variantes || []).find(x => S.memoria[x.requiere]);
  const base = Object.assign({}, H, v ? { texto: v.texto || H.texto, opciones: v.opciones || H.opciones } : {});
  return { tipo: "prueba", historia: true, fondo: azarDe(ACTOS[S.acto].fondos), titulo: base.titulo, texto: base.texto, pnj: base.pnj, opciones: JSON.parse(JSON.stringify(base.opciones || [{ txt: "Seguir", stat: null, ok: { t: "", fx: {} } }])) };
}
function escenaViaje() {
  /* Rutas: consecuencias pendientes (supervivientes, ecos de quien salvasteis). */
  const pe = escenaPendiente();
  if (pe) return Object.assign({ viaje: true, fondo: azarDe(ACTOS[S.acto].fondos) }, pe);
  /* Campañas: sucesos de la trama y pistas del traidor. */
  const cv = typeof CAMPANAS !== "undefined" && CAMPANAS.escenaViaje(S);
  if (cv) return cv;
  /* A veces alguien se ofrece a acompañaros. */
  if (hayHuecoCompa() && Math.random() < 0.28) {
    const ids = Object.keys(COMPANEROS).filter(k => !(S.vistosComp || []).includes(k) && (typeof COMPANEROS_X === "undefined" || COMPANEROS_X.disponible(S, k)));
    if (ids.length) {
      const id = azarDe(ids), C = COMPANEROS[id];
      S.vistosComp = (S.vistosComp || []).concat(id);
      return { tipo: "prueba", viaje: true, pnj: C.sprite, titulo: `${C.nombre} se ofrece`, texto: C.texto,
        opciones: [{ txt: C.coste ? `Contratar (−${C.coste} po c/u)` : "Aceptar su compañía", stat: null, ok: { t: `${C.nombre} se pone a vuestro lado.`, fx: { oro: -C.coste, companero: id } } },
          { txt: "Seguir solos", stat: null, ok: { t: "Cada uno por su camino.", fx: {} } }] };
    }
  }
  /* Un buhonero errante: una tienda pequeña en mitad del camino. */
  if (Math.random() < 0.18 && !(S.vistosBuhonero || []).includes(S.acto)) {
    S.vistosBuhonero = (S.vistosBuhonero || []).concat(S.acto);
    const clave = azarDe(Object.keys(TIENDAS).filter(k => k !== ACTOS[S.acto].tienda));
    return { tipo: "prueba", viaje: true, pnj: TIENDAS[clave].pnj, titulo: "Un buhonero en el camino", texto: `Un carro cargado hasta los topes os cierra el paso. ${TIENDAS[clave].saludo}`,
      opciones: [{ txt: "Ver su género", stat: null, ok: { t: "El buhonero abre las lonas del carro.", fx: { tienda: clave } } }, { txt: "Seguir de largo", stat: null, ok: { t: "«¡Vosotros os lo perdéis!»", fx: {} } }] };
  }
  const pool = (D.VIAJE || []).filter(e => (!e.actos || e.actos.includes(S.acto)) && !S.vistosEv.includes(e.id));
  if (!pool.length) return null;
  const ev = azarDe(pool);
  S.vistosEv.push(ev.id);
  return Object.assign({ tipo: "prueba", viaje: true, fondo: azarDe(ACTOS[S.acto].fondos) }, JSON.parse(JSON.stringify(ev)));
}
/* ---------- Encargos: misiones que se aceptan en los sucesos y se cumplen jugando ---------- */
const ENCARGOS_ = () => D.ENCARGOS || [];
function aceptarEncargo(id, out = []) {
  const E = ENCARGOS_().find(e => e.id === id);
  S.encargos = S.encargos || [];
  if (!E || S.encargos.some(e => e.id === id)) return;
  S.encargos.push({ id, n: 0, hecho: false });
  out.push(`Encargo: ${E.titulo}`);
  log(`Nuevo encargo · ${E.titulo}: ${E.desc}`, "esc");
  fx({ tipo: "anuncio", texto: "Nuevo encargo", sub: E.titulo, tono: "turno" });
}
function avanzarEncargo(tipo, objetivo) {
  if (!S || !S.encargos) return;
  for (const a of S.encargos) {
    const E = ENCARGOS_().find(e => e.id === a.id);
    if (!E || a.hecho || E.tipo !== tipo || (E.objetivo && E.objetivo !== objetivo) || (E.actos && !E.actos.includes(S.acto))) continue;
    a.n++;
    if (a.n >= (E.n || 1)) {
      a.hecho = true;
      const efectos = aplicarFx(E.recompensa || {}, S.players[S.turno]);
      log(`¡Encargo cumplido! ${E.titulo}${E.texto ? ` · ${E.texto}` : ""} (${efectos.join(", ")})`, "nivel");
      fx({ tipo: "nivel", texto: "¡Encargo cumplido!", sub: E.titulo });
    } else fx({ tipo: "anuncio", texto: E.titulo, sub: `${a.n}/${E.n}`, tono: "turno" });
  }
}
/* Lugar con nombre de cada camino (lugares.js): su paisaje, sus pistas y sus sucesos casan entre sí. */
const lugaresActo = () => ((D.LUGARES || {})[Math.max(0, S ? S.acto : 0)] || []);
const lugarDe = n => (n && n.lugar ? lugaresActo().find(l => l.id === n.lugar) : null);
const nodoActual = () => (S && S.mapa && S.mapa.filas[S.mapa.fila] ? S.mapa.filas[S.mapa.fila][S.mapa.col] : null);
function fondoNodo(f, j) {
  const A = ACTOS[Math.max(0, S.acto)], n = S.mapa && S.mapa.filas[f] && S.mapa.filas[f][j];
  if (n && n.tipo === "jefe") return A.fondoJefe;
  return (n && n.fondo) || A.fondos[(f + j) % A.fondos.length];
}
function procesarSiguiente() {
  if (typeof MODOS !== "undefined" && S.mapa) MODOS.anclar("sig", S.acto, S.mapa.fila, S.mapa.col, (S.siguiente || []).length); /* [MODOS] desafío */
  const sig = (S.siguiente || []).shift();
  if (!sig) return volverAlMapa();
  S.modo = "escena"; S.fase = "elegir"; S.resultado = null; S.botin = [];
  const paisaje = fondoNodo(S.mapa.fila, S.mapa.col);
  if (sig.pelea) {
    const k = sig.pelea;
    S.esc = { tipo: "combate", enemigo: k, fondo: paisaje, titulo: ENEMIGOS[k].nombre, victoria: { t: azarDe(VICTORIAS), fx: { xp: 5 + S.acto * 2, oro: 6 + S.acto * 3 } } };
    /* Cebo de mímico (tienda): un mímico glotón que suelta botín bueno. */
    if (sig.cebo) Object.assign(S.esc, { titulo: "Un mímico glotón", unico: true, botinSeguro: true, botinBueno: true, victoria: { t: "El mímico revienta y escupe todo lo que se había tragado.", fx: { xp: 6 + S.acto * 2, oro: 18 + S.acto * 8 } } });
    /* Rutas: la pelea trae su encuadre, su nombre, sus esbirros y si empezáis con ventaja o sorprendidos. */
    if (sig.extra) Object.assign(S.esc, JSON.parse(JSON.stringify(sig.extra)), { fondo: paisaje, tipo: "combate" });
    else if (!sig.cebo && D.NOMBRES_RIVAL && D.NOMBRES_RIVAL[k]) { S.esc.nombreRival = azarDe(D.NOMBRES_RIVAL[k]); S.esc.titulo = S.esc.nombreRival; }
    log(`¡Pelea! · ${S.esc.titulo || ENEMIGOS[k].nombre}`, "ko");
    return iniciarCombate(S.esc);
  }
  /* [MODOS] Cuento: la pelea perdida se repite tal cual. */
  if (sig.cuento) { S.esc = sig.cuento; log(`¡Otra vez! · ${S.esc.titulo}`, "ko"); return iniciarCombate(S.esc); }
  if (sig.tienda) {
    const T = TIENDAS[sig.tienda];
    S.esc = { tipo: "tienda", tienda: sig.tienda, fondo: paisaje, pnj: T.pnj, titulo: T.nombre };
    log(`Buhonero · ${T.nombre}`, "esc");
    abrirTienda(S.esc); avisoTienda();
    guardar(); return render();
  }
  /* Campañas: elección de trama, relato del acto, escena de origen y acusación del traidor. */
  if (sig.campana) { const e = typeof CAMPANAS !== "undefined" && CAMPANAS.escena(S, sig.campana); if (!e) return procesarSiguiente(); S.esc = e; if (!e.fondo) e.fondo = paisaje; if (sig.campana === "relato" && S.campana && S.campana.elegida) log(`Acto ${ROMANOS[S.acto]} · ${CAMPANAS.nombreActo(S, S.acto)}`, "esc"); log(`Historia · ${e.titulo}`, "esc"); guardar(); return render(); }
  /* [VILLABRUMA] escenas de misiones personales y del legado. */
  if (sig.extra) { const e = VB && VB.escena(S, sig); if (!e) return procesarSiguiente(); S.esc = e; if (!e.fondo) e.fondo = paisaje; log(`${e.sello || "Historia"} · ${e.titulo}`, "esc"); guardar(); return render(); }
  if (sig.historia) { S.esc = escenaHistoria(sig.historia); S.esc.fondo = paisaje; log(`Historia · ${S.esc.titulo}`, "esc"); }
  else if (sig.viaje) { const e = escenaViaje(); if (!e) return procesarSiguiente(); S.esc = opcionDeClase(e); e.fondo = paisaje; log(`Por el camino · ${e.titulo}`, "esc"); }
  else {
    S.esc = crearEscena(sig.nodo);
    if (S.esc.tipo === "prueba") opcionDeClase(S.esc);
    if (["evento", "hoguera"].includes(sig.nodo)) ofrecerRumores(S.esc, nodoActual()); /* rutas: en tabernas y mercados se compran rumores */
    if (sig.nodo !== "jefe" && S.esc.tipo !== "tienda") S.esc.fondo = paisaje;
    log(`${NOMBRE_NODO[sig.nodo]} · ${S.esc.titulo}`, "esc");
    if (S.esc.tipo === "combate") return iniciarCombate(S.esc);
    if (S.esc.tipo === "tienda") { abrirTienda(S.esc); avisoTienda(); }
  }
  quitarOpcionesAjenas(S.esc);
  guardar(); render();
}
/* Opciones de clase que nadie del grupo puede usar (p. ej. «Desmontar el mecanismo» sin pícaro) no se ofrecen. */
function quitarOpcionesAjenas(sc) {
  if (!sc || sc.tipo !== "prueba" || !Array.isArray(sc.opciones)) return;
  const valen = sc.opciones.filter(o => !o.clase || !!hayClase(...[].concat(o.clase)));
  if (valen.length && valen.length < sc.opciones.length) sc.opciones = valen;
}
/* En los sucesos tira todo el grupo y cuenta la mejor tirada. */
function elegirOpcion(i) {
  if (ocupado) return;
  const sc = S.esc, op = sc.opciones[i], p = S.players[S.turno];
  if (!op) return;
  if (typeof DIARIO !== "undefined") DIARIO.alElegir(S, op.txt); /* [DIARIO] */
  if (typeof MODOS !== "undefined") MODOS.anclar("op", S.acto, S.mapa ? S.mapa.fila : -1, sc.titulo, i); /* [MODOS] desafío: misma opción, misma tirada */
  const pago = op.ok && op.ok.fx && op.ok.fx.oro < 0 ? -op.ok.fx.oro : 0;
  if (pago && S.players.some(x => x.alma > 0 && x.oro < pago)) return rechazar("No tenéis oro suficiente para eso.");
  if (!op.stat) return resolver(op.ok, op.ok, true, null, false);
  const bono = usarOlivo() + (reliquia("herradura") ? 2 : 0);
  const tiradas = vivos().map(k => {
    const q = S.players[k], mod = stat(q, op.stat) + (op.stat === "raz" && q.raza === "gnomo" ? 2 : 0);
    const { r, nota } = tiradaD20(q, true);
    return { k, nombre: q.nombre, r, mod, total: r + mod + bono, nota, crit: r >= critMin(q) };
  });
  const mejor = tiradas.slice().sort((a, b) => (b.crit - a.crit) || (b.total - a.total) || (b.r - a.r))[0];
  /* En las tiradas de grupo el trébol solo se gasta si la mejor tirada es mala. */
  if (!mejor.crit && mejor.total < op.cd) { const t = usarTrebol(mejor.r); if (t) { mejor.r = t.r; mejor.nota += t.nota; mejor.total = t.r + mejor.mod + bono; mejor.crit = t.r >= critMin(S.players[mejor.k]); } }
  const ok = mejor.crit || (mejor.r !== 1 && mejor.total >= op.cd);
  mostrarTirada.ultimo = mejor.r;
  const det = { tipo: "prueba", quien: tiradas.length > 1 ? `Tira el grupo · mejor: ${mejor.nombre}` : mejor.nombre, accion: STATS[op.stat], mod: mejor.mod + bono,
    total: mejor.total, contra: `CD ${op.cd}`, crit: mejor.crit, ok, grupo: tiradas.length > 1 ? tiradas.map(t => ({ n: t.nombre, r: t.r, tot: t.total, mejor: t === mejor })) : null };
  tirarDado(mejor.r, 20, () => {
    const linea = (tiradas.length > 1 ? `Tirada en grupo (${tiradas.map(t => `${t.nombre} ${t.total}`).join(", ")}). Mejor: ` : "") + lineaTirada(mejor.nombre, ABREV[op.stat], mejor.r, mejor.mod, bono, mejor.total, `CD ${op.cd}`, mejor.crit) + mejor.nota;
    mostrarTirada(linea, ok);
    resolver(op.ok, op.ko, ok, linea, mejor.crit);
  }, det);
}
function respuestaTachada(sc) {
  if (!S.players.some(p => p.raza === "gnomo")) return -1;
  for (let k = 1; k < sc.respuestas.length; k++) { const i = (sc.correcta + k * 2) % sc.respuestas.length; if (i !== sc.correcta) return i; }
  return -1;
}
function responder(i) {
  if (ocupado) return;
  const sc = S.esc, ok = i === sc.correcta;
  if (typeof DIARIO !== "undefined") DIARIO.alElegir(S, `«${sc.respuestas[i]}»`); /* [DIARIO] */
  resolver(sc.ok, sc.ko, ok, `${S.players[S.turno].nombre}: «${sc.respuestas[i]}»`, false, "enigma");
}
function resolver(okRama, koRama, ok, linea, critico, tipo = "prueba") {
  const p = S.players[S.turno], rama = ok ? okRama : koRama;
  const efectos = aplicarFx(rama.fx, p);
  if (critico) efectos.push(...ganarXp(1));
  S.fase = "resultado";
  S.resultado = { ok, tipo, linea, texto: rama.t, efectos };
  if (typeof DIARIO !== "undefined") DIARIO.alResolver(S, ok, rama, efectos); /* [DIARIO] decisiones con peso */
  log(linea ? `${linea} → ${ok ? "éxito" : "fracaso"}` : `${p.nombre}: ${rama.t}`, ok ? "ok" : "ko");
  guardar(); render();
}
function continuar() {
  if (ocupado) return;
  const sc = S.esc;
  if (sc && sc.tipo === "relato") return S.siguiente && S.siguiente.length ? procesarSiguiente() : volverAlMapa();
  if (!S.resultado || S.aprender.length || S.ofertaB || S.ofertaP) return;
  venderSobrante();
  S.turno = siguienteVivo(S.turno + 1);
  if (sc && sc.esJefe) return siguienteActo();
  if (S.siguiente && S.siguiente.length) return procesarSiguiente();
  volverAlMapa();
}
function elegirFinal(clave) {
  S.final = clave;
  log(`Final: ${FINALES[clave].titulo}`, "esc");
  registrarAventura(clave);
  fx({ tipo: "runas", n: Math.ceil(10 * dif().runas * (MEC ? MEC.multRunas() : 1)) }); /* [MECÁNICAS] leyenda */
  if (!S.abismo) log("Bajo el tesoro algo se mueve... El Acto V, el Abismo, queda desbloqueado en este móvil.", "esc");
  if (S.dificultad === "dificil") fx({ tipo: "logro", id: "pesadilla" });
  guardar(); render();
}
function reintentar() {
  const g = JSON.parse(S.guardadoActo), intentos = (S.intentos || 0) + 1;
  g.log = S.log; g.guardadoActo = S.guardadoActo; g.stats = S.stats; g.rev = S.rev; g.dado = S.dado; g.efectos = S.efectos;
  S = g;
  S.players.forEach(p => { p.alma = maxAlma(p); });
  S.intentos = intentos;
  S.zurron.pocion += 2; S.zurron.superior += 1;
  log("Solara os devuelve a la vida al inicio del acto y os regala 2 pociones y 1 poción superior.", "esc");
  guardar(); render();
}

/* ---------- Tiendas ---------- */
/* Cada visita, el tendero saca género distinto (tienda.js): básicos fijos, consumibles, un servicio,
   equipo y reliquias, con una oferta del día. Se puede vender y pagar por renovar el género. */
const PESO_TIENDA = { comun: 10, raro: 6, epico: 3, legendario: 1 };
function sortear(pool, n, peso = id => PESO_TIENDA[rareza(id)] || 1) {
  const libres = pool.filter(id => OBJETOS[id]), out = [];
  while (out.length < n && libres.length) {
    let t = libres.reduce((a, id) => a + peso(id), 0) * Math.random(), k = 0;
    for (; k < libres.length - 1; k++) { t -= peso(libres[k]); if (t <= 0) break; }
    out.push(libres.splice(k, 1)[0]);
  }
  return out;
}
function generarGenero(clave) {
  const T = TIENDAS[clave] || TIENDAS.villa, gusta = (TIENDA.TENDEROS[clave] || {}).gusta || [], a = Math.max(0, S.acto);
  const peso = id => (PESO_TIENDA[rareza(id)] || 1) * (gusta.includes(id) ? 2.5 : 1) * (a === 0 && rareza(id) === "epico" ? 0.5 : 1);
  const consumibles = sortear(Object.keys(TIENDA.CONSUMIBLES).concat(["superior", "bendicion", "fuego", "sueno"]), 3 + (reliquia("tasador") ? 1 : 0), peso);
  const servicios = sortear(Object.keys(TIENDA.SERVICIOS).filter(id => {
    const o = OBJETOS[id];
    return !(o.efecto === "mascota" && S.mascota && S.mascota.clave === o.mascota) && !(o.efecto === "companero" && (!hayHuecoCompa() || (typeof COMPANEROS_X !== "undefined" && !COMPANEROS_X.disponible(S, o.companero))));
  }), Math.random() < 0.4 ? 2 : 1, peso);
  const propios = T.objetos.filter(id => RANURAS[OBJETOS[id].tipo]);
  const equipo = sortear([...new Set(propios.concat(BOTIN[a] || []))].filter(id => rareza(id) !== "legendario" || a >= 3), 2 + (VB ? VB.articulosExtra(S) : 0), peso); /* [VILLABRUMA] mercado */
  const reliquias = sortear(Object.keys(RELIQUIAS).filter(k => !reliquia(k)), a >= 2 ? 2 : 1);
  const stock = [{ id: "racion", fijo: true }, { id: "pocion", fijo: true }];
  if (T.objetos.includes("posada")) stock.push({ id: "posada", fijo: true });
  consumibles.forEach(id => stock.push({ id, n: 2 }));
  servicios.concat(equipo, reliquias).forEach(id => stock.push({ id, n: 1 }));
  const oferta = azarDe(stock.filter(x => !x.fijo && OBJETOS[x.id].precio > 0));
  if (oferta) oferta.oferta = true;
  return stock;
}
function abrirTienda(sc) {
  const n = S.players.length, cola = [];
  for (let k = 0; k < n; k++) { const i = (S.turno + k) % n; if (S.players[i].alma > 0) cola.push(i); }
  S.tienda = { clave: sc.tienda, cola, pos: 0, stock: generarGenero(sc.tienda), renovado: 0, frase: (TIENDAS[sc.tienda] || {}).saludo || "" };
  S.turno = cola[0];
  const of = S.tienda.stock.find(x => x.oferta);
  if (of) log(`Oferta del día en ${TIENDAS[sc.tienda].nombre}: ${OBJETOS[of.id].nombre} a −40 %.`, "esc");
}
/* El tendero comenta lo que pasa (una frase de su repertorio). */
function fraseTendero(tipo) {
  const F = (TIENDA.TENDEROS[S.tienda.clave] || {})[tipo];
  if (F) S.tienda.frase = Array.isArray(F) ? azarDe(F) : F;
}
const articulo = id => ((S.tienda && S.tienda.stock) || []).find(x => x.id === id);
function precio(p, id) {
  const t = TIENDAS[S.tienda.clave];
  const base = (t.precios && t.precios[id]) || OBJETOS[id].precio;
  /* Brunilda, si la salvasteis, ha corrido la voz: precio de amigos. */
  const amigos = S.memoria && S.memoria.mercader ? 0.85 : 1;
  const art = articulo(id);
  const desc = (p.clase === "picaro" ? 0.75 : 1) * (reliquia("tasador") ? 0.9 : 1) * (augurio("mercaderes") ? 0.8 : 1) * (S.regateo ? 0.9 : 1) * (art && art.oferta ? 0.6 : 1);
  /* Cuanto más lejos de casa, más caro: el oro vale menos en cada acto (salvo los básicos). */
  const lejos = art && art.fijo ? 1 : 1 + 0.15 * Math.max(0, S.acto);
  return Math.ceil(base * amigos * desc * lejos * (MEC ? MEC.multPrecio() : 1) * multPrecioMundo() * (VB ? VB.multPrecio(S) : 1) * (typeof CAMPANAS !== "undefined" && CAMPANAS.multPrecio ? CAMPANAS.multPrecio(S) : 1)); /* [MECÁNICAS] leyenda · rutas: reputación y aliados */
}
const precioVenta = id => Math.max(1, Math.floor(OBJETOS[id].precio * (OBJETOS[id].tipo === "consumible" ? 0.4 : 0.5)));
const costeRenovar = () => 8 + 4 * Math.max(0, S.acto) + 6 * ((S.tienda && S.tienda.renovado) || 0);
/* Una reliquia nueva para el grupo. */
function ganarReliquia(id, out = []) {
  const R = RELIQUIAS[id];
  if (!R || reliquia(id)) return out;
  S.reliquias = S.reliquias || [];
  S.reliquias.push(id);
  if (id === "saco") S.players.forEach(p => { p.oro += 60; p.almaBase = Math.max(6, p.almaBase - 5); p.alma = Math.min(p.alma, maxAlma(p)); });
  if (id === "piedra_mana") S.players.forEach(p => { p.pm = Math.min(pmMax(p), (p.pm || 0) + 3); });
  log(`Reliquia: ${R.nombre}. ${R.desc}`, "nivel");
  fx({ tipo: "nivel", texto: R.nombre, sub: "¡Nueva reliquia!" });
  out.push(`Reliquia: ${R.nombre}`);
  if (S.reliquias.length >= 4) fx({ tipo: "logro", id: "coleccion" });
  return out;
}
/* Servicios: se aplican al momento a quien paga. */
function aplicarServicio(p, id) {
  const o = OBJETOS[id], i = idx(p);
  if (id === "posada") { S.players.forEach((x, k) => { x.alma = maxAlma(x); fx({ tipo: "cura", objetivo: "h" + k }); }); return ""; }
  if (o.efecto === "afilar") { p.mejora = Math.min(5, (p.mejora || 0) + 1); fx({ tipo: "magia", objetivo: "h" + i, rampa: RP.bronce }); return ` · daño de armas +${p.mejora}`; }
  if (o.efecto === "remaches") { p.almaBase += 3; if (p.alma > 0) p.alma += 3; fx({ tipo: "cura", objetivo: "h" + i }); return " · +3 PG máximos"; }
  if (o.efecto === "tutor") { S.aprender.push({ i, talento: true }); return " · ¡un talento nuevo!"; }
  if (o.efecto === "mascota") { adoptarMascota(o.mascota); return ""; }
  if (o.efecto === "companero") { unirCompanero(o.companero); return ""; }
  return "";
}
function comprar(id) {
  if (ocupado || !S.tienda) return;
  if (!S.tienda.stock) S.tienda.stock = generarGenero(S.tienda.clave);
  const p = S.players[S.turno], o = OBJETOS[id], art = articulo(id);
  if (!o || !art || (!art.fijo && art.n <= 0)) return;
  if (RANURAS[o.tipo] && p.equipo[o.tipo] === id) return;
  if (o.tipo === "reliquia" && reliquia(id)) return;
  const pr = precio(p, id);
  if (p.oro < pr) { fraseTendero("pobre"); guardar(); return render(); }
  p.oro -= pr;
  if (!art.fijo) art.n--;
  if (anotar("gastado", pr) >= 250) fx({ tipo: "logro", id: "derroche" });
  sonar("compra");
  let t = `${p.nombre} compra ${o.nombre} (${pr} po)`;
  if (o.tipo === "consumible") S.zurron[id] = (S.zurron[id] || 0) + 1;
  else if (o.tipo === "servicio") t += aplicarServicio(p, id);
  else if (o.tipo === "reliquia") ganarReliquia(id);
  else {
    const viejo = p.equipo[o.tipo];
    if (viejo) { const vuelta = Math.floor(OBJETOS[viejo].precio / 2); p.oro += vuelta; t += ` y vende ${OBJETOS[viejo].nombre} (${vuelta} po)`; }
    p.equipo[o.tipo] = id;
    if (p.alma > 0) p.alma = Math.min(p.alma + (o.alma || 0), maxAlma(p));
    fx({ tipo: "magia", objetivo: "h" + S.turno, rampa: RP.bronce });
  }
  fraseTendero(art.oferta ? "oferta" : o.tipo === "reliquia" ? "reliquia" : "compra");
  log(t + ".", "ok");
  avisar(t + ".");
  guardar(); render();
}
/* Vender: el equipo que lleva quien compra (la mitad de su precio) o un consumible del zurrón («z:id»). */
function vender(v) {
  if (ocupado || !S.tienda) return;
  const p = S.players[S.turno];
  let id;
  if (RANURAS[v]) { id = p.equipo[v]; if (!id) return; p.equipo[v] = null; p.alma = Math.min(p.alma, maxAlma(p)); }
  else if (String(v).startsWith("z:")) { id = String(v).slice(2); if (!OBJETOS[id] || !(S.zurron[id] > 0)) return; S.zurron[id]--; }
  else return;
  const pago = precioVenta(id);
  p.oro += pago;
  sonar("moneda"); fraseTendero("vende");
  const t = `${p.nombre} vende ${OBJETOS[id].nombre} (+${pago} po)`;
  log(t + ".", "ok"); avisar(t + ".");
  guardar(); render();
}
function renovarGenero() {
  if (ocupado || !S.tienda) return;
  const p = S.players[S.turno], c = costeRenovar();
  if (p.oro < c) { fraseTendero("pobre"); guardar(); return render(); }
  p.oro -= c;
  anotar("gastado", c);
  S.tienda.renovado = (S.tienda.renovado || 0) + 1;
  S.tienda.stock = (S.tienda.stock || []).filter(x => x.fijo).concat(generarGenero(S.tienda.clave).filter(x => !x.fijo));
  fraseTendero("renovar");
  log(`${p.nombre} paga ${c} po para ver más género.`, "esc");
  sonar("moneda");
  guardar(); render();
}
function terminarCompras() {
  if (ocupado || !S.tienda) return;
  const tienda = S.tienda;
  tienda.pos++;
  if (tienda.pos >= tienda.cola.length) { S.turno = tienda.cola[0]; S.resultado = { ok: true, tipo: "tienda", efectos: [] }; return continuar(); }
  S.turno = tienda.cola[tienda.pos];
  guardar(); render();
}
function usarFuera(id, i) {
  if (ocupado || S.combate || !puedoActuar() || !S.zurron[id]) return;
  const p = S.players[i];
  if (!p || p.alma >= maxAlma(p) || (p.alma <= 0 && id !== "superior")) return;
  S.zurron[id]--;
  const real = curar(p, id === "pocion" ? 8 : maxAlma(p));
  log(`${p.nombre} bebe ${OBJETOS[id].nombre.toLowerCase()}: +${real} PG.`, "ok");
  fx({ tipo: "cura", objetivo: "h" + i }); fx({ tipo: "numero", objetivo: "h" + i, texto: "+" + real, color: RP.hoja[4] });
  guardar(); render();
}
/* Consumibles de grupo que valen dentro y fuera de combate. Devuelven qué ha pasado. */
function consumibleDeGrupo(k) {
  if (k === "remedio") {
    S.players.forEach((x, i) => { if (x.alma <= 0) return; Object.keys(x.est || {}).forEach(e => { if (!BUENOS.includes(e)) delete x.est[e]; }); const cu = curar(x, 5); fx({ tipo: "cura", objetivo: "h" + i }); if (cu) fx({ tipo: "numero", objetivo: "h" + i, texto: "+" + cu, color: RP.hoja[4] }); });
    return "el grupo se limpia de males y cura 5 PG";
  }
  if (k === "elixir") { S.players.forEach((x, i) => { if (x.alma > 0) { x.pm = pmMax(x); fx({ tipo: "magia", objetivo: "h" + i, rampa: RP.mar }); } }); return "todo el grupo recupera el maná"; }
  if (k === "campanilla") {
    const caido = S.players.find(x => x.alma <= 0), q = caido || masHerido(), qi = idx(q);
    q.alma = Math.max(q.alma, Math.min(maxAlma(q), q.alma + Math.ceil(maxAlma(q) / 2)));
    if (q.est) Object.keys(q.est).forEach(e => { if (!BUENOS.includes(e)) delete q.est[e]; });
    fx({ tipo: "cura", objetivo: "h" + qi }); fx({ tipo: "numero", objetivo: "h" + qi, texto: caido ? "¡EN PIE!" : "+" + Math.ceil(maxAlma(q) / 2), color: RP.bronce[4], fila: 1 });
    return caido ? `la campanilla suena y ${q.nombre} se levanta con ${q.alma} PG` : `${q.nombre} recupera la mitad de sus PG`;
  }
  return "";
}
/* Objetos del zurrón que se usan en el mapa (brújula, mapa del tesoro, cebo, dado…). */
function candidatosTesoro() {
  const m = S.mapa, a = m && m.filas[m.fila] && m.filas[m.fila][m.col];
  return a ? a.sig.map(j => m.filas[m.fila + 1][j]).filter(n => n && !["jefe", "tienda", "tesoro", "hoguera"].includes(n.tipo)) : [];
}
function puedeUsarMapa(k) {
  if (!S || S.combate || S.derrota || S.final || !(S.zurron[k] > 0)) return false;
  const enMapa = S.modo === "mapa" && !!S.mapa;
  if (k === "brujula") return enMapa && !S.mapa.revelado;
  if (k === "mapa_tesoro") return enMapa && candidatosTesoro().length > 0;
  if (k === "cebo") return enMapa;
  if (k === "dado") return !S.dadoTrucado;
  if (k === "campanilla") return S.players.some(p => p.alma <= 0);
  if (k === "remedio") return S.players.some(p => p.alma > 0 && (p.alma < maxAlma(p) || Object.keys(p.est || {}).some(e => !BUENOS.includes(e))));
  if (k === "elixir") return S.players.some(p => p.alma > 0 && (p.pm || 0) < pmMax(p));
  return false;
}
function usarMapa(k) {
  if (ocupado || !puedoActuar() || !puedeUsarMapa(k)) return;
  S.zurron[k]--;
  let t = "";
  if (k === "brujula") { S.mapa.revelado = true; t = "La aguja gira y señala cada camino: ya sabéis qué os espera en este acto."; }
  if (k === "mapa_tesoro") { const n = azarDe(candidatosTesoro()); n.tipo = "tesoro"; n.revelado = true; n.rasgo = null; n.pista = "Una X pintada en el mapa"; t = "Seguís las marcas del mapa: uno de los próximos caminos esconde un cofre."; }
  if (k === "cebo") {
    log("Dejáis el cebo en el suelo… y algo con dientes se acerca relamiéndose.", "ko");
    S.siguiente = [{ pelea: "mimico", cebo: true }];
    return procesarSiguiente();
  }
  if (k === "dado") { S.dadoTrucado = true; t = "Guardáis el dado trucado: la próxima tirada de un héroe será un 20."; }
  if (["campanilla", "remedio", "elixir"].includes(k)) t = consumibleDeGrupo(k).replace(/^./, x => x.toUpperCase()) + ".";
  log(`${OBJETOS[k].nombre}: ${t}`, "ok");
  fx({ tipo: "anuncio", texto: OBJETOS[k].nombre, sub: t, tono: "cura" });
  guardar(); render();
}
function htmlZurronMapa() {
  const usa = TIENDA.USO_MAPA.filter(k => S.zurron[k] > 0);
  if (!usa.length && !S.dadoTrucado) return "";
  const mio = turnoMio() && !esperandoHost;
  return `<div class="menu zurron-mapa">${S.dadoTrucado ? `<p class="quien">Dado trucado preparado: la próxima tirada será un 20.</p>` : ""}${usa.map(k => boton(`data-juego="usarmapa" data-v="${k}" data-tipo="apoyo"`, OBJETOS[k].nombre, `×${S.zurron[k]}`, OBJETOS[k].desc, !mio || !puedeUsarMapa(k))).join("")}</div>`;
}

/* ---------- Combate ---------- */
/* Estados que pueden sufrir héroes y enemigos (turnos restantes en obj.est). */
/* Sucesos del campo de batalla: aparecen a veces y cualquiera puede aprovecharlos en vez de atacar. */
const SUCESOS_CAMPO = {
  lampara: { nombre: "Lámpara colgante", verbo: "Derribarla", desc: "Cae sobre todos los enemigos", mini: "diana", actos: [1, 2], area: true, dado: [2, 6], tipo: "fisica", estado: ["paralisis", 1, 0.35], icono: "tesoro" },
  barril: { nombre: "Barril de aceite", verbo: "Hacerlo rodar", desc: "Revienta en llamas contra todos", mini: "carga", actos: [0, 1, 3], area: true, dado: [2, 4], tipo: "arcana", estado: ["quemadura", 2, 0.7], icono: "hoguera" },
  rocas: { nombre: "Rocas sueltas", verbo: "Provocar el derrumbe", desc: "Aplasta al objetivo", mini: "frenesi", actos: [0, 3, 4], dado: [3, 6], tipo: "fisica", estado: ["paralisis", 1, 0.5], icono: "combate" },
  fuente: { nombre: "Fuente bendita", verbo: "Beber y repartir", desc: "Cura a todo el grupo", mini: "flujo", actos: [0, 1, 2, 4], cura: [2, 4], icono: "hoguera" },
  cofre: { nombre: "Cofre que se escurre", verbo: "Atraparlo", desc: "Oro para todo el grupo", mini: "debil", actos: [0, 1, 2, 3, 4], oro: [6, 14], icono: "tesoro" },
  runa: { nombre: "Runa de poder", verbo: "Trazarla", desc: "Maná para todos y energía de equipo", mini: "trazo", actos: [1, 2, 4], pm: 3, equipo: 35, icono: "misterio" },
  cadenas: { nombre: "Cadenas del techo", verbo: "Soltarlas", desc: "Enredan y debilitan a los enemigos", mini: "combo", actos: [1, 2], area: true, estado: ["debil", 3, 1], icono: "altar" },
  colmena: { nombre: "Nido de avispas", verbo: "Tirarlo", desc: "Envenena a los enemigos", mini: "diana", actos: [0], area: true, dado: [1, 4], tipo: "fisica", estado: ["veneno", 3, 0.8], icono: "evento" },
  grieta: { nombre: "Grieta de lava", verbo: "Abrirla", desc: "Quema al objetivo", mini: "carga", actos: [3, 4], dado: [3, 8], tipo: "arcana", estado: ["quemadura", 3, 0.8], icono: "hoguera" }
};
/* Rachas: los minijuegos bien hechos seguidos dan +1 de daño por nivel (hasta +3); uno fallado la corta. */
function rachar(i, q) {
  const c = S.combate;
  if (!c) return 0;
  c.racha = c.racha || {};
  const antes = c.racha[i] || 0, ahora = q === 2 ? Math.min(5 + pasivas(S.players[i]).racha, antes + 1) : q === 0 ? 0 : antes;
  c.racha[i] = ahora;
  if (ahora >= 3 && ahora > antes) fx({ tipo: "numero", objetivo: "h" + i, texto: `RACHA ×${ahora}`, color: RP.fuego[3], fila: 2 });
  if (antes >= 3 && !ahora) log(`${S.players[i].nombre} pierde la racha.`, "esc");
  return ahora;
}
const bonoRacha = i => Math.min(3 + pasivas(S.players[i]).racha, (S.combate && S.combate.racha && S.combate.racha[i]) || 0);
const ESTADOS = {
  veneno: { nombre: "Veneno", verbo: "envenena", color: "#7bdc5a", desc: "Pierde PG al empezar su turno." },
  quemadura: { nombre: "Quemadura", verbo: "quema", color: "#ff8a3d", desc: "Pierde 1d6 PG por turno y no puede regenerarse." },
  sangrado: { nombre: "Sangrado", verbo: "hace sangrar", color: "#ff5a6e", desc: "Pierde 2 PG por turno." },
  paralisis: { nombre: "Parálisis", verbo: "paraliza", color: "#ffd84a", desc: "Pierde su próximo turno." },
  congelado: { nombre: "Congelado", verbo: "congela", color: "#7fd8ff", desc: "Pierde su turno y, mientras tanto, recibe un 50 % más de daño." },
  debil: { nombre: "Debilitado", verbo: "debilita", color: "#b9a0ff", desc: "−2 para atacar." },
  maldito: { nombre: "Maldito", verbo: "maldice", color: "#c27bff", desc: "Recibe +2 de cada golpe." },
  ciego: { nombre: "Cegado", verbo: "ciega", color: "#d6daf0", desc: "Falla la mitad de sus ataques." },
  regen: { nombre: "Regeneración", verbo: "regenera", color: "#3ddc97", desc: "Recupera 3 PG por turno." },
  provocando: { nombre: "Desafiante", verbo: "desafía", color: "#ff9f5a", desc: "Los enemigos van a por él y tiene +2 a la CA." },
  roca: { nombre: "Piel de piedra", verbo: "endurece", color: "#c9b8a0", desc: "Recibe 3 de daño menos por golpe." },
  inspirado: { nombre: "Inspirado", verbo: "inspira", color: "#ffd76a", desc: "+2 para atacar y +2 al daño." },
  gigante: { nombre: "Gigante", verbo: "agiganta", color: "#ffb347", desc: "Hace el doble de daño con sus habilidades." }
};
const BUENOS = ["regen", "provocando", "roca", "inspirado", "gigante"];
const TIMIDOS = ["paralisis", "congelado"];
const FIN_DE_TURNO = ["ciego", "debil", "maldito", "provocando", "roca", "inspirado", "gigante"];
function finTurnoEstados(obj) {
  const e = obj && obj.est;
  if (!e) return;
  FIN_DE_TURNO.forEach(k => { if (e[k] && e[k] < 90) { e[k]--; if (e[k] <= 0) delete e[k]; } });
}
/* Lo que pasa cuando un héroe llega a 0 PG: Aguante del semiorco, amuleto del fénix o caída. */
function caidaHeroe(i) {
  const p = S.players[i], c = S.combate;
  if (!p || p.alma > 0) return "";
  if (p.raza === "semiorco" && !(p.fl || {}).aguante) { p.fl = p.fl || {}; p.fl.aguante = true; p.alma = 1; return `. ${p.nombre} aguanta con 1 PG`; }
  if (objEspecial(p, "reloj") && !(p.fl || {}).reloj) { p.fl = p.fl || {}; p.fl.reloj = true; p.alma = Math.ceil(maxAlma(p) / 2); fx({ tipo: "cura", objetivo: "h" + i }); fx({ tipo: "numero", objetivo: "h" + i, texto: "¡TIEMPO ATRÁS!", color: RP.mar[4], fila: 2 }); return `. ¡El reloj de arena se rebobina y ${p.nombre} recupera ${p.alma} PG!`; }
  if (objEspecial(p, "fenix") && !(p.fl || {}).fenix) { p.fl = p.fl || {}; p.fl.fenix = true; p.alma = 1; fx({ tipo: "cura", objetivo: "h" + i }); return `. ¡El amuleto del fénix arde y ${p.nombre} sigue en pie!`; }
  if (reliquia("pluma") && S.plumaActo !== S.acto) { S.plumaActo = S.acto; p.alma = Math.ceil(maxAlma(p) / 2); fx({ tipo: "cura", objetivo: "h" + i }); fx({ tipo: "numero", objetivo: "h" + i, texto: "¡PLUMA DE FÉNIX!", color: RP.fuego[3], fila: 2 }); return `. ¡La pluma de fénix arde y ${p.nombre} se levanta con ${p.alma} PG!`; }
  if (MEC) { const sv = MEC.salvarHeroe(i); if (sv) return sv; } /* [MECÁNICAS] vínculo «inseparables» */
  if (VB) { const sv = VB.salvar(S, i); if (sv) return sv; } /* [VILLABRUMA] Gracia de Solara (templo III) */
  if (c) c.caidos++;
  if (MEC) MEC.alCaer(i); /* [MECÁNICAS] furia vengadora */
  return `. ¡${p.nombre} cae!`;
}
/* Ataque especial de cada monstruo: cada N rondas sustituye a su primer ataque. */
const ESPECIALES = {
  rata: { nombre: "Mordisco infecto", cada: 2, estado: ["veneno", 2, 0.8] },
  goblin: { nombre: "Puñalada sucia", cada: 2, estado: ["sangrado", 2, 0.8] },
  kobold: { nombre: "Red de trampero", cada: 3, estado: ["paralisis", 1, 0.7], sinDano: true },
  lobo: { nombre: "Desgarro", cada: 2, estado: ["sangrado", 2, 0.7] },
  osolechuza: { nombre: "Abrazo de oso", cada: 3, estado: ["paralisis", 1, 0.6], mult: 1.5 },
  esqueleto: { nombre: "Golpe de escudo", cada: 3, estado: ["paralisis", 1, 0.5] },
  cubo: { nombre: "Engullir", cada: 3, estado: ["veneno", 3, 1], mult: 1.3 },
  mimico: { nombre: "Lengua pegajosa", cada: 2, estado: ["paralisis", 1, 0.7] },
  armadura: { nombre: "Tajo pesado", cada: 3, estado: ["sangrado", 2, 1], mult: 1.5 },
  elemental: { nombre: "Llamarada", cada: 2, estado: ["quemadura", 2, 0.8], todos: true, mult: 0.6 },
  golem: { nombre: "Puño sísmico", cada: 3, estado: ["paralisis", 1, 0.35], todos: true, mult: 0.6 },
  trol: { nombre: "Garrazo", cada: 2, estado: ["sangrado", 2, 0.8] },
  liche: { nombre: "Toque helado", cada: 2, estado: ["congelado", 1, 0.6] },
  vampiro: { nombre: "Mordisco", cada: 2, estado: ["sangrado", 2, 0.8], mult: 1.2 },
  dragon: { nombre: "Coletazo", cada: 2, estado: ["paralisis", 1, 0.4], mult: 1.3 },
  diablillo: { nombre: "Pinchazo ígneo", cada: 2, estado: ["quemadura", 2, 0.9] },
  arana: { nombre: "Picadura", cada: 2, estado: ["veneno", 3, 1], extra: ["paralisis", 1, 0.4] },
  sombra: { nombre: "Toque gélido", cada: 2, estado: ["debil", 3, 1], extra: ["ciego", 2, 0.6] },
  devorador: { nombre: "Mirada del vacío", cada: 2, estado: ["ciego", 2, 0.8], extra: ["maldito", 3, 0.6], mult: 1.2 }
};
const ESTADO_AREA = { dragon: ["quemadura", 2, 1], devorador: ["ciego", 1, 1], liche: ["debil", 2, 0.5] };
const textoEstado = ([k, t, prob]) => `${ESTADOS[k].verbo}${prob < 1 ? ` (${Math.round(prob * 100)} %)` : ""}`;
/* Pone un estado; los elfos no se dejan paralizar ni congelar. Devuelve si ha prendido. */
function ponerEstado(obj, k, turnos, esHeroe, id) {
  if (!obj || !ESTADOS[k]) return false;
  if (esHeroe && k === "quemadura" && objEspecial(obj, "egida")) return false;
  if (esHeroe && TIMIDOS.includes(k) && obj.raza === "elfo") { log(`${obj.nombre} se libra: linaje feérico.`, "ok"); return false; }
  /* Los jefes no se dejan paralizar ni congelar dos rondas seguidas. */
  if (!esHeroe && obj.jefe && TIMIDOS.includes(k) && S.combate) {
    if ((obj.inmuneHasta ?? -9) >= S.combate.ronda) { fx({ tipo: "numero", objetivo: id, texto: "INMUNE", color: RP.hueso[3], fila: 2 }); log(`${obj.nombre} se sacude el efecto: ¡inmune por ahora!`, "ko"); return false; }
    obj.inmuneHasta = S.combate.ronda + 2;
  }
  obj.est = obj.est || {};
  obj.est[k] = Math.max(obj.est[k] || 0, turnos);
  if (!esHeroe && Object.keys(obj.est).length >= 3) fx({ tipo: "logro", id: "estados" });
  fx({ tipo: "numero", objetivo: id, texto: ESTADOS[k].nombre.toUpperCase(), color: ESTADOS[k].color, fila: 2 });
  return true;
}
/* Daño de estados y paso del tiempo al empezar el turno de alguien. Devuelve true si pierde el turno. */
function tickEstados(obj, esHeroe, id) {
  const e = obj.est || {}, partes = [];
  const herir = (n, k) => {
    if (esHeroe) obj.alma = Math.max(0, obj.alma - n); else obj.hp = Math.max(0, obj.hp - n);
    fx({ tipo: "numero", objetivo: id, texto: "-" + n, color: ESTADOS[k].color });
    partes.push(`${ESTADOS[k].nombre.toLowerCase()} ${n}`);
  };
  const a = Math.max(0, S.acto);
  if (e.veneno) herir(2 + a, "veneno");
  if (e.quemadura) herir(d(6) + Math.floor(a / 2), "quemadura");
  if (e.sangrado) herir(2 + Math.floor(a / 2), "sangrado");
  if (e.regen && (esHeroe ? obj.alma : obj.hp) > 0) {
    const cu = esHeroe ? curar(obj, 3) : 0;
    if (cu) { fx({ tipo: "numero", objetivo: id, texto: "+" + cu, color: ESTADOS.regen.color }); partes.push(`regenera ${cu}`); }
  }
  if (partes.length) log(`${obj.nombre}: ${partes.join(", ")}.`, esHeroe ? "ko" : "ok");
  if (esHeroe && obj.alma <= 0) caidaHeroe(S.players.indexOf(obj));
  const pierde = !!(e.paralisis || e.congelado) && (esHeroe ? obj.alma > 0 : obj.hp > 0);
  /* Daño en el tiempo y bloqueos se gastan al empezar; ceguera, debilidad y maldición, al acabar su turno. */
  for (const k of Object.keys(e)) { if (FIN_DE_TURNO.includes(k)) continue; e[k]--; if (e[k] <= 0) delete e[k]; }
  if (pierde) log(`${obj.nombre} no puede moverse y pierde el turno.`, esHeroe ? "ko" : "ok");
  return pierde;
}
const DIFICULTADES = {
  /* [MODOS] Cuento: sin muerte permanente (modos.js levanta a los caídos y repite la pelea perdida). */
  cuento: { nombre: "Cuento", desc: "Para jugar en familia: nadie muere. Los caídos se levantan tras cada pelea y, si caéis todos, se vuelve a intentar.", hp: 0.85, dano: 0, atk: 0, jefe: 1, runas: 0.3 },
  facil: { nombre: "Aventurero", desc: "Para disfrutar de la historia.", hp: 1.1, dano: 0, atk: 0, jefe: 1.2, runas: 0.5 },
  normal: { nombre: "Héroe", desc: "El reto pensado para el juego.", hp: 1.35, dano: 2, atk: 1, jefe: 1.45, runas: 1 },
  dificil: { nombre: "Pesadilla", desc: "Enemigos más duros y acampar cuesta el doble de comida.", hp: 1.8, dano: 3, atk: 2, jefe: 1.6, runas: 2 }
};
const dif = () => DIFICULTADES[S && S.dificultad] || DIFICULTADES.normal;
/* Enemigos menores que acompañan al principal en cada acto. */
const ESBIRROS = [["rata", "lobo"], ["rata", "esqueleto"], ["esqueleto", "lobo"], ["kobold", "elemental"], ["diablillo", "sombra"]];
const NOMBRE_ESBIRRO = { rata: "Rata gigante", kobold: "Kobold", esqueleto: "Esqueleto", lobo: "Huargo", elemental: "Chispa ígnea", goblin: "Goblin", diablillo: "Diablillo", sombra: "Sombra", arana: "Arañuela" };
/* Segunda fase de los jefes: al bajar a media vida cambian de táctica. */
const FASES = {
  trol: { txt: "El trol arranca un pilar del puente y entra en furia", cambia: r => { r.ataques++; r.regenera = 5; } },
  liche: { txt: "Malakar alza a sus guardianes de la tumba", invoca: ["esqueleto", "esqueleto"], cambia: r => { r.area = { cada: 2, dado: 6, txt: "Malakar lanza un rayo necrótico contra todo el grupo" }; } },
  vampiro: { txt: "Varkhul llama a sus lobos y su sed se vuelve insaciable", invoca: ["lobo"], cambia: r => { r.atk++; r.drena = true; } },
  devorador: { txt: "Nhazgul devora la luz y llama a sus siervos del vacío", invoca: ["sombra", "diablillo"], cambia: r => { r.atk++; r.area = { cada: 2, dado: 10, txt: "Nhazgul abre su ojo y la luz se apaga" }; } },
  dragon: { txt: "Ignárax alza el vuelo: las armas apenas le alcanzan", cambia: r => { r.resiste = "fisica"; r.debil = null; r.area = { cada: 2, dado: 8, txt: "Ignárax escupe fuego desde el cielo" }; } }
};
/* ---------- Mascotas: se consiguen con decisiones y actúan solas una vez por ronda ---------- */
const MASCOTAS_DEF = {
  lobezno: { nombre: "Lobezno", ataque: "Mordisco", tipo: "fisica", dado: [1, 6], aplica: ["sangrado", 2, 0.4], desc: "Muerde y hace sangrar." },
  buho: { nombre: "Búho", ataque: "Picotazo a los ojos", tipo: "fisica", dado: [1, 4], aplica: ["ciego", 1, 0.5], desc: "Picotea los ojos: ciega." },
  diablillo: { nombre: "Diablillo", ataque: "Chispa infernal", tipo: "arcana", dado: [1, 6], aplica: ["quemadura", 2, 0.5], desc: "Lanza chispas que queman." },
  gato: { nombre: "Gato negro", ataque: "Zarpazo", tipo: "fisica", dado: [1, 6], oro: 3, desc: "Araña y encuentra monedas tras cada combate." },
  dragoncito: { nombre: "Dragoncito", ataque: "Bocanada de fuego", tipo: "arcana", dado: [1, 8], aplica: ["quemadura", 2, 0.4], area: true, desc: "Escupe fuego a todos los enemigos." },
  babosa: { nombre: "Babosa amiga", ataque: "Baba curativa", cura: 4, desc: "Cura al aliado más herido." },
  espiritu: { nombre: "Fuego fatuo", ataque: "Luz fatua", tipo: "sagrada", dado: [1, 6], pm: 2, desc: "Daño sagrado y devuelve maná." }
};
function adoptarMascota(k) {
  if (!MASCOTAS_DEF[k]) return;
  const antes = S.mascota && MASCOTAS_DEF[S.mascota.clave];
  S.mascota = { clave: k };
  log(`${MASCOTAS_DEF[k].nombre} se une al grupo${antes ? ` (${antes.nombre} se queda atrás)` : ""}.`, "nivel");
  fx({ tipo: "nivel", texto: "¡Nueva mascota!", sub: `${MASCOTAS_DEF[k].nombre}: ${MASCOTAS_DEF[k].desc}` });
}
/* Compañeros de viaje: PNJ que se unen unos combates y actúan solos una vez por ronda. */
const COMPANEROS = {
  ulrika: { nombre: "Ulrika Mediaoreja", sprite: "forastero", desc: "Mercenaria de un solo ojo y peor humor.", ataque: "Tajo de mercenaria", tipo: "fisica", dado: [1, 10], combates: 3, coste: 12, texto: "Una mercenaria con media oreja os corta el paso: «Tres peleas, doce monedas por cabeza y no hago preguntas.»" },
  fizwick: { nombre: "Fizwick", sprite: "gnomo", desc: "Gnomo inventor con bombas de dudosa fiabilidad.", ataque: "Bomba casera", tipo: "arcana", dado: [1, 6], area: true, aplica: ["quemadura", 2, 0.4], combates: 3, coste: 10, texto: "Fizwick asoma de un matorral con una mochila que hace tic-tac: «¿Necesitáis artillería? Cobro en monedas y en paciencia.»" },
  thrain: { nombre: "Thrain", sprite: "herrero", desc: "Herrero enano que pega como trabaja.", ataque: "Martillazo", tipo: "fisica", dado: [2, 6], aplica: ["paralisis", 1, 0.25], combates: 3, coste: 14, texto: "Thrain se cuelga el martillo al hombro: «Mi forja puede esperar. Esos bichos, no. Pagad y voy.»" },
  sauce: { nombre: "Sauce", sprite: "driada", desc: "Dríada que cura heridas con savia y canciones.", ataque: "Savia curativa", cura: [2, 4], combates: 3, coste: 10, texto: "Una dríada os sigue entre los árboles: «Vuestras heridas huelen a muerte. Dejadme acompañaros un trecho.»" },
  ascua: { nombre: "Ascua", sprite: "forastero", desc: "El forastero de las brasas. Nadie sabe qué quiere.", ataque: "Lengua de fuego", tipo: "arcana", dado: [2, 6], aplica: ["quemadura", 2, 0.6], combates: 2, coste: 0, texto: "Ascua aparece junto al fuego, como siempre: «Caminaré con vosotros un rato. No me deis las gracias todavía.»" }
};
/* Campañas: compañeros propios de cada trama (Nieve, Ysolde, Bastian, Rasca, Corvo). */
if (typeof CAMPANAS !== "undefined") Object.assign(COMPANEROS, CAMPANAS.COMPANEROS);
/* [COMPAÑEROS] companeros.js: más compañeros, y todos pasan a ser miembros del grupo con PG, lealtad y muerte. */
if (typeof COMPANEROS_X !== "undefined") Object.assign(COMPANEROS, COMPANEROS_X.NUEVOS);
const hayHuecoCompa = () => (typeof COMPANEROS_X !== "undefined" ? COMPANEROS_X.hayHueco(S) : !S.companero);
function unirCompanero(id, out = []) {
  if (typeof COMPANEROS_X !== "undefined") return COMPANEROS_X.reclutar(S, id, null, out); /* [COMPAÑEROS] */
  const C = COMPANEROS[id];
  if (!C) return;
  S.companero = { clave: id, quedan: C.combates + (VB ? VB.extraCompanero(S) : 0) }; /* [VILLABRUMA] taberna III */
  out.push(`${C.nombre} se une`);
  log(`${C.nombre} se une al grupo durante ${C.combates} combates.`, "nivel");
  fx({ tipo: "anuncio", texto: `${C.nombre} se une`, sub: C.desc, tono: "turno" });
}
function companeroActua(a) {
  if (typeof COMPANEROS_X !== "undefined") return COMPANEROS_X.actuar(S, a); /* [COMPAÑEROS] cada uno con su carácter */
  const c = S.combate, A = S.companero, C = A && COMPANEROS[A.clave];
  if (!C) return;
  const bono = Math.max(0, S.acto) * 2 + Math.floor(S.players.reduce((a, p) => a + p.nivel, 0) / S.players.length / 2);
  fx({ tipo: "anuncio", texto: C.ataque, sub: C.nombre, tono: C.cura ? "cura" : C.tipo });
  if (C.cura) {
    const objetivos = S.players.filter(p => p.alma > 0), partes = [];
    objetivos.forEach(p => { const cu = curar(p, tirar(C.cura[0], C.cura[1], Math.floor(bono / 2))); if (cu) { fx({ tipo: "cura", objetivo: "h" + idx(p) }); partes.push(`${p.nombre} +${cu}`); } });
    log(`${C.nombre}: ${C.ataque} → ${partes.join(", ") || "nadie herido"}.`, "ok");
    return;
  }
  const t = objetivoValido(c.objetivo), blancos = C.area ? vivosR() : [t], partes = [];
  fx({ tipo: "ataque", actor: "c", objetivo: "e" + t, corre: C.tipo === "fisica" });
  blancos.forEach(k => {
    const r = c.rivales[k];
    if (!r || r.hp <= 0) return;
    if (C.tipo !== "fisica") fx({ tipo: "proyectil", actor: "c", objetivo: "e" + k, forma: "orbe", rampa: RP.fuego, elem: "fuego" });
    partes.push(danarRival(k, tirar(C.dado[0], C.dado[1], bono), C.tipo, false));
    if (C.aplica && r.hp > 0 && Math.random() < C.aplica[2] && ponerEstado(r, C.aplica[0], C.aplica[1], false, "e" + k)) partes.push(ESTADOS[C.aplica[0]].nombre.toLowerCase());
  });
  log(`${C.nombre}: ${C.ataque} → ${partes.join(" · ")}`, "ok");
}
function mascotaActua() {
  const c = S.combate, M = S.mascota && MASCOTAS_DEF[S.mascota.clave];
  if (!M) return;
  const bono = Math.max(0, S.acto) + Math.floor(S.players.reduce((a, p) => a + p.nivel, 0) / S.players.length / 3);
  fx({ tipo: "anuncio", texto: M.ataque, sub: M.nombre, tono: M.cura ? "cura" : M.tipo || "apoyo" });
  fx({ tipo: "ataque", actor: "m" });
  if (M.cura) {
    const q = masHerido(), qi = idx(q);
    if (q && q.alma > 0) { const cu = curar(q, M.cura + bono); fx({ tipo: "cura", objetivo: "h" + qi }); fx({ tipo: "numero", objetivo: "h" + qi, texto: "+" + cu, color: RP.hoja[4] }); log(`${M.nombre}: ${M.ataque} → ${q.nombre} +${cu} PG.`, "ok"); }
    return;
  }
  const blancos = M.area ? vivosR() : [objetivoValido(c.objetivo)], partes = [];
  blancos.forEach(k => {
    const r = c.rivales[k];
    if (!r || r.hp <= 0) return;
    fx({ tipo: "proyectil", actor: "m", objetivo: "e" + k, forma: M.tipo === "fisica" ? "flecha" : "orbe", rampa: M.tipo === "sagrada" ? RP.bronce : RP.fuego });
    partes.push(danarRival(k, tirar(M.dado[0], M.dado[1], bono), M.tipo, false));
    if (M.aplica && r.hp > 0 && Math.random() < M.aplica[2] && ponerEstado(r, M.aplica[0], M.aplica[1], false, "e" + k)) partes.push(ESTADOS[M.aplica[0]].nombre.toLowerCase());
  });
  if (M.pm) { const q = S.players.filter(p => p.alma > 0).sort((a, b) => a.pm / pmMax(a) - b.pm / pmMax(b))[0]; if (q) { q.pm = Math.min(pmMax(q), q.pm + M.pm); partes.push(`${q.nombre} +${M.pm} PM`); } }
  log(`${M.nombre}: ${M.ataque} → ${partes.join(" · ")}`, "ok");
}

/* ---------- Ataques en equipo: se cargan golpeando, combinando y defendiendo. Dependen de la clase y la raza. ---------- */
const ETIQUETA_CLASE = { guerrero: "marcial", barbaro: "marcial", picaro: "sigilo", explorador: "sigilo", mago: "arcano", brujo: "arcano", clerigo: "divino", bardo: "arte", mascota: "salvaje" };
const DUOS = {
  "marcial+marcial": { nombre: "Carga de titanes", tipo: "fisica", dado: [4, 8], aplica: ["paralisis", 1, 1] },
  "marcial+sigilo": { nombre: "Pinza mortal", tipo: "fisica", dado: [3, 10], aplica: ["sangrado", 3, 1] },
  "arcano+marcial": { nombre: "Filo arcano", tipo: "arcana", dado: [4, 8], aplica: ["quemadura", 2, 1] },
  "divino+marcial": { nombre: "Martillo del alba", tipo: "sagrada", dado: [4, 8], aplica: ["ciego", 2, 1] },
  "arte+marcial": { nombre: "Himno de batalla", tipo: "fisica", dado: [3, 8], cura: 6 },
  "sigilo+sigilo": { nombre: "Lluvia de dagas", tipo: "fisica", dado: [2, 8], area: true, aplica: ["sangrado", 2, 1] },
  "arcano+sigilo": { nombre: "Flechas de sombra", tipo: "arcana", dado: [3, 8], area: true, aplica: ["ciego", 1, 1] },
  "divino+sigilo": { nombre: "Juicio silencioso", tipo: "sagrada", dado: [3, 10], aplica: ["paralisis", 1, 1] },
  "arte+sigilo": { nombre: "Distracción perfecta", tipo: "fisica", dado: [3, 10], aplica: ["paralisis", 1, 1] },
  "arcano+arcano": { nombre: "Tormenta de maná", tipo: "arcana", dado: [3, 8], area: true, aplica: ["quemadura", 2, 1] },
  "arcano+divino": { nombre: "Eclipse", tipo: "arcana", dado: [3, 8], area: true, aplica: ["maldito", 3, 1] },
  "arcano+arte": { nombre: "Sinfonía arcana", tipo: "arcana", dado: [3, 8], area: true, aplica: ["paralisis", 1, 0.5] },
  "divino+divino": { nombre: "Coro celestial", tipo: "sagrada", dado: [3, 8], area: true, cura: 8 },
  "arte+divino": { nombre: "Canto de Solara", tipo: "sagrada", dado: [2, 8], area: true, cura: 10 },
  "arte+arte": { nombre: "Dúo legendario", tipo: "arcana", dado: [3, 8], area: true, aplica: ["debil", 3, 1] }
};
const DUO_SALVAJE = { nombre: "Ataque salvaje", tipo: "fisica", dado: [3, 8], aplica: ["sangrado", 2, 1] };
/* La raza de quien lanza el ataque le da su sello. */
const SELLO_RAZA = {
  humano: { sufijo: "", nota: "recupera parte de la energía", recarga: 30 }, elfo: { sufijo: " élfico", nota: "+3 a la precisión", precision: 3 },
  enano: { sufijo: " enano", nota: "+25 % de daño", mult: 1.25 }, mediano: { sufijo: " afortunado", nota: "30 % de crítico", critico: 0.3 },
  semiorco: { sufijo: " brutal", nota: "+30 % de daño", mult: 1.3 }, tiefling: { sufijo: " infernal", nota: "maldice", extra: ["maldito", 3] },
  draconido: { sufijo: " dracónico", nota: "quema", extra: ["quemadura", 2] }, gnomo: { sufijo: " ingenioso", nota: "debilita", extra: ["debil", 3] }
};
const nombreCompa = a => (typeof COMPANEROS_X !== "undefined" ? COMPANEROS_X.nombreTurno(S, a) : (COMPANEROS[(S.companero || {}).clave] || { nombre: "Compañero" }).nombre);
function companero(p) {
  const i = S.players.indexOf(p);
  for (let k = 1; k < S.players.length; k++) { const q = S.players[(i + k) % S.players.length]; if (q.alma > 0) return q; }
  return S.mascota ? { nombre: MASCOTAS_DEF[S.mascota.clave].nombre, clase: "mascota", mascota: true } : null;
}
function ataqueEquipo(p) {
  const q = companero(p);
  if (!q) return null;
  const clave = [ETIQUETA_CLASE[p.clase], ETIQUETA_CLASE[q.clase]].sort().join("+");
  const base = q.mascota ? DUO_SALVAJE : DUOS[clave] || DUO_SALVAJE, sello = SELLO_RAZA[p.raza] || {};
  return Object.assign({}, base, { nombre: base.nombre + (sello.sufijo || ""), con: q, sello });
}
/* Élites con modificador y jefes con variante: el mismo enemigo nunca pelea igual dos veces. */
const MODS_ELITE = {
  llamas: { nombre: "en llamas", desc: "Sus golpes queman", aplica: r => { r.golpeEstado = ["quemadura", 2, 0.45]; } },
  acorazado: { nombre: "acorazado", desc: "+3 a la CA", aplica: r => { r.caExtra = 3; } },
  veloz: { nombre: "veloz", desc: "Ataca una vez más por ronda", aplica: r => { r.ataques++; } },
  vampirico: { nombre: "vampírico", desc: "Se cura con lo que hiere", aplica: r => { r.drena = true; } },
  regenerador: { nombre: "regenerador", desc: "Recupera 4 PG por turno", aplica: r => { r.regenera = Math.max(r.regenera, 4); } },
  espinoso: { nombre: "espinoso", desc: "Quien le pega cuerpo a cuerpo recibe 2", aplica: r => { r.espinoso = 2; } },
  gigante: { nombre: "gigante", desc: "+40 % de vida y +2 al daño", aplica: r => { r.hp = r.hpMax = Math.round(r.hpMax * 1.4); r.danoExtra += 2; } }
};
const VARIANTES_JEFE = {
  trol: [{ sufijo: "de piedra", desc: "Resiste lo físico y se regenera más; la magia lo agrieta", aplica: r => { r.resiste = "fisica"; r.debil = "arcana"; r.regenera += 2; } },
    { sufijo: "de las ciénagas", desc: "Sus golpes envenenan", aplica: r => { r.golpeEstado = ["veneno", 3, 0.6]; } },
    { sufijo: "bicéfalo", desc: "Dos cabezas: ataca una vez más por ronda", aplica: r => { r.ataques++; } }],
  liche: [{ sufijo: "del hielo eterno", desc: "Sus golpes congelan", aplica: r => { r.golpeEstado = ["congelado", 1, 0.3]; } },
    { sufijo: "de las mil almas", desc: "Recupera 5 PG por turno", aplica: r => { r.regenera = Math.max(r.regenera, 5); } },
    { sufijo: "acorazado en hueso", desc: "+3 a la CA", aplica: r => { r.caExtra = 3; } }],
  vampiro: [{ sufijo: "de la niebla", desc: "Rápido como la niebla: ataca una vez más", aplica: r => { r.ataques++; } },
    { sufijo: "de sangre antigua", desc: "Recupera 4 PG por turno", aplica: r => { r.regenera = Math.max(r.regenera, 4); } },
    { sufijo: "señor de la noche", desc: "+3 a la CA", aplica: r => { r.caExtra = 3; } }],
  dragon: [{ sufijo: "de las cenizas", desc: "Todo lo que toca arde", aplica: r => { r.golpeEstado = ["quemadura", 3, 0.6]; } },
    { sufijo: "anciano", desc: "+40 % de vida", aplica: r => { r.hp = r.hpMax = Math.round(r.hpMax * 1.4); } },
    { sufijo: "de escamas de hierro", desc: "+3 a la CA", aplica: r => { r.caExtra = 3; } }],
  devorador: [{ sufijo: "de mil ojos", desc: "Sus golpes ciegan", aplica: r => { r.golpeEstado = ["ciego", 2, 0.5]; } },
    { sufijo: "hambriento", desc: "Se cura con lo que hiere", aplica: r => { r.drena = true; } },
    { sufijo: "primordial", desc: "+40 % de vida y +2 al daño", aplica: r => { r.hp = r.hpMax = Math.round(r.hpMax * 1.4); r.danoExtra += 2; } }]
};
const caRival = r => ENEMIGOS[r.clave].ca + (r.caExtra || 0);
function crearRival(clave, o = {}) {
  const r = crearRivalBase(clave, o);
  if (o.elite && !o.esbirro) {
    const k = azarDe(Object.keys(MODS_ELITE)), M = MODS_ELITE[k];
    M.aplica(r); r.mod = { nombre: M.nombre, desc: M.desc }; r.nombre = `${r.nombre} ${M.nombre}`;
  }
  if (o.jefe && VARIANTES_JEFE[clave]) {
    const v = azarDe(VARIANTES_JEFE[clave]);
    v.aplica(r); r.mod = { nombre: v.sufijo, desc: v.desc }; r.nombre = `${r.nombre} ${v.sufijo}`;
  }
  if (MEC) MEC.ajustarRival(r, o); /* [MECÁNICAS] grados de leyenda */
  return r;
}
function crearRivalBase(clave, o = {}) {
  const e = ENEMIGOS[clave], n = S.players.length, D_ = dif();
  /* Crecen con el nivel medio del grupo por encima de lo esperado en cada acto. */
  const niv = Math.max(0, S.players.reduce((a, p) => a + p.nivel, 0) / n - 1 - 1.4 * Math.max(0, S.acto));
  /* En solitario y en el primer acto la dificultad pesa menos: es donde se aprende. */
  const dhp = (1 + (D_.hp - 1) * (n === 1 ? 0.4 : 1) * (S.acto <= 0 ? 0.6 : 1)) * (n === 1 ? 0.9 : 1);
  /* Combates más ágiles: algo menos de vida (sobre todo los jefes, que se alargaban); el augurio «sangre caliente» la sube. */
  const agil = (o.jefe ? 0.8 : 0.85) * (augurio("sangre") ? 1.1 : 1);
  const hp = Math.max(4, Math.round(e.alma * (0.15 + 0.6 * n) * (1 + 0.18 * niv) * dhp * (o.factor || 1) * (o.elite ? 1.5 : 1) * (o.jefe && n >= 3 ? 1.4 : 1) * (o.jefe ? D_.jefe || 1 : 1) * agil));
  const suave = n === 1 || S.acto <= 0;
  const base = Math.floor(niv / 3) + (o.elite ? 1 : 0) + Math.max(0, D_.atk - (suave ? 1 : 0));
  return {
    /* Campañas: el jefe lleva el nombre que le da la trama. */
    clave, nombre: o.esbirro ? NOMBRE_ESBIRRO[clave] || e.nombre : (o.jefe && typeof CAMPANAS !== "undefined" && CAMPANAS.nombreJefe(S, clave)) || e.nombre, hp, hpMax: hp,
    ataques: o.esbirro ? 1 : e.ataques + (n >= 4 ? 1 : 0), atk: e.atk, atkMod: base, atkBase: base,
    danoExtra: Math.floor(niv / 2) + (o.elite ? 1 : 0) + Math.max(0, D_.dano - (suave ? 1 : 0)) - (o.esbirro ? 1 : 0),
    regenera: o.esbirro ? 0 : e.regenera || 0, area: o.esbirro ? null : e.area || null, estado: o.esbirro ? null : e.estado || null,
    cura: o.esbirro ? null : e.cura || null, furia: !!e.furia, drena: !!e.drena, roba: e.roba || 0, nomuerto: !!e.nomuerto,
    resiste: e.resiste, debil: e.debil, est: {}, quemado: false, partido: false, areaEstado: ESTADO_AREA[clave] || null,
    jefe: !!o.jefe, fase: 1, esbirro: !!o.esbirro, marca: null
  };
}
function nombrarRivales(lista) {
  const cuenta = {};
  lista.forEach(r => { cuenta[r.nombre.replace(/ [A-C]$/, "")] = (cuenta[r.nombre.replace(/ [A-C]$/, "")] || 0) + 1; });
  const visto = {};
  lista.forEach(r => {
    const base = r.nombre.replace(/ [A-C]$/, "");
    if (cuenta[base] > 1) { visto[base] = (visto[base] || 0) + 1; r.nombre = `${base} ${"ABC"[visto[base] - 1]}`; } else r.nombre = base;
  });
}
const vivosR = () => S.combate.rivales.map((r, k) => k).filter(k => S.combate.rivales[k].hp > 0);
const todosCaidos = () => !!S.combate && S.combate.rivales.every(r => r.hp <= 0);
function objetivoValido(t) {
  const c = S.combate;
  if (!c) return 0;
  if (c.rivales[t] && c.rivales[t].hp > 0) return t;
  const l = vivosR();
  return l.length ? l[0] : 0;
}
let objetivoLocal = null;
const miObjetivo = () => objetivoValido(objetivoLocal === null ? S.combate.objetivo : objetivoLocal);
function iniciarCombate(sc) {
  const n = S.players.length;
  const rivales = [crearRival(sc.enemigo, { jefe: sc.esJefe, elite: sc.esElite })];
  if (!sc.esJefe && !sc.unico) {
    const extra = Math.random() < (S.acto === 0 ? 0.35 : 0.55) + (MEC ? MEC.extraEsbirros() : 0) ? (S.acto >= 2 && Math.random() < 0.35 ? 2 : 1) : 0;
    if (extra) {
      rivales[0] = crearRival(sc.enemigo, { elite: sc.esElite, factor: 0.8 });
      /* Rutas: los esbirros son de la fauna de la ruta (no kobolds en el bosque). */
      const poolE = (sc.esbirros || []).filter(x => NOMBRE_ESBIRRO[x] && ENEMIGOS[x]);
      for (let k = 0; k < extra; k++) rivales.push(crearRival(azarDe(poolE.length ? poolE : ESBIRROS[Math.max(0, S.acto)]), { esbirro: true, factor: 0.45 }));
    }
  }
  /* Bandas con nombre propio (los batidores de Krug no son Krug). */
  if (sc.nombreRival && !sc.esJefe) rivales[0].nombre = sc.nombreRival + (rivales[0].mod ? ` ${rivales[0].mod.nombre}` : "");
  nombrarRivales(rivales);
  rivales.forEach(r => { if (r.mod) { log(`${r.nombre}: ${r.mod.desc.toLowerCase()}.`, "ko"); if (r.jefe) setTimeout(() => fx({ tipo: "anuncio", texto: r.nombre, sub: r.mod.desc, tono: "ko" }), 50); } });
  const c = S.combate = { rivales, objetivo: 0, ronda: 1, orden: [], pos: 0, escudo: false, anilloUsado: false, enemigoActua: false, actua: -1,
    blando: n === 1, elite: !!sc.esElite, jefe: !!sc.esJefe, robado: {}, combos: 0, perfectos: 0, bloqueos: 0, caidos: 0 };
  objetivoLocal = null;
  rivales.forEach(r => { if (!S.vistos.bestias.includes(r.clave)) S.vistos.bestias.push(r.clave); });
  S.players.forEach(p => { p.pm = Math.min(pmMax(p), (p.pm === undefined ? pmMax(p) : p.pm) + 2); p.fl = {}; if (p.alma > 0) p.est = {}; });
  const orden = S.players.map((p, i) => ({ t: "h", i, ini: d(20) + iniMod(p) }));
  rivales.forEach((r, k) => orden.push({ t: "e", r: k, ini: d(20) + ENEMIGOS[r.clave].ini }));
  if (S.mascota && MASCOTAS_DEF[S.mascota.clave]) orden.push({ t: "m", ini: d(20) + 2 });
  if (typeof COMPANEROS_X !== "undefined") COMPANEROS_X.alIniciarCombate(S, c, orden, sc); /* [COMPAÑEROS] un turno por compañero; traiciones ante el jefe */
  else if (S.companero && COMPANEROS[S.companero.clave]) orden.push({ t: "c", ini: d(20) + 3 });
  orden.sort((a, b) => b.ini - a.ini || (a.t === "h" ? -1 : 1));
  c.orden = orden;
  log(`${rivales.length > 1 ? `¡${rivales.length} enemigos! ` : ""}Iniciativa: ${orden.map(x => `${x.t === "e" ? (c.rivales[x.r] || {}).nombre : x.t === "m" ? MASCOTAS_DEF[S.mascota.clave].nombre : x.t === "c" ? nombreCompa(x) : (S.players[x.i] || {}).nombre} ${x.ini}`).join(" · ")}`);
  S.players.forEach((p, i) => {
    if (p.raza !== "draconido" || p.alma <= 0) return;
    fx({ tipo: "ataque", actor: "h" + i });
    log(`${p.nombre} exhala su aliento → ${danarRival(0, tirar(1, 6), "arcana", false, 1, RP.fuego)}`, "ok");
  });
  if (tiene("primer")) { fx({ tipo: "ataque", actor: "h0" }); log(`Emboscada → ${danarRival(0, tirar(2, 6), "fisica", false)}`, "ok"); }
  if (sc.esJefe && D.AYUDAS_JEFE) Object.keys(D.AYUDAS_JEFE).forEach(k => {
    const A = D.AYUDAS_JEFE[k], r = rivales[0];
    if (!S.memoria[k] || A.acto !== S.acto || r.hp <= 0) return;
    fx({ tipo: "anuncio", texto: A.texto, sub: "Vuestras decisiones", tono: A.efecto === "cura" || A.efecto === "fuerte" ? "ko" : "turno" });
    if (A.efecto === "dano") log(`${A.texto} → ${danarRival(0, A.valor || 8, "fisica", false)}`, "esc");
    else if (A.efecto === "debilita") { ponerEstado(r, "debil", A.valor || 3, false, "e0"); log(A.texto, "esc"); }
    else if (A.efecto === "aturde") { ponerEstado(r, "paralisis", A.valor || 1, false, "e0"); log(A.texto, "esc"); }
    else if (A.efecto === "maldice") { ponerEstado(r, "maldito", A.valor || 99, false, "e0"); log(A.texto, "esc"); }
    else if (A.efecto === "cura") { r.hpMax += A.valor || 10; r.hp += A.valor || 10; log(A.texto, "ko"); }
    else if (A.efecto === "fuerte") { r.atk += A.valor || 2; log(A.texto, "ko"); }
  });
  /* Campañas: ayudas y estorbos del jefe según las decisiones de la trama, el presagio y la acusación. */
  if (sc.esJefe && typeof CAMPANAS !== "undefined") CAMPANAS.alEmpezarJefe(S, rivales[0], { danar: v => danarRival(0, v, "fisica", false), estado: (k, n) => ponerEstado(rivales[0], k, n, false, "e0"), log, fx });
  if (S.memoria && S.memoria.aliado && Math.random() < 0.4) { fx({ tipo: "tajo", objetivo: "e0" }); log(`¡Thrain irrumpe con su hacha! → ${danarRival(0, tirar(2, 8), "fisica", false)}`, "ok"); }
  /* Rutas: emboscada (pierden su primer turno), sorpresa (os golpean al empezar) y aliados contra el jefe. */
  if (sc.ventaja) { rivales.forEach((r, k) => { if (r.hp > 0) ponerEstado(r, "paralisis", 1, false, "e" + k); }); log("¡Emboscada! Los enemigos pierden su primer turno.", "ok"); fx({ tipo: "anuncio", texto: "¡Emboscada!", sub: "Pierden su primer turno", tono: "turno" }); }
  if (sc.desventaja) {
    const q = vivos();
    q.forEach(i => { const p = S.players[i], dd = Math.min(p.alma - 1, 1 + S.acto + d(4)); if (dd > 0) { p.alma -= dd; fx({ tipo: "numero", objetivo: "h" + i, texto: "-" + dd, color: RP.sangre[4] }); } });
    log("¡Os sorprenden! El primer golpe es suyo.", "ko"); fx({ tipo: "anuncio", texto: "¡Os sorprenden!", sub: "El primer golpe es suyo", tono: "ko" });
  }
  if (sc.esJefe && S.mundo && (S.mundo.aliados || []).length) S.mundo.aliados.forEach(a => {
    const AL = D.ALIADOS && D.ALIADOS[a];
    if (!AL || !AL.jefe || AL.acto !== S.acto || rivales[0].hp <= 0) return;
    fx({ tipo: "anuncio", texto: AL.nombre, sub: `Porque los salvasteis: ${AL.jefe.texto.toLowerCase()}`, tono: "turno" });
    log(`Porque salvasteis a ${conArticulo(AL.nombre)}: ${AL.jefe.texto.toLowerCase()} → ${danarRival(0, AL.jefe.dano + 2 * S.players.length, "fisica", false)}`, "ok");
  });
  if (sc.esJefe && S.mapa && S.mapa.rutas) {
    const r = reloj(), J = rivales[0];
    if (r.jefeFuerte && J.hp > 0) { const ex = Math.ceil(J.hpMax * 0.25); J.hpMax += ex; J.hp += ex; J.atk += 1; log(`Porque le disteis tiempo, ${J.nombre} os esperaba preparado: +${ex} PG y +1 al ataque.`, "ko"); fx({ tipo: "anuncio", texto: J.nombre, sub: "Porque le disteis tiempo: más fuerte", tono: "ko" }); }
  }
  if (repDe("alba") >= 2 && rivales.some(r => r.nomuerto && r.hp > 0)) {
    log("Porque la Orden del Alba os aprecia, su agua bendita os acompaña:", "ok");
    rivales.forEach((r, k) => { if (r.nomuerto && r.hp > 0) log(`El agua bendita del Alba → ${danarRival(k, 3 + 2 * S.acto, "sagrada", false)}`, "ok"); });
  }
  if (MEC) MEC.iniciarCombate(c, sc); /* [MECÁNICAS] contrato del gremio y clima */
  c.fase = "plan"; c.planes = {};
  c.equipo = Math.max(c.equipo || 0, S.equipoGuardado || 0, sc.esJefe ? 50 : 0, reliquia("arena") ? 40 : 0);
  if (reliquia("alba")) { c.escudo = true; log("El escudo del alba brilla: el primer golpe enemigo no llegará.", "ok"); }
  if (todosCaidos()) return victoria();
  nuevaRonda();
}
function avanzar() { const c = S.combate; c.pos++; if (c.pos >= c.orden.length) { c.pos = 0; c.ronda++; } }

/* ---------- Rondas simultáneas: todos planean a la vez (cada uno en su móvil) y la ronda se resuelve por iniciativa ---------- */
const PLAN_MS = 30000;
let resolviendo = false, terminarAccion = null;
/* Héroe que le toca planear a este jugador (o -1). En local, el que marca S.turno. */
function heroePlan(uid) {
  const c = S && S.combate;
  if (!c || c.fase !== "plan") return -1;
  const libre = (p, i) => p.alma > 0 && !c.planes[i];
  if (!S.online) { if (S.players[S.turno] && libre(S.players[S.turno], S.turno)) return S.turno; return S.players.findIndex(libre); }
  return S.players.findIndex((p, i) => libre(p, i) && p.uid === uid);
}
/* Héroe cuya ficha se muestra en este móvil. */
function heroeVista() {
  const c = S.combate;
  if (!c || c.fase !== "plan") return S.turno;
  const h = heroePlan(miId);
  if (h >= 0) return h;
  if (S.online) { const i = S.players.findIndex(p => p.alma > 0 && p.uid === miId); if (i >= 0) return i; }
  return S.turno;
}
function nuevaRonda() {
  const c = S.combate;
  if (!c) return;
  if (todosCaidos()) return victoria();
  if (!vivos().length) return derrota();
  c.fase = "plan"; c.planes = {}; c.pos = 0; c.hecho = -1; c.actuando = false; c.enemigoActua = false; c.actua = -1; S.bloqueo = null;
  S.players.forEach((p, i) => { if (p.alma > 0 && p.est && (p.est.paralisis || p.est.congelado)) c.planes[i] = { tipo: "nada" }; });
  c.planFin = S.online && S.players.length > 1 ? Date.now() + PLAN_MS : null;
  c.objetivo = objetivoValido(c.objetivo);
  if (c.ronda > 1) S.players.forEach((x, i) => {
    if (x.alma <= 0) return;
    const ps = pasivas(x);
    if (ps.regen) { const cu = curar(x, ps.regen); if (cu) fx({ tipo: "numero", objetivo: "h" + i, texto: "+" + cu, color: RP.hoja[4] }); }
    if (ps.meditar) x.pm = Math.min(pmMax(x), (x.pm || 0) + ps.meditar);
  });
  if (c.suceso && c.ronda > c.suceso.hasta) { log(`${SUCESOS_CAMPO[c.suceso.k].nombre}: la ocasión se pierde.`, "esc"); c.suceso = null; }
  if (!c.suceso && c.ronda >= 2 && (c.sucesos || 0) < 2 && Math.random() < 0.32) {
    const pool = Object.keys(SUCESOS_CAMPO).filter(k => SUCESOS_CAMPO[k].actos.includes(Math.max(0, S.acto)));
    if (pool.length) {
      const k = azarDe(pool), SC = SUCESOS_CAMPO[k];
      c.suceso = { k, hasta: c.ronda + 1 }; c.sucesos = (c.sucesos || 0) + 1;
      log(`¡Suceso! ${SC.nombre}: ${SC.desc.toLowerCase()}.`, "esc");
      fx({ tipo: "anuncio", texto: `¡${SC.nombre}!`, sub: `${SC.verbo}: ${SC.desc.toLowerCase()}`, tono: "turno" });
    }
  }
  const sig = S.players.findIndex((x, k) => x.alma > 0 && !c.planes[k]);
  S.turno = sig >= 0 ? sig : siguienteVivo(0);
  submenu = null;
  guardar(); render();
  comprobarPlanes();
}
function planPorDefecto(i) {
  const c = S.combate, p = S.players[i];
  const slot = p.habs.findIndex(id => H(id).efecto === "dano" && (p.pm || 0) >= costeHab(p, H(id)));
  if (slot >= 0) return { tipo: "hab", arg: `${slot}:1:${objetivoValido(c.objetivo)}` };
  const cura = p.habs.findIndex(id => H(id).efecto === "cura" && (p.pm || 0) >= costeHab(p, H(id)));
  if (cura >= 0 && S.players.some(x => x.alma > 0 && x.alma < maxAlma(x) * 0.5)) return { tipo: "hab", arg: `${cura}:1:${objetivoValido(c.objetivo)}` };
  return { tipo: "forcejeo" };
}
/* Si el anfitrión descarta una jugada, avisa a quien la mandó (en línea, a través del estado). */
function rechazar(texto) {
  if (S.online && remoto && remoto !== miId) { S.rechazo = { uid: remoto, texto, n: Date.now() }; guardar(); render(); }
  else avisar(texto);
}
function planificar(i, tipo, arg) {
  const c = S.combate, p = S.players[i];
  if (!c || c.fase !== "plan" || i < 0 || !p || p.alma <= 0 || c.planes[i]) return;
  if (tipo === "hab") { const h = H(p.habs[+String(arg).split(":")[0]]); if (!h || (p.pm || 0) < costeHab(p, h)) return; }
  if (tipo === "equipo" && ((c.equipo || 0) < 100 || Object.values(c.planes).some(x => x.tipo === "equipo"))) return rechazar("Otro héroe ya ha elegido el ataque en equipo.");
  if (tipo === "objeto") {
    const o = String(arg).split(":")[0], reservados = Object.values(c.planes).filter(x => x.tipo === "objeto" && String(x.arg).split(":")[0] === o).length;
    if ((S.zurron[o] || 0) <= reservados) return rechazar(`Ya no quedan ${OBJETOS[o] ? OBJETOS[o].nombre.toLowerCase() : "objetos"} libres esta ronda.`);
    if (o === "humo" && c.jefe) return rechazar("De un jefe no se huye.");
  }
  if (tipo === "anillo" && (!S.anillo || c.anilloUsado || Object.values(c.planes).some(x => x.tipo === "anillo"))) return rechazar("El anillo ya está en uso esta ronda.");
  if (tipo === "suceso" && (!c.suceso || Object.values(c.planes).some(x => x.tipo === "suceso"))) return rechazar("Otro héroe ya se encarga de eso.");
  if (!["hab", "equipo", "objeto", "concentrar", "forcejeo", "anillo", "suceso", "fila"].includes(tipo)) return;
  c.planes[i] = { tipo, arg };
  const sig = S.online ? S.players.findIndex((x, k) => x.alma > 0 && !c.planes[k]) : heroePlan(miId);
  if (sig >= 0) S.turno = sig;
  submenu = null;
  guardar(); render();
  comprobarPlanes();
}
/* Cuando todos los que pueden han planeado (en línea, los conectados), se resuelve. */
function comprobarPlanes() {
  const c = S && S.combate;
  if (!c || c.fase !== "plan" || resolviendo || (S.online && !esHost())) return;
  /* Un jugador que se acaba de desconectar tiene 10 s de margen para volver antes de que se resuelva sin él. */
  const conectados = S.online ? new Set([miId, ...red.peers.map(p => p.presence && p.presence.id).filter(Boolean), ...Object.keys(red.vistoEn).filter(u => Date.now() - red.vistoEn[u] < 10000)]) : null;
  if (S.online) { clearTimeout(comprobarPlanes.t); comprobarPlanes.t = setTimeout(comprobarPlanes, 10500); }
  const pendientes = S.players.filter((p, i) => p.alma > 0 && !c.planes[i] && (!conectados || conectados.has(p.uid)));
  if (!pendientes.length) resolverRonda();
}
/* Limpia las banderas locales de una resolución a medias (al salir, cargar o cambiar de partida). */
function soltarCombateLocal() {
  resolviendo = false; ocupado = false; tiradaEnCurso = false; terminarAccion = null;
  if (ventana) { clearTimeout(ventana.t); ventana = null; }
  certeroActivo = false;
  const pr = $("#precision"); if (pr) pr.hidden = true;
  document.body.classList.remove("ocupado");
}
async function resolverRonda(reanudar = false) {
  const S0 = S, c = S && S.combate;
  if (!c || resolviendo || (reanudar ? c.fase !== "resolver" : c.fase !== "plan")) return;
  const sigue = () => S === S0 && S.combate === c;
  const bloquear = () => { ocupado = true; document.body.classList.add("ocupado"); };
  const soltar = () => { resolviendo = false; ocupado = false; document.body.classList.remove("ocupado"); };
  const salir = () => { if (S0 === S || !S) soltar(); };
  resolviendo = true; c.fase = "resolver"; c.planFin = null; S.bloqueo = null; c.enemigoActua = false;
  S.players.forEach((p, i) => {
    if (p.alma > 0 && !c.planes[i]) {
      c.planes[i] = Object.assign({ auto: true }, planPorDefecto(i));
      if (S.online && S.players.length > 1) { log(`${p.nombre} no eligió a tiempo y actúa solo.`, "esc"); fx({ tipo: "anuncio", texto: "Tiempo agotado", sub: `${p.nombre} actúa solo`, tono: "ko" }); }
    }
  });
  bloquear();
  if (!reanudar) { c.hecho = -1; c.actuando = false; fx({ tipo: "anuncio", texto: `Ronda ${c.ronda}`, sub: "¡Se resuelve!", tono: "turno" }); }
  guardar(); render();
  await esperar(reanudar ? 300 : 800);
  for (c.pos = (c.hecho === undefined ? -1 : c.hecho) + 1; c.pos < c.orden.length; c.pos++) {
    if (!sigue()) return salir();
    if (todosCaidos() || !vivos().length) break;
    bloquear();
    const a = c.orden[c.pos];
    c.actuando = true;
    const terminar = async ms => { c.hecho = c.pos; guardar(); render(); await esperar(ms); };
    if (a.t === "m") { mascotaActua(); await terminar(600); continue; }
    if (a.t === "c") { companeroActua(a); await terminar(600); continue; }
    if (a.t === "e") { if (c.rivales[a.r].hp <= 0) { c.hecho = c.pos; continue; } await turnoEnemigo(a.r, true); if (!sigue()) return salir(); finTurnoEstados(c.rivales[a.r]); await terminar(250); continue; }
    const p = S.players[a.i];
    if (p.alma <= 0) { c.hecho = c.pos; continue; }
    S.turno = a.i; c.actua = -1;
    const tir = $("#tirada"); if (tir) tir.hidden = true;
    if (tickEstados(p, true, "h" + a.i) || p.alma <= 0) { if (p.alma <= 0) log(`¡${p.nombre} cae!`, "ko"); await terminar(650); continue; }
    const plan = c.planes[a.i] || planPorDefecto(a.i);
    if (plan.tipo === "nada") { c.hecho = c.pos; continue; }
    render();
    const t0 = Date.now();
    await new Promise(res => {
      let hecho = false;
      terminarAccion = () => { hecho = true; terminarAccion = null; res(); };
      try { accion(plan.tipo, plan.arg); } catch (e) { console.error(e); }
      if (!hecho && !tiradaEnCurso && terminarAccion) {
        /* La acción no se pudo hacer (p. ej. ya no queda el objeto): ataca con lo que tenga. */
        const alt = planPorDefecto(a.i);
        if (plan.tipo !== alt.tipo || plan.arg !== alt.arg) { log(`${p.nombre} no puede hacer lo que había pensado e improvisa.`, "esc"); accion(alt.tipo, alt.arg); }
        if (!hecho && !tiradaEnCurso && terminarAccion) { terminarAccion = null; res(); }
      }
    });
    if (!sigue()) return salir();
    finTurnoEstados(p);
    await terminar(Math.max(550, 1500 - (Date.now() - t0)));
  }
  if (!sigue()) return salir();
  c.actuando = false;
  c.enemigoActua = false; c.actua = -1;
  soltar();
  if (todosCaidos()) return victoria();
  if (!vivos().length) return derrota();
  c.ronda++;
  nuevaRonda();
}
function prepararTurno() {
  const c = S.combate;
  for (let guarda = 0; guarda < 60; guarda++) {
    if (!vivos().length) return derrota();
    if (todosCaidos()) return victoria();
    const a = c.orden[c.pos];
    if (a.t === "m") { mascotaActua(); avanzar(); continue; }
    if (a.t === "c") { companeroActua(a); avanzar(); continue; }
    if (a.t === "e") { if (c.rivales[a.r].hp <= 0) { avanzar(); continue; } return turnoEnemigo(a.r); }
    const p = S.players[a.i];
    if (p.alma <= 0) { avanzar(); continue; }
    if (tickEstados(p, true, "h" + a.i) || p.alma <= 0) { if (p.alma <= 0) log(`¡${p.nombre} cae!`, "ko"); avanzar(); continue; }
    S.turno = a.i; submenu = null;
    c.objetivo = objetivoValido(c.objetivo);
    guardar(); render();
    return;
  }
}
/* Daño a un rival. Si otro héroe lo dejó marcado (aturdido, envenenado, maldito, debilitado), es un COMBO: ×1,5. */
function danarRival(k, base, clase, crit, extra = 1, rampa, porHeroe = -1) {
  const c = S.combate, r = c.rivales[k];
  if (!r || r.hp <= 0) return "ya había caído";
  let dmg = Math.max(1, base) + (r.est.maldito ? 2 : 0);
  let mult = 1, nota = "";
  if (r.resiste === clase) { mult = 0.5; nota = " (lo resiste)"; }
  if (r.debil === clase) { mult = 2; nota = " (¡punto débil!)"; }
  if (extra > 1 && extra > mult) { mult = extra; nota = " (¡doble contra no muertos!)"; }
  /* [MECÁNICAS] debilidades y resistencias elementales y clima */
  if (MEC) { const em = MEC.multElemental(r, k, clase, porHeroe, mult); mult = em.mult; nota += em.nota; }
  const combo = porHeroe >= 0 && !!r.marca && r.marca.por !== porHeroe;
  const marcaPor = combo ? r.marca.por : -1;
  if (combo) { r.marca = null; c.combos++; }
  dmg = mult < 1 ? Math.max(1, Math.floor(dmg * mult)) : Math.round(dmg * mult);
  if (combo) dmg = Math.round(dmg * (MEC ? MEC.combo(marcaPor, porHeroe) : 1.5)); /* [MECÁNICAS] combo con nombre y vínculo */
  if (r.est.congelado) { dmg = Math.round(dmg * 1.5); nota += " (¡congelado!)"; }
  r.hp = Math.max(0, r.hp - dmg);
  /* Golpe de gracia: un enemigo (no jefe) que queda tocado de muerte cae del todo (más con el hacha del verdugo). */
  let gracia = false;
  if (r.hp > 0 && !r.jefe && porHeroe >= 0 && r.hp <= Math.ceil(r.hpMax * (reliquia("verdugo") ? 0.2 : 0.1))) {
    dmg += r.hp; r.hp = 0; gracia = true;
    fx({ tipo: "numero", objetivo: "e" + k, texto: "¡GOLPE DE GRACIA!", color: RP.sangre[4], fila: 2 });
    if (anotar("gracias") >= 10) fx({ tipo: "logro", id: "gracia" });
  }
  const st = porHeroe >= 0 && S.stats && S.stats[porHeroe];
  if (st) { st.dano += dmg; st.mejor = Math.max(st.mejor, dmg); if (r.hp <= 0) st.bajas++; }
  if (porHeroe >= 0) c.equipo = Math.min(100, (c.equipo || 0) + 7 + (crit ? 10 : 0) + (combo ? 15 : 0));
  if (r.espinoso && porHeroe >= 0 && clase === "fisica" && S.players[porHeroe] && S.players[porHeroe].alma > 0) { const ph = S.players[porHeroe]; ph.alma = Math.max(0, ph.alma - r.espinoso); fx({ tipo: "numero", objetivo: "h" + porHeroe, texto: "-" + r.espinoso, color: RP.hoja[4], fila: 1 }); if (ph.alma <= 0) log(`${ph.nombre} se clava las espinas${caidaHeroe(porHeroe)}`, "ko"); }
  if (clase === "arcana") r.quemado = true;
  const o = "e" + k;
  fx({ tipo: "golpe", objetivo: o, fuerte: !!crit || mult > 1 || combo, clase });
  if (clase !== "fisica") fx({ tipo: "magia", objetivo: o, rampa: rampa || (clase === "sagrada" ? RP.bronce : RP.magia) });
  fx({ tipo: "numero", objetivo: o, texto: "-" + dmg, color: crit ? RP.bronce[4] : mult > 1 || combo ? RP.fuego[3] : "#fff7ea", grande: crit || mult > 1 || combo });
  if (combo) fx({ tipo: "numero", objetivo: o, texto: "COMBO", color: RP.bronce[4], fila: 2 });
  if (r.hp <= 0) {
    fx({ tipo: "muerte", objetivo: o });
    anotar(r.jefe ? "jefes" : c.elite && !r.esbirro ? "elites" : "bajas");
    /* Golpe final: el último enemigo cae con fanfarria. */
    if (c.rivales.every(x => x.hp <= 0)) {
      fx({ tipo: "destello", color: "rgba(255,220,120,0.45)" });
      fx({ tipo: "numero", objetivo: o, texto: r.jefe ? "¡GOLPE LEGENDARIO!" : "¡GOLPE FINAL!", color: RP.bronce[4], grande: true, fila: 1 });
      if (porHeroe >= 0 && S.players[porHeroe]) fx({ tipo: "anuncio", texto: r.jefe ? "¡Golpe legendario!" : "¡Golpe final!", sub: `${S.players[porHeroe].nombre} · ${dmg} de daño`, tono: "turno" });
    }
    avanzarEncargo("matar", r.clave);
    if (k === 0 && !r.jefe && !c.furiaLider && c.rivales.some((x, j) => j > 0 && x.hp > 0)) {
      c.furiaLider = true;
      c.rivales.forEach((x, j) => { if (j > 0 && x.hp > 0) { x.danoExtra += 2; x.atkMod += 1; } });
      fx({ tipo: "anuncio", texto: "¡Furia!", sub: "Han matado a su líder", tono: "ko" });
      log("Al ver caer a su líder, los demás se enfurecen: +1 a golpear y +2 al daño.", "ko");
    }
    const ph = porHeroe >= 0 && S.players[porHeroe], vamp = ph ? pasivas(ph).vampiro : 0;
    if (vamp && ph.alma > 0) { const cu = curar(ph, vamp); if (cu) { fx({ tipo: "cura", objetivo: "h" + porHeroe }); fx({ tipo: "numero", objetivo: "h" + porHeroe, texto: "+" + cu, color: RP.hoja[4], fila: 1 }); } }
  }
  else comprobarFase(k);
  const reac = MEC ? MEC.reaccion(k, porHeroe) : ""; /* [MECÁNICAS] reacción elemental */
  return `${dmg} de daño${c.rivales.length > 1 ? ` a ${r.nombre}` : ""}${nota}${combo ? " · ¡COMBO!" : ""}${gracia ? " · ¡golpe de gracia!" : ""}${r.hp <= 0 && c.rivales.length > 1 ? " · ¡cae!" : ""}${reac}`;
}
function comprobarFase(k) {
  const c = S.combate, r = c.rivales[k], F = FASES[r.clave];
  if (!r.jefe || r.fase !== 1 || r.hp > r.hpMax / 2 || !F) return;
  r.fase = 2;
  if (F.cambia) F.cambia(r);
  log(`¡Fase 2! ${F.txt}.`, "ko");
  fx({ tipo: "destello" });
  fx({ tipo: "fase", texto: "¡Fase 2!", sub: F.txt });
  (F.invoca || []).forEach(cl => {
    if (c.rivales.length >= 3) return;
    c.rivales.push(crearRival(cl, { esbirro: true, factor: 0.4 }));
    c.orden.splice(c.pos + 1, 0, { t: "e", r: c.rivales.length - 1, ini: 0 });
  });
  nombrarRivales(c.rivales);
}
function danarHeroe(i, dmg, directo, rk = -1) {
  const p = S.players[i], c = S.combate;
  if (p.raza === "enano") dmg = Math.max(1, dmg - 1);
  if (tiene("piedra")) dmg = Math.max(1, dmg - 1);
  if (p.est && p.est.maldito) dmg += 2;
  if (reliquia("furia")) dmg += 1;
  if (p.est && p.est.congelado) dmg = Math.round(dmg * 1.5);
  const red_ = pasivas(p).reduccion;
  if (red_) dmg = Math.max(1, dmg - red_);
  if (p.est && p.est.roca) dmg = Math.max(0, dmg - 3);
  if (S.combate && filaDe(i) === "detras" && directo) dmg = Math.max(1, Math.round(dmg * 0.8));
  p.alma = Math.max(0, p.alma - dmg);
  if (S.stats && S.stats[i]) S.stats[i].recibido += dmg;
  fx({ tipo: "golpe", objetivo: "h" + i, fuerte: dmg >= 8 });
  fx({ tipo: "numero", objetivo: "h" + i, texto: "-" + dmg, color: RP.sangre[4] });
  let t = `${dmg} de daño`;
  if (p.alma === 0) t += caidaHeroe(i);
  if (directo && p.raza === "tiefling" && c && rk >= 0 && c.rivales[rk].hp > 0) {
    const r = c.rivales[rk];
    r.hp = Math.max(0, r.hp - 2);
    fx({ tipo: "numero", objetivo: "e" + rk, texto: "-2", color: RP.fuego[3], fila: 1 });
    if (r.hp <= 0) fx({ tipo: "muerte", objetivo: "e" + rk });
    t += ". Reprensión infernal: 2 de fuego";
  }
  return t;
}
/* Forma del ataque en el escenario según la clase y el tipo de daño. */
/* Elemento visual de cada habilidad (para sus efectos en el escenario). */
const ELEM_HAB = { escarcha: "hielo", hielo: "hielo", cadena: "rayo", desintegrar: "rayo", bola: "fuego", meteoro: "fuego", infernal: "fuego", luz: "luz", juicio: "luz", martillo: "luz", plaga: "veneno", veneno: "veneno", drenar: "sombra", hambre: "sombra", descarga: "sombra", acorde: "onda", disonancia: "onda", burla: "onda", truco: "arcano", rayo: "arcano" };
function elemDe(p, id, h) {
  if (ELEM_HAB[id]) return ELEM_HAB[id];
  if (h.tipo === "sagrada") return "luz";
  if (h.tipo === "arcana") return p.clase === "mago" ? "fuego" : p.clase === "bardo" ? "onda" : p.clase === "brujo" ? "sombra" : "arcano";
  return null;
}
function formaAtaque(p, h) {
  if (h.tipo === "fisica") return p.clase === "explorador" ? ["flecha"] : ["tajo"];
  if (h.tipo === "sagrada") return ["luz"];
  return ["orbe", p.clase === "mago" ? RP.fuego : p.clase === "bardo" ? RP.mar : RP.magia];
}
/* Bonos de daño de reliquias, augurio y estados (habilidades de los héroes). */
function bonoReliquias(p) {
  const c = S.combate;
  return (reliquia("tambor") && c && c.ronda <= 2 ? 3 : 0) + (reliquia("avaro") ? Math.min(4, Math.floor((p.oro || 0) / 50)) : 0) + (reliquia("furia") ? 3 : 0)
    + (augurio("sangre") ? 2 : 0) + (reliquia("estandarte") && c && !c.caidos ? 2 : 0);
}
function multReliquias(p, r) {
  const malo = r && Object.keys(r.est || {}).some(k => !BUENOS.includes(k));
  return (p.est && p.est.gigante ? 2 : 1) * (reliquia("oportunista") && malo ? 1.4 : 1);
}
/* Robo de vida: colmillo de Varkhul (grupo, 15 %) y anillo vampírico (20 %). */
function robarVida(p, hecho, partes) {
  const pct = (reliquia("colmillo") ? 0.15 : 0) + (objEspecial(p, "anillo_vampiro") ? 0.2 : 0);
  if (!pct || hecho <= 0 || p.alma <= 0) return;
  const cu = curar(p, Math.max(1, Math.round(hecho * pct)));
  if (cu) { fx({ tipo: "cura", objetivo: "h" + idx(p) }); partes.push(`roba ${cu} PG`); }
}
function accion(tipo, arg) {
  const c = S && S.combate;
  if (!c) return;
  /* Las jugadas llevan la ronda al final (#n) para descartar las que lleguen tarde. */
  let ronda = null;
  if (typeof arg === "string" && arg.includes("#")) { const k = arg.lastIndexOf("#"); ronda = +arg.slice(k + 1); arg = arg.slice(0, k); }
  /* «accion» lleva dentro el tipo real: concentrar, forcejeo o anillo. */
  if (tipo === "accion") { tipo = arg; arg = undefined; }
  if (c.fase === "plan" && !resolviendo) {
    if (ronda !== null && ronda !== c.ronda) return;
    return planificar(heroePlan(remoto || miId), tipo, arg);
  }
  if (!resolviendo || c.enemigoActua) return;
  const p = S.players[S.turno], yo = "h" + S.turno;
  const arma = obj(p.equipo.arma) || {};
  const fin = () => { if (MEC) MEC.golpe(null); submenu = null; const r = terminarAccion; /* [MECÁNICAS] limpia el elemento del golpe */ terminarAccion = null; if (r) r(); };
  const marcar = r => { r.marca = { por: S.turno }; };
  if (tipo === "hab") {
    const [slot, qs, ts] = String(arg).split(":");
    const q = qs === undefined || qs === "" ? 1 : +qs; /* calidad del golpe certero: 0 fuera de ritmo, 1 bien, 2 perfecto */
    const t = objetivoValido(ts === undefined ? c.objetivo : +ts);
    c.objetivo = t;
    const id = p.habs[+slot], h = id && H(id);
    const coste = h ? costeHab(p, h) : 0;
    if (!h || (p.pm || 0) < coste) return;
    p.pm -= coste;
    if (h.efecto === "dano" || h.efecto === "cura") rachar(S.turno, q);
    if (q === 2) { c.perfectos++; c.equipo = Math.min(100, (c.equipo || 0) + 6); if (S.stats) S.stats[S.turno].perfectos++; }
    fx({ tipo: "anuncio", texto: h.nombre, sub: p.nombre, tono: h.efecto === "dano" ? h.tipo : h.efecto === "cura" ? "cura" : "apoyo" });
    if (h.efecto !== "dano") fx({ tipo: "conjuro", actor: yo });
    const m = statHab(p, h);
    const blancos = h.area ? vivosR() : [t];
    const r0 = c.rivales[t], e0 = ENEMIGOS[r0.clave];
    const efectosExtra = (rr, dmg, partes) => {
      if (rr.hp <= 0) return;
      const k = c.rivales.indexOf(rr), poner = (est, t) => { if (ponerEstado(rr, est, t, false, "e" + k)) { marcar(rr); partes.push(ESTADOS[est].nombre.toLowerCase()); } };
      if (h.veneno) poner("veneno", h.veneno);
      if (h.debilita) poner("debil", 3);
      if (h.maldice) poner("maldito", 99);
      if (h.aplica && Math.random() < h.aplica[2]) poner(h.aplica[0], h.aplica[1]);
      if (h.drena && dmg > 0) { const cu = curar(p, Math.max(1, Math.floor(dmg / 2))); fx({ tipo: "cura", objetivo: yo }); partes.push(`te curas ${cu}`); }
    };
    if (h.efecto === "dano") {
      const extraArma = (h.tipo === "fisica" ? arma.fis || 0 : (arma.arc || 0) + (p.clase === "mago" && h.tipo === "arcana" ? 2 : 0))
        + (tiene("filo") && h.tipo === "fisica" ? 2 : 0) + (tiene("arcano") && h.tipo !== "fisica" ? 2 : 0) + bonoRacha(S.turno)
        + (pasivas(p).dano[h.tipo] || 0) + (p.est.inspirado ? 2 : 0) + (p.mejora || 0) + (h.rabia ? Math.floor((maxAlma(p) - p.alma) / 3) : 0) + bonoReliquias(p);
      const ritmo = q === 2 ? " · ¡perfecto!" : q === 0 ? " · fuera de ritmo" : "";
      const [forma, rampa] = formaAtaque(p, h);
      const golpes = (crit, mult = 1) => {
        const partes = [], reparto = blancos.length > 1 ? 0.8 : 1;
        let visto = false;
        blancos.forEach(k => {
          const rr = c.rivales[k];
          if (rr.hp <= 0) return;
          const elem = forma === "tajo" || forma === "flecha" ? null : elemDe(p, id, h);
          fx({ tipo: forma === "tajo" ? "tajo" : "proyectil", actor: yo, objetivo: "e" + k, forma, rampa, elem });
          const antes = rr.hp;
          if (MEC) MEC.golpe(MEC.elementoHab(p, id, h), id); /* [MECÁNICAS] elemento del golpe */
          for (let g = 0; g < (h.golpes || 1) && rr.hp > 0; g++)
          {
            /* Cada golpe extra se ve: otra flecha, otro tajo u otro orbe. */
            if (g > 0) setTimeout(() => fx({ tipo: forma === "tajo" ? "tajo" : "proyectil", actor: yo, objetivo: "e" + k, forma, rampa, elem }), g * 170);
            const tv = tirarVer(h.dado[0] * (crit ? 2 : 1), h.dado[1], m + (h.bono || 0) + extraArma);
            const herido = h.ejecuta && rr.hp <= rr.hpMax * h.ejecuta;
            const luzExtra = arma.especial === "amanecer" && h.tipo === "fisica" ? d(6) * (rr.nomuerto ? 2 : 1) : 0;
            const desdeAtras = filaDe(S.turno) === "detras" && h.tipo === "fisica" && forma === "tajo" ? 0.7 : 1;
            const final = Math.round(tv.total * mult * reparto * (herido ? 2 : 1) * desdeAtras * multReliquias(p, rr)) + luzExtra;
            if (herido && g === 0) fx({ tipo: "numero", objetivo: "e" + k, texto: "¡EJECUCIÓN!", color: RP.sangre[4], fila: 2 });
            if (!visto) { visto = true; fx({ tipo: "dano", dados: tv.dados, caras: tv.caras, bono: tv.bono, total: final, color: h.tipo, crit, quien: p.nombre, accion: h.nombre }); }
            const antesG = rr.hp;
            partes.push(danarRival(k, final, h.tipo, crit, h.noMuerto && rr.nomuerto ? h.noMuerto : 1, h.tipo === "arcana" ? rampa : undefined, S.turno));
            const hecho = antesG - rr.hp;
            robarVida(p, hecho, partes);
            if (h.tipo === "fisica" && hecho > 0 && objEspecial(p, "ladron")) { const n = 1 + Math.floor(Math.random() * 3); p.oro += n; fx({ tipo: "numero", objetivo: yo, texto: `+${n} po`, color: RP.bronce[4], fila: 1 }); partes.push(`birla ${n} po`); }
            if (h.tipo === "fisica" && hecho > 0) {
              if (arma.especial === "vampiro") { const cu = curar(p, Math.max(1, Math.round(hecho / 4))); if (cu) { fx({ tipo: "cura", objetivo: yo }); partes.push(`roba ${cu} PG`); } }
              const espe = { veneno: ["veneno", 2, 0.5], fuego: ["quemadura", 2, 0.4], hielo: ["congelado", 1, 0.2], trueno: ["paralisis", 1, 0.25], sangre: ["sangrado", 2, 0.5] }[arma.especial];
              if (espe && rr.hp > 0 && Math.random() < espe[2] && ponerEstado(rr, espe[0], espe[1], false, "e" + k)) { marcar(rr); partes.push(`${arma.nombre}: ${ESTADOS[espe[0]].nombre.toLowerCase()}`); }
            }
          }
          if (h.roba && antes > rr.hp) { const n = h.roba[0] + Math.floor(Math.random() * (h.roba[1] - h.roba[0] + 1)); p.oro += n; fx({ tipo: "numero", objetivo: yo, texto: `+${n} po`, color: RP.bronce[4], fila: 1 }); partes.push(`birla ${n} po`); }
          /* Remate: un minijuego perfecto contra un enemigo casi muerto (no jefe) lo tumba de golpe. */
          if (q === 2 && rr.hp > 0 && !rr.jefe && rr.hp <= Math.ceil(rr.hpMax * Math.max(0.22, pasivas(p).remate))) {
            const quedaba = rr.hp;
            rr.hp = 0;
            avanzarEncargo("matar", rr.clave);
            if (S.stats && S.stats[S.turno]) { S.stats[S.turno].dano += quedaba; S.stats[S.turno].bajas++; }
            fx({ tipo: "numero", objetivo: "e" + k, texto: "¡REMATE!", color: RP.bronce[4], grande: true, fila: 1 });
            fx({ tipo: "muerte", objetivo: "e" + k }); fx({ tipo: "destello", color: "rgba(255,201,92,0.3)" });
            partes.push(`¡remate! (${quedaba})`);
          }
          efectosExtra(rr, antes - rr.hp, partes);
          if (arma.especial === "tormentas" && h.tipo !== "fisica" && antes > rr.hp && Math.random() < 0.35) {
            const otros = vivosR().filter(j => j !== k);
            if (otros.length) { const j = azarDe(otros); fx({ tipo: "proyectil", actor: "e" + k, objetivo: "e" + j, forma: "luz" }); partes.push(`el rayo salta: ${danarRival(j, Math.max(1, Math.ceil((antes - rr.hp) / 2)), "arcana", false, 1, RP.mar, S.turno)}`); }
          }
        });
        if (crit && tiene("vampiro")) { const cu = curar(p, 4); if (cu) partes.push(`sed de sangre +${cu}`); }
        if (crit && reliquia("caliz")) { const cu = curar(p, 4); if (cu) { fx({ tipo: "cura", objetivo: yo }); partes.push(`cáliz +${cu}`); } }
        return partes.join(" · ");
      };
      fx({ tipo: "ataque", actor: yo, conjuro: h.tipo !== "fisica", objetivo: "e" + t, corre: h.tipo === "fisica" && formaAtaque(p, h)[0] === "tajo" });
      if (!h.tirada) {
        const tx = `${p.nombre} usa ${h.nombre}${ritmo} → ${golpes(q === 2, q === 2 ? 1 : q === 0 ? 0.75 : 1)}`;
        log(tx, "ok"); mostrarTirada(tx, true);
        return fin();
      }
      if (p.est.ciego && Math.random() < 0.5) {
        const tx = `${p.nombre} está cegado y su ${h.nombre} falla.`;
        fx({ tipo: "numero", objetivo: "e" + t, texto: "FALLO", color: RP.hueso[3] }); log(tx, "ko"); mostrarTirada(tx, false);
        return fin();
      }
      const mod = m + (arma.golpe || 0) + (h.tipo === "fisica" && p.clase === "explorador" ? 2 : 0) + (tiene("ojo") ? 2 : 0) - (p.est.debil ? 2 : 0) + (p.est.inspirado ? 2 : 0) + (reliquia("estandarte") && !c.caidos ? 2 : 0);
      const bono = usarOlivo() + (q === 2 ? 5 : q === 1 ? 2 : 0);
      const { r, nota } = tiradaD20(p);
      const total0 = r + mod + bono, crit0 = r >= Math.min(critMin(p), h.critico || 20);
      const caR = caRival(r0);
      const det = { tipo: "ataque", quien: p.nombre, accion: h.nombre, mod: mod + bono, total: total0, contra: `CA ${caR}`, crit: crit0, ok: crit0 || (r !== 1 && total0 >= caR) };
      tirarDado(r, 20, () => {
        const total = r + mod + bono, crit = r >= Math.min(critMin(p), h.critico || 20);
        const ok = crit || (r !== 1 && total >= caR);
        if (crit && S.stats) S.stats[S.turno].criticos++;
        let linea = lineaTirada(p.nombre, h.nombre, r, mod, bono, total, `CA ${caR}`, crit) + nota + ritmo;
        if (ok) { linea += ` → ${golpes(crit)}`; log(linea, "ok"); mostrarTirada(linea, true); }
        else { linea += " → falla"; fx({ tipo: "numero", objetivo: "e" + t, texto: "FALLO", color: RP.hueso[3] }); log(linea, "ko"); mostrarTirada(linea, false); }
        fin();
      }, det);
      return;
    }
    if (h.efecto === "cura") {
      const base = Math.max(1, tirar(h.dado[0], h.dado[1], m) + (arma.cura || 0) + pasivas(p).cura);
      const n = Math.max(1, Math.round((p.clase === "clerigo" ? Math.ceil(base * 1.5) : base) * (q === 2 ? 1.4 : q === 0 ? 0.75 : 1)));
      const objetivos = h.a === "grupo" ? S.players : h.a === "yo" ? [p] : [masHerido()];
      const partes = objetivos.map(o => {
        const real = curar(o, n), oi = idx(o);
        if (S.stats) S.stats[S.turno].curado += real;
        if (h.regen && o.alma > 0) { o.est = o.est || {}; o.est.regen = Math.max(o.est.regen || 0, h.regen); }
        if (h.a === "grupo" || o === p) ["veneno", "quemadura", "sangrado"].forEach(k => { if (o.est) delete o.est[k]; });
        if (h.limpia && o.est) Object.keys(o.est).forEach(k => { if (!BUENOS.includes(k)) delete o.est[k]; });
        fx({ tipo: "cura", objetivo: "h" + oi }); fx({ tipo: "numero", objetivo: "h" + oi, texto: "+" + real, color: RP.hoja[4] });
        return `${o.nombre} +${real}`;
      });
      const tx = `${p.nombre} usa ${h.nombre}${q === 2 ? " · ¡perfecto!" : q === 0 ? " · pulso tembloroso" : ""} → ${partes.join(", ")} PG`;
      log(tx, "ok"); mostrarTirada(tx, true);
      return fin();
    }
    if (["provocar", "roca", "inspirar", "mana", "pacto", "trampa"].includes(h.efecto)) {
      let tx = "";
      if (h.efecto === "provocar") { p.est.provocando = h.turnos || 3; fx({ tipo: "numero", objetivo: yo, texto: "¡A POR MÍ!", color: RP.fuego[3], fila: 1 }); tx = `${p.nombre} desafía a los enemigos: irán a por él.`; }
      if (h.efecto === "roca") { p.est.roca = h.turnos || 3; fx({ tipo: "magia", objetivo: yo, rampa: RP.piedra }); tx = `${p.nombre} usa ${h.nombre}: recibirá 3 de daño menos por golpe.`; }
      if (h.efecto === "inspirar") { S.players.forEach((x, i) => { if (x.alma > 0) { x.est = x.est || {}; x.est.inspirado = 3; fx({ tipo: "magia", objetivo: "h" + i, rampa: RP.bronce }); } }); tx = `${p.nombre} usa ${h.nombre}: el grupo, inspirado (+2 ataque y daño).`; }
      if (h.efecto === "mana") {
        const otros = S.players.filter(x => x.alma > 0 && x !== p), q2 = (otros.length ? otros : [p]).reduce((a, x) => ((x.pm || 0) / pmMax(x) < (a.pm || 0) / pmMax(a) ? x : a));
        const antes = q2.pm || 0; q2.pm = Math.min(pmMax(q2), antes + 5);
        fx({ tipo: "magia", objetivo: "h" + idx(q2), rampa: RP.mar }); tx = `${p.nombre} da maná a ${q2.nombre}: +${q2.pm - antes} PM.`;
      }
      if (h.efecto === "pacto") { const paga = Math.min(4, p.alma - 1); p.alma -= paga; const antes = p.pm || 0; p.pm = Math.min(pmMax(p), antes + 6); fx({ tipo: "numero", objetivo: yo, texto: "-" + paga, color: RP.sangre[4] }); fx({ tipo: "magia", objetivo: yo, rampa: RP.sangre }); tx = `${p.nombre} sella un pacto de sangre: −${paga} PG, +${p.pm - antes} PM.`; }
      if (h.efecto === "trampa") { c.trampa = { por: S.turno }; tx = `${p.nombre} prepara una trampa de cepo. El próximo enemigo que actúe la pisará.`; }
      log(tx, "ok"); mostrarTirada(tx, true);
      return fin();
    }
    if (h.efecto === "escudo") { c.escudo = true; fx({ tipo: "magia", objetivo: yo }); }
    else blancos.forEach(k => {
      const rr = c.rivales[k];
      fx({ tipo: "magia", objetivo: "e" + k });
      const est = { aturde: ["paralisis", 1], maldice: ["maldito", 99], debilita: ["debil", 3], veneno: ["veneno", h.turnos] }[h.efecto];
      if (est && ponerEstado(rr, est[0], est[1], false, "e" + k)) marcar(rr);
    });
    const tx = `${p.nombre} usa ${h.nombre}${blancos.length > 1 ? "" : c.rivales.length > 1 ? ` contra ${r0.nombre}` : ""}: ${resumenHab(id, p).toLowerCase()}.`;
    log(tx, "ok"); mostrarTirada(tx, true);
    return fin();
  }
  if (tipo === "equipo") {
    const A = ataqueEquipo(p);
    if (!A || (c.equipo || 0) < 100) return;
    const [qs, ts] = String(arg).split(":");
    const q = +qs || 0, t = objetivoValido(ts === undefined ? c.objetivo : +ts);
    c.equipo = A.sello.recarga || 0;
    rachar(S.turno, q);
    if (MEC) MEC.golpe(MEC.elementoTipo(A.tipo)); /* [MECÁNICAS] */
    const blancos = A.area ? vivosR() : [t];
    fx({ tipo: "anuncio", texto: "⚡ " + A.nombre, sub: `${p.nombre} y ${A.con.nombre}`, tono: A.tipo });
    fx({ tipo: "destello", color: "rgba(255,201,92,0.35)" });
    fx({ tipo: "ataque", actor: yo });
    const qi = S.players.indexOf(A.con);
    if (qi >= 0) fx({ tipo: "ataque", actor: "h" + qi }); else fx({ tipo: "ataque", actor: "m" });
    const mods = stat(p, A.tipo === "fisica" ? "ani" : A.tipo === "sagrada" ? "tem" : stat(p, "raz") >= stat(p, "elo") ? "raz" : "elo") + (A.con.mascota ? 2 : Math.max(...Object.keys(STATS).map(k => stat(A.con, k)))) + bonoReliquias(p);
    const mult = (q === 2 ? 1.5 : q === 1 ? 1.15 : 0.85) * (A.sello.mult || 1);
    const crit = q === 2 && Math.random() < (A.sello.critico || 0.15) + 0.15;
    const partes = [];
    let visto = false;
    blancos.forEach(k => {
      const rr = c.rivales[k];
      if (rr.hp <= 0) return;
      const tv = tirarVer(A.dado[0] * (crit ? 2 : 1), A.dado[1], mods);
      const final = Math.round(tv.total * mult * (blancos.length > 1 ? 0.85 : 1));
      if (!visto) { visto = true; fx({ tipo: "dano", dados: tv.dados, caras: tv.caras, bono: tv.bono, total: final, color: A.tipo, crit, quien: `${p.nombre} y ${A.con.nombre}`, accion: A.nombre }); }
      fx({ tipo: A.tipo === "fisica" ? "tajo" : "proyectil", actor: yo, objetivo: "e" + k, forma: A.tipo === "sagrada" ? "luz" : "orbe", rampa: RP.bronce });
      partes.push(danarRival(k, final, A.tipo, crit, 1, RP.bronce, S.turno));
      [A.aplica, A.sello.extra && [A.sello.extra[0], A.sello.extra[1], 1]].forEach(es => { if (es && rr.hp > 0 && Math.random() < es[2] && ponerEstado(rr, es[0], es[1], false, "e" + k)) { marcar(rr); partes.push(ESTADOS[es[0]].nombre.toLowerCase()); } });
    });
    if (A.cura) S.players.forEach((x, i) => { if (x.alma > 0) { const cu = curar(x, A.cura); if (cu) { fx({ tipo: "cura", objetivo: "h" + i }); fx({ tipo: "numero", objetivo: "h" + i, texto: "+" + cu, color: RP.hoja[4] }); } } });
    const tx = `¡Ataque en equipo! ${p.nombre} y ${A.con.nombre}: ${A.nombre} → ${partes.join(" · ")}${A.cura ? ` · el grupo se cura ${A.cura}` : ""}`;
    log(tx, "nivel"); mostrarTirada(tx, true);
    return fin();
  }
  if (tipo === "suceso") {
    const sc = c.suceso, SC = sc && SUCESOS_CAMPO[sc.k];
    if (!SC) return;
    const [qs, ts] = String(arg).split(":");
    const q = +qs || 0, t = objetivoValido(ts === undefined ? c.objetivo : +ts), mult = q === 2 ? 1.5 : q === 1 ? 1 : 0.5;
    c.suceso = null;
    rachar(S.turno, q);
    fx({ tipo: "anuncio", texto: SC.nombre, sub: `${p.nombre} · ${SC.verbo}`, tono: SC.cura ? "cura" : "turno" });
    fx({ tipo: "ataque", actor: yo });
    const partes = [];
    if (SC.dado || SC.estado) {
      (SC.area ? vivosR() : [t]).forEach(k => {
        const rr = c.rivales[k];
        if (rr.hp <= 0) return;
        if (SC.dado) { fx({ tipo: SC.tipo === "fisica" ? "tajo" : "magia", objetivo: "e" + k, rampa: RP.fuego }); partes.push(danarRival(k, Math.round(tirar(SC.dado[0], SC.dado[1]) * mult), SC.tipo, q === 2, 1, RP.fuego, S.turno)); }
        if (SC.estado && rr.hp > 0 && Math.random() < SC.estado[2] * (q ? 1 : 0.5) && ponerEstado(rr, SC.estado[0], SC.estado[1], false, "e" + k)) { marcar(rr); partes.push(`${rr.nombre}: ${ESTADOS[SC.estado[0]].nombre.toLowerCase()}`); }
      });
      if (SC.area) fx({ tipo: "destello", color: "rgba(255,159,90,0.3)" });
    }
    if (SC.cura) S.players.forEach((x, i) => { if (x.alma > 0) { const cu = curar(x, Math.round(tirar(SC.cura[0], SC.cura[1]) * mult)); if (cu) { fx({ tipo: "cura", objetivo: "h" + i }); fx({ tipo: "numero", objetivo: "h" + i, texto: "+" + cu, color: RP.hoja[4] }); partes.push(`${x.nombre} +${cu}`); } } });
    if (SC.oro) { const n = Math.round((SC.oro[0] + Math.floor(Math.random() * (SC.oro[1] - SC.oro[0] + 1))) * mult); S.players.forEach(x => { x.oro += n; }); fx({ tipo: "numero", objetivo: yo, texto: `+${n} po`, color: RP.bronce[4], fila: 1 }); partes.push(`+${n} po cada uno`); }
    if (SC.pm) { S.players.forEach(x => { if (x.alma > 0) x.pm = Math.min(pmMax(x), (x.pm || 0) + Math.round(SC.pm * mult)); }); partes.push(`+${Math.round(SC.pm * mult)} PM al grupo`); }
    if (SC.equipo) { c.equipo = Math.min(100, (c.equipo || 0) + Math.round(SC.equipo * mult)); partes.push("energía de equipo"); }
    const tx = `${p.nombre}: ${SC.verbo.toLowerCase()} (${SC.nombre.toLowerCase()})${q === 2 ? " · ¡perfecto!" : q === 0 ? " · a medias" : ""} → ${partes.join(" · ") || "nada"}`;
    log(tx, "ok"); mostrarTirada(tx, true);
    return fin();
  }
  if (tipo === "objeto") {
    const [o, ts] = String(arg).split(":");
    if (!S.zurron[o] || o === "bendicion" || !TIENDA.USO_COMBATE.includes(o)) return;
    const t = objetivoValido(ts === undefined ? c.objetivo : +ts), r = c.rivales[t];
    S.zurron[o]--;
    if (MEC) MEC.golpe(MEC.elemObjeto(o)); /* [MECÁNICAS] fuego, escarcha, relámpago, agua bendita y ácido tienen elemento */
    if (o === "pocion" || o === "superior") {
      const q = masHerido(), qi = idx(q);
      const real = curar(q, o === "pocion" ? 8 : maxAlma(q));
      fx({ tipo: "cura", objetivo: "h" + qi }); fx({ tipo: "numero", objetivo: "h" + qi, texto: "+" + real, color: RP.hoja[4] });
      log(`${p.nombre} da ${OBJETOS[o].nombre.toLowerCase()} a ${q.nombre}: +${real} PG.`, "ok");
    }
    if (o === "fuego") { fx({ tipo: "ataque", actor: yo }); fx({ tipo: "proyectil", actor: yo, objetivo: "e" + t, forma: "orbe", rampa: RP.fuego }); log(`${p.nombre} lanza fuego de alquimista → ${danarRival(t, tirar(3, 6), "arcana", false, 1, RP.fuego, S.turno)}`, "ok"); }
    if (o === "sueno") { ponerEstado(r, "paralisis", 1, false, "e" + t); marcar(r); log(`${p.nombre} sopla polvo de sueño: ${r.nombre} se duerme un turno.`, "ok"); }
    /* Consumibles de la tienda (tienda.js). */
    const nom = (OBJETOS[o] || {}).nombre || o;
    if (o === "humo") {
      if (c.jefe) { S.zurron[o]++; log(`${p.nombre} busca la bomba de humo, pero de un jefe no se huye.`, "ko"); return fin(); }
      fx({ tipo: "destello", color: "rgba(200,200,210,0.55)" }); fx({ tipo: "anuncio", texto: "¡Bomba de humo!", sub: "El grupo se esfuma", tono: "apoyo" });
      log(`${p.nombre} lanza una bomba de humo. Cuando se despeja, el grupo ya está lejos.`, "ok");
      fx({ tipo: "logro", id: "huida" });
      S.players.forEach(x => { if (x.alma > 0) x.est = {}; });
      S.equipoGuardado = Math.floor((c.equipo || 0) / 2);
      S.combate = null; objetivoLocal = null; S.botin = []; S.bloqueo = null;
      S.fase = "resultado";
      S.resultado = { ok: true, tipo: "huida", linea: null, texto: "Entre toses y humo gris, os escabullís por donde habéis venido. Ni gloria ni botín, pero tampoco heridas nuevas.", efectos: [] };
      guardar(); render();
      return fin();
    }
    if (o === "gigante") { p.est.gigante = 3; fx({ tipo: "magia", objetivo: yo, rampa: RP.fuego }); fx({ tipo: "numero", objetivo: yo, texto: "¡GIGANTE!", color: ESTADOS.gigante.color, fila: 2 }); log(`${p.nombre} bebe una poción de gigante: sus golpes harán el doble de daño.`, "ok"); }
    if (o === "relampago") {
      fx({ tipo: "ataque", actor: yo, conjuro: true }); fx({ tipo: "destello", color: "rgba(150,200,255,0.4)" });
      const partes = vivosR().map(k => { fx({ tipo: "proyectil", actor: yo, objetivo: "e" + k, forma: "luz", elem: "rayo" }); const tx = danarRival(k, tirar(3, 8), "arcana", false, 1, RP.mar, S.turno); const rr = c.rivales[k]; return rr.hp > 0 && Math.random() < 0.3 && ponerEstado(rr, "paralisis", 1, false, "e" + k) ? (marcar(rr), tx + " · paralizado") : tx; });
      log(`${p.nombre} lee el pergamino y el rayo salta de enemigo en enemigo → ${partes.join(" · ")}`, "ok");
    }
    if (o === "acido") { fx({ tipo: "proyectil", actor: yo, objetivo: "e" + t, forma: "orbe", rampa: RP.hoja }); const tx = danarRival(t, tirar(2, 6), "arcana", false, 1, RP.hoja, S.turno); if (r.hp > 0) { r.caExtra = (r.caExtra || 0) - 3; marcar(r); } log(`${p.nombre} lanza un frasco de ácido → ${tx}${r.hp > 0 ? `. La armadura de ${r.nombre} humea: −3 CA` : ""}`, "ok"); }
    if (o === "escarcha") { fx({ tipo: "proyectil", actor: yo, objetivo: "e" + t, forma: "orbe", rampa: RP.mar, elem: "hielo" }); const tx = danarRival(t, tirar(1, 8), "arcana", false, 1, RP.mar, S.turno); const ok = r.hp > 0 && ponerEstado(r, "congelado", 1, false, "e" + t); if (ok) marcar(r); log(`${p.nombre} revienta una bomba de escarcha → ${tx}${ok ? ". ¡Congelado!" : ""}`, "ok"); }
    if (o === "agua") { fx({ tipo: "proyectil", actor: yo, objetivo: "e" + t, forma: "luz" }); log(`${p.nombre} rocía agua bendita → ${danarRival(t, tirar(3, 6), "sagrada", false, r.nomuerto ? 2 : 1, RP.bronce, S.turno)}`, "ok"); }
    if (o === "escudo_perg") { c.escudo = true; fx({ tipo: "magia", objetivo: yo, rampa: RP.mar }); log(`${p.nombre} lee el pergamino: un muro de fuerza se alza delante del grupo.`, "ok"); }
    if (["campanilla", "remedio", "elixir"].includes(o)) { fx({ tipo: "conjuro", actor: yo }); log(`${p.nombre} usa ${nom.toLowerCase()}: ${consumibleDeGrupo(o)}.`, "ok"); }
    return fin();
  }
  if (tipo === "fila") {
    p.fila = filaDe(S.turno) === "delante" ? "detras" : "delante";
    fx({ tipo: "salto", actor: yo });
    log(`${p.nombre} pasa a la fila de ${p.fila === "delante" ? "delante" : "atrás"}.`, "ok");
    return fin();
  }
  if (tipo === "concentrar") {
    const ant = p.pm;
    p.pm = Math.min(pmMax(p), (p.pm || 0) + 3);
    fx({ tipo: "magia", objetivo: yo, rampa: RP.mar });
    log(`${p.nombre} se concentra y recupera ${p.pm - ant} PM.`, "ok");
    return fin();
  }
  if (tipo === "forcejeo") {
    const t = objetivoValido(c.objetivo);
    if (MEC) MEC.golpe("fisico"); /* [MECÁNICAS] */
    fx({ tipo: "ataque", actor: yo }); fx({ tipo: "tajo", actor: yo, objetivo: "e" + t });
    log(`${p.nombre} forcejea a la desesperada → ${danarRival(t, tirar(1, 4, Math.max(0, stat(p, "ani"))), "fisica", false, 1, undefined, S.turno)}`, "ok");
    return fin();
  }
  if (tipo === "anillo") {
    if (!S.anillo || c.anilloUsado) return;
    c.anilloUsado = true;
    c.rivales.forEach((r, k) => { if (r.hp > 0) ponerEstado(r, "paralisis", 1, false, "e" + k); });
    log(`${p.nombre} se vuelve invisible. Los enemigos no saben a quién atacar.`, "ok");
    return fin();
  }
}
/* La capa de las sombras esconde a su dueño la primera ronda (si queda alguien más a quien atacar). */
/* Fila de cada héroe: delante pega y recibe más; detrás está protegido pero sus golpes cuerpo a cuerpo flojean. */
const filaDe = i => { const p = S.players[i]; return p && p.fila ? p.fila : i >= 3 ? "detras" : "delante"; };
function heroeAlAzarVivo() {
  let l = vivos();
  if (S.combate && S.combate.ronda === 1) { const vis = l.filter(i => !objEspecial(S.players[i], "sombras")); if (vis.length) l = vis; }
  /* Los de delante reciben más golpes que los de atrás (dos tercios contra un tercio). */
  const delante = l.filter(i => filaDe(i) === "delante");
  if (delante.length && delante.length < l.length && Math.random() < 0.67) l = delante;
  const prov = l.filter(i => S.players[i].est && S.players[i].est.provocando);
  if (prov.length && Math.random() < 0.8) l = prov;
  return l.length ? l[Math.floor(Math.random() * l.length)] : -1;
}
/* Velocidad del combate (menú): las esperas se acortan sin quitar nada. */
const VELOCIDADES = { normal: 1, rapida: 1.6, turbo: 2.4 };
let VEL = VELOCIDADES[leer("dym-vel", "rapida")] || 1.6;
const esperar = ms => new Promise(res => setTimeout(res, RAPIDO ? 10 : reducido ? Math.min(ms, 150) : ms / VEL));
/* Defensa activa: cuando un ataque va a dar, el dueño del héroe juega un minijuego de defensa en su móvil.
   El anfitrión espera el resultado (0, 1 o 2) un tiempo y, si no llega, cuenta como 0. */
let ventana = null;
const DURACION_DEFENSA = tipo => (RAPIDO ? 300 : { contra: 3700, zafarse: 2100, parada: 1600 }[tipo] || 1500);
const MAGICOS = new Set(["liche", "elemental", "diablillo", "sombra", "devorador", "vampiro"]);
function ventanaBloqueo(ti, tipo) {
  const p = S.players[ti];
  if (!p || p.alma <= 0) return Promise.resolve(0);
  const dur = DURACION_DEFENSA(tipo);
  S.bloqueo = { i: ti, n: Date.now(), tipo, dur, dir: Math.random() < 0.5 ? "izq" : "der", semilla: Math.floor(Math.random() * 1e6) };
  guardar(); render();
  return new Promise(res => {
    const cerrar = () => {
      if (!ventana) return;
      clearTimeout(ventana.t); ventana = null;
      const q = S && S.bloqueo && S.bloqueo.q !== undefined ? S.bloqueo.q : 0;
      if (S) S.bloqueo = null;
      res(q);
    };
    ventana = { cerrar, t: setTimeout(cerrar, dur + (S.online ? 1400 : 250)) };
  });
}
function bloquear(v) {
  if (!S || !S.bloqueo || S.bloqueo.q !== undefined) return;
  const [q, n] = String(v).split(":");
  if (n && +n !== S.bloqueo.n) return;
  S.bloqueo.q = Math.max(0, Math.min(2, +q || 0));
  if (ventana) ventana.cerrar();
}
async function turnoEnemigo(ri, enRonda = false) {
  const S0 = S, c = S.combate, r = c.rivales[ri], e = ENEMIGOS[r.clave], o = "e" + ri;
  const sigue = () => S === S0 && S.combate === c;
  c.enemigoActua = true; c.actua = ri;
  ocupado = true; document.body.classList.add("ocupado");
  guardar(); render();
  await esperar(350);
  if (!sigue()) return;
  /* Enemigos que reaccionan: huyen malheridos, curan a un aliado o piden refuerzos. */
  if (r.hp > 0 && !r.jefe && !c.jefe) {
    const vivosE = c.rivales.filter(x => x.hp > 0);
    if (!r.esbirro && !c.elite && r.hp <= r.hpMax * 0.18 && vivosE.length > 1 && Math.random() < 0.3) {
      r.hp = 0; r.huido = true; fx({ tipo: "numero", objetivo: o, texto: "¡HUYE!", color: RP.hueso[4], grande: true }); fx({ tipo: "muerte", objetivo: o });
      log(`${r.nombre} huye despavorido.`, "ok"); await esperar(500); c.enemigoActua = false; c.actua = -1; if (!enRonda) { ocupado = false; document.body.classList.remove("ocupado"); avanzar(); prepararTurno(); } return;
    }
    const herido = vivosE.find(x => x !== r && x.hp < x.hpMax * 0.4);
    if (herido && ["goblin", "kobold", "diablillo", "esqueleto"].includes(r.clave) && (c.curados || 0) < 2 && Math.random() < 0.45) {
      c.curados = (c.curados || 0) + 1;
      const cu = Math.ceil(herido.hpMax * 0.25); herido.hp = Math.min(herido.hpMax, herido.hp + cu);
      fx({ tipo: "cura", objetivo: "e" + c.rivales.indexOf(herido) }); fx({ tipo: "numero", objetivo: "e" + c.rivales.indexOf(herido), texto: "+" + cu, color: RP.hoja[4] });
      log(`${r.nombre} venda a ${herido.nombre}: +${cu} PG.`, "ko"); await esperar(550); c.enemigoActua = false; c.actua = -1; if (!enRonda) { ocupado = false; document.body.classList.remove("ocupado"); avanzar(); prepararTurno(); } return;
    }
    if (c.rivales.indexOf(r) === 0 && !c.refuerzos && r.hp < r.hpMax * 0.5 && c.rivales.length < 3 && Math.random() < 0.35) {
      c.refuerzos = true;
      const nuevo = crearRival(azarDe(ESBIRROS[Math.max(0, S.acto)]), { esbirro: true, factor: 0.45 });
      c.rivales.push(nuevo); c.orden.push({ t: "e", r: c.rivales.length - 1, ini: 0 }); nombrarRivales(c.rivales);
      fx({ tipo: "anuncio", texto: "¡Refuerzos!", sub: `${r.nombre} pide ayuda`, tono: "ko" });
      log(`${r.nombre} silba y llega ${nuevo.nombre}.`, "ko");
    }
  }
  if (c.trampa && r.hp > 0) {
    const por = c.trampa.por; c.trampa = null;
    fx({ tipo: "golpe", objetivo: o });
    const t = `${r.nombre} pisa la trampa de cepo → ${danarRival(ri, tirar(2, 6), "fisica", false, 1, undefined, por)}`;
    const para = r.hp > 0 && Math.random() < 0.6 && ponerEstado(r, "paralisis", 1, false, o);
    log(t + (para ? ". ¡Queda atrapado!" : ""), "ok");
    await esperar(500);
    if (!sigue()) return;
  }
  const atk = r.atk + r.atkMod - (r.est.debil ? 2 : 0);
  const quemandose = !!r.est.quemadura;
  const salta = tickEstados(r, false, o);
  if (r.hp <= 0) fx({ tipo: "muerte", objetivo: o }); else comprobarFase(ri);
  if (r.hp <= 0) { /* los estados lo han rematado */ }
  else if (salta) { r.quemado = false; await esperar(350); if (!sigue()) return; }
  else {
    const cada = n => c.ronda % n === 0;
    if (r.regenera) {
      if (r.quemado || quemandose) log(`${r.nombre} no puede regenerarse: el fuego le ha cauterizado.`, "ok");
      else if (r.hp < r.hpMax) { const cu = Math.min(r.regenera, r.hpMax - r.hp); r.hp += cu; log(`${r.nombre} se regenera: +${cu} PG.`, "ko"); fx({ tipo: "cura", objetivo: o }); }
      r.quemado = false;
    }
    if (r.cura && cada(r.cura.cada) && r.hp < r.hpMax) { const cu = Math.min(r.cura.n, r.hpMax - r.hp); r.hp += cu; log(`${r.cura.txt} (+${cu} PG).`, "ko"); fx({ tipo: "cura", objetivo: o }); }
    if (r.furia && !r.partido && r.hp <= r.hpMax / 2) { r.partido = true; log(`${r.nombre} entra en furia: ataca una vez más por ronda.`, "ko"); }
    if (c.escudo) { log(`${r.nombre} ataca, pero el escudo lo para todo.`, "ok"); c.escudo = false; fx({ tipo: "ataque", actor: o }); }
    else {
      const n = r.ataques + (r.partido ? 1 : 0);
      const sp = ESPECIALES[r.clave], usaEsp = !!sp && cada(sp.cada);
      if (usaEsp) {
        fx({ tipo: "anuncio", texto: sp.nombre, sub: r.nombre, tono: "ko" });
        log(`${r.nombre} usa ${sp.nombre}.`, "ko");
        await esperar(500);
        if (!sigue()) return;
      }
      if (usaEsp && sp.todos) {
        fx({ tipo: "ataque", actor: o }); fx({ tipo: "destello", color: "rgba(255,140,60,0.3)" });
        const partes = vivos().map(i => {
          const dmg = Math.max(1, Math.round(tirar(e.dano[0], e.dano[1], e.dano[2] + (r.danoExtra || 0)) * (sp.mult || 1)));
          let tx = `${S.players[i].nombre} ${danarHeroe(i, dmg, false).split(".")[0]}`;
          if (S.players[i].alma > 0 && Math.random() < sp.estado[2] && ponerEstado(S.players[i], sp.estado[0], sp.estado[1], true, "h" + i)) tx += ` (${ESTADOS[sp.estado[0]].nombre.toLowerCase()})`;
          return tx;
        });
        log(`${sp.nombre}: ${partes.join(", ")}.`, "ko");
        if (typeof COMPANEROS_X !== "undefined") COMPANEROS_X.golpeArea(S, r, Math.max(1, Math.round(tirar(e.dano[0], e.dano[1], e.dano[2]) * (sp.mult || 1)))); /* [COMPAÑEROS] */
        render();
        await esperar(400);
        if (!sigue()) return;
      }
      for (let k = usaEsp && sp.todos ? 1 : 0; k < n; k++) {
        /* [COMPAÑEROS] a veces el golpe va contra un compañero (no tienen minijuego de defensa). */
        if (typeof COMPANEROS_X !== "undefined" && !(usaEsp && !sp.todos && k === 0) && COMPANEROS_X.recibeGolpe(S, r, ri, vivos().length)) { render(); await esperar(650); if (!sigue()) return; if (r.hp <= 0) break; continue; }
        const ti = heroeAlAzarVivo();
        if (ti < 0) break;
        const t = S.players[ti];
        const especial = usaEsp && !sp.todos && k === 0;
        fx({ tipo: "ataque", actor: o, objetivo: "h" + ti, corre: !MAGICOS.has(r.clave) });
        if (t.clase === "barbaro" && !t.fl.reflejos) { t.fl.reflejos = true; log(`${t.nombre} esquiva sin mirar (sentido del peligro).`, "ok"); fx({ tipo: "numero", objetivo: "h" + ti, texto: "FALLO", color: RP.hueso[3] }); await esperar(300); if (!sigue()) return; continue; }
        const rr = d(20), def = ca(t);
        const esquiva = rr !== 20 && Math.random() < pasivas(t).esquivar;
        const ok = (rr === 20 || (rr !== 1 && rr + atk >= def)) && !(r.est.ciego && Math.random() < 0.5) && !esquiva;
        if (esquiva) log(`${t.nombre} se escurre en el último momento.`, "ok");
        mostrarTirada.ultimo = rr;
        if ($("#dado")) ESCENARIO.dibujarDado($("#dado"), rr);
        if (ok) {
          let dmg = Math.max(1, Math.round((tirar(e.dano[0] * (rr === 20 ? 2 : 1), e.dano[1], e.dano[2] + (r.danoExtra || 0)) - (c.blando ? 2 : 0)) * (especial ? sp.mult || 1 : 1)));
          if (especial && sp.sinDano) dmg = 0;
          /* Defensa según el ataque: especial → esquivar; mágico → disipar; normal → bloquear. */
          const alterna = Math.random() < 0.5;
          const tipoDef = especial ? (alterna ? "esquiva" : "zafarse") : MAGICOS.has(r.clave) ? (alterna ? "disipar" : "contra") : alterna ? "bloqueo" : "parada";
          const fam = FAMILIA_DEF[tipoDef];
          fx({ tipo: "tiradaEnemigo", n: rr, det: { quien: r.nombre, accion: especial ? sp.nombre : `ataca a ${t.nombre}`, mod: atk, total: rr + atk, contra: `CA ${def}`, ok: true, tipo: "ataque" } });
          await esperar(650);
          if (!sigue()) return;
          const q = await ventanaBloqueo(ti, tipoDef);
          if (!sigue()) return;
          const mult = q === 2 ? (fam === "esquiva" ? 0 : 0.25) : q === 1 ? (fam === "disipar" ? 0.6 : 0.5) : 1;
          rachar(ti, q);
          if (q) {
            const evitado = dmg - Math.round(dmg * mult);
            dmg = Math.round(dmg * mult); c.bloqueos++; if (S.stats) S.stats[ti].bloqueos++;
            fx({ tipo: "numero", objetivo: "h" + ti, texto: { bloqueo: "BLOQUEO", parada: "PARADA", esquiva: "ESQUIVA", zafarse: "¡LIBRE!", disipar: "DISIPADO", contra: "REFLEJADO" }[tipoDef], color: RP.mar[4], fila: 1 }); fx({ tipo: "bloqueo" });
            if (q === 2) {
              c.equipo = Math.min(100, (c.equipo || 0) + 15);
              if (objEspecial(t, "eco") && r.hp > 0) log(`Anillo del eco: ${t.nombre} contraataca → ${danarRival(ri, tirar(1, 8, 2), "fisica", false, 1, undefined, ti)}`, "ok");
              /* Parada perfecta: réplica inmediata. Contrahechizo perfecto: el hechizo vuelve a quien lo lanzó. */
              if (tipoDef === "parada" && r.hp > 0) { fx({ tipo: "ataque", actor: "h" + ti }); fx({ tipo: "tajo", actor: "h" + ti, objetivo: o }); log(`${t.nombre} para y replica → ${danarRival(ri, tirar(1, 6, Math.max(0, stat(t, "ani"))), "fisica", false, 1, undefined, ti)}`, "ok"); }
              if (tipoDef === "contra" && r.hp > 0 && evitado > 0) { fx({ tipo: "proyectil", actor: "h" + ti, objetivo: o, forma: "orbe", rampa: RP.magia }); log(`${t.nombre} devuelve el hechizo → ${danarRival(ri, Math.max(1, Math.ceil(evitado * 0.6)), "arcana", false, 1, RP.magia, ti)}`, "ok"); }
            }
          }
          if (r.hp <= 0) { log(`${r.nombre} cae antes de rematar su golpe.`, "ok"); fx({ tipo: "muerte", objetivo: o }); render(); break; }
          const nota = q === 2 ? ` · ¡${{ esquiva: "esquiva limpia", zafarse: "se libera", disipar: "disipado", contra: "contrahechizo", parada: "parada y réplica" }[tipoDef] || "parada perfecta"}!` : q === 1 ? ` · ${fam === "esquiva" ? "esquiva a medias" : fam === "disipar" ? "lo debilita" : "¡bloqueado!"}` : "";
          let txt = `${especial ? sp.nombre : r.nombre} → ${t.nombre}: ${rr} ${fmt(atk)} vs CA ${def}${nota} → ${dmg > 0 ? danarHeroe(ti, dmg, true, ri) : "sin daño"}`;
          const pinchos = (objEspecial(t, "espinas") ? 2 : 0) + (reliquia("espinas") ? 2 : 0);
          if (dmg > 0 && pinchos && r.hp > 0) { r.hp = Math.max(0, r.hp - pinchos); fx({ tipo: "numero", objetivo: o, texto: "-" + pinchos, color: RP.hoja[4], fila: 1 }); txt += `. Espinas: ${pinchos}`; if (r.hp <= 0) fx({ tipo: "muerte", objetivo: o }); }
          if (r.golpeEstado && t.alma > 0 && dmg > 0 && !(r.golpeEstado[0] === "quemadura" && objEspecial(t, "egida")) && Math.random() < r.golpeEstado[2] && ponerEstado(t, r.golpeEstado[0], r.golpeEstado[1], true, "h" + ti)) txt += `. ${ESTADOS[r.golpeEstado[0]].nombre}`;
          if (especial && t.alma > 0 && !(q === 2 && fam === "esquiva")) [sp.estado, sp.extra].forEach(es => { if (es && Math.random() < es[2] * (q ? 0.5 : 1) && ponerEstado(t, es[0], es[1], true, "h" + ti)) txt += `. ${ESTADOS[es[0]].nombre}`; });
          if (r.drena && r.hp > 0) { const cu = Math.max(1, Math.floor(dmg / 2)); r.hp = Math.min(r.hpMax, r.hp + cu); txt += `. Bebe y se cura ${cu}`; }
          if (r.roba && t.oro > 0) { const rob = Math.min(r.roba, t.oro); t.oro -= rob; c.robado[ti] = (c.robado[ti] || 0) + rob; txt += `. Roba ${rob} po`; }
          log(txt, "ko"); mostrarTirada(txt, false);
        } else {
          fx({ tipo: "tiradaEnemigo", n: rr, det: { quien: r.nombre, accion: `ataca a ${t.nombre}`, mod: atk, total: rr + atk, contra: `CA ${def}`, ok: false, tipo: "ataque" } });
          await esperar(550);
          if (!sigue()) return;
          const txt = `${r.nombre} → ${t.nombre}: ${rr} ${fmt(atk)} vs CA ${def} → falla`;
          fx({ tipo: "numero", objetivo: "h" + ti, texto: "FALLO", color: RP.hueso[3] });
          log(txt, "ok"); mostrarTirada(txt, true);
        }
        render();
        if (r.hp <= 0) break;
        await esperar(320);
        if (!sigue()) return;
      }
      if (r.hp > 0 && r.area && cada(r.area.cada)) {
        const partes = vivos().map(i => {
          fx({ tipo: "magia", objetivo: "h" + i, rampa: RP.fuego });
          const tx = `${S.players[i].nombre} ${danarHeroe(i, d(r.area.dado) + Math.floor((r.danoExtra || 0) / 2), false).split(".")[0]}`;
          if (r.areaEstado && S.players[i].alma > 0 && Math.random() < r.areaEstado[2]) ponerEstado(S.players[i], r.areaEstado[0], r.areaEstado[1], true, "h" + i);
          return tx;
        });
        fx({ tipo: "anuncio", texto: r.area.txt.replace(/^[^ ]+ /, "").replace(/^./, x => x.toUpperCase()), sub: r.nombre, tono: "ko" });
        if (partes.length) { fx({ tipo: "destello", color: "rgba(255,120,60,0.35)" }); log(`${r.area.txt}: ${partes.join(", ")}.`, "ko"); }
        if (typeof COMPANEROS_X !== "undefined") COMPANEROS_X.golpeArea(S, r, d(r.area.dado)); /* [COMPAÑEROS] */
      }
      if (r.hp > 0 && r.estado && cada(r.estado.cada)) {
        const ti = heroeAlAzarVivo();
        if (ti >= 0) {
          const t = S.players[ti];
          if (ponerEstado(t, "paralisis", 1, true, "h" + ti)) { log(`${r.estado.txt.replace("{x}", t.nombre)}.`, "ko"); fx({ tipo: "golpe", objetivo: "h" + ti }); }
        }
      }
    }
  }
  c.enemigoActua = false; c.actua = -1;
  if (enRonda) return;
  ocupado = false; document.body.classList.remove("ocupado");
  if (todosCaidos()) return victoria();
  if (!vivos().length) return derrota();
  avanzar(); prepararTurno();
}
/* ---------- Premios: tras cada combate, elegid 1 carta de 3 (en élites y jefes, reliquias) ---------- */
function ofrecerPremios(tipo) {
  const a = Math.max(0, S.acto), n = 3 + (augurio("abanico") ? 1 : 0) + (S.premioExtra ? 1 : 0);
  const libres = Object.keys(RELIQUIAS).filter(k => !reliquia(k));
  let cartas;
  if (tipo !== "combate") {
    cartas = sortear(libres, n - 1, id => (PESO_TIENDA[rareza(id)] || 1) * (tipo === "jefe" && rareza(id) !== "comun" ? 2 : 1)).map(id => ({ t: "reliquia", id }));
    cartas.push({ t: "oro", n: 25 + 10 * a });
  } else {
    const gen = {
      oro: () => ({ t: "oro", n: 10 + 6 * a + d(6) }),
      consumible: () => ({ t: "consumible", id: sortear(TIENDA.USO_COMBATE.concat(TIENDA.USO_MAPA, ["trebol", "ganzua"]), 1)[0] }),
      objeto: () => ({ t: "objeto", id: sacarBotin(Math.random() < 0.35) }),
      respiro: () => ({ t: "respiro", n: 30 }),
      px: () => ({ t: "px", n: 4 + 2 * a })
    };
    const ks = Object.keys(gen).sort(() => Math.random() - 0.5).slice(0, n);
    cartas = ks.map(k => gen[k]());
    /* De vez en cuando, una reliquia entre las cartas. */
    if (libres.length && Math.random() < 0.12) cartas[cartas.length - 1] = { t: "reliquia", id: sortear(libres, 1)[0] };
  }
  S.ofertaP = { tipo, cartas: cartas.filter(x => x && (x.id === undefined || OBJETOS[x.id])) };
  if (!S.ofertaP.cartas.length) S.ofertaP = null;
}
const PREMIO_TIT = { oro: "Bolsa de oro", consumible: "Del zurrón del enemigo", objeto: "Botín", reliquia: "Reliquia", respiro: "Respiro", px: "Lección aprendida" };
function textoPremio(c) {
  const P = TIENDA.PREMIOS[c.t] || {}, o = c.id && OBJETOS[c.id];
  return { titulo: o ? o.nombre : PREMIO_TIT[c.t] || c.t, chip: o ? (c.t === "reliquia" ? "Reliquia" : RAREZAS[rareza(c.id)]) : c.t === "oro" ? `${c.n} po` : c.t === "px" ? `${c.n} PX` : "", desc: P.desc ? P.desc(c.id !== undefined ? c.id : c.n) : "" };
}
function elegirPremio(k) {
  const of = S.ofertaP, c = of && of.cartas[+k];
  if (!c) return;
  S.ofertaP = null;
  const out = [];
  if (c.t === "oro") out.push(...aplicarFx({ oro: c.n }));
  if (c.t === "consumible") { S.zurron[c.id] = (S.zurron[c.id] || 0) + 1; out.push(`+1 ${OBJETOS[c.id].nombre}`); }
  if (c.t === "objeto") { S.botin.push(c.id); anunciarBotin(); out.push(`${OBJETOS[c.id].nombre} (botín)`); }
  if (c.t === "reliquia") ganarReliquia(c.id, out);
  if (c.t === "respiro") { S.players.forEach(p => { if (p.alma > 0) { curar(p, Math.ceil((maxAlma(p) * c.n) / 100)); p.pm = Math.min(pmMax(p), (p.pm || 0) + 3); } }); out.push(`Respiro: +${c.n} % PG y +3 PM`); }
  if (c.t === "px") out.push(...ganarXp(c.n));
  if (S.resultado) S.resultado.efectos.push(...out);
  log(`Premio elegido: ${textoPremio(c).titulo}.`, "ok");
  sonar("botin");
  guardar(); render();
}
function victoria() {
  const sc = S.esc, c = S.combate, principal = c.rivales[0];
  if (typeof MODOS !== "undefined") MODOS.alVencer(S); /* [MODOS] cuento: los caídos se levantan con 1 PG */
  S.equipoGuardado = Math.floor((c.equipo || 0) / 2);
  fx({ tipo: "victoria" });
  fx({ tipo: "salto", actor: "h*" });
  const extra = [];
  let robado = 0;
  S.players.forEach((p, i) => { if (c.robado[i]) { p.oro += c.robado[i]; robado += c.robado[i]; } });
  if (robado) extra.push(`+${robado} po recuperadas`);
  const pesadilla = S.dificultad === "dificil";
  S.players.forEach(p => { if (p.alma > 0) p.est = {}; });
  if (S.players.some(p => p.clase === "bardo")) { S.players.forEach(p => { if (p.alma > 0) curar(p, 3); }); extra.push("Inspiración +3 PG"); }
  S.players.forEach(p => { if (p.clase === "brujo" && p.alma > 0) { curar(p, 4); extra.push(`Pacto: +4 PG ${p.nombre}`); } });
  if (tiene("respiro")) { S.players.forEach(p => { if (p.alma > 0) curar(p, Math.ceil(maxAlma(p) * 0.3)); }); extra.push("Segundo respiro: +30 % PG"); }
  if (reliquia("raices")) { S.players.forEach(p => { if (p.alma > 0) curar(p, 5); }); extra.push("Raíces del roble: +5 PG"); }
  if (reliquia("cuerno") && Math.random() < 0.4) { const id = sortear(TIENDA.USO_COMBATE.concat(TIENDA.USO_MAPA), 1)[0]; if (id) { S.zurron[id] = (S.zurron[id] || 0) + 1; extra.push(`Cuerno de la abundancia: ${OBJETOS[id].nombre}`); } }
  if (c.combos) extra.push(`${c.combos} combo${c.combos > 1 ? "s" : ""}`);
  avanzarEncargo("sobrevivir", c.jefe ? "jefe" : c.elite ? "elite" : "combate");
  if (typeof COMPANEROS_X !== "undefined") COMPANEROS_X.trasCombate(S, c, sc, extra); /* [COMPAÑEROS] curas, lealtad, contratos y deserciones */
  else if (S.companero && COMPANEROS[S.companero.clave]) { S.companero.quedan--; if (S.companero.quedan <= 0) { extra.push(`${COMPANEROS[S.companero.clave].nombre} se despide`); log(`${COMPANEROS[S.companero.clave].nombre} se despide y sigue su camino.`, "esc"); S.companero = null; } }
  if (S.players.some(p => p.raza === "satiro" && p.alma > 0)) { S.players.forEach(p => { if (p.alma > 0) p.pm = Math.min(pmMax(p), (p.pm || 0) + 2); }); extra.push("Alegría salvaje: +2 PM al grupo"); }
  const oroT = S.players.reduce((a, p) => a + pasivas(p).oro, 0);
  if (oroT) { S.players.forEach(p => { p.oro += oroT; }); extra.push(`Bolsillos hondos: +${oroT} po c/u`); }
  if (S.mascota && MASCOTAS_DEF[S.mascota.clave] && MASCOTAS_DEF[S.mascota.clave].oro) { const o = MASCOTAS_DEF[S.mascota.clave].oro; S.players.forEach(p => { p.oro += o; }); extra.push(`El gato trae ${o} po c/u`); }
  if (c.bloqueos) extra.push(`${c.bloqueos} bloqueo${c.bloqueos > 1 ? "s" : ""}`);
  /* Logros y runas (cada móvil los guarda para sí al ver el efecto). */
  if (sc.esJefe && LOGROS[principal.clave]) fx({ tipo: "logro", id: principal.clave });
  if (sc.esJefe && !c.caidos) fx({ tipo: "logro", id: "intactos" });
  if (c.perfectos >= 5) fx({ tipo: "logro", id: "certero" });
  if (c.combos >= 3) fx({ tipo: "logro", id: "combos" });
  if (principal.clave === "mimico") fx({ tipo: "logro", id: "mimico" });
  if (c.bloqueos) fx({ tipo: "bloqueos", n: c.bloqueos });
  const runas = Math.ceil((sc.esJefe ? 3 : sc.esElite ? 1 : 0) * dif().runas * (MEC ? MEC.multRunas() : 1)); /* [MECÁNICAS] leyenda */
  if (runas) { fx({ tipo: "runas", n: runas }); extra.push(`+${runas} runas`); }
  S.combate = null;
  objetivoLocal = null;
  S.botin = [];
  if (sc.esJefe || sc.esElite || sc.botinSeguro || Math.random() < 0.5 + 0.15 * (c.rivales.length - 1)) S.botin.push(sacarBotin(sc.esJefe || sc.esElite || sc.botinBueno));
  /* Racha: combates seguidos sin que caiga nadie. Cada 3, un cofre de racha. */
  S.rachaV = c.caidos ? 0 : (S.rachaV || 0) + 1;
  S.marcador = S.marcador || {};
  S.marcador.rachaMax = Math.max(S.marcador.rachaMax || 0, S.rachaV);
  if (S.rachaV >= 2) extra.push(`Racha sin bajas ×${S.rachaV}`);
  if (S.rachaV && S.rachaV % 3 === 0) { S.botin.push(sacarBotin(true)); extra.push("¡Cofre de racha!"); fx({ tipo: "anuncio", texto: `¡Racha ×${S.rachaV}!`, sub: "Cofre de racha: botín raro o mejor", tono: "turno" }); }
  if (S.rachaV >= 5) fx({ tipo: "logro", id: "racha5" });
  /* Jefes: bendición. Todos: premio a elegir (en élites y jefes, reliquias). */
  if (sc.esJefe) ofrecerBendiciones();
  ofrecerPremios(sc.esJefe ? "jefe" : sc.esElite ? "elite" : "combate");
  if (MEC) extra.push(...MEC.alVencer(c)); /* [MECÁNICAS] premio del contrato */
  if (sc.esJefe && S.players.length >= 3) S.botin.push(sacarBotin(false));
  anunciarBotin();
  const fxV = Object.assign({}, sc.victoria.fx);
  if (c.rivales.length > 1) { fxV.oro = (fxV.oro || 0) + 4 * (c.rivales.length - 1); fxV.xp = (fxV.xp || 0) + 2 * (c.rivales.length - 1); }
  const efectos = aplicarFx(fxV).concat(extra);
  S.fase = "resultado";
  S.resultado = { ok: true, tipo: "victoria", enemigo: principal.clave, rivales: c.rivales.map(r => r.clave), linea: null, texto: sc.victoria.t, efectos };
  log(`¡Victoria contra ${c.rivales.length > 1 ? c.rivales.map(r => r.nombre).join(", ") : principal.nombre}!`, "ok");
  guardar(); render();
}
function derrota() {
  if (S.derrota) return;
  if (typeof MODOS !== "undefined" && MODOS.alCaerGrupo(S)) return; /* [MODOS] cuento: se repite la pelea */
  S.derrota = true;
  if (S.combate) { S.combate.fase = "fin"; S.combate.enemigoActua = false; }
  S.bloqueo = null;
  fx({ tipo: "derrota" });
  fx({ tipo: "runas", n: Math.max(1, Math.ceil((S.acto + 1) * dif().runas)) });
  log("Todo el grupo ha caído.", "ko");
  registrarAventura("derrota");
  guardar(); render();
}

/* ---------- Iconos pixelados del mapa ---------- */
const cacheIconos = {};
function iconoNodo(tipo) {
  /* Rutas: favores y secretos usan iconos existentes. */
  if (tipo === "favor") tipo = "tienda";
  if (tipo === "secreto") tipo = "misterio";
  if (cacheIconos[tipo]) return cacheIconos[tipo];
  const g = new PX.Rejilla(14, 14), C = PX.Capa;
  if (tipo === "combate" || tipo === "elite") {
    new C(14, 14).linea(2, 2, 10, 10, 2).linea(11, 2, 3, 10, 2).pintar(g, tipo === "elite" ? RP.sangre : RP.hierro, { relieve: 1, min: 2 });
    new C(14, 14).rect(1, 9, 4, 2).rect(9, 9, 4, 2).pintar(g, RP.bronce, { plano: 3 });
    new C(14, 14).rect(1, 11, 2, 2).rect(11, 11, 2, 2).pintar(g, RP.madera, { plano: 2 });
  } else if (tipo === "evento") {
    new C(14, 14).ell(6.5, 6.5, 5.5, 5.5).pintar(g, RP.tela.azul, { relieve: 3 });
    const pinta = { set fillStyle(v) {}, fillRect: (x, y, w, h) => { for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) g.set(x + a, y + b, RP.hueso[4]); } };
    PX.texto(pinta, "?", 4, 2, RP.hueso[4], null, 2);
  } else if (tipo === "huellas") {
    [[3, 9], [8, 4]].forEach(([x, y]) => { new C(14, 14).ell(x + 1.5, y + 1.5, 1.6, 2.2).pintar(g, RP.hueso, { plano: 3 }); g.set(x, y - 2, RP.hueso[3]).set(x + 2, y - 2, RP.hueso[3]); });
  } else if (tipo === "altar") {
    new C(14, 14).rect(2, 8, 10, 4).rect(3, 6, 8, 2).pintar(g, RP.piedra, { relieve: 2 });
    new C(14, 14).ell(7, 4, 2.5, 2.5).pintar(g, RP.sangre, { relieve: 2 });
    g.set(7, 1, RP.fuego[3]).set(6, 2, RP.fuego[2]).set(8, 2, RP.fuego[2]);
  } else if (tipo === "misterio") {
    new C(14, 14).ell(6.5, 6.5, 5.5, 5.5).pintar(g, RP.tela.violeta, { relieve: 3 });
    const pinta = { set fillStyle(v) {}, fillRect: (x, y, w, h) => { for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) g.set(x + a, y + b, RP.bronce[4]); } };
    PX.texto(pinta, "?", 4, 2, RP.bronce[4], null, 2);
  } else if (tipo === "tesoro") {
    new C(14, 14).rect(2, 3, 10, 3).pintar(g, RP.madera, { relieve: 1 });
    new C(14, 14).rect(2, 6, 10, 6).pintar(g, RP.madera, { relieve: 2 });
    new C(14, 14).rect(2, 6, 10, 1).rect(6, 3, 2, 9).pintar(g, RP.bronce, { plano: 3 });
    g.set(6, 7, RP.bronce[4]).set(7, 7, RP.bronce[4]).set(6, 8, PX.CONTORNO).set(7, 8, PX.CONTORNO);
  } else if (tipo === "tienda") {
    new C(14, 14).ell(7, 8.5, 4.8, 4.2).pintar(g, RP.madera, { relieve: 2 });
    new C(14, 14).rect(5, 3, 5, 2).pintar(g, RP.madera, { plano: 1 });
    g.set(7, 8, RP.bronce[4]).set(6, 9, RP.bronce[3]).set(8, 9, RP.bronce[3]).set(7, 10, RP.bronce[3]);
  } else if (tipo === "hoguera") {
    new C(14, 14).linea(2, 12, 11, 10, 2).linea(2, 10, 11, 12, 2).pintar(g, RP.madera, { relieve: 1 });
    new C(14, 14).ell(7, 6.5, 3.5, 4).on(7, 2).on(6, 3).pintar(g, RP.fuego, { relieve: 2, min: 2 });
    g.set(7, 8, RP.fuego[4]).set(7, 7, RP.fuego[4]);
  } else if (tipo === "trama") {
    /* Pergamino dorado con sello rojo: la historia principal. */
    new C(14, 14).rect(2, 3, 10, 8).pintar(g, RP.hueso, { relieve: 2 });
    new C(14, 14).rect(1, 2, 12, 2).rect(1, 10, 12, 2).pintar(g, RP.bronce, { relieve: 1, min: 2 });
    for (const y of [5, 7]) for (let x = 3; x < 10; x++) if ((x + y) % 3) g.set(x, y, RP.madera[2]);
    new C(14, 14).ell(9.5, 9.5, 2, 2).pintar(g, RP.sangre, { relieve: 1, min: 2 });
    g.set(12, 1, RP.bronce[4]).set(1, 13, RP.bronce[4]);
  } else if (tipo === "auxilio") {
    /* Campana de alarma con chispa: alguien pide ayuda. */
    new C(14, 14).poly([[4, 10], [5, 4], [7, 2], [9, 4], [10, 10]]).rect(3, 10, 8, 2).pintar(g, RP.bronce, { relieve: 2, min: 1 });
    new C(14, 14).rect(6, 12, 2, 2).pintar(g, RP.hierro, { plano: 3 });
    g.set(1, 3, RP.fuego[4]).set(12, 3, RP.fuego[4]).set(1, 6, RP.fuego[3]).set(12, 6, RP.fuego[3]).set(2, 5, RP.fuego[2]).set(11, 5, RP.fuego[2]);
  } else if (tipo === "jefe") {
    new C(14, 14).ell(7, 6, 5.2, 4.8).rect(4, 9, 7, 3).pintar(g, RP.hueso, { relieve: 2 });
    [[5, 6], [9, 6]].forEach(([x, y]) => { g.set(x, y, PX.CONTORNO).set(x, y + 1, PX.CONTORNO).set(x - 1, y, RP.sangre[3]); });
    g.set(7, 9, PX.CONTORNO).set(5, 11, PX.CONTORNO).set(7, 11, PX.CONTORNO).set(9, 11, PX.CONTORNO);
  } else {
    new C(14, 14).rect(3, 2, 1, 11).pintar(g, RP.madera, { plano: 2 });
    new C(14, 14).poly([[4, 2], [12, 4], [4, 7]]).pintar(g, RP.tela.granate, { relieve: 1, min: 2 });
  }
  g.contorno();
  return (cacheIconos[tipo] = g.aCanvas(1));
}
function pintarIconos(raiz) {
  raiz.querySelectorAll("canvas[data-icono]").forEach(cv => {
    const ALIAS = { forja: "arma_fisica", santuario: "bendicion", ruinas: "runa" };
    if (ESCENARIO.icono(cv, ALIAS[cv.dataset.icono] || cv.dataset.icono, +cv.dataset.tam || 28)) return;
    const img = iconoNodo(cv.dataset.icono), dpr = window.devicePixelRatio || 1;
    const s = Math.max(1, Math.round(((+cv.dataset.tam || 28) * dpr) / 14));
    cv.width = cv.height = 14 * s; cv.style.width = cv.style.height = (14 * s) / dpr + "px";
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, 14 * s, 14 * s);
  });
}
function pintarRetratos(raiz = document) {
  if (typeof INTERFAZ !== "undefined") INTERFAZ.pintar(raiz);
  raiz.querySelectorAll("canvas[data-look]").forEach(cv => { try { ESCENARIO.retrato(cv, JSON.parse(cv.dataset.look)); } catch (e) {} });
  raiz.querySelectorAll("canvas[data-rival]").forEach(cv => { const [t, k] = cv.dataset.rival.split(":"); ESCENARIO.retratoRival(cv, t, k); });
  pintarIconos(raiz);
}

/* ---------- Pantallas ---------- */
function renderBloqueo() {
  const b = S && S.combate && S.bloqueo, p = b && S.players[b.i];
  const mio = !!b && b.q === undefined && !!p && (!S.online || p.uid === miId) && S.combate.fase === "resolver" && Date.now() - b.n < (b.dur || 1500) + 4000;
  if (!mio || renderBloqueo.n === b.n) return;
  renderBloqueo.n = b.n;
  vibrar(25);
  const enviar = q => (S.online && !esHost() ? enviarBloqueo(`${q}:${b.n}`) : ejecutar("bloquear", `${q}:${b.n}`));
  minijuego(b.tipo || "bloqueo", { dur: b.dur, dir: b.dir, semilla: b.semilla, sub: `¡Atacan a ${p.nombre}!`, generoso: pasivas(p).defensa }, enviar);
}
function render() {
  if (S) vista = "juego";
  /* [MODOS] generador con semilla solo durante el desafío; [DIARIO] apunta PNJ (solo quien manda). */
  if (typeof MODOS !== "undefined") MODOS.sincronizar(S, !S || !S.online || esHost());
  if (typeof DIARIO !== "undefined" && S && (!S.online || esHost())) DIARIO.observar(S);
  if (SONIDO.ctx) musica(pistaActual());
  renderBloqueo();
  for (const id of ["inicio", "unirse", "seleccion", "juego"]) $("#p-" + id).hidden = vista !== id;
  if (vista === "inicio") renderInicio();
  if (vista === "unirse") renderUnirse();
  if (vista === "seleccion") renderSeleccion();
  if (vista === "juego") renderJuego();
  if (modal) renderModal();
}
/* ---------- Portada: cortos de 5–6 s de la aventura detrás de un menú flotante ---------- */
const CORTOS = [
  { cap: ["Acto I", "Emboscada en el bosque"], fondo: "bosque", rivales: [["goblin", 14], ["lobo", 16]], guion: [
    [400, { tipo: "ataque", actor: "h0", objetivo: "e0", corre: true }],
    [760, { tipo: "golpe", objetivo: "e0" }, { tipo: "numero", objetivo: "e0", texto: "-8" }, { r: 0, hp: 6 }],
    [1500, { tipo: "conjuro", actor: "h1" }],
    [1800, { tipo: "proyectil", actor: "h1", objetivo: "e1", forma: "orbe", elem: "fuego", rampa: "fuego" }],
    [2250, { tipo: "golpe", objetivo: "e1", fuerte: true }, { tipo: "numero", objetivo: "e1", texto: "-16", fila: 1 }, { r: 1, hp: 0 }, { tipo: "muerte", objetivo: "e1" }],
    [3000, { tipo: "ataque", actor: "e0", objetivo: "h0", corre: true }],
    [3380, { tipo: "golpe", objetivo: "h0" }, { tipo: "numero", objetivo: "h0", texto: "-4" }],
    [3900, { tipo: "ataque", actor: "h3" }],
    [4050, { tipo: "proyectil", actor: "h3", objetivo: "e0", forma: "flecha" }],
    [4400, { tipo: "golpe", objetivo: "e0", fuerte: true }, { tipo: "numero", objetivo: "e0", texto: "CRITICO!", fila: 1 }, { r: 0, hp: 0 }, { tipo: "muerte", objetivo: "e0" }],
    [4900, { tipo: "salto", actor: "h*" }]] },
  { cap: ["Elige camino", "Cada cruce, una historia"], cenital: { acto: 0, n: 3, semilla: 11, carteles: ["combate", "tesoro", "misterio"] }, guion: [
    [1700, { sel: 0 }], [2300, { sel: 2 }], [2900, { sel: 1 }],
    [3500, { tipo: "ir", rama: 1, dur: 1600 }]] },
  { cap: ["Acto II", "La Mazmorra"], fondo: "cripta", rivales: [["esqueleto", 18], ["esqueleto", 18]], guion: [
    [400, { tipo: "ataque", actor: "e0", objetivo: "h0", corre: true }],
    [780, { tipo: "golpe", objetivo: "h0", fuerte: true }, { tipo: "numero", objetivo: "h0", texto: "-7" }],
    [1500, { tipo: "conjuro", actor: "h2" }],
    [1750, { tipo: "cura", objetivo: "h0" }, { tipo: "numero", objetivo: "h0", texto: "+9", color: "hoja" }],
    [2500, { tipo: "ataque", actor: "h0", objetivo: "e0", corre: true }],
    [2880, { tipo: "tajo", objetivo: "e0" }, { tipo: "golpe", objetivo: "e0", fuerte: true }, { tipo: "numero", objetivo: "e0", texto: "-18", fila: 1 }, { r: 0, hp: 0 }, { tipo: "muerte", objetivo: "e0" }],
    [3600, { tipo: "conjuro", actor: "h1" }],
    [3850, { tipo: "proyectil", actor: "h1", objetivo: "e1", forma: "orbe", elem: "hielo", rampa: "mar" }],
    [4300, { tipo: "golpe", objetivo: "e1", fuerte: true }, { tipo: "numero", objetivo: "e1", texto: "-15" }, { r: 1, hp: 0 }, { tipo: "muerte", objetivo: "e1" }],
    [4800, { tipo: "salto", actor: "h*" }]] },
  { cap: ["Acto IV", "Ignárax, el dragón"], fondo: "guarida", rivales: [["dragon", 120]], guion: [
    [500, { tipo: "ataque", actor: "e0", objetivo: "h0" }, { tipo: "destello", color: "rgba(255,120,40,0.35)" }],
    [900, { tipo: "golpe", objetivo: "h0", fuerte: true }, { tipo: "golpe", objetivo: "h1" }, { tipo: "numero", objetivo: "h0", texto: "-12" }, { tipo: "numero", objetivo: "h1", texto: "-9" }],
    [1700, { tipo: "ataque", actor: "h0", objetivo: "e0", corre: true }],
    [2080, { tipo: "golpe", objetivo: "e0" }, { tipo: "numero", objetivo: "e0", texto: "-14" }, { r: 0, hp: 96 }],
    [2700, { tipo: "conjuro", actor: "h1" }, { tipo: "conjuro", actor: "h2" }],
    [3000, { tipo: "proyectil", actor: "h1", objetivo: "e0", forma: "orbe", elem: "rayo", rampa: "magia" }, { tipo: "proyectil", actor: "h2", objetivo: "e0", forma: "luz", rampa: "bronce" }],
    [3450, { tipo: "golpe", objetivo: "e0", fuerte: true }, { tipo: "destello" }, { tipo: "numero", objetivo: "e0", texto: "CRITICO -31", fila: 1 }, { r: 0, hp: 65 }],
    [4200, { tipo: "ataque", actor: "h3" }],
    [4350, { tipo: "proyectil", actor: "h3", objetivo: "e0", forma: "flecha" }],
    [4700, { tipo: "golpe", objetivo: "e0" }, { tipo: "numero", objetivo: "e0", texto: "-11" }, { r: 0, hp: 54 }]] },
  { cap: ["En marcha", "Bosque, mazmorra, castillo y volcán"], fondo: "camino", marcha: true, guion: [[100, { tipo: "viaje", dur: 5200 }]] }
];
const HEROES_PORTADA = [
  ...EJEMPLO,
  { nombre: "Sylva", raza: "elfo", clase: "explorador", look: { piel: "clara", pelo: "negro", tela: "verde", peinado: "largo" } }
];
const portada = { k: -1, timers: [], rivales: [] };
function pararPortada() { portada.timers.forEach(clearTimeout); portada.timers = []; }
function siguienteCorto() {
  pararPortada();
  if (vista !== "inicio" || !escInicio) return;
  portada.k = (portada.k + 1) % CORTOS.length;
  const C = CORTOS[portada.k];
  const heroes = HEROES_PORTADA.map((h, i) => ({ look: lookDe(nuevoHeroe(h)), fila: i >= 3 ? "detras" : "delante" }));
  portada.rivales = (C.rivales || []).map(([clave, hp]) => ({ tipo: "enemigo", clave, hp, max: hp }));
  const cen = C.cenital ? Object.assign({ sel: null }, C.cenital) : null;
  escInicio.mostrar({ fondo: C.fondo || "camino", cenital: cen, heroes, rivales: portada.rivales.slice(), activo: -1, marcha: !!C.marcha, niebla: 0, clima: null, hora: portada.k === 3 ? 0.9 : 0.2, ruta: 0 });
  const cap = $("#inicio-cap");
  cap.querySelector("small").textContent = C.cap[0]; cap.querySelector("b").textContent = C.cap[1];
  cap.classList.remove("ver"); void cap.offsetWidth; cap.classList.add("ver");
  $("#inicio-pasos").innerHTML = CORTOS.map((_, i) => `<i class="${i === portada.k ? "ahora" : ""}"></i>`).join("");
  for (const [t, ...pasos] of C.guion) portada.timers.push(setTimeout(() => {
    if (vista !== "inicio") return pararPortada();
    for (const e of pasos) {
      if ("sel" in e) { escInicio.mostrar({ cenital: Object.assign({}, escInicio.vista.cenital, { sel: e.sel }) }); continue; }
      if ("r" in e) { portada.rivales[e.r] = Object.assign({}, portada.rivales[e.r], { hp: e.hp, derrotado: e.hp <= 0 }); escInicio.mostrar({ rivales: portada.rivales.slice() }); continue; }
      const x = Object.assign({}, e);
      if (typeof x.rampa === "string") x.rampa = RP[x.rampa];
      if (typeof x.color === "string" && RP[x.color]) x.color = RP[x.color][4];
      escInicio.efecto(x);
    }
  }, t));
  portada.timers.push(setTimeout(siguienteCorto, 5800));
}
function renderInicio() {
  if (!escInicio) escInicio = ESCENARIO.crear($("#lienzo-inicio"), { observar: $("#p-inicio") });
  escInicio.completa(Math.round(window.innerHeight * 0.6));
  escInicio.ajustar();
  if (!portada.timers.length) { portada.k = -1; siguienteCorto(); }
  const guardada = cargar();
  const online = red.listo ? !!(red.db && red.room) : true;
  $("#inicio-botones").innerHTML = `
    ${guardada ? `<button type="button" class="boton grande" data-ui="cargar">Continuar partida</button>` : ""}
    <button type="button" class="boton grande${guardada ? " sec" : ""}" data-ui="crear" ${online ? "" : "disabled"}>Crear partida en línea</button>
    <div class="inicio-fila">
      <button type="button" class="boton sec" data-ui="ir-unirse" ${online ? "" : "disabled"}>Unirse con código</button>
      <button type="button" class="boton sec" data-ui="local">Jugar en este móvil</button>
    </div>
    ${VB ? VB.botonInicio() : ""}
    <button type="button" class="altar" data-ui="altar"><span>ᚱ</span> Altar de runas <b>${meta().runas}</b><em>${Object.keys(meta().logros).length}/${Object.keys(LOGROS).length} logros</em></button>
    ${online ? "" : `<p class="nota">Para jugar en línea, abre el juego en claude.ai con tu cuenta.</p>`}`;
  /* [MODOS] tarjeta del desafío de hoy */
  if (typeof MODOS !== "undefined") { $("#inicio-botones").insertAdjacentHTML("beforeend", MODOS.htmlInicio()); pintarRetratos($("#inicio-botones")); }
}
function renderUnirse() {
  const i = $("#codigo-mesa");
  if (document.activeElement !== i) setTimeout(() => i.focus(), 50);
}

/* Selección de personajes: 90 segundos para elegir clase, raza y aspecto. */
let relojSel = null;
function empezarSeleccionLocal() {
  sel.online = false; sel.listo = false;
  if (!sel.heroes.length) sel.heroes = [heroeAlAzar(0)];
  sel.actual = 0;
  sel.fin = Date.now() + SEGUNDOS * 1000;
  vista = "seleccion"; render();
}
function tickSeleccion() {
  if (vista !== "seleccion") return;
  const quedan = Math.max(0, Math.ceil((sel.fin - Date.now()) / 1000));
  const r = $("#sel-reloj");
  r.textContent = `${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, "0")}`;
  r.classList.toggle("urgente", quedan <= 10);
  $("#sel-barra i").style.width = `${(100 * quedan) / SEGUNDOS}%`;
  if (quedan > 0 || !sel.fin) return;
  if (!sel.online) return comenzarLocal();
  if (esHost()) comenzarEnLinea();
}
function comenzarLocal() { sel.fin = 0; nuevaPartida(sel.heroes.map(h => JSON.parse(JSON.stringify(h))), null, sel.dif); }
function heroeEditado() { return sel.heroes[sel.online ? 0 : sel.actual]; }
function renderSeleccion() {
  if (!relojSel) relojSel = setInterval(tickSeleccion, 250);
  const h = heroeEditado();
  $("#sel-codigo").innerHTML = sel.online ? `Código <b>${esc(red.mesa || "")}</b>` : "En este móvil";
  const jugadores = sel.online ? jugadoresSala() : sel.heroes.map((x, i) => ({ id: "l" + i, heroe: x, listo: false }));
  if (!escSel) escSel = ESCENARIO.crear($("#lienzo-sel"), { observar: $("#p-seleccion"), limites: () => [$("#caja-sel").clientWidth - 12, Math.max(60, window.innerHeight * (window.innerHeight < 600 ? 0.11 : window.innerHeight < 760 ? 0.15 : 0.25))] });
  escSel.ajustar();
  { const tj = $("#sel-jugadores").getBoundingClientRect().top; if (tj > 0) escSel.completa(Math.round(Math.max(window.innerHeight * 0.22, tj - 6))); }
  escSel.mostrar({ fondo: "taberna", heroes: jugadores.map(j => ({ look: Object.assign({ raza: j.heroe.raza, clase: j.heroe.clase }, j.heroe.look) })), rival: { tipo: "pnj", clave: "tabernero" }, activo: sel.online ? 0 : sel.actual });
  const nombre = $("#sel-nombre");
  if (document.activeElement !== nombre) nombre.value = h.nombre;
  const cl = CLASES[h.clase], rz = RAZAS[h.raza], p = nuevoHeroe(h);
  $("#sel-clase").innerHTML = `<p class="sel-tit"><strong>${cl.nombre}</strong><span class="etiqueta">${cl.rol}</span></p>
    <ul class="habs-ini">${p.habs.map(id => `<li><b>${H(id).nombre}</b><span>${resumenHab(id, p)}</span></li>`).join("")}</ul>
    <p><b>${cl.pasiva}:</b> ${cl.pasivaDesc}</p>`;
  $("#sel-raza").innerHTML = `<p class="sel-tit"><strong>${rz.nombre}</strong><span class="etiqueta">${Object.keys(rz.mods).map(s => `${ABREV[s]} ${fmt(rz.mods[s])}`).join(" · ")}${rz.alma ? ` · PG +${rz.alma}` : ""}</span></p>
    <p><b>${rz.pasiva}:</b> ${rz.pasivaDesc}</p>`;
  $("#sel-stats").innerHTML = Object.keys(STATS).map(k => `<span><b>${fmt(p.base[k])}</b>${ABREV[k]}</span>`).join("") + `<span><b>${p.almaBase}</b>PG</span><span><b>${ca(p)}</b>CA</span>`;
  $("#sel-jugadores").innerHTML = jugadores.map((j, i) => `
    <button type="button" class="chip-jugador${(!sel.online && i === sel.actual) || (sel.online && j.id === miId) ? " sel" : ""}${j.listo || j.host ? " listo" : ""}" ${sel.online ? "disabled" : `data-ui="sel-heroe" data-i="${i}"`}>
      <canvas class="mini" data-tam="26" data-look='${esc(JSON.stringify(Object.assign({ raza: j.heroe.raza, clase: j.heroe.clase }, j.heroe.look)))}'></canvas>
      <span>${esc(j.heroe.nombre || "?")}${j.host ? " ★" : j.listo ? " ✓" : ""}</span></button>`).join("")
    + (!sel.online && sel.heroes.length < MAX_HEROES ? `<button type="button" class="chip-jugador mas" data-ui="sel-anadir">+ Héroe</button>` : "")
    + (!sel.online && sel.heroes.length > 1 ? `<button type="button" class="chip-jugador mas" data-ui="sel-quitar">Quitar</button>` : "");
  /* Dificultad: la elige quien juega en local o el anfitrión; los demás ven la suya. */
  const manda = !sel.online || esHost();
  if (!manda) { const hp = red.peers.find(x => x.presence && red.doc && x.presence.id === red.doc.host); if (hp && DIFICULTADES[hp.presence.dif]) sel.dif = hp.presence.dif; if (hp && typeof hp.presence.leyenda === "number") sel.leyenda = hp.presence.leyenda; }
  if (!DIFICULTADES[sel.dif]) sel.dif = "normal";
  $("#sel-dif").innerHTML = Object.keys(DIFICULTADES).map(k => `<button type="button" class="${k === sel.dif ? "sel" : ""}" data-ui="dif" data-k="${k}" ${manda ? "" : "disabled"} title="${DIFICULTADES[k].desc}">${DIFICULTADES[k].nombre}</button>`).join("") + (MEC ? MEC.htmlLeyenda(sel, manda) : "");
  $("#sel-dif-desc").textContent = DIFICULTADES[sel.dif].desc + (MEC ? MEC.textoLeyenda(sel.leyenda || 0) : "") + (manda ? "" : " (la elige el anfitrión)");
  if (VB) VB.pintarSeleccion(manda, !manda && (red.peers.find(x => x.presence && red.doc && x.presence.id === red.doc.host) || {}).presence); /* [VILLABRUMA] */
  const listo = $("#sel-listo");
  if (!sel.online) listo.textContent = "¡A la aventura!";
  else if (esHost()) listo.textContent = `Empezar ya · ${jugadores.length} jugador${jugadores.length === 1 ? "" : "es"}`;
  else listo.textContent = sel.listo ? "Listo ✓ · esperando al anfitrión" : "¡Estoy listo!";
  pintarRetratos($("#p-seleccion"));
  tickSeleccion();
}
/* Opciones de aspecto: usa el editor de muñecos pequeños si está cargado. */
const CAMPOS_ASPECTO = [["piel", "Piel"], ["pelo", "Pelo"], ["ojos", "Ojos"], ["peinado", "Peinado"], ["barba", "Barba"], ["sombrero", "Cabeza"], ["tela", "Ropa"], ["capa", "Capa"], ["accesorio", "Detalle"], ["arma", "Arma"]];
function listaAspecto(campo, h) {
  const CH = window.HEROES_CHIBI, vis = HEROES.RAZAS[h.raza] || {};
  if (!CH) return ({ piel: vis.pieles, pelo: vis.pelos && vis.pelos.length ? vis.pelos : [null], tela: HEROES.TELAS, peinado: HEROES.PEINADOS })[campo] || [null];
  const O = CH.OPCIONES;
  const humana = (vis.pieles || []).includes("clara");
  if (campo === "piel") return humana ? vis.pieles.concat(["palida", "canela", "ebano"].filter(x => O.piel.includes(x))) : vis.pieles;
  if (campo === "pelo") return vis.pelos && vis.pelos.length ? vis.pelos.concat(O.pelo.filter(x => !vis.pelos.includes(x))) : [null];
  if (campo === "peinado") return vis.pelos && vis.pelos.length ? O.peinado : ["calvo"];
  if (campo === "barba") return h.raza === "draconido" ? ["ninguna"] : O.barba;
  if (campo === "arma") return ["clase"].concat(((O.armaClase || {})[h.clase] || []).slice(1), ["ninguna"]);
  return O[campo] || [null];
}
function nombreAspecto(campo, v, h) {
  const CH = window.HEROES_CHIBI, N = CH && CH.NOMBRES[campo];
  if (campo === "arma" && v === "clase" && CH) { const a = ((CH.OPCIONES.armaClase || {})[h.clase] || [])[0]; return a ? CH.NOMBRES.arma[a] : "—"; }
  if (campo === "sombrero" && (v === "clase" || v === undefined)) return "El de la clase";
  if (campo === "barba" && typeof v !== "string") return v ? "Sí" : "Sin barba";
  if (v === undefined || v === null) return ({ ojos: "Los de la raza", capa: "La de la clase", accesorio: "Ninguno", arma: nombreAspecto("arma", "clase", h), tela: "La de la clase" })[campo] || "—";
  return (N && N[v]) || (v == null ? "—" : String(v));
}
function cambiarSeleccion(campo, paso) {
  const h = heroeEditado();
  if (campo === "clase" || campo === "raza") {
    const lista = campo === "clase" ? Object.keys(CLASES) : razasDisponibles();
    const viejo = h[campo];
    h[campo] = lista[(lista.indexOf(viejo) + paso + lista.length) % lista.length];
    if (campo === "clase" && h.look.tela === HEROES.TELA_CLASE[viejo]) h.look.tela = HEROES.TELA_CLASE[h.clase];
    if (campo === "raza") {
      const vis = HEROES.RAZAS[h.raza];
      if (!vis.pieles.includes(h.look.piel)) h.look.piel = vis.pieles[0];
      if (vis.pelos.length && !vis.pelos.includes(h.look.pelo)) h.look.pelo = vis.pelos[0];
    }
  } else {
    const l = listaAspecto(campo, h);
    const i = l.indexOf(h.look[campo] === undefined ? l[0] : h.look[campo]);
    h.look[campo] = l[((i < 0 ? 0 : i) + paso + l.length) % l.length];
  }
  if (sel.online) publicarPresencia();
  renderSeleccion();
  if (modal && modal.tipo === "aspecto") renderModal();
}

/* ---------- Pantalla de juego ---------- */
function limitesJuego() {
  const ancho = $("#p-juego").clientWidth;
  const bajo = window.innerHeight < 720;
  const f = S && S.modo === "mapa" && bajo ? 0.235 : S && S.combate && bajo ? 0.26 : 0.3;
  return [ancho, Math.max(108, Math.min(window.innerHeight * f, (ancho * 9) / 16))];
}
function renderJuego() {
  if (!escJuego) escJuego = ESCENARIO.crear($("#lienzo"), { observar: $("#p-juego"), limites: limitesJuego, cubrir: true });
  if (leer("dym-tuto", null) === null && !modal) { escribir("dym-tuto", "1"); setTimeout(() => abrirModal({ tipo: "tuto" }), 300); }
  const enMapa = S.modo === "mapa" && !S.derrota && !S.final;
  /* Tienda, aprender habilidad y reparto de botín necesitan sitio: se oculta el escenario. */
  const vivo = !enMapa && !S.final && !S.derrota;
  const enTienda = vivo && !(S.fase === "resultado" && S.resultado) && S.esc && S.esc.tipo === "tienda";
  const historiaLarga = vivo && S.esc && S.fase !== "resultado" && (S.esc.historia || S.esc.viaje || (S.esc.tipo === "prueba" && (S.esc.opciones || []).length >= 4 && window.innerHeight < 700));
  const enPanel = enTienda || historiaLarga || !!S.final || (vivo && S.aprender.length > 0) || (vivo && !!S.ofertaB) || (vivo && !!S.ofertaP) || (vivo && S.fase === "resultado" && S.botin.length > 0);
  $("#p-juego").classList.toggle("modo-mapa", enMapa);
  const enCombateLleno = vivo && !!S.combate && !enPanel;
  $("#p-juego").classList.toggle("modo-combate", enCombateLleno);
  $("#p-juego").classList.toggle("ver-grafo", enMapa && verGrafo);
  $("#p-juego").classList.toggle("modo-panel", enPanel);
  escJuego.ajustar();
  if (!$("#dado").dataset.listo) { $("#dado").dataset.listo = "1"; ESCENARIO.dibujarDado($("#dado"), 20); }
  const acto = Math.max(0, S.acto);
  $("#barra-titulo").innerHTML = `<span class="progreso">${ACTOS.slice(0, ultimoActo() + 1).map((_, i) => `<i class="${i < acto ? "hecho" : i === acto ? "ahora" : ""}"></i>`).join("")}</span><span>Acto ${ROMANOS[acto]} · ${typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida ? CAMPANAS.nombreActo(S, acto) : ACTOS[acto].nombre}</span>`;
  sincronizarEscenario();
  renderGrupo();
  if (enMapa) renderMapa(); else { $("#mapa").innerHTML = ""; renderEscena(); }
  if (S.online && !S.players.some(p => p.uid === miId)) {
    const libres = S.players.map((p, i) => [p, i]).filter(([p]) => !conectado(p.uid));
    $("#panel").insertAdjacentHTML("afterbegin", `<div class="reclamar"><p class="quien espera">Estás mirando la partida.${libres.length ? " Puedes llevar a un héroe sin jugador:" : ""}</p>${libres.length ? `<div class="menu dos">${libres.map(([p, i]) => `<button type="button" class="boton sec mini" data-juego="reclamar" data-v="${i}">${esc(p.nombre)}</button>`).join("")}</div>` : ""}</div>`);
  }
  /* Cada pantalla nueva del panel entra con una pequeña animación; en combate, aviso de turno. */
  const clave = [S.modo, S.esc && S.esc.titulo, S.fase, !!S.combate, S.aprender.length, !!S.ofertaB, !!S.ofertaP, S.final, S.derrota].join("|");
  if (clave !== renderJuego.clave) { renderJuego.clave = clave; const pn = $("#panel"); pn.classList.remove("entra"); void pn.offsetWidth; pn.classList.add("entra"); clearTimeout(renderJuego.te); renderJuego.te = setTimeout(() => pn.classList.remove("entra"), 450); }
  const cb = S.combate;
  const turnoClave = cb && cb.fase === "plan" ? `plan:${cb.ronda}:${S.online ? "" : S.turno}` : "";
  if (turnoClave && turnoClave !== renderJuego.turno) {
    const h = heroePlan(miId);
    if (h >= 0) anunciar({ texto: S.online ? "¡Elige tu acción!" : `Ronda ${cb.ronda} · ${S.players[h].nombre}`, sub: S.online ? `${S.players[h].nombre} · ronda ${cb.ronda}` : "Elige su acción", tono: "turno" });
  }
  renderJuego.turno = turnoClave;
  const u = S.log[S.log.length - 1];
  if (u && !$("#dado-info").textContent.trim()) $("#dado-info").textContent = u.t;
  /* En combate el escenario ocupa toda la pantalla y la interfaz flota encima: se mide dónde empieza el HUD. */
  /* El escenario ocupa siempre toda la pantalla; el suelo queda justo encima de la interfaz. */
  const tope = (enMapa && verGrafo) ? window.innerHeight * 0.6 : Math.min(...["#grupo", "#panel"].map(q => $(q).getBoundingClientRect().top).filter(y => y > 40));
  escJuego.completa(verTodo ? Math.round(window.innerHeight * 0.78) : Math.round(Math.max(window.innerHeight * 0.36, Math.min(window.innerHeight * (S.combate || (enMapa && !verGrafo) ? 0.84 : 0.72), tope - (S.combate ? 0 : 4)))));
  /* Entrada en combate a lo Pokémon: destellos y la cámara se aleja del héroe; la interfaz aparece después. */
  if (enCombateLleno && !renderJuego.enCombate && !RAPIDO) {
    escJuego.efecto({ tipo: "encuentro", actor: "h" + Math.max(0, heroeVista()), dur: 1300 });
    sonar("encuentro");
    const pj = $("#p-juego"); pj.classList.add("encuentro"); clearTimeout(renderJuego.tEnc); renderJuego.tEnc = setTimeout(() => pj.classList.remove("encuentro"), 1050);
  }
  renderJuego.enCombate = enCombateLleno;
  /* Escena nueva fuera de combate: el grupo llega andando. */
  const claveEsc = !S.combate && !enMapa && S.esc ? S.esc.titulo + "|" + S.acto : "";
  if (claveEsc && claveEsc !== renderJuego.claveEsc && !RAPIDO) escJuego.efecto({ tipo: "viaje", dur: 1400 });
  renderJuego.claveEsc = claveEsc;
  renderHudObjetivo();
}
/* Ficha flotante del enemigo al que apuntas: nombre, vida, rasgos y qué hará; sigue al enemigo en pantalla. */
function renderHudTurnos() {
  let el = $("#hud-turnos");
  const c = S && S.combate;
  if (!c || !$("#p-juego").classList.contains("modo-combate")) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement("ol"); el.id = "hud-turnos"; el.className = "hud-turnos"; $("#caja-juego").appendChild(el); }
  const items = c.orden.map((a, k) => {
    const muerto = (a.t === "h" && S.players[a.i].alma <= 0) || (a.t === "e" && c.rivales[a.r].hp <= 0);
    const ahora = c.fase === "resolver" && k === c.pos;
    const hecho = c.fase === "resolver" && k < c.pos;
    const cara = a.t === "h" ? `<canvas class="retrato" data-tam="22" data-look='${esc(JSON.stringify(lookConGesto(a.i)))}'></canvas>`
      : a.t === "e" ? (c.rivales[a.r].look ? `<canvas class="retrato" data-tam="22" data-look='${esc(JSON.stringify(c.rivales[a.r].look))}'></canvas>` : `<canvas data-tam="22" data-rival="enemigo:${c.rivales[a.r].clave}"></canvas>`)
      : a.t === "c" && typeof COMPANEROS_X !== "undefined" ? COMPANEROS_X.cara(S, a) : `<b>🐾</b>`;
    return `<li class="${a.t === "e" ? "enemigo" : "aliado"}${muerto ? " muerto" : ""}${ahora ? " ahora" : ""}${hecho ? " hecho" : ""}">${cara}</li>`;
  }).join("");
  const clave = items + c.fase + c.pos;
  if (el.dataset.h !== clave) { el.dataset.h = clave; el.innerHTML = `<li class="ronda">R${c.ronda}</li>` + items; pintarRetratos(el); }
  el.hidden = false;
  el.style.top = Math.round($(".barra").getBoundingClientRect().bottom + 2) + "px";
}
function renderHudObjetivo() {
  renderHudTurnos();
  const viejo = $("#hud-obj"); if (viejo) viejo.hidden = true;
  let el = $("#hud-rivales");
  const c = S && S.combate;
  if (!c || !$("#p-juego").classList.contains("modo-combate")) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement("div"); el.id = "hud-rivales"; el.className = "hud-rivales"; $("#caja-juego").appendChild(el); }
  /* Fichas de enemigo al estilo de las batallas de Pokémon: nombre, CA, vida y estados. Tocar una = apuntarle. */
  const t = miObjetivo(), varios = c.rivales.filter(x => x.hp > 0).length > 1, plan = c.fase === "plan";
  const html = c.rivales.map((r, k) => {
    const pct = Math.max(0, Math.round((100 * r.hp) / r.hpMax)), muerto = r.hp <= 0;
    const rasgos = [r.mod ? r.mod.nombre : c.elite && !r.esbirro ? "élite" : "", r.jefe ? (r.fase === 2 ? "jefe · fase 2" : "jefe") : "", r.debil ? `débil a ${TIPOS_DANO[r.debil].toLowerCase()}` : "", r.resiste ? `resiste ${TIPOS_DANO[r.resiste].toLowerCase()}` : ""].filter(Boolean);
    const ests = Object.keys(r.est || {}).filter(k2 => ESTADOS[k2]).map(k2 => `<i style="--c:${ESTADOS[k2].color}">${ESTADOS[k2].nombre}</i>`).join("");
    const sel = k === t && !muerto;
    return `<button type="button" class="fr${sel ? " sel" : ""}${muerto ? " muerto" : ""}${k === c.actua ? " actua" : ""}${pct <= 25 ? " bajo" : pct <= 55 ? " medio" : ""}" ${muerto ? "disabled" : varios ? `data-ui="objetivo" data-k="${k}"` : `data-ui="bestia" data-k="${r.clave}"`}>
      <span class="fr-cab"><b>${esc(r.nombre)}</b><em>CA ${caRival(r)}</em></span>
      <span class="fr-vida"><small>PV</small><span class="fr-barra"><i style="width:${pct}%"></i></span><span class="fr-num">${Math.max(0, r.hp)}/${r.hpMax}</span></span>
      ${(sel || !varios) && (rasgos.length || ests) ? `<span class="fr-est">${rasgos.map(x => `<u>${esc(x)}</u>`).join("")}${ests}</span>` : ""}
      ${sel && plan ? `<span class="fr-int">${intencion(c, k)}</span>` : ""}</button>`;
  }).join("");
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  el.hidden = false;
  const lt = $("#hud-turnos");
  el.style.top = Math.round((lt && !lt.hidden ? lt.getBoundingClientRect().bottom : $(".barra").getBoundingClientRect().bottom) + 6) + "px";
}
function posicionarHud() {
  return;
  const el = $("#hud-obj");
  if (!el || el.hidden || !S || !S.combate || !escJuego) return;
  const pos = escJuego.pantalla("e" + miObjetivo());
  if (!pos) return;
  const lt = $("#hud-turnos"), w = el.offsetWidth, h = el.offsetHeight, bar = (lt && !lt.hidden ? lt.getBoundingClientRect().bottom : $(".barra").getBoundingClientRect().bottom) + 4;
  const x = Math.max(6, Math.min(window.innerWidth - w - 6, pos.x - w / 2));
  const y = Math.max(bar, pos.y - h - 14);
  el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  el.style.setProperty("--pico", `${Math.round(Math.max(10, Math.min(w - 10, pos.x - x)))}px`);
}
setInterval(posicionarHud, 200);
/* En combate, tocar a un enemigo en el escenario le apunta; tocar a un héroe abre su ficha. */
document.addEventListener("click", ev => {
  const cv = ev.target.closest && ev.target.closest("#lienzo");
  if (cv && S && S.modo === "mapa" && escJuego && escJuego.salidaEn) {
    const r = cv.getBoundingClientRect(), k = escJuego.salidaEn(ev.clientX - r.left, ev.clientY - r.top);
    if (k === null) return;
    const m = S.mapa, libres = m.filas[m.fila][m.col].sig.slice().sort((a, b) => a - b), j = libres[k];
    if (j === undefined) return;
    const boton = document.querySelector(caminoMirado() === j ? `.camino[data-juego="nodo"][data-v="${j}"]` : `.camino[data-ui="ver-camino"][data-v="${j}"]`);
    if (boton && !boton.disabled) boton.click();
    return;
  }
  if (!cv || !S || !S.combate || !escJuego || !$("#p-juego").classList.contains("modo-combate")) return;
  const r = cv.getBoundingClientRect(), id = escJuego.actorEn(ev.clientX - r.left, ev.clientY - r.top);
  if (!id) return;
  if (id[0] === "e") {
    const k = +id.slice(1);
    if (!S.combate.rivales[k] || S.combate.rivales[k].hp <= 0) return;
    objetivoLocal = k; if (!S.online) S.combate.objetivo = k;
    sonar("clic"); renderEscena(); sincronizarEscenario(); renderHudObjetivo();
  } else if (id[0] === "h") abrirModal({ tipo: "ficha", i: +id.slice(1) });
  else if (id[0] === "c" && typeof COMPANEROS_X !== "undefined") abrirModal({ tipo: "compa" }); /* [COMPAÑEROS] */
});
function tipoRival(clave) { return typeof PNJ !== "undefined" && PNJ[clave] ? "pnj" : "enemigo"; }
function sincronizarEscenario() {
  const sc = S.esc;
  let rivales = [];
  const colores = o => Object.keys((o && o.est) || {}).filter(k => ESTADOS[k]).map(k => ESTADOS[k].color);
  if (S.combate) rivales = S.combate.rivales.map(r => ({ tipo: "enemigo", clave: r.clave, look: r.look || null /* [COMPAÑEROS] un traidor conserva su aspecto */, nombre: r.nombre, hp: r.hp, max: r.hpMax, estados: colores(r), aturdido: !!(r.est.paralisis || r.est.congelado), congelado: !!r.est.congelado,
    flota: r.clave === "elemental" || (r.clave === "dragon" && r.fase === 2), derrotado: r.hp <= 0 }));
  else if (S.resultado && S.resultado.tipo === "victoria") rivales = (S.resultado.rivales || [S.resultado.enemigo]).map(k => ({ tipo: "enemigo", clave: k, derrotado: true }));
  else if (sc && sc.pnj) rivales = [{ tipo: tipoRival(sc.pnj), clave: sc.pnj, flota: sc.pnj === "fantasma" }];
  let fondo = (sc && sc.fondo) || ACTOS[Math.max(0, S.acto)].fondos[0], niebla = 0, marcha = false;
  if (S.modo === "mapa" && S.mapa && !S.final && !S.derrota) {
    /* En el mapa se ve el camino que estás mirando, envuelto en niebla si no sabes qué hay. */
    const j = caminoMirado(), f = S.mapa.fila + 1, n = j !== null && S.mapa.filas[f] ? S.mapa.filas[f][j] : null;
    rivales = [];
    if (n) {
      fondo = fondoNodo(f, j); marcha = true;
      niebla = n.tipo === "jefe" ? 0.3 : n.hecho ? 0 : hayClase("explorador") ? 0.3 : 0.75;
      if (n.tipo === "jefe") rivales = [{ tipo: "enemigo", clave: typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida ? CAMPANAS.jefeDelActo(S).clave : ACTOS[S.acto].jefe, silueta: true }];
    } else {
      fondo = typeof FONDOS_HD !== "undefined" && FONDOS_HD.encrucijada ? "encrucijada" : fondoNodo(S.mapa.fila, S.mapa.col);
      niebla = 0.35;
    }
  }
  /* Al escoger camino: cruce en vista cenital con el grupo y un cartel por salida. */
  let cenital = null;
  if (S.modo === "mapa" && S.mapa && !S.final && !S.derrota && typeof CENITAL !== "undefined") {
    const m = S.mapa, libres = m.filas[m.fila][m.col].sig.slice().sort((a, b) => a - b), mir = caminoMirado(), explora = hayClase("explorador");
    cenital = { acto: Math.max(0, S.acto), n: libres.length, semilla: S.acto * 97 + m.fila * 13 + m.col, sel: mir === null ? null : libres.indexOf(mir),
      carteles: libres.map(j => { const n = m.filas[m.fila + 1][j]; return n.tipo === "jefe" ? "jefe" : n.hecho || explora || (m.rutas && reconocer(n).tipo) ? ({ trama: "santuario", auxilio: "hoguera", favor: "tesoro", secreto: "misterio" }[n.tipo] || n.tipo) : "huellas"; }) };
  }
  const nodoClima = S.modo === "mapa" && S.mapa ? (S.mapa.filas[S.mapa.fila + 1] || [])[caminoMirado()] : nodoActual();
  const clima = (nodoClima && nodoClima.clima) || null, hora = S.mapa && S.mapa.rutas ? horaDe(reloj().t) : S.mapa ? Math.min(1, (S.mapa.fila + (S.modo === "mapa" ? 0.5 : 0)) / 7) : 0;
  /* Escenas fuera de combate: el lugar en vista cenital (taberna, aldea, cripta...). */
  let lugarMapa = null;
  if (typeof MAPAS !== "undefined" && sc && !S.combate && S.modo !== "mapa" && !S.final && !S.derrota && !(S.resultado && S.resultado.tipo === "victoria") && !S.ofertaP && sc.fondo && sc.fondo !== "mundo" && sc.tipo !== "relato") {
    const nd = nodoActual(), lg = nd && typeof lugarDe === "function" ? lugarDe(nd) : null;
    const tipo = sc.tipo === "tienda" ? "mercado" : sc.fondo;
    lugarMapa = { tipo, semilla: S.acto * 101 + (S.mapa ? S.mapa.fila * 7 + S.mapa.col : 0) + 1, acto: Math.max(0, S.acto), lugar: lg ? lg.id : "",
      pnj: rivales[0] && !rivales[0].derrotado && rivales[0].tipo !== "enemigo" ? { tipo: rivales[0].tipo, clave: rivales[0].clave } : null };
  }
  escJuego.mostrar({
    lugarMapa, verTodo, sinBarras: !!S.combate, fondo, rivales, niebla: Math.max(niebla, clima === "niebla" ? 0.55 : 0), marcha, clima, hora,
    ruta: Math.max(0, S.acto), cenital,
    companero: S.companero && COMPANEROS[S.companero.clave] ? { clave: COMPANEROS[S.companero.clave].sprite } : null, companeros: typeof COMPANEROS_X !== "undefined" ? COMPANEROS_X.vista(S) : [], mascota: S.mascota ? S.mascota.clave : null, objetivo: S.combate ? miObjetivo() : -1, activo: S.final || S.derrota ? -1 : S.combate ? heroeVista() : S.turno, esperaRival: !!(S.combate && S.combate.enemigoActua), actua: actorQueActua(),
    heroes: S.players.map((p, i) => ({ nombre: p.nombre, fila: filaDe(i), look: lookConGesto(i), caido: p.alma <= 0, aturdido: !!(p.est && (p.est.paralisis || p.est.congelado)), estados: S.combate ? colores(p) : [] }))
  });
}
/* Id del actor (h0, e1, c, m) que está actuando ahora mismo en la resolución de la ronda. */
function actorQueActua() {
  const c = S && S.combate;
  if (!c || c.fase !== "resolver" || !c.actuando || !c.orden) return null;
  const a = c.orden[c.pos];
  if (!a) return null;
  return a.t === "e" ? "e" + a.r : a.t === "c" ? (a.k !== undefined ? "c" + a.k : "c") : a.t === "m" ? "m" : a.i !== undefined ? "h" + a.i : null;
}
function renderGrupo() {
  if (!S) return;
  $("#grupo").innerHTML = S.players.map((p, i) => {
    const cb = S.combate, planeado = cb && cb.fase === "plan" && cb.planes && cb.planes[i] && cb.planes[i].tipo !== "nada";
    const activo = (cb ? i === heroeVista() : i === S.turno) && !S.final && !S.derrota && !(cb && cb.enemigoActua) && !(cb && cb.fase === "resolver" && !cb.actuando);
    const max = maxAlma(p), pct = Math.round((100 * p.alma) / max);
    const conectado = !S.online || p.uid === miId || red.peers.some(x => x.presence && x.presence.id === p.uid);
    const g = GESTOS[i] && GESTOS[i].hasta > performance.now() ? " " + GESTOS[i].clase : "";
    return `<button type="button" class="heroe${g}${activo ? " activo" : ""}${actorQueActua() === "h" + i ? " actua" : ""}${p.alma <= 0 ? " caido" : ""}${pct <= 30 && p.alma > 0 ? " grave" : pct <= 55 && p.alma > 0 ? " medio" : ""}${conectado ? "" : " fuera"}" data-ui="ficha" data-i="${i}" aria-label="Ficha de ${esc(p.nombre)}">
      <canvas class="retrato" data-tam="28" data-look='${esc(JSON.stringify(lookConGesto(i)))}'></canvas>
      ${planeado ? '<i class="planeado" title="Acción elegida">✓</i>' : ""}${cb && cb.racha && cb.racha[i] >= 2 ? `<i class="racha" title="Racha: +${Math.min(3, cb.racha[i])} al daño">×${cb.racha[i]}</i>` : ""}<span class="heroe-datos"><strong>${esc(p.nombre)}${S.online && p.uid === miId ? " (tú)" : ""}</strong>
      <span class="barra-alma"><i style="width:${pct}%"></i></span><span class="cifras"><span>${p.alma}/${max}</span><span class="nv">Nv ${p.nivel}</span></span>
      <span class="barra-pm" title="Maná ${p.pm || 0}/${pmMax(p)}"><i style="width:${Math.round((100 * (p.pm || 0)) / pmMax(p))}%"></i></span>
      <span class="barra-xp"><i style="width:${pctXp(p)}%"></i></span>
      ${p.est && Object.keys(p.est).length ? `<span class="ests">${Object.keys(p.est).filter(k => ESTADOS[k]).map(k => `<i style="--c:${ESTADOS[k].color}" title="${ESTADOS[k].nombre}: ${ESTADOS[k].desc}">${ESTADOS[k].nombre.slice(0, 3)}</i>`).join("")}</span>` : ""}</span></button>`;
  }).join("") + (typeof COMPANEROS_X !== "undefined" ? COMPANEROS_X.htmlGrupo(S) : ""); /* [COMPAÑEROS] */
  pintarRetratos($("#grupo"));
}
function pctXp(p) {
  const a = NIVELES[p.nivel - 1] || 0, b = NIVELES[p.nivel];
  return b === undefined ? 100 : Math.max(0, Math.min(100, Math.round((100 * (p.xp - a)) / (b - a))));
}
function tarjetaBotin(id, k) {
  const o = OBJETOS[id], r = rareza(id), puede = permitido("equipar", miId) && !esperandoHost;
  return `<div class="objeto r-${r}"><p class="obj-cab"><strong>${o.nombre}</strong><span class="rareza">${RAREZAS[r]}</span></p>
    <small>${RANURAS[o.tipo]} · ${o.desc}</small>
    <div class="para"><span class="etiqueta">Dar a</span>${S.players.map((p, i) => {
      const v = p.equipo[o.tipo], mejor = !v || OBJETOS[v].precio < o.precio;
      return `<button type="button" class="chip-heroe${mejor ? " mejor" : ""}" data-juego="equipar" data-v="${id}:${i}" ${puede ? "" : "disabled"} title="${v ? `Lleva ${esc(OBJETOS[v].nombre)}` : "Sin objeto"}">${esc(p.nombre)}${mejor ? " ▲" : ""}</button>`;
    }).join("")}</div></div>`;
}
const parrafo = t => `<p class="texto">${t}</p>`;
function boton(attrs, titulo, chip, sub, off) {
  return `<button type="button" class="opcion" ${attrs}${off ? " disabled" : ""}><span class="op-txt">${titulo}${sub ? `<small>${sub}</small>` : ""}</span>${chip ? `<span class="chip">${chip}</span>` : ""}</button>`;
}
function quienLinea(p, verbo) {
  if (esperandoHost) return `<p class="quien espera">Enviando tu jugada…</p>`;
  if (turnoMio()) return verbo ? `<p class="quien">${verbo} <b>${esc(p.nombre)}</b>${S.olivoActivo && S.zurron.bendicion > 0 ? " · bendición +2" : ""}</p>` : "";
  return `<p class="quien espera">Le toca a <b>${esc(p.nombre)}</b> en su móvil…</p>`;
}
/* Premios y números de la partida, para presumir al final. */
function htmlResumen() {
  const st = S.stats || [];
  if (!st.length) return "";
  const premio = (titulo, campo, unidad) => {
    let i = -1, mx = 0;
    st.forEach((x, k) => { if (x && x[campo] > mx) { mx = x[campo]; i = k; } });
    return i < 0 ? "" : `<li><span>${titulo}</span><b>${esc(S.players[i].nombre)}</b><i>${mx} ${unidad}</i></li>`;
  };
  const premios = [premio("Más daño", "dano", "de daño"), premio("Mejor golpe", "mejor", "de golpe"), premio("Sanador", "curado", "PG curados"),
    premio("El muro", "bloqueos", "bloqueos"), premio("Pulso firme", "perfectos", "perfectos"), premio("Matagigantes", "bajas", "enemigos")].join("");
  const filas = S.players.map((p, k) => `<tr><td>${esc(p.nombre)}</td><td>${st[k].dano}</td><td>${st[k].curado}</td><td>${st[k].bloqueos}</td><td>${st[k].criticos}</td><td>${st[k].bajas}</td></tr>`).join("");
  return `<ul class="premios">${premios}</ul>
    <table class="tabla-stats"><thead><tr><th></th><th>Daño</th><th>Cura</th><th>Bloq.</th><th>Crít.</th><th>Bajas</th></tr></thead><tbody>${filas}</tbody></table>`;
}
/* Rutas: tarjeta de cada salida con la ruta, su peligro, lo que cuesta, lo que se sabe y, al mirarla, su pista y su lema. */
function tarjetaRuta(n, j, sel, mio, vt) {
  const m = S.mapa, actual = m.filas[m.fila][m.col], R = m.rutas[n.ruta], rec = reconocer(n), L = lugarDe(n);
  const cruce = actual.ruta !== undefined && n.ruta !== actual.ruta, nueva = actual.ruta === undefined || cruce;
  const sabe = rec.tipo || !!n.hecho, SE = n.secreto && D.SECRETOS ? D.SECRETOS[n.secreto] : null, icono = sabe ? (SE && SE.icono) || n.tipo : "huellas";
  const noche = esNoche(reloj().t + 1), FV = n.favor && D.FACCIONES[n.favor];
  const chip = (t, c) => ` <em class="${c}">${t}</em>`;
  let chips = "";
  if (sabe) chips += chip(n.tipo === "trama" && n.titulo ? esc(n.titulo) : SE ? esc(SE.nombre) : FV ? `Favor: ${esc(FV.corto)}` : NOMBRE_NODO[n.tipo] || "Camino", `c-tipo t-${n.tipo}${FV ? " f-" + n.favor : ""}`);
  if (n.rumor) chips += chip(n.rumor === "dudoso" ? "Rumor dudoso" : "Rumor", `c-rumor${n.rumor === "dudoso" ? " dudoso" : ""}`);
  if (noche && n.tipo === "tienda") chips += chip("Cerrada de noche", "c-noche");
  if (n.desvio) chips += chip("Desvío", "c-desvio");
  if (cruce) chips += chip("Cambiar de ruta", "c-cruce");
  if (n.comida) chips += chip(`−${n.comida} comida`, "c-comida");
  if (n.rasgo && RASGOS[n.rasgo] && (!["trampas", "emboscada"].includes(n.rasgo) || rec.trampa)) chips += chip(RASGOS[n.rasgo].nombre, `rasgo r-${n.rasgo}`);
  if (n.clima) chips += chip({ lluvia: "Lluvia", tormenta: "Tormenta", niebla: "Niebla" }[n.clima], "clima");
  if (R.peligro >= 3 && rutaLimpia(rutaDe(n)) && !n.guarida) chips += chip("Despejada", "c-limpia");
  if (n.humo) chips += chip("Humo", "c-humo");
  const peligro = `<span class="c-pel p${R.peligro}" title="Peligro">${"●".repeat(R.peligro)}${"○".repeat(Math.max(0, 3 - R.peligro))}</span>`;
  const hacia = L ? `Hacia ${esc(conArticulo(L.nombre))}` : "";
  const ek = noche && n.enemigoNoche && ENEMIGOS[n.enemigoNoche] ? n.enemigoNoche : n.enemigo;
  const quien = rec.enemigo && ek && ENEMIGOS[ek] && ["combate", "elite", "auxilio"].includes(n.tipo) ? ` · ${esc(n.guarida && rutaDe(n) && rutaDe(n).guarida ? rutaDe(n).guarida.nombreRival : D.NOMBRES_RIVAL && D.NOMBRES_RIVAL[ek] ? D.NOMBRES_RIVAL[ek][0] : ENEMIGOS[ek].nombre)}${ek !== n.enemigo ? " (de noche)" : ""}` : "";
  const tapada = n.clima === "niebla" && !rec.niebla && !n.revelado && !["trama", "auxilio"].includes(n.tipo);
  const engano = n.pistaReal && rec.trampa ? ` <b class="c-aviso">${esc(rec.quien ? rec.quien.nombre : "Alguien")}: «Aquí hay alguien escondido»</b>` : "";
  const rumorD = n.rumor === "dudoso" ? ` <b class="c-aviso">Os lo vendió un encapuchado: puede ser mentira</b>` : "";
  const pista = tapada ? "«La niebla no deja ver qué hay»" : `«${esc(n.pista || "Un sendero cualquiera")}»${quien}${engano}${rumorD}`;
  const botin = ["botín escaso", "botín normal", "botín rico"][Math.max(0, Math.min(2, R.botin - 1))];
  const largo = R.largo ? `ruta larga: −${R.largo} comida` : "ruta corta: no gasta comida";
  const accion = sel ? (mio ? `data-juego="nodo" data-v="${j}"` : "disabled") : `data-ui="ver-camino" data-v="${j}"`;
  return `<button type="button" class="camino ruta${sel ? " visto" : ""}${vt.mio ? " votado" : ""}${n.tipo === "trama" ? " trama" : ""}${n.tipo === "auxilio" ? " auxilio" : ""}${n.oculto ? " secreto" : ""}" ${accion}>
    <canvas data-icono="${icono}" data-tam="22" aria-hidden="true"></canvas>
    <span class="c-txt"><b>${esc(R.nombre)} ${peligro}${chips}</b><span class="c-lugar">${hacia}${nueva && !sel ? `${hacia ? " · " : ""}${esc(R.gentes)}` : ""}</span>${sel ? `<span class="c-pista">${pista}</span><span class="c-ruta">${esc(R.lema)} · ${botin} · ${largo}</span>` : ""}</span>
    ${vt.n ? `<i>${vt.n} voto${vt.n > 1 ? "s" : ""}</i>` : sel && mio ? `<i class="ir">${hayVotacion() ? "Votar" : "Ir"} ▸</i>` : ""}</button>`;
}
/* Reputación con las facciones del acto y aliados, en una línea. */
function lineaMundo() {
  const fs = faccionesActo(), r = reloj(), noche = esNoche(r.t), V = villanoActo();
  const al = ((S.mundo && S.mundo.aliados) || []).map(a => D.ALIADOS[a]).filter(Boolean);
  const chipRep = k => { const v = repDe(k), F = D.FACCIONES[k]; return `<span class="rep ${v > 0 ? "bien" : v < 0 ? "mal" : ""}${F.global ? " global" : ""}"${F.color ? ` style="--fc:${F.color}"` : ""} title="${esc(F.nombre)}: ${esc(F.efecto || "")}">${esc(F.corto)}: ${D.FAMA[v]}</span>`; };
  const reloj1 = `<span class="hora-dia ${noche ? "noche" : "dia"}" title="Cada tramo pasa medio día"><i aria-hidden="true"></i>${FASES_DIA[r.t % 4]}</span>`;
  const amen = `<span class="amenaza a${r.amenaza}" title="Si os entretenéis (acampar, esperar), ${esc(V)} avanza"><b>${"●".repeat(r.amenaza)}${"○".repeat(4 - r.amenaza)}</b>${r.carestia ? "Carestía · " : ""}${esc(V)}</span>`;
  const partes = [reloj1, amen].concat(fs.map(chipRep));
  if (al.length) partes.push(`<span class="rep bien">Aliados: ${al.length}</span>`);
  const globales = Object.keys(D.FACCIONES || {}).filter(k => D.FACCIONES[k].global);
  return `<p class="mundo-linea">${partes.join("")}</p>${globales.length ? `<p class="mundo-linea facciones">${globales.map(chipRep).join("")}</p>` : ""}`;
}
/* El mapa solo enseña lo ya recorrido y el jefe; los caminos nuevos se eligen por sus pistas. */
function renderMapa() {
  const m = S.mapa, p = S.players[S.turno];
  const libres = m.filas[m.fila][m.col].sig.slice().sort((a, b) => a - b);
  const mio = (turnoMio() || hayVotacion()) && !esperandoHost;
  const filas = m.filas.map((fila, f) => `<div class="fila-mapa">${fila.map((n, j) => {
    if (n.oculto && !n.descubierto) return "";
    const aqui = f === m.fila && j === m.col, libre = f === m.fila + 1 && libres.includes(j);
    const visible = conocido(n);
    const vt = libre ? votosDe("nodo", j) : { n: 0 };
    const cls = `nodo n-${visible ? n.tipo : "oculto"}${n.hecho ? " hecho" : ""}${aqui ? " aqui" : ""}${libre ? " libre" : ""}${n.tipo === "jefe" ? " jefe" : ""}${vt.mio ? " votado" : ""}${!visible && !libre ? " niebla" : ""}`;
    return `<button type="button" class="${cls}" data-f="${f}" data-j="${j}" ${libre && mio ? `data-juego="nodo" data-v="${j}"` : "disabled"} aria-label="${visible ? NOMBRE_NODO[n.tipo] : "Camino desconocido"}">
      ${visible || libre ? `<canvas data-icono="${visible ? n.tipo : "huellas"}" data-tam="${n.tipo === "jefe" ? 32 : 22}"></canvas>` : ""}${vt.n ? `<span class="votos">${vt.n}</span>` : ""}</button>`;
  }).join("")}</div>`).reverse().join("");
  $("#mapa").innerHTML = verGrafo ? `<svg class="lineas" aria-hidden="true"></svg>${filas}` : "";
  if (verGrafo) { pintarIconos($("#mapa")); requestAnimationFrame(dibujarLineas); }
  const nombres = { 1: ["Seguir adelante"], 2: ["Izquierda", "Derecha"], 3: ["Izquierda", "Centro", "Derecha"], 4: ["Muy a la izquierda", "Izquierda", "Derecha", "Muy a la derecha"] }[libres.length] || [];
  const visto = caminoMirado(), rastreador = hayClase("explorador");
  const caminos = libres.map((j, k) => {
    const n = m.filas[m.fila + 1][j], vt = votosDe("nodo", j);
    if (m.rutas && n.ruta !== undefined && m.rutas[n.ruta]) return tarjetaRuta(n, j, visto === j, mio, vt);
    const jefe = n.tipo === "jefe", sel = visto === j, sabe = (rastreador || conocido(n)) && !jefe;
    /* Primer toque: mirar el camino en el escenario. Segundo: ir (o votar). */
    const accion = sel ? (mio ? `data-juego="nodo" data-v="${j}"` : "disabled") : `data-ui="ver-camino" data-v="${j}"`;
    return `<button type="button" class="camino${jefe ? " jefe" : ""}${vt.mio ? " votado" : ""}${sel ? " visto" : ""}" ${accion}>
      <canvas data-icono="${jefe ? "jefe" : n.hecho || sabe ? n.tipo : "huellas"}" data-tam="22" aria-hidden="true"></canvas>
      <span class="c-txt"><b>${jefe ? `${typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida ? CAMPANAS.jefeDelActo(S).nombre : ENEMIGOS[ACTOS[S.acto].jefe].nombre}` : nombres[k] || "Camino"}${sabe ? ` <em class="c-tipo">${NOMBRE_NODO[n.tipo]}</em>` : ""}${n.rasgo && RASGOS[n.rasgo] ? ` <em class="rasgo r-${n.rasgo}">${RASGOS[n.rasgo].nombre}</em>` : ""}${n.clima ? ` <em class="clima">${{ lluvia: "Lluvia", tormenta: "Tormenta", niebla: "Niebla" }[n.clima]}</em>` : ""}</b>${lugarDe(n) && !jefe ? `<span class="c-lugar">Hacia ${esc(lugarDe(n).nombre.replace(/^El /, "el ").replace(/^La /, "la ").replace(/^Los /, "los ").replace(/^Las /, "las "))}</span>` : ""}${sel || jefe ? `<span class="c-pista">${jefe ? "El final del acto. Preparaos." : `«${esc(n.pista || "Un sendero cualquiera")}»`}</span>` : ""}</span>
      ${vt.n ? `<i>${vt.n} voto${vt.n > 1 ? "s" : ""}</i>` : sel && mio ? `<i class="ir">${hayVotacion() ? "Votar" : "Ir"} ▸</i>` : ""}</button>`;
  }).join("");
  const comida = S.zurron.racion || 0, coste = costeAcampar(), caidos = S.players.filter(x => x.alma <= 0).length;
  const motivo = tramosParaAcampar() ? `descansad dentro de ${tramosParaAcampar()} tramo${tramosParaAcampar() > 1 ? "s" : ""}` : comida < coste ? "no queda comida" : caidos ? `levanta a ${caidos} caído${caidos > 1 ? "s" : ""}` : "cura y recarga el maná";
  $("#panel").innerHTML = `<div class="mapa-cab">${hayVotacion() ? lineaVotacion() : quienLinea(p, visto === null ? "Toca un camino para verlo" : "Toca otra vez para ir")}
      <button type="button" class="boton sec mini" data-ui="grafo">${verGrafo ? "Ver camino" : "Mapa"}</button></div>
    ${(S.encargos || []).some(a => !a.hecho) ? `<p class="encargos-linea">${S.encargos.filter(a => !a.hecho).map(a => { const E = ENCARGOS_().find(e => e.id === a.id); return E ? `<span><b>${esc(E.titulo)}</b> ${a.n}/${E.n || 1}</span>` : ""; }).join("")}</p>` : ""}
    ${m.rutas ? lineaMundo() : ""}<div class="caminos">${caminos}</div>${(() => {
      const v = [];
      const ex = hayClase("explorador"), pi = hayClase("picaro", "explorador"), cl = hayClase("clerigo", "explorador"), sa = m.rutas && sabio();
      if (ex) v.push(`${esc(ex.nombre)} lee las huellas`);
      if (pi) v.push(`${esc(pi.nombre)} huele las trampas`);
      if (sa && sa !== ex) v.push(`${esc(sa.nombre)} ve en la niebla`);
      if (cl) v.push(`${esc(cl.nombre)} conoce las hierbas`);
      return v.length ? `<p class="ventajas">${v.join(" · ")}</p>` : "";
    })()}
    ${htmlZurronMapa()}
    <button type="button" class="acampar" data-juego="acampar" ${puedeAcampar() && turnoMio() && !esperandoHost ? "" : "disabled"}><canvas data-icono="hoguera" data-tam="22" aria-hidden="true"></canvas><span class="c-txt"><b>Acampar</b><span>−${coste} comida (tenéis ${comida}) · ${motivo}</span></span></button>`;
  pintarIconos($("#panel"));
}
/* Camino que se está mirando en el mapa (solo en este dispositivo). Se olvida al avanzar de tramo. */
let caminoVisto = null, caminoClave = "", verGrafo = false;
function caminoMirado() {
  if (!S || !S.mapa) return null;
  const m = S.mapa, clave = `${S.acto}:${m.fila}:${m.col}`;
  if (clave !== caminoClave) { caminoClave = clave; caminoVisto = null; }
  const libres = (m.filas[m.fila][m.col] || { sig: [] }).sig;
  if (libres.length === 1) return libres[0];
  return libres.includes(caminoVisto) ? caminoVisto : null;
}
function dibujarLineas() {
  const mapa = $("#mapa"), svg = mapa && mapa.querySelector(".lineas");
  if (!svg || !S || !S.mapa) return;
  const caja = mapa.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${caja.width} ${caja.height}`);
  const centro = (f, j) => { const b = mapa.querySelector(`.nodo[data-f="${f}"][data-j="${j}"]`); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left - caja.left + r.width / 2, r.top - caja.top + r.height / 2]; };
  let html = "";
  S.mapa.filas.forEach((fila, f) => fila.forEach((n, j) => n.sig.forEach(k => {
    const a = centro(f, j), b = centro(f + 1, k);
    if (!a || !b) return;
    const abierta = f === S.mapa.fila && j === S.mapa.col;
    const usada = n.hecho && S.mapa.filas[f + 1][k].hecho;
    html += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${usada ? "usada" : abierta ? "abierta" : ""}"/>`;
  })));
  svg.innerHTML = html;
}
function renderEscena() {
  const sc = S.esc, p = S.players[S.turno];
  const el = $("#panel");
  const mio = turnoMio() && !esperandoHost, off = !mio;
  if (S.final) {
    const f = FINALES[S.final];
    el.innerHTML = `<p class="sello ok">Fin de la aventura${S.acto >= 4 ? " · Abismo vencido" : ""}</p><h2>${f.titulo}</h2>${f.texto.map(parrafo).join("")}
      <ul class="epilogo">${(() => {
        /* Quien comparte destino comparte frase. */
        const grupos = {};
        S.players.forEach(x => { const k = D.ejesAlin(x.alin)[1]; (grupos[k] = grupos[k] || []).push(esc(x.nombre)); });
        return Object.keys(grupos).map(k => `<li><b>${grupos[k].length > 1 ? grupos[k].slice(0, -1).join(", ") + " y " + grupos[k].slice(-1) : grupos[k][0]}</b> ${EPILOGOS[k]}</li>`).join("");
      })()}</ul>
      ${(() => {
        /* Lo que fue de la gente y los lugares según vuestras decisiones. */
        const mem = S.memoria || {}, tiene = m => (Array.isArray(m) ? m : [m]).every(x => mem[x]);
        const todas = (D.CODAS || []).filter(c => (c.final === null || c.final === undefined || c.final === S.final));
        let elegidas = todas.filter(c => !c.generica && c.requiere && tiene(c.requiere) && !(c.falta && mem[c.falta])).slice(0, 6);
        if (elegidas.length < 3) elegidas = elegidas.concat(todas.filter(c => c.generica).slice(0, 3 - elegidas.length));
        return elegidas.length ? `<h3>Lo que fue de los demás</h3>${elegidas.map(c => parrafo(c.texto)).join("")}` : "";
      })()}
      ${typeof CAMPANAS !== "undefined" && CAMPANAS.cronica ? CAMPANAS.cronica(S) : ""}
      ${htmlPuntos()}
      ${htmlResumen()}
      ${!S.abismo ? `<p class="proxima">Bajo el tesoro algo se mueve… El Acto V, el Abismo, queda desbloqueado.</p>` : ""}
      <div class="pie">${!S.online || esHost() ? `<button type="button" class="boton" data-ui="otra">Otra aventura</button>` : `<p class="espera">¡Fin! El anfitrión puede empezar otra.</p>`}</div>`;
    return;
  }
  if (S.derrota) {
    el.innerHTML = `<h2 class="ko">Habéis caído</h2>${parrafo("Una sacerdotisa de Solara os encuentra y os devuelve a la vida. Volvéis al inicio del acto con 2 pociones y 1 poción superior de regalo.")}${htmlPuntos()}
      <div class="pie">${!S.online || esHost() ? `<button type="button" class="boton" data-juego="reintentar">Volver al inicio del acto</button>` : `<p class="espera">El anfitrión decide.</p>`}</div>`;
    return;
  }
  if (S.aprender.length && S.aprender[0].talento) {
    const a = S.aprender[0], q = S.players[a.i], mia = !S.online || q.uid === miId;
    const ops = opcionesTalento(q);
    el.innerHTML = `<p class="sello ok">¡Nivel ${q.nivel}!</p><h2>${esc(q.nombre)} elige un talento</h2>
      <p class="quien${mia ? "" : " espera"}">${mia ? "Cada rama se abre paso a paso. Elige con cabeza: no llegarás a todo." : `${esc(q.nombre)} está eligiendo en su móvil…`}</p>
      <div class="talentos-op">${ops.map(id => {
        const n = nodoTal(q.clase, id, q), R_ = n.rama >= 0 ? { nombre: n.sub !== undefined ? "Especialización" : nombreRama(q, n.rama) } : null;
        return `<button type="button" class="talento-op ${n.hab ? "t-hab" : "t-pas"}" data-juego="talento" data-v="${id}" ${mia ? "" : "disabled"}>
          <span class="t-rama">${n.sub !== undefined ? "Especialización · elige una para siempre" : R_ ? `${esc(R_.nombre)} · ${n.k + 1}/4` : "Entrenamiento"}</span><b>${esc(n.nombre)}</b>
          <small>${n.sub !== undefined ? `<i class="t-tag esp">Especialización</i> ${esc(n.desc)}${(() => { const sc = SUBC(q.clase)[n.sub]; return sc ? ` · Abre: ${sc.nodos.map(x => esc(x.hab ? H(x.hab).nombre : x.nombre)).join(", ")}` : ""; })()}` : n.hab ? `<i class="t-tag">Habilidad</i> ${resumenHab(n.hab, q)}` : `<i class="t-tag pas">Pasiva</i> ${esc(n.desc)}`}</small>
          ${n.hab ? `<small class="t-desc">${esc(n.desc)}</small>` : ""}</button>`;
      }).join("")}</div>
      <p class="quien">${(TALENTOS[q.clase] || []).map((r, ri) => `${esc(r.nombre)} ${(q.talentos || []).filter(x => x.startsWith(ri + ".")).length}/4`).join(" · ")}</p>`;
    return;
  }
  if (S.aprender.length) {
    const a = S.aprender[0], q = S.players[a.i], nueva = H(a.hab);
    const mia = !S.online || q.uid === miId;
    el.innerHTML = `<p class="sello ok">¡Nivel ${q.nivel}!</p><h2>${esc(q.nombre)} quiere aprender ${nueva.nombre}</h2>
      <div class="hab-nueva"><p><b>${nueva.nombre}</b><span>${resumenHab(a.hab, q)}${nueva.usos ? ` · ${nueva.usos} usos` : " · sin límite"}</span></p><small>${nueva.desc}</small></div>
      <p class="quien${mia ? "" : " espera"}">${mia ? "Solo caben 4 habilidades. ¿Cuál olvida?" : `${esc(q.nombre)} está eligiendo en su móvil…`}</p>
      <div class="menu dos olvidar">${q.habs.map((id, k) => boton(`data-juego="aprender" data-v="${k}"`, H(id).nombre, "Olvidar", resumenHab(id, q), !mia)).join("")}</div>
      ${mia ? `<button type="button" class="boton sec" data-juego="aprender" data-v="-1">No aprender ${nueva.nombre}</button>` : ""}`;
    return;
  }
  if (S.ofertaB) {
    el.innerHTML = `<p class="sello ok">Bendición</p><h2>Elegid una bendición para el grupo</h2>
      <p class="quien${mio ? "" : " espera"}">${mio ? `Elige <b>${esc(p.nombre)}</b>. Dura toda la aventura.` : `${esc(p.nombre)} está eligiendo en su móvil…`}</p>
      <div class="menu bendiciones">${S.ofertaB.map(k => boton(`data-juego="bendicion" data-v="${k}" data-tipo="apoyo"`, BENDICIONES[k].nombre, "", BENDICIONES[k].desc, !mio)).join("")}</div>
      ${S.bendiciones.length ? `<p class="quien">Ya tenéis: ${S.bendiciones.map(k => BENDICIONES[k].nombre).join(", ")}</p>` : ""}`;
    return;
  }
  if (S.ofertaP) {
    const of = S.ofertaP;
    el.innerHTML = `<p class="sello ok">${of.tipo === "combate" ? "Premio" : "Reliquia"}</p><h2>${of.tipo === "combate" ? "Elegid vuestro premio" : "Elegid una reliquia"}</h2>
      <p class="quien${mio ? "" : " espera"}">${mio ? `Elige <b>${esc(p.nombre)}</b>. ${of.tipo === "combate" ? "Solo una carta." : "Las reliquias valen para todo el grupo hasta el final."}` : `${esc(p.nombre)} está eligiendo en su móvil…`}</p>
      <div class="menu premios">${of.cartas.map((c, k) => { const tx = textoPremio(c); return boton(`data-juego="premio" data-v="${k}" data-tipo="apoyo" data-premio="${c.t}"${c.id ? ` data-rz="${rareza(c.id)}"` : ""}`, tx.titulo, tx.chip, tx.desc, !mio); }).join("")}</div>
      ${(S.reliquias || []).length ? `<p class="quien">Reliquias: ${S.reliquias.map(k => RELIQUIAS[k].nombre).join(", ")}</p>` : ""}`;
    return;
  }
  const cab = `<h2>${sc.titulo}</h2>`;
  if (S.fase === "resultado" && S.resultado) {
    const r = S.resultado;
    const sello = r.tipo === "victoria" ? "Victoria" : r.tipo === "huida" ? "Huida" : r.tipo === "cofre" ? "¡Botín!" : r.tipo === "enigma" ? (r.ok ? "Correcto" : "Incorrecto") : r.linea ? (r.ok ? "Éxito" : "Fracaso") : "Hecho";
    const sigue = sc.esJefe ? (S.acto >= ultimoActo() ? "Ver el tesoro" : S.acto === 3 ? "Bajar al Abismo" : "Siguiente acto") : (typeof MAZMORRA !== "undefined" && MAZMORRA.etiquetaSeguir(S)) || "Volver al mapa";
    el.innerHTML = `${cab}<p class="sello ${r.ok ? "ok" : "ko"}">${sello}</p>${parrafo(r.texto || "")}
      ${r.efectos.length ? `<ul class="efectos">${r.efectos.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${S.botin.length ? `<div class="botin">${S.botin.map(tarjetaBotin).join("")}</div>` : ""}
      <div class="pie">${mio ? `<button type="button" class="boton" data-juego="continuar">${sigue}${S.botin.length ? " · vender el resto" : ""}</button>` : quienLinea(p, "")}</div>`;
    return;
  }
  if (sc.tipo === "tesoro") {
    el.innerHTML = `${cab}${parrafo(sc.texto)}${quienLinea(p, "Decide")}<div class="pie">${mio ? `<button type="button" class="boton" data-juego="abrir">Abrir el cofre</button>` : ""}</div>`;
    return;
  }
  if (sc.tipo === "relato") {
    el.innerHTML = `${cab}${parrafo(sc.texto)}<div class="pie">${mio ? `<button type="button" class="boton" data-juego="continuar">${sc.boton}</button>` : quienLinea(p, "")}</div>`;
    return;
  }
  /* En línea se vota: todos pueden tocar; la tirada la hace quien tiene el turno. */
  const vot = hayVotacion(), offV = vot ? esperandoHost : off;
  const conVotos = (k, v, chip) => { const vt = votosDe(k, v); return [chip, vt.n ? `${vt.n} voto${vt.n > 1 ? "s" : ""}${vt.mio ? " · tú" : ""}` : ""].filter(Boolean).join(" · "); };
  const quienV = verbo => (vot ? lineaVotacion() + `<p class="quien">Tira los dados <b>${esc(p.nombre)}</b></p>` : quienLinea(p, verbo));
  if (sc.tipo === "prueba") {
    /* [VILLABRUMA] misión personal: retrato del héroe y sello propio. */
    const cabH = sc.look ? `<div class="tendero mision-cab"><canvas data-tam="40" data-look='${esc(JSON.stringify(sc.look))}'></canvas><h2>${sc.titulo}</h2></div>` : sc.historia && sc.pnj ? `<div class="tendero"><canvas data-tam="40" data-rival="${tipoRival(sc.pnj)}:${sc.pnj}"></canvas><h2>${sc.titulo}</h2></div>` : cab;
    el.innerHTML = `${sc.sello ? `<p class="sello historia${sc.mision ? " mision" : ""}">${esc(sc.sello)}</p>` : sc.historia ? `<p class="sello historia">Historia</p>` : sc.viaje ? `<p class="sello viaje">Por el camino</p>` : ""}${cabH}${parrafo(sc.texto)}${quienV("Decide")}<div class="menu">${sc.opciones.map((op, i) => {
      const chip = op.stat ? `${ABREV[op.stat]}${fmt(stat(p, op.stat) + (op.stat === "raz" && p.raza === "gnomo" ? 2 : 0))} · CD ${op.cd}` : op.etiqueta || "";
      const pago = op.ok && op.ok.fx && op.ok.fx.oro < 0 ? -op.ok.fx.oro : 0, sinOro = pago && S.players.some(x => x.alma > 0 && x.oro < pago);
      return boton(`data-juego="op" data-v="${i}"${votosDe("op", i).mio ? ' data-votado="1"' : ""}`, op.txt, conVotos("op", i, sinOro ? `faltan po (${pago} c/u)` : chip), "", offV || sinOro);
    }).join("")}</div>`;
    pintarRetratos(el);
    return;
  }
  if (sc.tipo === "enigma") {
    const tachada = respuestaTachada(sc);
    el.innerHTML = `${cab}${parrafo(sc.texto)}${quienV("Responde")}<div class="menu dos">${sc.respuestas.map((t, i) => boton(`data-juego="resp" data-v="${i}"${votosDe("resp", i).mio ? ' data-votado="1"' : ""}`, i === tachada ? `<s>${t}</s>` : t, conVotos("resp", i, ""), "", offV || i === tachada)).join("")}</div>`;
    return;
  }
  if (sc.tipo === "final") {
    el.innerHTML = `${cab}${parrafo(sc.texto)}${vot ? lineaVotacion() : quienLinea(p, "Decidid juntos. Elige")}<div class="menu">${sc.opciones.map(op => boton(`data-juego="final" data-v="${op.final}"${votosDe("final", op.final).mio ? ' data-votado="1"' : ""}`, op.txt, conVotos("final", op.final, ""), "", offV)).join("")}</div>`;
    return;
  }
  if (sc.tipo === "tienda") return renderTienda(el, p, mio);
  if (sc.tipo === "combate") return renderCombate(el, sc, p, mio);
  if (sc.tipo === "mazmorra" && typeof MAZMORRA !== "undefined") return MAZMORRA.render(el, { mio, offV, vot, conVotos, quienV, p }); /* [MAZMORRA] */
}
function renderTienda(el, p, mio) {
  const t = TIENDAS[S.tienda.clave];
  if (!S.tienda.stock) S.tienda.stock = generarGenero(S.tienda.clave);
  /* Género: cada artículo lleva su rareza (r-*), la oferta del día y si está agotado. */
  const items = S.tienda.stock.map(art => {
    const id = art.id, o = OBJETOS[id], pr = precio(p, id), rz = rareza(id);
    const equipado = RANURAS[o.tipo] && p.equipo[o.tipo] === id, agotado = (!art.fijo && art.n <= 0) || (o.tipo === "reliquia" && reliquia(id));
    const chip = agotado ? "Agotado" : equipado ? "Llevas" : pr === 0 ? "Gratis" : art.oferta ? `<s>${Math.ceil(pr / 0.6)}</s> ${pr} po` : `${pr} po`;
    return `<button type="button" class="articulo r-${rz}${art.oferta ? " oferta" : ""}${o.tipo === "reliquia" ? " reliquia" : ""}" data-juego="comprar" data-v="${id}" data-rz="${rz}" data-clase="${o.tipo}" ${!mio || equipado || agotado || p.oro < pr ? "disabled" : ""}>
      <strong>${o.nombre}</strong><small>${art.oferta ? "<b>Oferta del día · −40 %</b> · " : ""}${o.tipo === "reliquia" ? "<b>Reliquia</b> · " : ""}${o.desc}</small><span class="chip">${chip}</span></button>`;
  }).join("");
  /* Vender: lo que lleva puesto quien compra y lo que sobra en el zurrón. */
  const ventas = mio ? Object.keys(RANURAS).filter(k => p.equipo[k]).map(k => boton(`data-juego="vender" data-v="${k}" data-tipo="apoyo"`, `Vender ${OBJETOS[p.equipo[k]].nombre}`, `+${precioVenta(p.equipo[k])} po`, RANURAS[k], false))
    .concat(CONSUMIBLES.filter(k => S.zurron[k] > 0 && k !== "racion").map(k => boton(`data-juego="vender" data-v="z:${k}" data-tipo="apoyo"`, `Vender ${OBJETOS[k].nombre}`, `+${precioVenta(k)} po`, `Tenéis ${S.zurron[k]}`, false))).join("") : "";
  const resto = S.tienda.cola.slice(S.tienda.pos + 1).map(i => S.players[i].nombre);
  const cr = costeRenovar();
  el.innerHTML = `<div class="tendero"><canvas data-tam="40" data-rival="${tipoRival(t.pnj)}:${t.pnj}"></canvas><div><h2>${t.nombre}</h2>${mio ? `<p class="quien">Compra <b>${esc(p.nombre)}</b> · tiene <b class="oro">${p.oro} po</b>${p.clase === "picaro" ? " · −25 %" : ""}</p>` : quienLinea(p, "")}</div></div>
    ${S.tienda.frase ? `<p class="frase-tendero">${esc(S.tienda.frase)}</p>` : ""}
    <div class="articulos">${items}</div>
    ${mio ? `<div class="menu tienda-extra">${boton('data-juego="renovar" data-tipo="apoyo"', "Renovar el género", `${cr} po`, "El tendero saca otros artículos (cada vez cuesta más)", p.oro < cr)}</div>` : ""}
    ${ventas ? `<details class="vender"><summary>Vender</summary><div class="menu dos">${ventas}</div></details>` : ""}
    ${(S.reliquias || []).length ? `<p class="quien">Reliquias: ${S.reliquias.map(k => RELIQUIAS[k].nombre).join(", ")}</p>` : ""}
    <div class="pie">${mio ? `<button type="button" class="boton" data-juego="terminar">${resto.length ? `Listo · le toca a ${esc(resto[0])}` : "Salir de la tienda"}</button>` : ""}</div>`;
  pintarRetratos(el);
}
/* Qué hará el rival en su próximo turno (para poder anticiparse). */
function intencion(c, k) {
  const r = c.rivales[k], ie = c.orden.findIndex(a => a.t === "e" && a.r === k);
  const ronda = c.pos <= ie ? c.ronda : c.ronda + 1;
  const cada = n => ronda % n === 0;
  if (r.est.paralisis || r.est.congelado) return "pierde el turno";
  const n = r.ataques + (r.partido ? 1 : 0), sp = ESPECIALES[r.clave];
  const partes = [c.escudo ? "su ataque está bloqueado" : `atacará ${n === 1 ? "1 vez" : n + " veces"}`];
  if (sp && cada(sp.cada) && !c.escudo) partes.push(`usará <b>${sp.nombre}</b> (${[sp.estado, sp.extra].filter(Boolean).map(textoEstado).join(", ")}${sp.todos ? ", a todos" : ""})`);
  if (r.area && cada(r.area.cada)) partes.push("<b>¡golpe a todo el grupo!</b>");
  if (r.estado && cada(r.estado.cada)) partes.push("<b>intentará paralizar a alguien</b>");
  if (r.cura && cada(r.cura.cada) && r.hp < r.hpMax) partes.push("se curará");
  if (r.regenera) partes.push(r.quemado ? "no podrá regenerarse" : "se regenera (usa magia)");
  if (r.furia && !r.partido) partes.push("con media vida, atacará más");
  if (r.jefe && r.fase === 1 && FASES[r.clave]) partes.push("a media vida, <b>¡fase 2!</b>");
  return partes.join(" · ");
}
/* Qué ha planeado un héroe y a quién apunta (para que el grupo se coordine). */
function etiquetaPlan(i, pl) {
  const p = S.players[i], c = S.combate;
  if (!pl || !p) return null;
  const a = String(pl.arg || "").split(":");
  if (pl.tipo === "hab") { const h = H(p.habs[+a[0]]); if (!h) return null; const t = +a[2]; return { texto: h.nombre, t: h.efecto === "dano" || ["aturde", "maldice", "debilita", "veneno"].includes(h.efecto) ? (h.area ? -2 : t) : -1 }; }
  if (pl.tipo === "equipo") return { texto: "Ataque en equipo", t: +a[1] };
  if (pl.tipo === "suceso") return { texto: c.suceso && SUCESOS_CAMPO[c.suceso.k] ? SUCESOS_CAMPO[c.suceso.k].verbo : "Suceso", t: -1 };
  if (pl.tipo === "objeto") return { texto: (OBJETOS[a[0]] || {}).nombre || "Objeto", t: ["fuego", "sueno", "acido", "escarcha", "agua"].includes(a[0]) ? +a[1] : a[0] === "relampago" ? -2 : -1 };
  return { texto: { forcejeo: "Forcejeo", concentrar: "Concentrarse", anillo: "Anillo", nada: "No puede moverse" }[pl.tipo] || pl.tipo, t: pl.tipo === "forcejeo" ? c.objetivo : -1 };
}
function renderCombate(el, sc, p0, mio0) {
  const c = S.combate;
  if (!c) { el.innerHTML = `<h2>${sc.titulo}</h2>`; return; }
  const plan = c.fase === "plan", pi = heroeVista(), p = S.players[pi];
  const sinHost = S.online && !hostConectado();
  const mio = plan && heroePlan(miId) === pi && !esperandoHost && !sinHost;
  const t = miObjetivo(), r = c.rivales[t], e = ENEMIGOS[r.clave];
  const consumibles = TIENDA.USO_COMBATE.filter(k => S.zurron[k] > 0 && !(k === "humo" && c.jefe));
  const chips = [r.mod ? `<b title="${esc(r.mod.desc)}">${esc(r.mod.nombre.replace(/^./, x => x.toUpperCase()))}</b>` : c.elite && !r.esbirro ? "Élite" : "", r.jefe && r.fase === 2 ? "Fase 2" : "", r.jefe && (r.inmuneHasta ?? -9) >= c.ronda ? "Inmune a paralizar" : "", `CA ${caRival(r)}`, r.debil ? `Débil: ${TIPOS_DANO[r.debil]}` : "", r.resiste ? `Resiste ${TIPOS_DANO[r.resiste]}` : "",
    r.marca ? "¡Listo para combo!" : "", c.escudo ? "Escudo" : "", ...(MEC ? MEC.chipsRival(r) : [])].filter(Boolean) /* [MECÁNICAS] debilidades descubiertas */
    .concat(Object.keys(r.est).filter(k => ESTADOS[k]).map(k => `<i class="est" style="--c:${ESTADOS[k].color}">${ESTADOS[k].nombre}${r.est[k] < 90 ? ` ${r.est[k]}` : ""}</i>`));
  const varios = c.rivales.length > 1;
  const etiquetas = plan ? S.players.map((x, i) => (x.alma > 0 && c.planes && c.planes[i] ? etiquetaPlan(i, c.planes[i]) : null)) : [];
  const apuntan = k => etiquetas.filter(e => e && (e.t === k || e.t === -2)).length;
  const lista = c.rivales.map((x, k) => `<button type="button" class="riv${k === t ? " sel" : ""}${x.hp <= 0 ? " muerto" : ""}${k === c.actua ? " actua" : ""}" ${varios && x.hp > 0 ? `data-ui="objetivo" data-k="${k}"` : `data-ui="bestia" data-k="${x.clave}"`} ${x.hp <= 0 ? "disabled" : ""}>
      <span class="rn">${plan && varios && apuntan(k) ? `<i class="apuntan" title="Héroes que le atacan esta ronda"><canvas data-icono="fisica" data-tam="12" aria-hidden="true"></canvas>${apuntan(k)}</i>` : ""}${esc(x.nombre)}</span><span class="barra-rival"><i style="width:${Math.round((100 * x.hp) / x.hpMax)}%"></i></span><b>${x.hp}/${x.hpMax}</b></button>`).join("");
  const orden = c.orden.map((a, k) => `<li class="${k === c.pos ? "ahora" : ""}${a.t === "e" ? " rival" : a.t === "m" ? " mascota" : ""}${(a.t === "h" && S.players[a.i].alma <= 0) || (a.t === "e" && c.rivales[a.r].hp <= 0) ? " caido" : ""}">${esc(a.t === "e" ? c.rivales[a.r].nombre.split(",")[0] : a.t === "m" ? MASCOTAS_DEF[S.mascota.clave].nombre : a.t === "c" ? nombreCompa(a) : S.players[a.i].nombre)}</li>`).join("");
  /* Estado de la ronda: quién ha elegido ya, cuenta atrás y botón del anfitrión para no esperar. */
  const vivosH = S.players.map((x, i) => i).filter(i => S.players[i].alma > 0);
  const fichas = vivosH.map(i => { const x = S.players[i], pl = c.planes && c.planes[i]; return `<span class="${pl ? (pl.tipo === "nada" ? "nada" : "ok") : ""}${(S.online && x.uid === miId) || (mio && i === pi) ? " mio" : ""}"${pl && pl.tipo === "nada" ? ' title="No puede moverse esta ronda"' : ""}>${esc(x.nombre)} ${pl ? (pl.tipo === "nada" ? "✕" : "✓") : "…"}</span>`; }).join("");
  const faltan = vivosH.filter(i => !(c.planes && c.planes[i])).length;
  /* Quién ha elegido ya se ve con la ✓ de cada ficha del grupo; aquí solo la cuenta atrás (en línea). */
  void fichas;
  const cabPlan = plan && c.planFin && !sinHost ? `<p class="planes"><b class="cuenta-plan">${Math.max(0, Math.ceil((c.planFin - Date.now()) / 1000))} s</b><span>para elegir · ${faltan ? `faltan ${faltan}` : "todos listos"}</span></p>` : "";
  const linea = sinHost ? `<p class="quien espera sin-host">El anfitrión se ha desconectado. Si no vuelve en unos segundos, otro jugador tomará el relevo…</p>` : esperandoHost ? `<p class="quien espera">Enviando tu jugada…</p>` : mio ? (S.olivoActivo && S.zurron.bendicion > 0 ? `<p class="quien">Bendición preparada: +2</p>` : "")
    : plan ? `<p class="quien espera">${faltan ? `Esperando a ${faltan === 1 ? "un jugador" : faltan + " jugadores"}…` : "Todos listos. Resolviendo…"}</p>` : "";
  const botonYa = plan && S.online && esHost() && faltan && vivosH.some(i => c.planes[i]) ? `<button type="button" class="boton sec mini resolver-ya" data-ui="resolver-ya">Resolver ya · los que faltan actúan solos</button>` : "";
  const planesAliados = plan && S.players.length > 1 ? etiquetas.map((e, i) => (e && i !== pi ? `<span><b>${esc(S.players[i].nombre)}</b> ${esc(e.texto)}${e.t >= 0 && varios && c.rivales[e.t] ? ` → ${esc(c.rivales[e.t].nombre.split(",")[0])}` : e.t === -2 ? " → todos" : ""}</span>` : "")).filter(Boolean).join("") : "";
  let menu;
  if (c.enemigoActua) {
    const b = S.bloqueo, q = b && S.players[b.i];
    menu = `<p class="quien espera"><b>${esc(c.actua >= 0 ? c.rivales[c.actua].nombre : e.nombre)}</b> ataca…${q && b.q === undefined && S.online && q.uid !== miId ? ` ${esc(q.nombre)} se defiende` : ""}</p>`;
  }
  else if (!plan) {
    const quien = S.players[S.turno], pl = quien && c.planes && c.planes[S.turno];
    const que = !pl ? "" : pl.tipo === "hab" ? H(quien.habs[+String(pl.arg).split(":")[0]]).nombre : pl.tipo === "equipo" ? "ataque en equipo"
      : pl.tipo === "objeto" ? (OBJETOS[String(pl.arg).split(":")[0]] || {}).nombre || "objeto" : pl.tipo === "suceso" ? "aprovecha el suceso" : { forcejeo: "Forcejeo", concentrar: "Concentrarse", anillo: "Anillo", fila: "cambiar de fila", nada: "no puede moverse" }[pl.tipo] || "";
    menu = c.actuando ? `<p class="quien espera">Ronda ${c.ronda} · <b>${esc(quien ? quien.nombre : "")}</b>${que ? `: ${esc(que)}${pl && pl.auto ? " (automático)" : ""}` : ""}…</p>`
      : `<p class="quien espera">Ronda ${c.ronda} · se resuelve por orden de iniciativa…</p>`;
  }
  else if (submenu === "objetos" && mio) menu = `<div class="menu dos">${consumibles.map(k => { const libres = S.zurron[k] - Object.values(c.planes || {}).filter(x => x.tipo === "objeto" && String(x.arg).split(":")[0] === k).length; return boton(`data-juego="objeto" data-v="${k}"`, OBJETOS[k].nombre, `×${libres}`, "", libres <= 0); }).join("")}${boton('data-ui="volver-menu"', "Volver", "", "", false)}</div>`;
  else menu = `${mio ? `<p class="que-hara">¿Qué hará <b>${esc(p.nombre)}</b>?</p>` : ""}${linea}${cabPlan}${planesAliados ? `<p class="planes-aliados">${planesAliados}</p>` : ""}${botonYa}${(() => {
      const A = ataqueEquipo(p);
      if (!A || (c.equipo || 0) < 100 || Object.values(c.planes || {}).some(x => x.tipo === "equipo")) return "";
      return `<button type="button" class="equipo-btn" data-juego="equipo" data-v="1" ${mio ? "" : "disabled"}><b>⚡ ${A.nombre}</b><small>Con ${esc(A.con.nombre)} · ${A.area ? "a todos · " : ""}${A.aplica ? ESTADOS[A.aplica[0]].verbo : A.cura ? "cura al grupo" : ""}${A.sello.nota ? ` · ${A.sello.nota}` : ""}</small></button>`;
    })()}${(() => {
      const sc = c.suceso, SC = sc && SUCESOS_CAMPO[sc.k];
      if (!SC || Object.values(c.planes || {}).some(x => x.tipo === "suceso")) return "";
      return `<button type="button" class="suceso-btn" data-juego="suceso" data-v="1" ${mio ? "" : "disabled"}><canvas data-icono="${SC.icono}" data-tam="22" aria-hidden="true"></canvas><span><b>${SC.verbo}: ${SC.nombre.toLowerCase()}</b><small>${SC.desc}${sc.hasta > c.ronda ? " · quedan 2 rondas" : " · ¡última ronda!"}</small></span></button>`;
    })()}<div class="menu dos acciones">${p.habs.map((id, k) => {
      const h = H(id), coste = costeHab(p, h);
      const mx = MEC ? MEC.eficacia(p, id, h, r) : null; /* [MECÁNICAS] reacción posible o debilidad elemental descubierta */
      const ef = (mx && mx.ef) || (h.efecto !== "dano" ? "" : r.debil === h.tipo || (h.noMuerto && r.nomuerto) ? "alto" : r.resiste === h.tipo ? "bajo" : "");
      const sub = resumenHab(id, p) + (h.area && varios ? ` <b class="ef area">a todos</b>` : "") + (mx ? ` <b class="ef ${mx.ef}">${mx.txt}</b>` : ef === "alto" ? ` <b class="ef alto">¡Eficaz!</b>` : ef === "bajo" ? ` <b class="ef bajo">Poco eficaz</b>` : "");
      return boton(`data-juego="hab" data-v="${k}" data-tipo="${h.efecto === "dano" ? h.tipo : h.efecto === "cura" ? "cura" : "apoyo"}"${ef ? ` data-ef="${ef}"` : ""}`, h.nombre, coste ? `${coste} PM` : "∞", sub, !mio || (p.pm || 0) < coste);
    }).join("")}</div>
    ${p.habs.every(id => (p.pm || 0) < costeHab(p, H(id))) ? `<div class="menu">${boton('data-juego="accion" data-v="forcejeo" data-tipo="fisica"', "Forcejeo", "∞", `Sin maná: un golpe débil (1d4${fmt(stat(p, "ani"))})`, !mio)}</div>` : ""}
    <div class="fila-extra">${ataqueEquipo(p) && (c.equipo || 0) < 100 ? `<p class="energia" title="Se carga golpeando, con críticos, combos y defensas perfectas"><span>⚡ Equipo</span><i><b style="width:${c.equipo || 0}%"></b></i></p>` : ""}${boton('data-ui="objetos"', "Objetos", `${consumibles.reduce((a, k) => a + S.zurron[k], 0)}`, "", !mio || !consumibles.length)}${boton('data-juego="accion" data-v="fila"', filaDe(pi) === "delante" ? "Ir atrás" : "Ir delante", "", filaDe(pi) === "delante" ? "Menos golpes, −30 % cuerpo a cuerpo" : "Más daño, más golpes", !mio)}${boton('data-juego="accion" data-v="concentrar"', "Concentrarse", `${p.pm || 0}/${pmMax(p)}`, "+3 PM", !mio || (p.pm || 0) >= pmMax(p))}${S.anillo ? boton('data-juego="accion" data-v="anillo"', "Anillo", c.anilloUsado ? "usado" : "×1", "", !mio || c.anilloUsado) : ""}</div>`;
  el.innerHTML = `<div class="rivales${varios ? " varios" : ""}">${lista}</div>
    <div class="rival-info">${varios ? `<span class="etiqueta">Objetivo: ${esc(r.nombre)}</span>` : ""}<span class="chips">${chips.map(x => `<span>${x}</span>`).join("")}</span><button type="button" class="info" data-ui="bestia" data-k="${r.clave}" aria-label="Ver en el bestiario">ⓘ</button></div>
    <p class="intencion"><span>Su turno:</span> ${intencion(c, t)}</p>${MEC ? MEC.htmlCombate(c) : ""}
    <ol class="orden">${orden}</ol>${menu}`;
  pintarIconos(el);
}

/* ---------- Ventanas ---------- */
function abrirModal(m) { modal = m; renderModal(); $("#capa").hidden = false; }
function cerrarModal() { modal = null; $("#capa").hidden = true; }
function renderModal() {
  if (!modal) return cerrarModal();
  const el = $("#modal");
  let html = "";
  if (modal.tipo === "ficha" && S) html = htmlFicha(S.players[modal.i]);
  if (modal.tipo === "mochila" && S) html = htmlMochila();
  if (modal.tipo === "compa" && S && typeof COMPANEROS_X !== "undefined") html = COMPANEROS_X.htmlModal(S, turnoMio() && !ocupado && !esperandoHost); /* [COMPAÑEROS] */
  if (modal.tipo === "compendio") html = htmlCompendio(modal.pestana || "bestiario", modal.k);
  if (modal.tipo === "cronica" && S) html = `<h2>Crónica</h2><ol class="cronica-larga">${S.log.slice().reverse().map(l => `<li class="${l.cls}">${esc(l.t)}</li>`).join("")}</ol>`;
  if (modal.tipo === "ayuda") html = htmlAyuda();
  if (modal.tipo === "diario" && typeof DIARIO !== "undefined") html = DIARIO.html(S, modal.pestana); /* [DIARIO] */
  if (modal.tipo === "reto" && typeof MODOS !== "undefined") html = MODOS.htmlModal(); /* [MODOS] */
  if (modal.tipo === "altar") html = htmlAltar();
  if (modal.tipo === "pueblo" && VB) html = VB.html(); /* [VILLABRUMA] */
  if (modal.tipo === "aspecto") {
    const h = heroeEditado(), look = Object.assign({ raza: h.raza, clase: h.clase }, h.look);
    html = `<h2>Aspecto de ${esc(h.nombre)}</h2>
      <div class="aspecto-vista"><canvas class="retrato-grande" data-tam="128" data-look='${esc(JSON.stringify(look))}'></canvas></div>
      <div class="sel-aspecto filas">${CAMPOS_ASPECTO.filter(([c]) => listaAspecto(c, h).length > 1).map(([c, t]) => `<div class="asp-fila"><span>${t}</span><button type="button" data-ui="sel-ant" data-c="${c}" aria-label="Anterior">‹</button><b>${esc(nombreAspecto(c, h.look[c], h))}</b><button type="button" data-ui="sel-sig" data-c="${c}" aria-label="Siguiente">›</button></div>`).join("")}
        <button type="button" class="asp-azar" data-ui="aspecto-azar">🎲 Al azar</button></div>
      <button type="button" class="boton" data-ui="cerrar">Listo</button>`;
  }
  if (modal.tipo === "tuto") html = `<h2>Cómo se juega</h2><ol class="tuto">
      <li><canvas data-icono="combate" data-tam="34"></canvas><div><b>Elige el camino</b><span>En el mapa, toca un círculo que brille. Arriba del todo espera el jefe.</span></div></li>
      <li><canvas data-icono="evento" data-tam="34"></canvas><div><b>Ataca y defiende</b><span>Cada ronda, todos elegís la acción a la vez y luego se resuelve. Toca un enemigo para apuntarle, elige una habilidad y supera su minijuego. Cuando te ataquen, defiéndete a tiempo.</span></div></li>
      <li><canvas data-icono="tesoro" data-tam="34"></canvas><div><b>Sube de nivel y coge botín</b><span>Aprenderás habilidades nuevas y encontrarás objetos en cofres y enemigos. Toca un nombre para dárselo.</span></div></li>
    </ol><button type="button" class="boton" data-ui="cerrar">¡A jugar!</button>`;
  if (modal.tipo === "menu") html = `<h2>Menú</h2><div class="menu">
      ${S ? boton('data-ui="modal" data-m="cronica"', "Crónica", "", "Todo lo que ha pasado", false) : ""}
      ${S && typeof DIARIO !== "undefined" ? boton('data-ui="diario"', "Diario de viaje", "", "Pistas, personajes, decisiones y misiones", false) : ""}
      ${boton('data-ui="modal" data-m="compendio"', "Compendio", "", "Bestiario, razas, clases y el mundo", false)}
      ${boton('data-ui="modal" data-m="ayuda"', "Cómo se juega", "", "", false)}
      ${boton('data-ui="velocidad"', `Velocidad del combate: ${{ 1: "normal", 1.6: "rápida", 2.4: "turbo" }[VEL] || "rápida"}`, "", "Menos espera entre acciones", false)}
      ${boton('data-ui="sonido"', `Sonido y vibración: ${SONIDO.on ? "sí" : "no"}`, "", "", false)}
      ${boton('data-ui="musica"', `Música: ${MUSICA.on ? "sí" : "no"}`, "", "", false)}
      ${boton('data-ui="altar"', "Altar de runas y logros", `${meta().runas} ᚱ`, "", false)}
      ${S && S.online ? boton('data-ui="salir"', "Salir de la partida", "", "Sigue para los demás", false) : S ? boton('data-ui="abandonar"', "Volver al inicio", "", "La partida queda guardada", false) : ""}</div>`;
  el.innerHTML = `<button type="button" class="cerrar" data-ui="cerrar" aria-label="Cerrar"><canvas data-pxicono="cerrar" data-tam="24" aria-hidden="true"></canvas></button>${html}`;
  pintarRetratos(el);
  if (modal.tipo === "pueblo" && VB) VB.pintar(el);
}
/* Árbol de talentos: tres columnas (ramas) con cuatro nodos; los cogidos brillan y el siguiente se marca. */
function htmlArbol(p, compacto = false) {
  const ramas = TALENTOS[p.clase] || [], tom = new Set(p.talentos || []);
  const entrenos = (p.talentos || []).filter(x => x === "e").length;
  return `<div class="arbol${compacto ? " compacto" : ""}">${ramas.map((r, ri) => `<div class="rama"><p class="r-cab"><b>${esc(r.nombre)}</b>${compacto ? "" : `<small>${esc(r.desc)}</small>`}</p>
    ${r.nodos.map((_, k) => {
      const id = `${ri}.${k}`, n = nodoTal(p.clase, id, p), cogido = tom.has(id), siguiente = !cogido && (k === 0 || tom.has(`${ri}.${k - 1}`));
      return `<span class="nodo-t${cogido ? " cogido" : siguiente ? " siguiente" : ""}${n.hab ? "" : " pas"}" title="${esc(n.nombre)}: ${esc(n.desc)}"><i>Nv ${n.nivel}</i>${esc(n.nombre)}</span>`;
    }).join("")}</div>`).join("")}</div>${(() => {
      const subs = SUBC(p.clase);
      if (!subs.length) return "";
      if (p.subclase === undefined || p.subclase === null) return `<p class="quien">Especialización a nivel 3: <b>${subs.map(x => esc(x.nombre)).join("</b> o <b>")}</b></p>`;
      const sc = subs[p.subclase];
      return `<div class="arbol-sub"><p class="r-cab"><b>${esc(sc.nombre)}</b>${compacto ? "" : `<small>${esc(sc.lema || sc.desc || "")}</small>`}</p><div class="sub-nodos">${sc.nodos.map((_, k) => { const id = `3.${k}`, n = nodoTal(p.clase, id, p), cogido = tom.has(id), sig = !cogido && (k === 0 || tom.has(`3.${k - 1}`)); return `<span class="nodo-t${cogido ? " cogido" : sig ? " siguiente" : ""}${n.hab ? "" : " pas"}" title="${esc(n.nombre)}: ${esc(n.desc)}"><i>Nv ${n.nivel}</i>${esc(n.nombre)}</span>`; }).join("")}</div></div>`;
    })()}${entrenos ? `<p class="quien">Entrenamientos: ${entrenos} (+${3 * entrenos} PG, +${entrenos} PM)</p>` : ""}`;
}
function htmlFicha(p) {
  if (!p) return "";
  const rz = RAZAS[p.raza], cl = CLASES[p.clase], max = maxAlma(p), sig = NIVELES[p.nivel];
  return `<div class="ficha"><canvas class="retrato-grande" data-tam="84" data-look='${esc(JSON.stringify(lookDe(p)))}'></canvas>
    <div><h2>${esc(p.nombre)}</h2><p>${rz.nombre} · ${cl.nombre}${SUBC(p.clase)[p.subclase] ? ` (${SUBC(p.clase)[p.subclase].nombre})` : ""} · ${ALINEAMIENTOS[p.alin]}</p>
    <p class="cifras">Nv ${p.nivel} · PX ${p.xp}${sig !== undefined ? `/${sig}` : ""} · PG ${p.alma}/${max} · PM ${p.pm || 0}/${pmMax(p)} · CA ${ca(p)} · ${p.oro} po</p>
    <p class="stats">${Object.keys(STATS).map(k => `<span><b>${fmt(stat(p, k))}</b>${ABREV[k]}</span>`).join("")}</p></div></div>
    <span class="barra-xp grande"><i style="width:${pctXp(p)}%"></i></span>
    <h3>Habilidades (${p.habs.length}/4)</h3>
    <ul class="lista-habs">${p.habs.map(id => `<li><p><b>${H(id).nombre}</b><span>${resumenHab(id, p)}${H(id).usos ? ` · ${H(id).usos} usos` : ""}</span></p><small>${H(id).desc}</small></li>`).join("")}</ul>
    ${VB ? VB.htmlFicha(p, esc) : ""}
    <h3>Talentos</h3>${htmlArbol(p)}${MEC ? MEC.htmlVinculos(idx(p)) : ""}
    <dl class="habilidades"><dt>${cl.pasiva}</dt><dd>${cl.pasivaDesc}</dd><dt>${rz.pasiva}</dt><dd>${rz.pasivaDesc}</dd></dl>
    <ul class="equipo">${Object.keys(RANURAS).map(k => `<li><span class="etiqueta">${RANURAS[k]}</span> ${p.equipo[k] ? OBJETOS[p.equipo[k]].nombre : "—"}</li>`).join("")}</ul>`;
}
function htmlMochila() {
  const libre = turnoMio() && !S.combate && !ocupado && !esperandoHost;
  const M = S.mascota && MASCOTAS_DEF[S.mascota.clave];
  const encs = (S.encargos || []).map(a => { const E = ENCARGOS_().find(e => e.id === a.id); return E ? `<li><p><b>${a.hecho ? "✓ " : ""}${esc(E.titulo)}</b><span>${a.hecho ? "Cumplido" : `${a.n}/${E.n || 1}`}</span></p><small>${esc(E.desc)}</small></li>` : ""; }).join("");
  const rel = (S.reliquias || []).map(k => RELIQUIAS[k] ? `<li><p><b>${RELIQUIAS[k].nombre}</b><span>${RAREZAS[rareza(k)]}</span></p><small>${RELIQUIAS[k].desc}</small></li>` : "").join("");
  return `<h2>Mochila</h2>${rel ? `<h3>Reliquias</h3><ul class="lista-habs reliquias">${rel}</ul>` : ""}${encs ? `<h3>Encargos</h3><ul class="lista-habs">${encs}</ul>` : ""}${M ? `<h3>Mascota</h3><ul class="lista-habs"><li><p><b>${M.nombre}</b><span>${M.ataque}</span></p><small>${M.desc} Actúa sola una vez por ronda y hace ataques en equipo contigo si vas solo.</small></li></ul>` : ""}${S.bendiciones.length ? `<h3>Bendiciones del grupo</h3><ul class="lista-habs">${S.bendiciones.map(k => `<li><p><b>${BENDICIONES[k].nombre}</b></p><small>${BENDICIONES[k].desc}</small></li>`).join("")}</ul><h3>Consumibles</h3>` : ""}<ul class="mochila">${CONSUMIBLES.map(k => {
    const n = S.zurron[k];
    let acc = "";
    if (libre && n > 0 && (k === "pocion" || k === "superior")) acc = S.players.map((p, i) => p.alma < maxAlma(p) && (p.alma > 0 || k === "superior") ? `<button type="button" class="boton sec mini" data-juego="usar" data-v="${k}:${i}">${esc(p.nombre)}</button>` : "").join("");
    if (k === "bendicion" && n > 0 && turnoMio()) acc = `<button type="button" class="boton ${S.olivoActivo ? "" : "sec "}mini" data-juego="olivo">${S.olivoActivo ? "Preparada" : "Usar en la próxima tirada"}</button>`;
    if (TIENDA.USO_MAPA.includes(k) && n > 0 && libre) acc = `<button type="button" class="boton sec mini" data-juego="usarmapa" data-v="${k}" ${puedeUsarMapa(k) ? "" : "disabled"}>Usar</button>`;
    if (!n && !["racion", "pocion", "superior", "bendicion"].includes(k)) return "";
    return `<li><div><b>${OBJETOS[k].nombre} ×${n}</b><span>${OBJETOS[k].desc}</span></div><div class="acciones-mochila">${acc}</div></li>`;
  }).join("")}</ul>${S.anillo ? "<p>Anillo de invisibilidad: una vez por combate, el enemigo pierde su turno.</p>" : ""}`;
}
function htmlCompendio(pestana, k) {
  const tabs = { bestiario: "Bestiario", estados: "Estados", mundo: "Mundo", razas: "Razas", clases: "Clases" };
  let cuerpo = "";
  if (pestana === "mundo") cuerpo = LORE.mundo.map(x => `<article><h3>${x.titulo}</h3>${x.texto.map(t => `<p>${t}</p>`).join("")}</article>`).join("")
    + Object.keys(LORE.lugares).filter(i => S && S.vistos.lugares.includes(+i)).map(i => `<article><h3>${LORE.lugares[i].titulo}</h3><p>${LORE.lugares[i].texto[0]}</p></article>`).join("");
  if (pestana === "bestiario") cuerpo = Object.keys(ENEMIGOS).filter(x => (S && S.vistos.bestias.includes(x)) || x === k).map(x => {
    const e = ENEMIGOS[x];
    return `<article class="bestia${x === k ? " destacada" : ""}"><canvas class="mini" data-tam="54" data-rival="enemigo:${x}"></canvas><div><h3>${e.nombre}</h3>
      <p class="bloque-stats">${e.tipo} · VD ${e.vd} · CA ${e.ca} · PG ${e.alma}${e.resiste ? ` · resiste ${TIPOS_DANO[e.resiste]}` : ""}${e.debil ? ` · débil a ${TIPOS_DANO[e.debil]}` : ""}</p>
      ${MEC ? MEC.htmlBestia(x) : ""}<p><b>${e.rasgoDesc}</b> ${e.lore}</p></div></article>`; /* [MECÁNICAS] elementos descubiertos */
  }).join("") || `<p class="espera">Aún no os habéis cruzado con ningún monstruo.</p>`;
  if (pestana === "estados") cuerpo = Object.keys(ESTADOS).map(k => `<article><h3 style="color:${ESTADOS[k].color}">${ESTADOS[k].nombre}</h3><p>${ESTADOS[k].desc}</p></article>`).join("")
    + `<article><h3>Ataques especiales</h3><p>Cada monstruo tiene uno. «Su turno» avisa cuándo lo usará y qué estado provoca.</p></article>`;
  if (pestana === "razas") cuerpo = Object.keys(RAZAS).map(x => { const r = RAZAS[x]; return `<article><h3>${r.nombre}</h3><p><b>${r.pasiva}:</b> ${r.pasivaDesc}</p><p>${r.lore}</p></article>`; }).join("");
  if (pestana === "clases") cuerpo = Object.keys(CLASES).map(x => { const c = CLASES[x]; return `<article><h3>${c.nombre} · ${c.rol}</h3><p>${Object.keys(APRENDE[x]).map(l => `<b>Nv ${l}:</b> ${APRENDE[x][l].map(id => H(id).nombre).join(", ")}`).join(" · ")}</p><p><b>${c.pasiva}:</b> ${c.pasivaDesc}</p></article>`; }).join("");
  return `<h2>Compendio</h2><div class="pestanas">${Object.keys(tabs).map(t => `<button type="button" data-ui="pestana" data-p="${t}" aria-selected="${t === pestana}">${tabs[t]}</button>`).join("")}</div><div class="compendio">${cuerpo}</div>`;
}
function htmlAyuda() {
  return `<h2>Cómo se juega</h2><ul class="ayuda">
    <li><b>En línea:</b> uno crea la partida y pasa el código de 4 letras. Cada amigo abre este mismo juego en claude.ai con su cuenta, pulsa «Unirse» y lo escribe. El móvil del anfitrión lleva la partida: que no lo cierre.</li>
    <li><b>Personaje:</b> 90 segundos para elegir clase, raza y aspecto. Al acabar el tiempo, empieza la aventura.</li>
    <li><b>Mapa:</b> en cada acto elegís camino entre combates, sucesos, una tienda y una hoguera. Al final espera el jefe. Son 4 actos: bosque, mazmorra, castillo y volcán.</li>
    <li><b>Habilidades:</b> cada héroe lleva hasta 4, como los movimientos de un Pokémon. Al subir de nivel aprende otras; si ya tiene 4, elige cuál olvida. Las de usos limitados se recargan en cada combate.</li>
    <li><b>Varios enemigos:</b> toca uno para que sea tu objetivo. Si un compañero lo aturde, envenena, maldice o debilita y tú le pegas después, haces un <b>COMBO</b> (×1,5).</li>
    <li><b>Rondas simultáneas:</b> todos elegís vuestra acción a la vez, cada uno en su móvil (30 s en línea), y después la ronda se resuelve por orden de iniciativa como una escena. Nadie espera a nadie.</li>
    <li><b>Minijuegos de ataque:</b> cada ataque tiene el suyo: barra (cuerpo a cuerpo), diana (a distancia), runas en orden (magia) y anillo (sagrado). Bien: +2 a la tirada; perfecto: +5.</li>
    <li><b>Minijuegos de defensa:</b> si un ataque va a darte, bloquea cuando el anillo encaje, esquiva hacia la flecha (ataques especiales) o toca las runas para disipar (magia). Perfecto: casi sin daño.</li>
    <li><b>Dados:</b> se ve el d20 de cada tirada y los dados de daño. En los sucesos tira todo el grupo y cuenta la mejor.</li>
    <li><b>Maná y comida:</b> las habilidades fuertes cuestan PM. Concentrarse recupera 3. En el mapa podéis acampar gastando comida: cura, levanta a los caídos y llena el maná. En combate nadie se levanta.</li>
    <li><b>Ataque en equipo:</b> la energía ⚡ se carga golpeando, con críticos, combos y defensas perfectas. Llena, lanza un ataque combinado que depende de la clase y la raza de los dos héroes (o de tu mascota).</li>
    <li><b>Rutas:</b> cada acto tiene rutas con nombre (segura, larga, peligrosa…), con su peligro, su botín y la comida que gastan. En los cruces podéis cambiar de ruta. Las pistas son honestas: solo engaña quien prepara una emboscada (un pícaro o un explorador lo notan).</li>
    <li><b>Día y noche:</b> cada tramo pasa medio día. De noche rondan otros monstruos y las tiendas cierran. Acampar o esperar da tiempo al villano del acto: si su amenaza llega a 4, os espera más fuerte.</li>
    <li><b>Facciones y rumores:</b> lo que hacéis cambia lo que piensan de vosotros (precios, ayudas, peajes). En tabernas y mercados se compran rumores que descubren sitios ocultos en el mapa; los del encapuchado pueden ser mentira.</li>
    <li><b>Mascotas:</b> se consiguen con decisiones en algunos sucesos. Atacan solas una vez por ronda.</li>
    <li><b>Jefes:</b> a media vida entran en fase 2 y cambian de táctica.</li>
    <li><b>Estados:</b> veneno, quemadura y sangrado quitan vida cada turno; parálisis y congelación hacen perder el turno; cegado falla la mitad; debilitado pega peor; maldito recibe más daño. Los ves como puntitos de color sobre cada personaje y en el Compendio.</li>
    <li><b>Votaciones:</b> en línea, el camino y las decisiones se votan (15 s). Si hay empate, gana el voto de quien tiene el turno.</li>
    <li><b>El Abismo:</b> tras matar al dragón una vez, se desbloquea un quinto acto con un jefe secreto (siempre disponible en Pesadilla).</li>
    <li><b>Runas y logros:</b> al vencer jefes, al caer y con cada logro ganas runas. Gástalas en el altar para empezar con ventajas.</li>
    <li><b>Botín:</b> los cofres y los enemigos sueltan armas, armaduras y objetos mágicos. Pulsa el nombre del héroe que se lo queda (▲ = mejor que lo que lleva). Lo que nadie coge se vende.</li>
    <li><b>Tiendas:</b> cada visita el tendero saca género nuevo, con una oferta del día. Podéis vender lo que lleváis y pagar por renovar el género. Las tiendas, las élites y las hogueras se ven en el mapa.</li>
    <li><b>Reliquias:</b> objetos de partida que valen para todo el grupo hasta el final. Se compran o se ganan al vencer élites y jefes.</li>
    <li><b>Premios y rachas:</b> tras cada combate elegís un premio de tres. Ganar combates seguidos sin que caiga nadie da un cofre de racha cada 3.</li>
    <li><b>Puntuación:</b> cada aventura suma puntos (bajas, élites, jefes, oro, reliquias, racha y actos). Intentad batir vuestro récord. Cada día hay un augurio distinto.</li>
    <li><b>Tiradas:</b> d20 + atributo contra la CD (o la CA del enemigo). 20 es crítico y 1 es pifia.</li>
    <li><b>Turnos:</b> decide quien tiene el marco dorado. En combate manda la iniciativa.</li>
    <li><b>Si caéis todos,</b> volvéis al inicio del acto.</li></ul>`;
}

/* ---------- Jugadas ---------- */
/* Un jugador sin héroe (móvil nuevo) toma uno cuyo dueño no está conectado. */
function reclamarHeroe(i) {
  const uid = remoto || miId, p = S.players[i];
  if (!p || S.players.some(x => x.uid === uid) || conectado(p.uid)) return;
  log(`${p.nombre} vuelve a tener jugador.`, "esc");
  p.uid = uid;
  guardar(); render();
}
function ejecutar(k, v) {
  switch (k) {
    case "reclamar": return reclamarHeroe(+v);
    case "nodo": return elegirNodo(+v);
    case "op": return elegirOpcion(+v);
    case "resp": return responder(+v);
    case "final": return elegirFinal(v);
    case "accion": return accion("accion", v);
    case "hab": return accion("hab", v);
    case "equipo": return accion("equipo", v);
    case "suceso": return accion("suceso", v);
    case "abrir": return abrirCofre();
    case "equipar": { const [k, i] = String(v).split(":"); return equipar(k, +i); }
    case "aprender": return aprender(+v);
    case "talento": return elegirTalento(v);
    case "bendicion": return elegirBendicion(v);
    case "bloquear": return bloquear(v);
    case "acampar": return acampar();
    case "votar": { const [k2, v2] = String(v).split("|"); return votar(remoto || miId, k2, v2); }
    case "objeto": return accion("objeto", v);
    case "comprar": return comprar(v);
    case "vender": return vender(v);
    case "renovar": return renovarGenero();
    case "usarmapa": return usarMapa(v);
    case "premio": return elegirPremio(v);
    case "terminar": return terminarCompras();
    case "continuar": return continuar();
    case "reintentar": return reintentar();
    case "olivo": S.olivoActivo = !S.olivoActivo; guardar(); return render();
    case "usar": { const [id, i] = String(v).split(":"); return usarFuera(id, +i); }
    case "maz": return typeof MAZMORRA !== "undefined" && MAZMORRA.accion(v); /* [MAZMORRA] */
    case "comp": return typeof COMPANEROS_X !== "undefined" && COMPANEROS_X.accion(v); /* [COMPAÑEROS] */
  }
}
async function volverASeleccion() {
  if (!esHost()) return;
  try { await red.db.doc(`partidas/${red.mesa}`).update({ estado: "seleccion", juego: null, fin: Date.now() + SEGUNDOS * 1000 }); }
  catch (e) { avisarError(e); }
}
document.addEventListener("click", ev => {
  if (ev.target.id === "capa") return cerrarModal();
  const b = ev.target.closest("button");
  if (!b || b.disabled) return;
  audio();
  const ds = b.dataset;
  if (ds.juego) {
    let k = ds.juego, v = ds.v;
    if (S && VOTABLES.has(k) && hayVotacion()) { v = `${k}|${v}`; k = "votar"; }
    if (!S || (ocupado && k !== "bloquear") || (esperandoHost && k !== "bloquear") || certeroActivo) return;
    if (k === "reintentar" ? S.online && !esHost() : !permitido(k, miId)) return;
    const enCombate = S.combate && ["hab", "equipo", "objeto", "accion", "suceso"].includes(k);
    const mandar = (vv = v) => {
      if (enCombate) { if (!S.combate || S.combate.fase !== "plan") return; vv = `${vv}#${S.combate.ronda}`; }
      return S.online && !esHost() ? (k === "bloquear" ? enviarBloqueo() : enviarJugada(k, vv)) : ejecutar(k, vv);
    };
    if (k === "bloquear") return;
    if (enCombate && heroePlan(miId) < 0) return;
    const t = S.combate ? miObjetivo() : 0;
    if (k === "hab" && necesitaCertero(v)) {
      const p = S.players[heroeVista()], h = H(p.habs[+v]);
      const rv = S.combate.rivales[t];
      return minijuego(tipoMinijuego(p, h), { sub: `${p.nombre} · ${h.nombre}`, rival: rv ? `enemigo:${rv.clave}` : "", semilla: Date.now(), generoso: pasivas(p).ataqueMini }, q => { if (S && S.combate) mandar(`${v}:${q}:${t}`); });
    }
    if (k === "hab") return mandar(`${v}:1:${t}`);
    if (k === "suceso") { const sc = S.combate.suceso, SC = sc && SUCESOS_CAMPO[sc.k], rv = S.combate.rivales[t]; if (!SC) return; return minijuego(SC.mini, { sub: `${SC.nombre} · ${SC.verbo}`, rival: rv ? `enemigo:${rv.clave}` : "" }, q => { if (S && S.combate) mandar(`${q}:${t}`); }); }
    if (k === "equipo") { const p = S.players[heroeVista()], A = ataqueEquipo(p); return minijuego(["pulso", "ritmo", "frenesi", "combo"][S.combate.ronda % 4], { sub: `${p.nombre} y ${A ? A.con.nombre : ""} · ${A ? A.nombre : ""}` }, q => { if (S && S.combate) mandar(`${q}:${t}`); }); }
    if (k === "objeto") return mandar(`${v}:${t}`);
    return mandar();
  }
  switch (ds.ui) {
    case "crear": return crearPartida();
    case "ir-unirse": vista = "unirse"; return render();
    case "volver-inicio": vista = "inicio"; return render();
    case "local": sel.heroes = [heroeAlAzar(0)]; return empezarSeleccionLocal();
    case "cargar": soltarCombateLocal(); S = cargar(); vista = "juego"; return render();
    case "sel-ant": return cambiarSeleccion(ds.c, -1);
    case "sel-sig": return cambiarSeleccion(ds.c, 1);
    case "aspecto-azar": { const h = heroeEditado(); for (const [c] of CAMPOS_ASPECTO) { const l = listaAspecto(c, h); if (l.length > 1) h.look[c] = l[Math.floor(Math.random() * l.length)]; } if (sel.online) publicarPresencia(); renderSeleccion(); return renderModal(); }
    case "sel-azar": { const h = heroeEditado(); const n = heroeAlAzar(Math.floor(Math.random() * 9)); Object.assign(h, { raza: n.raza, clase: n.clase, look: n.look }); if (sel.online) publicarPresencia(); return renderSeleccion(); }
    case "sel-heroe": sel.actual = +ds.i; return renderSeleccion();
    case "sel-anadir": { const n = heroeAlAzar(sel.heroes.length), usados = sel.heroes.map(h => h.nombre); n.nombre = NOMBRES.find(x => !usados.includes(x) && Math.random() < 0.3) || NOMBRES.find(x => !usados.includes(x)) || n.nombre; sel.heroes.push(n); } sel.actual = sel.heroes.length - 1; return renderSeleccion();
    case "sel-quitar": sel.heroes.splice(sel.actual, 1); sel.actual = Math.max(0, sel.actual - 1); return renderSeleccion();
    case "sel-listo":
      if (!sel.online) return comenzarLocal();
      if (esHost()) return comenzarEnLinea();
      sel.listo = !sel.listo; publicarPresencia(); return renderSeleccion();
    case "sel-salir": if (sel.online) return salirPartida(); sel.fin = 0; vista = "inicio"; return render();
    case "ficha": return abrirModal({ tipo: "ficha", i: +ds.i });
    case "mochila": return abrirModal({ tipo: "mochila" });
    case "compania": return abrirModal({ tipo: "compa" }); /* [COMPAÑEROS] */
    case "menu": return abrirModal({ tipo: "menu" });
    case "modal": return abrirModal({ tipo: ds.m });
    case "bestia": return abrirModal({ tipo: "compendio", pestana: "bestiario", k: ds.k });
    case "pestana": modal.pestana = ds.p; if (modal.tipo === "diario") diarioPestana = ds.p; return renderModal();
    case "cronica": return abrirModal({ tipo: "cronica" });
    case "diario": return abrirModal({ tipo: "diario", pestana: (modal && modal.tipo === "diario" && modal.pestana) || diarioPestana }); /* [DIARIO] */
    case "ver-todo": verTodo = !verTodo; $("#p-juego").classList.toggle("viendo-todo", verTodo); $("#ver-todo .vt-txt").textContent = verTodo ? "Volver" : "Ver"; sonar("clic"); return render();
    case "ver-camino": caminoMirado(); caminoVisto = +ds.v; verGrafo = false; sonar("clic"); return render();
    case "grafo": verGrafo = !verGrafo; return render();
    case "objetos": submenu = "objetos"; return renderEscena();
    case "objetivo": objetivoLocal = +ds.k; if (S && S.combate && !S.online) S.combate.objetivo = +ds.k; sonar("seleccion"); renderEscena(); renderHudObjetivo(); return sincronizarEscenario();
    case "resolver-ya": if (S && S.combate && S.combate.fase === "plan" && (!S.online || esHost())) resolverRonda(); return;
    case "altar": return abrirModal({ tipo: "altar" });
    case "pueblo": return abrirModal({ tipo: "pueblo" }); /* [VILLABRUMA] */
    case "aspecto": return abrirModal({ tipo: "aspecto" });
    case "mejora": return comprarMejora(ds.k);
    case "leyenda": if (MEC) { sel.leyenda = MEC.ciclarLeyenda(sel.leyenda); escribir("dym-leyenda", String(sel.leyenda)); if (sel.online) publicarPresencia(); renderSeleccion(); } return; /* [MECÁNICAS] */
    case "dif": sel.dif = ds.k; escribir("dym-dif", ds.k); if (sel.online) publicarPresencia(); return renderSeleccion();
    case "velocidad": { const ks = Object.keys(VELOCIDADES), act = ks.find(k => VELOCIDADES[k] === VEL) || "rapida", sig = ks[(ks.indexOf(act) + 1) % ks.length]; VEL = VELOCIDADES[sig]; escribir("dym-vel", sig); return renderModal(); }
    case "musica": MUSICA.on = !MUSICA.on; escribir("dym-musica", MUSICA.on ? "1" : "0"); musica(pistaActual()); return renderModal();
    case "volver-menu": submenu = null; return renderEscena();
    case "cerrar": return cerrarModal();
    case "sonido": SONIDO.on = !SONIDO.on; escribir("dym-sonido", SONIDO.on ? "1" : "0"); if (SONIDO.on) sonar("cura"); return renderModal();
    case "salir": cerrarModal(); return salirPartida();
    case "abandonar": cerrarModal(); soltarCombateLocal(); S = null; vista = "inicio"; return render();
    case "otra": if (S && S.online) return volverASeleccion(); escribir(CLAVE, null); S = null; return empezarSeleccionLocal();
  }
});
document.addEventListener("input", ev => {
  if (ev.target.id !== "sel-nombre") return;
  heroeEditado().nombre = ev.target.value.slice(0, 16);
  clearTimeout(document.nombreT);
  document.nombreT = setTimeout(() => { if (sel.online) publicarPresencia(); renderSeleccion(); }, 400);
});
document.addEventListener("submit", ev => {
  ev.preventDefault();
  if (ev.target.id === "form-unirse") {
    const c = ($("#codigo-mesa").value || "").trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(c)) return avisar("El código tiene 4 letras, por ejemplo KRTO.");
    return entrarPartida(c);
  }
});
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && modal) cerrarModal(); });
window.addEventListener("resize", () => { if (S && S.modo === "mapa") requestAnimationFrame(dibujarLineas); });

/* [DIARIO] y [MODOS] puente: piezas de juego.js que usan diario.js y modos.js. */
let diarioPestana = "pistas";
if (typeof DIARIO !== "undefined") DIARIO.conectar({ companeros: () => COMPANEROS });
if (typeof MODOS !== "undefined") MODOS.conectar({ log, fx, guardar, render, maxAlma, pmMax, soltar: soltarCombateLocal, db: () => red.db, abrirModal, cerrarModal,
  nuevaPartida: (defs, codigo, dif) => { sel.fin = 0; nuevaPartida(defs, codigo, dif); } });
/* [MECÁNICAS] puente: mecanicas.js lee el estado y usa estas piezas de juego.js. */
if (MEC) MEC.conectar({ S: () => S, fx, log, meta, guardarMeta, ganarLogro, festejar, anunciarLocal: anunciar, danarRival, ponerEstado, curar, maxAlma, aplicarFx, ganarReliquia, sacarBotin, rareza, elemDe, nodoActual,
  fondoActual: () => (S && S.mapa ? fondoNodo(S.mapa.fila, S.mapa.col) : ACTOS[Math.max(0, S ? S.acto : 0)].fondos[0]), tirar, esc, RP, OBJETOS, RELIQUIAS, ENEMIGOS, MODS_ELITE, USO_COMBATE: TIENDA.USO_COMBATE });
/* [VILLABRUMA] puente: pueblo.js (y con él misiones_heroe.js y legado.js) usa estas piezas de juego.js. */
if (VB) VB.conectar({ meta, guardarMeta, log, fx, festejar, sonar, esc, lookDe, maxAlma, pmMax, unirCompanero: id => unirCompanero(id), miId: () => miId,
  renderModal: () => { if (modal) renderModal(); }, renderInicio: () => { if (vista === "inicio") renderInicio(); } });
/* [COMPAÑEROS] y [MAZMORRA] puente: companeros.js y mazmorra.js usan estas piezas de juego.js. */
{
  const api = { S: () => S, fx, log, danarRival, ponerEstado, curar, maxAlma, tirar, crearRival, iniciarCombate, aplicarFx, ganarReliquia, sacarBotin, anunciarBotin,
    procesarSiguiente, volverAlMapa, opcionDeClase, nodoActual, hayClase, guardar, render, rechazar, sonar, esc, boton, pintarIconos, votosDe,
    vivosR, objetivoValido, ESTADOS, RP, ENEMIGOS, ACTOS, RELIQUIAS, COMPANEROS };
  if (typeof COMPANEROS_X !== "undefined") COMPANEROS_X.conectar(api);
  if (typeof MAZMORRA !== "undefined") MAZMORRA.conectar(api);
}
if (/^#prueba/.test(location.hash)) window.__dym = { mec: () => (MEC ? MEC.contadores() : null), xp: n => { ganarXp(n); render(); }, mini: (t, o) => minijuego(t, o || {}, q => { window.__dym.q = q; }), estado: () => S, H, render: () => render(), siguienteActo: () => siguienteActo(), ir: tipo => { S.siguiente = [{ nodo: tipo }]; procesarSiguiente(); },
  rutas: { reloj, pasarTiempo, subirAmenaza, revelarRumor, cambiarReputacion, lugarDe, volverAlMapa, procesarSiguiente }, reliquia: id => { ganarReliquia(id); render(); }, interno: () => ({ resolviendo, ocupado, tiradaEnCurso, terminar: !!terminarAccion, ventana: !!ventana, certeroActivo, vista, esperandoHost }) };
render();
if (typeof INTERFAZ !== "undefined") INTERFAZ.pintar(document);
conectar();
/* Al cambiar el alto visible (barra del navegador, giro, teclado) se recoloca todo: escenario e interfaz. */
(function () {
  let t = null;
  const recolocar = () => { clearTimeout(t); t = setTimeout(() => { try { document.documentElement.style.setProperty("--alto", window.innerHeight + "px"); if (vista === "juego" && S) renderJuego(); else if (vista === "inicio" && escInicio) { escInicio.completa(Math.round(window.innerHeight * 0.6)); escInicio.ajustar(); } } catch (e) { console.error(e); } }, 120); };
  if (window.visualViewport) window.visualViewport.addEventListener("resize", recolocar);
  window.addEventListener("orientationchange", recolocar);
  window.addEventListener("pageshow", recolocar);
  recolocar();
})();
/* Desbloqueo de audio en el primer toque (iOS necesita touchend/click). */
if (typeof SONIDO_MED !== "undefined" && SONIDO_MED.autoDesbloqueo) SONIDO_MED.autoDesbloqueo(() => { const a = audio(); if (a && !MUSICA.m && MUSICA.on) musica(pistaActual()); return a; });
})();
