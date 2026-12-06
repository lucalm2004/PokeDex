/* Dados y Mazmorras · héroes «chibi» de lado al estilo de los RPG de 16 bits.
   window.HEROES_CHIBI = { W, H, SUELO, componer, pose, frames, POSES, OPCIONES, NOMBRES, RAMPAS, normalizar }
   · componer(look) → Rejilla NUEVA de 32×40 mirando a la derecha, cuadro 0 de la pose (look.pose, por defecto
     "normal"). Los pies (suela) están en la fila 37; la 38 solo lleva contorno. Mismo contrato que HEROES_FR.componer:
     acepta { raza, clase, piel, pelo, tela, peinado, barba, gesto, pose, cuerpo, espejo, sinContorno } y además los campos
     nuevos { ojos, sombrero, capa, accesorio, arma, frame }. Si un campo falta (partidas guardadas antiguas) se usa el
     valor por defecto de la raza o la clase, igual que en CENITAL.heroe, así que un mismo look sale igual en las dos vistas.
   · pose(look, nombre, frame) → Rejilla 32×40 del cuadro pedido (nombre de POSES, frame entre 0 y frames[nombre]-1).
   Proporciones de unas dos cabezas y media, cabeza grande, contorno de 1 px que toma la sombra más honda del color vecino
   en los lados iluminados, sombreado de 4-5 tonos con las rampas de PX (cada píxel lleva su rampa, así que .tenida(),
   .silueta() y .tumbada() funcionan como en los demás registros). Todo es determinista. */
