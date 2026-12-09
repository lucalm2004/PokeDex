/* Dados y Mazmorras · diario de viaje: lo que el grupo ha visto, sabe y ha decidido.
   Se carga antes de juego.js; juego.js lo llama con ganchos marcados [DIARIO] y le da sus piezas con DIARIO.conectar(api).

   Pestañas:
   · Pistas: la trama (S.campana), el presagio, las pistas del traidor (semillas.vistas), los sospechosos y la acusación.
   · Personajes: PNJ con los que os habéis cruzado (escenas con pnj, tiendas, compañeros y el rival de la trama).
   · Decisiones: elecciones con peso (historia, trama, acusación, marcas, encargos, compañeros) y lo que pasó.
   · Misiones: el jefe del acto, los encargos (abiertos y cumplidos) y el compañero de viaje.
   · Bestiario: enlace al compendio.
   Lo que se apunta vive en S.diario = { pnj: [{ k, n, f, nota, a }], dec: [{ a, t, o, r, ok, fx, tipo }], op }
   (JSON plano). Solo escribe quien manda (local o anfitrión); los invitados lo leen de S. Pistas y misiones se
   calculan al vuelo desde S, así que las partidas guardadas antes del diario también las enseñan. */
const DIARIO = (() => {
  "use strict";
  let A = null;
  const D = DATOS;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MAX_PNJ = 40, MAX_DEC = 60;
  /* Nombre genérico de cada figura de PNJ (el título de la escena dice el resto). */
  const FIGURA = { tabernero: "Tabernero", gnomo: "Gnomo", herrero: "Herrero enano", driada: "Dríada", fantasma: "Fantasma", forastero: "Forastero",
    mercader: "Mercadera", planar: "Mercader de los Planos", sacerdotisa: "Sacerdotisa", bardo: "Juglar", guardia: "Guardia", noble: "Noble", campesina: "Campesina", nino: "Niño" };
  const nombreFigura = k => FIGURA[k] || (k ? k[0].toUpperCase() + k.slice(1) : "Desconocido");
  const hayFig = f => !!f && !!(((window.PNJ_64 || {})[f]) || ((window.PNJ_HD || {})[f]));
  const ROM = i => D.ROMANOS[Math.max(0, i || 0)];
  /* Primera frase del texto de una escena, sin etiquetas y como mucho 120 caracteres. */
  function nota(t) {
    const s = String(t || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    const f = (s.match(/^.+?[.!?…»](?=\s|$)/) || [s])[0];
    return f.length > 120 ? f.slice(0, 117).replace(/\s+\S*$/, "") + "…" : f;
  }
  function estado(S) {
    if (!S.diario || typeof S.diario !== "object") S.diario = { pnj: [], dec: [] };
    S.diario.pnj = S.diario.pnj || []; S.diario.dec = S.diario.dec || [];
    return S.diario;
  }
  function apuntarPnj(S, e) {
    const d = estado(S);
    if (d.pnj.some(x => x.k === e.k)) return;
    d.pnj.push(Object.assign({ a: Math.max(0, S.acto) }, e));
    if (d.pnj.length > MAX_PNJ) d.pnj.shift();
  }

  /* ---------- Ganchos ---------- */
  /* En cada render de quien manda: apunta a quien aparece en la escena y al compañero de viaje. */
  let ultima = "";
  function observar(S) {
    if (!S) return;
    const e = S.esc, clave = `${S.acto}|${e ? e.titulo : ""}|${e ? e.pnj : ""}|${S.companero ? S.companero.clave : ""}`;
    if (clave === ultima && S.diario) return;
    ultima = clave;
    if (e && e.pnj && e.titulo) {
      if (e.tipo === "tienda") apuntarPnj(S, { k: `tienda:${e.tienda || e.titulo}`, n: e.titulo, f: e.pnj, nota: `${nombreFigura(e.pnj)}. Os vendió de todo en el camino.` });
      else apuntarPnj(S, { k: `${e.pnj}:${e.titulo}`, n: e.titulo, f: e.pnj, nota: nota(e.texto) });
    }
    const CP = A && A.companeros();
    if (S.companero && CP && CP[S.companero.clave]) {
      const C = CP[S.companero.clave];
      apuntarPnj(S, { k: `comp:${S.companero.clave}`, n: C.nombre, f: C.sprite || "forastero", nota: `${C.desc} Viajó con vosotros.` });
    }
    estado(S);
  }
  /* Se elige una opción en una escena: se recuerda el texto hasta que se resuelva (la tirada tarda). */
  function alElegir(S, txt) { if (S) estado(S).op = String(txt || "").replace(/<[^>]*>/g, "").slice(0, 140); }
  const PESO = ["marca", "quita", "cmarca", "cquita", "campana", "cpista", "encargo", "companero", "cadios", "mascota", "moral", "combate", "anillo"];
  /* Se resuelve: si la escena o el efecto tienen peso en la historia, queda como decisión. */
  function alResolver(S, ok, rama, efectos) {
    if (!S || !S.esc) return;
    const d = estado(S), sc = S.esc, op = d.op;
    delete d.op;
    if (!op) return;
    const fx = (rama && rama.fx) || {};
    const pesa = sc.historia || sc.eleccionTrama || sc.acusacion || sc.origen || sc.trama || PESO.some(k => fx[k] !== undefined && fx[k] !== 0);
    if (!pesa) return;
    const tipo = sc.acusacion ? "acusacion" : sc.eleccionTrama ? "trama" : sc.historia || sc.origen ? "historia" : fx.encargo ? "encargo" : "suceso";
    d.dec.push({ a: Math.max(0, S.acto), t: String(sc.titulo || "").slice(0, 80), o: op, r: nota(rama && rama.t), ok: !!ok, fx: (efectos || []).filter(x => typeof x === "string").slice(0, 4), tipo });
    if (d.dec.length > MAX_DEC) d.dec.shift();
  }

  /* ---------- Pestañas ---------- */
  function htmlPistas(S) {
    const c = S.campana;
    if (typeof CAMPANAS === "undefined" || !c || !c.elegida) return `<p class="dia-vacio">Todavía no sabéis qué os ha traído al camino. La historia empieza en el Grifo Tuerto.</p>`;
    const C = CAMPANAS.campana(S), sem = c.semillas || {}, flags = c.flags || {};
    const P = (CAMPANAS.PRESAGIOS || []).find(p => p.id === sem.presagio);
    let h = `<div class="dia-trama"><b>${esc(C.titulo)}</b>${C.crimen ? `<span>Investigáis ${esc(C.crimen)}.</span>` : ""}${P ? `<span><i>Presagio · ${esc(P.nombre)}:</i> ${esc(nota(P.texto))}</span>` : ""}</div>`;
    if (!C.sospechosos) return h + `<p class="dia-vacio">En esta trama no hay un traidor que desenmascarar: lo que importa es lo que decidáis.</p>`;
    const vistas = sem.vistas || [];
    h += `<h3>Pistas · ${vistas.length}/3</h3>`;
    h += vistas.length ? `<ul class="dia-lista pistas">${vistas.map(v => `<li>«${esc(v)}»</li>`).join("")}</ul>` : `<p class="dia-vacio">Aún no habéis encontrado ninguna pista. Mirad bien en los sucesos del camino.</p>`;
    const acusado = flags.acusado ? (flags.acierto ? "Acusasteis al culpable." : flags.error ? "Acusasteis a quien no era." : flags.huido ? "El culpable se os escapó." : "No acusasteis a nadie.") : `Antes del Acto ${ROM(C.acusarEn === undefined ? 3 : C.acusarEn)} habrá que señalar a alguien.`;
    h += `<h3>Sospechosos</h3><ul class="dia-lista sospechosos">${C.sospechosos.map(s => `<li><b>${esc(s.nombre)}</b><span>${esc(s.desc)}</span></li>`).join("")}</ul><p class="dia-pie">${esc(acusado)}</p>`;
    return h;
  }
  function htmlPersonajes(S) {
    const d = estado(S), lista = d.pnj.slice();
    if (typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida) {
      const C = CAMPANAS.campana(S);
      if (C.rival && C.rival.nombre) lista.unshift({ k: "rival", n: C.rival.nombre, f: "forastero", nota: "Se cruza en vuestro camino acto tras acto y recuerda lo que hacéis.", a: -1 });
    }
    if (!lista.length) return `<p class="dia-vacio">Aún no os habéis cruzado con nadie digno de mención.</p>`;
    return `<ul class="dia-lista pnj">${lista.slice().reverse().map(x => `<li><span class="dia-fig">${hayFig(x.f) ? `<canvas data-rival="pnj:${esc(x.f)}" data-tam="34" aria-hidden="true"></canvas>` : esc(nombreFigura(x.f).slice(0, 1))}</span><div><b>${esc(x.n)}</b><small>${x.a >= 0 ? `Acto ${ROM(x.a)} · ` : "Vuestro rival · "}${esc(nombreFigura(x.f))}</small><span>${esc(x.nota || "")}</span></div></li>`).join("")}</ul>`;
  }
  const ETQ = { trama: "Trama", historia: "Historia", acusacion: "Acusación", encargo: "Encargo", suceso: "Suceso" };
  function htmlDecisiones(S) {
    const dec = estado(S).dec;
    if (!dec.length) return `<p class="dia-vacio">Todavía no habéis tomado ninguna decisión importante.</p>`;
    return `<ol class="dia-lista dec">${dec.slice().reverse().map(x => `<li class="${x.ok ? "ok" : "ko"}"><small><i class="etq ${x.tipo}">${ETQ[x.tipo] || "Suceso"}</i> Acto ${ROM(x.a)} · ${esc(x.t)}</small><b>${esc(x.o)}</b>${x.r ? `<span>→ ${esc(x.r)}</span>` : ""}${x.fx && x.fx.length ? `<em>${x.fx.map(esc).join(" · ")}</em>` : ""}</li>`).join("")}</ol>`;
  }
  function htmlMisiones(S) {
    const E = D.ENCARGOS || [], mis = S.encargos || [];
    let h = "";
    if (S.acto >= 0 && !S.final) {
      const J = typeof CAMPANAS !== "undefined" ? CAMPANAS.jefeDelActo(S) : { nombre: D.ENEMIGOS[D.ACTOS[S.acto].jefe].nombre };
      h += `<h3>Misión principal</h3><ul class="dia-lista mis"><li class="abierta"><b>Derrotar a ${esc(J.nombre)}</b><span>Os espera al final del Acto ${ROM(S.acto)}.</span></li></ul>`;
    }
    const abiertas = mis.filter(m => !m.hecho), hechas = mis.filter(m => m.hecho);
    const fila = (m, abierta) => {
      const e = E.find(x => x.id === m.id);
      if (!e) return "";
      const tot = e.n || 1;
      return `<li class="${abierta ? "abierta" : "hecha"}"><b>${abierta ? "" : "✓ "}${esc(e.titulo)}</b><span>${esc(abierta ? e.desc : e.texto || e.desc)}</span>${abierta ? `<i class="prog"><b style="width:${Math.round((100 * Math.min(tot, m.n || 0)) / tot)}%"></b><em>${Math.min(tot, m.n || 0)}/${tot}</em></i>` : ""}</li>`;
    };
    h += `<h3>Encargos · ${abiertas.length} abierto${abiertas.length === 1 ? "" : "s"}</h3>`;
    h += abiertas.length ? `<ul class="dia-lista mis">${abiertas.map(m => fila(m, true)).join("")}</ul>` : `<p class="dia-vacio">Ningún encargo pendiente. Los dan en tabernas, bosques y caminos.</p>`;
    if (hechas.length) h += `<h3>Cumplidos · ${hechas.length}</h3><ul class="dia-lista mis">${hechas.map(m => fila(m, false)).join("")}</ul>`;
    const CP = A && A.companeros();
    if (S.companero && CP && CP[S.companero.clave]) h += `<h3>De viaje con vosotros</h3><ul class="dia-lista mis"><li class="abierta"><b>${esc(CP[S.companero.clave].nombre)}</b><span>Os acompaña ${S.companero.quedan} combate${S.companero.quedan === 1 ? "" : "s"} más.</span></li></ul>`;
    return h;
  }
  const PESTANAS = { pistas: "Pistas", personajes: "Personajes", decisiones: "Decisiones", misiones: "Misiones" };
  function html(S, pestana) {
    if (!S) return "<h2>Diario de viaje</h2>";
    if (!PESTANAS[pestana]) pestana = "pistas";
    const d = estado(S);
    const cuenta = { pistas: ((S.campana && S.campana.semillas && S.campana.semillas.vistas) || []).length, personajes: d.pnj.length, decisiones: d.dec.length, misiones: (S.encargos || []).filter(m => !m.hecho).length };
    const cuerpo = { pistas: htmlPistas, personajes: htmlPersonajes, decisiones: htmlDecisiones, misiones: htmlMisiones }[pestana](S);
    const bestias = (S.vistos && S.vistos.bestias || []).length;
    return `<h2 class="dia-tit">Diario de viaje</h2>
      <div class="pestanas dia-pest">${Object.keys(PESTANAS).map(t => `<button type="button" data-ui="pestana" data-p="${t}" aria-selected="${t === pestana}">${PESTANAS[t]}${cuenta[t] ? `<sup>${cuenta[t]}</sup>` : ""}</button>`).join("")}</div>
      <div class="diario">${cuerpo}</div>
      <button type="button" class="dia-bestiario" data-ui="bestia"><span>Bestiario</span><small>${bestias} criatura${bestias === 1 ? "" : "s"} vista${bestias === 1 ? "" : "s"}</small></button>`;
  }

  /* ---------- Icono de la barra: libro de viaje con cinta y pluma ---------- */
  if (typeof INTERFAZ !== "undefined" && typeof PX !== "undefined") INTERFAZ.ICONOS.diario = () => {
    const N = 36, g = new PX.Rejilla(N, N), C = PX.Capa, R = PX.RAMPAS;
    const ORO = ["#4a2c0e", "#8a5a1c", "#c48a2c", "#f0c25a", "#fff0b0"];
    const CUERO = ["#2a160c", "#4a2a14", "#6e4020", "#93592c", "#b9763c"];
    new C(N, N).rect(7, 7, 19, 24).pintar(g, CUERO, { relieve: 3 });
    for (let y = 9; y < 30; y++) { g.set(26, y, R.hueso[y % 2 ? 3 : 4]); g.set(27, y, R.hueso[2]); }
    new C(N, N).rect(9, 9, 15, 20).pintar(g, CUERO, { relieve: 2, min: 2, max: 4 });
    new C(N, N).rect(12, 13, 9, 7).pintar(g, ORO, { relieve: 1, min: 1, max: 3 });
    new C(N, N).rect(13, 14, 7, 5).pintar(g, CUERO, { plano: 1 });
    g.set(16, 16, ORO[4]).set(15, 17, ORO[3]).set(17, 17, ORO[3]).set(16, 15, ORO[3]);
    [[8, 8], [8, 29], [24, 8], [24, 29]].forEach(([x, y]) => g.set(x, y, ORO[3]));
    new C(N, N).rect(20, 28, 3, 6).pintar(g, (R.tela && R.tela.granate) || ORO, { plano: 2 });
    g.set(21, 33, PX.CONTORNO);
    new C(N, N).linea(23, 22, 31, 4, 2).pintar(g, R.hueso, { relieve: 1 });
    g.set(22, 23, PX.CONTORNO).set(23, 24, PX.CONTORNO);
    return g.contorno();
  };

  return { conectar: api => { A = api; }, observar, alElegir, alResolver, html, nota };
})();
