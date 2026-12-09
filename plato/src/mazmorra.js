/* Dados y Mazmorras · mazmorras de varias salas.
   Se carga antes de juego.js, que la llama desde unos pocos ganchos marcados con [MAZMORRA] y le da acceso a sus
   piezas con MAZMORRA.conectar(api).

   · Desde el Acto II, cada mapa tiene un camino opcional «Mazmorra» (MAZMORRA.insertar, justo después de generarMapa).
   · Dentro hay un grafo pequeño de 6 a 9 salas que se ve como minimapa: puerta cerrada con llave, trampas (tiradas
     para desactivarlas o esquivarlas), acertijos y palancas, combates con monstruos de la mazmorra del acto, un
     prisionero que se puede unir al grupo (companeros.js), un guardián (élite) y la cámara del tesoro al fondo.
   · El botín de la mazmorra (oro y objetos de cofres y alijos) va a una bolsa que se cobra al salir:
     retirarse a tiempo conserva lo encontrado; llegar al tesoro lo multiplica.
   · Cada sala se resuelve con las escenas de siempre (prueba, enigma, combate): al acabar, S.siguiente devuelve a la
     mazmorra ({ nodo: "mazmorra" }). Moverse entre salas se vota en línea como el resto de decisiones (jugada "maz").

   Estado (JSON plano): S.maz = { id, nombre, tema, estado: "umbral" | "dentro" | "fuera", salas: [{ x, y, t, nombre, fondo,
   hecho, visto, ... }], pasos: [{ a, b, llave }], pos, llaves: [], bolsa: { oro, objetos } }. */
