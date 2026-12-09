/* Dados y Mazmorras · mecánicas de profundidad. Se carga antes de juego.js, que la llama desde unos pocos
   ganchos marcados con [MECÁNICAS] y le da acceso a su estado con MECANICAS.conectar(api).

   1. Elementos y reacciones: cada golpe lleva un elemento (fuego, hielo, rayo, luz, veneno, sombra, sonido,
      armas…). Si el enemigo ya tiene un estado concreto, el elemento adecuado provoca una REACCIÓN
      (congelado + armas = Añicos, veneno + fuego = Estallido tóxico, maldito + luz = Purificación…).
      Cada monstruo es débil o resistente a ciertos elementos: se descubren golpeando y quedan
      apuntadas en el bestiario de este móvil para siempre. La lluvia y la tormenta empapan el combate.
   2. Combos con nombre y vínculos: cuando un héroe remata la marca que dejó otro, el combo lleva el nombre
      de la pareja (según sus clases) y estrecha su vínculo. Los vínculos suben de nivel y dan pasivas:
      combos más fuertes, furia vengadora si cae el compañero y, al máximo, salvarle de caer una vez.
   3. Campamento: al acampar se elige qué hacer junto al fuego (charlar entre dos héroes, cocinar,
      entrenar, montar guardia o mezclar consumibles con alquimia).
   4. Contratos del gremio: algunos combates (todas las élites) traen un reto opcional con premio.
   5. Grados de leyenda: tras ganar una aventura se desbloquean 10 grados con modificadores acumulativos,
      más runas y más puntuación.

   El estado vive en S (JSON plano, se sincroniza en línea) y todo lo que tira dados corre en el anfitrión.
   Campos nuevos de S (todos opcionales, las partidas viejas cargan sin ellos):
     S.mec      contadores de la partida      S.vinculos { "0-1": puntos }      S.leyenda  grado elegido
     S.combate.contrato / .clima / .mecR / .mecD / .mecObj / .mecV / .mecSalv
   En el móvil (localStorage dym-meta): meta.bestiario { clave: { d: [...], r: [...] } } y meta.leyenda. */
