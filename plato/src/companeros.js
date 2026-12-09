/* Dados y Mazmorras · compañeros reclutables que luchan de verdad.
   Se carga después de campanas.js y antes de juego.js, que lo llama desde unos pocos ganchos marcados con
   [COMPAÑEROS] y le da acceso a sus piezas con COMPANEROS_X.conectar(api).

   · Hasta 2 compañeros a la vez (S.sequito). Salen al escenario con aspecto de héroe, tienen PG y CA,
     actúan solos en su turno con su carácter (la sanadora prudente, el camorrista temerario, la ladrona
     escurridiza, el arcanista excéntrico) y los enemigos también les pegan. Si caen, mueren para siempre.
   · Lealtad (0–10): sube y baja con vuestras decisiones morales, si les dais su parte del botín, si les dejáis
     elegir… Con lealtad alta aguantan un golpe mortal; con lealtad baja pueden largarse con vuestro oro
     o, peor, cambiarse de bando al empezar la pelea contra el jefe.
   · Se reclutan en sucesos del camino, en la taberna (servicios de la tienda), en las mazmorras y en las campañas
     (el efecto companero de siempre, que ahora pasa por aquí). Se pueden despedir desde su ficha.

   Para las campañas: COMPANEROS_X.reclutar(S, clave, { lealtad }), .despedir(S, clave, motivo),
   .lealtad(S, clave, n), .esta(S, clave). El efecto cadios ya los despide.

   Estado (JSON plano, se sincroniza en línea):
     S.sequito   [{ clave, nombre, pers, look, sprite, hp, hpMax, ca, lealtad, contrato, temporal, bajas, aguante, regalo, muerto }]
     S.compCaidos  [{ clave, nombre, acto }]   S.compTraidores [clave]   S.compaPend { clave, tipo }   S.compaCuenta n */