(() => {
  "use strict";
  const { Rejilla, Capa, RAMPAS: R0, umbral } = PX;
  const W = 32, H = 40, SUELO = 37;

  /* ================= Rampas ================= */
  const OJOS = "#1b1210", BLANCO = "#f6eedf";
  const NEGRO_R = ["#0a0708", "#1b1210", "#2e221c", "#4a3a30", "#6a5646"];
  const BLANCO_R = ["#8c7c6a", "#bfae98", "#e8dcc8", "#f6eedf", "#ffffff"];
  const CUERNO = ["#1a1014", "#33222c", "#54404a", "#7d6670", "#a8949a"];
  const LOBO = ["#2a2622", "#4a443e", "#766e66", "#a69e94", "#dcd6cc"];
  const ESTELA = ["#3a4a7a", "#7f9fd0", "#b8d4f4", "#e8f4ff", "#ffffff"];
  const R = {
    piel: Object.assign({}, R0.piel, {
      palida: ["#7a5a50", "#a8847a", "#d8b8a8", "#f4dccc", "#fff4ec"],
      canela: ["#4a2a18", "#74442a", "#a8693e", "#d0915c", "#eebb88"],
      ebano: ["#140a08", "#24140e", "#3e2418", "#5c3826", "#80543a"],
      ceniza: ["#2a2630", "#46404e", "#6e6678", "#9890a2", "#c4bccc"]
    }),
    pelo: Object.assign({}, R0.pelo, {
      platino: ["#6a6458", "#a8a090", "#dcd6c4", "#f6f2e4", "#ffffff"],
      rojo: ["#2a0606", "#5a0e0c", "#9a1c16", "#d8382a", "#ff7a5a"],
      azul: ["#0a1430", "#16285a", "#24449a", "#3e70d0", "#7eaaf4"],
      verde: ["#0a2214", "#14402a", "#1e6a40", "#3a9a5a", "#7ad08a"],
      rosa: ["#3a1028", "#6a1e4a", "#a83a78", "#e06aa8", "#ffaad4"],
      miel: ["#4a2a08", "#7a4a12", "#b0761e", "#dca440", "#f6d07a"]
    }),
    tela: Object.assign({}, R0.tela, {
      bosque: ["#08180e", "#11301a", "#1c5228", "#2e7a3a", "#5cac5a"],
      rosa: ["#2e0e1e", "#561a36", "#8e2e5a", "#c8508a", "#f08cb8"],
      turquesa: ["#062224", "#0e3e40", "#18686a", "#2aa09a", "#6ad8c8"],
      gris: ["#18191c", "#2e3036", "#4c5058", "#767c86", "#a8aeb6"],
      marron: ["#1e1008", "#3a2010", "#5c361c", "#87562e", "#b4824a"],
      celeste: ["#122236", "#20406a", "#3468a6", "#5a9ad8", "#a4d0f6"],
      purpura: ["#1e0618", "#3e0e32", "#68185a", "#9a2c86", "#cc64b8"]
    }),
    ojos: {
      castano: ["#1b1210", "#3a2214", "#6b3e1e", "#a06a3a", "#d0a070"],
      azul: ["#0e1830", "#1c3a78", "#2f64c0", "#5c9cf0", "#b0d8ff"],
      verde: ["#0c2010", "#1c4a20", "#2e7a30", "#5cb04a", "#a8e080"],
      gris: ["#1c1e22", "#3a3e46", "#646a74", "#9aa0aa", "#d6dae0"],
      ambar: ["#2a1404", "#6a3a08", "#b0700e", "#e8a828", "#ffe080"],
      violeta: ["#1a0a26", "#3e1a62", "#6a34a8", "#a06ae0", "#e0c0ff"],
      rojo: ["#2a0606", "#6a0e0e", "#b0201a", "#e8503a", "#ffb090"],
      negro: ["#0a0708", "#1b1210", "#2e221c", "#4a3a30", "#6a5646"],
      turquesa: ["#062224", "#0e3e40", "#18806a", "#3ac0a8", "#9af0e0"]
    },
    hierro: R0.hierro, plata: R0.plata, bronce: R0.bronce, madera: R0.madera, hueso: R0.hueso, magia: R0.magia,
    mar: R0.mar, fuego: R0.fuego, sombra: R0.sombra, hoja: R0.hoja, sangre: R0.sangre
  };
  /* Luces de conjuro por clase. */
  const LUZ = {
    mago: ["#122a5a", "#2a5cb0", "#4e9aee", "#9ad4ff", "#f0fbff"],
    brujo: ["#2a0a3e", "#5a1a8a", "#9a3ad8", "#d08aff", "#fbeaff"],
    clerigo: ["#5a3a08", "#a8781a", "#e8b83a", "#ffe68a", "#fffbe0"],
    bardo: ["#4a0e3a", "#9a2a78", "#e45ab4", "#ffa8de", "#fff0fa"],
    explorador: ["#123010", "#2a6a1e", "#4ea83a", "#9ae06a", "#eaffd0"],
    barbaro: ["#5a1a08", "#a8360e", "#e0661a", "#ffa53a", "#ffe08a"],
    picaro: ["#141222", "#2e2a4a", "#56507e", "#9690c0", "#e2deff"],
    guerrero: ["#3a3a5a", "#6a6a9a", "#a8a8d8", "#e0e0ff", "#ffffff"],
    llano: ["#3a3a5a", "#6a6a9a", "#a8a8d8", "#e0e0ff", "#ffffff"]
  };
  const FLORES = [["#7a1020", "#b02234", "#e8485a", "#ff8a9a", "#ffd0d8"], ["#6a4a00", "#a87a08", "#f0c020", "#ffe46a", "#fff6c0"], ["#3a1a6a", "#5a2aa0", "#8a5ad8", "#bc96f4", "#ece0ff"], ["#5a6a7a", "#9aa8b4", "#dce4ea", "#f4f8fa", "#ffffff"]];

  /* ================= Tablas de razas y clases (compartidas con HEROES si está cargado) ================= */
  const H0 = typeof HEROES !== "undefined" ? HEROES : {};
  const RAZAS = H0.RAZAS || {
    humano: { cuerpo: "normal", pieles: ["clara", "oliva", "morena", "oscura"], pelos: ["castano", "negro", "cobrizo", "rubio", "canoso"] },
    elfo: { cuerpo: "esbelto", pieles: ["clara", "oliva", "morena", "oscura"], pelos: ["rubio", "canoso", "negro", "cobrizo", "castano"] },
    enano: { cuerpo: "ancho", pieles: ["clara", "oliva", "morena", "oscura"], pelos: ["cobrizo", "castano", "negro", "canoso", "rubio"], barba: true },
    mediano: { cuerpo: "bajo", pieles: ["clara", "oliva", "morena", "oscura"], pelos: ["castano", "rubio", "cobrizo", "negro", "canoso"] },
    semiorco: { cuerpo: "fornido", pieles: ["verde", "gris", "oliva"], pelos: ["negro", "castano", "canoso"] },
    tiefling: { cuerpo: "normal", pieles: ["roja", "violeta", "azul"], pelos: ["negro", "violeta", "canoso", "cobrizo"] },
    draconido: { cuerpo: "fornido", pieles: ["bronce", "roja", "esmeralda", "plata", "azul"], pelos: [], sinPelo: true },
    gnomo: { cuerpo: "bajo", pieles: ["clara", "oliva", "morena", "oscura"], pelos: ["rubio", "canoso", "cobrizo", "violeta", "castano"] },
    satiro: { cuerpo: "normal", pieles: ["oliva", "clara", "morena", "oscura"], pelos: ["castano", "negro", "cobrizo", "rubio", "canoso"] }
  };
  const TELA_CLASE = H0.TELA_CLASE || { guerrero: "granate", barbaro: "terracota", picaro: "negro", explorador: "oliva", mago: "azul", brujo: "violeta", clerigo: "blanco", bardo: "ocre" };
  const CLASES = ["guerrero", "barbaro", "picaro", "explorador", "mago", "brujo", "clerigo", "bardo"];
  /* Lo que viste cada clase por defecto (como en la vista cenital). */
  const SOMBRERO_CLASE = { guerrero: "yelmo", barbaro: "lobo", picaro: "capucha", explorador: "capucha", mago: "puntiagudo", brujo: "capucha", clerigo: "cofia", bardo: "emplumado", llano: "ninguno" };
  const CAPA_CLASE = { guerrero: true, picaro: true, explorador: true, brujo: true };
  const ARMAS_CLASE = {
    guerrero: ["espada", "martillo", "lanza"],
    barbaro: ["hacha", "mandoble", "garrote"],
    picaro: ["dagas", "estoque", "cimitarra"],
    explorador: ["arco", "ballesta", "lanza"],
    mago: ["baston", "varita", "libro"],
    brujo: ["orbe", "hoz", "libro"],
    clerigo: ["maza", "martillo", "baston_sol"],
    bardo: ["laud", "flauta", "estoque"],
    llano: ["ninguna"]
  };

  /* ================= Opciones de personalización ================= */
  const OPCIONES = {
    raza: Object.keys(RAZAS),
    clase: CLASES.slice(),
    piel: Object.keys(R.piel),
    pelo: Object.keys(R.pelo),
    tela: Object.keys(R.tela),
    ojos: Object.keys(R.ojos),
    peinado: ["corto", "largo", "recogido", "rizado", "rapado", "coleta", "trenzas", "cresta", "melena", "puntas", "calvo"],
    barba: ["ninguna", "corta", "larga", "bigote", "perilla"],
    sombrero: ["clase", "ninguno", "capucha", "yelmo", "cuernos", "sombrero", "puntiagudo", "emplumado", "corona_flores", "diadema", "panuelo", "corona", "lobo", "cofia"],
    capa: ["clase", "ninguna"].concat(Object.keys(R.tela)),
    accesorio: ["ninguno", "bufanda", "parche", "cicatriz", "gafas", "pendiente", "pecas", "pintura"],
    arma: ["clase", "espada", "martillo", "lanza", "hacha", "mandoble", "garrote", "dagas", "estoque", "cimitarra", "arco", "ballesta", "baston", "varita", "libro", "orbe", "hoz", "maza", "baston_sol", "laud", "flauta", "ninguna"],
    gesto: ["normal", "alegre", "dolor", "furia"]
  };
  const NOMBRES = {
    raza: { humano: "Humano", elfo: "Elfo", enano: "Enano", mediano: "Mediano", semiorco: "Semiorco", tiefling: "Tiefling", draconido: "Dracónido", gnomo: "Gnomo", satiro: "Sátiro" },
    clase: { guerrero: "Guerrero", barbaro: "Bárbaro", picaro: "Pícaro", explorador: "Explorador", mago: "Mago", brujo: "Brujo", clerigo: "Clérigo", bardo: "Bardo" },
    piel: { clara: "Clara", oliva: "Oliva", morena: "Morena", oscura: "Oscura", verde: "Verde", gris: "Gris", roja: "Roja", violeta: "Violeta", azul: "Azul", bronce: "Bronce", esmeralda: "Esmeralda", plata: "Plata", palida: "Pálida", canela: "Canela", ebano: "Ébano", ceniza: "Ceniza" },
    pelo: { negro: "Negro", castano: "Castaño", cobrizo: "Cobrizo", rubio: "Rubio", canoso: "Canoso", violeta: "Violeta", platino: "Platino", rojo: "Rojo", azul: "Azul", verde: "Verde", rosa: "Rosa", miel: "Miel" },
    tela: { terracota: "Terracota", azul: "Azul", oliva: "Oliva", violeta: "Violeta", ocre: "Ocre", blanco: "Blanco", granate: "Granate", negro: "Negro", bosque: "Verde bosque", rosa: "Rosa", turquesa: "Turquesa", gris: "Gris", marron: "Marrón", celeste: "Celeste", purpura: "Púrpura" },
    ojos: { castano: "Castaños", azul: "Azules", verde: "Verdes", gris: "Grises", ambar: "Ámbar", violeta: "Violetas", rojo: "Rojos", negro: "Negros", turquesa: "Turquesa" },
    peinado: { corto: "Corto", largo: "Largo", recogido: "Moño", rizado: "Rizado", rapado: "Rapado", coleta: "Coleta", trenzas: "Trenza", cresta: "Cresta", melena: "Melena", puntas: "De punta", calvo: "Calvo" },
    barba: { ninguna: "Sin barba", corta: "Barba corta", larga: "Barba larga", bigote: "Bigote", perilla: "Perilla" },
    sombrero: { clase: "El de la clase", ninguno: "Ninguno", capucha: "Capucha", yelmo: "Yelmo", cuernos: "Yelmo con cuernos", sombrero: "Sombrero de ala", puntiagudo: "Sombrero de mago", emplumado: "Sombrero con pluma", corona_flores: "Corona de flores", diadema: "Diadema", panuelo: "Pañuelo", corona: "Corona", lobo: "Piel de lobo", cofia: "Cofia de malla" },
    capa: Object.assign({ clase: "La de la clase", ninguna: "Sin capa" }, {}),
    accesorio: { ninguno: "Ninguno", bufanda: "Bufanda", parche: "Parche", cicatriz: "Cicatriz", gafas: "Gafas", pendiente: "Pendiente", pecas: "Pecas", pintura: "Pintura de guerra" },
    arma: { clase: "La de la clase", espada: "Espada", martillo: "Martillo", lanza: "Lanza", hacha: "Hacha", mandoble: "Mandoble", garrote: "Garrote", dagas: "Dagas", estoque: "Estoque", cimitarra: "Cimitarra", arco: "Arco", ballesta: "Ballesta", baston: "Bastón", varita: "Varita", libro: "Grimorio", orbe: "Orbe", hoz: "Hoz", maza: "Maza", baston_sol: "Báculo solar", laud: "Laúd", flauta: "Flauta", ninguna: "Ninguna" },
    gesto: { normal: "Normal", alegre: "Alegre", dolor: "Dolor", furia: "Furia" },
    pose: { normal: "Quieto", andar: "Andar", ataque: "Ataque", conjuro: "Conjuro", herido: "Herido", caido: "Caído", victoria: "Victoria", defensa: "Defensa" }
  };
  for (const k of Object.keys(R.tela)) NOMBRES.capa[k] = "Capa " + NOMBRES.tela[k].toLowerCase();
  /* Armas que tienen sentido para cada clase (para el editor). */
  OPCIONES.armaClase = ARMAS_CLASE;

  const frames = { normal: 2, andar: 4, ataque: 3, conjuro: 2, herido: 1, caido: 1, victoria: 2, defensa: 1 };
  const POSES = Object.keys(frames);

  /* ================= Utilidades ================= */
  const K = () => new Capa(W, H);
  const pon = (g, ram, i, x, y) => g.set(x, y, ram[Math.max(0, Math.min(ram.length - 1, i))], ram);
  const rad = a => (a * Math.PI) / 180;
  /* Trazo de 1 px (Bresenham) con un tono de la rampa; tono puede ser función del paso. */
  function trazo(g, ram, tono, x0, y0, x1, y1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, k = 0;
    for (;;) {
      pon(g, ram, typeof tono === "function" ? tono(k) : tono, x0, y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
      k++;
    }
  }
  /* Ejes de un objeto en la mano: u a lo largo (ángulo), v perpendicular. */
  const eje = (M, ang) => { const dx = Math.cos(rad(ang)), dy = Math.sin(rad(ang)); return (u, v = 0) => [M[0] + dx * u - dy * v, M[1] + dy * u + dx * v]; };

  /* ================= Normalizar el look ================= */
  function normalizar(look = {}) {
    const raza = RAZAS[look.raza] ? look.raza : "humano";
    const vis = RAZAS[raza];
    const clase = CLASES.includes(look.clase) ? look.clase : look.clase ? "llano" : "guerrero";
    const cuerpo = ["normal", "esbelto", "fornido", "bajo", "ancho"].includes(look.cuerpo) ? look.cuerpo : vis.cuerpo || "normal";
    const piel = R.piel[look.piel] || R.piel[(vis.pieles || [])[0]] || R.piel.clara;
    const pelo = R.pelo[look.pelo] || R.pelo[(vis.pelos || [])[0] || "negro"] || R.pelo.negro;
    const telaN = R.tela[look.tela] ? look.tela : TELA_CLASE[clase] || "terracota";
    const tela = R.tela[telaN];
    let peinado = OPCIONES.peinado.includes(look.peinado) ? look.peinado : "corto";
    if (vis.sinPelo) peinado = "calvo";
    let barba = "ninguna";
    if (typeof look.barba === "string" && OPCIONES.barba.includes(look.barba)) barba = look.barba;
    else if (look.barba === true || (vis.barba && look.barba !== false)) barba = vis.barba ? "larga" : "corta";
    if (raza === "draconido" || (clase === "picaro" && typeof look.barba !== "string")) barba = "ninguna";
    const defOjos = raza === "draconido" ? "ambar" : raza === "tiefling" ? "ambar" : raza === "elfo" ? "verde" : "castano";
    const ojosN = R.ojos[look.ojos] ? look.ojos : defOjos;
    let sombrero = OPCIONES.sombrero.includes(look.sombrero) ? look.sombrero : "clase";
    if (sombrero === "clase") sombrero = SOMBRERO_CLASE[clase] || "ninguno";
    let capa = null;
    if (look.capa && look.capa !== "clase") capa = R.tela[look.capa] || null;
    else if (CAPA_CLASE[clase]) capa = tela;
    let arma = OPCIONES.arma.includes(look.arma) ? look.arma : "clase";
    if (arma === "clase") arma = (ARMAS_CLASE[clase] || ["ninguna"])[0];
    const accesorio = OPCIONES.accesorio.includes(look.accesorio) ? look.accesorio : "ninguno";
    const gesto = OPCIONES.gesto.includes(look.gesto) ? look.gesto : "normal";
    return { raza, vis, clase, cuerpo, piel, pelo, tela, telaN, peinado, barba, ojos: R.ojos[ojosN], sombrero, capa, arma, accesorio, gesto };
  }

  /* Ropa por clase (rampas de torso, mangas, piernas y botas), como en la vista cenital. */
  function ropa(D) {
    const { clase, tela, piel } = D;
    const o = ({
      guerrero: { torso: R.hierro, manga: R.hierro, pierna: R.hierro, bota: R.madera, guante: R.hierro },
      clerigo: { torso: R.hierro, manga: R.hierro, pierna: R.tela.negro, bota: R.madera },
      barbaro: { torso: piel, manga: null, pierna: piel, bota: LOBO },
      picaro: { torso: tela, manga: tela, pierna: R.tela.negro, bota: R.madera },
      explorador: { torso: tela, manga: tela, pierna: R.madera, bota: R.madera },
      mago: { torso: tela, manga: tela, pierna: null, bota: R.madera, tunica: true },
      brujo: { torso: tela, manga: tela, pierna: null, bota: NEGRO_R, tunica: true },
      bardo: { torso: tela, manga: tela === R.tela.granate ? R.tela.azul : R.tela.granate, pierna: R.tela.negro, bota: R.madera },
      llano: { torso: tela, manga: tela, pierna: R.tela.marron, bota: R.madera }
    })[clase];
    if (D.raza === "satiro") { o.pierna = D.pelo; o.bota = CUERNO; o.tunica = false; o.pezuna = true; }
    if (D.raza === "mediano" && !["guerrero", "clerigo"].includes(clase)) o.bota = piel;
    if (D.raza === "draconido" && o.tunica) o.bota = piel;
    return o;
  }

  /* ================= Medidas del cuerpo ================= */
  function medidas(cuerpo) {
    const bajo = cuerpo === "bajo" || cuerpo === "ancho";
    const alto = cuerpo === "fornido";
    return {
      cuerpo, bajo, alto,
      cx: 13,
      cabY: bajo ? 21 : alto ? 17 : 18,
      rx: alto ? 6.7 : 6.4, ry: bajo ? 5.5 : 5.8,
      top: bajo ? 26 : alto ? 23 : 24,
      hip: bajo ? 32 : 31,
      m: { normal: 3, esbelto: 2, fornido: 4, bajo: 3, ancho: 4 }[cuerpo] || 3,
      pw: cuerpo === "fornido" || cuerpo === "ancho" ? 3 : 2
    };
  }

  /* ================= Poses: esqueleto por cuadro ================= */
  /* Devuelve desplazamientos sobre la postura base:
     sube (todo el cuerpo hacia arriba), resp (tronco y cabeza hacia abajo), incl (hombros adelante),
     cad (cadera en x), pieN/pieF [dx, alza], manoN/manoF [dx, dy] desde su hombro,
     arma { ang, mano, detras }, gesto, efectos. */
  function esqueleto(D, nombre, f) {
    const arma = D.arma, tipo = tipoArma(arma);
    const S = { sube: 0, resp: 0, incl: 0, cad: 0, pieN: [2, 0], pieF: [-2, 0], manoN: manoReposo(tipo), manoF: D.clase === "guerrero" ? [5, 3] : [3, 4], arma: { ang: angReposo(tipo), mano: manoArma(tipo) }, efectos: [], cabX: 0, cabY: 0 };
    if (nombre === "normal") {
      S.resp = f === 1 ? 1 : 0;
      if (f === 1) { S.manoN = [S.manoN[0], S.manoN[1] - 1]; S.manoF = [3, 3]; }
    } else if (nombre === "andar") {
      const ph = f % 4;
      const zan = [3, 0, -3, 0][ph];
      S.pieN = [1 + zan, ph === 3 ? 1 : 0];
      S.pieF = [1 - zan, ph === 1 ? 1 : 0];
      S.sube = ph === 1 || ph === 3 ? 1 : 0;
      S.manoN = [S.manoN[0] - Math.round(zan * 0.5), S.manoN[1]];
      S.manoF = [3 + Math.round(zan * 0.5), 4];
      S.incl = 1;
    } else if (nombre === "ataque") {
      Object.assign(S, planAtaque(tipo, f, S));
    } else if (nombre === "conjuro") {
      S.manoN = [5, -2 - f]; S.manoF = [6, 0 - f];
      S.pieN = [3, 0]; S.pieF = [-2, 0];
      S.incl = 1;
      S.arma = conjuroArma(tipo, S);
      S.efectos.push({ tipo: "luz", mano: S.arma && S.arma.mano === "F" ? "F" : "N", grande: f === 1, f });
      S.gesto = "furia";
      if (D.clase === "bardo") { S.efectos.push({ tipo: "notas", f }); }
    } else if (nombre === "herido") {
      S.incl = -2; S.cad = -1; S.cabX = -1; S.cabY = 1;
      S.manoN = [-4, 3]; S.manoF = [-2, 1];
      S.pieN = [2, 0]; S.pieF = [-3, 0];
      S.arma = Object.assign({}, S.arma, { ang: tipo === "arco" ? 110 : 150 });
      S.gesto = "dolor";
      S.efectos.push({ tipo: "golpe" });
    } else if (nombre === "victoria") {
      S.sube = f === 1 ? 3 : 0;
      S.manoN = [1, -8]; S.manoF = [-2, 4];
      if (f === 1) { S.pieN = [2, 2]; S.pieF = [-1, 1]; } else { S.pieN = [2, 0]; S.pieF = [-2, 0]; }
      S.arma = victoriaArma(tipo, S);
      S.gesto = "alegre";
      S.efectos.push({ tipo: "brillo", f });
    } else if (nombre === "defensa") {
      S.resp = 1; S.incl = -1;
      S.pieN = [3, 0]; S.pieF = [-3, 0];
      S.manoF = [6, -2]; S.manoN = [3, 2];
      S.arma = defensaArma(tipo, S);
      S.gesto = "furia";
    } else if (nombre === "ko") {
      S.manoN = [-1, 6]; S.manoF = [0, 6]; S.pieN = [1, 0]; S.pieF = [-1, 0];
      S.arma = null; S.gesto = "ko";
    }
    return S;
  }
  function tipoArma(a) { return a; }
  function manoReposo(t) { return ["baston", "baston_sol", "lanza", "hoz"].includes(t) ? [4, 3] : ["laud"].includes(t) ? [3, 3] : [3, 5]; }
  function manoArma(t) { return t === "arco" ? "F" : "N"; }
  function angReposo(t) {
    return ({ espada: -38, martillo: -55, lanza: -70, hacha: -52, mandoble: -50, garrote: -45, dagas: 40, estoque: -30, cimitarra: -36,
      arco: -90, ballesta: -10, baston: -64, varita: -30, libro: 0, orbe: 0, hoz: -70, maza: -48, baston_sol: -64, laud: -38, flauta: 50, ninguna: 0 })[t] || -40;
  }
  const CUERPO_A_CUERPO = ["espada", "martillo", "hacha", "mandoble", "garrote", "estoque", "cimitarra", "maza", "dagas", "hoz", "lanza"];
  function planAtaque(tipo, f, S) {
    const P = {};
    if (CUERPO_A_CUERPO.includes(tipo)) {
      const empuje = tipo === "lanza" || tipo === "estoque";
      if (empuje) {
        if (f === 0) Object.assign(P, { incl: -1, manoN: [-3, 3], manoF: [3, 4], pieN: [2, 0], pieF: [-3, 0], arma: { ang: tipo === "lanza" ? -6 : -10, mano: "N" }, gesto: "furia" });
        else if (f === 1) Object.assign(P, { incl: 2, cad: 1, manoN: [6, 1], manoF: [-1, 4], pieN: [5, 0], pieF: [-3, 0], arma: { ang: 0, mano: "N" }, gesto: "furia", efectos: [{ tipo: "rayas" }] });
        else Object.assign(P, { incl: 1, cad: 1, manoN: [4, 2], manoF: [0, 5], pieN: [4, 0], pieF: [-3, 0], arma: { ang: 8, mano: "N" }, gesto: "normal" });
      } else {
        if (f === 0) Object.assign(P, { incl: -2, cad: -1, manoN: [-3, -6], manoF: [3, 3], pieN: [2, 0], pieF: [-3, 0], arma: { ang: -150, mano: "N", detras: true }, gesto: "furia" });
        else if (f === 1) Object.assign(P, { incl: 2, cad: 1, manoN: [6, 0], manoF: [-1, 4], pieN: [5, 0], pieF: [-3, 0], arma: { ang: tipo === "dagas" ? 10 : -12, mano: "N" }, gesto: "furia", efectos: [{ tipo: "estela", a0: -115, a1: 30 }] });
        else Object.assign(P, { incl: 2, cad: 1, manoN: [4, 5], manoF: [-1, 4], pieN: [5, 0], pieF: [-3, 0], arma: { ang: 52, mano: "N" }, gesto: "normal", efectos: [{ tipo: "estela", a0: 20, a1: 60, debil: true }] });
      }
    } else if (tipo === "arco") {
      if (f === 0) Object.assign(P, { manoF: [6, 0], manoN: [0, 0], pieN: [3, 0], pieF: [-3, 0], arma: { ang: -90, mano: "F", tensa: true }, gesto: "furia" });
      else if (f === 1) Object.assign(P, { manoF: [6, 0], manoN: [-2, 1], pieN: [3, 0], pieF: [-3, 0], incl: -1, arma: { ang: -90, mano: "F" }, gesto: "furia", efectos: [{ tipo: "flecha" }] });
      else Object.assign(P, { manoF: [5, 1], manoN: [-1, 3], pieN: [3, 0], pieF: [-3, 0], arma: { ang: -90, mano: "F" }, gesto: "normal" });
    } else if (tipo === "ballesta") {
      if (f === 0) Object.assign(P, { manoN: [3, 1], manoF: [6, 2], pieN: [3, 0], pieF: [-3, 0], arma: { ang: -4, mano: "N" }, gesto: "furia" });
      else if (f === 1) Object.assign(P, { manoN: [2, 1], manoF: [5, 1], incl: -1, pieN: [3, 0], pieF: [-3, 0], arma: { ang: -14, mano: "N" }, gesto: "furia", efectos: [{ tipo: "virote" }] });
      else Object.assign(P, { manoN: [3, 2], manoF: [5, 3], pieN: [3, 0], pieF: [-3, 0], arma: { ang: -6, mano: "N" }, gesto: "normal" });
    } else if (tipo === "laud" || tipo === "flauta") {
      const fl = tipo === "flauta";
      if (f === 0) Object.assign(P, { manoN: fl ? [3, -2] : [3, 2], manoF: fl ? [5, -2] : [5, 0], arma: { ang: fl ? 4 : -30, mano: "N" }, gesto: "alegre", resp: 1 });
      else if (f === 1) Object.assign(P, { manoN: fl ? [3, -3] : [2, 1], manoF: fl ? [5, -3] : [5, -1], incl: 1, arma: { ang: fl ? 0 : -36, mano: "N" }, gesto: "alegre", efectos: [{ tipo: "notas", f: 1, onda: true }] });
      else Object.assign(P, { manoN: fl ? [3, -2] : [3, 2], manoF: fl ? [5, -2] : [5, 0], arma: { ang: fl ? 4 : -30, mano: "N" }, gesto: "normal", efectos: [{ tipo: "notas", f: 0 }] });
    } else {
      /* Bastones, varitas, libros y orbes: golpe de energía hacia delante. */
      if (f === 0) Object.assign(P, { incl: -1, manoN: [-2, -2], manoF: [2, 3], pieN: [2, 0], pieF: [-3, 0], arma: conjuroArma(tipo, { manoN: [-2, -2] }), gesto: "furia", efectos: [{ tipo: "luz", mano: manoMagia(tipo), grande: false }] });
      else if (f === 1) Object.assign(P, { incl: 2, cad: 1, manoN: [6, -1], manoF: [5, 2], pieN: [4, 0], pieF: [-3, 0], arma: Object.assign(conjuroArma(tipo, {}), tipo === "baston" || tipo === "baston_sol" ? { ang: -40 } : {}), gesto: "furia", efectos: [{ tipo: "luz", mano: manoMagia(tipo), grande: true }, { tipo: "rayas" }] });
      else Object.assign(P, { incl: 1, manoN: [4, 2], manoF: [3, 4], pieN: [3, 0], pieF: [-3, 0], arma: conjuroArma(tipo, {}), gesto: "normal" });
    }
    if (!P.efectos) P.efectos = [];
    return P;
  }
  const manoMagia = t => (t === "orbe" ? "N" : "N");
  function conjuroArma(t) {
    if (t === "baston" || t === "baston_sol" || t === "lanza") return { ang: -80, mano: "N" };
    if (t === "varita") return { ang: -30, mano: "N" };
    if (t === "libro") return { ang: 0, mano: "F", abierto: true };
    if (t === "orbe") return { ang: 0, mano: "N" };
    if (t === "arco") return { ang: -90, mano: "F" };
    if (t === "ballesta") return { ang: -60, mano: "F" };
    if (t === "laud") return { ang: -30, mano: "F" };
    if (t === "flauta") return { ang: 20, mano: "F" };
    if (t === "dagas") return { ang: -80, mano: "N" };
    return { ang: -84, mano: "N" };
  }
  function victoriaArma(t) {
    if (t === "arco") return { ang: -90, mano: "N" };
    if (t === "ballesta" || t === "libro" || t === "orbe") return { ang: -90, mano: "N", abierto: true };
    if (t === "laud") return { ang: -60, mano: "N" };
    if (t === "flauta") return { ang: -70, mano: "N" };
    return { ang: -92, mano: "N" };
  }
  function defensaArma(t) {
    if (t === "arco") return { ang: -100, mano: "F" };
    if (t === "dagas") return { ang: -40, mano: "N" };
    if (t === "baston" || t === "baston_sol" || t === "lanza") return { ang: -70, mano: "N" };
    if (t === "libro" || t === "orbe" || t === "laud" || t === "flauta" || t === "varita" || t === "ballesta") return { ang: -50, mano: "N" };
    return { ang: -40, mano: "N" };
  }

  /* ================= Dibujo ================= */
  function dibujar(D, S, sinContorno) {
    const g = new Rejilla(W, H);
    const t = D.t, ro = D.ro;
    const yb = -S.sube; /* desplazamiento de todo el cuerpo */
    const top = t.top + S.resp + yb, hip = t.hip + yb;
    const hx = t.cx + S.cad, tx = t.cx + S.cad + S.incl;
    const pie = SUELO + yb;
    /* Hombros: el cercano un poco atrás, el lejano un poco adelante (vista de tres cuartos). */
    const shN = [tx - 1, top + 2], shF = [tx + 1, top + 2];
    const mN = [shN[0] + S.manoN[0], shN[1] + S.manoN[1]], mF = [shF[0] + S.manoF[0], shF[1] + S.manoF[1]];
    const cab = [tx + 1.5 + S.cabX, t.cabY + S.resp + yb + S.cabY];
    const G = { g, t, top, hip, hx, tx, pie, shN, shF, mN, mF, cab, S };
    D.G = G;
    S.gesto = S.gesto || D.gesto;
    const A = S.arma && D.arma !== "ninguna" ? S.arma : null;
    const escudo = D.clase === "guerrero" && D.arma !== "lanza" ? true : D.clase === "guerrero";

    /* 1) Detrás de todo: capa, pelo largo, cola, aljaba. */
    if (D.capa) capaTrasera(D, G);
    if (D.accesorio === "bufanda") bufanda(D, G, true);
    peloTrasero(D, G);
    if (D.raza === "tiefling") cola(D, G);
    if (D.clase === "explorador" && D.arma !== "ballesta") aljaba(D, G);
    if (D.clase === "bardo" && D.arma !== "laud") laudEspalda(D, G);
    /* 2) Arma del brazo lejano y brazo lejano (más oscuros). */
    if (A && A.mano === "F" && A.detras) arma(D, G, A, mF, true);
    if (A && A.mano === "N" && A.detras) arma(D, G, A, mN, false);
    if (D.arma === "dagas" && A && S !== null) arma(D, G, Object.assign({}, A, { ang: (A.ang || 0) + 30, segunda: true }), mF, true);
    brazo(D, G, shF, mF, true);
    /* 3) Piernas. */
    pierna(D, G, S.pieF, false);
    pierna(D, G, S.pieN, true);
    /* 4) Torso. */
    torso(D, G);
    if (escudo && D.clase === "guerrero") escudoF(D, G, mF);
    if (A && A.mano === "F" && !A.detras) arma(D, G, A, mF, false);
    /* 5) Cabeza. */
    cabeza(D, G);
    if (D.accesorio === "bufanda") bufanda(D, G, false);
    /* 6) Brazo cercano y su arma. */
    if (A && A.mano === "N" && !A.detras && !A.encima) arma(D, G, A, mN, false);
    brazo(D, G, shN, mN, false);
    if (A && A.mano === "N" && A.encima) arma(D, G, A, mN, false);
    if (A && (A.mano === "N" && (D.arma === "orbe"))) orbe(D, G, mN, S);
    recortar(g);
    if (!sinContorno) g.contorno();
    /* 7) Efectos (sin contorno). */
    for (const e of S.efectos || []) efecto(D, G, e, A);
    for (let y = SUELO + 2; y < H; y++) for (let x = 0; x < W; x++) g.quitar(x, y);
    return g;
  }

  /* ---------- Capa ---------- */
  function capaTrasera(D, G) {
    const { g, top, hip, tx, hx, pie, S } = G;
    const ram = D.capa;
    const vuelo = S.sube ? 1 : 0, mov = (S.pieN[0] - S.pieF[0]) !== 4 ? 1 : 0;
    const c = K();
    const bajo = Math.min(pie - 2, hip + 4);
    c.poly([[tx - 1, top - 0.5], [tx + 2, top - 0.5], [hx + 1, bajo + 0.5], [hx - 6 - vuelo - (mov && S.incl > 0 ? 1 : 0), bajo + 0.5 - vuelo], [hx - 4, top + 3]]);
    c.pintar(g, ram, { relieve: 2, max: 2 });
    for (let y = top + 3; y < bajo; y += 3) pon(g, ram, 1, hx - 2 - ((y >> 1) & 1), y);
  }

  /* ---------- Brazos ---------- */
  function brazo(D, G, sh, m, lejos) {
    const { g } = G;
    const ro = D.ro;
    const ram = ro.manga || D.piel;
    const c = K().linea(sh[0], sh[1], m[0], m[1] - 0.5, 2);
    c.pintar(g, ram, lejos ? { relieve: 1, max: 1 } : { relieve: 1, separar: true });
    if (D.clase === "bardo" && !lejos) K().ell(sh[0], sh[1] + 0.5, 1.4, 1.4).pintar(g, ram, { relieve: 1.5, separar: true });
    if (D.clase === "barbaro" && !lejos) for (const [x, y] of [[sh[0], sh[1] + 1]]) pon(g, LOBO, 2, x, y);
    const mano = ro.guante || D.piel;
    K().rect(Math.round(m[0] - 0.5), Math.round(m[1] - 0.5), 2, 2).pintar(g, mano, lejos ? { relieve: 1, max: 2 } : { relieve: 1, min: 2 });
  }

  /* ---------- Piernas ---------- */
  function pierna(D, G, p, cerca) {
    const { g, t, hip, hx, pie } = G;
    const ro = D.ro;
    const fx = Math.round(hx + p[0] - 1), alza = p[1];
    const y1 = pie - alza;
    if (ro.tunica) {
      K().rect(fx, y1 - 1, 3, 2).rect(fx + 3, y1, 1, 1).pintar(g, ro.bota, { relieve: 1, max: cerca ? 4 : 2, separar: true });
      return;
    }
    const pw = t.pw;
    const hpx = hx + (cerca ? -1 : 0);
    K().linea(hpx, hip, fx + pw / 2 - 0.5, y1 - 2, pw).pintar(g, ro.pierna, { relieve: 1, max: cerca ? 3 : 1, separar: cerca });
    const b = K().rect(fx, y1 - 1, pw + 1, 2).rect(fx + pw + 1, y1, 1, 1);
    if (ro.pezuna) { b.quitarRect(fx, y1 - 1, pw + 2, 2).rect(fx, y1 - 1, pw, 2); }
    b.pintar(g, ro.bota, { relieve: 1, max: cerca ? 4 : 2, separar: true });
    if (ro.pezuna) pon(g, CUERNO, 0, fx + pw - 1, y1);
  }

  /* ---------- Torso ---------- */
  function torso(D, G) {
    const { g, t, top, hip, hx, tx, pie, S } = G;
    const ro = D.ro, clase = D.clase, tela = D.tela;
    const m = t.m;
    const c = K();
    const fin = ro.tunica ? pie - 1 : hip + 1;
    const filas = [];
    for (let y = top; y <= fin; y++) {
      const k = Math.min(1, (y - top) / Math.max(1, hip - top));
      let cxr = tx + (hx - tx) * k;
      let L = Math.round(cxr - m), Rr = Math.round(cxr + m);
      if (y > hip) {
        const e = Math.floor((y - hip + 1) / 2);
        L -= e; Rr += e;
        if (S.pieN[0] > S.pieF[0] + 3) Rr += 1;
        if (S.pieN[0] < S.pieF[0] - 3) L -= 1;
      }
      filas.push([y, L, Rr]);
      for (let x = L; x <= Rr; x++) c.on(x, y);
    }
    c.off(filas[0][1], top).off(filas[0][2], top);
    c.pintar(g, ro.torso, { relieve: 3, separar: true });
    const fila = y => filas.find(f => f[0] === Math.round(y)) || filas[filas.length - 1];
    const cinY = ro.tunica ? hip - 1 : hip - 1;
    /* Detalles por clase. */
    if (clase === "guerrero") {
      const [, L, Rr] = fila(top + 3);
      K().rect(Rr - 2, top + 2, 2, hip - top + 1).pintar(g, tela, { relieve: 1, separar: true });
      pon(g, R.hierro, 4, L + 1, top + 1);
      K().ell(tx - 1, top + 1, 1.6, 1.2).pintar(g, R.hierro, { relieve: 1.5, separar: true });
    } else if (clase === "clerigo") {
      for (const [y, L, Rr] of filas) for (let x = L; x <= Rr; x++) if ((x + y) % 2 === 0 && g.rampa(x, y) === R.hierro) pon(g, R.hierro, 1, x, y);
      const tb = K();
      for (const [y, L, Rr] of filas) if (y > top) for (let x = L + 1; x <= Rr - 1; x++) tb.on(x, y);
      for (let y = hip + 2; y <= hip + 3; y++) { const [, L, Rr] = fila(hip); for (let x = L + 1; x <= Rr - 1; x++) tb.on(x, y); }
      tb.pintar(g, tela, { relieve: 2, separar: true });
      const [, , Rr] = fila(top + 3);
      const sx = Rr - 2, sy = top + 3;
      pon(g, R.bronce, 4, sx, sy); pon(g, R.bronce, 3, sx - 1, sy); pon(g, R.bronce, 3, sx + 1, sy); pon(g, R.bronce, 3, sx, sy - 1); pon(g, R.bronce, 2, sx, sy + 1);
    } else if (clase === "barbaro") {
      const [, L, Rr] = fila(top + 3);
      pon(g, D.piel, 1, Rr - 1, top + 3); pon(g, D.piel, 1, Rr - 2, top + 4);
      for (let k = 0; k < hip - top; k++) pon(g, R.madera, 2, L + 1 + Math.round(k * (Rr - L - 1) / (hip - top)), top + k);
      K().rect(hx - t.m, hip, 2 * t.m + 1, 3).pintar(g, tela, { relieve: 1, separar: true });
      K().ell(tx - 1, top, 2.6, 1.6).pintar(g, LOBO, { relieve: 1.5, separar: true });
    } else if (clase === "picaro" || clase === "explorador" || clase === "bardo" || clase === "llano") {
      if (clase === "explorador") { const [, L, Rr] = fila(top); for (let k = 0; k <= hip - top; k++) pon(g, R.madera, 3, Rr - Math.round(k * (Rr - L) / (hip - top)), top + k); }
      if (clase === "bardo") { for (let y = top + 1; y < hip - 1; y += 2) { const [, , Rr] = fila(y); pon(g, R.bronce, 4, Rr - 1, y); } }
      if (clase === "picaro") { const [, L, Rr] = fila(top); for (let x = L; x <= Rr; x++) pon(g, R.tela.granate, x === Rr ? 3 : 2, x, top); for (let x = L; x <= Rr; x++) pon(g, R.tela.granate, 1, x, top + 1); }
    } else if (clase === "mago" || clase === "brujo") {
      const borde = clase === "mago" ? R.bronce : R.sombra;
      for (let y = cinY + 1; y <= fin; y++) { const [, , Rr] = fila(y); pon(g, borde, 3, Rr - 1, y); }
      const [, L, Rr] = fila(fin);
      for (let x = L; x <= Rr; x++) pon(g, borde, x % 2 ? 2 : 3, x, fin);
      if (clase === "brujo") { const [, , R2] = fila(top + 2); pon(g, R.magia, 4, R2 - 1, top + 2); pon(g, R.magia, 3, R2 - 2, top + 2); }
    }
    /* Cinturón. */
    if (clase !== "barbaro") {
      const cin = clase === "mago" ? R.bronce : clase === "brujo" ? R.sombra : R.madera;
      const [, L, Rr] = fila(cinY);
      for (let x = L; x <= Rr; x++) pon(g, cin, x % 2 ? 2 : 3, x, cinY);
      if (clase !== "mago" && clase !== "brujo") pon(g, R.bronce, 4, Rr - 1, cinY);
    } else { const [, L, Rr] = fila(hip - 1); for (let x = L; x <= Rr; x++) pon(g, R.madera, 2, x, hip - 1); }
    G.fila = fila;
  }

  /* ---------- Escudo (brazo lejano, por delante del cuerpo) ---------- */
  function escudoF(D, G, m) {
    const { g, S } = G;
    const alto = S.manoF[1] < 1;
    const sx = m[0] + (alto ? 1 : 0.5), sy = m[1] - (alto ? 1 : 1.5);
    K().ell(sx, sy, 2.2, 4.2).pintar(g, R.bronce, { relieve: 2, separar: true });
    K().ell(sx + 0.4, sy, 1.2, 3.1).pintar(g, D.tela, { relieve: 1.5 });
    pon(g, R.hierro, 4, Math.round(sx + 0.4), Math.round(sy)); pon(g, R.hierro, 2, Math.round(sx + 0.4), Math.round(sy) + 1);
  }

  /* ---------- Cabeza ---------- */
  function cabeza(D, G) {
    const { g, t, cab } = G;
    const [cx, cy] = cab;
    const { raza, piel } = D;
    const rx = t.rx, ry = t.ry;
    const drac = raza === "draconido";
    const top = cy - ry;
    const c = K().ell(cx, cy, rx, ry);
    if (!drac) { c.on(Math.round(cx + rx + 0.4), Math.round(cy) + 2); }
    c.pintar(g, piel, { relieve: 4 });
    /* Mejilla y mandíbula más claras por delante, sombra bajo la barbilla. */
    for (let x = Math.round(cx - rx); x <= cx + rx; x++) { const y = Math.round(cy + ry); if (g.rampa(x, y) === piel) pon(g, piel, 1, x, y); }
    const ex = Math.round(cx + 0.5), ey = Math.round(cy);
    const E = { cx, cy, rx, ry, top, ex, ey, fx: ex + 4 };
    G.E = E;
    if (drac) hocico(D, G, E);
    /* Pelo (sale si el tocado no lo tapa entero). */
    const tapa = ["capucha", "cofia", "yelmo", "cuernos", "lobo"].includes(D.sombrero);
    if (!drac && !tapa) peloDelante(D, G, E);
    if (!drac) { oreja(D, G, E); cara(D, G, E); }
    if (D.barba !== "ninguna") barba(D, G, E);
    accesorioCara(D, G, E);
    if (!drac && tapa) peloBajoTocado(D, G, E);
    tocado(D, G, E);
    rasgos(D, G, E);
  }

  function hocico(D, G, E) {
    const { g } = G;
    const { cx, cy, ry, top } = E;
    const piel = D.piel;
    K().poly([[cx + 1, cy - 2], [cx + 7.5, cy - 0.5], [cx + 9.2, cy + 1.5], [cx + 8.5, cy + 3.5], [cx + 2, cy + 4.6]]).pintar(g, piel, { relieve: 2.5, separar: true });
    for (let y = Math.floor(top); y <= cy + ry; y++) for (let x = 0; x < W; x++) if ((x + y * 2) % 4 === 0 && g.rampa(x, y) === piel && g.get(x, y) === piel[2]) pon(g, piel, 3, x, y);
    const ex = Math.round(cx + 2), ey = Math.round(cy - 1);
    pon(g, piel, 1, ex - 1, ey - 1); pon(g, piel, 1, ex, ey - 1); pon(g, piel, 1, ex + 1, ey - 1);
    const gesto = G.S.gesto;
    if (gesto === "alegre" || gesto === "ko") { pon(g, NEGRO_R, 1, ex, ey); pon(g, NEGRO_R, 1, ex + 1, ey); }
    else if (gesto === "dolor") { pon(g, NEGRO_R, 1, ex, ey); pon(g, NEGRO_R, 1, ex + 1, ey + 1); pon(g, NEGRO_R, 1, ex, ey + 1); }
    else { pon(g, D.ojos, 4, ex, ey); pon(g, NEGRO_R, 0, ex + 1, ey); pon(g, D.ojos, 3, ex, ey + 1); pon(g, D.ojos, 2, ex + 1, ey + 1); }
    pon(g, piel, 0, Math.round(cx + 8), Math.round(cy + 1));
    for (let x = Math.round(cx + 3); x <= cx + 8; x++) pon(g, piel, 1, x, Math.round(cy + 3));
    if (gesto === "furia" || gesto === "dolor") { pon(g, BLANCO_R, 3, Math.round(cx + 6), Math.round(cy + 3)); pon(g, BLANCO_R, 3, Math.round(cx + 4), Math.round(cy + 3)); }
    /* Vientre claro bajo la mandíbula. */
    pon(g, R.hueso, 3, Math.round(cx + 2), Math.round(cy + 4)); pon(g, R.hueso, 2, Math.round(cx + 3), Math.round(cy + 4));
  }

  function oreja(D, G, E) {
    const { g } = G;
    const { cx, cy } = E;
    const piel = D.piel;
    const ox = Math.round(cx - 2), oy = Math.round(cy);
    if (D.raza === "elfo" || D.raza === "gnomo" || D.raza === "semiorco" || D.raza === "tiefling") {
      const l = D.raza === "elfo" ? 4.5 : D.raza === "gnomo" ? 2.5 : 1.6;
      K().poly([[ox + 1.5, oy + 2.5], [ox + 1.5, oy - 0.5], [ox - 1 - l, oy - 1.5 - l * 0.55]]).rect(ox, oy, 2, 2).pintar(g, piel, { relieve: 1, min: 2, separar: true });
      pon(g, piel, 1, ox + 1, oy + 1); pon(g, piel, 1, ox, oy);
    } else {
      K().rect(ox, oy, 2, 3).pintar(g, piel, { relieve: 1, min: 2, separar: true });
      pon(g, piel, 1, ox + 1, oy + 1);
    }
    if (D.accesorio === "pendiente") { pon(g, R.bronce, 4, ox, oy + 3); pon(g, R.bronce, 2, ox, oy + 4); }
  }

  function cara(D, G, E) {
    const { g } = G;
    const { ex, ey, fx, cx, cy } = E;
    const piel = D.piel, ir = D.ojos;
    const sombra = D.clase === "brujo" && D.sombrero === "capucha";
    const gesto = G.S.gesto || D.gesto;
    const brilla = D.raza === "tiefling";
    if (sombra) {
      for (let y = ey - 1; y <= ey + 5; y++) for (let x = ex - 2; x < W; x++) if (g.rampa(x, y) === piel) pon(g, y < ey + 2 ? R.sombra : piel, y < ey + 2 ? 2 : 0, x, y);
      pon(g, R.magia, 4, ex + 1, ey + 1); pon(g, R.magia, 3, ex, ey + 1); pon(g, R.magia, 4, fx, ey + 1);
      return;
    }
    const ojo = (x, ancho) => {
      if (gesto === "alegre") { pon(g, NEGRO_R, 1, x, ey + 1); if (ancho > 1) pon(g, NEGRO_R, 1, x + 1, ey + 1); pon(g, NEGRO_R, 1, x - (ancho > 1 ? 0 : 0), ey + 1); if (ancho > 1) { pon(g, NEGRO_R, 1, x - 1, ey + 2); pon(g, NEGRO_R, 1, x + 2, ey + 2); } return; }
      if (gesto === "ko") { pon(g, NEGRO_R, 1, x, ey + 1); if (ancho > 1) pon(g, NEGRO_R, 1, x + 1, ey + 1); return; }
      if (gesto === "dolor") { if (ancho > 1) { pon(g, NEGRO_R, 1, x, ey); pon(g, NEGRO_R, 1, x + 1, ey + 1); pon(g, NEGRO_R, 1, x, ey + 2); } else { pon(g, NEGRO_R, 1, x, ey); pon(g, NEGRO_R, 1, x - 1, ey + 1); pon(g, NEGRO_R, 1, x, ey + 2); } return; }
      if (brilla) {
        pon(g, R.bronce, 4, x, ey + 1); pon(g, ir, 3, x, ey + 2);
        if (ancho > 1) { pon(g, R.bronce, 4, x + 1, ey + 1); pon(g, ir, 2, x + 1, ey + 2); }
      } else if (ancho > 1) {
        pon(g, NEGRO_R, 0, x, ey); pon(g, NEGRO_R, 0, x + 1, ey);
        pon(g, ir, 1, x, ey + 1); pon(g, BLANCO_R, 4, x + 1, ey + 1);
        pon(g, ir, 3, x, ey + 2); pon(g, ir, 2, x + 1, ey + 2);
      } else {
        pon(g, NEGRO_R, 0, x, ey); pon(g, ir, 1, x, ey + 1); pon(g, ir, 2, x, ey + 2);
      }
      if (gesto === "furia") { pon(g, NEGRO_R, 1, x, ey - 1); if (ancho > 1) pon(g, NEGRO_R, 1, x - 1, ey - 1); pon(g, NEGRO_R, 1, x + (ancho > 1 ? 1 : 0), ey); }
    };
    ojo(ex, 2);
    ojo(fx, 1);
    /* Rubor, nariz y boca. */
    pon(g, R.piel.roja, 4, ex - 1, ey + 3);
    if (D.accesorio !== "pecas" && piel !== R.piel.roja) pon(g, R.piel.roja, 4, ex, ey + 3);
    const nx = Math.round(cx + E.rx + 0.4), ny = ey + 2;
    pon(g, piel, 3, nx, ny); pon(g, piel, 1, nx - 1, ny + 1);
    const by = ey + 4, bx = fx - 1;
    if (gesto === "alegre") { pon(g, NEGRO_R, 1, bx, by); pon(g, NEGRO_R, 1, bx + 1, by); pon(g, R.sangre, 4, bx, by + 1); }
    else if (gesto === "dolor") { pon(g, NEGRO_R, 1, bx, by); pon(g, NEGRO_R, 1, bx + 1, by + 1); }
    else if (gesto === "furia") { pon(g, NEGRO_R, 1, bx, by); pon(g, BLANCO_R, 4, bx + 1, by); }
    else if (gesto === "ko") { pon(g, NEGRO_R, 1, bx + 1, by); }
    else pon(g, piel, 0, bx + 1, by);
    if (D.raza === "semiorco") { pon(g, R.hueso, 4, bx + 1, by - 1); pon(g, R.hueso, 3, bx + 1, by); pon(g, piel, 0, ex, ey - 1); pon(g, piel, 0, ex + 1, ey - 1); pon(g, piel, 0, fx, ey - 1); }
    if (D.clase === "picaro" && D.sombrero === "capucha") K().rect(ex - 1, ey + 3, 8, 3).pintar(g, D.tela, { relieve: 1, max: 2, separar: true });
    if (D.raza === "gnomo") { K().rect(nx, ny - 1, 2, 2).on(nx + 1, ny + 1).pintar(g, piel, { relieve: 1, min: 2 }); pon(g, R.piel.roja, 4, nx + 1, ny); }
  }

  function barba(D, G, E) {
    const { g } = G;
    const { cx, cy, ex, ey, fx } = E;
    const pelo = D.pelo, b = D.barba;
    const c = K();
    if (b === "larga") c.poly([[cx - 2.5, cy + 0.5], [cx + 6.5, cy + 2.5], [cx + 6, cy + 6], [cx + 3, cy + 10.5], [cx - 1, cy + 8]]);
    else if (b === "corta") c.poly([[cx - 2.5, cy + 0.5], [cx + 6.5, cy + 3.5], [cx + 5, cy + 6.5], [cx, cy + 6]]);
    else if (b === "perilla") c.rect(fx - 1, ey + 4, 3, 3).off(fx + 1, ey + 6);
    if (b === "larga" || b === "corta") { c.quitarRect(fx - 2, ey + 4, 3, 1); for (let y = 0; y < ey + 3; y++) c.quitarRect(ex - 1, y, 12, 1); }
    if (!c.vacia()) c.pintar(g, pelo, { relieve: 2, separar: true });
    /* Bigote. */
    if (b !== "perilla") for (let x = fx - 2; x <= fx + 1; x++) pon(g, pelo, x === fx - 2 ? 2 : 3, x, ey + 3);
    pon(g, NEGRO_R, 1, fx - 1, ey + 4); pon(g, NEGRO_R, 1, fx, ey + 4);
    if (b === "larga") for (let y = ey + 6; y < ey + 10; y += 2) pon(g, pelo, 1, Math.round(cx + 2 + ((y >> 1) & 1)), y);
  }

  /* Pelo detrás del cuerpo (largo, coleta, trenzas, melena). */
  function peloTrasero(D, G) {
    if (D.raza === "draconido") return;
    const { g, cab, t } = G;
    const [cx, cy] = cab;
    const p = D.peinado, pelo = D.pelo;
    if (["capucha", "cofia", "lobo"].includes(D.sombrero) && p !== "trenzas") return;
    const c = K();
    if (p === "largo") c.poly([[cx - t.rx + 1, cy - 4], [cx - 1, cy - 3], [cx - 1.5, cy + 7], [cx - 3, cy + 9.5], [cx - t.rx - 1.5, cy + 9], [cx - t.rx - 1, cy]]);
    else if (p === "coleta") c.curva(cx - t.rx + 1, cy - 3, cx - t.rx - 4, cy, cx - t.rx - 2, cy + 7, 3.4, 1.6);
    else if (p === "trenzas") { for (let k = 0; k < 4; k++) c.ell(cx - t.rx + 0.5 - k * 0.4, cy + 2 + k * 2.2, 1.3, 1.2); }
    else return;
    c.pintar(g, pelo, { relieve: 2, separar: true });
    if (p === "trenzas") { for (let k = 0; k < 4; k++) pon(g, pelo, 1, Math.round(cx - t.rx + 0.5 - k * 0.4), Math.round(cy + 3 + k * 2.2)); pon(g, R.tela.granate, 3, Math.round(cx - t.rx - 1), Math.round(cy + 10)); }
    if (p === "coleta") pon(g, R.tela.granate, 3, Math.round(cx - t.rx), Math.round(cy - 2));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && (x * 7 + y) % 5 === 0 && g.get(x, y) === pelo[2]) pon(g, pelo, 1, x, y);
  }

  /* Pelo sobre la cabeza: coronilla, nuca y flequillo; la cara queda libre. */
  function peloDelante(D, G, E) {
    const { g } = G;
    const { cx, cy, rx, ry, top, ex, ey } = E;
    const p = D.peinado, pelo = D.pelo;
    if (p === "calvo") { pon(g, D.piel, 4, Math.round(cx - 1), Math.round(top + 1)); return; }
    const c = K();
    const ext = p === "rizado" ? 1.1 : p === "rapado" ? 0.1 : 0.6;
    c.ell(cx - 0.3, cy - 0.7, rx + ext, ry + (p === "rapado" ? 0.1 : 0.4));
    const cara = (x, y) => (x >= ex - 2 && y >= ey) || (x >= cx + rx - 0.5 && y >= ey - 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && (cara(x, y) || y > cy + (p === "melena" ? 3 : 1) || (y > ey && x > cx - 3)) && !(p === "largo" && y <= cy + 4 && x < cx - 2)) c.off(x, y);
    /* Flequillo y patilla. */
    if (p !== "rapado") {
      c.on(ex - 2, ey).on(ex - 2, ey + 1).on(ex - 1, ey);
      if (p === "puntas") c.on(ex + 1, ey).on(ex + 3, ey);
      else c.on(ex + 2, ey);
    }
    if (p === "melena") { c.rect(Math.round(cx - rx - 0.5), Math.round(cy), 4, 4); c.on(ex - 2, ey + 2); }
    if (p === "recogido") c.ell(cx - rx + 0.5, top + 1.5, 2.4, 2.2);
    if (p === "rizado") for (let k = -3; k <= 2; k++) c.ell(cx + k * 2, top + 0.5 + Math.abs(k + 0.5) * 0.9, 1.6, 1.6);
    if (p === "puntas") { c.poly([[cx - 4, top + 2], [cx - 9, top - 1], [cx - 2, top + 1]]); c.poly([[cx - 1, top + 1], [cx - 3, top - 4], [cx + 2, top + 0.5]]); c.poly([[cx + 2, top + 1], [cx + 3, top - 3], [cx + 5, top + 2]]); }
    if (p === "cresta") {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y)) c.off(x, y);
      c.poly([[cx - 6, cy - 1], [cx - 5, top - 2], [cx + 1, top - 3.5], [cx + 4, top - 0.5], [cx + 3, top + 2], [cx - 3, top + 2.5]]);
    }
    if (p === "coleta" || p === "trenzas") c.on(Math.round(cx - rx), Math.round(cy - 2));
    if (p === "rapado") {
      for (let y = 0; y < H; y++) if (y > cy - 2) c.quitarRect(0, y, W, 1);
      c.pintar(g, pelo, { relieve: 3, max: 2 });
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && (x + y) % 2) pon(g, pelo, 1, x, y);
      return;
    }
    if (p === "cresta") {
      /* Laterales rapados. */
      for (let y = Math.floor(top + 2); y < cy + 1; y++) for (let x = Math.round(cx - rx); x < ex - 1; x++) if (g.rampa(x, y) === D.piel && (x + y) % 2 === 0) pon(g, pelo, 1, x, y);
    }
    c.pintar(g, pelo, { relieve: 3, separar: true });
    /* Mechones. */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && ((x * 5 + y * 3) % 7 === 0) && g.get(x, y) === pelo[2]) pon(g, pelo, 1, x, y);
    if (p === "rizado") for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && (x * 3 + y * 5) % 7 === 0) pon(g, pelo, 3, x, y);
    /* Brillo de pelo (banda). */
    for (let x = Math.round(cx - 3); x <= cx + 1; x++) { const y = Math.round(top + 2 + (x - cx) * 0.2); if (c.tiene(x, y) && g.rampa(x, y) === pelo) pon(g, pelo, 4, x, y); }
  }
  /* Bajo yelmos y capuchas asoma un mechón en la frente. */
  function peloBajoTocado(D, G, E) {
    if (D.peinado === "calvo" || D.peinado === "rapado" || D.sombrero === "lobo") return;
    const { g } = G;
    if (D.sombrero === "yelmo" || D.sombrero === "cuernos") return;
    pon(g, D.pelo, 2, E.ex - 1, E.ey); pon(g, D.pelo, 3, E.ex, E.ey - 1); pon(g, D.pelo, 2, E.ex + 2, E.ey - 1);
  }

  /* ---------- Tocados ---------- */
  function tocado(D, G, E) {
    const { g, t, top: tTop, tx, S } = G;
    const { cx, cy, rx, ry, top, ex, ey, fx } = E;
    const s = D.sombrero, tela = D.tela;
    const viento = S.sube || S.incl > 1 ? 1 : 0;
    if (s === "capucha" || s === "cofia") {
      const ram = s === "cofia" ? R.hierro : D.capa || tela;
      const c = K().ell(cx - 0.4, cy - 0.3, rx + 1, ry + 0.9);
      c.rect(tx - t.m, tTop - 1, 2 * t.m + 1, 3);
      if (s === "capucha") c.poly([[cx - 4, top + 1], [cx - 1, top], [cx - 8 - viento, top + 4 + viento]]);
      c.quitarEll(cx + 3.4, cy + 2.2, 3.4, ry - 2.3);
      c.pintar(g, ram, { relieve: 3, separar: true });
      if (s === "cofia") {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && (x + y) % 2 === 0) pon(g, ram, Math.max(1, ram.indexOf(g.get(x, y)) - 1), x, y);
      } else {
        /* Borde de la capucha más oscuro alrededor de la cara. */
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && g.rampa(x + 1, y) === D.piel && !c.tiene(x + 1, y)) pon(g, ram, 1, x, y);
      }
    } else if (s === "yelmo" || s === "cuernos") {
      const y = K().ell(cx, cy - 0.5, rx + 0.6, ry + 0.4);
      for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) if ((j >= ey && x > cx - 2) || j > cy + 3) y.off(x, j);
      y.rect(Math.round(cx + rx - 1), ey, 2, 2);
      y.pintar(g, R.hierro, { relieve: 3 });
      for (let x = 0; x < W; x++) if (g.rampa(x, ey - 1) === R.hierro) pon(g, R.bronce, x % 2 ? 2 : 3, x, ey - 1);
      pon(g, NEGRO_R, 1, ex - 1, ey); /* rendija */
      for (let j = Math.round(top); j < ey - 1; j++) if (g.rampa(Math.round(cx), j) === R.hierro) pon(g, R.hierro, 4, Math.round(cx), j);
      if (s === "yelmo") K().curva(cx + 1, top - 1, cx - 3, top - 4, cx - 8, top + 3 + viento, 2.6, 1.6).pintar(g, tela, { relieve: 2, separar: true });
      else {
        K().curva(cx - 3, top + 2, cx - 6, top + 1, cx - 6, top - 4, 2.4, 1.2).pintar(g, R.hueso, { relieve: 1, separar: true });
        K().curva(cx + 3, top + 1.5, cx + 6, top, cx + 5, top - 4, 2.2, 1.2).pintar(g, R.hueso, { relieve: 1, max: 3, separar: true });
      }
    } else if (s === "sombrero") {
      const ram = D.clase === "explorador" ? R.madera : R.tela.marron;
      K().ell(cx + 0.5, top + 2.6, rx + 3, 1.4).pintar(g, ram, { relieve: 2, separar: true });
      K().ell(cx - 0.5, top + 0.6, 4.2, 2.6).pintar(g, ram, { relieve: 3, separar: true });
      for (let x = Math.round(cx - 4); x <= cx + 3; x++) if (g.rampa(x, Math.round(top + 2)) === ram) pon(g, tela, 3, x, Math.round(top + 2));
    } else if (s === "puntiagudo") {
      K().ell(cx + 0.5, top + 2.6, rx + 3, 1.6).pintar(g, tela, { relieve: 2, separar: true });
      const cono = K().poly([[cx - 4.5, top + 2.5], [cx + 4.5, top + 2.5], [cx + 1.5, top - 2.5], [cx - 4 - viento, top - 7.5], [cx - 2, top - 2.5]]);
      cono.pintar(g, tela, { relieve: 3, separar: true });
      for (let x = 0; x < W; x++) if (cono.tiene(x, Math.round(top + 1))) pon(g, R.bronce, x % 2 ? 3 : 4, x, Math.round(top + 1));
      pon(g, R.bronce, 4, Math.round(cx - 1), Math.round(top - 2)); pon(g, R.bronce, 3, Math.round(cx - 2), Math.round(top - 2)); pon(g, R.bronce, 3, Math.round(cx - 1), Math.round(top - 3));
    } else if (s === "emplumado") {
      K().ell(cx + 0.5, top + 2.4, rx + 2, 1.5).pintar(g, tela, { relieve: 2, separar: true });
      K().ell(cx - 0.5, top + 0.4, 4, 2.6).pintar(g, tela, { relieve: 3, separar: true });
      for (let x = Math.round(cx - 4); x <= cx + 3; x++) if (g.rampa(x, Math.round(top + 2)) === tela) pon(g, R.tela.granate, 3, x, Math.round(top + 2));
      const pluma = tela === R.tela.granate ? R.tela.blanco : R.tela.granate;
      K().curva(cx - 2, top, cx - 6, top - 2, cx - 9, top - 5 - viento, 2.4, 1).pintar(g, pluma, { relieve: 1, separar: true });
    } else if (s === "corona_flores") {
      const y0 = top + 2;
      let k = 0;
      for (let x = Math.round(cx - rx + 1); x <= cx + rx - 1; x += 2) {
        const y = Math.round(y0 + Math.abs(x - cx) * 0.15);
        const fl = FLORES[(k++) % FLORES.length];
        pon(g, fl, 3, x, y); pon(g, fl, 4, x, y - 1); pon(g, fl, 2, x + 1, y);
        pon(g, R.hoja, 3, x + 1, y - 1);
      }
    } else if (s === "diadema") {
      for (let x = Math.round(cx - rx + 1); x <= cx + rx - 1; x++) { const y = Math.round(top + 2.5 + (x - cx) * 0.25); if (g.get(x, y)) pon(g, R.bronce, x % 2 ? 3 : 4, x, y); }
      const gx = Math.round(cx + 3), gy = Math.round(top + 3.2);
      pon(g, R.mar, 4, gx, gy); pon(g, R.mar, 3, gx, gy + 1);
    } else if (s === "corona") {
      const y0 = Math.round(top + 1);
      const c = K().rect(Math.round(cx - 4), y0, 8, 2);
      for (const x of [cx - 4, cx - 1.5, cx + 1, cx + 3]) c.on(Math.round(x), y0 - 1).on(Math.round(x), y0 - 2);
      c.pintar(g, R.bronce, { relieve: 1.5, separar: true });
      pon(g, R.sangre, 4, Math.round(cx), y0 + 1); pon(g, R.mar, 4, Math.round(cx - 3), y0 + 1);
    } else if (s === "panuelo") {
      const ram = tela === R.tela.granate ? R.tela.azul : R.tela.granate;
      const c = K().ell(cx - 0.3, cy - 1.2, rx + 0.6, ry - 0.6);
      for (let y = 0; y < H; y++) if (y > ey - 1) c.quitarRect(0, y, W, 1);
      c.pintar(g, ram, { relieve: 3, separar: true });
      K().poly([[cx - rx, cy - 2], [cx - rx - 4 - viento, cy - 1], [cx - rx - 3, cy + 2]]).pintar(g, ram, { relieve: 1, separar: true });
      for (let x = 0; x < W; x++) if (c.tiene(x, Math.round(cy - 2)) && x % 3 === 0) pon(g, BLANCO_R, 3, x, Math.round(cy - 3));
    } else if (s === "lobo") {
      const c = K().ell(cx - 0.5, cy - 1.6, rx + 0.9, ry - 0.6);
      for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) if ((j >= ey && x > cx - 3) || j > cy + 3) c.off(x, j);
      c.rect(Math.round(cx - rx - 1), Math.round(cy - 1), 3, 5);
      c.pintar(g, LOBO, { relieve: 3, separar: true });
      for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) if (c.tiene(x, j) && !c.tiene(x, j + 1) && (x % 2 === 0)) pon(g, LOBO, 1, x, j);
      /* Orejas. */
      K().poly([[cx - 4.5, top + 1.5], [cx - 1.5, top + 0.5], [cx - 4, top - 3.5]]).pintar(g, LOBO, { relieve: 1, separar: true });
      K().poly([[cx - 0.5, top + 0.5], [cx + 2.5, top + 1], [cx + 0.5, top - 3.5]]).pintar(g, LOBO, { relieve: 1, max: 3, separar: true });
      pon(g, LOBO, 0, Math.round(cx - 3), Math.round(top - 1)); pon(g, LOBO, 0, Math.round(cx + 0.5), Math.round(top - 1));
      /* Hocico sobre la frente con dientes, nariz y ojo. */
      const sy = ey - 2;
      K().ell(cx + 5, sy, 2.6, 1.4).pintar(g, LOBO, { relieve: 1.5, min: 2, separar: true });
      pon(g, NEGRO_R, 0, Math.round(cx + 7.5), sy - 1); pon(g, NEGRO_R, 1, Math.round(cx + 7.5), sy);
      for (let x = Math.round(cx + 3); x <= cx + 7; x += 2) pon(g, BLANCO_R, 3, x, sy + 2);
      pon(g, FLORES[1], 3, Math.round(cx + 2), sy - 2); pon(g, NEGRO_R, 0, Math.round(cx + 3), sy - 2);
    }
  }

  /* Rasgos de raza por encima del tocado. */
  function rasgos(D, G, E) {
    const { g } = G;
    const { cx, cy, rx, ry, top } = E;
    const r = D.raza;
    const tapaCuernos = D.sombrero === "yelmo" || D.sombrero === "cuernos";
    if ((r === "tiefling" || r === "satiro") && !tapaCuernos) {
      const ram = r === "tiefling" ? CUERNO : R.hueso, k = r === "tiefling" ? 1 : 0.65;
      K().curva(cx + 1, top + 2, cx - 1, top - 3 * k, cx - 4 - 2 * k, top - 1 * k, 2.6, 1).pintar(g, ram, { relieve: 1, separar: true });
      K().curva(cx + 4, top + 2.5, cx + 4, top - 2 * k, cx + 1.5, top - 2 * k, 2, 1).pintar(g, ram, { relieve: 1, max: 2, separar: true });
    }
    if (r === "draconido" && !tapaCuernos) {
      K().linea(cx - 2, top + 2, cx - 7, top - 1, 2).pintar(g, R.hueso, { relieve: 1, separar: true });
      K().linea(cx, top + 1, cx - 3, top - 2, 1).pintar(g, R.hueso, { relieve: 1, separar: true });
      for (let y = Math.round(top + 4); y < cy + ry; y += 2) pon(g, R.hueso, 3, Math.round(cx - rx), y);
    }
  }

  /* ---------- Accesorios ---------- */
  function accesorioCara(D, G, E) {
    const { g } = G;
    const { ex, ey, fx, cx, top } = E;
    const a = D.accesorio;
    if (D.raza === "draconido" && a !== "parche" && a !== "cicatriz") return;
    if (a === "parche") {
      const px = D.raza === "draconido" ? Math.round(cx + 2) : ex, py = D.raza === "draconido" ? Math.round(E.cy - 1) : ey;
      trazo(g, NEGRO_R, 0, px - 1, py, Math.round(cx - 5), Math.round(top + 2));
      K().rect(px - 1, py, 4, 3).off(px - 1, py + 2).off(px + 2, py + 2).pintar(g, NEGRO_R, { plano: 1 });
      pon(g, NEGRO_R, 3, px, py); pon(g, NEGRO_R, 2, px + 1, py);
    } else if (a === "cicatriz") {
      const x0 = D.raza === "draconido" ? Math.round(cx + 1) : ex - 1;
      trazo(g, R.piel.roja, 4, x0, ey - 1, x0 + 2, ey + 3);
    } else if (a === "gafas") {
      for (const [x, y] of [[ex - 1, ey], [ex - 1, ey + 1], [ex - 1, ey + 2], [ex, ey + 3], [ex + 1, ey + 3], [ex + 2, ey], [ex + 2, ey + 1], [ex + 2, ey + 2], [ex, ey - 1], [ex + 1, ey - 1], [ex + 3, ey + 1], [fx - 1, ey + 1], [fx + 1, ey + 1]]) pon(g, R.bronce, 3, x, y);
      trazo(g, R.bronce, 2, ex - 2, ey + 1, ex - 3, ey + 1);
    } else if (a === "pecas") {
      for (const [x, y] of [[ex - 1, ey + 3], [ex + 1, ey + 3], [ex, ey + 4], [fx + 1, ey + 3]]) pon(g, D.piel, 1, x, y);
    } else if (a === "pintura") {
      const ram = D.tela === R.tela.azul ? R.sangre : R.tela.azul;
      for (const x of [ex - 1, ex, ex + 1, ex + 2, fx]) pon(g, ram, 3, x, ey + 3);
      pon(g, ram, 3, ex - 2, ey + 2);
    }
  }
  function bufanda(D, G, trasera) {
    const { g, top, tx, S } = G;
    const ram = [R.tela.granate, R.tela.terracota, R.tela.rosa, R.tela.purpura].includes(D.tela) ? R.tela.ocre : R.tela.granate;
    if (trasera) {
      const v = S.sube || S.incl > 0 ? 2 : 0;
      K().poly([[tx - 2, top - 0.5], [tx - 7 - v, top + 1 - v], [tx - 7 - v, top + 3 - v], [tx - 2, top + 2]]).pintar(g, ram, { relieve: 1, separar: true });
      return;
    }
    const c = K().rect(tx - 3, top - 1, 8, 3).off(tx - 3, top + 1).off(tx + 4, top + 1);
    c.pintar(g, ram, { relieve: 1.5, separar: true });
    for (let x = tx - 2; x <= tx + 3; x += 2) pon(g, ram, 4, x, top - 1);
    for (let x = tx - 2; x <= tx + 3; x += 2) pon(g, ram, 1, x, top + 1);
  }

  /* ---------- Objetos a la espalda ---------- */
  function cola(D, G) {
    const { g, hip, hx, S } = G;
    const piel = D.piel;
    const a = [hx - 2, hip - 1], c = [hx - 9, hip + 3], b = [hx - 8, hip - 5 + (S.sube ? 1 : 0)];
    K().curva(a[0], a[1], c[0], c[1], b[0], b[1], 1.6, 1.2).pintar(g, piel, { relieve: 1, separar: true });
    K().poly([[b[0] - 1.5, b[1] + 0.5], [b[0] + 1.5, b[1] + 0.5], [b[0], b[1] - 2.5]]).rect(b[0] - 1, b[1] - 1, 2, 2).pintar(g, piel, { relieve: 1, min: 2 });
  }
  function aljaba(D, G) {
    const { g, top, hip, tx } = G;
    K().linea(tx - 3, top - 2, tx - 1, hip - 1, 3).pintar(g, R.madera, { relieve: 1, max: 2 });
    for (const [x, y, c] of [[tx - 4, top - 3, 0], [tx - 3, top - 4, 1], [tx - 2, top - 3, 2]]) { pon(g, BLANCO_R, 3, x, y); pon(g, R.tela.granate, 3, x, y - 1 - (c === 1 ? 0 : 0)); }
  }
  function laudEspalda(D, G) {
    const { g, top, hip, tx } = G;
    K().ell(tx - 4, hip - 1, 2.6, 3).pintar(g, R.madera, { relieve: 2 });
    K().linea(tx - 3, hip - 4, tx - 1, top - 5, 2).pintar(g, R.madera, { relieve: 1, max: 2 });
  }

  /* ---------- Armas ---------- */
  function arma(D, G, A, M, lejos) {
    const { g } = G;
    const tipo = A.segunda ? "daga" : D.arma;
    const at = eje(M, A.ang || 0);
    const P = (u, v = 0) => at(u, v).map(Math.round);
    const T = (ram, tono, u0, v0, u1, v1) => { const a = P(u0, v0), b = P(u1, v1); trazo(g, ram, tono, a[0], a[1], b[0], b[1]); };
    const bl = lejos ? 3 : 4;
    const metal = R.plata;
    switch (tipo) {
      case "espada":
        T(R.madera, 2, -1, 0, -2, 0);
        T(R.bronce, 3, 1, -1.5, 1, 1.5);
        T(metal, bl, 2, 0, 8, 0); T(metal, 2, 2, 1, 7, 1); pon(g, metal, 4, ...P(9, 0.4));
        break;
      case "daga":
        T(R.bronce, 2, 0.6, -1, 0.6, 1);
        T(metal, bl, 1.5, 0, 4, 0);
        break;
      case "dagas":
        T(R.bronce, 2, 0.6, -1, 0.6, 1);
        T(metal, bl, 1.5, 0, 4.4, 0); pon(g, metal, 2, ...P(2, 1));
        break;
      case "estoque":
        T(R.madera, 2, -1, 0, -2, 0);
        K().ell(...at(1, 0), 1.3, 1.3).pintar(g, R.bronce, { relieve: 1, min: 2 });
        T(metal, bl, 2, 0, 10, 0);
        break;
      case "cimitarra":
        T(R.madera, 2, -1, 0, -2, 0);
        T(R.bronce, 3, 1, -1.5, 1, 1.5);
        for (let u = 2; u <= 7; u++) { const v = -((u - 2) * (u - 2)) / 14; pon(g, metal, bl, ...P(u, v)); pon(g, metal, 2, ...P(u, v + 1)); }
        pon(g, metal, 4, ...P(8, -2.4));
        break;
      case "mandoble":
        T(R.madera, 2, -1, 0, -3, 0);
        T(R.bronce, 3, 1, -2, 1, 2);
        T(metal, bl, 2, 0, 11, 0); T(metal, 2, 2, 1, 10, 1); T(metal, 3, 2, -1, 10, -1); pon(g, metal, 4, ...P(12, 0));
        break;
      case "hacha":
        T(R.madera, 3, -3, 0, 7, 0);
        K().poly([at(4.5, 0), at(4, 4.4), at(8.6, 5.2), at(8.8, -1.2), at(7, -0.5)]).pintar(g, metal, { relieve: 2, separar: true });
        pon(g, metal, 4, ...P(7.6, 3.6)); pon(g, metal, 4, ...P(8, 4.2));
        break;
      case "garrote":
        K().linea(...at(-2, 0), ...at(3, 0), 1).linea(...at(3, 0), ...at(7, 0), 2).ell(...at(7.4, 0), 1.6, 1.6).pintar(g, R.madera, { relieve: 1.5, separar: true });
        pon(g, R.hierro, 4, ...P(6, -1.5)); pon(g, R.hierro, 4, ...P(8, 1.5));
        break;
      case "martillo":
        T(R.madera, 3, -3, 0, 6, 0);
        K().poly([at(5, -2.2), at(8.4, -2.2), at(8.4, 2.6), at(5, 2.6)]).pintar(g, R.hierro, { relieve: 2, separar: true });
        break;
      case "maza":
        T(R.madera, 3, -2, 0, 4, 0);
        K().ell(...at(5.6, 0), 2, 2).pintar(g, R.hierro, { relieve: 1.5, min: 2, separar: true });
        for (const v of [-2.4, 2.4]) pon(g, R.hierro, 3, ...P(5.6, v));
        pon(g, R.hierro, 3, ...P(8, 0));
        break;
      case "lanza":
        T(R.madera, 3, -6, 0, 9, 0);
        K().poly([at(9, -1.4), at(13, 0), at(9, 1.4)]).pintar(g, metal, { relieve: 1, min: 3, separar: true });
        pon(g, D.tela, 3, ...P(8, 1)); pon(g, D.tela, 2, ...P(7, 1.5));
        break;
      case "hoz":
        T(R.madera, 3, -4, 0, 8, 0);
        for (let k = 0; k <= 6; k++) { const a = rad(-90 + k * 22); pon(g, metal, k < 5 ? bl : 2, ...P(8 + Math.sin(a) * 0.5 - 0 + Math.cos(a + Math.PI / 2) * 0, -0)); }
        for (let k = 0; k <= 5; k++) pon(g, metal, k === 5 ? 4 : bl, ...P(8.5 - k * 0.5 * (k / 5), k * 0.9 + (k > 3 ? 0 : 0)));
        for (let k = 0; k <= 5; k++) pon(g, metal, 2, ...P(7.8 - k * 0.6 * (k / 5), k * 0.9));
        break;
      case "baston":
      case "baston_sol":
        T(R.madera, (k => (k % 3 === 0 ? 2 : 3)), -6, 0, 11, 0);
        if (tipo === "baston") {
          T(R.madera, 2, 11, -1, 12, -1); T(R.madera, 2, 11, 1, 12, 1);
          K().ell(...at(12.8, 0), 1.6, 1.6).pintar(g, LUZ.mago, { relieve: 1, min: 2 });
          pon(g, BLANCO_R, 4, ...P(13.2, -0.7));
        } else {
          K().ell(...at(12.6, 0), 1.8, 1.8).pintar(g, R.bronce, { relieve: 1, min: 2, separar: true });
          for (const [u, v] of [[15, 0], [12.6, 2.6], [12.6, -2.6], [14.5, 1.8], [14.5, -1.8]]) pon(g, LUZ.clerigo, 3, ...P(u, v));
          pon(g, LUZ.clerigo, 4, ...P(12.6, 0));
        }
        break;
      case "varita":
        T(R.madera, 2, -1, 0, 4, 0);
        pon(g, LUZ.mago, 4, ...P(5, 0)); pon(g, LUZ.mago, 3, ...P(5, 1));
        break;
      case "libro": {
        const b = P(0, 0);
        if (A.abierto) {
          K().rect(b[0] - 2, b[1] - 3, 5, 2).pintar(g, R.hueso, { relieve: 1, min: 3 });
          pon(g, R.hueso, 1, b[0], b[1] - 3); pon(g, R.hueso, 1, b[0], b[1] - 2);
          for (let x = b[0] - 2; x <= b[0] + 2; x++) pon(g, D.clase === "brujo" ? R.sangre : D.tela, 2, x, b[1] - 1);
        } else {
          K().rect(b[0] - 1, b[1] - 3, 4, 5).pintar(g, D.clase === "brujo" ? R.sangre : D.tela, { relieve: 1.5, separar: true });
          for (let y = b[1] - 2; y <= b[1] + 1; y++) pon(g, R.hueso, 3, b[0] + 2, y);
          pon(g, R.bronce, 4, b[0], b[1] - 1);
        }
        break;
      }
      case "orbe":
        break; /* el orbe flota sobre la palma: se pinta aparte */
      case "arco": {
        const tensa = A.tensa;
        const tira = tensa ? -3 : 0;
        const pts = [];
        for (let k = -6; k <= 6; k++) { const v = k, u = 3.2 * (1 - (k * k) / 36) * 0 + (2.8 - (k * k) / 13); pts.push([u, v]); }
        /* El arco se dibuja en el eje perpendicular: u hacia delante (derecha), v a lo largo de la cuerda. */
        const ad = at;
        const ta = ad(-6, 0.6).map(Math.round), tb = ad(6, 0.6).map(Math.round), tm = ad(0, tira).map(Math.round);
        trazo(g, BLANCO_R, 2, ta[0], ta[1], tm[0], tm[1]); trazo(g, BLANCO_R, 2, tm[0], tm[1], tb[0], tb[1]);
        for (let i = 0; i < pts.length - 1; i++) { const a = ad(pts[i][1], pts[i][0]).map(Math.round), b = ad(pts[i + 1][1], pts[i + 1][0]).map(Math.round); trazo(g, R.madera, Math.abs(pts[i][1]) > 4 ? 2 : 3, a[0], a[1], b[0], b[1]); }
        pon(g, R.madera, 4, ...ad(-1, 2.8).map(Math.round));
        if (tensa) { const f0 = ad(0, tira).map(Math.round); trazo(g, R.madera, 3, f0[0], f0[1], f0[0] + 8, f0[1]); pon(g, metal, 4, f0[0] + 9, f0[1]); pon(g, R.tela.granate, 3, f0[0], f0[1] - 1); pon(g, R.tela.granate, 3, f0[0], f0[1] + 1); }
        break;
      }
      case "ballesta":
        T(R.madera, 3, -2, 0, 6, 0); T(R.madera, 2, -2, 1, 2, 1);
        T(R.hierro, 3, 5, -3, 5, 3); pon(g, R.hierro, 4, ...P(5, -3)); pon(g, R.hierro, 4, ...P(5, 3));
        T(BLANCO_R, 1, 5, -3, 3, 0); T(BLANCO_R, 1, 5, 3, 3, 0);
        break;
      case "laud": {
        const c = at(0, 0);
        K().linea(...at(1, 0), ...at(7, 0), 2).pintar(g, R.madera, { relieve: 1, max: 2, separar: true });
        K().ell(c[0], c[1], 2.8, 2.6).pintar(g, R.madera, { relieve: 2, min: 2, separar: true });
        pon(g, NEGRO_R, 0, Math.round(c[0]), Math.round(c[1]));
        K().rect(...P(7.5, -0.5), 2, 2).pintar(g, R.madera, { plano: 1 });
        for (let u = 1; u < 7; u++) pon(g, R.hueso, 2, ...P(u, 0));
        break;
      }
      case "flauta":
        T(R.madera, k => (k % 2 ? 3 : 2), -1, 0, 6, 0);
        pon(g, R.bronce, 4, ...P(-1, 0));
        break;
      default:
        break;
    }
  }
  function orbe(D, G, m, S) {
    const { g } = G;
    const x = m[0] + 1.5, y = m[1] - 2.5;
    K().ell(x, y, 1.8, 1.8).pintar(g, LUZ.brujo, { relieve: 1.5, min: 2 });
    pon(g, BLANCO_R, 4, Math.round(x - 0.6), Math.round(y - 0.6));
  }

  /* ---------- Efectos (después del contorno) ---------- */
  function efecto(D, G, e, A) {
    const { g, shN, mN, mF, S } = G;
    const libre = (x, y) => !g.get(x, y);
    if (e.tipo === "estela") {
      const r = D.arma === "mandoble" ? 12 : D.arma === "dagas" ? 8 : 10.5;
      const c = e.debil ? [shN[0] + 1, shN[1]] : [shN[0] + 3, shN[1] - 1];
      for (let a = e.a0; a <= e.a1; a += 3) {
        const k = (a - e.a0) / (e.a1 - e.a0);
        for (let dr = 0; dr < (e.debil ? 1 : 3); dr++) {
          const rr = r + 1 - dr;
          const x = Math.round(c[0] + Math.cos(rad(a)) * rr), y = Math.round(c[1] + Math.sin(rad(a)) * rr);
          if (!libre(x, y)) continue;
          const tono = e.debil ? 1 : Math.min(4, Math.round(1 + k * 3 - dr * 0.7));
          if (e.debil && umbral(x, y) > 0.5) continue;
          if (!e.debil && k < 0.35 && umbral(x, y) > k * 2.8) continue;
          pon(g, ESTELA, tono, x, y);
        }
      }
    } else if (e.tipo === "rayas") {
      const y0 = Math.round(mN[1]);
      for (const [dy, x0, x1] of [[-3, -10, -6], [0, -13, -7], [3, -9, -5]]) for (let x = G.hx + x0; x <= G.hx + x1; x++) if (libre(x, y0 + dy) && (x + dy) % 3 !== 0) pon(g, ESTELA, 2, x, y0 + dy);
    } else if (e.tipo === "flecha") {
      const y = Math.round(mF[1] - 1), x0 = Math.round(mF[0] + 2);
      for (let x = x0; x < Math.min(W - 1, x0 + 9); x++) pon(g, R.madera, 3, x, y);
      pon(g, R.plata, 4, Math.min(W - 1, x0 + 9), y); pon(g, R.plata, 3, Math.min(W - 2, x0 + 8), y - 1); pon(g, R.plata, 3, Math.min(W - 2, x0 + 8), y + 1);
      for (const [dy, a, b] of [[-2, -5, 0], [2, -3, 1]]) for (let x = x0 + a; x <= x0 + b; x++) if (libre(x, y + dy)) pon(g, ESTELA, 2, x, y + dy);
    } else if (e.tipo === "virote") {
      const at = eje(mN, A ? A.ang : 0);
      const p0 = at(7, 0).map(Math.round), p1 = at(14, 0).map(Math.round);
      trazo(g, R.hierro, 3, p0[0], p0[1], p1[0], p1[1]); pon(g, R.plata, 4, p1[0], p1[1]);
      for (let u = 4; u < 7; u++) { const p = at(u, -2).map(Math.round); if (libre(p[0], p[1])) pon(g, ESTELA, 2, p[0], p[1]); }
    } else if (e.tipo === "luz") {
      const ram = LUZ[D.clase] || LUZ.guerrero;
      let p = e.mano === "F" ? mF : mN;
      if (A && ["baston", "baston_sol", "lanza", "varita", "espada", "hacha", "martillo", "maza", "mandoble", "hoz", "estoque", "cimitarra", "garrote", "dagas"].includes(D.arma)) {
        const largo = { baston: 8.6, baston_sol: 8.6, lanza: 12, varita: 5, espada: 8, mandoble: 11, hacha: 7, martillo: 7, maza: 6, hoz: 8, estoque: 9, cimitarra: 7, garrote: 7, dagas: 4 }[D.arma];
        p = eje(mN, A.ang || 0)(largo, 0);
      } else if (D.arma === "orbe") p = [mN[0] + 1.5, mN[1] - 2.5];
      else if (D.arma === "libro" && A && A.mano === "F") p = [mF[0], mF[1] - 4];
      else p = [p[0] + 1, p[1] - 1];
      const r = e.grande ? 4.6 : 3.1;
      const [px, py] = p;
      for (let y = Math.floor(py - r - 1); y <= py + r + 1; y++) for (let x = Math.floor(px - r - 1); x <= px + r + 1; x++) {
        const d = Math.hypot(x - px, y - py) / r;
        if (d > 1) continue;
        const v = (1 - d) * 4.2;
        const tono = Math.min(4, Math.floor(v + umbral(x, y) * 0.9));
        if (tono < 1) continue;
        if (!libre(x, y) && tono < 3) continue;
        pon(g, ram, tono, x, y);
      }
      const ch = e.grande ? [[-6, -4], [5, -6], [6, 3], [-4, 5]] : [[-4, -4], [4, 3]];
      for (const [a, b] of ch) chispa(g, ram, Math.round(px + a), Math.round(py + b), e.grande && (a + b) % 2 === 0);
    } else if (e.tipo === "notas") {
      const ram = LUZ.bardo;
      const base = [mN[0] + 4, mN[1] - 6];
      const notas = e.f ? [[0, 0], [6, -3], [3, -8]] : [[2, -1], [7, -6]];
      for (const [a, b] of notas) nota(g, ram, Math.round(base[0] + a), Math.round(base[1] + b));
    } else if (e.tipo === "golpe") {
      const x = G.tx + 7, y = G.top - 3;
      for (const [a, b] of [[0, 0], [1, 1], [2, 2], [-1, 1], [0, 2], [2, 0], [3, -1], [-1, 3]]) if (libre(x + a, y + b)) pon(g, R.fuego, 4 - Math.abs(a - 1), x + a, y + b);
      chispa(g, BLANCO_R, x + 4, y + 4, false);
    } else if (e.tipo === "brillo") {
      const ram = LUZ.clerigo;
      const p = A ? eje(mN, A.ang || -90)(D.arma === "lanza" ? 12 : 8, 0) : [mN[0], mN[1] - 3];
      chispa(g, ram, Math.round(p[0]) + (e.f ? 2 : -2), Math.round(p[1]) - 1, true);
      chispa(g, ram, Math.round(p[0]) + (e.f ? -3 : 3), Math.round(p[1]) + 3, false);
    }
  }
  function chispa(g, ram, x, y, grande) {
    const libre = (a, b) => !g.get(a, b);
    if (libre(x, y)) pon(g, ram, 4, x, y);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (libre(x + a, y + b)) pon(g, ram, 3, x + a, y + b);
    if (grande) for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (libre(x + a, y + b)) pon(g, ram, 2, x + a, y + b);
  }
  function nota(g, ram, x, y) {
    for (const [a, b, t] of [[0, 2, 3], [1, 2, 3], [0, 3, 2], [1, 3, 2], [1, 1, 4], [1, 0, 4], [1, -1, 4], [2, -1, 3]]) if (!g.get(x + a, y + b)) pon(g, ram, t, x + a, y + b);
  }

  /* ================= API ================= */
  function preparar(look) {
    const D = normalizar(look);
    D.t = medidas(D.cuerpo);
    D.ro = ropa(D);
    return D;
  }
  /* Tumbado: se dibuja de pie sin arma con los ojos cerrados, se gira y se apoya en el suelo con el arma al lado. */
  function caido(D, sinContorno) {
    const S = esqueleto(D, "ko", 0);
    const up = dibujar(D, S, true);
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (up.get(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const g = new Rejilla(W, H);
    const largo = y1 - y0 + 1;
    const ox = Math.max(1, Math.round((W - largo) / 2)), oy = SUELO - (x1 - x0);
    /* El arma, tirada en el suelo detrás. */
    if (D.arma !== "ninguna") {
      const Dg = Object.assign({}, D);
      const Gg = { g, S, shN: [0, 0], shF: [0, 0], mN: [ox + largo - 6, SUELO - 1], mF: [0, 0] };
      arma(Dg, Gg, { ang: D.arma === "arco" ? 0 : -8, mano: "N" }, [W - 12, D.arma === "arco" ? SUELO - 2 : SUELO - 1], true);
      if (D.arma === "orbe") orbe(Dg, Gg, [W - 8, SUELO], S);
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = up.get(x, y);
      if (!c) continue;
      g.set(ox + (y - y0), oy + (x1 - x), c, up.rampa(x, y));
    }
    recortar(g);
    if (!sinContorno) g.contorno();
    return g;
  }
  /* Nada por debajo de la suela ni pegado a los bordes (deja sitio al contorno). */
  function recortar(g) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y > SUELO || y === 0 || x === 0 || x === W - 1) g.quitar(x, y);
  }
  function pose(look = {}, nombre = "normal", frame = 0) {
    if (!frames[nombre]) nombre = "normal";
    const n = frames[nombre];
    frame = ((Math.floor(frame) || 0) % n + n) % n;
    const D = preparar(look);
    let g;
    if (nombre === "caido") g = caido(D, look.sinContorno);
    else {
      const S = esqueleto(D, nombre, frame);
      if (!S.gesto && D.gesto !== "normal") S.gesto = D.gesto;
      if (look.gesto && look.gesto !== "normal" && (nombre === "normal" || nombre === "andar")) S.gesto = look.gesto;
      g = dibujar(D, S, look.sinContorno);
    }
    return look.espejo ? g.espejo() : g;
  }
  /* Cuadro que mejor resume cada pose cuando se pide una imagen fija (como HEROES_FR). */
  const CLAVE = { ataque: 1, conjuro: 1, victoria: 0, andar: 0, normal: 0, herido: 0, caido: 0, defensa: 0 };
  function componer(look = {}) {
    const p = frames[look.pose] ? look.pose : "normal";
    const f = Number.isFinite(look.frame) ? look.frame : CLAVE[p];
    return pose(look, p, f);
  }

  window.HEROES_CHIBI = { W, H, SUELO, componer, pose, frames, POSES, OPCIONES, NOMBRES, RAMPAS: R, RAZAS, TELA_CLASE, ARMAS_CLASE, SOMBRERO_CLASE, normalizar };
})();