const MECANICAS = (() => {
  "use strict";
  let A = null;
  const S_ = () => (A ? A.S() : null);
  const azar = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- 1. Elementos ---------- */
  const ELEM = {
    fisico: { nombre: "Armas", con: "a las armas", color: "#e8dcc4" },
    fuego: { nombre: "Fuego", con: "al fuego", color: "#ff8a3d" },
    hielo: { nombre: "Hielo", con: "al hielo", color: "#7fd8ff" },
    rayo: { nombre: "Rayo", con: "al rayo", color: "#ffe066" },
    luz: { nombre: "Luz", con: "a la luz", color: "#ffd76a" },
    veneno: { nombre: "Veneno", con: "al veneno", color: "#7bdc5a" },
    sombra: { nombre: "Sombra", con: "a la sombra", color: "#c27bff" },
    onda: { nombre: "Sonido", con: "al sonido", color: "#8fd3ff" },
    arcano: { nombre: "Arcano", con: "a lo arcano", color: "#b9a0ff" }
  };
  /* Habilidades de las especializaciones que juego.js no conoce como elementales. */
  const ELEM_EXTRA = { saetaIgnea: "fuego", infierno: "fuego", latigo: "fuego", abismo: "sombra", toqueVacio: "sombra", devorarAlma: "sombra",
    trueno: "rayo", iraCielos: "rayo", rayoAlba: "luz", amanecer: "luz", castigo: "luz", juramento: "luz", pesadilla: "sombra", espejo: "onda",
    cancionAcero: "onda", saga: "onda", ralentizar: "hielo", paradoja: "arcano", medianoche: "sombra", muerteSilenciosa: "sombra", veneno: "veneno", plaga: "veneno" };
  const ELEM_OBJETO = { fuego: "fuego", escarcha: "hielo", relampago: "rayo", agua: "luz", acido: "veneno" };
  /* Debilidades (×1,5, anulan la resistencia por tipo) y resistencias (×0,5) de cada monstruo. */
  const ELEM_ENEMIGO = {
    rata: { d: ["fuego"], r: [] }, goblin: { d: ["onda", "fuego"], r: [] }, osolechuza: { d: ["fuego"], r: ["hielo"] },
    trol: { d: ["fuego"], r: ["veneno"] }, esqueleto: { d: ["luz", "fisico"], r: ["veneno", "hielo"] }, mimico: { d: ["rayo"], r: ["veneno"] },
    liche: { d: ["luz", "fuego"], r: ["hielo", "sombra", "veneno"] }, cubo: { d: ["rayo", "fuego"], r: ["veneno"] }, golem: { d: ["rayo"], r: ["veneno", "fuego"] },
    lobo: { d: ["fuego"], r: ["hielo"] }, armadura: { d: ["rayo"], r: ["veneno", "sombra"] }, vampiro: { d: ["luz", "fuego"], r: ["sombra", "veneno"] },
    kobold: { d: ["onda", "fuego"], r: [] }, elemental: { d: ["hielo"], r: ["fuego", "veneno"] }, diablillo: { d: ["hielo", "luz"], r: ["fuego"] },
    arana: { d: ["fuego"], r: ["veneno"] }, sombra: { d: ["luz"], r: ["sombra", "hielo"] }, devorador: { d: ["luz", "onda"], r: ["sombra"] },
    dragon: { d: ["hielo"], r: ["fuego"] }
  };
  /* Golpe en curso: juego.js marca el elemento justo antes de dañar y lo limpia al acabar la acción. */
  const golpe = { elem: null, reac: {} };
  let enReaccion = false;
  function elementoHab(p, id, h) {
    if (!h || h.efecto !== "dano") return null;
    if (ELEM_EXTRA[id]) return ELEM_EXTRA[id];
    if (h.tipo === "fisica") return "fisico";
    return (A && A.elemDe && A.elemDe(p, id, h)) || (h.tipo === "sagrada" ? "luz" : "arcano");
  }
  const elementoTipo = t => (t === "fisica" ? "fisico" : t === "sagrada" ? "luz" : t === "arcana" ? "arcano" : null);
  function marcarGolpe(elem, id) {
    golpe.elem = elem ? (ELEM_EXTRA[id] && elem !== "fisico" ? ELEM_EXTRA[id] : elem) : null;
    if (!elem) golpe.reac = {};
  }
  const mojado = c => !!c && (c.clima === "lluvia" || c.clima === "tormenta");
  /* Conocimiento del bestiario en este móvil. */
  function saber(clave) {
    const m = A ? A.meta() : {}, b = (m.bestiario || {})[clave] || {};
    return { d: b.d || [], r: b.r || [] };
  }
  function descubrir(clave, e, tipo) {
    const S = S_();
    if (!S) return;
    S.mec = S.mec || {};
    S.mec.vistos = S.mec.vistos || [];
    const k = `${clave}:${tipo}:${e}`;
    if (S.mec.vistos.includes(k)) return;
    S.mec.vistos.push(k);
    A.fx({ tipo: "mec-descubre", clave, e, t: tipo });
  }
  function multElemental(r, k, clase, porHeroe, mult) {
    const S = S_(), c = S && S.combate;
    if (!c || porHeroe < 0) return { mult, nota: "" };
    if (r.debil === clase) c.mecD = (c.mecD || 0) + 1;
    const e = golpe.elem;
    if (!e || enReaccion) return { mult, nota: "" };
    const T = ELEM_ENEMIGO[r.clave] || { d: [], r: [] };
    let m = mult, nota = "";
    if (T.d.includes(e)) {
      if (m < 1) m = 1;
      m *= 1.5; nota = ` (¡débil ${ELEM[e].con}!)`;
      if (r.debil !== clase) c.mecD = (c.mecD || 0) + 1;
      descubrir(r.clave, e, "d");
    } else if (T.r.includes(e)) { m *= 0.5; nota = ` (resiste: ${ELEM[e].nombre.toLowerCase()})`; descubrir(r.clave, e, "r"); }
    if (mojado(c)) { if (e === "rayo") { m *= 1.3; nota += " (¡empapado!)"; } if (e === "fuego") m *= 0.75; }
    return { mult: Math.min(3, m), nota };
  }

  /* Reacciones: estado que ya tiene el enemigo + elemento del golpe. */
  const REACCIONES = [
    { id: "anicos", nombre: "¡Añicos!", desc: "Congelado + armas, rayo o sonido: el hielo estalla", color: "#bfefff",
      si: (est, e) => !!est.congelado && ["fisico", "rayo", "onda"].includes(e),
      haz: (k, r, a, h) => { delete r.est.congelado; return h.danar(k, A.tirar(2, 8, 2 + 2 * a), "fisica", A.RP.mar); } },
    { id: "vapor", nombre: "¡Vapor!", desc: "Quemadura + hielo: una nube que ciega a todos", color: "#e9f2ff",
      si: (est, e) => !!est.quemadura && e === "hielo",
      haz: (k, r, a, h) => { delete r.est.quemadura; return h.todos(j => { const rr = h.c.rivales[j]; const t = h.danar(j, A.tirar(1, 6, a), "arcana", A.RP.mar); if (rr.hp > 0) A.ponerEstado(rr, "ciego", 2, false, "e" + j); return t; }); } },
    { id: "toxico", nombre: "¡Estallido tóxico!", desc: "Veneno + fuego: revienta contra todos", color: "#9be35a",
      si: (est, e) => !!est.veneno && e === "fuego",
      haz: (k, r, a, h) => { delete r.est.veneno; A.fx({ tipo: "destello", color: "rgba(140,220,90,0.35)" }); return h.todos(j => h.danar(j, A.tirar(2, 6, a), "arcana", A.RP.hoja)); } },
    { id: "sobrecarga", nombre: "¡Sobrecarga!", desc: "Paralizado o empapado + rayo o magia arcana: la descarga salta", color: "#ffe066",
      si: (est, e, c) => (e === "rayo" || e === "arcano") && (!!est.paralisis || mojado(c)),
      haz: (k, r, a, h) => {
        const partes = [h.danar(k, A.tirar(1, 6, a), "arcana", A.RP.mar)];
        h.c.rivales.forEach((rr, j) => { if (j !== k && rr.hp > 0) { A.fx({ tipo: "proyectil", actor: "e" + k, objetivo: "e" + j, forma: "luz", elem: "rayo" }); partes.push(h.danar(j, A.tirar(1, 8, a), "arcana", A.RP.mar)); } });
        if (r.hp > 0 && mojado(h.c) && !r.est.paralisis && Math.random() < 0.5) A.ponerEstado(r, "paralisis", 1, false, "e" + k);
        return partes.join(" · ");
      } },
    { id: "purificacion", nombre: "¡Purificación!", desc: "Maldito + luz: la maldición arde", color: "#fff1b0",
      si: (est, e) => !!est.maldito && e === "luz",
      haz: (k, r, a, h) => { delete r.est.maldito; return A.danarRival(k, A.tirar(2, 8, 2 * a), "sagrada", false, r.nomuerto ? 2 : 1, A.RP.bronce, -1); } },
    { id: "terror", nombre: "¡Terror!", desc: "Cegado o debilitado + sombra o sonido: puede quedarse paralizado de miedo", color: "#c9a0ff",
      si: (est, e) => (!!est.ciego || !!est.debil) && (e === "sombra" || e === "onda"),
      haz: (k, r, a, h) => { delete r.est.ciego; delete r.est.debil; const t = h.danar(k, A.tirar(1, 6, a), "arcana", A.RP.magia); if (r.hp > 0 && Math.random() < 0.5) A.ponerEstado(r, "paralisis", 1, false, "e" + k); return t; } }
  ];
  function reaccionPosible(r, e, c) { return e && r && r.est ? REACCIONES.find(R => R.si(r.est, e, c)) : null; }
  function reaccion(k, porHeroe) {
    const S = S_(), c = S && S.combate;
    if (!c || enReaccion || porHeroe < 0 || !golpe.elem || golpe.reac[k]) return "";
    const r = c.rivales[k];
    const R = reaccionPosible(r, golpe.elem, c);
    if (!R) return "";
    golpe.reac[k] = true;
    enReaccion = true;
    const a = Math.max(0, S.acto);
    const h = {
      c,
      danar: (j, n, clase, rampa) => { const rr = c.rivales[j]; if (!rr || rr.hp <= 0) return ""; A.fx({ tipo: "magia", objetivo: "e" + j, rampa }); return A.danarRival(j, Math.max(1, n), clase, false, 1, rampa, -1); },
      todos: f => c.rivales.map((rr, j) => (rr.hp > 0 ? f(j) : "")).filter(Boolean).join(" · ")
    };
    let txt = "";
    try {
      A.fx({ tipo: "numero", objetivo: "e" + k, texto: R.nombre.toUpperCase(), color: R.color, grande: true, fila: 2 });
      A.fx({ tipo: "anuncio", texto: R.nombre, sub: R.desc, tono: "turno" });
      txt = R.haz(k, r, a, h);
    } finally { enReaccion = false; }
    c.mecR = (c.mecR || 0) + 1;
    S.mec = S.mec || {};
    S.mec.reacciones = S.mec.reacciones || {};
    S.mec.reacciones[R.id] = (S.mec.reacciones[R.id] || 0) + 1;
    if (c.mecR >= 3) A.fx({ tipo: "logro", id: "reacciones" });
    A.log(`Reacción ${R.nombre.replace(/[¡!]/g, "")}: ${R.desc.toLowerCase()} → ${txt || "sin efecto"}`, "nivel");
    return ` · ${R.nombre.replace(/[¡!]/g, "").toUpperCase()}${txt ? ` (${txt})` : ""}`;
  }

  /* ---------- 2. Combos con nombre y vínculos ---------- */
  const ETQ = { guerrero: "marcial", barbaro: "marcial", picaro: "sigilo", explorador: "sigilo", mago: "arcano", brujo: "arcano", clerigo: "divino", bardo: "arte" };
  const COMBOS = {
    "marcial+marcial": "Yunque y martillo", "marcial+sigilo": "Golpe por la espalda", "arcano+marcial": "Acero encantado", "divino+marcial": "Cruzada",
    "arte+marcial": "Grito de guerra", "sigilo+sigilo": "Fuego cruzado", "arcano+sigilo": "Sombra y chispa", "divino+sigilo": "Castigo certero",
    "arte+sigilo": "Finta y estocada", "arcano+arcano": "Resonancia arcana", "arcano+divino": "Crepúsculo", "arcano+arte": "Contrapunto",
    "divino+divino": "Doble plegaria", "arte+divino": "Himno y fe", "arte+arte": "Dueto"
  };
  const NIVELES_V = [0, 3, 8, 14];
  const NOMBRE_V = ["Conocidos", "Camaradas", "Hermanos de armas", "Inseparables"];
  const DESC_V = ["", "Sus combos hacen ×1,75 en vez de ×1,5.", "Si uno cae, el otro entra en furia vengadora (inspirado).", "Una vez por combate, uno evita que el otro caiga."];
  const claveV = (a, b) => `${Math.min(a, b)}-${Math.max(a, b)}`;
  const puntosV = (S, a, b) => ((S && S.vinculos) || {})[claveV(a, b)] || 0;
  const nivelDe = pts => (pts >= NIVELES_V[3] ? 3 : pts >= NIVELES_V[2] ? 2 : pts >= NIVELES_V[1] ? 1 : 0);
  const nivelV = (S, a, b) => nivelDe(puntosV(S, a, b));
  function sumarVinculo(a, b, n) {
    const S = S_();
    if (!S || a === b || !S.players[a] || !S.players[b]) return;
    S.vinculos = S.vinculos || {};
    const k = claveV(a, b), antes = nivelDe(S.vinculos[k] || 0);
    S.vinculos[k] = Math.min(NIVELES_V[3] + 6, (S.vinculos[k] || 0) + n);
    const ahora = nivelDe(S.vinculos[k]);
    if (ahora > antes) {
      const pa = S.players[a], pb = S.players[b];
      S.mec = S.mec || {}; S.mec.vinculosNivel = (S.mec.vinculosNivel || 0) + 1;
      A.log(`Vínculo · ${pa.nombre} y ${pb.nombre} ahora son ${NOMBRE_V[ahora].toLowerCase()}: ${DESC_V[ahora]}`, "nivel");
      A.fx({ tipo: "nivel", texto: `¡${NOMBRE_V[ahora]}!`, sub: `${pa.nombre} y ${pb.nombre} · ${DESC_V[ahora]}` });
      if (ahora >= 3) A.fx({ tipo: "logro", id: "inseparables" });
    }
  }
  function nombreCombo(pa, pb) { return COMBOS[[ETQ[pa.clase] || "marcial", ETQ[pb.clase] || "marcial"].sort().join("+")] || "Combo"; }
  /* Devuelve el multiplicador del combo (1,5 de base) y lo anuncia con el nombre de la pareja. */
  function combo(a, b) {
    const S = S_(), c = S && S.combate, pa = S && S.players[a], pb = S && S.players[b];
    if (!c || !pa || !pb) return 1.5;
    const nv = nivelV(S, a, b), nombre = nombreCombo(pa, pb);
    A.fx({ tipo: "anuncio", texto: `¡${nombre}!`, sub: `Combo de ${pa.nombre} y ${pb.nombre}${nv ? ` · ${NOMBRE_V[nv].toLowerCase()}` : ""}`, tono: "turno" });
    c.mecV = c.mecV || {};
    const k = claveV(a, b);
    if ((c.mecV[k] || 0) < 2) { c.mecV[k] = (c.mecV[k] || 0) + 1; sumarVinculo(a, b, 1); }
    S.mec = S.mec || {}; S.mec.combos = (S.mec.combos || 0) + 1;
    return 1.5 + (nv >= 1 ? 0.25 : 0) + (nv >= 3 ? 0.1 : 0);
  }
  /* Inseparables: una vez por combate, el compañero evita la caída. */
  function salvarHeroe(i) {
    const S = S_(), c = S && S.combate, p = S && S.players[i];
    if (!c || !p) return "";
    c.mecSalv = c.mecSalv || [];
    const j = S.players.findIndex((q, k) => k !== i && q.alma > 0 && nivelV(S, i, k) >= 3 && !c.mecSalv.includes(claveV(i, k)));
    if (j < 0) return "";
    c.mecSalv.push(claveV(i, j));
    p.alma = 1;
    S.mec = S.mec || {}; S.mec.salvados = (S.mec.salvados || 0) + 1;
    A.fx({ tipo: "numero", objetivo: "h" + i, texto: "¡AGUANTA!", color: "#ffd76a", grande: true, fila: 2 });
    A.fx({ tipo: "anuncio", texto: "¡No te rindas!", sub: `${S.players[j].nombre} sostiene a ${p.nombre}`, tono: "cura" });
    return `. ¡${S.players[j].nombre} grita su nombre y ${p.nombre} sigue en pie con 1 PG!`;
  }
  /* Hermanos de armas: si uno cae, el otro se inspira. */
  function alCaer(i) {
    const S = S_(), p = S && S.players[i];
    if (!S || !S.combate || !p) return;
    S.players.forEach((q, k) => {
      if (k === i || q.alma <= 0 || nivelV(S, i, k) < 2) return;
      q.est = q.est || {}; q.est.inspirado = Math.max(q.est.inspirado || 0, 3);
      A.fx({ tipo: "numero", objetivo: "h" + k, texto: `¡POR ${p.nombre.toUpperCase()}!`, color: "#ff9f5a", fila: 2 });
      A.log(`${q.nombre} ve caer a ${p.nombre} y entra en furia vengadora: inspirado.`, "nivel");
    });
  }
  function htmlVinculos(i) {
    const S = S_();
    if (!S || S.players.length < 2) return "";
    const filas = S.players.map((q, k) => {
      if (k === i) return "";
      const pts = puntosV(S, i, k), nv = nivelDe(pts), sig = NIVELES_V[nv + 1];
      return `<li class="vinculo v${nv}"><b>${A.esc(q.nombre)}</b> <span>${NOMBRE_V[nv]}${sig !== undefined ? ` · ${pts}/${sig}` : " · máximo"}</span>${nv ? `<small>${DESC_V[nv]}</small>` : ""}</li>`;
    }).join("");
    return `<h3>Vínculos</h3><ul class="vinculos">${filas}</ul>`;
  }

  /* ---------- 3. Campamento ---------- */
  const CONFIDENCIAS = {
    guerrero: ["«Juré proteger a los míos. Supongo que ahora tú eres de los míos.»", "«Mi primer escudo lo hizo mi padre. Se partió en mi primera batalla. Él no volvió de la suya.»"],
    barbaro: ["«En mi tribu se canta a los que caen. Yo no quiero que nadie te cante todavía.»", "«Echo de menos la nieve. Aquí todo huele a barro y a miedo.»"],
    picaro: ["«No siempre robé por necesidad. Pero contigo no me hace falta mentir.»", "«Si algún día desaparezco, mira en la taberna más cercana. O en la cárcel.»"],
    explorador: ["«Los árboles hablan, si sabes escuchar. Esta noche dicen que estamos a salvo.»", "«Me perdí una vez, de niño, tres días en el bosque. Desde entonces el bosque es mi casa.»"],
    mago: ["«Pasé veinte años entre libros. Ninguno decía lo que se siente al tener amigos.»", "«Mi maestro decía que la magia es una pregunta. Aún no sé cuál.»"],
    brujo: ["«Mi patrón me susurra cosas por la noche. Contigo cerca, susurra menos.»", "«Firmé el pacto por desesperación. No me arrepiento de haberte conocido gracias a él.»"],
    clerigo: ["«Solara no siempre contesta. Pero esta noche te ha puesto a mi lado, y eso ya es una respuesta.»", "«Rezo por los que perdimos. Y por ti, aunque no me lo pidas.»"],
    bardo: ["«Estoy escribiendo una canción sobre nosotros. De momento rima “valiente” con “imprudente”.»", "«Las mejores historias se cuentan junto al fuego. Esta es la mía.»"]
  };
  const RESPUESTAS = ["le escucha en silencio y le pasa la cantimplora.", "se ríe por primera vez en días.", "le cuenta algo que nunca había contado a nadie.", "promete cubrirle las espaldas pase lo que pase.", "le enseña un truco de su tierra.", "se queda despierto con él hasta que se apaga el fuego."];
  const RECETAS = [
    { id: "superior", de: ["pocion", "pocion"], txt: "Dos pociones hervidas a fuego lento: una poción superior." },
    { id: "relampago", de: ["fuego", "escarcha"], txt: "Fuego y escarcha en el mismo frasco: una tormenta embotellada." },
    { id: "elixir", de: ["remedio", "pocion"], txt: "Hierbas y poción, bien removidas: un elixir de maná." },
    { id: "campanilla", de: ["agua", "agua"], txt: "El agua bendita, fundida en bronce: una campanilla de resurrección." },
    { id: "humo", de: ["acido", "sueno"], txt: "Ácido y polvo de sueño: una bomba de humo." }
  ];
  const recetasPosibles = S => RECETAS.filter(R => A.OBJETOS[R.id] && R.de.every(id => (S.zurron[id] || 0) >= R.de.filter(x => x === id).length));
  function dialogo(S, a, b) {
    const pa = S.players[a], pb = S.players[b], l = azar(CONFIDENCIAS[pa.clase] || CONFIDENCIAS.guerrero);
    return `${l} ${pb.nombre} ${azar(RESPUESTAS)}`;
  }
  /* Tras acampar: escena con decisiones. Devuelve true si la ha puesto. */
  function escenaCampamento() {
    const S = S_();
    if (!S || !S.mapa) return false;
    const a = Math.max(0, S.acto), n = S.players.length, ops = [];
    if (n >= 2) {
      const pares = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (puntosV(S, i, j) < NIVELES_V[3]) pares.push([i, j, puntosV(S, i, j) + Math.random() * 4]);
      pares.sort((x, y) => x[2] - y[2]).slice(0, n >= 3 ? 2 : 1).forEach(([i, j]) => {
        const nv = nivelV(S, i, j);
        ops.push({ txt: `Charlar junto al fuego: ${S.players[i].nombre} y ${S.players[j].nombre}`, etiqueta: `Vínculo · ${NOMBRE_V[nv]}`, stat: null,
          ok: { t: dialogo(S, i, j), fx: { vinculo: claveV(i, j) } } });
      });
    }
    const R = recetasPosibles(S)[0];
    if (R) ops.push({ txt: `Alquimia: ${R.de.map(id => A.OBJETOS[id].nombre).join(" + ")} → ${A.OBJETOS[R.id].nombre}`, etiqueta: "Mezclar", stat: null, ok: { t: R.txt, fx: { receta: R.id } } });
    const extra = [
      (S.zurron.racion || 0) >= 1 && { txt: "Cocinar un guiso caliente (−1 ración)", etiqueta: "+25 % PG y quita males", stat: null, ok: { t: "El guiso huele a casa. Repetís dos veces.", fx: { guiso: 1 } } },
      { txt: "Entrenar hasta tarde", etiqueta: `+${3 + 2 * a} PX`, stat: null, ok: { t: "Golpe, giro, golpe. Mañana os dolerán los brazos, pero habréis aprendido.", fx: { xp: 3 + 2 * a } } },
      (n >= 2 || S.mascota) && { txt: "Montar guardia y planear la próxima pelea", etiqueta: "Energía de equipo +35", stat: null, ok: { t: "Dibujáis el plan en la tierra con un palo. La próxima vez, nadie os pillará desprevenidos.", fx: { guardia: 35 } } }
    ].filter(Boolean).sort(() => Math.random() - 0.5);
    while (ops.length < 3 && extra.length) ops.push(extra.shift());
    if (ops.length < 4 && extra.length && Math.random() < 0.5) ops.push(extra.shift());
    if (!ops.length) return false;
    S.modo = "escena"; S.fase = "elegir"; S.resultado = null; S.botin = []; S.siguiente = [];
    S.esc = { tipo: "prueba", campamento: true, fondo: A.fondoActual(), titulo: "Junto al fuego", texto: "La lumbre crepita y la noche es larga. Antes de dormir, ¿qué hacéis?", opciones: ops };
    S.mec = S.mec || {}; S.mec.campamentos = (S.mec.campamentos || 0) + 1;
    return true;
  }
  /* Efectos nuevos de las opciones de sucesos (aplicarFx de juego.js). */
  function aplicarFx(f, actor, out) {
    const S = S_();
    if (!S || !f) return;
    if (f.vinculo) {
      const [a, b] = String(f.vinculo).split("-").map(Number);
      if (S.players[a] && S.players[b]) { sumarVinculo(a, b, 3); out.push(`Vínculo ${S.players[a].nombre} y ${S.players[b].nombre} +3`); }
    }
    if (f.receta) {
      const R = RECETAS.find(x => x.id === f.receta);
      if (R && R.de.every(id => (S.zurron[id] || 0) >= R.de.filter(x => x === id).length)) {
        R.de.forEach(id => { S.zurron[id]--; });
        S.zurron[R.id] = (S.zurron[R.id] || 0) + 1;
        S.mec = S.mec || {}; S.mec.recetas = (S.mec.recetas || 0) + 1;
        out.push(`+1 ${A.OBJETOS[R.id].nombre}`);
      } else out.push("Faltan ingredientes");
    }
    if (f.guiso) {
      S.zurron.racion = Math.max(0, (S.zurron.racion || 0) - 1);
      S.players.forEach(p => { if (p.alma > 0) { A.curar(p, Math.ceil(A.maxAlma(p) * 0.25)); p.est = {}; } });
      out.push("−1 ración", "+25 % PG al grupo");
    }
    if (f.guardia) { S.equipoGuardado = Math.min(100, (S.equipoGuardado || 0) + f.guardia); out.push(`Energía de equipo +${f.guardia}`); }
  }

  /* ---------- 4. Contratos del gremio ---------- */
  const CONTRATOS = {
    rapido: { txt: "Ganad en 3 rondas o menos", vale: () => true, prog: c => (c.ronda > 3 ? "fallo" : `ronda ${c.ronda}/3`), ok: c => c.ronda <= 3 },
    combos: { txt: "Haced 2 combos", vale: S => S.players.length >= 2, prog: c => `${Math.min(2, c.combos || 0)}/2`, ok: c => (c.combos || 0) >= 2 },
    reaccion: { txt: "Provocad una reacción elemental", vale: () => true, prog: c => `${Math.min(1, c.mecR || 0)}/1`, ok: c => (c.mecR || 0) >= 1 },
    debil: { txt: "Golpead 2 veces un punto débil", vale: () => true, prog: c => `${Math.min(2, c.mecD || 0)}/2`, ok: c => (c.mecD || 0) >= 2 },
    perfectos: { txt: "Conseguid 2 golpes perfectos", vale: () => true, prog: c => `${Math.min(2, c.perfectos || 0)}/2`, ok: c => (c.perfectos || 0) >= 2 },
    sinobjetos: { txt: "No uséis objetos", vale: () => true, prog: (c, S) => (objetosCombate(S) < (c.mecObj || 0) ? "fallo" : "en curso"), ok: (c, S) => objetosCombate(S) >= (c.mecObj || 0) },
    intactos: { txt: "Que no caiga nadie", vale: S => S.players.length >= 2, prog: c => (c.caidos ? "fallo" : "en curso"), ok: c => !c.caidos }
  };
  const objetosCombate = S => (A.USO_COMBATE || []).reduce((t, k) => t + (S.zurron[k] || 0), 0);
  function iniciarCombate(c, sc) {
    const S = S_();
    if (!S || !c) return;
    c.mecR = 0; c.mecD = 0; c.mecObj = objetosCombate(S);
    golpe.elem = null; golpe.reac = {};
    const n = A.nodoActual();
    if (n && (n.clima === "lluvia" || n.clima === "tormenta") && !sc.esJefe) {
      c.clima = n.clima;
      A.log(`${n.clima === "lluvia" ? "La lluvia" : "La tormenta"} lo empapa todo: el rayo hace más daño y salta solo; el fuego flojea.`, "esc");
    }
    const VBp = typeof PUEBLO !== "undefined" ? PUEBLO : null; /* [VILLABRUMA] el gremio del pueblo trae más contratos */
    if (!sc.esJefe && (sc.esElite || Math.random() < 0.3 + (VBp ? VBp.extraContratos(S) : 0))) {
      const ks = Object.keys(CONTRATOS).filter(k => CONTRATOS[k].vale(S));
      const id = azar(ks);
      c.contrato = { id, elite: !!sc.esElite };
      S.mec = S.mec || {}; S.mec.contratosOfrecidos = (S.mec.contratosOfrecidos || 0) + 1;
      A.log(`Contrato del gremio: ${CONTRATOS[id].txt.toLowerCase()}. Premio: ${sc.esElite ? "una reliquia" : "botín raro"} y oro.`, "esc");
      A.fx({ tipo: "anuncio", texto: "Contrato del gremio", sub: CONTRATOS[id].txt, tono: "turno" });
    }
  }
  function progresoContrato(c, S) {
    const C = c.contrato && CONTRATOS[c.contrato.id];
    if (!C) return null;
    const p = C.prog(c, S);
    return { txt: C.txt, prog: p, estado: p === "fallo" ? "fallo" : C.ok(c, S) && p !== "en curso" ? "ok" : "curso" };
  }
  /* Al ganar: premio del contrato. Devuelve líneas para el resumen. */
  function alVencer(c) {
    const S = S_(), out = [];
    if (!S || !c || !c.contrato) return out;
    const C = CONTRATOS[c.contrato.id];
    if (!C || !C.ok(c, S)) { out.push("Contrato fallido"); A.log(`Contrato fallido: ${C ? C.txt.toLowerCase() : ""}.`, "ko"); return out; }
    const a = Math.max(0, S.acto);
    out.push("¡Contrato cumplido!");
    const VBp = typeof PUEBLO !== "undefined" ? PUEBLO : null; /* [VILLABRUMA] gremio II: el doble de oro; III: +5 PX */
    out.push(...A.aplicarFx({ oro: (8 + 4 * a) * (VBp ? VBp.multOroContrato(S) : 1), xp: VBp ? VBp.pxContrato(S) : 0 }));
    if (c.contrato.elite) {
      const libres = Object.keys(A.RELIQUIAS).filter(k => !(S.reliquias || []).includes(k) && !A.RELIQUIAS[k].maldita && A.rareza(k) !== "legendario");
      if (libres.length) A.ganarReliquia(azar(libres), out); else S.botin.push(A.sacarBotin(true));
      A.fx({ tipo: "runas", n: 1 }); out.push("+1 runa");
    } else S.botin.push(A.sacarBotin(true));
    S.mec = S.mec || {}; S.mec.contratos = (S.mec.contratos || 0) + 1;
    if (S.mec.contratos >= 5) A.fx({ tipo: "logro", id: "contratista" });
    A.log(`¡Contrato cumplido! ${C.txt}.`, "nivel");
    A.fx({ tipo: "anuncio", texto: "¡Contrato cumplido!", sub: C.txt, tono: "turno" });
    return out;
  }

  /* ---------- 5. Grados de leyenda ---------- */
  const LEYENDA = [
    null,
    { nombre: "Bestias curtidas", desc: "Los enemigos tienen un 10 % más de vida." },
    { nombre: "Élites temibles", desc: "Las élites llevan dos modificadores." },
    { nombre: "Zurrón ligero", desc: "Empezáis con una poción menos." },
    { nombre: "Mercaderes avaros", desc: "Las tiendas cobran un 15 % más." },
    { nombre: "Jefes colosales", desc: "Los jefes tienen un 15 % más de vida." },
    { nombre: "Noches frías", desc: "Acampar cura el 25 % en vez del 40 %." },
    { nombre: "Garras afiladas", desc: "Los enemigos hacen 1 punto más de daño." },
    { nombre: "Manadas", desc: "Más esbirros acompañan a los enemigos." },
    { nombre: "Maldición antigua", desc: "Empezáis con una reliquia maldita." },
    { nombre: "Leyenda viva", desc: "Los jefes atacan una vez más por ronda." }
  ];
  const MAX_L = LEYENDA.length - 1;
  const L = () => { const S = S_(); return (S && S.leyenda) || 0; };
  const maxLeyenda = () => Math.min(MAX_L, (A ? A.meta().leyenda : 0) || 0);
  const ROM = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  function textoLeyenda(n) {
    if (!n) return maxLeyenda() ? " Leyenda: sin grado (pulsa para subir el reto)." : "";
    return ` Leyenda ${ROM[n]} (×${(1 + 0.1 * n).toFixed(1)} runas): ${LEYENDA.slice(1, n + 1).map(x => x.desc.replace(/\.$/, "").toLowerCase()).join("; ")}.`;
  }
  function htmlLeyenda(sel, manda) {
    const max = maxLeyenda(), n = Math.min(sel.leyenda || 0, Math.max(max, sel.leyenda || 0));
    if (!max && !n) return "";
    return `<button type="button" class="leyenda${n ? " sel" : ""}" data-ui="leyenda" ${manda ? "" : "disabled"} title="Grados de leyenda: más reto, más runas">Leyenda ${n ? ROM[n] : "—"}</button>`;
  }
  const ciclarLeyenda = actual => ((actual || 0) + 1) % (maxLeyenda() + 1);
  function iniciarPartida(nivel) {
    const S = S_();
    if (!S) return;
    S.mec = { vistos: [], reacciones: {}, combos: 0, contratos: 0, contratosOfrecidos: 0, campamentos: 0, recetas: 0, salvados: 0, vinculosNivel: 0 };
    S.vinculos = {};
    const n = Math.max(0, Math.min(maxLeyenda(), +nivel || 0));
    S.leyenda = n;
    if (!n) return;
    if (n >= 3) S.zurron.pocion = Math.max(0, (S.zurron.pocion || 0) - 1);
    if (n >= 9) { const m = Object.keys(A.RELIQUIAS).filter(k => A.RELIQUIAS[k].maldita && !(S.reliquias || []).includes(k)); if (m.length) A.ganarReliquia(azar(m)); }
    A.log(`Leyenda ${ROM[n]}: ${LEYENDA.slice(1, n + 1).map(x => x.nombre).join(", ")}.`, "esc");
  }
  function ajustarRival(r, o) {
    const n = L();
    if (!n || !r) return;
    let f = 1;
    if (n >= 1) f *= 1.1;
    if (n >= 5 && o.jefe) f *= 1.15;
    if (f !== 1) r.hp = r.hpMax = Math.max(4, Math.round(r.hpMax * f));
    if (n >= 7) r.danoExtra = (r.danoExtra || 0) + 1;
    if (n >= 10 && o.jefe) r.ataques++;
    if (n >= 2 && o.elite && !o.esbirro && r.mod && A.MODS_ELITE) {
      const ks = Object.keys(A.MODS_ELITE).filter(k => A.MODS_ELITE[k].nombre !== r.mod.nombre);
      const M = A.MODS_ELITE[azar(ks)];
      if (M) { M.aplica(r); r.mod = { nombre: `${r.mod.nombre} y ${M.nombre}`, desc: `${r.mod.desc} · ${M.desc.replace(/^./, x => x.toLowerCase())}` }; r.nombre = `${r.nombre} y ${M.nombre}`; }
    }
  }
  const curaAcampar = () => (L() >= 6 ? 0.25 : 0.4);
  const extraEsbirros = () => (L() >= 8 ? 0.2 : 0);
  const multPrecio = () => (L() >= 4 ? 1.15 : 1);
  const multRunas = () => 1 + 0.1 * L();
  const multPuntos = () => 1 + 0.15 * L();
  /* Al terminar la aventura (se llama tras guardar el registro). */
  function alTerminar(fin) {
    const S = S_();
    if (!S) return;
    const n = S.leyenda || 0;
    if (fin === "derrota") return;
    A.fx({ tipo: "mec-leyenda", n });
    if (n >= 1) A.fx({ tipo: "logro", id: "leyenda1" });
    if (n >= 5) A.fx({ tipo: "logro", id: "leyenda5" });
    if (n >= 10) A.fx({ tipo: "logro", id: "leyenda10" });
  }

  /* Efectos que cada móvil guarda para sí (descubrimientos y grados desbloqueados). Devuelve true si era suyo. */
  function efecto(e) {
    if (!A || !e || typeof e.tipo !== "string" || e.tipo.slice(0, 4) !== "mec-") return false;
    const m = A.meta();
    if (e.tipo === "mec-descubre" && ELEM[e.e]) {
      m.bestiario = m.bestiario || {};
      const b = m.bestiario[e.clave] = m.bestiario[e.clave] || { d: [], r: [] };
      const l = e.t === "r" ? (b.r = b.r || []) : (b.d = b.d || []);
      if (l.includes(e.e)) return true;
      l.push(e.e);
      A.guardarMeta(m);
      const nom = (A.ENEMIGOS[e.clave] || {}).nombre || e.clave;
      if (e.t === "d") A.anunciarLocal({ texto: "¡Debilidad descubierta!", sub: `${nom.split(",")[0]}: débil ${ELEM[e.e].con}`, tono: "turno" });
      const total = Object.values(m.bestiario).reduce((t, x) => t + (x.d || []).length, 0);
      if (total >= 12) A.ganarLogro("erudito");
    }
    if (e.tipo === "mec-leyenda") {
      const nuevo = Math.min(MAX_L, Math.max(m.leyenda || 0, (+e.n || 0) + 1));
      if (nuevo > (m.leyenda || 0)) { m.leyenda = nuevo; A.guardarMeta(m); setTimeout(() => A.festejar("¡Leyenda " + ROM[nuevo] + "!", "Nuevo grado desbloqueado: " + LEYENDA[nuevo].nombre, "logro"), 1600); }
    }
    return true;
  }

  /* ---------- Piezas de interfaz (mínimas; las clases están en el informe para estilo.css) ---------- */
  function chipsRival(r) {
    if (!r || !A) return [];
    const s = saber(r.clave), out = [];
    if (s.d.length) out.push(`<b class="elem-debil">Débil: ${s.d.map(e => ELEM[e].nombre).join(", ")}</b>`);
    if (s.r.length) out.push(`<span class="elem-resiste">Resiste: ${s.r.map(e => ELEM[e].nombre).join(", ")}</span>`);
    return out;
  }
  function htmlCombate(c) {
    const S = S_();
    if (!S || !c) return "";
    const pc = progresoContrato(c, S);
    const partes = [];
    if (pc) partes.push(`<p class="contrato ${pc.estado}"><b>Contrato:</b> ${pc.txt}${c.contrato.elite ? " · reliquia" : ""} <span>${pc.estado === "ok" ? "✓" : pc.estado === "fallo" ? "✗" : pc.prog}</span></p>`);
    if (c.clima) partes.push(`<p class="clima-combate">${c.clima === "lluvia" ? "Lluvia" : "Tormenta"}: rayo +30 % y salta solo · fuego −25 %</p>`);
    return partes.length ? `<div class="mec-combate">${partes.join("")}</div>` : "";
  }
  /* Eficacia de una habilidad contra el objetivo: reacción que provocaría o debilidad ya descubierta. */
  function eficacia(p, id, h, r) {
    const S = S_();
    if (!S || !S.combate || !h || h.efecto !== "dano" || !r) return null;
    const e = elementoHab(p, id, h);
    if (!e) return null;
    const R = reaccionPosible(r, e, S.combate);
    if (R) return { ef: "reac", txt: R.nombre };
    const s = saber(r.clave);
    if (s.d.includes(e)) return { ef: "alto", txt: `¡Débil ${ELEM[e].con}!` };
    if (s.r.includes(e)) return { ef: "bajo", txt: `Resiste ${ELEM[e].nombre.toLowerCase()}` };
    return null;
  }
  function htmlBestia(clave) {
    const T = ELEM_ENEMIGO[clave];
    if (!T) return "";
    const s = saber(clave), faltaD = T.d.filter(e => !s.d.includes(e)).length, faltaR = T.r.filter(e => !s.r.includes(e)).length;
    const lista = (l, falta) => l.map(e => ELEM[e].nombre).concat(falta ? [`? ×${falta}`] : []).join(", ") || "—";
    return `<p class="elementos"><b>Débil:</b> ${lista(s.d, faltaD)} · <b>Resiste:</b> ${lista(s.r, faltaR)}</p>`;
  }
  function htmlAltar() {
    const m = A.meta(), b = m.bestiario || {};
    const total = Object.keys(ELEM_ENEMIGO).reduce((t, k) => t + ELEM_ENEMIGO[k].d.length + ELEM_ENEMIGO[k].r.length, 0);
    const vistos = Object.values(b).reduce((t, x) => t + (x.d || []).length + (x.r || []).length, 0);
    const max = maxLeyenda();
    return `<h3>Grados de leyenda</h3><p class="quien">${max ? `Desbloqueado hasta Leyenda ${ROM[max]}. Elígelo al preparar la aventura: cada grado suma un reto y +10 % de runas.` : "Gana una aventura para desbloquear la Leyenda I: retos acumulativos que dan más runas y puntos."}</p>
      <p class="quien">Bestiario elemental: ${vistos}/${total} debilidades y resistencias descubiertas.</p>`;
  }
  const LOGROS = {
    reacciones: { nombre: "Química explosiva", desc: "Provoca 3 reacciones elementales en un mismo combate." },
    inseparables: { nombre: "Inseparables", desc: "Lleva un vínculo entre dos héroes a su nivel máximo." },
    contratista: { nombre: "Contratista", desc: "Cumple 5 contratos del gremio en una misma partida." },
    erudito: { nombre: "Erudito de bestias", desc: "Descubre 12 debilidades elementales." },
    leyenda1: { nombre: "Leyenda naciente", desc: "Gana una aventura en Leyenda I o más." },
    leyenda5: { nombre: "Leyenda curtida", desc: "Gana una aventura en Leyenda V o más." },
    leyenda10: { nombre: "Leyenda viva", desc: "Gana una aventura en Leyenda X." }
  };
  /* Resumen para las pruebas. */
  function contadores() { const S = S_(); return S ? { mec: S.mec || null, vinculos: S.vinculos || null, leyenda: S.leyenda || 0 } : null; }

  return {
    conectar: api => { A = api; }, LOGROS, ELEM, ELEM_ENEMIGO, REACCIONES, RECETAS, CONTRATOS, LEYENDA,
    golpe: marcarGolpe, elementoHab, elementoTipo, elemObjeto: id => ELEM_OBJETO[id] || null,
    multElemental, reaccion, combo, salvarHeroe, alCaer, htmlVinculos,
    escenaCampamento, aplicarFx, iniciarCombate, alVencer, progresoContrato,
    iniciarPartida, ajustarRival, curaAcampar, extraEsbirros, multPrecio, multRunas, multPuntos, alTerminar,
    htmlLeyenda, textoLeyenda, ciclarLeyenda, maxLeyenda, efecto, chipsRival, htmlCombate, eficacia, htmlBestia, htmlAltar, contadores
  };
})();