const MAZMORRA = (() => {
  "use strict";
  let A = null;
  const S_ = () => (A ? A.S() : null);
  const azar = a => a[Math.floor(Math.random() * a.length)];
  const baraja = a => { const b = a.slice(); for (let k = b.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [b[k], b[j]] = [b[j], b[k]]; } return b; };
  const COLS = 4, FILAS = 4;

  /* ---------- Una mazmorra por acto (desde el II) ---------- */
  const TEMAS = {
    1: { nombre: "Las Criptas del Olvido", fondos: ["cripta", "sotano"], enemigos: ["esqueleto", "rata", "cubo", "mimico"],
      guardian: { clave: "esqueleto", nombre: "El Carcelero de Huesos", entra: "Un esqueleto enorme arrastra un manojo de llaves y una cadena con bola.", victoria: "El Carcelero se desmorona. Entre sus huesos, el manojo de llaves aún tintinea." },
      intro: "Una escalera cubierta de raíces baja hacia unas criptas que nadie visita desde hace siglos. Dicen que los nobles se enterraban con sus joyas.",
      salas: ["Sala de los nichos", "Pasillo de las calaveras", "Osario", "Capilla profanada", "Galería de columnas", "Celda inundada", "Escalera rota", "Cámara de los sarcófagos"] },
    2: { nombre: "Las Mazmorras de Varkhul", fondos: ["sotano", "cripta"], enemigos: ["armadura", "esqueleto", "lobo", "mimico"],
      guardian: { clave: "armadura", nombre: "El Caballero Hueco", entra: "Una armadura vacía se levanta de su pedestal. Dentro no hay nadie… y aun así respira.", victoria: "La armadura se desarma pieza a pieza. Lo que la movía se escapa como un suspiro." },
      intro: "Bajo el castillo, los calabozos de Varkhul. Los prisioneros que entraron nunca salieron, pero su oro sí se quedó abajo.",
      salas: ["Calabozo", "Sala de los grilletes", "Bodega de los toneles", "Armería oxidada", "Pozo del castillo", "Pasadizo de los guardias", "Sala del verdugo", "Cocina de la tropa"] },
    3: { nombre: "Las Minas de Ascua", fondos: ["mina", "forja", "guarida"], enemigos: ["kobold", "elemental", "golem"],
      guardian: { clave: "golem", nombre: "El Guardián de Magma", entra: "La pared se mueve: un gólem de roca fundida se despega de la veta y os cierra el paso.", victoria: "El gólem se enfría hasta quedar en piedra negra. En su pecho brilla un corazón de oro." },
      intro: "Las viejas minas enanas, abandonadas cuando el dragón despertó. La veta de oro sigue ahí… y algo la custodia.",
      salas: ["Galería de vagonetas", "Pozo de lava", "Veta de cristal", "Fundición abandonada", "Túnel del eco", "Puente de raíles", "Cámara de los picos", "Respiradero"] },
    4: { nombre: "El Nido de la Tejedora", fondos: ["telarana", "abismo", "ruinas"], enemigos: ["arana", "sombra", "diablillo"],
      guardian: { clave: "arana", nombre: "La Tejedora de Sombras", entra: "Del techo baja, despacio, una araña del tamaño de un carro. Teje mientras os mira.", victoria: "La Tejedora se encoge sobre sí misma. Sus hilos, sin ella, se deshacen como humo." },
      intro: "Una grieta del Abismo cubierta de seda. Los capullos que cuelgan del techo tienen forma de persona. Algunos todavía brillan con joyas.",
      salas: ["Cámara de capullos", "Puente de seda", "Pozo sin fondo", "Sala de los ojos", "Nido de huevos", "Galería de los ecos", "Altar de hilo", "Garganta negra"] }
  };
  const tema = acto => TEMAS[Math.min(4, Math.max(1, acto))];

  /* El camino de la mazmorra: un nodo de las filas 2 a 5 que fuera combate, suceso o misterio. */
  function insertar(mapa, acto) {
    if (!mapa || !mapa.filas || acto < 1) return;
    const T = tema(acto);
    const cand = [];
    mapa.filas.forEach((fila, f) => { if (f >= 2 && f <= 5 && fila.length >= 2) fila.forEach(n => { if (["combate", "evento", "misterio"].includes(n.tipo)) cand.push(n); }); });
    if (!cand.length) return;
    const n = azar(cand);
    n.tipo = "mazmorra"; n.fondo = T.fondos[0]; n.rasgo = null; n.clima = null; delete n.lugar;
    n.pista = azar(["Una escalera que baja a la oscuridad", "Un portón de hierro entreabierto", "Aire frío que sale de la tierra", "Huesos y monedas junto a una reja"]);
  }

  /* ---------- Generación: árbol de salas en una rejilla de 4×4 ---------- */
  function generar(S, id) {
    const a = Math.max(1, S.acto), T = tema(a);
    const N = Math.min(8, 5 + a + (Math.random() < 0.5 ? 1 : 0) - 1); /* sin contar el tesoro: 5–8 (+1 tesoro = 6–9) */
    const en = (x, y) => x >= 0 && y >= 0 && x < COLS && y < FILAS;
    const salas = [{ x: 1 + (Math.random() < 0.5 ? 1 : 0), y: FILAS - 1, padre: -1, dist: 0 }], pasos = [];
    const ocupada = (x, y) => salas.some(s => s.x === x && s.y === y);
    const libres = s => [[0, -1], [1, 0], [-1, 0], [0, 1]].map(([dx, dy]) => [s.x + dx, s.y + dy]).filter(([x, y]) => en(x, y) && !ocupada(x, y));
    for (let g = 0; salas.length < N && g < 200; g++) {
      const con = salas.filter(s => libres(s).length);
      if (!con.length) break;
      /* Se prefiere crecer hacia arriba (más hondo) y desde las salas más lejanas. */
      const s = Math.random() < 0.6 ? con.slice().sort((p, q) => q.dist - p.dist)[0] : azar(con);
      const ls = libres(s), arriba = ls.filter(([, y]) => y < s.y);
      const [x, y] = arriba.length && Math.random() < 0.55 ? azar(arriba) : azar(ls);
      salas.push({ x, y, padre: salas.indexOf(s), dist: s.dist + 1 });
      pasos.push({ a: salas.indexOf(s), b: salas.length - 1, llave: null });
    }
    /* El guardián, en la sala más honda con sitio al lado para la cámara del tesoro. */
    const lejos = salas.map((s, i) => i).filter(i => i > 0).sort((p, q) => salas[q].dist - salas[p].dist);
    let jefe = lejos.find(i => libres(salas[i]).length);
    if (jefe === undefined) jefe = lejos[0];
    const hueco = libres(salas[jefe]);
    let tesoro;
    if (hueco.length) {
      const [x, y] = azar(hueco);
      salas.push({ x, y, padre: jefe, dist: salas[jefe].dist + 1 });
      tesoro = salas.length - 1;
      pasos.push({ a: jefe, b: tesoro, llave: null });
    } else { tesoro = jefe; jefe = salas[jefe].padre > 0 ? salas[jefe].padre : jefe; }
    salas.forEach(s => { s.t = "vacia"; });
    salas[0].t = "entrada"; salas[tesoro].t = "tesoro"; if (jefe !== tesoro) salas[jefe].t = "jefe";
    /* La puerta del guardián está cerrada: la llave está en otra sala que no esté detrás. */
    const pj = pasos.find(p => p.b === jefe);
    /* Todo lo que cuelga del guardián queda detrás de su puerta (ahí no puede estar la llave). */
    const detras = new Set(salas.map((s, i) => i).filter(i => { for (let k = i; k >= 0; k = salas[k].padre) if (k === jefe) return true; return false; }).concat(tesoro));
    const resto = salas.map((s, i) => i).filter(i => !detras.has(i) && i !== 0);
    if (pj && resto.length) {
      pj.llave = "hierro";
      const camino = new Set(); for (let i = salas[jefe].padre; i > 0; i = salas[i].padre) camino.add(i);
      const fuera = resto.filter(i => !camino.has(i));
      salas[azar(fuera.length ? fuera : resto)].t = "llave";
    }
    const tipos = baraja(["combate", "trampa", "acertijo", "prisionero"]).concat(baraja(["combate", "palancas", "fuente", "cofre", "trampa", "combate"]));
    resto.filter(i => salas[i].t === "vacia").forEach((i, k) => { salas[i].t = tipos[k] || "vacia"; });
    /* Al menos un combate antes del guardián. */
    if (!salas.some(s => s.t === "combate")) { const v = resto.find(i => !["llave"].includes(salas[i].t)); if (v !== undefined) salas[v].t = "combate"; }
    const nombres = baraja(T.salas);
    salas.forEach((s, i) => {
      s.nombre = s.t === "entrada" ? "La entrada" : s.t === "tesoro" ? "La cámara del tesoro" : s.t === "jefe" ? `La guarida del guardián` : nombres[i % nombres.length];
      s.fondo = i === 0 ? T.fondos[0] : s.t === "jefe" || s.t === "tesoro" ? T.fondos[T.fondos.length - 1] : azar(T.fondos);
      s.hecho = s.t === "entrada" || s.t === "vacia"; s.visto = i === 0; s.visitada = i === 0;
      delete s.padre;
      if (s.t === "combate") s.enemigo = azar(T.enemigos.filter(k => A.ENEMIGOS[k]));
      if (s.t === "cofre") { s.trampa = Math.random() < 0.3; s.objeto = Math.random() < 0.45; }
      if (s.t === "palancas") s.buena = Math.floor(Math.random() * 3);
      if (s.t === "trampa") s.clase = azar(Object.keys(TRAMPAS));
      if (s.t === "acertijo") s.acertijo = Math.floor(Math.random() * ACERTIJOS.length);
    });
    return { id, nombre: T.nombre, tema: a, estado: "umbral", salas, pasos, pos: 0, llaves: [], bolsa: { oro: 0, objetos: 0 } };
  }

  /* ---------- Contenido de las salas ---------- */
  const TRAMPAS = {
    dardos: { titulo: "Losas con agujeros", texto: "Las paredes están llenas de agujeritos y el suelo de losas sueltas. Huele a aceite y a veneno viejo.",
      ops: [["Buscar el mecanismo y desactivarlo", "raz", "Un clic seco: los dardos se quedan dentro de la pared.", "¡Fiuuu! Una lluvia de dardos os acribilla."],
        ["Cruzar a la carrera", "ani", "Pasáis antes de que el primer dardo salga.", "Demasiado lentos: los dardos os alcanzan."],
        ["Avanzar pegados a la pared, losa a losa", "tem", "Paso a paso, sin pisar ni una losa suelta.", "Una losa cede bajo vuestros pies."]] },
    foso: { titulo: "El suelo cede", texto: "Una alfombra podrida cubre todo el suelo de la sala. Debajo, algo suena hueco.",
      ops: [["Tantear el suelo con una lanza", "tem", "Encontráis el borde del foso y lo rodeáis.", "El suelo se hunde: caéis entre pinchos."],
        ["Saltar por encima", "ani", "Un salto limpio por encima del foso.", "Os quedáis cortos y os agarráis al borde como podéis."],
        ["Calcular dónde están los apoyos", "raz", "Las vigas siguen ahí: cruzáis por encima.", "Las cuentas no salen: crack."]] },
    gas: { titulo: "Niebla verdosa", texto: "De unas rejillas del suelo sale un vapor verde que pica en los ojos. Al fondo, la salida.",
      ops: [["Taparse la boca y cruzar aguantando la respiración", "ani", "Salís al otro lado tosiendo, pero enteros.", "Tragáis demasiado gas."],
        ["Buscar la válvula que lo cierra", "raz", "Una rueda oxidada detrás de una losa: el gas se detiene.", "Tocáis lo que no debíais y sale más gas."],
        ["Esperar a que se disipe, rezando", "tem", "La niebla baja y pasáis sin problema.", "La niebla no baja. Al final cruzáis igual."]] },
    pendulo: { titulo: "Cuchillas que oscilan", texto: "Tres cuchillas enormes cuelgan del techo y barren el pasillo de lado a lado. Tic, tac.",
      ops: [["Contar el ritmo y pasar entre ellas", "tem", "Tic, tac… ¡ahora! Pasáis uno a uno.", "Alguien se adelanta un segundo."],
        ["Atascar el mecanismo", "raz", "Una cuña en el engranaje y las cuchillas se paran en seco.", "El engranaje escupe la cuña."],
        ["Bloquearlas con el escudo y empujar", "ani", "¡Clang! Las cuchillas rebotan y pasáis.", "El golpe os tira al suelo."]] }
  };
  const ACERTIJOS = [
    { p: "Cuanto más le quitas, más grande se hace. ¿Qué es?", r: ["Un agujero", "Una deuda", "Una sombra", "Un río"] },
    { p: "Vuela sin alas y llora sin ojos. ¿Qué es?", r: ["Una nube", "Un fantasma", "Un murciélago", "El viento"] },
    { p: "Tengo ciudades sin casas, ríos sin agua y bosques sin árboles. ¿Qué soy?", r: ["Un mapa", "Un sueño", "Un desierto", "Un tapiz"] },
    { p: "Si me nombras, desaparezco. ¿Quién soy?", r: ["El silencio", "Un secreto", "La oscuridad", "Un nombre"] },
    { p: "Cuanto más seca, más moja. ¿Qué es?", r: ["La toalla", "La arena", "La sal", "La esponja"] },
    { p: "Tiene dientes y no muerde, tiene cabeza y no piensa. ¿Qué es?", r: ["Un ajo", "Una llave", "Un peine", "Una sierra"] },
    { p: "Todos me pisan, pero yo no piso a nadie; todos preguntan por mí y yo no pregunto por nadie. ¿Qué soy?", r: ["El camino", "La sombra", "El suelo de la taberna", "La alfombra"] }
  ];
  const o = (txt, t, fx, x) => Object.assign({ txt, stat: null, ok: { t, fx: fx || {} } }, x || {});
  const tr = (txt, stat, cd, okT, okFx, koT, koFx) => ({ txt, stat, cd, ok: { t: okT, fx: okFx || {} }, ko: { t: koT, fx: koFx || {} } });
  function escenaSala(S, i) {
    const M = S.maz, s = M.salas[i], a = Math.max(1, S.acto), T = tema(M.tema), mz = extra => ({ maz: Object.assign({ sala: i }, extra || {}) });
    const base = { fondo: s.fondo, titulo: s.nombre, mazmorra: M.nombre };
    if (s.t === "combate") {
      const k = s.enemigo && A.ENEMIGOS[s.enemigo] ? s.enemigo : azar(T.enemigos.filter(x => A.ENEMIGOS[x]));
      return Object.assign(base, { tipo: "combate", enemigo: k, titulo: `${s.nombre}: ${A.ENEMIGOS[k].nombre}`,
        victoria: { t: azar(["La sala queda en silencio. Solo se oye gotear el agua.", "Los restos del enemigo se quedan en la penumbra. Seguís adelante.", "Ganáis la sala. Algo más hondo os ha oído."]), fx: Object.assign({ xp: 5 + 2 * a, oro: 6 + 3 * a }, mz()) } });
    }
    if (s.t === "jefe") {
      const G = T.guardian, k = A.ENEMIGOS[G.clave] ? G.clave : T.enemigos[0];
      return Object.assign(base, { tipo: "combate", esElite: true, enemigo: k, titulo: G.nombre, guardian: G.nombre, texto: G.entra,
        victoria: { t: G.victoria, fx: Object.assign({ xp: 10 + 3 * a, oro: 12 + 4 * a }, mz({ bolsa: { oro: 10 + 5 * a } })) } });
    }
    if (s.t === "trampa") {
      const Tr = TRAMPAS[s.clase] || TRAMPAS.dardos, cd = 10 + a, dano = -(3 + a);
      return Object.assign(base, { tipo: "prueba", titulo: `${s.nombre}: ${Tr.titulo.toLowerCase()}`, texto: Tr.texto,
        opciones: Tr.ops.map(([txt, st, okT, koT], k) => tr(txt, st, cd + (k === 1 ? 1 : 0), okT, Object.assign({ xp: 3 }, mz(k === 0 ? { bolsa: { oro: 4 + 2 * a } } : null)), koT, Object.assign({ almaTodos: dano }, mz()))) });
    }
    if (s.t === "acertijo") {
      const Q = ACERTIJOS[s.acertijo % ACERTIJOS.length], buena = Q.r[0], res = baraja(Q.r);
      return Object.assign(base, { tipo: "enigma", titulo: `${s.nombre}: la puerta que habla`, texto: `Una cara de piedra abre los ojos en mitad de la pared y retumba: «${Q.p}»`,
        respuestas: res, correcta: res.indexOf(buena),
        ok: { t: "La cara sonríe y la pared se abre: detrás hay un hueco lleno de monedas.", fx: Object.assign({ xp: 4 }, mz({ bolsa: { oro: 12 + 5 * a, objetos: Math.random() < 0.35 ? 1 : 0 } })) },
        ko: { t: "«Error», dice la cara, y escupe una llamarada antes de cerrar los ojos para siempre.", fx: Object.assign({ almaTodos: -(2 + a) }, mz()) } });
    }
    if (s.t === "palancas") {
      const pos = ["la de la izquierda", "la del centro", "la de la derecha"], q = A.hayClase("picaro", "explorador", "mago");
      const pista = q ? ` ${q.nombre} se fija en que ${pos[s.buena]} tiene el mango más gastado que las otras.` : "";
      const bien = { t: "La reja sube con un chirrido: detrás, un alijo olvidado.", fx: Object.assign({ xp: 3 }, mz({ bolsa: { oro: 10 + 5 * a, objetos: 1 } })) };
      const mal = { t: "¡Clac! Se abre una trampilla y os llueven piedras. La reja no se mueve.", fx: Object.assign({ almaTodos: -(2 + a) }, mz()) };
      return Object.assign(base, { tipo: "prueba", titulo: `${s.nombre}: tres palancas`, texto: `Tres palancas oxidadas junto a una reja. Tras ella se adivina el brillo de algo valioso.${pista}`,
        opciones: pos.map((t, k) => ({ txt: `Bajar ${t}`, stat: null, ok: k === s.buena ? bien : mal })).concat([tr("Forzar la reja a lo bruto", "ani", 14 + a, "Los barrotes ceden. El alijo es vuestro.", bien.fx, "La reja ni se inmuta. Os hacéis daño en los hombros.", Object.assign({ almaTodos: -2 }, mz()))]) });
    }
    if (s.t === "prisionero") {
      const k = candidatoPrisionero(S), C = k && A.COMPANEROS[k];
      if (!C) return Object.assign(base, { tipo: "prueba", titulo: `${s.nombre}: una celda`, texto: "En una celda, un esqueleto abraza un saquito. Ya no lo va a necesitar.",
        opciones: [o("Coger el saquito", "Dentro hay monedas y una poción.", Object.assign({ pocion: 1 }, mz({ bolsa: { oro: 8 + 3 * a } })))] });
      const hueco = typeof COMPANEROS_X === "undefined" || COMPANEROS_X.hayHueco(S);
      return Object.assign(base, { tipo: "prueba", titulo: `${s.nombre}: alguien en la celda`, texto: `Entre barrotes oxidados, ${C.nombre} os mira con los ojos hinchados: «¡Sacadme de aquí! Os lo pagaré. De la forma que sea.»`,
        opciones: [hueco ? o(`Liberar a ${C.nombre} y que se una`, `${C.nombre} se frota las muñecas: «No lo olvidaré.» Y lo dice en serio.`, Object.assign({ companero: k, lealtad: { [k]: 2 }, xp: 2 }, mz())) : null,
          o("Liberarle y dejarle marchar", "Os da las gracias, una poción que escondía y se pierde corriendo hacia la salida.", Object.assign({ moral: 1, pocion: 1, xp: 3 }, mz())),
          o("Dejarle ahí", "Sus gritos os acompañan un buen rato por los pasillos.", Object.assign({ moral: -1 }, mz({ bolsa: { oro: 5 + 2 * a } })))].filter(Boolean) });
    }
    if (s.t === "fuente") return Object.assign(base, { tipo: "prueba", titulo: `${s.nombre}: una fuente`, texto: "Un caño de bronce con cara de león echa agua en una pila. En la oscuridad, el agua brilla un poco.",
      opciones: [tr("Beber", "tem", 10 + a, "El agua está fría y limpia: os sentís como nuevos.", Object.assign({ curaPct: 0.35 }, mz()), "Sabe a hierro… y a algo peor.", Object.assign({ almaTodos: -3 }, mz())),
        o("Llenar un frasco", "Por si acaso. Nunca se sabe.", Object.assign({ pocion: 1 }, mz())), o("Ni tocarla", "Mejor no tentar a la suerte.", mz())] });
    if (s.t === "cofre") {
      const oro = 8 + 4 * a, botin = { oro, objetos: s.objeto ? 1 : 0 };
      return Object.assign(base, { tipo: "prueba", titulo: `${s.nombre}: un cofre`, texto: "Un cofre de hierro entre los escombros. Tiene el candado roto… o eso parece.",
        opciones: [s.trampa ? o("Abrirlo sin más", "¡Una aguja envenenada en la cerradura! Al menos el botín sigue ahí.", Object.assign({ almaTodos: -(2 + a) }, mz({ bolsa: botin }))) : o("Abrirlo sin más", "La tapa cede: monedas y algo más.", mz({ bolsa: botin })),
          tr("Examinarlo antes de tocarlo", "raz", 10 + a, s.trampa ? "Una aguja escondida en la cerradura: la desmontáis y abrís sin peligro." : "No hay trampa. Lo abrís con calma.", Object.assign({ xp: 2 }, mz({ bolsa: botin })),
            "No veis nada raro… y la aguja os pincha igual.", Object.assign(s.trampa ? { almaTodos: -(2 + a) } : {}, mz({ bolsa: botin })))] });
    }
    if (s.t === "llave") return Object.assign(base, { tipo: "prueba", titulo: `${s.nombre}: la llave de hierro`, texto: "Un esqueleto sentado en un trono de huesos lleva colgada del cuello una llave de hierro enorme. Parece dormido. Los esqueletos no duermen.",
      opciones: [tr("Cogerla con mucho cuidado", "tem", 10 + a, "Ni un crujido. La llave es vuestra.", Object.assign({ xp: 2 }, mz({ llave: "hierro" })), "El trono se derrumba encima de vosotros… pero tenéis la llave.", Object.assign({ almaTodos: -(2 + a) }, mz({ llave: "hierro" }))),
        tr("Arrancarla de un tirón", "ani", 9 + a, "¡Zas! La cabeza del esqueleto rueda por el suelo. La llave, en vuestra mano.", mz({ llave: "hierro" }), "El esqueleto os muerde la mano antes de deshacerse. Tenéis la llave.", Object.assign({ almaTodos: -(1 + a) }, mz({ llave: "hierro" })))] });
    return null;
  }
  function candidatoPrisionero(S) {
    const X = typeof COMPANEROS_X !== "undefined" ? COMPANEROS_X : null;
    const libre = k => A.COMPANEROS[k] && (!X || X.disponible(S, k));
    const nuevos = ["brena", "gorrak", "lince"].filter(libre);
    if (nuevos.length) return azar(nuevos);
    const viejos = ["ulrika", "fizwick", "thrain", "sauce"].filter(libre);
    return viejos.length ? azar(viejos) : null;
  }

  /* ---------- Escena principal (crearEscena("mazmorra")) ---------- */
  function escena(S) {
    S = S || S_();
    const id = `${S.acto}:${S.mapa ? S.mapa.fila : 0}:${S.mapa ? S.mapa.col : 0}`;
    if (!S.maz || S.maz.id !== id) S.maz = generar(S, id);
    const M = S.maz, s = M.salas[M.pos];
    return { tipo: "mazmorra", titulo: M.estado === "umbral" ? M.nombre : s.nombre, fondo: s.fondo, mazmorra: M.nombre };
  }
  const vecinos = (M, i) => M.pasos.filter(p => p.a === i || p.b === i).map(p => ({ j: p.a === i ? p.b : p.a, p }));
  const DIR = (M, i, j) => { const a = M.salas[i], b = M.salas[j]; return b.y < a.y ? "Norte" : b.y > a.y ? "Sur" : b.x > a.x ? "Este" : "Oeste"; };
  const ICONO = { entrada: "mz_escalera", combate: "combate", jefe: "elite", tesoro: "tesoro", trampa: "mz_trampa", acertijo: "evento", palancas: "mz_palanca", prisionero: "mz_cadenas", fuente: "mz_fuente", cofre: "oro", llave: "mz_llave", vacia: "" };
  const QUE = { combate: "Monstruos", jefe: "Guardián", tesoro: "Tesoro", trampa: "Trampa", acertijo: "Acertijo", palancas: "Palancas", prisionero: "Prisionero", fuente: "Fuente", cofre: "Cofre", llave: "Llave", vacia: "Pasillo", entrada: "Salida" };
  /* Lo que se adivina desde la puerta: el guardián y el tesoro se ven; lo demás, solo al entrar. */
  const seVe = s => s.visitada || s.t === "jefe" || s.t === "tesoro";
  const DESC = {
    entrada: "La escalera por la que bajasteis. Por ahí se vuelve a la luz.", vacia: "Un pasillo húmedo. El eco de vuestros pasos se pierde a lo lejos.",
    combate: "Restos de la pelea por el suelo.", jefe: "La guarida del guardián, ahora en silencio.", trampa: "La trampa ya no es un peligro.",
    acertijo: "La cara de piedra ya no habla.", palancas: "Las tres palancas, quietas para siempre.", prisionero: "Una celda vacía.", fuente: "El agua sigue manando.",
    cofre: "Un cofre vacío.", llave: "Un trono de huesos sin nadie encima.", tesoro: "Oro hasta las rodillas."
  };
  function render(el, cx) {
    const S = S_(), M = S && S.maz;
    if (!M) { el.innerHTML = ""; return; }
    const T = tema(M.tema), s = M.salas[M.pos], b = A.boton;
    const v = (k, chip) => cx.conVotos("maz", k, chip), vot = k => (A.votosDe("maz", k).mio ? ' data-votado="1"' : "");
    if (M.estado === "umbral") {
      el.innerHTML = `<p class="sello mazmorra">Mazmorra · ${M.salas.length} salas</p><h2>${A.esc(M.nombre)}</h2><p class="texto">${T.intro}</p>
        <ul class="maz-reglas"><li>Al fondo espera <b>${A.esc(T.guardian.nombre)}</b>, tras una puerta cerrada con llave.</li><li>Trampas, acertijos y monstruos. Lo que encontréis va a la bolsa: si os retiráis, os lo quedáis.</li><li>Ahí dentro no se puede acampar.</li></ul>
        ${cx.quienV("Decide")}<div class="menu">${b(`data-juego="maz" data-v="entrar" data-tipo="apoyo"${vot("entrar")}`, "Bajar a la mazmorra", v("entrar", ""), "Botín grande… si salís", cx.offV)}${b(`data-juego="maz" data-v="salir"${vot("salir")}`, "Pasar de largo", v("salir", ""), "Volver al mapa", cx.offV)}</div>`;
      A.pintarIconos(el);
      return;
    }
    const ady = vecinos(M, M.pos), tieneLlave = M.llaves.includes("hierro");
    /* Minimapa: rejilla con las salas vistas, pasillos y puertas. */
    const xs = M.salas.map(q => q.x), ys = M.salas.map(q => q.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const W = x1 - x0 + 1, H = y1 - y0 + 1, px = x => ((x - x0 + 0.5) / W) * 100, py = y => ((y - y0 + 0.5) / H) * 100;
    const visible = i => M.salas[i].visto;
    const lineas = M.pasos.filter(p => visible(p.a) && visible(p.b)).map(p => {
      const A_ = M.salas[p.a], B_ = M.salas[p.b], h = A_.y === B_.y;
      const l = Math.min(px(A_.x), px(B_.x)), t = Math.min(py(A_.y), py(B_.y));
      const st = h ? `left:${l}%;top:${py(A_.y)}%;width:${Math.abs(px(A_.x) - px(B_.x))}%` : `left:${px(A_.x)}%;top:${t}%;height:${Math.abs(py(A_.y) - py(B_.y))}%`;
      return `<i class="maz-paso ${h ? "h" : "v"}${p.llave ? " cerrada" : ""}" style="${st}">${p.llave ? `<canvas data-icono="mz_candado" data-tam="14"></canvas>` : ""}</i>`;
    }).join("");
    const celdas = M.salas.map((q, i) => {
      if (!q.visto) return "";
      const aqui = i === M.pos, vec = ady.find(x => x.j === i), cerrada = vec && vec.p.llave && !tieneLlave, ic = seVe(q) ? ICONO[q.t] : q.hecho ? "" : "misterio";
      const vt = vec ? A.votosDe("maz", "ir:" + i) : { n: 0 };
      const attrs = vec && !cx.offV && !cerrada && !(!s.hecho && !q.visitada) ? `data-juego="maz" data-v="ir:${i}"${vt.mio ? ' data-votado="1"' : ""}` : "disabled";
      return `<button type="button" class="maz-sala${aqui ? " aqui" : ""}${q.hecho ? " hecha" : ""}${q.visitada ? "" : " nueva"}${vec ? " ady" : ""}${cerrada ? " cerrada" : ""} t-${seVe(q) ? q.t : "oculta"}" style="left:${px(q.x)}%;top:${py(q.y)}%" ${attrs} aria-label="${A.esc(q.visitada ? q.nombre : "Sala sin explorar")}">
        ${ic ? `<canvas data-icono="${ic}" data-tam="${q.t === "tesoro" || q.t === "jefe" ? 22 : 18}"></canvas>` : "<b>·</b>"}${aqui ? `<em class="maz-aqui">▼</em>` : ""}${vt.n ? `<span class="votos">${vt.n}</span>` : ""}</button>`;
    }).join("");
    const mapa = `<div class="maz-mapa" style="aspect-ratio:${W} / ${H}">${lineas}${celdas}</div>`;
    const pend = !s.hecho;
    const bolsa = [M.bolsa.oro ? `${M.bolsa.oro} po` : "", M.bolsa.objetos ? `${M.bolsa.objetos} objeto${M.bolsa.objetos > 1 ? "s" : ""}` : "", tieneLlave ? "llave de hierro" : ""].filter(Boolean).join(" · ") || "vacía";
    const salidas = ady.map(({ j, p }) => {
      const q = M.salas[j], cerrada = p.llave && !tieneLlave;
      const tit = `${DIR(M, M.pos, j)}: ${q.visitada ? A.esc(q.nombre) : seVe(q) ? QUE[q.t] : "Sala sin explorar"}`;
      const sub = cerrada ? "Puerta cerrada · hace falta una llave" : p.llave ? "Abrís la puerta con la llave de hierro" : q.visitada ? (q.hecho ? "Ya explorada" : "Queda algo pendiente") : q.t === "jefe" ? "Algo grande respira ahí dentro" : q.t === "tesoro" ? "Brilla al fondo" : "¿Qué habrá?";
      return b(`data-juego="maz" data-v="ir:${j}"${vot("ir:" + j)}`, tit, v("ir:" + j, cerrada ? "Cerrada" : ""), pend && !q.visitada ? "Primero, lo de esta sala (o retroceded)" : sub, cx.offV || cerrada || (pend && !q.visitada));
    }).join("");
    el.innerHTML = `<p class="sello mazmorra">${A.esc(M.nombre)}</p><h2>${A.esc(s.nombre)}</h2>
      <div class="maz-cuerpo">${mapa}<div class="maz-info"><p class="texto">${pend ? "Lo que hay aquí sigue esperándoos." : DESC[s.t] || ""}</p><p class="maz-bolsa"><canvas data-icono="oro" data-tam="16"></canvas><span>Bolsa: <b>${bolsa}</b></span></p></div></div>
      ${cx.quienV("Decide")}<div class="menu">${pend ? b(`data-juego="maz" data-v="sala" data-tipo="ataque"${vot("sala")}`, s.t === "combate" || s.t === "jefe" ? "¡A por ellos!" : "Enfrentarse a lo que hay", v("sala", ""), "No se puede seguir sin resolver esta sala", cx.offV) : ""}${salidas}
      ${b(`data-juego="maz" data-v="salir"${vot("salir")}`, "Retirarse con el botín", v("salir", ""), `Salís con lo que lleváis (${bolsa})`, cx.offV)}</div>`;
    A.pintarIconos(el);
  }

  /* ---------- Jugadas (data-juego="maz") ---------- */
  function sub(S, sc) {
    S.siguiente = [{ nodo: "mazmorra" }].concat((S.siguiente || []).filter(x => x.nodo !== "mazmorra"));
    S.esc = sc; S.fase = "elegir"; S.resultado = null; S.botin = [];
    A.log(`${S.maz.nombre} · ${sc.titulo}`, "esc");
    if (sc.tipo === "combate") {
      if (sc.texto) A.fx({ tipo: "anuncio", texto: sc.guardian || sc.titulo, sub: sc.texto, tono: "ko" });
      A.iniciarCombate(sc);
      /* El guardián lleva su nombre (más el apellido de élite). */
      const r = S.combate && S.combate.rivales[0];
      if (r && sc.guardian) { r.nombre = sc.guardian + (r.mod ? ` ${r.mod.nombre}` : ""); A.guardar(); A.render(); }
      return;
    }
    if (sc.tipo === "prueba") A.opcionDeClase(sc);
    A.guardar(); A.render();
  }
  function entrarSala(S, i) {
    const M = S.maz, s = M.salas[i];
    if (s.t === "tesoro") return salir(S, true);
    const sc = escenaSala(S, i);
    if (!sc) { s.hecho = true; A.guardar(); return A.render(); }
    sub(S, sc);
  }
  function irA(S, j) {
    const M = S.maz, s = M.salas[M.pos];
    const v = vecinos(M, M.pos).find(x => x.j === j);
    if (!v || (!s.hecho && !M.salas[j].visitada)) return;
    if (v.p.llave) {
      if (!M.llaves.includes(v.p.llave)) return A.rechazar("La puerta está cerrada. Hace falta una llave.");
      v.p.llave = null;
      A.log("La llave de hierro gira con un chasquido y la puerta se abre.", "ok");
      A.fx({ tipo: "anuncio", texto: "¡La puerta se abre!", sub: "La llave de hierro encaja", tono: "turno" });
    }
    M.pos = j;
    const q = M.salas[j];
    q.visitada = true; q.visto = true;
    vecinos(M, j).forEach(x => { M.salas[x.j].visto = true; });
    const nd = A.nodoActual(); if (nd) nd.fondo = q.fondo;
    A.sonar("pasos");
    A.fx({ tipo: "viaje" });
    if (!q.hecho) return entrarSala(S, j);
    S.esc = escena(S);
    A.guardar(); A.render();
  }
  function salir(S, completa) {
    const M = S.maz, a = Math.max(1, S.acto), efectos = [];
    if (completa) {
      M.bolsa.oro += 25 + 12 * a; M.bolsa.objetos += 2;
      const libres = Object.keys(A.RELIQUIAS).filter(k => !(S.reliquias || []).includes(k) && !A.RELIQUIAS[k].maldita);
      if (libres.length) A.ganarReliquia(azar(libres), efectos);
      efectos.push(...A.aplicarFx({ xp: 6 + 2 * a }));
      M.salas.forEach(q => { if (q.t === "tesoro") { q.hecho = true; q.visitada = true; } });
    }
    if (M.bolsa.oro) efectos.unshift(...A.aplicarFx({ oro: M.bolsa.oro }));
    S.botin = [];
    for (let k = 0; k < M.bolsa.objetos; k++) S.botin.push(A.sacarBotin(completa || Math.random() < 0.4));
    if (S.botin.length) { A.anunciarBotin(); efectos.push(`${S.botin.length} objeto${S.botin.length > 1 ? "s" : ""} de la bolsa`); }
    const vacia = !M.bolsa.oro && !M.bolsa.objetos && !completa;
    M.estado = "fuera";
    S.siguiente = (S.siguiente || []).filter(x => x.nodo !== "mazmorra");
    S.esc = Object.assign(escena(S), { titulo: completa ? "La cámara del tesoro" : `Salís de ${M.nombre.replace(/^(Las|Los|El|La) /, x => x.toLowerCase())}` });
    S.fase = "resultado";
    S.resultado = { ok: true, tipo: vacia ? "huida" : "cofre", linea: null, efectos,
      texto: completa ? "Monedas de mil reinos, joyas de muertos ilustres y algo que aún late con magia. Cargáis todo lo que podéis y subís a la luz." : vacia ? "Subís las escaleras con las manos vacías. Al menos seguís enteros." : "Mejor salir con algo que no salir. Subís a la luz con la bolsa a cuestas." };
    A.log(completa ? `¡Tesoro de ${M.nombre}!` : `Os retiráis de ${M.nombre}.`, "ok");
    if (completa) { A.fx({ tipo: "victoria" }); A.fx({ tipo: "anuncio", texto: "¡El tesoro de la mazmorra!", sub: M.nombre, tono: "turno" }); A.sonar("botin"); }
    A.guardar(); A.render();
  }
  function accion(v) {
    const S = S_(), M = S && S.maz;
    if (!M || !S.esc || S.esc.tipo !== "mazmorra" || S.fase === "resultado" || S.combate) return;
    const [k, n] = String(v).split(":");
    if (k === "entrar" && M.estado === "umbral") {
      M.estado = "dentro";
      vecinos(M, 0).forEach(x => { M.salas[x.j].visto = true; });
      A.log(`Bajáis a ${M.nombre.replace(/^(Las|Los|El|La) /, x => x.toLowerCase())}.`, "esc");
      A.fx({ tipo: "anuncio", texto: M.nombre, sub: "La luz se queda atrás", tono: "turno" });
      S.esc = escena(S);
      A.guardar(); return A.render();
    }
    if (k === "salir") {
      if (M.estado === "umbral") { M.estado = "fuera"; A.log("Pasáis de largo. Hay puertas que es mejor no abrir.", "esc"); return (S.siguiente || []).length ? A.procesarSiguiente() : A.volverAlMapa(); }
      return salir(S, false);
    }
    if (M.estado !== "dentro") return;
    if (k === "sala" && !M.salas[M.pos].hecho) return entrarSala(S, M.pos);
    if (k === "ir") return irA(S, +n);
  }

  /* ---------- Efectos de las salas (aplicarFx de juego.js) ---------- */
  function aplicarFx(S, f, out) {
    if (!S || !f || !f.maz || !S.maz) return;
    const M = S.maz, z = f.maz, s = M.salas[z.sala];
    if (s) s.hecho = true;
    if (z.llave && !M.llaves.includes(z.llave)) { M.llaves.push(z.llave); out.push("Llave de hierro"); }
    if (z.bolsa) {
      if (z.bolsa.oro) { M.bolsa.oro += z.bolsa.oro; out.push(`+${z.bolsa.oro} po a la bolsa`); }
      if (z.bolsa.objetos) { M.bolsa.objetos += z.bolsa.objetos; out.push("+1 objeto a la bolsa"); }
    }
  }
  /* Texto del botón de seguir tras una sala. */
  const etiquetaSeguir = S => (S && S.maz && S.maz.estado === "dentro" && (S.siguiente || []).some(x => x.nodo === "mazmorra") ? "Seguir explorando" : null);

  /* ---------- Iconos (ICONOS_HD, 20×20) y cartel del cruce ---------- */
  try {
    const { Rejilla, Capa, RAMPAS: R, CONTORNO } = PX;
    const N = 20, C = () => new Capa(N, N), nuevo = () => new Rejilla(N, N);
    const pon = (g, x, y, rampa, i) => { if (g.get(x, y)) g.set(x, y, rampa[i], rampa); };
    const ICON = {
      mazmorra() {
        const g = nuevo();
        C().rect(2, 6, 16, 13).ell(10, 7, 8, 5).pintar(g, R.piedra, { relieve: 2 });
        C().rect(5, 9, 10, 10).ell(10, 9, 5, 4).pintar(g, R.sombra, { plano: 0 });
        for (let x = 6; x <= 14; x += 2) for (let y = 7; y < 19; y++) if (g.get(x, y) && (y > 8 || Math.abs(x - 10) < 4)) g.set(x, y, R.hierro[2], R.hierro);
        for (let x = 5; x < 15; x++) { if (g.get(x, 12)) g.set(x, 12, R.hierro[3], R.hierro); if (g.get(x, 16)) g.set(x, 16, R.hierro[1], R.hierro); }
        for (const [x, y] of [[3, 9], [16, 9], [3, 14], [16, 14]]) g.set(x, y, R.piedra[1], R.piedra);
        g.set(2, 4, R.fuego[3]).set(17, 4, R.fuego[3]).set(2, 5, R.fuego[2]).set(17, 5, R.fuego[2]);
        return g.contorno();
      },
      mz_llave() {
        const g = nuevo();
        C().ell(6, 6, 4.5, 4.5).quitarEll(6, 6, 2, 2).pintar(g, R.hierro, { relieve: 2 });
        C().linea(9, 9, 17, 17, 2).pintar(g, R.hierro, { relieve: 1 });
        C().rect(13, 15, 2, 4).rect(15, 13, 4, 2).pintar(g, R.hierro, { relieve: 1 });
        return g.contorno();
      },
      mz_candado() {
        const g = nuevo();
        C().ell(10, 7, 5, 5).quitarEll(10, 7, 2.5, 2.5).quitarRect(0, 9, N, 11).pintar(g, R.hierro, { relieve: 1.5 });
        C().rect(4, 9, 12, 9).pintar(g, R.bronce, { relieve: 2 });
        g.set(10, 12, CONTORNO).set(10, 13, CONTORNO).set(10, 14, CONTORNO).set(9, 12, CONTORNO).set(11, 12, CONTORNO);
        return g.contorno();
      },
      mz_trampa() {
        const g = nuevo();
        C().rect(1, 15, 18, 4).pintar(g, R.piedra, { relieve: 1.5 });
        for (let k = 0; k < 4; k++) C().poly([[2 + k * 4.5, 15], [4.2 + k * 4.5, 4 + (k % 2) * 3], [6.4 + k * 4.5, 15]]).pintar(g, R.hierro, { relieve: 1.2, min: 2 });
        for (let k = 0; k < 4; k++) pon(g, Math.round(4.2 + k * 4.5), 5 + (k % 2) * 3, R.sangre, 3);
        return g.contorno();
      },
      mz_palanca() {
        const g = nuevo();
        C().rect(3, 13, 14, 5).pintar(g, R.piedra, { relieve: 2 });
        C().linea(10, 14, 15, 4, 2).pintar(g, R.hierro, { relieve: 1 });
        C().ell(15.5, 3.5, 2.5, 2.5).pintar(g, R.sangre, { relieve: 1.5 });
        C().rect(8, 12, 5, 3).pintar(g, R.bronce, { relieve: 1 });
        return g.contorno();
      },
      mz_cadenas() {
        const g = nuevo();
        for (let k = 0; k < 4; k++) C().ell(5 + k * 3.4, 4 + k * 3.6, 2.6, 2.1).quitarEll(5 + k * 3.4, 4 + k * 3.6, 1, 0.6).pintar(g, R.hierro, { relieve: 1.2 });
        C().ell(15, 16, 3.5, 3).quitarEll(15, 16, 1.6, 1.2).pintar(g, R.hierro, { relieve: 1.5 });
        return g.contorno();
      },
      mz_fuente() {
        const g = nuevo();
        C().ell(10, 15, 8, 3.5).rect(2, 15, 16, 3).pintar(g, R.piedra, { relieve: 2 });
        C().ell(10, 14.5, 6, 2).pintar(g, R.mar, { relieve: 1.5 });
        C().rect(9, 3, 2, 11).pintar(g, R.mar, { plano: 3 });
        C().ell(10, 3, 2.5, 2).pintar(g, R.mar, { relieve: 1 });
        g.set(7, 6, R.mar[4]).set(13, 7, R.mar[4]).set(6, 9, R.mar[3]).set(14, 10, R.mar[3]);
        return g.contorno();
      },
      mz_escalera() {
        const g = nuevo();
        for (let k = 0; k < 5; k++) C().rect(2 + k * 3, 3 + k * 3, 16 - k * 3, 3).pintar(g, R.piedra, { relieve: 1.5 });
        C().rect(2, 3, 2, 15).pintar(g, R.sombra, { plano: 1 });
        return g.contorno();
      }
    };
    window.ICONOS_HD = window.ICONOS_HD || {};
    Object.assign(window.ICONOS_HD, ICON);
    /* En el cruce cenital la mazmorra tiene su propio cartel. */
    if (window.CENITAL && window.CENITAL.cartel) {
      const cartel = window.CENITAL.cartel;
      window.CENITAL.cartel = tipo => {
        if (tipo !== "mazmorra") return cartel(tipo);
        const g = new Rejilla(16, 16);
        new Capa(16, 16).rect(1, 5, 14, 11).ell(8, 5, 7, 4).pintar(g, R.piedra, { relieve: 2 });
        new Capa(16, 16).rect(4, 7, 8, 9).ell(8, 7, 4, 3).pintar(g, R.sombra, { plano: 0 });
        for (let x = 5; x <= 11; x += 2) for (let y = 6; y < 16; y++) if (g.get(x, y) && y > 6) g.set(x, y, R.hierro[2], R.hierro);
        return g.contorno();
      };
    }
  } catch (e) { console.error("iconos de mazmorra", e); }

  return { TEMAS, conectar(api) { A = api; }, insertar, escena, render, accion, aplicarFx, etiquetaSeguir, generar: (S, id) => generar(S, id || "prueba") };
})();
