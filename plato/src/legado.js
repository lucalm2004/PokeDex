/* Dados y Mazmorras · legado: las partidas terminadas se convierten en leyendas de este móvil.
   Al acabar una aventura (victoria o derrota) se guarda un registro corto en meta.leyendas (localStorage dym-meta):
   { id, f, fin, final, campana, rival, jefe, acto, dif, grupo: [{ n, r, c, nv, cayo, mision }], hazanas: [...] }.
   Las partidas siguientes lo recuerdan: estatuas en Villabruma (pueblo.js), rumores de la taberna
   (LEGADO.lineaTaberna) y, muy de vez en cuando, un encuentro en el camino (tumba de un héroe caído,
   el regreso de un rival al que dejasteis con vida o un juglar que canta vuestra gesta).
   S.legado = { cameo: true, de: id } (para que solo haya uno por partida). Efecto nuevo en fx: legado ("homenaje"). */
const LEGADO = (() => {
  "use strict";
  const D = DATOS;
  const MAX = 12;
  const azar = a => a[Math.floor(Math.random() * a.length)];
  let A = null;
  const api = { prob: 0.07 };
  function conectar(x) { A = x; }
  const leyendas = () => { try { return (A && A.meta().leyendas) || []; } catch (e) { return []; } };
  const nombreRaza = r => (D.RAZAS[r] ? D.RAZAS[r].nombre.toLowerCase() : "");
  const quien = g => `${g.n} el ${nombreRaza(g.r)}`;
  const victoria = L => L.fin && L.fin !== "derrota";
  /* El rival de la campaña acabó en contra del grupo (marcas «*_enemigo», «*_traidor»…). */
  function rivalDe(S) {
    if (typeof CAMPANAS === "undefined" || !S.campana || !S.campana.elegida) return null;
    try {
      const C = CAMPANAS.campana(S), fl = S.campana.flags || {};
      if (!C || !C.rival || !C.rival.nombre) return null;
      const enemigo = Object.keys(fl).some(k => fl[k] && /_(enemig[oa]|traid[oa]r?a?)$/.test(k));
      return { nombre: C.rival.nombre, enemigo };
    } catch (e) { return null; }
  }
  function jefeDe(S) {
    const a = Math.max(0, Math.min(S.acto, D.ACTOS.length - 1));
    try { if (typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida) return CAMPANAS.jefeDelActo(S, a).nombre; } catch (e) {}
    return (D.ENEMIGOS[D.ACTOS[a].jefe] || {}).nombre || "el jefe";
  }
  function campanaDe(S) {
    try { if (typeof CAMPANAS !== "undefined" && S.campana && S.campana.elegida) return CAMPANAS.campana(S).titulo; } catch (e) {}
    return null;
  }

  /* Al terminar: crea o actualiza (si se reintenta tras caer) la leyenda de esta partida. heroes: los de este móvil. */
  function registrar(S, fin, heroes) {
    if (!S || !A) return null;
    const id = (S.pueblo && S.pueblo.id) || "p" + Date.now();
    const m = A.meta(), st = S.stats || [], mc = S.marcador || {};
    const grupo = (heroes && heroes.length ? heroes : S.players).map(p => {
      const hz = typeof MISIONES_HEROE !== "undefined" ? MISIONES_HEROE.hazana(p) : null;
      return { n: p.nombre, r: p.raza, c: p.clase, nv: p.nivel, cayo: p.alma <= 0, mision: hz };
    });
    const hazanas = [];
    const bajas = st.reduce((a, x) => a + ((x && x.bajas) || 0), 0);
    if (mc.jefes) hazanas.push(`venció a ${mc.jefes} jefe${mc.jefes > 1 ? "s" : ""}`);
    if (bajas >= 15) hazanas.push(`abatió a ${bajas} enemigos`);
    const mejor = st.reduce((a, x, i) => (x && x.mejor > a.v ? { v: x.mejor, q: S.players[i] && S.players[i].nombre } : a), { v: 0, q: "" });
    if (mejor.v >= 25) hazanas.push(`${mejor.q} dio un golpe de ${mejor.v}`);
    grupo.forEach(g => { if (g.mision) hazanas.push(`${g.n} cumplió “${g.mision.titulo}”`); });
    const L = { id, f: Date.now(), fin, final: fin !== "derrota" && D.FINALES[fin] ? D.FINALES[fin].titulo : null, campana: campanaDe(S), rival: rivalDe(S),
      jefe: jefeDe(S), acto: S.acto, dif: S.dificultad, grupo, hazanas: hazanas.slice(0, 4) };
    m.leyendas = (m.leyendas || []).filter(x => x.id !== id);
    m.leyendas.unshift(L);
    m.leyendas = m.leyendas.slice(0, MAX);
    A.guardarMeta(m);
    return L;
  }

  /* Rumor de taberna sobre una partida pasada (o uno genérico si aún no hay leyendas). */
  const GENERICOS = [
    "Dicen que en el Pico Cenizo todavía se oye roncar a algo enorme.",
    "Dicen que quien reconstruya Villabruma tendrá cerveza gratis de por vida. Lo dice el tabernero, así que no.",
    "Dicen que los enanos volverán a la montaña cuando alguien les devuelva el oro.",
    "Dicen que en el bosque hay una cierva blanca que solo ven los que van a cambiar el mundo."
  ];
  function lineaDe(L) {
    const g = L.grupo && L.grupo.length ? L.grupo : [{ n: "alguien", r: "humano" }];
    const h = azar(g), otros = g.length > 1 ? " y los suyos" : "", vb = (uno, varios) => (g.length > 1 ? varios : uno);
    const mision = g.find(x => x.mision);
    const opciones = [];
    if (L.fin === "derrota") opciones.push(`Aún se brinda por ${quien(h)}, que cayó en el acto ${D.ROMANOS[Math.max(0, L.acto)]} camino de ${L.jefe}.`);
    else if (L.fin === "codicia") opciones.push(`Dicen que ${quien(h)}${otros} ${vb("mató", "mataron")} a ${L.jefe}… y ${vb("se quedó", "se quedaron")} con todo el tesoro. Aquí no ${vb("se le", "se les")} echa de menos.`);
    else opciones.push(`Dicen que ${quien(h)}${otros} ${vb("acabó", "acabaron")} con ${L.jefe}${L.final ? `: “${L.final}”` : ""}.`);
    if (mision && mision.mision) opciones.push(`Cuentan que ${quien(mision)} cumplió “${mision.mision.titulo}”${mision.mision.poder ? ` y desde entonces domina ${mision.mision.poder}` : ""}.`);
    if (L.rival && L.rival.enemigo && L.fin !== "derrota") opciones.push(`Dicen que ${L.rival.nombre} juró vengarse de ${quien(h)}. Y que no olvida.`);
    if (L.hazanas && L.hazanas.length) { const hz = azar(L.hazanas); opciones.push(/^[A-ZÁÉÍÓÚÑ]/.test(hz) ? `Dicen que ${hz}.` : `Dicen que el grupo de ${quien(h)} ${hz}.`); }
    return azar(opciones);
  }
  function lineaTaberna(S) {
    const L = leyendas().filter(x => !S || !S.pueblo || x.id !== S.pueblo.id);
    if (!L.length) return azar(GENERICOS);
    return lineaDe(Math.random() < 0.5 ? L[0] : azar(L));
  }
  /* Para dibujar estatuas en la plaza: las victorias, la más reciente primero. */
  const estatuas = () => leyendas().filter(victoria).slice(0, 3);

  /* ---------- Encuentros con el pasado ---------- */
  function cameo(S, cola, nodo) {
    if (!S || !S.mapa || (S.legado && S.legado.cameo) || cola.some(x => x && (x.extra || x.historia))) return false;
    if (!nodo || !["combate", "evento", "tesoro", "misterio", "ruinas"].includes(nodo.tipo) || S.mapa.fila < 2 || S.mapa.fila > 5) return false;
    const L = leyendas().filter(x => !S.pueblo || x.id !== S.pueblo.id);
    if (!L.length || Math.random() >= api.prob) return false;
    S.legado = { cameo: true };
    const v = cola.findIndex(x => x && x.viaje);
    if (v >= 0) cola.splice(v, 1);
    cola.push({ extra: "legado" });
    return true;
  }
  function escena(S) {
    const L = leyendas().filter(x => !S.pueblo || x.id !== S.pueblo.id);
    if (!L.length) return null;
    const tipos = [];
    const caidos = L.filter(x => x.grupo && x.grupo.some(g => g.cayo));
    const rivales = L.filter(x => x.rival && x.rival.enemigo && victoria(x));
    if (caidos.length) tipos.push("tumba");
    if (rivales.length) tipos.push("rival", "rival");
    tipos.push("juglar");
    const tipo = azar(tipos);
    const acto = D.ACTOS[Math.max(0, S.acto)] || D.ACTOS[0];
    const enemigo = azar((acto.enemigos || ["goblin"]).filter(k => D.ENEMIGOS[k]));
    S.legado = Object.assign(S.legado || {}, { cameo: true, tipo });
    if (tipo === "tumba") {
      const Lx = azar(caidos), g = azar(Lx.grupo.filter(x => x.cayo));
      S.legado.de = Lx.id;
      return { tipo: "prueba", historia: true, sello: "Ecos de otra aventura", pnj: "fantasma", titulo: `La tumba de ${g.n}`,
        texto: `Un túmulo de piedras junto al camino, con una inscripción rascada a punta de cuchillo: «Aquí yace ${quien(g)}, ${(D.CLASES[g.c] || { nombre: "aventurero" }).nombre.toLowerCase()} de nivel ${g.nv}. Cayó en el acto ${D.ROMANOS[Math.max(0, Lx.acto)]} camino de ${Lx.jefe}». Alguien dejó su arma sobre las piedras.`,
        opciones: [
          { txt: `Honrar a ${g.n}`, stat: null, ok: { t: `Dejáis flores silvestres y unas palabras. El aire se vuelve tibio, como si ${g.n} os diera las gracias.`, fx: { almaTodos: 6, bendicion: 1, moral: 1, xp: 3 } } },
          { txt: "Coger su arma: ya no la necesita", stat: null, ok: { t: "El arma sigue afilada. Os la lleváis, y la noche se vuelve un poco más fría.", fx: { botin: true, moral: -1 } } },
          { txt: "Leer la crónica grabada en las piedras", stat: "raz", cd: 12, ok: { t: `La historia de ${g.n} enseña lo que no hay que hacer. Tomáis nota.`, fx: { xp: 8 } }, ko: { t: "La lluvia ha borrado casi todo.", fx: { xp: 2 } } }] };
    }
    if (tipo === "rival") {
      const Lx = azar(rivales), r = Lx.rival.nombre, g = azar(Lx.grupo);
      S.legado.de = Lx.id;
      return { tipo: "prueba", historia: true, sello: "Ecos de otra aventura", pnj: "forastero", titulo: `${r} vuelve`,
        texto: `Una figura conocida os espera en mitad del camino. Es ${r}, con más años y más cicatrices que entonces. «${g.n} me dejó con vida una vez. Fue un error. ¿Vosotros sois de su cuerda?».`,
        opciones: [
          { txt: "Desenvainar", stat: null, ok: { t: `${r} sonríe y da un paso atrás. Sus matones, no.`, fx: { combate: enemigo, xp: 4, oro: 12 } } },
          { txt: `Hablarle de ${g.n}`, stat: "elo", cd: 13, ok: { t: `${r} escucha en silencio y al final se ríe. «Así que fue una leyenda, al final». Os deja una bolsa y se marcha.`, fx: { oro: 20, xp: 5, moral: 1 } }, ko: { t: `«Palabras. Siempre palabras». ${r} chasquea los dedos.`, fx: { combate: enemigo, xp: 2 } } }] };
    }
    const Lx = azar(L.filter(victoria).length ? L.filter(victoria) : L), g = azar(Lx.grupo);
    S.legado.de = Lx.id;
    return { tipo: "prueba", historia: true, sello: "Ecos de otra aventura", pnj: "tabernero", titulo: "Un juglar en el camino",
      texto: `Un juglar desafinado canta junto a una hoguera: «…y ${quien(g)}${Lx.fin === "derrota" ? `, que cayó con la espada en alto` : `, que venció a ${Lx.jefe}`}…». Al veros, se calla. «¿Vosotros también sois de esos?».`,
      opciones: [
        { txt: "Escuchar la canción entera", stat: null, ok: { t: "La canción os llena de valor. Ojalá algún día canten la vuestra.", fx: { pm: 99, almaTodos: 5, xp: 3 } } },
        { txt: "Corregirle la letra", stat: "elo", cd: 12, ok: { t: "Le cantáis cómo fue de verdad. El juglar toma nota, encantado, y os paga en monedas.", fx: { oro: 12, xp: 5 } }, ko: { t: "El juglar se ofende y se va con la música a otra parte.", fx: { xp: 1 } } }] };
  }

  /* Tarjetas para el salón de Villabruma. */
  function htmlSalon(escH) {
    const L = leyendas();
    if (!L.length) return `<p class="quien">Todavía no hay leyendas. Las aventuras que terminéis, ganéis o no, se contarán aquí.</p>`;
    return `<ul class="leyendas">${L.slice(0, 6).map(x => `<li class="${victoria(x) ? "gana" : "cae"}"><p><b>${escH(x.grupo.map(g => g.n).join(", "))}</b><span>${victoria(x) ? (x.final ? escH(x.final) : "Victoria") : `${x.grupo.length > 1 ? "Cayeron" : "Cayó"} en el acto ${D.ROMANOS[Math.max(0, x.acto)]}`}</span></p>
      <small>${escH([x.campana, x.hazanas && x.hazanas[0]].filter(Boolean).join(" · ") || x.jefe)}</small></li>`).join("")}</ul>`;
  }

  return { api, conectar, registrar, lineaTaberna, lineaDe, estatuas, leyendas, cameo, escena, htmlSalon };
})();
