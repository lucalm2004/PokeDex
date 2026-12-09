/* Dados y Mazmorras · Villabruma, el pueblo que crece entre partidas.
   Moneda: el ORO. Al terminar cada aventura (se gane o no), parte del oro que ganasteis llega a las «arcas» del
   pueblo de este móvil. Con él se levantan y mejoran siete edificios (tres niveles cada uno) que dan ventajas
   concretas al empezar. Las RUNAS siguen siendo solo del Altar de runas, que está en la plaza del pueblo
   (el botón del altar se abre desde aquí): así no hay dos monedas para lo mismo.

   En el móvil (localStorage dym-meta): meta.pueblo = { arcas, niv: { herreria: 0..3, ... }, total, banco: { idPartida: oro } }.
   En la partida (S, lo lleva el anfitrión): S.pueblo = { id, niv, de, gracia }.
   En línea: cuenta el pueblo del anfitrión (sus edificios se aplican a todo el grupo); cada móvil, también el de
   los invitados, ingresa en SUS arcas el oro de SUS héroes al acabar y guarda la leyenda.

   Además, PUEBLO es la fachada de los ganchos de juego.js para misiones_heroe.js y legado.js (se cargan antes). */
const PUEBLO = (() => {
  "use strict";
  const D = DATOS;
  const MH = typeof MISIONES_HEROE !== "undefined" ? MISIONES_HEROE : null;
  const LG = typeof LEGADO !== "undefined" ? LEGADO : null;
  const ROM = ["—", "I", "II", "III"];

  /* ---------- Edificios ---------- */
  const EDIFICIOS = {
    herreria: { nombre: "Herrería", costes: [100, 250, 500], lema: "Thrain enciende la fragua.",
      totales: ["+1 al daño de las armas.", "+1 al daño de las armas y un arma de oficio para cada héroe.", "+2 al daño de las armas y un arma de oficio para cada héroe."],
      niveles: ["+1 al daño de todas las armas.", "Cada héroe empieza con un arma de su oficio.", "+2 al daño de las armas (en total)."] },
    templo: { nombre: "Templo de Solara", costes: [100, 250, 550], lema: "Las campanas vuelven a sonar al alba.",
      totales: ["+1 poción al empezar.", "+1 poción y +1 poción superior al empezar.", "+1 poción, +1 superior y la Gracia de Solara."],
      niveles: ["+1 poción al empezar.", "+1 poción superior al empezar.", "Gracia de Solara: el primer héroe que caiga se levanta con la mitad de PG (una vez por aventura)."] },
    gremio: { nombre: "Gremio de aventureros", costes: [120, 260, 520], lema: "Hay carteles de «se busca» en todas las paredes.",
      totales: ["Más contratos del gremio en los combates.", "Más contratos, y pagan el doble de oro.", "Aún más contratos, a doble paga y +5 PX cada uno."],
      niveles: ["Más contratos del gremio en los combates.", "Los contratos pagan el doble de oro.", "Aún más contratos, y cada uno cumplido da +5 PX al grupo."] },
    taberna: { nombre: "Taberna del Grifo Tuerto", costes: [80, 240, 480], lema: "Huele a guiso y a historias exageradas.",
      totales: ["+1 ración y rumores de las leyendas.", "+1 ración, rumores y un compañero al empezar.", "+1 ración, rumores y un compañero; los compañeros luchan 2 combates más."],
      niveles: ["+1 ración y rumores de las leyendas del pueblo.", "Un compañero de la taberna se une al empezar.", "Los compañeros luchan 2 combates más."] },
    biblioteca: { nombre: "Biblioteca", costes: [100, 240, 500], lema: "Mapas viejos y libros que nadie ha leído.",
      totales: ["Veis 2 tramos de cada mapa.", "Veis 4 tramos de cada mapa.", "Veis el mapa entero y empezáis con +6 PX."],
      niveles: ["Veis qué hay en los 2 primeros tramos de cada mapa.", "Veis 4 tramos de cada mapa.", "Veis el mapa entero y empezáis con +6 PX."] },
    mercado: { nombre: "Mercado", costes: [120, 280, 560], lema: "Los buhoneros vuelven a parar aquí.",
      totales: ["−5 % en las tiendas.", "−10 % y un artículo más en cada tienda.", "−15 % y dos artículos más en cada tienda."],
      niveles: ["Todo cuesta un 5 % menos en las tiendas.", "−10 % y un artículo más en cada tienda.", "−15 % y dos artículos más."] },
    muralla: { nombre: "Muralla y guardia", costes: [100, 260, 520], lema: "Por fin se duerme tranquilo.",
      totales: ["+3 PG máximos por héroe.", "+5 PG máximos por héroe y +1 a la CA.", "+8 PG máximos por héroe y +1 a la CA."],
      niveles: ["+3 PG máximos por héroe.", "+5 PG máximos y +1 a la CA.", "+8 PG máximos y +1 a la CA."] }
  };
  const ORDEN = ["herreria", "templo", "taberna", "mercado", "gremio", "biblioteca", "muralla"];
  /* Arma de oficio de la herrería (nivel II). */
  const ARMA_OFICIO = { guerrero: "espada", barbaro: "hacha", picaro: "daga", explorador: "arco", mago: "varita", brujo: "varita", clerigo: "hacha", bardo: "laud" };
  const COMPANEROS_TABERNA = ["ulrika", "fizwick", "thrain", "sauce"];

  let A = null;
  function conectar(api) { A = api; if (MH) MH.conectar(api); if (LG) LG.conectar(api); }

  function datos() {
    const m = A.meta();
    const p = Object.assign({ arcas: 0, niv: {}, total: 0, banco: {} }, m.pueblo || {});
    p.niv = Object.assign({}, p.niv); p.banco = Object.assign({}, p.banco);
    return { m, p };
  }
  const nivelesLocales = () => (A ? datos().p.niv : {});
  const nv = (S, k) => (S && S.pueblo && S.pueblo.niv ? S.pueblo.niv[k] || 0 : 0);

  /* Resumen de ventajas (selección de personajes y presencia en línea). */
  function ventajas(niv) {
    const v = [], n = k => niv[k] || 0;
    if (n("herreria")) v.push(`+${n("herreria") >= 3 ? 2 : 1} daño de armas${n("herreria") >= 2 ? " y arma de oficio" : ""}`);
    if (n("templo")) v.push(`+1 poción${n("templo") >= 2 ? " y +1 superior" : ""}${n("templo") >= 3 ? " · Gracia de Solara" : ""}`);
    if (n("taberna")) v.push(`+1 ración${n("taberna") >= 2 ? " · compañero" : ""}`);
    if (n("mercado")) v.push(`−${[0, 5, 10, 15][n("mercado")]} % en tiendas`);
    if (n("gremio")) v.push(`contratos ${n("gremio") >= 2 ? "mejor pagados" : "más frecuentes"}`);
    if (n("biblioteca")) v.push(n("biblioteca") >= 3 ? "mapa entero a la vista" : `${n("biblioteca") * 2} tramos a la vista`);
    if (n("muralla")) v.push(`+${[0, 3, 5, 8][n("muralla")]} PG${n("muralla") >= 2 ? " y +1 CA" : ""}`);
    return v;
  }
  const resumen = () => (A ? ventajas(nivelesLocales()).join(" · ") : "");

  /* ---------- Ganchos de partida ---------- */
  /* nuevaPartida (anfitrión o en local): copia los niveles del pueblo de este móvil y aplica lo de empezar. */
  function alEmpezar(S) {
    if (!S || !A) return;
    const niv = Object.assign({}, nivelesLocales());
    S.pueblo = { id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), niv, gracia: false };
    S.legado = {};
    S.players.forEach(p => { p.mision = { paso: 0, ruta: [], vistos: [] }; });
    const n = k => niv[k] || 0, out = [];
    if (n("herreria")) S.players.forEach(p => { p.mejora = Math.min(5, (p.mejora || 0) + (n("herreria") >= 3 ? 2 : 1)); });
    if (n("herreria") >= 2) S.players.forEach(p => { const id = ARMA_OFICIO[p.clase]; if (!p.equipo.arma && D.OBJETOS[id]) p.equipo.arma = id; });
    if (n("templo")) S.zurron.pocion += 1;
    if (n("templo") >= 2) S.zurron.superior = (S.zurron.superior || 0) + 1;
    if (n("taberna")) S.zurron.racion = (S.zurron.racion || 0) + 1;
    if (n("taberna") >= 2 && !S.companero && A.unirCompanero) A.unirCompanero(COMPANEROS_TABERNA[Math.floor(Math.random() * COMPANEROS_TABERNA.length)]);
    if (n("muralla")) S.players.forEach(p => { p.almaBase += [0, 3, 5, 8][n("muralla")]; });
    if (n("biblioteca") >= 3) S.players.forEach(p => { p.xp = Math.max(p.xp, 6); });
    S.players.forEach(p => { p.alma = A.maxAlma(p); p.pm = A.pmMax(p); });
    const v = ventajas(niv);
    if (v.length) { out.push(...v); A.log(`Villabruma os despide: ${v.join(" · ")}.`, "esc"); }
  }
  /* siguienteActo, con el mapa ya hecho: la biblioteca enseña tramos; en el Acto I, un rumor de la taberna. */
  function alEmpezarActo(S) {
    if (!S || !S.mapa || !S.pueblo) return;
    const b = nv(S, "biblioteca");
    if (b >= 3) S.mapa.revelado = true;
    else if (b) S.mapa.filas.forEach((fila, f) => { if (f >= 1 && f <= b * 2) fila.forEach(x => { x.revelado = true; }); });
    if (S.acto === 0 && nv(S, "taberna") && LG && S.esc && typeof S.esc.texto === "string" && !S.pueblo.rumor) {
      S.pueblo.rumor = LG.lineaTaberna(S);
      S.esc.texto += ` <span class="rumor">En la barra, alguien comenta: «${A.esc(S.pueblo.rumor)}»</span>`;
    }
  }
  /* elegirNodo: paso de misión personal o, a veces, un eco de otra partida. */
  function alElegirNodo(S, cola, nodo) {
    if (!S) return;
    if (MH && MH.programar(S, cola, nodo)) return;
    if (LG) LG.cameo(S, cola, nodo);
  }
  /* procesarSiguiente con { extra }: crea la escena (o null para saltarla). */
  function escena(S, sig) {
    if (!S || !sig) return null;
    if (sig.extra === "mision" && MH) return MH.escena(S, sig.i);
    if (sig.extra === "legado" && LG) return LG.escena(S);
    return null;
  }
  function aplicarFx(S, f, actor, out) { if (MH) MH.aplicarFx(S, f, actor, out); }
  function pasivas(S, p, t) {
    if (MH) MH.pasivas(p, t);
    if (nv(S, "muralla") >= 2) t.ca += 1;
  }
  /* caidaHeroe: Gracia de Solara (templo III), una vez por aventura. */
  function salvar(S, i) {
    const p = S && S.players[i];
    if (!p || nv(S, "templo") < 3 || S.pueblo.gracia) return "";
    S.pueblo.gracia = true;
    p.alma = Math.ceil(A.maxAlma(p) / 2);
    A.fx({ tipo: "cura", objetivo: "h" + i });
    A.fx({ tipo: "numero", objetivo: "h" + i, texto: "¡GRACIA DE SOLARA!", color: "#ffe08a", fila: 2 });
    return `. Las campanas de Villabruma suenan a lo lejos: ¡${p.nombre} se levanta con ${p.alma} PG!`;
  }
  const multPrecio = S => 1 - [0, 0.05, 0.1, 0.15][nv(S, "mercado")];
  const articulosExtra = S => [0, 0, 1, 2][nv(S, "mercado")];
  const extraContratos = S => [0, 0.15, 0.15, 0.3][nv(S, "gremio")];
  const multOroContrato = S => (nv(S, "gremio") >= 2 ? 2 : 1);
  const pxContrato = S => (nv(S, "gremio") >= 3 ? 5 : 0);
  const extraCompanero = S => (nv(S, "taberna") >= 3 ? 2 : 0);

  /* ---------- Al terminar: arcas y leyenda (cada móvil con sus héroes) ---------- */
  let ultimo = null;
  function calcular(S, heroes) {
    if (!heroes.length) return 0;
    const mc = (S.marcador && S.marcador.oro) || 0;
    const media = heroes.reduce((a, p) => a + 0.2 * mc + 0.2 * (p.oro || 0), 0) / heroes.length;
    const actos = Math.max(0, S.acto) + (S.final ? 1 : 0);
    return Math.max(10, Math.round(media * (1 + 0.2 * (heroes.length - 1)) + 20 * actos + (S.final ? 50 : 0)));
  }
  function bancar(S, fin, heroes) {
    if (!S || !A || !S.pueblo || !heroes.length) return;
    const id = S.pueblo.id, { m, p } = datos();
    const total = calcular(S, heroes), ya = p.banco[id] || 0, n = Math.max(0, total - ya);
    p.banco[id] = Math.max(ya, total);
    const ids = Object.keys(p.banco); if (ids.length > 12) delete p.banco[ids[0]];
    p.arcas += n; p.total += n;
    m.pueblo = p;
    A.guardarMeta(m);
    if (LG) LG.registrar(S, fin); /* la leyenda recuerda a todo el grupo */
    ultimo = { id, n: total, arcas: p.arcas };
  }
  /* registrarAventura (anfitrión o en local): en local todos los héroes son de este móvil. */
  function alTerminar(S, fin) {
    if (!S) return;
    const mios = S.online ? S.players.filter(p => p.uid === A.miId()) : S.players;
    bancar(S, fin, mios.length ? mios : S.players);
  }
  /* recibirPartida (invitados): al ver el final, ingresan lo suyo una sola vez. */
  function alRecibir(S) {
    if (!S || !S.online || !S.pueblo || !(S.final || S.derrota)) return;
    const fin = S.final || "derrota", clave = S.pueblo.id + ":" + fin;
    if (alRecibir.visto === clave) return;
    alRecibir.visto = clave;
    const mios = S.players.filter(p => p.uid === A.miId());
    if (mios.length) bancar(S, fin, mios);
  }
  function htmlFin(S) {
    if (!S || !S.pueblo || !ultimo || ultimo.id !== S.pueblo.id) return "";
    return `<p class="pueblo-fin"><b>Villabruma</b> recibe <b>${ultimo.n} po</b> para reconstruirse (arcas: ${ultimo.arcas} po). Vuestra historia ya se cuenta en la taberna.</p>`;
  }

  /* ---------- Pantalla del pueblo ---------- */
  function construir(k) {
    const E = EDIFICIOS[k];
    if (!E || !A) return;
    const { m, p } = datos(), n = p.niv[k] || 0;
    if (n >= 3 || p.arcas < E.costes[n]) return;
    p.arcas -= E.costes[n]; p.niv[k] = n + 1;
    m.pueblo = p; A.guardarMeta(m);
    recien = { k, t: performance.now() };
    elegido = k;
    A.sonar("botin");
    A.festejar(n ? `${E.nombre} · nivel ${ROM[n + 1]}` : `¡${E.nombre} construida!`, E.niveles[n], "logro");
    A.renderModal(); A.renderInicio();
  }
  let recien = null, elegido = null;

  function botonInicio() {
    if (!A) return "";
    const { p } = datos(), hechos = ORDEN.reduce((a, k) => a + (p.niv[k] || 0), 0);
    return `<button type="button" class="altar pueblo-boton" data-ui="pueblo"><span class="pb-casa" aria-hidden="true"></span> Villabruma <b>${p.arcas} po</b><em>${hechos}/${ORDEN.length * 3} mejoras</em></button>`;
  }
  function html() {
    const { m, p } = datos(), esc = A.esc;
    const tarjetas = ORDEN.map(k => {
      const E = EDIFICIOS[k], n = p.niv[k] || 0, coste = E.costes[n];
      const pips = [1, 2, 3].map(x => `<i class="${x <= n ? "ok" : ""}"></i>`).join("");
      return `<div class="edif${elegido === k ? " sel" : ""}${n ? "" : " ruina"}" data-edif="${k}">
        <div class="edif-cab"><b>${E.nombre}</b><span class="edif-pips" aria-label="Nivel ${n} de 3">${pips}</span></div>
        <small class="edif-ya">${n ? esc(E.totales[n - 1]) : "En ruinas desde que pasó el dragón."}</small>
        ${n < 3 ? `<small class="edif-sig"><b>Nivel ${ROM[n + 1]}:</b> ${esc(E.niveles[n])}</small>` : `<small class="edif-sig hecho">${esc(E.lema)}</small>`}
        ${n < 3 ? `<button type="button" class="boton mini${p.arcas < coste ? " sec" : ""}" data-pueblo="construir" data-k="${k}" ${p.arcas < coste ? "disabled" : ""}>${n ? "Mejorar" : "Construir"} · ${coste} po</button>` : ""}
      </div>`;
    }).join("");
    const rumor = LG ? LG.lineaTaberna(null) : "";
    return `<h2>Villabruma</h2>
      <div class="pueblo-vista"><canvas class="pueblo-lienzo" width="${W}" height="${H}" aria-label="Villabruma"></canvas></div>
      <p class="pueblo-arcas"><span>Arcas <b>${p.arcas} po</b></span><span>Altar <b>${m.runas} ᚱ</b></span></p>
      <p class="quien">Al volver de cada aventura, ganéis o no, parte del oro llega a las arcas del pueblo de este móvil. Las runas son para el altar de la plaza. En línea cuenta el pueblo del anfitrión.</p>
      <div class="pueblo-edif">${tarjetas}</div>
      <h3>La plaza de las leyendas</h3>
      ${rumor ? `<p class="rumor-taberna"><b>En la taberna:</b> «${esc(rumor)}»</p>` : ""}
      ${LG ? LG.htmlSalon(esc) : ""}
      <button type="button" class="boton sec" data-ui="altar">Ir al altar de runas</button>`;
  }

  /* ---------- Dibujo del pueblo (pixel art, 200×124) ---------- */
  const W = 200, H = 124, YB = 74, YF = 114, OSC = "#140b07";
  const um = typeof PX !== "undefined" ? PX.umbral : () => 0.5;
  const R = typeof PX !== "undefined" ? PX.RAMPAS : {};
  const TEJA_R = ["#3a0f0f", "#5a1a1a", "#8e2d27", "#c04a3c", "#e5776a"], TEJA_A = ["#141c33", "#1f2c4a", "#33497a", "#4f6fa8", "#7f9fd0"];
  const PAJA = ["#3a2408", "#6b4a1a", "#a8782a", "#d8a84a", "#f0d27a"], PIZARRA = ["#1c1a22", "#2c2a36", "#484656", "#6a687a", "#9290a2"];
  const TEJA_V = ["#26142b", "#3a2040", "#5f3568", "#8a5596", "#b383c0"];
  const MADERA = R.madera || ["#2a160a", "#4a2a14", "#6e4222", "#9a6236", "#c48a52"];
  const PIEDRA = R.piedra || ["#1c1a19", "#2a2624", "#48423e", "#6e6660", "#9c938a"];
  const MARMOL = R.marmol || ["#6a625a", "#9c938a", "#cfc6bb", "#ebe4da", "#fffaf2"];
  const ENCALADO = ["#5a5048", "#8c7c6a", "#bfae98", "#e8dcc8", "#fff7ea"];
  /* Dónde está cada cosa: centro, fila (base) y ancho. */
  const SITIO = {
    biblioteca: { cx: 36, y: YB, w: 36 }, templo: { cx: 100, y: YB, w: 40 }, gremio: { cx: 164, y: YB, w: 36 },
    herreria: { cx: 22, y: YF, w: 36 }, taberna: { cx: 64, y: YF, w: 40 }, mercado: { cx: 166, y: YF, w: 52 }
  };
  let ctx = null, lienzo = null, raf = 0, humos = [], fondoCache = null;
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const dith = (x, y, w, h, c1, c2, f) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; px(X, Y, 1, 1, um(X, Y) < f(X, Y) ? c2 : c1); } };
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  function cielo() {
    const C = ["#141634", "#1f2150", "#3a2c62", "#6e3e66", "#b4565a", "#e08a54"];
    for (let y = 0; y < 62; y++) {
      const t = y / 61 * (C.length - 1), k = Math.floor(t), f = t - k;
      for (let x = 0; x < W; x++) px(x, y, 1, 1, f > um(x, y) ? C[Math.min(C.length - 1, k + 1)] : C[k]);
    }
    for (let k = 0; k < 26; k++) { const x = Math.floor(hash(k, 3) * W), y = Math.floor(hash(k, 5) * 26); px(x, y, 1, 1, k % 5 ? "#c8c4f0" : "#ffffff"); }
    /* luna */
    px(169, 8, 7, 7, "#fff3cf"); px(168, 9, 9, 5, "#fff3cf"); px(170, 7, 5, 9, "#fff3cf"); px(172, 9, 3, 3, "#e9d9a8"); px(170, 12, 2, 1, "#e9d9a8");
  }
  function montes(t) {
    /* lejanas, con el Pico Cenizo humeando a la derecha */
    for (let x = 0; x < W; x++) {
      const h1 = 40 + Math.sin(x / 17) * 5 + Math.sin(x / 7 + 1) * 2 + (x > 120 && x < 170 ? -Math.max(0, 18 - Math.abs(x - 146) * 0.8) : 0);
      for (let y = Math.round(h1); y < 62; y++) px(x, y, 1, 1, y < h1 + 2 ? "#4a3a6a" : "#2e2850");
      const h2 = 50 + Math.sin(x / 11 + 2) * 4 + Math.sin(x / 5) * 1.5;
      for (let y = Math.round(h2); y < 62; y++) px(x, y, 1, 1, y < h2 + 1 ? "#2f4a3a" : (um(x, y) < 0.3 ? "#1d3328" : "#22392c"));
    }
  }
  /* Resplandor del volcán y su humo (cada fotograma). */
  function volcan(t) {
    const cima = Math.round(40 + Math.sin(146 / 17) * 5 + Math.sin(146 / 7 + 1) * 2 - 18);
    const g = 0.6 + 0.4 * Math.sin(t / 300);
    px(144, cima, 5, 1, `rgba(255,138,58,${g})`); px(145, cima - 1, 3, 1, `rgba(255,208,112,${g})`);
    for (let m = 0; m < 5; m++) { const f = ((t / 4000) + m / 5) % 1; px(146 + Math.sin(f * 6 + m) * 3 - f * 6, cima - 3 - f * 16, 2 + f * 2, 2, `rgba(120,100,110,${0.5 * (1 - f)})`); }
  }
  function suelo() {
    for (let y = 60; y < H; y++) for (let x = 0; x < W; x++) {
      const n = hash(x >> 1, y >> 1);
      px(x, y, 1, 1, n < 0.12 ? "#2e4a22" : n > 0.9 ? "#5e8436" : (um(x, y) < 0.5 ? "#3d5e2a" : "#46682e"));
    }
    /* camino entre las dos filas y plaza empedrada */
    for (let y = 77; y < 87; y++) for (let x = 0; x < W; x++) px(x, y, 1, 1, y === 77 || y === 86 ? "#5e3c20" : (hash(x, y) < 0.15 ? "#8a5c36" : (um(x, y) < 0.5 ? "#b58552" : "#a87a4a")));
    for (let y = 87; y < H; y++) for (let x = 86; x < 136; x++) {
      const bx = (x + (Math.floor(y / 4) % 2) * 3) % 6, by = y % 4;
      px(x, y, 1, 1, bx === 0 || by === 0 ? "#5f5955" : (hash(x >> 2, y >> 2) < 0.5 ? "#9c938a" : "#8f8780"));
    }
  }
  function muralla(n, t) {
    const y0 = 52;
    if (!n) { for (let k = 0; k < 9; k++) { const x = 8 + k * 23 + Math.floor(hash(k, 9) * 6), h = 3 + Math.floor(hash(k, 4) * 6); px(x, y0 + 10 - h, 2, h, MADERA[1]); px(x, y0 + 10 - h, 1, h, MADERA[2]); } return; }
    if (n === 1) {
      for (let x = 0; x < W; x += 3) { const h = 9 + (x % 6 ? 0 : 1); px(x, y0 + 10 - h, 2, h + 1, MADERA[2]); px(x, y0 + 10 - h, 1, h + 1, MADERA[3]); px(x, y0 + 9 - h, 2, 1, MADERA[1]); }
      px(0, y0 + 5, W, 1, MADERA[1]);
      return;
    }
    for (let x = 0; x < W; x++) for (let y = y0; y < y0 + 11; y++) {
      const fila = Math.floor((y - y0) / 3), bx = (x + fila * 4) % 8;
      px(x, y, 1, 1, (y - y0) % 3 === 0 || bx === 0 ? PIEDRA[2] : (hash(x >> 3, fila) < 0.5 ? PIEDRA[3] : PIEDRA[4]));
    }
    for (let x = 0; x < W; x += 6) px(x, y0 - 3, 4, 3, PIEDRA[3]);
    px(0, y0 + 10, W, 1, PIEDRA[1]);
  }
  function torres(n, t) {
    const y0 = 52;
    if (n >= 3) for (const tx of [4, 186]) {
      px(tx, y0 - 14, 10, 25, PIEDRA[3]); px(tx, y0 - 14, 2, 25, PIEDRA[4]); px(tx + 8, y0 - 14, 2, 25, PIEDRA[2]);
      for (let k = 0; k < 3; k++) px(tx + k * 4, y0 - 17, 2, 3, PIEDRA[3]);
      px(tx + 4, y0 - 6, 2, 3, "#1c1410");
      const ond = Math.round(Math.sin(t / 250 + tx) * 1);
      px(tx + 4, y0 - 27, 1, 10, MADERA[1]); px(tx + 5, y0 - 26 + ond, 5, 4, "#b8342a"); px(tx + 5, y0 - 26 + ond, 5, 1, "#e2604a");
      const ll = 0.7 + 0.3 * Math.sin(t / 90 + tx);
      px(tx - 1, y0 - 4, 1, 2, `rgba(255,176,64,${ll})`); px(tx + 10, y0 - 4, 1, 2, `rgba(255,176,64,${ll})`);
    }
  }
  /* Piezas de casa */
  function tejado(cx, base, w, h, ramp) {
    for (let j = 0; j < h; j++) {
      const half = Math.round((w / 2) * (j + 1) / h), y = base - h + j;
      for (let x = cx - half; x <= cx + half; x++) {
        let c = x < cx ? ramp[3] : ramp[2];
        if ((j + (x < cx ? 0 : 1)) % 3 === 2) c = ramp[1];
        if (x === cx - half || x === cx + half) c = ramp[0];
        px(x, y, 1, 1, c);
      }
    }
    px(cx - Math.round(w / 2) - 1, base, w + 3, 1, ramp[0]);
    px(cx, base - h - 1, 1, 1, ramp[4]);
  }
  function pared(x, y, w, h, ramp, entramado) {
    px(x, y, w, h, ramp[3]); px(x, y, 1, h, ramp[4]); px(x + w - 1, y, 1, h, ramp[1]); px(x, y + h - 1, w, 1, ramp[1]);
    if (entramado) { for (let k = x + 4; k < x + w - 2; k += 6) px(k, y, 1, h, MADERA[1]); px(x, y + Math.floor(h / 2), w, 1, MADERA[1]); }
    px(x - 1, y, 1, h, OSC); px(x + w, y, 1, h, OSC);
  }
  function ventana(x, y, t, k) {
    const f = 0.75 + 0.25 * Math.sin(t / 180 + k * 1.7) * Math.sin(t / 470 + k);
    px(x - 1, y - 1, 5, 6, OSC); px(x, y, 3, 4, `rgba(255,${Math.round(170 + 40 * f)},80,1)`); px(x + 1, y, 1, 4, MADERA[1]); px(x, y + 2, 3, 1, MADERA[1]);
  }
  function puerta(x, y) { px(x - 1, y - 8, 6, 8, OSC); px(x, y - 7, 4, 7, MADERA[2]); px(x, y - 7, 1, 7, MADERA[3]); px(x + 3, y - 4, 1, 1, "#e0b04a"); }
  function chimenea(x, y, t, k) {
    px(x, y - 6, 4, 6, PIEDRA[3]); px(x, y - 6, 1, 6, PIEDRA[4]); px(x, y - 7, 4, 1, PIEDRA[2]);
    humos.push([x + 1, y - 8, k]);
  }
  function ruina(cx, base, w) {
    for (let k = 0; k < w; k++) { const h = Math.max(0, Math.round(5 * Math.sin((k / w) * Math.PI) + hash(k, cx) * 2 - 1)); for (let j = 0; j < h; j++) px(cx - w / 2 + k, base - j - 1, 1, 1, hash(k, j + cx) < 0.5 ? PIEDRA[3] : PIEDRA[2]); }
    px(cx - w / 4, base - 9, 1, 8, MADERA[0]); px(cx - w / 4 + 1, base - 7, 1, 6, MADERA[1]);
    for (let k = 0; k < 7; k++) px(cx + 2 + k, base - 4 - Math.round(k * 0.7), 1, 1, MADERA[0]);
    /* cartel «se construye» */
    px(cx + w / 3, base - 10, 1, 10, MADERA[1]); px(cx + w / 3 - 4, base - 12, 9, 5, MADERA[3]); px(cx + w / 3 - 4, base - 12, 9, 1, MADERA[4]); px(cx + w / 3 - 2, base - 10, 5, 1, MADERA[1]);
  }
  function bandera(x, y, t, col) {
    const o = Math.round(Math.sin(t / 220 + x) * 1);
    px(x, y, 1, 9, MADERA[0]); px(x + 1, y + 1 + o, 5, 3, col); px(x + 1, y + 1 + o, 5, 1, "#fff3cf");
  }
  /* Una casa genérica según el nivel. e = { muro, entramado, techo, chimenea, alto3 } */
  function casa(S, n, e, t, k) {
    const { cx, y, w } = S;
    if (!n) return ruina(cx, y, w * 0.8);
    const ancho = n === 1 ? Math.round(w * 0.72) : w, alto = n === 1 ? 11 : n === 2 ? 15 : 22, x0 = Math.round(cx - ancho / 2);
    px(x0 - 2, y, ancho + 4, 2, "rgba(0,0,0,0.3)");
    if (n >= 2) { pared(x0, y - alto, ancho, alto, e.muro, e.entramado); px(x0, y - 3, ancho, 3, PIEDRA[3]); px(x0, y - 3, ancho, 1, PIEDRA[4]); }
    else pared(x0, y - alto, ancho, alto, MADERA.map((c, i) => MADERA[Math.min(4, i)]), false);
    tejado(cx, y - alto, ancho + 6, n === 1 ? 8 : n === 2 ? 11 : 13, n === 1 ? PAJA : e.techo);
    puerta(cx - 2 + (e.puertaDx || 0), y);
    const vs = n === 1 ? [cx - ancho / 2 + 3] : [x0 + 3, x0 + ancho - 6];
    vs.forEach((vx, j) => ventana(vx, y - alto + 4, t, k * 3 + j));
    if (n >= 3) { ventana(x0 + 3, y - alto + 12, t, k * 3 + 5); ventana(x0 + ancho - 6, y - alto + 12, t, k * 3 + 6); }
    if (n >= 2 && e.chimenea !== false) chimenea(x0 + ancho - 8, y - alto - 4, t, k);
    return { x0, ancho, alto, techo: y - alto - (n === 1 ? 8 : n === 2 ? 11 : 13) };
  }
  function edificio(k, n, t) {
    const S = SITIO[k];
    if (k === "mercado") return mercado(S, n, t);
    const estilos = {
      herreria: { muro: PIEDRA, techo: PIZARRA, entramado: false },
      templo: { muro: MARMOL, techo: TEJA_A, entramado: false, chimenea: false },
      gremio: { muro: ENCALADO, techo: TEJA_R, entramado: true },
      taberna: { muro: ENCALADO, techo: TEJA_R, entramado: true, puertaDx: -6 },
      biblioteca: { muro: PIEDRA, techo: TEJA_V, entramado: false, chimenea: false }
    };
    const c = casa(S, n, estilos[k], t, ORDEN.indexOf(k));
    if (!n || !c) return;
    const { cx, y } = S;
    if (k === "herreria") {
      /* yunque y fragua */
      px(c.x0 + c.ancho + 1, y - 4, 6, 2, PIEDRA[3]); px(c.x0 + c.ancho + 3, y - 2, 2, 2, PIEDRA[2]); px(c.x0 + c.ancho + 1, y - 4, 6, 1, PIEDRA[4]);
      const g = 0.6 + 0.4 * Math.sin(t / 120);
      px(c.x0 - 6, y - 6, 5, 6, PIEDRA[2]); px(c.x0 - 5, y - 5, 3, 2, `rgba(255,${Math.round(120 + 80 * g)},40,1)`);
      if (n >= 2) { px(cx - 4, c.techo + 4, 8, 5, MADERA[3]); px(cx - 2, c.techo + 5, 4, 1, PIEDRA[1]); px(cx - 1, c.techo + 6, 2, 2, MADERA[0]); }
      if (n >= 3) { const ch = ((t / 70) | 0) % 6; px(c.x0 + c.ancho + 3 + (ch % 3), y - 6 - (ch >> 1), 1, 1, "#ffe08a"); bandera(c.x0 + c.ancho - 2, c.techo - 9, t, "#5f5955"); }
    }
    if (k === "templo") {
      /* disco solar en lo alto; campanario en el III */
      const sy = c.techo - 5;
      px(cx - 2, sy, 5, 5, "#f6d26b"); px(cx - 1, sy - 1, 3, 7, "#f6d26b"); px(cx - 3, sy + 1, 7, 3, "#f6d26b"); px(cx - 1, sy + 1, 2, 2, "#fff0a0");
      if (n >= 2) { px(cx - 7, y - 3, 2, 3, MARMOL[4]); px(cx + 6, y - 3, 2, 3, MARMOL[4]); }
      if (n >= 3) {
        const tx = c.x0 + c.ancho - 10;
        px(tx, c.techo - 2, 8, 14, MARMOL[3]); px(tx, c.techo - 2, 1, 14, MARMOL[4]); px(tx + 2, c.techo + 1, 4, 4, OSC);
        px(tx + 3, c.techo + 2 + Math.round(Math.sin(t / 300)), 2, 2, "#e0b04a");
        tejado(tx + 4, c.techo - 2, 10, 6, TEJA_A);
        const brillo = 0.15 + 0.1 * Math.sin(t / 400);
        ctx.fillStyle = `rgba(255,224,138,${brillo})`; ctx.fillRect(cx - 8, sy - 4, 16, 14);
      }
    }
    if (k === "gremio") {
      /* escudo del gremio colgado y tablón de anuncios */
      px(cx + 5, y - c.alto + 2, 6, 6, "#b8342a"); px(cx + 5, y - c.alto + 2, 6, 1, "#e2604a"); px(cx + 7, y - c.alto + 3, 2, 4, "#e0b04a");
      px(c.x0 - 8, y - 8, 7, 6, MADERA[2]); px(c.x0 - 7, y - 7, 2, 2, "#e8dcc8"); px(c.x0 - 4, y - 6, 2, 3, "#e8dcc8"); px(c.x0 - 6, y - 2, 1, 2, MADERA[1]);
      if (n >= 3) { bandera(c.x0 + 2, c.techo - 2, t, "#b8342a"); bandera(c.x0 + c.ancho - 3, c.techo - 2, t, "#e0b04a"); }
    }
    if (k === "taberna") {
      /* jarra colgando y barriles */
      const o = Math.round(Math.sin(t / 400));
      px(c.x0 + c.ancho - 2, y - c.alto + 4, 6, 1, MADERA[1]); px(c.x0 + c.ancho + 1 + o, y - c.alto + 5, 4, 5, "#e0b04a"); px(c.x0 + c.ancho + 1 + o, y - c.alto + 5, 4, 1, "#fff0a0");
      if (n >= 2) { px(c.x0 + c.ancho + 2, y - 5, 5, 5, MADERA[2]); px(c.x0 + c.ancho + 2, y - 4, 5, 1, PIEDRA[1]); px(c.x0 + c.ancho + 2, y - 2, 5, 1, PIEDRA[1]); }
      if (n >= 3) for (let k2 = 0; k2 < 6; k2++) { const lx = c.x0 + 2 + k2 * Math.floor(c.ancho / 6); px(lx, y - c.alto - 1 + (k2 % 2), 1, 1, ["#ffd070", "#ff8a8a", "#8ad0ff"][k2 % 3]); }
    }
    if (k === "biblioteca") {
      /* ventana redonda y cúpula con telescopio */
      px(cx - 2, y - c.alto + 3, 4, 4, "#8ad0ff"); px(cx - 1, y - c.alto + 2, 2, 6, "#8ad0ff"); px(cx - 1, y - c.alto + 4, 2, 2, "#d8f0ff");
      if (n >= 3) {
        for (let j = 0; j < 6; j++) { const hw = Math.round(Math.sqrt(36 - (j - 6) * (j - 6) * 0.9)); px(cx - hw, c.techo - j, hw * 2, 1, j < 2 ? TEJA_V[2] : TEJA_V[3]); }
        px(cx + 2, c.techo - 9, 6, 2, PIEDRA[3]); px(cx + 7, c.techo - 10, 1, 1, "#e0b04a");
      }
      if (n >= 2) for (let j = 0; j < 3; j++) px(c.x0 - 5 + j * 2, y - 4 - j, 2, 4 + j, ["#7a1d17", "#2c4a63", "#4f6230"][j]);
    }
  }
  function mercado(S, n, t) {
    const { cx, y, w } = S;
    if (!n) return ruina(cx, y, w * 0.6);
    const toldos = [["#b8342a", "#e8dcc8"], ["#2c4a63", "#e8dcc8"], ["#a8782a", "#4f6230"]];
    const puestos = n === 1 ? [cx] : n === 2 ? [cx - 12, cx + 12] : [cx - 18, cx, cx + 18];
    if (n >= 3) { px(cx - 26, y - 26, 52, 2, MADERA[1]); tejado(cx, y - 25, 58, 8, TEJA_R); px(cx - 26, y - 24, 1, 24, MADERA[1]); px(cx + 25, y - 24, 1, 24, MADERA[1]); }
    puestos.forEach((x, k) => {
      const [c1, c2] = toldos[k % 3];
      px(x - 8, y - 2, 16, 2, "rgba(0,0,0,0.3)");
      px(x - 7, y - 7, 14, 5, MADERA[2]); px(x - 7, y - 7, 14, 1, MADERA[3]);
      for (let j = 0; j < 4; j++) px(x - 5 + j * 3, y - 9, 2, 2, ["#d84a32", "#a8c860", "#f6d26b", "#b383c0"][(j + k) % 4]);
      px(x - 7, y - 15, 1, 9, MADERA[1]); px(x + 6, y - 15, 1, 9, MADERA[1]);
      for (let i = 0; i < 16; i++) px(x - 8 + i, y - 17, 1, 3, Math.floor(i / 2) % 2 ? c1 : c2);
      for (let i = 0; i < 16; i += 2) px(x - 8 + i, y - 14, 1, 1, c1);
    });
    if (n >= 2) { px(cx + w / 2 - 6, y - 5, 5, 5, MADERA[3]); px(cx + w / 2 - 6, y - 5, 5, 1, MADERA[4]); px(cx - w / 2 + 1, y - 4, 4, 4, "#8a5c36"); }
  }
  function plaza(t) {
    /* altar de runas en el centro, estatuas de las leyendas alrededor */
    const cx = 111, y = YF;
    px(cx - 7, y - 2, 14, 2, "rgba(0,0,0,0.35)");
    px(cx - 6, y - 4, 12, 3, PIEDRA[2]); px(cx - 6, y - 4, 12, 1, PIEDRA[3]);
    px(cx - 4, y - 14, 8, 10, PIEDRA[2]); px(cx - 4, y - 14, 1, 10, PIEDRA[3]); px(cx + 3, y - 14, 1, 10, PIEDRA[1]); px(cx - 3, y - 15, 6, 1, PIEDRA[3]);
    const g = 0.55 + 0.45 * Math.sin(t / 500);
    const col = `rgba(110,230,255,${g})`;
    px(cx - 1, y - 12, 1, 6, col); px(cx, y - 11, 1, 1, col); px(cx + 1, y - 10, 1, 1, col); px(cx, y - 9, 1, 1, col);
    ctx.fillStyle = `rgba(110,230,255,${0.12 * g})`; ctx.fillRect(cx - 7, y - 18, 14, 16);
    const est = LG ? LG.estatuas() : [];
    const pos = [[cx - 18, y], [cx + 18, y], [cx, y - 22]];
    est.forEach((L, k) => {
      const [x, by] = pos[k]; if (k === 2 && by < 90) return;
      const sx = x, sy = k === 2 ? y : by;
      px(sx - 4, sy - 4, 8, 4, PIEDRA[3]); px(sx - 4, sy - 4, 8, 1, PIEDRA[4]);
      px(sx - 1, sy - 15, 3, 3, MARMOL[3]); px(sx - 2, sy - 12, 5, 6, MARMOL[3]); px(sx - 2, sy - 12, 1, 6, MARMOL[4]); px(sx - 1, sy - 6, 1, 2, MARMOL[2]); px(sx + 1, sy - 6, 1, 2, MARMOL[2]);
      px(sx + 3, sy - 16, 1, 9, MARMOL[4]);
      if (L.fin !== "codicia") { px(sx - 1, sy - 16, 3, 1, "#f6d26b"); }
    });
  }
  function aldeanos(t, cuantos) {
    for (let k = 0; k < cuantos; k++) {
      const v = 0.008 + hash(k, 1) * 0.01, dir = k % 2 ? 1 : -1;
      const x = ((hash(k, 2) * W + dir * t * v * 2) % (W + 20) + W + 20) % (W + 20) - 10;
      const y = k % 3 === 2 ? 96 + (k % 4) * 3 : 79 + (k % 3) * 3;
      const paso = Math.floor(t / 180 + k) % 2;
      const tela = ["#b8342a", "#2c4a63", "#4f6230", "#a8782a", "#8a5a9e"][k % 5];
      px(x, y, 3, 1, "#e5b48a"); px(x, y + 1, 3, 3, tela); px(x + (paso ? 0 : 2), y + 4, 1, 2, "#2a160a"); px(x + (paso ? 2 : 0), y + 4, 1, 1, "#2a160a");
    }
  }
  function dibujar(t) {
    if (!ctx || !lienzo || !lienzo.isConnected) { cancelAnimationFrame(raf); raf = 0; return; }
    if (t - (dibujar.ult || 0) < 60) { raf = requestAnimationFrame(dibujar); return; }
    dibujar.ult = t;
    const niv = nivelesLocales(), nm = niv.muralla || 0;
    humos = [];
    /* Lo que no se mueve (cielo, montes, suelo y muralla) se pinta una vez y se reutiliza. */
    if (!fondoCache || fondoCache.nm !== nm) {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const real = ctx; ctx = cv.getContext("2d");
      cielo(); montes(); suelo(); muralla(nm, 0);
      ctx = real; fondoCache = { nm, cv };
    }
    ctx.drawImage(fondoCache.cv, 0, 0);
    volcan(t); torres(nm, t);
    ["biblioteca", "templo", "gremio"].forEach(k => edificio(k, niv[k] || 0, t));
    aldeanos(t, Math.min(8, ORDEN.reduce((a, k) => a + (niv[k] || 0), 0)));
    ["herreria", "taberna"].forEach(k => edificio(k, niv[k] || 0, t));
    plaza(t);
    edificio("mercado", niv.mercado || 0, t);
    humos.forEach(([x, y, k]) => { for (let m = 0; m < 4; m++) { const f = ((t / 2600) + m / 4 + k * 0.13) % 1; px(x + Math.sin(f * 5 + k) * 2 + f * 4, y - f * 14, 2, 2, `rgba(190,180,190,${0.55 * (1 - f)})`); } });
    /* destellos sobre lo que se acaba de construir */
    if (recien && SITIO[recien.k]) {
      const e = (performance.now() - recien.t) / 1600, S = SITIO[recien.k];
      if (e < 1) for (let m = 0; m < 10; m++) { const a = m * 0.63 + e * 4, r = 6 + e * 18; px(S.cx + Math.cos(a) * r, S.y - 12 + Math.sin(a) * r * 0.6, 1, 1, m % 2 ? "#fff0a0" : "#ffffff"); }
      else recien = null;
    }
    if (elegido && SITIO[elegido]) { const S = SITIO[elegido], b = Math.floor(t / 300) % 2; const yy = S.y - (elegido === "mercado" ? [10, 22, 22, 36] : [14, 21, 28, 38])[niv[elegido] || 0] - 5 - b; px(S.cx - 1, yy, 3, 2, "#ffd36a"); px(S.cx, yy + 2, 1, 2, "#ffd36a"); }
    raf = requestAnimationFrame(dibujar);
  }
  /* Tras pintar el modal: arranca el dibujo y deja tocar los edificios del lienzo. */
  function pintar(raiz) {
    const cv = raiz && raiz.querySelector(".pueblo-lienzo");
    if (!cv) return;
    lienzo = cv; ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(dibujar);
    cv.addEventListener("click", ev => {
      const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width, y = (ev.clientY - r.top) * H / r.height;
      let k = null;
      if (y < 60) k = "muralla";
      else for (const [kk, S] of Object.entries(SITIO)) if (Math.abs(x - S.cx) <= S.w / 2 + 2 && y <= S.y + 2 && y >= S.y - 34) k = kk;
      if (!k) return;
      elegido = k;
      const el = raiz.querySelector(`[data-edif="${k}"]`);
      raiz.querySelectorAll(".edif.sel").forEach(e => e.classList.remove("sel"));
      if (el) { el.classList.add("sel"); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    });
  }

  /* Selección de personajes: qué os da el pueblo (en línea, el del anfitrión). */
  function pintarSeleccion(manda, presHost) {
    const ref = document.getElementById("sel-dif-desc");
    if (!ref || !A) return;
    let el = document.getElementById("sel-pueblo");
    if (!el) { el = document.createElement("p"); el.id = "sel-pueblo"; el.className = "sel-pueblo"; ref.insertAdjacentElement("afterend", el); }
    const txt = manda ? resumen() : (presHost && typeof presHost.pueblo === "string" ? presHost.pueblo : "");
    el.innerHTML = txt ? `<b>Villabruma${manda ? "" : " del anfitrión"}:</b> ${A.esc(txt)}` : `<b>Villabruma</b> sigue en ruinas. ${manda ? "Reconstrúyela con el oro de vuestras aventuras." : ""}`;
  }

  /* Clics de la pantalla del pueblo. */
  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest("[data-pueblo]");
    if (!b || b.disabled) return;
    if (b.dataset.pueblo === "construir") construir(b.dataset.k);
  });

  return { EDIFICIOS, ORDEN, conectar, ventajas, resumen, alEmpezar, alEmpezarActo, alElegirNodo, escena, aplicarFx, pasivas, salvar, multPrecio, articulosExtra,
    extraContratos, multOroContrato, pxContrato, extraCompanero, alTerminar, alRecibir, htmlFin, botonInicio, html, pintar, pintarSeleccion,
    htmlFicha: (p, e) => (MH ? MH.htmlFicha(p, e) : ""), lineaTaberna: S => (LG ? LG.lineaTaberna(S) : "") };
})();