const COMPANEROS_X = (() => {
  "use strict";
  let A = null;
  const S_ = () => (A ? A.S() : null);
  const MAX = 2;
  const azar = a => a[Math.floor(Math.random() * a.length)];
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const d = n => 1 + Math.floor(Math.random() * n);

  /* ---------- Caracteres: cómo pelean y qué les importa ---------- */
  const PERS = {
    sanador: { rol: "Prudente · cura", hp: 17, ca: 12, peso: 0.6, etica: 1, frases: ["¡Aguantad, que voy!", "Quieto, que te coso.", "Respira hondo. Ya pasó."] },
    bruto: { rol: "Temerario · golpea", hp: 24, ca: 13, peso: 1.5, etica: 0, frases: ["¡A por ellos!", "¡Este es mío!", "¿Eso es todo lo que tienes?"] },
    ladron: { rol: "Sigiloso · remata", hp: 15, ca: 14, peso: 0.45, etica: -1, frases: ["Por la espalda, como manda la tradición.", "Ni lo ha visto venir.", "Uy, perdón. ¿Era tuyo?"] },
    arcano: { rol: "Excéntrico · magia", hp: 14, ca: 11, peso: 0.8, etica: 0, frases: ["¡Funciona! Creo.", "Atrás, que esto chisporrotea.", "Fascinante… y explosivo."] }
  };

  /* ---------- Compañeros nuevos (se suman a COMPANEROS de juego.js) ---------- */
  const NUEVOS = {
    brena: { nombre: "Hermana Brena", sprite: "driada", desc: "Clériga de Solara, prudente hasta la exasperación.", ataque: "Plegaria de Solara", cura: [2, 4], tipo: "sagrada", dado: [1, 6], combates: 0, coste: 0,
      texto: "Una clériga de hábito remendado os corta el paso: «Lleváis cara de necesitar a alguien que os remiende. Y que os diga que no hagáis tonterías.»" },
    gorrak: { nombre: "Gorrak Rompecráneos", sprite: "herrero", desc: "Semiorco que lo resuelve todo a cabezazos.", ataque: "Cabezazo salvaje", tipo: "fisica", dado: [2, 8], aplica: ["paralisis", 1, 0.2], combates: 0, coste: 0,
      texto: "Un semiorco enorme se levanta de una piedra: «¿Vais a pelear? Yo también. ¿Vamos juntos? Vamos juntos.»" },
    lince: { nombre: "Lince", sprite: "forastero", desc: "Mediana ladrona. Si brilla, es suyo.", ataque: "Puñal escondido", tipo: "fisica", dado: [2, 6], aplica: ["sangrado", 2, 0.5], combates: 0, coste: 0,
      texto: "Una mediana os devuelve la bolsa que no sabíais que os había quitado: «Para que veáis que soy buena. Llevadme y os enseño a no perderla.»" }
  };

  /* Carácter, aspecto (muñeco de héroe) y lo que le importa a cada uno. */
  const PERFILES = {
    ulrika: { pers: "bruto", codicia: true, look: { raza: "humano", clase: "guerrero", piel: "clara", pelo: "cobrizo", peinado: "coleta", accesorio: "parche", tela: "granate", sombrero: "ninguno" } },
    fizwick: { pers: "arcano", look: { raza: "gnomo", clase: "mago", piel: "clara", pelo: "canoso", peinado: "puntas", accesorio: "gafas", tela: "ocre", sombrero: "ninguno", arma: "orbe" } },
    thrain: { pers: "bruto", etica: 1, look: { raza: "enano", clase: "guerrero", piel: "morena", pelo: "negro", barba: "larga", tela: "marron", sombrero: "ninguno", arma: "martillo" } },
    sauce: { pers: "sanador", look: { raza: "elfo", clase: "clerigo", piel: "oliva", pelo: "verde", peinado: "melena", sombrero: "corona_flores", tela: "bosque" } },
    ascua: { pers: "arcano", temporal: true, look: { raza: "tiefling", clase: "brujo", piel: "roja", pelo: "negro", sombrero: "capucha", tela: "negro" } },
    nieve: { pers: "ladron", look: { raza: "humano", clase: "picaro", piel: "palida", pelo: "platino", peinado: "largo", tela: "blanco", sombrero: "capucha" } },
    ysolde: { pers: "sanador", look: { raza: "humano", clase: "clerigo", piel: "clara", pelo: "negro", tela: "negro", sombrero: "emplumado", accesorio: "gafas" } },
    bastian: { pers: "bruto", etica: 1, look: { raza: "humano", clase: "guerrero", piel: "morena", pelo: "canoso", barba: "corta", sombrero: "yelmo", tela: "azul" } },
    rasca: { pers: "ladron", codicia: true, look: { raza: "mediano", clase: "explorador", piel: "oliva", pelo: "cobrizo", sombrero: "sombrero", arma: "ballesta", tela: "marron" } },
    corvo: { pers: "arcano", look: { raza: "gnomo", clase: "mago", piel: "clara", pelo: "violeta", sombrero: "puntiagudo", accesorio: "gafas", tela: "celeste" } },
    brena: { pers: "sanador", look: { raza: "humano", clase: "clerigo", piel: "canela", pelo: "castano", peinado: "recogido", sombrero: "cofia", tela: "blanco" } },
    gorrak: { pers: "bruto", look: { raza: "semiorco", clase: "barbaro", piel: "verde", pelo: "negro", peinado: "cresta", accesorio: "pintura", tela: "terracota" } },
    lince: { pers: "ladron", codicia: true, look: { raza: "mediano", clase: "picaro", piel: "morena", pelo: "rojo", peinado: "trenzas", accesorio: "pecas", tela: "turquesa", sombrero: "panuelo" } }
  };
  /* Para compañeros que no están en la tabla (p. ej. los que añada una campaña): se deduce el carácter. */
  const LOOK_DEF = {
    sanador: { raza: "humano", clase: "clerigo", tela: "blanco" }, bruto: { raza: "humano", clase: "guerrero", tela: "granate" },
    ladron: { raza: "mediano", clase: "picaro", tela: "negro", sombrero: "capucha" }, arcano: { raza: "elfo", clase: "mago", tela: "violeta" }
  };
  const COMP = () => (A && A.COMPANEROS) || {};
  function perfil(clave) {
    const C = COMP()[clave] || NUEVOS[clave];
    if (!C) return null;
    const P = PERFILES[clave] || {};
    const pers = P.pers || (C.cura ? "sanador" : C.area || C.tipo === "arcana" ? "arcano" : C.aplica && ["sangrado", "veneno"].includes(C.aplica[0]) ? "ladron" : "bruto");
    return Object.assign({ clave }, C, { pers, look: P.look || LOOK_DEF[pers], etica: P.etica !== undefined ? P.etica : PERS[pers].etica, codicia: !!P.codicia, temporal: !!P.temporal });
  }

  /* ---------- Estado ---------- */
  const lista = S => (S && Array.isArray(S.sequito) ? S.sequito : []);
  const vivosC = S => lista(S).filter(c => !c.muerto && c.hp > 0);
  const esta = (S, clave) => lista(S).some(c => c.clave === clave && !c.muerto);
  const nivelMedio = S => S.players.reduce((a, p) => a + p.nivel, 0) / Math.max(1, S.players.length);
  const bono = (S, c) => Math.max(0, S.acto) * 2 + Math.floor(nivelMedio(S) / 2) + (c.lealtad >= 8 ? 2 : 0);
  const humor = l => (l <= 2 ? "Desleal" : l <= 4 ? "Dudosa" : l <= 7 ? "Fiel" : "Leal");
  function escalar(S, c, llenar) {
    const P = PERS[c.pers] || PERS.bruto;
    const max = P.hp + 5 * Math.max(0, S.acto) + 2 * Math.round(nivelMedio(S) - 1);
    const crece = max - (c.hpMax || 0);
    c.hpMax = max;
    c.hp = llenar ? max : lim((c.hp || 0) + Math.max(0, crece), 0, max);
    c.ca = P.ca + Math.max(0, S.acto);
  }
  /* Partidas viejas: el compañero temporal de antes pasa al séquito. Los muertos se retiran fuera de combate. */
  function normalizar(S) {
    if (!S) return;
    if (!Array.isArray(S.sequito)) S.sequito = [];
    if (S.companero && S.companero.clave) { const k = S.companero.clave, q = S.companero.quedan; S.companero = null; if (!esta(S, k)) reclutar(S, k, { contrato: q, silencio: true }); }
    if (!S.combate) S.sequito = S.sequito.filter(c => !c.muerto);
  }
  const disponible = (S, clave) => !!perfil(clave) && !esta(S, clave) && !(S.compCaidos || []).some(x => x.clave === clave) && !(S.compTraidores || []).includes(clave);
  const hayHueco = S => vivosC(S).length < MAX;

  function cambiarLealtad(S, c, n, out, por) {
    if (!c || !n) return;
    const antes = c.lealtad;
    c.lealtad = lim(c.lealtad + n, 0, 10);
    if (c.lealtad === antes) return;
    const txt = `${c.nombre} ${n > 0 ? "♥+" + n : "♥" + n}`;
    if (out) out.push(txt);
    A.log(`${c.nombre}${por ? ` (${por})` : ""}: lealtad ${antes} → ${c.lealtad} · ${humor(c.lealtad).toLowerCase()}.`, n > 0 ? "ok" : "ko");
  }

  function reclutar(S, clave, datos, out = []) {
    S = S || S_();
    if (!S) return false;
    normalizar(S);
    const C = perfil(clave);
    if (!C) return false;
    datos = datos || {};
    if ((S.compCaidos || []).some(x => x.clave === clave)) { out.push(`${C.nombre} ya no está entre los vivos`); return false; }
    if (esta(S, clave)) { const c = lista(S).find(x => x.clave === clave); if (datos.lealtad) cambiarLealtad(S, c, datos.lealtad - c.lealtad, out); return true; }
    /* Sin sitio: se va quien menos os quiere (para que la historia pueda meter a alguien). */
    if (!hayHueco(S)) {
      const fuera = vivosC(S).slice().sort((a, b) => a.lealtad - b.lealtad)[0];
      if (fuera) despedir(S, fuera.clave, "sitio", out);
    }
    const c = {
      clave, nombre: C.nombre, pers: C.pers, look: Object.assign({}, C.look), sprite: C.sprite || "forastero",
      lealtad: lim(datos.lealtad !== undefined ? datos.lealtad : C.coste > 0 ? 4 : 5, 0, 10),
      contrato: datos.contrato !== undefined ? datos.contrato : C.coste > 0 || C.temporal ? C.combates || 3 : null, temporal: !!C.temporal,
      bajas: 0, aguante: false, regalo: "", hp: 0, hpMax: 0, ca: 10
    };
    escalar(S, c, true);
    S.sequito.push(c);
    S.vistosComp = (S.vistosComp || []).concat(clave);
    out.push(`${C.nombre} se une`);
    if (!datos.silencio) {
      A.log(`${C.nombre} se une al grupo (${PERS[c.pers].rol.toLowerCase()}${c.contrato ? `, contrato de ${c.contrato} combates` : ""}).`, "nivel");
      A.fx({ tipo: "anuncio", texto: `${C.nombre} se une`, sub: `${PERS[c.pers].rol} · ${C.desc}`, tono: "turno" });
    }
    return true;
  }
  const MOTIVOS = {
    despido: "Le dais las gracias y cada uno sigue su camino.", sitio: "os deja sitio y se despide", historia: "se separa del grupo",
    contrato: "cobra lo suyo y se marcha", temporal: "se despide y sigue su camino"
  };
  function despedir(S, clave, motivo = "despido", out = []) {
    S = S || S_();
    const c = lista(S).find(x => x.clave === clave && !x.muerto);
    if (!c) return false;
    S.sequito = S.sequito.filter(x => x !== c);
    const t = motivo === "despido" ? `${c.nombre}: «Ha sido un placer. Casi siempre.»` : `${c.nombre} ${MOTIVOS[motivo] || MOTIVOS.historia}`;
    out.push(t);
    A.log(t + ".", "esc");
    if (motivo === "despido") vivosC(S).forEach(o => { if (o.lealtad <= 4) cambiarLealtad(S, o, -1, null, "¿quién será el siguiente?"); });
    return true;
  }
  function morir(S, c) {
    c.muerto = true; c.hp = 0;
    S.compCaidos = (S.compCaidos || []).concat({ clave: c.clave, nombre: c.nombre, acto: S.acto });
    A.fx({ tipo: "anuncio", texto: `${c.nombre} ha caído`, sub: "Para siempre. Descanse en paz.", tono: "ko" });
    A.log(`✝ ${c.nombre} cae en combate y no se levantará más.`, "ko");
    vivosC(S).forEach(o => { if (o !== c) cambiarLealtad(S, o, -1, null, "ha perdido a un amigo"); });
  }

  /* ---------- Combate ---------- */
  const idDe = (S, c) => "c" + lista(S).indexOf(c);
  function alIniciarCombate(S, cb, orden, sc) {
    normalizar(S);
    lista(S).forEach(c => { c.cubierto = false; c.carga = false; c.reanimo = false; });
    /* Traición: ante el jefe, quien os quiere poco se cambia de bando. */
    if (cb.jefe) vivosC(S).slice().forEach(c => { if (c.lealtad <= 2 && Math.random() < 0.75) traicionar(S, cb, c, orden); });
    lista(S).forEach((c, k) => { if (!c.muerto) orden.push({ t: "c", k, ini: d(20) + (c.pers === "ladron" ? 5 : 3) }); });
  }
  const BASE_TRAIDOR = { ladron: "goblin", bruto: "armadura", sanador: "kobold", arcano: "diablillo" };
  function traicionar(S, cb, c, orden) {
    const base = BASE_TRAIDOR[c.pers] || "goblin";
    if (!A.ENEMIGOS[base] || cb.rivales.length >= 3) return;
    S.sequito = S.sequito.filter(x => x !== c);
    S.compTraidores = (S.compTraidores || []).concat(c.clave);
    const r = A.crearRival(base, { factor: 0.7 });
    r.nombre = c.nombre; r.hp = r.hpMax = Math.max(r.hp, Math.round(c.hpMax * 1.25)); r.look = c.look; r.traidor = c.clave; r.roba = c.pers === "ladron" ? 6 : 0;
    cb.rivales.push(r);
    orden.push({ t: "e", r: cb.rivales.length - 1, ini: d(20) + 4 });
    const jefe = cb.rivales[0] ? cb.rivales[0].nombre.split(",")[0] : "el jefe";
    const frase = { ladron: "«Nada personal. Bueno, un poco sí.»", bruto: "«Él paga mejor. Y pega más fuerte.»", sanador: "«Lo siento. No puedo seguir a gente como vosotros.»", arcano: "«¡Por fin un patrón que entiende mi trabajo!»" }[c.pers];
    A.fx({ tipo: "anuncio", texto: "¡Traición!", sub: `${c.nombre} se pasa al bando de ${jefe}`, tono: "ko" });
    A.log(`¡Traición! ${c.nombre} desenvaina contra vosotros: ${frase}`, "ko");
  }
  /* Turno de un compañero: su carácter decide qué hace. */
  function actuar(S, a) {
    const cb = S.combate, c = a && lista(S)[a.k];
    if (!cb || !c || c.muerto || c.hp <= 0) return;
    const P = PERS[c.pers] || PERS.bruto, C = perfil(c.clave) || {}, id = idDe(S, c), b = bono(S, c);
    const vivosR = A.vivosR();
    if (!vivosR.length) return;
    const dicho = Math.random() < 0.35 ? azar(P.frases) : "";
    const pegar = (k, dado, tipo, mult = 1, extraTxt = "") => {
      const r = cb.rivales[k];
      if (!r || r.hp <= 0) return "";
      const crit = d(20) === 20;
      const base = Math.round(A.tirar(dado[0] * (crit ? 2 : 1), dado[1], b) * mult);
      if (tipo !== "fisica") A.fx({ tipo: "proyectil", actor: id, objetivo: "e" + k, forma: "orbe", rampa: tipo === "sagrada" ? A.RP.bronce : A.RP.magia });
      let t = A.danarRival(k, base, tipo, crit, 1, undefined, -1);
      if (crit) t += " · ¡crítico!";
      if (r.hp <= 0) c.bajas = (c.bajas || 0) + 1;
      if (C.aplica && r.hp > 0 && Math.random() < C.aplica[2] && A.ponerEstado(r, C.aplica[0], C.aplica[1], false, "e" + k)) t += ` · ${A.ESTADOS[C.aplica[0]].nombre.toLowerCase()}`;
      return t + extraTxt;
    };
    const dado = C.dado || [1, 8], tipo = C.tipo || "fisica";
    if (c.pers === "sanador") {
      const heridos = S.players.map((p, i) => ({ p, i, f: p.alma / A.maxAlma(p) })).filter(x => x.p.alma > 0 && x.f < 0.55);
      const caido = S.players.findIndex(p => p.alma <= 0);
      const yoMal = c.hp < c.hpMax * 0.4;
      const otroC = vivosC(S).find(o => o !== c && o.hp < o.hpMax * 0.5);
      if (caido >= 0 && !c.reanimo) {
        c.reanimo = true;
        const p = S.players[caido];
        p.alma = Math.ceil(A.maxAlma(p) * 0.3);
        A.fx({ tipo: "anuncio", texto: "¡Levántate!", sub: c.nombre, tono: "cura" });
        A.fx({ tipo: "cura", objetivo: "h" + caido }); A.fx({ tipo: "numero", objetivo: "h" + caido, texto: "+" + p.alma, color: A.RP.hoja[4] });
        A.log(`${c.nombre} se arrodilla junto a ${p.nombre}: «Todavía no te toca.» ${p.nombre} se levanta con ${p.alma} PG.`, "ok");
        return;
      }
      if (heridos.length || otroC || yoMal) {
        const cura = C.cura || [2, 4];
        const partes = [];
        A.fx({ tipo: "anuncio", texto: C.ataque && C.cura ? C.ataque : "Vendas y plegarias", sub: c.nombre + (dicho ? ` · ${dicho}` : ""), tono: "cura" });
        A.fx({ tipo: "conjuro", actor: id });
        const n = heridos.length >= 2 ? 2 : 1;
        heridos.sort((x, y) => x.f - y.f).slice(0, n).forEach(x => {
          const cu = A.curar(x.p, A.tirar(cura[0], cura[1], Math.floor(b / (n > 1 ? 2 : 1))));
          if (cu) { A.fx({ tipo: "cura", objetivo: "h" + x.i }); A.fx({ tipo: "numero", objetivo: "h" + x.i, texto: "+" + cu, color: A.RP.hoja[4] }); partes.push(`${x.p.nombre} +${cu}`); }
        });
        [otroC, yoMal ? c : null].filter(Boolean).forEach(o => {
          const cu = Math.min(o.hpMax - o.hp, A.tirar(cura[0], cura[1], Math.floor(b / 2)));
          if (cu > 0) { o.hp += cu; const oid = idDe(S, o); A.fx({ tipo: "cura", objetivo: oid }); A.fx({ tipo: "numero", objetivo: oid, texto: "+" + cu, color: A.RP.hoja[4] }); partes.push(`${o.nombre} +${cu}`); }
        });
        if (yoMal) { c.cubierto = true; partes.push("se pone a cubierto"); }
        A.log(`${c.nombre}: ${C.ataque || "cura"} → ${partes.join(", ") || "nadie lo necesitaba"}.`, "ok");
        return;
      }
      /* Nadie herido: un golpe prudente al que apuntáis. */
      const k = A.objetivoValido(cb.objetivo);
      A.fx({ tipo: "anuncio", texto: "Castigo prudente", sub: c.nombre, tono: "sagrada" });
      A.fx({ tipo: "ataque", actor: id, objetivo: "e" + k, conjuro: true });
      A.log(`${c.nombre}: castigo de luz → ${pegar(k, [1, 6], "sagrada")}`, "ok");
      return;
    }
    if (c.pers === "bruto") {
      /* Va a por el más grande (o el jefe), y a veces carga sin mirar. */
      const k = vivosR.slice().sort((x, y) => (cb.rivales[y].jefe - cb.rivales[x].jefe) || cb.rivales[y].hp - cb.rivales[x].hp)[0];
      const carga = Math.random() < 0.28;
      A.fx({ tipo: "anuncio", texto: carga ? "¡Carga temeraria!" : C.ataque || "Golpe brutal", sub: c.nombre + (dicho ? ` · ${dicho}` : ""), tono: "fisica" });
      A.fx({ tipo: "ataque", actor: id, objetivo: "e" + k, corre: true });
      let t = pegar(k, dado, tipo, carga ? 1.6 : 1);
      if (carga) {
        const rebote = Math.min(c.hp - 1, 2 + d(3));
        if (rebote > 0) { c.hp -= rebote; A.fx({ tipo: "numero", objetivo: id, texto: "-" + rebote, color: A.RP.sangre[4], fila: 1 }); t += ` · se lleva ${rebote} de rebote`; }
        c.carga = true;
      }
      A.log(`${c.nombre}: ${carga ? "carga sin mirar" : C.ataque || "golpe"} → ${t}`, "ok");
      return;
    }
    if (c.pers === "ladron") {
      /* Remata al más débil; si ya está tocado (con un estado), puñalada por la espalda. */
      const k = vivosR.slice().sort((x, y) => cb.rivales[x].hp - cb.rivales[y].hp)[0], r = cb.rivales[k];
      const marcado = Object.keys(r.est || {}).length > 0;
      A.fx({ tipo: "anuncio", texto: marcado ? "Puñalada por la espalda" : C.ataque || "Golpe furtivo", sub: c.nombre + (dicho ? ` · ${dicho}` : ""), tono: "fisica" });
      A.fx({ tipo: "ataque", actor: id, objetivo: "e" + k, corre: true });
      let t = pegar(k, dado, tipo, marcado ? 1.5 : 1);
      if (Math.random() < 0.3) {
        const n = 2 + Math.max(0, S.acto);
        if (c.lealtad <= 3) { t += " · se guarda algo en el bolsillo"; c.botinPropio = (c.botinPropio || 0) + n; }
        else { S.players.forEach(p => { p.oro += n; }); t += ` · le vacía los bolsillos: +${n} po c/u`; }
      }
      A.log(`${c.nombre}: ${marcado ? "puñalada" : C.ataque || "golpe"} → ${t}`, "ok");
      return;
    }
    /* Arcano: si hay varios, a todos; si no, al que apuntáis. */
    const blancos = vivosR.length >= 2 || C.area ? vivosR : [A.objetivoValido(cb.objetivo)];
    A.fx({ tipo: "anuncio", texto: C.ataque || "Chispas arcanas", sub: c.nombre + (dicho ? ` · ${dicho}` : ""), tono: tipo === "fisica" ? "arcana" : tipo });
    A.fx({ tipo: "ataque", actor: id, objetivo: "e" + blancos[0], conjuro: true });
    const dArea = blancos.length > 1 ? [Math.max(1, dado[0]), Math.max(4, dado[1] - 2)] : dado;
    const partes = blancos.map(k => pegar(k, dArea, tipo === "fisica" ? "arcana" : tipo, blancos.length > 1 ? 0.75 : 1)).filter(Boolean);
    A.log(`${c.nombre}: ${C.ataque || "magia"} → ${partes.join(" · ")}`, "ok");
  }
  /* El enemigo elige a quién pegar: a veces a un compañero. Devuelve true si el golpe ya está resuelto. */
  function recibeGolpe(S, r, ri, heroesVivos) {
    const cs = vivosC(S);
    if (!cs.length || !r || r.hp <= 0) return false;
    const pesos = cs.map(c => (PERS[c.pers] || PERS.bruto).peso * (c.carga ? 2.5 : 1) * (c.cubierto ? 0.3 : 1));
    const total = pesos.reduce((a, x) => a + x, 0);
    if (Math.random() >= total / (total + Math.max(1, heroesVivos))) return false;
    let x = Math.random() * total, c = cs[0];
    for (let k = 0; k < cs.length; k++) { x -= pesos[k]; if (x <= 0) { c = cs[k]; break; } }
    const e = A.ENEMIGOS[r.clave], id = idDe(S, c), o = "e" + ri;
    const atk = r.atk + r.atkMod - (r.est && r.est.debil ? 2 : 0), rr = d(20);
    A.fx({ tipo: "ataque", actor: o, objetivo: id, corre: true });
    if (!(rr === 20 || (rr !== 1 && rr + atk >= c.ca)) || (r.est && r.est.ciego && Math.random() < 0.5)) {
      A.fx({ tipo: "numero", objetivo: id, texto: "FALLO", color: A.RP.hueso[3] });
      A.log(`${r.nombre} → ${c.nombre}: ${rr} ${atk >= 0 ? "+" : "−"}${Math.abs(atk)} vs CA ${c.ca} → falla`, "ok");
      return true;
    }
    let dmg = Math.max(1, A.tirar(e.dano[0] * (rr === 20 ? 2 : 1), e.dano[1], e.dano[2] + (r.danoExtra || 0)));
    if (c.cubierto) dmg = Math.max(1, Math.ceil(dmg / 2));
    golpear(S, c, dmg, `${r.nombre} → ${c.nombre}: ${rr} vs CA ${c.ca}${c.cubierto ? " (a cubierto)" : ""}`);
    if (r.drena && r.hp > 0) { const cu = Math.max(1, Math.floor(dmg / 2)); r.hp = Math.min(r.hpMax, r.hp + cu); }
    return true;
  }
  function golpear(S, c, dmg, linea) {
    const id = idDe(S, c);
    c.hp = Math.max(0, c.hp - dmg);
    A.fx({ tipo: "golpe", objetivo: id, fuerte: dmg >= 8 });
    A.fx({ tipo: "numero", objetivo: id, texto: "-" + dmg, color: A.RP.sangre[4] });
    let t = `${linea} → ${dmg} de daño`;
    if (c.hp <= 0) {
      if (c.lealtad >= 8 && !c.aguante) { c.aguante = true; c.hp = 1; t += `. ¡${c.nombre} aguanta en pie por vosotros!`; A.fx({ tipo: "numero", objetivo: id, texto: "¡AGUANTA!", color: A.RP.bronce[4], fila: 2 }); }
      else { A.log(t + ".", "ko"); morir(S, c); return; }
    }
    A.log(t + ".", "ko");
  }
  /* Ataques a todo el grupo: también les alcanzan. */
  function golpeArea(S, r, dmg) {
    vivosC(S).forEach(c => { const n = Math.max(1, c.cubierto ? Math.ceil(dmg / 2) : dmg); A.fx({ tipo: "magia", objetivo: idDe(S, c), rampa: A.RP.fuego }); golpear(S, c, n, `${r ? r.nombre : "El golpe"} alcanza a ${c.nombre}`); });
  }

  /* ---------- Después de cada victoria ---------- */
  function trasCombate(S, cb, sc, extra) {
    normalizar(S);
    const a = Math.max(0, S.acto);
    vivosC(S).forEach(c => {
      c.cubierto = false; c.carga = false;
      const cu = Math.min(c.hpMax - c.hp, Math.ceil(c.hpMax * 0.3));
      if (cu > 0) c.hp += cu;
      /* A cada carácter le gusta una cosa. */
      if (c.pers === "bruto" && (cb.elite || cb.jefe)) cambiarLealtad(S, c, 1, extra, "le encantan las peleas gordas");
      if (c.pers === "sanador" && !cb.caidos && Math.random() < 0.35) cambiarLealtad(S, c, 1, extra, "nadie ha caído");
      if (c.pers === "arcano" && cb.combos >= 2) cambiarLealtad(S, c, 1, extra, "le fascinan vuestros combos");
      if (c.botinPropio) { extra.push(`${c.nombre} se ha guardado ${c.botinPropio} po`); c.botinPropio = 0; }
      if (c.contrato !== null && c.contrato !== undefined) {
        c.contrato--;
        if (c.contrato <= 0) {
          if (c.temporal) despedir(S, c.clave, "temporal", extra);
          else if (c.lealtad >= 8) { c.contrato = null; extra.push(`${c.nombre} se queda gratis`); A.log(`${c.nombre}: «Se acabó el contrato… pero me quedo. Gratis. No se lo digáis a nadie.»`, "nivel"); }
          else if (!S.compaPend) S.compaPend = { clave: c.clave, tipo: "contrato" };
        }
      }
    });
    /* Lealtad por los suelos: se largan con vuestro oro. */
    vivosC(S).forEach(c => {
      if (c.lealtad > 1 || Math.random() >= 0.4 || (S.compaPend && S.compaPend.clave === c.clave)) return;
      const n = 8 + 4 * a;
      let total = 0;
      S.players.forEach(p => { const q = Math.min(p.oro, n); p.oro -= q; total += q; });
      S.sequito = S.sequito.filter(x => x !== c);
      S.compTraidores = (S.compTraidores || []).concat(c.clave);
      extra.push(`${c.nombre} se larga con ${total} po`);
      A.fx({ tipo: "anuncio", texto: `${c.nombre} se larga`, sub: `Con ${total} po vuestras`, tono: "ko" });
      A.log(`Mientras repartís el botín, ${c.nombre} desaparece… con ${total} po de vuestras bolsas.`, "ko");
    });
    /* De vez en cuando un compañero os pide algo. */
    S.compaCuenta = (S.compaCuenta || 0) + 1;
    if (!S.compaPend && vivosC(S).length && S.compaCuenta >= 2 && Math.random() < 0.3) {
      const c = azar(vivosC(S));
      S.compaPend = { clave: c.clave, tipo: c.pers };
    }
    if (S.compaPend && !sc.esJefe && !(S.siguiente || []).some(x => x.nodo === "compa")) {
      S.compaCuenta = 0;
      S.siguiente = [{ nodo: "compa" }].concat(S.siguiente || []);
    }
  }
  function alEmpezarActo(S) {
    normalizar(S);
    vivosC(S).forEach(c => { escalar(S, c, true); c.aguante = false; if (c.lealtad >= 5 && c.lealtad < 10 && Math.random() < 0.5) cambiarLealtad(S, c, 1, null, "un acto más juntos"); });
  }

  /* ---------- Escena: un compañero os pide algo (lealtad) ---------- */
  const o = (txt, t, fx, x) => Object.assign({ txt, stat: null, ok: { t, fx: fx || {} } }, x || {});
  function escena(S) {
    S = S || S_();
    const pend = S.compaPend;
    S.compaPend = null;
    const c = pend && lista(S).find(x => x.clave === pend.clave && !x.muerto);
    if (!c) return { tipo: "prueba", titulo: "Un rato de calma", texto: "Os sentáis un momento a recuperar el aliento.", opciones: [o("Seguir", "Seguís adelante.", {})] };
    const L = n => ({ [c.clave]: n }), a = Math.max(0, S.acto), parte = 6 + 3 * a, coste = (perfil(c.clave) || {}).coste || 10;
    const base = { tipo: "prueba", viaje: true, compa: c.clave };
    if (pend.tipo === "contrato") return Object.assign(base, { titulo: `${c.nombre}: fin del contrato`,
      texto: `${c.nombre} se cruza de brazos: «El trato era el que era. Si queréis que siga, pagad. Si no, aquí nos despedimos.»`,
      opciones: [o(`Renovar el contrato (−${coste} po c/u)`, `${c.nombre} se guarda las monedas: «Tres peleas más. Y luego hablamos.»`, { oro: -coste, compaContrato: c.clave, lealtad: L(1) }),
        o("Despedirse", `${c.nombre} cuenta su paga, asiente y se pierde por el camino.`, { compaAdios: c.clave })] });
    if (pend.tipo === "ladron") return Object.assign(base, { titulo: `${c.nombre} quiere su parte`,
      texto: `${c.nombre} se planta delante de la bolsa común: «Yo también he sangrado por esto. Mi parte. Ahora. O me la cobro yo cuando no miréis.»`,
      opciones: [o(`Darle su parte (−${parte} po c/u)`, `${c.nombre} cuenta las monedas dos veces y sonríe: «Así da gusto.»`, { oro: -parte, lealtad: L(2) }),
        o("Dejar que elija un recuerdo del botín", `Se queda vuestra mejor poción: «Para emergencias. Mías.»`, { pocion: -1, lealtad: L(1) }),
        o("Ni un cobre más", `${c.nombre} no dice nada. Pero ya no os mira igual.`, { lealtad: L(-2) })] });
    if (pend.tipo === "bruto") return Object.assign(base, { titulo: `${c.nombre} quiere elegir`,
      texto: `${c.nombre} señala unas huellas enormes que se meten en la maleza: «Siempre decidís vosotros. Hoy elijo yo. ¡Vamos a por eso!»`,
      opciones: [o("Dejarle elegir", `${c.nombre} ruge de alegría y se adentra en la maleza. Algo ruge de vuelta.`, { lealtad: L(2), combate: azar((A.ACTOS[a] || A.ACTOS[0]).enemigos), xp: 2 }),
        o("Hoy mandamos nosotros", `${c.nombre} da una patada a una piedra. «Aburridos.»`, { lealtad: L(-1) })] });
    if (pend.tipo === "sanador") return Object.assign(base, { titulo: `${c.nombre} no pasa de largo`,
      texto: `Un viajero herido gime junto al camino. ${c.nombre} ya se está arrodillando: «Necesito una de vuestras pociones. No me miréis así.»`,
      opciones: [(S.zurron && S.zurron.pocion > 0) ? o("Darle una poción", "El viajero se recupera y os bendice. Os sentís un poco mejores personas.", { pocion: -1, lealtad: L(2), moral: 1, xp: 3 }) : null,
        o("Ayudarle con lo que haya (−5 po c/u)", "Vendas, agua y unas monedas para el camino. El viajero llora de gratitud.", { oro: -5, lealtad: L(1), moral: 1 }),
        o("No hay tiempo", `${c.nombre} os mira largo rato antes de levantarse. No dice nada en todo el día.`, { lealtad: L(-2), moral: -1 })].filter(Boolean) });
    return Object.assign(base, { titulo: `${c.nombre} ha encontrado algo`,
      texto: `${c.nombre} se ha quedado embobado ante unas runas talladas en una piedra: «¡Dadme un rato! Una noche, como mucho. Esto puede cambiarlo todo.»`,
      opciones: [o("Acampar para que las estudie (−1 comida)", `Al amanecer, ${c.nombre} os enseña lo que ha descifrado: un truco que os sirve a todos.`, { comida: -1, lealtad: L(2), xp: 4, pm: 3 }),
        o("Seguir adelante", `${c.nombre} copia las runas a toda prisa en la manga. «Bárbaros.»`, { lealtad: L(-1) })] });
  }

  /* ---------- Efectos (aplicarFx de juego.js) ---------- */
  function aplicarFx(S, f, out, actor) {
    if (!S || !f) return;
    normalizar(S);
    const nombrados = f.lealtad ? Object.keys(f.lealtad) : [];
    if (f.lealtad) Object.keys(f.lealtad).forEach(k => {
      const cs = k === "*" ? vivosC(S) : vivosC(S).filter(c => c.clave === k);
      cs.forEach(c => cambiarLealtad(S, c, f.lealtad[k], out));
    });
    /* Decisiones morales: a cada uno le sientan de una manera. */
    if (f.moral && actor) vivosC(S).forEach(c => {
      if (nombrados.includes(c.clave)) return;
      const et = (perfil(c.clave) || {}).etica || 0;
      if (et) cambiarLealtad(S, c, Math.sign(f.moral) * et, out, f.moral * et > 0 ? "aprueba lo que habéis hecho" : "no le gusta lo que habéis hecho");
    });
    if (f.cadios) despedir(S, f.cadios, "historia", out);
    if (f.compaAdios) despedir(S, f.compaAdios, "contrato", out);
    if (f.compaContrato) { const c = vivosC(S).find(x => x.clave === f.compaContrato); if (c) c.contrato = (perfil(c.clave) || {}).combates || 3; }
  }

  /* ---------- Acciones desde la ficha (data-juego="comp") ---------- */
  function accion(v) {
    const S = S_();
    if (!S || S.combate) return;
    const [k, clave] = String(v).split(":"), c = vivosC(S).find(x => x.clave === clave);
    if (!c) return;
    if (k === "despedir") { despedir(S, clave, "despido"); A.guardar(); A.render(); return; }
    if (k === "oro") {
      const n = costeParte(S), marca = clavePaso(S);
      if (c.regalo === marca) return A.rechazar(`${c.nombre} ya ha recibido su parte en este tramo.`);
      if (S.players.some(p => p.alma > 0 && p.oro < n)) return A.rechazar("No tenéis oro suficiente para eso.");
      S.players.forEach(p => { p.oro = Math.max(0, p.oro - n); });
      c.regalo = marca;
      cambiarLealtad(S, c, c.codicia || (perfil(c.clave) || {}).codicia ? 3 : 2, null, "su parte del botín");
      A.fx({ tipo: "anuncio", texto: `${c.nombre} sonríe`, sub: `Su parte del botín · lealtad ${c.lealtad}/10`, tono: "cura" });
      A.guardar(); A.render();
    }
  }
  const costeParte = S => 6 + 3 * Math.max(0, S.acto);
  const clavePaso = S => `${S.acto}:${S.mapa ? S.mapa.fila : 0}`;

  /* ---------- Vista: escenario, grupo, turnos y ficha ---------- */
  function vista(S) {
    return lista(S).map(c => ({ nombre: c.nombre, corto: corto(c.nombre), look: c.look, hp: c.hp, max: c.hpMax, caido: !!c.muerto || c.hp <= 0, lealtad: c.lealtad, fila: "detras", estados: [] }));
  }
  /* Nombre corto para la placa del escenario: "Hermana Brena" → "Brena", "Gorrak Rompecráneos" → "Gorrak". */
  const corto = n => { const p = String(n || "").split(/[ ,(]/).filter(Boolean); return /^(hermana?|sor|fray|el|la|don|doña|sir|maese)$/i.test(p[0] || "") && p[1] ? p[1] : p[0] || ""; };
  const nombreTurno = (S, x) => ((lista(S)[x.k] || {}).nombre || "Compañero");
  const corazones = l => { const n = Math.round(l / 2); return "♥".repeat(n) + "♡".repeat(5 - n); };
  const retrato = (c, tam) => `<canvas class="retrato" data-tam="${tam}" data-look='${A.esc(JSON.stringify(c.look))}'></canvas>`;
  function cara(S, a) { const c = lista(S)[a.k]; return c ? retrato(c, 22) : "<b>?</b>"; }
  function htmlGrupo(S) {
    const cs = lista(S).filter(c => !c.muerto);
    if (!cs.length) return "";
    return `<div class="compa-col">${cs.map(c => {
      const pct = Math.round((100 * Math.max(0, c.hp)) / Math.max(1, c.hpMax));
      return `<button type="button" class="compa-mini h-${humor(c.lealtad).toLowerCase()}${pct <= 30 ? " grave" : ""}" data-ui="compania" aria-label="${A.esc(c.nombre)}, lealtad ${c.lealtad}">${retrato(c, 20)}<span class="cm-vida"><i style="width:${pct}%"></i></span><em>♥${c.lealtad}</em></button>`;
    }).join("")}</div>`;
  }
  function htmlModal(S, mio) {
    normalizar(S);
    const cs = vivosC(S), libre = mio && !S.combate, n = costeParte(S), marca = clavePaso(S);
    const fichas = cs.map(c => {
      const C = perfil(c.clave) || {}, P = PERS[c.pers] || PERS.bruto, pobre = S.players.some(p => p.alma > 0 && p.oro < n);
      return `<div class="compa-ficha h-${humor(c.lealtad).toLowerCase()}"><canvas class="retrato-grande" data-tam="72" data-look='${A.esc(JSON.stringify(c.look))}'></canvas>
        <div><h3>${A.esc(c.nombre)}</h3><p class="compa-rol">${P.rol}${c.contrato ? ` · contrato: ${c.contrato} combate${c.contrato > 1 ? "s" : ""}` : ""}</p>
        <p class="cifras">PG ${c.hp}/${c.hpMax} · CA ${c.ca} · ${c.bajas || 0} baja${c.bajas === 1 ? "" : "s"}</p>
        <p class="compa-leal"><span class="corazones">${corazones(c.lealtad)}</span> <b>${humor(c.lealtad)}</b> · ${c.lealtad}/10</p>
        <small>${A.esc(C.desc || "")}${c.lealtad <= 2 ? " <b class='ko'>No os quita ojo… ni a vuestras bolsas.</b>" : c.lealtad >= 8 ? " Daría la vida por vosotros (+2 al daño y aguanta un golpe mortal por acto)." : ""}</small></div></div>
        ${libre ? `<div class="menu dos">${A.boton(`data-juego="comp" data-v="oro:${c.clave}" data-tipo="apoyo"`, "Darle su parte", `−${n} po c/u`, c.regalo === marca ? "Ya la tiene en este tramo" : "Sube su lealtad", c.regalo === marca || pobre)}${A.boton(`data-juego="comp" data-v="despedir:${c.clave}"`, "Despedir", "", "Se va para siempre", false)}</div>` : ""}`;
    }).join("");
    const caidos = (S.compCaidos || []).map(x => A.esc(x.nombre)), idos = (S.compTraidores || []).map(k => A.esc((perfil(k) || { nombre: k }).nombre));
    return `<h2>Compañía</h2>${cs.length ? fichas : `<p class="quien">Nadie os acompaña ahora mismo. En el camino, en la taberna y en las mazmorras hay quien busca grupo (máximo ${MAX}).</p>`}
      ${!libre && cs.length ? `<p class="quien">${S.combate ? "En pleno combate no hay tiempo para charlas." : "Decide quien tiene el turno."}</p>` : ""}
      <p class="quien">La lealtad sube si respetáis lo que les importa: su parte del botín, sus caprichos y vuestras decisiones (a la gente de bien le gustan los actos nobles; a los pícaros, no tanto). Con la lealtad por los suelos pueden traicionaros.</p>
      ${caidos.length ? `<p class="quien">✝ Caídos: ${caidos.join(", ")}</p>` : ""}${idos.length ? `<p class="quien">Os dejaron tirados: ${idos.join(", ")}</p>` : ""}`;
  }

  /* Taberna: contratos en las tiendas (servicios). */
  const TABERNA = {
    taberna_brena: { nombre: "Recomendación: Hermana Brena", tipo: "servicio", efecto: "companero", companero: "brena", precio: 18, rareza: "raro", unico: true, desc: "El tabernero conoce a una clériga que busca grupo. Cura, reanima y os riñe." },
    taberna_gorrak: { nombre: "Recomendación: Gorrak", tipo: "servicio", efecto: "companero", companero: "gorrak", precio: 20, rareza: "raro", unico: true, desc: "Un semiorco que pega fuerte y piensa poco busca compañía." },
    taberna_lince: { nombre: "Recomendación: Lince", tipo: "servicio", efecto: "companero", companero: "lince", precio: 16, rareza: "raro", unico: true, desc: "Una ladrona mediana: remata a los heridos y vacía bolsillos." }
  };
  try {
    if (typeof DATOS !== "undefined" && DATOS.OBJETOS) Object.assign(DATOS.OBJETOS, TABERNA);
    if (typeof TIENDA !== "undefined" && TIENDA.SERVICIOS) Object.assign(TIENDA.SERVICIOS, TABERNA);
  } catch (e) { console.error(e); }

  return {
    NUEVOS, PERS, MAX,
    conectar(api) { A = api; },
    reclutar: (S, clave, datos, out) => reclutar(S, clave, datos, out),
    despedir: (S, clave, motivo, out) => despedir(S, clave, motivo, out),
    lealtad: (S, clave, n) => { const c = vivosC(S).find(x => x.clave === clave); if (c) cambiarLealtad(S, c, n); return c ? c.lealtad : null; },
    esta, disponible, hayHueco, vivos: vivosC, normalizar,
    alIniciarCombate, actuar, recibeGolpe, golpeArea, trasCombate, alEmpezarActo, escena, aplicarFx, accion,
    vista, nombreTurno, cara, htmlGrupo, htmlModal
  };
})();
