/* Dados y Mazmorras · héroes «chibi» de lado al estilo de los RPG de 16 bits.
   window.HEROES_CHIBI = { W, H, SUELO, ESCALA, componer, pose, frames, POSES, CLAVE, OPCIONES, NOMBRES, RAMPAS, normalizar }
   · componer(look) → Rejilla NUEVA de 48×60 mirando a la derecha, cuadro look.frame (o el cuadro CLAVE) de la pose
     look.pose (por defecto "normal"). Los pies (suela) están en la fila 56; la 57 solo lleva contorno. Se dibuja a
     escala ESCALA (1): ocupa en pantalla lo mismo que el antiguo de 32×40 a 1,5 pero con el doble de detalle.
     Acepta { raza, clase, piel, pelo, tela, ojos, peinado, barba, sombrero, capa, accesorio, arma, gesto, pose, frame,
     cuerpo, espejo, sinContorno }. Si un campo falta (partidas guardadas antiguas) se usa el valor por defecto de la
     raza o la clase, igual que en CENITAL.heroe, así que un mismo look sale igual en las dos vistas.
   · pose(look, nombre, frame) → Rejilla 48×60 del cuadro pedido (nombre de POSES, frame entre 0 y frames[nombre]-1;
     se toma el módulo, así que cualquier entero vale).
   · frames = { normal: 4 (respira), andar: 6, ataque: 4 (preparación, tajo, impacto, remate), conjuro: 4,
     herido: 2 (retroceso, recupera), caido: 1, victoria: 4 (agacha, salta, arriba, aterriza), defensa: 2 }.
   Proporciones de unas dos cabezas y media, cabeza grande, contorno de 1 px que toma la sombra más honda del color vecino
   en los lados iluminados, sombreado de 4-5 tonos con las rampas de PX (cada píxel lleva su rampa, así que .tenida(),
   .silueta() y .tumbada() funcionan como en los demás registros). Pelo, capa, plumas y colas se mueven con un «viento»
   que sigue al cuerpo con retraso. Todo es determinista. */
(() => {
  "use strict";
  const { Rejilla, Capa, RAMPAS: R0, umbral } = PX;
  const W = 48, H = 60, SUELO = 56, ESCALA = 1;


  /* ================= Rampas ================= */
  const OJOS = "#1b1210", BLANCO = "#f6eedf";
  const NEGRO_R = ["#0a0708", "#1b1210", "#2e221c", "#4a3a30", "#6a5646"];
  const BLANCO_R = ["#8c7c6a", "#bfae98", "#e8dcc8", "#f6eedf", "#ffffff"];
  const CUERNO = ["#1c0e18", "#3e2434", "#6a4a5c", "#9c7e8c", "#d6c2c8"];
  const LOBO = ["#2a2622", "#4a443e", "#766e66", "#a69e94", "#dcd6cc"];
  const ESTELA = ["#3a4a7a", "#7f9fd0", "#b8d4f4", "#e8f4ff", "#ffffff"];
  /* Equipo visible: metales de armadura por calidad y filos por elemento (los mismos que en PJ_CEN). */
  const MITHRIL = ["#10223e", "#2e5a8e", "#5c9ad6", "#a6dcff", "#ffffff"];
  const ORO_ARM = ["#4a2004", "#9a5a08", "#dc9a14", "#ffd23e", "#fff6b4"];
  const DRAGON = ["#30060e", "#741422", "#c42c2a", "#f86a3a", "#ffd08a"];
  const ASTRAL = ["#120a3a", "#2c1e7a", "#5040c0", "#8a7cf0", "#e0d8ff"];
  const ELFICA = ["#0a2a1e", "#1e5a3a", "#3a9a5a", "#86d68a", "#eaffd8"];
  const ESPINO = ["#120e16", "#2e2834", "#58505e", "#8a8090", "#c8bece"];
  const ELEM = {
    fuego: ["#5a1004", "#b02a08", "#f0641a", "#ffb040", "#fff0a0"],
    hielo: ["#0e3a5a", "#2a7ab0", "#62c0ee", "#b8ecff", "#ffffff"],
    rayo: ["#5a4a00", "#a88a08", "#f0d020", "#fff27a", "#ffffff"],
    sombra: ["#1a0a2a", "#3e1a5e", "#7034a8", "#b070e8", "#eed0ff"],
    luz: ["#6a4a08", "#c09018", "#f6d040", "#fff6b0", "#ffffff"],
    veneno: ["#0e2a0e", "#2a6a1a", "#4ea82e", "#9ae060", "#eaffc0"],
    sangre: ["#3a0408", "#7a0c14", "#c01e26", "#f05a5a", "#ffd0d0"],
    magia: ["#0e1a5a", "#2a3cb0", "#4e7aee", "#9ab4ff", "#f0f4ff"]
  };
  /* Rampas cálidas y saturadas con desplazamiento de tono (sombras hacia el violeta/rojo, luces hacia el amarillo),
     al estilo del 16 bits moderno. Los nombres son los de PX, así que un look sale con el mismo color en todas partes. */
  const R = {
    piel: Object.assign({}, R0.piel, {
      clara: ["#5e2a2c", "#a4554a", "#e0906e", "#f9c69c", "#fff0d8"],
      oliva: ["#4a2626", "#82503a", "#bb8158", "#e2ad7e", "#f9d8ac"],
      morena: ["#321619", "#5e3027", "#91593a", "#bf875a", "#e4b386"],
      oscura: ["#1c0c12", "#3a1e1e", "#61392b", "#8a5841", "#b48262"],
      verde: ["#18261e", "#2c4a2c", "#4c7838", "#7aa64a", "#b6d672"],
      gris: ["#222433", "#414558", "#686f80", "#9aa1ae", "#cfd4da"],
      roja: ["#300a16", "#5e1620", "#982c2a", "#cc4c3a", "#f2826a"],
      violeta: ["#200f2c", "#3c1f4a", "#64357a", "#9356a8", "#c48ad4"],
      azul: ["#10162e", "#1e2c52", "#324a86", "#4e74bc", "#86aae6"],
      bronce: ["#341a0c", "#64381a", "#a86a22", "#e0a238", "#fbdc76"],
      esmeralda: ["#0e2420", "#1a4030", "#2a6a40", "#4a9a52", "#8ad080"],
      plata: ["#262838", "#484e64", "#7a8298", "#b2bacb", "#eef2fa"],
      palida: ["#6a3e48", "#a8787a", "#dcb4a8", "#f6dccc", "#fff6ee"],
      canela: ["#40201a", "#743e2a", "#ac6a40", "#d6965e", "#f2c28c"],
      ebano: ["#12080e", "#241218", "#40241e", "#603a2a", "#88583e"],
      ceniza: ["#242232", "#433e52", "#6c6680", "#9890a8", "#c8c0d4"]
    }),
    pelo: Object.assign({}, R0.pelo, {
      negro: ["#0c0812", "#1c1626", "#30283e", "#524670", "#8a7eaa"],
      castano: ["#260e10", "#4c2016", "#843e1e", "#be6c2e", "#eca858"],
      cobrizo: ["#360c0a", "#6a1c0e", "#ac3e1a", "#e66e2c", "#ffae6c"],
      rubio: ["#52280e", "#945a18", "#d49a2c", "#f6d45a", "#fff6bc"],
      canoso: ["#3e3a4c", "#7e7a8e", "#beb8c8", "#e6e2ec", "#ffffff"],
      violeta: ["#1a0a26", "#34144a", "#5e2a80", "#9250b8", "#c88ae6"],
      platino: ["#5a5468", "#9a94a4", "#d4d0d4", "#f2f0ea", "#ffffff"],
      rojo: ["#2a0610", "#5a0e16", "#9c1c1e", "#da382c", "#ff7a5a"],
      azul: ["#0a1030", "#16245e", "#24449e", "#3e72d4", "#80b2f8"],
      verde: ["#082018", "#123e2c", "#1e6a42", "#3a9e5c", "#82d68e"],
      rosa: ["#3a0e2c", "#6a1c4c", "#a8387a", "#e06aa8", "#ffb0d8"],
      miel: ["#481e0a", "#7c4214", "#b8741e", "#e4aa40", "#fcd87e"]
    }),
    tela: Object.assign({}, R0.tela, {
      terracota: ["#360f0e", "#682216", "#a84222", "#dc6c34", "#ffa462"],
      azul: ["#0c1230", "#1a2c5c", "#2c5096", "#4a86c8", "#92caf2"],
      oliva: ["#121e12", "#223c1a", "#3c6626", "#66963a", "#a8cc60"],
      violeta: ["#1a0a2a", "#381852", "#602e8a", "#9252b8", "#cc92e6"],
      ocre: ["#3a1808", "#703c10", "#b06e1e", "#e2a838", "#fde27c"],
      blanco: ["#463a52", "#857a8c", "#c2b8bc", "#ece2d8", "#fffaf0"],
      granate: ["#280612", "#560e1e", "#941e2c", "#cc3838", "#f6785e"],
      negro: ["#0a0812", "#181424", "#2a2438", "#423a52", "#625872"],
      bosque: ["#06180e", "#0e321c", "#1a5a2c", "#2e8a40", "#6cc068"],
      rosa: ["#2e0a20", "#5a163c", "#942c62", "#cc5090", "#f892c0"],
      turquesa: ["#062028", "#0c3e44", "#16706c", "#28a89a", "#72e0c8"],
      gris: ["#16161e", "#2e3040", "#4c5264", "#787f92", "#aeb6c4"],
      marron: ["#1e0c0a", "#3c1e12", "#60361e", "#8e5830", "#bc884e"],
      celeste: ["#10203c", "#1e406e", "#3268aa", "#5a9ade", "#a8d4fa"],
      purpura: ["#1e0420", "#3e0c3a", "#6a1862", "#9e2c8c", "#d268c0"]
    }),
    ojos: {
      castano: ["#1b1012", "#3a1e16", "#6b3a1e", "#a8683a", "#e0aa70"],
      azul: ["#0c1430", "#1a367a", "#2c62c4", "#58a0f4", "#b4dcff"],
      verde: ["#0a1e12", "#1a4a22", "#2c7c34", "#5ab64c", "#ace884"],
      gris: ["#1a1c24", "#383c4a", "#626a7a", "#9aa2b0", "#dadee6"],
      ambar: ["#2a1004", "#6a3608", "#b46e10", "#eeac2a", "#ffe484"],
      violeta: ["#1a0a28", "#3e1a64", "#6a34aa", "#a46ce4", "#e4c4ff"],
      rojo: ["#2a0408", "#6a0c10", "#b41e1c", "#ec503a", "#ffb494"],
      negro: ["#0a0710", "#1b1420", "#2e2432", "#4a3c4c", "#6a5a6a"],
      turquesa: ["#062028", "#0c3e44", "#16806e", "#38c4aa", "#9cf2e2"]
    },
    hierro: ["#161626", "#343a56", "#5e6a8a", "#9aa8c2", "#e8f0fc"],
    plata: ["#1e2034", "#454c6c", "#808aaa", "#c4cce2", "#ffffff"],
    bronce: ["#341406", "#723a10", "#bc761c", "#f0bc38", "#fff4a4"],
    madera: ["#240e0e", "#4e2416", "#844424", "#ba743a", "#e8aa6a"],
    hueso: ["#4a3e48", "#8a7c7a", "#c4b49c", "#ece0c8", "#fffaec"],
    magia: R0.magia, mar: ["#0a1430", "#14305a", "#1e5690", "#3488c4", "#78c8f0"], fuego: R0.fuego, sombra: R0.sombra,
    hoja: ["#0e2010", "#1c3e18", "#306a24", "#5a9a34", "#9ccc56"], sangre: ["#280410", "#520a16", "#8e1620", "#c82c2a", "#f45e44"]
  };
  /* Contorno selectivo: toma la sombra más honda del color vecino; por los lados en sombra (abajo y a la derecha)
     se hunde hacia un casi negro violáceo, por los iluminados se queda en ese tono, más suave. */
  const OSC = "#0c0612", CONTORNO_DQ = "#100810";
  /* Sombreado plano de 16 bits clásico: los cinco tonos del modelado se juntan en sombra, base y brillo
     (más un tono hondo para las líneas interiores), sin degradados ni tramas. */
  const PLANO = [1, 2, 2, 3, 4];
  function aplanar(g) {
    for (let i = 0; i < g.c.length; i++) {
      const r = g.r[i], c = g.c[i];
      if (!c || !Array.isArray(r) || r.length !== 5) continue;
      const t = r.indexOf(c);
      if (t >= 0) g.c[i] = r[PLANO[t]];
    }
    /* Quita las motas sueltas (tramas, brillos de un píxel) dentro de una misma zona de color: el píxel que no se
       parece a ninguno de sus vecinos de la misma rampa toma el tono que más se repite a su alrededor. */
    const W_ = g.w, cambios = [];
    for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < W_ - 1; x++) {
      const i = y * W_ + x, r = g.r[i], c = g.c[i];
      if (!c || !Array.isArray(r)) continue;
      const vs = [i - 1, i + 1, i - W_, i + W_];
      if (vs.some(k => g.c[k] === c)) continue;
      const mismos = vs.filter(k => g.r[k] === r);
      if (mismos.length < 3) continue;
      const cuenta = new Map();
      for (const k of mismos) cuenta.set(g.c[k], (cuenta.get(g.c[k]) || 0) + 1);
      let mejor = null, n = 0;
      for (const [col, m] of cuenta) if (m > n) { mejor = col; n = m; }
      cambios.push(i, mejor);
    }
    for (let k = 0; k < cambios.length; k += 2) g.c[cambios[k]] = cambios[k + 1];
    return g;
  }
  const mezcla = (a, b, k) => {
    const h = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const A = h(a), B = h(b);
    return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join("");
  };
  const cacheOsc = new Map();
  const hundido = c => { let o = cacheOsc.get(c); if (!o) { o = mezcla(c, OSC, 0.55); cacheOsc.set(c, o); } return o; };
  function contornear(g) {
    const nuevos = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g.get(x, y)) continue;
      const ab = g.get(x, y + 1), de = g.get(x + 1, y), iz = g.get(x - 1, y), ar = g.get(x, y - 1);
      if (!(ab || de || iz || ar)) continue;
      /* El vecino del que se toma el color: primero el de abajo, luego los lados y por último el de arriba. */
      let ram = null;
      for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const r = g.rampa(x + a, y + b); if (r) { ram = r; break; } }
      /* Al estilo Dragon Quest: contorno casi negro alrededor de toda la figura. */
      nuevos.push([x, y, CONTORNO_DQ]);
    }
    for (const [x, y, c] of nuevos) g.set(x, y, c);
    return g;
  }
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

  const frames = { normal: 4, andar: 6, ataque: 4, conjuro: 4, herido: 2, caido: 1, victoria: 4, defensa: 2 };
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
    /* Equipo visible (lookDe en juego.js): el arma equipada manda sobre la del aspecto, y una armadura buena
       pone yelmo a las clases que luchan cuerpo a cuerpo si el jugador no ha elegido otro tocado. */
    const n04 = v => (Number.isFinite(+v) ? Math.max(0, Math.min(4, Math.round(+v))) : 0);
    const eq = { nivel: n04(look.eqNivel), elem: ELEM[look.eqElem] ? look.eqElem : null, armadura: n04(look.eqArmadura), estilo: typeof look.eqEstilo === "string" ? look.eqEstilo : null };
    if (typeof look.eqArma === "string" && OPCIONES.arma.includes(look.eqArma) && look.eqArma !== "clase") arma = look.eqArma;
    if ((!look.sombrero || look.sombrero === "clase") && ["guerrero", "barbaro", "clerigo"].includes(clase) && eq.armadura >= 3)
      sombrero = clase === "clerigo" ? "yelmo" : eq.armadura >= 4 || clase === "barbaro" ? "cuernos" : "yelmo";
    const accesorio = OPCIONES.accesorio.includes(look.accesorio) ? look.accesorio : "ninguno";
    const gesto = OPCIONES.gesto.includes(look.gesto) ? look.gesto : "normal";
    return { raza, vis, clase, cuerpo, piel, pelo, tela, telaN, peinado, barba, ojos: R.ojos[ojosN], sombrero, capa, arma, accesorio, gesto, eq };
  }

  /* Ropa por clase (rampas de torso, mangas, piernas y botas), como en la vista cenital. */
  function ropa(D) {
    const { clase, tela, piel } = D;
    const o = ({
      guerrero: { torso: D.metal || R.hierro, manga: D.metal || R.hierro, pierna: D.metal || R.hierro, bota: R.madera, guante: D.metal || R.hierro },
      clerigo: { torso: D.metal || R.hierro, manga: D.metal || R.hierro, pierna: R.tela.negro, bota: R.madera },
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
      cx: 20,
      cabY: bajo ? 31 : alto ? 25.5 : 27,
      rx: alto ? 10 : 9.6, ry: bajo ? 8.3 : 8.7,
      top: bajo ? 39 : alto ? 34 : 36,
      hip: bajo ? 48 : 46,
      m: { normal: 4.5, esbelto: 3.6, fornido: 6, bajo: 4.6, ancho: 6 }[cuerpo] || 4.5,
      pw: cuerpo === "fornido" || cuerpo === "ancho" ? 4 : 3
    };
  }

  /* ================= Poses: esqueleto por cuadro ================= */
  /* Devuelve desplazamientos sobre la postura base (en píxeles de la rejilla de 48×60):
     sube (todo el cuerpo arriba), agacha (cadera y todo lo de encima abajo: las rodillas se doblan),
     resp (tronco y cabeza abajo; negativo estira), incl (hombros adelante), cad (cadera en x),
     pieN/pieF [dx, alza], manoN/manoF [dx, dy] desde su hombro, arma { ang, mano, detras, tira },
     viento (cuánto vuelan pelo, capa y plumas hacia atrás), gesto y efectos. */
  const CUERPO_A_CUERPO = ["espada", "martillo", "hacha", "mandoble", "garrote", "estoque", "cimitarra", "maza", "dagas", "hoz", "lanza"];
  const LARGO = { espada: 13, mandoble: 16, hacha: 12, martillo: 12, maza: 10, garrote: 11, cimitarra: 12, dagas: 7, hoz: 13, estoque: 15, lanza: 17, baston: 19, baston_sol: 19, varita: 8 };
  function esqueleto(D, nombre, f) {
    const tipo = D.arma;
    const S = {
      sube: 0, agacha: 0, resp: 0, incl: 0, cad: 0, pieN: [3, 0], pieF: [-3, 0],
      manoN: manoReposo(tipo), manoF: D.clase === "guerrero" ? [7, 4] : [4, 7],
      arma: { ang: angReposo(tipo), mano: manoArma(tipo) }, efectos: [], cabX: 0, cabY: 0, viento: 0, f, nombre
    };
    const P = {};
    if (nombre === "normal") {
      /* Respiración: el pecho baja y sube, la cabeza y las manos siguen con un cuadro de retraso. */
      const r = [0, 1, 1, 0][f], lag = [0, 0, 1, 1][f];
      Object.assign(P, { resp: r, cabY: f === 2 ? 1 : 0, viento: [0, 0, 1, 1][f] * 0.5 });
      P.manoN = [S.manoN[0], S.manoN[1] + lag];
      P.manoF = [S.manoF[0], S.manoF[1] + lag];
    } else if (nombre === "andar") {
      const a = (f / 6) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      const zan = 4.5 * s;
      Object.assign(P, {
        pieN: [2 + zan, Math.round(Math.max(0, c) * 2.6)],
        pieF: [1 - zan, Math.round(Math.max(0, -c) * 2.6)],
        sube: Math.abs(c) > 0.9 ? 1 : 0, agacha: Math.abs(c) < 0.6 ? 1 : 0,
        incl: 1, viento: 1.6 + 0.6 * Math.abs(s), cabY: Math.abs(c) < 0.6 ? 0 : 0
      });
      P.manoN = [S.manoN[0] - Math.round(s * 3), S.manoN[1] - (Math.abs(s) > 0.5 ? 1 : 0)];
      P.manoF = [S.manoF[0] + Math.round(s * 3), S.manoF[1] - (Math.abs(s) > 0.5 ? 1 : 0)];
    } else if (nombre === "ataque") {
      Object.assign(P, planAtaque(D, tipo, f));
    } else if (nombre === "conjuro") {
      const alza = [0, 1, 2, 1][f];
      Object.assign(P, {
        manoN: [12, -1 - alza], manoF: [13, 1 - alza], pieN: [5, 0], pieF: [-4, 0],
        incl: 1, sube: f === 2 ? 1 : 0, resp: f === 2 ? -1 : f === 0 ? 1 : 0, agacha: f === 0 ? 1 : 0,
        viento: [1, 2, 3, 2][f], gesto: "furia"
      });
      P.arma = Object.assign(conjuroArma(tipo), ["baston", "baston_sol", "lanza"].includes(tipo) ? { ang: -70 } : {});
      P.efectos = [{ tipo: "luz", mano: P.arma && P.arma.mano === "F" ? "F" : "N", nivel: [0, 1, 2, 1][f], f }];
      if (f >= 1) P.efectos.push({ tipo: "runas", f });
      if (D.clase === "bardo") P.efectos.push({ tipo: "notas", f });
    } else if (nombre === "herido") {
      if (f === 0) Object.assign(P, { incl: -3, cad: -2, cabX: -2, cabY: 1, manoN: [-7, 2], manoF: [-4, -1], pieN: [4, 1], pieF: [-5, 0], viento: -1, efectos: [{ tipo: "golpe" }] });
      else Object.assign(P, { incl: -1, cad: -1, agacha: 2, resp: 1, cabX: -1, cabY: 1, manoN: [-3, 5], manoF: [-1, 4], pieN: [3, 0], pieF: [-5, 0], viento: 0, efectos: [{ tipo: "estrellas" }] });
      P.arma = Object.assign({}, S.arma, { ang: tipo === "arco" ? 110 : f === 0 ? 150 : 125 });
      P.gesto = "dolor";
    } else if (nombre === "victoria") {
      const arriba = victoriaArma(tipo);
      if (f === 0) Object.assign(P, { agacha: 3, resp: 1, manoN: [3, 3], manoF: [3, 6], pieN: [4, 0], pieF: [-4, 0], viento: 0 });
      else if (f === 1) Object.assign(P, { sube: 3, resp: -1, manoN: [-2, -12], manoF: [-3, 5], pieN: [3, 2], pieF: [-2, 3], arma: arriba, viento: -0.5 });
      else if (f === 2) Object.assign(P, { sube: 4, resp: -1, manoN: [-2, -13], manoF: [-4, 4], pieN: [3, 4], pieF: [-1, 3], arma: arriba, viento: 2, efectos: [{ tipo: "brillo", f: 0 }] });
      else Object.assign(P, { agacha: 1, manoN: [-2, -12], manoF: [-3, 6], pieN: [4, 0], pieF: [-4, 0], arma: arriba, viento: 1, efectos: [{ tipo: "brillo", f: 1 }] });
      P.gesto = "alegre";
    } else if (nombre === "defensa") {
      Object.assign(P, { agacha: 2 + f, resp: 1, incl: -1, pieN: [5, 0], pieF: [-5, 0], manoF: [9 + f, -3 + f], manoN: [4, 3], arma: defensaArma(tipo), gesto: "furia", viento: 1 + f });
      if (f === 1 && (D.clase === "guerrero" || CUERPO_A_CUERPO.includes(tipo))) P.efectos = [{ tipo: "bloqueo" }];
    } else if (nombre === "ko") {
      Object.assign(P, { manoN: [-1, 9], manoF: [0, 9], pieN: [1, 0], pieF: [-1, 0], arma: null, gesto: "ko" });
    }
    Object.assign(S, P);
    if (!S.efectos) S.efectos = [];
    return S;
  }
  function manoReposo(t) { return ["baston", "baston_sol", "lanza", "hoz"].includes(t) ? [6, 5] : t === "laud" ? [4, 4] : [4, 8]; }
  function manoArma(t) { return t === "arco" ? "F" : "N"; }
  function angReposo(t) {
    return ({ espada: -38, martillo: -55, lanza: -72, hacha: -52, mandoble: -52, garrote: -45, dagas: 40, estoque: -30, cimitarra: -36,
      arco: -90, ballesta: -10, baston: -66, varita: -30, libro: 0, orbe: 0, hoz: -72, maza: -48, baston_sol: -66, laud: -38, flauta: 50, ninguna: 0 })[t] || -40;
  }
  function planAtaque(D, tipo, f) {
    let P;
    if (CUERPO_A_CUERPO.includes(tipo)) {
      if (tipo === "lanza" || tipo === "estoque") {
        const lz = tipo === "lanza";
        P = [
          { agacha: 1, incl: -2, cad: -1, manoN: [-5, 4], manoF: [4, 6], pieN: [5, 0], pieF: [-5, 0], arma: { ang: lz ? -8 : -14, mano: "N" }, gesto: "furia", viento: 0 },
          { incl: 1, manoN: [1, 2], manoF: [2, 6], pieN: [7, 2], pieF: [-5, 0], arma: { ang: -3, mano: "N" }, gesto: "furia", viento: 1, efectos: [{ tipo: "rayas", debil: true }] },
          { incl: 3, cad: 2, agacha: 1, manoN: [lz ? 5 : 9, 1], manoF: [-2, 6], pieN: [9, 0], pieF: [-5, 0], arma: { ang: 0, mano: "N" }, gesto: "furia", viento: 3, efectos: [{ tipo: "rayas" }, { tipo: "impacto" }] },
          { incl: 1, cad: 1, agacha: 1, manoN: [4, 4], manoF: [0, 7], pieN: [7, 0], pieF: [-5, 0], arma: { ang: 12, mano: "N" }, gesto: "normal", viento: 2 }
        ][f];
      } else {
        const fin = tipo === "dagas" ? 12 : tipo === "mandoble" ? 22 : tipo === "hacha" || tipo === "martillo" ? 14 : 6;
        P = [
          { agacha: 2, incl: -2, cad: -1, cabX: -1, manoN: [-5, -9], manoF: [4, 5], pieN: [4, 0], pieF: [-5, 0], arma: { ang: -150, mano: "N", detras: true }, gesto: "furia", viento: 0 },
          { sube: 1, resp: -1, incl: 2, cad: 1, manoN: [5, -9], manoF: [0, 6], pieN: [7, 2], pieF: [-4, 0], arma: { ang: -78, mano: "N" }, gesto: "furia", viento: 1, efectos: [{ tipo: "estela", a0: -165, a1: -80, debil: true }] },
          { agacha: 1, incl: 3, cad: 2, manoN: [8, 1], manoF: [-1, 6], pieN: [8, 0], pieF: [-5, 0], arma: { ang: fin, mano: "N" }, gesto: "furia", viento: 3, efectos: [{ tipo: "estela", a0: -150, a1: fin }, { tipo: "impacto" }] },
          { agacha: 2, incl: 2, cad: 1, manoN: [5, 7], manoF: [-1, 6], pieN: [8, 0], pieF: [-5, 0], arma: { ang: 62, mano: "N" }, gesto: "normal", viento: 2, efectos: [{ tipo: "estela", a0: fin + 4, a1: 66, debil: true }] }
        ][f];
      }
    } else if (tipo === "arco") {
      P = [
        { manoF: [8, 0], manoN: [3, 0], pieN: [5, 0], pieF: [-4, 0], arma: { ang: -90, mano: "F", tira: -1, flecha: true }, gesto: "normal", viento: 0 },
        { agacha: 1, incl: -1, manoF: [9, -1], manoN: [-3, -1], pieN: [5, 0], pieF: [-5, 0], arma: { ang: -90, mano: "F", tira: -7, flecha: true }, gesto: "furia", viento: 0 },
        { incl: -1, manoF: [9, -1], manoN: [-6, 1], pieN: [5, 0], pieF: [-5, 0], arma: { ang: -90, mano: "F", tira: 1 }, gesto: "furia", viento: 2, efectos: [{ tipo: "flecha" }] },
        { manoF: [7, 2], manoN: [-2, 5], pieN: [5, 0], pieF: [-4, 0], arma: { ang: -90, mano: "F", tira: 0 }, gesto: "normal", viento: 1 }
      ][f];
    } else if (tipo === "ballesta") {
      P = [
        { manoN: [5, 2], manoF: [9, 2], pieN: [5, 0], pieF: [-4, 0], arma: { ang: -4, mano: "N" }, gesto: "normal", viento: 0 },
        { resp: 1, agacha: 1, manoN: [6, 0], manoF: [10, 0], pieN: [5, 0], pieF: [-5, 0], arma: { ang: -2, mano: "N" }, gesto: "furia", viento: 0 },
        { incl: -2, cad: -1, manoN: [3, -1], manoF: [7, -1], pieN: [5, 0], pieF: [-5, 0], arma: { ang: -16, mano: "N" }, gesto: "furia", viento: 2, efectos: [{ tipo: "virote" }] },
        { manoN: [5, 3], manoF: [8, 3], pieN: [5, 0], pieF: [-4, 0], arma: { ang: -6, mano: "N" }, gesto: "normal", viento: 1 }
      ][f];
    } else if (tipo === "laud" || tipo === "flauta") {
      const fl = tipo === "flauta";
      P = [
        { manoN: fl ? [4, -4] : [4, 3], manoF: fl ? [8, -4] : [7, 0], arma: { ang: fl ? 4 : -30, mano: "N" }, gesto: "alegre", resp: 1, viento: 0 },
        { manoN: fl ? [4, -5] : [4, 3], manoF: fl ? [8, -5] : [7, 4], incl: 1, arma: { ang: fl ? -2 : -32, mano: "N" }, gesto: "alegre", viento: 1, efectos: [{ tipo: "notas", f: 0 }] },
        { manoN: fl ? [4, -4] : [3, 2], manoF: fl ? [8, -4] : [7, -1], resp: 1, incl: 1, arma: { ang: fl ? 6 : -36, mano: "N" }, gesto: "alegre", viento: 2, efectos: [{ tipo: "notas", f: 1, onda: true }] },
        { manoN: fl ? [4, -4] : [4, 3], manoF: fl ? [8, -4] : [7, 3], arma: { ang: fl ? 2 : -30, mano: "N" }, gesto: "normal", viento: 1, efectos: [{ tipo: "notas", f: 2 }] }
      ][f];
    } else {
      /* Bastones, varitas, libros y orbes: carga, alza y lanza la energía hacia delante. */
      const bas = tipo === "baston" || tipo === "baston_sol";
      P = [
        { agacha: 1, incl: -1, manoN: [-3, -2], manoF: [3, 5], pieN: [4, 0], pieF: [-5, 0], arma: conjuroArma(tipo), gesto: "furia", viento: 1, efectos: [{ tipo: "luz", mano: "N", nivel: 0 }] },
        { sube: 1, resp: -1, manoN: [-2, -11], manoF: [5, 2], pieN: [5, 1], pieF: [-5, 0], arma: Object.assign(conjuroArma(tipo), bas ? { ang: -88 } : {}), gesto: "furia", viento: 2, efectos: [{ tipo: "luz", mano: "N", nivel: 1 }] },
        { incl: 3, cad: 2, agacha: 1, manoN: [9, -1], manoF: [7, 3], pieN: [8, 0], pieF: [-5, 0], arma: Object.assign(conjuroArma(tipo), bas ? { ang: -38 } : {}), gesto: "furia", viento: 3, efectos: [{ tipo: "luz", mano: "N", nivel: 2 }, { tipo: "rayas" }] },
        { incl: 1, manoN: [5, 3], manoF: [3, 6], pieN: [6, 0], pieF: [-5, 0], arma: conjuroArma(tipo), gesto: "normal", viento: 1, efectos: [{ tipo: "luz", mano: "N", nivel: 0, apaga: true }] }
      ][f];
    }
    P = Object.assign({}, P);
    if (!P.efectos) P.efectos = [];
    return P;
  }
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
    return { ang: -94, mano: "N" };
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
    const t = D.t;
    const yb = -S.sube, ag = S.agacha || 0;
    const top = t.top + S.resp + yb + ag, hip = t.hip + yb + ag;
    const hx = t.cx + S.cad, tx = t.cx + S.cad + S.incl;
    const pie = SUELO + yb;
    /* Hombros: el cercano un poco atrás, el lejano un poco adelante (vista de tres cuartos). */
    const shN = [tx - 1.5, top + 3], shF = [tx + 2, top + 3];
    const mN = [shN[0] + S.manoN[0], shN[1] + S.manoN[1]], mF = [shF[0] + S.manoF[0], shF[1] + S.manoF[1]];
    const cab = [tx + 2 + S.cabX, t.cabY + S.resp + yb + ag + S.cabY];
    const G = { g, t, top, hip, hx, tx, pie, shN, shF, mN, mF, cab, S };
    D.G = G;
    S.gesto = S.gesto || D.gesto;
    const A = S.arma && D.arma !== "ninguna" ? S.arma : null;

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
    if (D.arma === "dagas" && A) arma(D, G, Object.assign({}, A, { ang: (A.ang || 0) + 30, segunda: true }), mF, true);
    brazo(D, G, shF, mF, true);
    /* 3) Piernas. */
    pierna(D, G, S.pieF, false);
    pierna(D, G, S.pieN, true);
    /* 4) Torso. */
    torso(D, G);
    if (D.capa) broche(D, G);
    if (D.clase === "guerrero" || (D.clase === "clerigo" && D.eq && D.eq.armadura >= 2)) escudoF(D, G, mF);
    if (A && A.mano === "F" && !A.detras) arma(D, G, A, mF, false);
    /* 5) Cabeza. */
    cabeza(D, G);
    if (D.accesorio === "bufanda") bufanda(D, G, false);
    /* 6) Brazo cercano y su arma. */
    if (A && A.mano === "N" && !A.detras) arma(D, G, A, mN, false);
    brazo(D, G, shN, mN, false);
    if (D.clase === "guerrero" || D.hombreras) hombrera(D, G);
    if (A && A.mano === "N" && D.arma === "orbe") orbe(D, G, mN, S);
    recortar(g);
    aplanar(g);
    if (!sinContorno) contornear(g);
    /* 7) Efectos (sin contorno). */
    for (const e of S.efectos || []) efecto(D, G, e, A);
    for (let y = SUELO + 2; y < H; y++) for (let x = 0; x < W; x++) g.quitar(x, y);
    return g;
  }

  /* ---------- Capa ---------- */
  function capaTrasera(D, G) {
    const { g, top, hip, tx, hx, pie, S } = G;
    const ram = D.capa;
    const v = S.viento || 0, ph = (S.f || 0) % 2;
    const bajo = Math.min(pie - 3, hip + 7);
    const c = K();
    const pico = [hx - 10 - v * 2.2, bajo + 0.5 - Math.max(0, v) * 1.8];
    c.poly([[tx - 1.5, top - 1], [tx + 3, top - 1], [hx + 1.5, bajo + 0.5], [hx - 3, bajo + 1.5], pico, [hx - 7 - v, top + 5]]);
    /* Borde de abajo ondulado: unas muescas que cambian de sitio con el cuadro. */
    for (let x = Math.floor(pico[0]); x <= hx + 1; x++) if (((x + ph * 2) & 3) === 0) c.off(x, Math.round(bajo + 0.5 + (x < hx - 3 ? (pico[1] - bajo) * (hx - 3 - x) / (hx - 3 - pico[0]) : 0)));
    c.pintar(g, ram, { relieve: 3, max: 2 });
    /* Pliegues que bajan del cuello. */
    for (let k = 0; k < 3; k++) {
      const x0 = tx - 3 - k * 2, x1 = hx - 3 - k * 2.6 - v * (0.5 + k * 0.5);
      for (let y = top + 3; y < bajo - 1; y++) {
        const x = Math.round(x0 + (x1 - x0) * (y - top - 3) / Math.max(1, bajo - top - 4));
        if (c.tiene(x, y) && (k !== 1 || (y & 1))) pon(g, ram, k === 1 ? 0 : 1, x, y);
      }
    }
    /* Forro: la punta que vuela deja ver el revés más oscuro. */
    if (v > 1.2) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && !c.tiene(x - 1, y) && x < hx - 6 && y > top + 6) pon(g, ram, 0, x + 1, y);
  }
  function broche(D, G) {
    const { g, top, tx } = G;
    const x = Math.round(tx - 2), y = top + 1;
    pon(g, R.bronce, 4, x, y); pon(g, R.bronce, 2, x + 1, y + 1); pon(g, R.bronce, 3, x, y + 1);
  }

  /* ---------- Brazos ---------- */
  function brazo(D, G, sh, m, lejos) {
    const { g } = G;
    const ro = D.ro;
    const ram = ro.manga || D.piel;
    const dx = m[0] - sh[0], dy = m[1] - sh[1], L = Math.hypot(dx, dy) || 1;
    /* Codo: un leve doblez hacia atrás (brazo caído) o hacia abajo (brazo extendido). */
    let px = -dy / L, py = dx / L;
    if (Math.abs(dx) > Math.abs(dy) ? py < 0 : px > 0) { px = -px; py = -py; }
    const k = L > 6 ? 1.3 : 0.6;
    const el = [sh[0] + dx * 0.5 + px * k, sh[1] + dy * 0.5 + py * k];
    const c = K().linea(sh[0], sh[1], el[0], el[1], 3).linea(el[0], el[1], m[0] - dx / L, m[1] - dy / L, 3);
    c.pintar(g, ram, lejos ? { relieve: 1.5, max: 1 } : { relieve: 1.5, separar: true });
    if (D.clase === "bardo" && !lejos) K().ell(sh[0], sh[1] + 0.5, 2.2, 2.2).pintar(g, ram, { relieve: 2, separar: true });
    if (D.clase === "barbaro" && !lejos) { K().ell(sh[0], sh[1] - 0.5, 2, 1.4).pintar(g, LOBO, { relieve: 1.5, separar: true }); }
    if (ro.manga && ro.manga !== D.piel && !ro.guante) {
      /* Puño de la manga. */
      const q = [Math.round(m[0] - dx / L * 1.6), Math.round(m[1] - dy / L * 1.6)];
      pon(g, ram, lejos ? 0 : 1, q[0], q[1]);
    }
    const mano = ro.guante || D.piel;
    K().ell(m[0], m[1], 1.4, 1.4).pintar(g, mano, lejos ? { relieve: 1.2, max: 2 } : { relieve: 1.2, min: 2, separar: true });
  }

  /* ---------- Piernas ---------- */
  function pierna(D, G, p, cerca) {
    const { g, t, hip, hx, pie, S } = G;
    const ro = D.ro;
    const pw = t.pw;
    const fx = Math.round(hx + p[0] - pw / 2), alza = p[1];
    const y1 = pie - alza;
    const bota = { relieve: 1.5, max: cerca ? 4 : 2, separar: true };
    if (ro.tunica) {
      K().rect(fx, y1 - 2, pw + 1, 3).rect(fx + pw + 1, y1 - 1, 2, 2).pintar(g, ro.bota, bota);
      for (let x = fx; x <= fx + pw + 2; x++) if (g.rampa(x, y1) === ro.bota) pon(g, ro.bota, 0, x, y1);
      return;
    }
    const hpx = hx + (cerca ? -1 : 1);
    const ank = [fx + pw / 2 - 0.5, y1 - 3];
    const flex = alza * 0.9 + (S.agacha || 0) * 1.1 + 0.4;
    const knee = [(hpx + ank[0]) / 2 + flex, (hip + ank[1]) / 2];
    K().linea(hpx, hip, knee[0], knee[1], pw).linea(knee[0], knee[1], ank[0], ank[1], pw).pintar(g, ro.pierna, { relieve: 1.5, max: cerca ? 3 : 1, separar: cerca });
    if (ro.pezuna) {
      /* Pezuña hendida. */
      K().rect(fx, y1 - 2, pw + 1, 3).pintar(g, CUERNO, { relieve: 1, max: cerca ? 3 : 2, separar: true });
      pon(g, CUERNO, 0, fx + Math.floor(pw / 2) + 1, y1); pon(g, CUERNO, 0, fx + Math.floor(pw / 2) + 1, y1 - 1);
      return;
    }
    K().rect(fx, y1 - 3, pw + 1, 4).rect(fx + pw + 1, y1 - 1, 2, 2).pintar(g, ro.bota, bota);
    for (let x = fx; x <= fx + pw + 2; x++) if (g.rampa(x, y1) === ro.bota) pon(g, ro.bota, 0, x, y1);
    if (ro.bota !== D.piel) for (let x = fx; x <= fx + pw; x++) if (g.rampa(x, y1 - 3) === ro.bota) pon(g, ro.bota, cerca ? 3 : 2, x, y1 - 3);
  }

  /* ---------- Torso ---------- */
  function torso(D, G) {
    const { g, t, top, hip, hx, tx, pie, S } = G;
    const ro = D.ro, clase = D.clase, tela = D.tela;
    const m = t.m;
    const c = K();
    const fin = ro.tunica ? pie - 2 : hip + 2;
    const filas = [];
    for (let y = top; y <= fin; y++) {
      const k = Math.min(1, (y - top) / Math.max(1, hip - top));
      const cxr = tx + (hx - tx) * k;
      let L = Math.round(cxr - m), Rr = Math.round(cxr + m);
      if (y > hip) {
        const e = Math.floor((y - hip + 1) / 2.4);
        L -= e; Rr += e;
        if (S.pieN[0] > S.pieF[0] + 5) Rr += 1;
        if (S.pieN[0] < S.pieF[0] - 5) L -= 1;
      }
      filas.push([y, L, Rr]);
      for (let x = L; x <= Rr; x++) c.on(x, y);
    }
    c.off(filas[0][1], top).off(filas[0][2], top);
    c.pintar(g, ro.torso, { relieve: 4, separar: true });
    const fila = y => filas.find(f => f[0] === Math.round(y)) || filas[filas.length - 1];
    const cinY = hip - 1;
    /* Detalles por clase. */
    if (clase === "guerrero") {
      /* Peto de placas como un cilindro de metal: banda de brillo a un tercio, sombra por delante, reborde claro
         en el pecho y faldar de láminas bajo el cinturón; tabardo corto por delante y hombrera grande. */
      const H_ = ro.torso;
      for (const [y, L, Rr] of filas) {
        if (y > cinY + 1) break;
        const n = Math.max(1, Rr - L);
        for (let x = L; x <= Rr; x++) {
          if (g.rampa(x, y) !== H_) continue;
          const u = (x - L) / n;
          let tn = u < 0.5 ? 3 : u < 0.85 ? 2 : 1;
          if (y >= cinY - 1 && tn > 1) tn--;
          pon(g, H_, tn, x, y);
        }
        const xs = Math.round(L + n * 0.3);
        if (y >= top + 2 && y <= top + 4 && g.rampa(xs, y) === H_) pon(g, H_, 4, xs, y);
      }
      /* Reborde claro del cuello del peto. */
      { const [, L, Rr] = fila(top); for (let x = L + 1; x < Rr; x++) pon(g, H_, x < L + (Rr - L) * 0.6 ? 4 : 3, x, top); }
      /* Faldar de láminas. */
      for (const [y, L, Rr] of filas) if (y > cinY + 1 && y <= hip + 2) for (let x = L; x <= Rr; x++) if (g.rampa(x, y) === H_) pon(g, H_, (y - cinY) % 3 === 0 ? 1 : x < L + (Rr - L) * 0.5 ? 3 : 2, x, y);
      const tb = K();
      for (const [y, , Rr] of filas) if (y > cinY && y <= hip + 3) for (let x = Rr - 3; x <= Rr - 1; x++) tb.on(x, y);
      tb.pintar(g, tela, { relieve: 1.5, separar: true });
      { const [, , Rr] = fila(hip); pon(g, R.bronce, 4, Rr - 2, cinY + 2); pon(g, R.bronce, 2, Rr - 2, cinY + 3); }
    } else if (clase === "clerigo") {
      /* Cota de malla en hileras de anillas. */
      for (const [y, L, Rr] of filas) for (let x = L; x <= Rr; x++) if (g.rampa(x, y) === ro.torso && g.get(x, y) !== ro.torso[1]) { if (y % 2 === 0 && (x + (y >> 1)) % 2 === 0) pon(g, ro.torso, 1, x, y); else if (y % 2 && (x + (y >> 1)) % 2 && x < L + 4) pon(g, ro.torso, 3, x, y); }
      const tb = K();
      for (const [y, L, Rr] of filas) if (y > top) for (let x = L + 1; x <= Rr - 1; x++) tb.on(x, y);
      for (let y = hip + 3; y <= hip + 5; y++) { const [, L, Rr] = fila(hip); for (let x = L + 1 + (y - hip - 3); x <= Rr - 1 - (y - hip - 3); x++) tb.on(x, y); }
      tb.pintar(g, tela, { relieve: 2.5, separar: true });
      const [, , Rr] = fila(top + 4);
      const sx = Rr - 3, sy = top + 5;
      pon(g, R.bronce, 4, sx, sy);
      for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pon(g, R.bronce, 3, sx + a, sy + b);
      for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) pon(g, R.bronce, 2, sx + a, sy + b);
    } else if (clase === "barbaro") {
      const [, L, Rr] = fila(top + 4);
      /* Pectorales y abdomen. */
      for (let x = L + 2; x < Rr; x++) if (x % 2 === 0) pon(g, D.piel, 1, x, top + 5);
      pon(g, D.piel, 1, Rr - 2, top + 7); pon(g, D.piel, 1, Rr - 2, top + 9);
      /* Correa cruzada. */
      for (let k = 0; k <= hip - top; k++) { const x = L + 1 + Math.round(k * (Rr - L - 1) / (hip - top)); pon(g, R.madera, 2, x, top + k); pon(g, R.madera, 3, x + 1, top + k); }
      K().rect(hx - Math.round(t.m), hip, 2 * Math.round(t.m) + 1, 4).off(hx - Math.round(t.m), hip + 3).pintar(g, tela, { relieve: 1.5, separar: true });
      K().ell(tx - 1.5, top + 0.5, 4, 2.4).pintar(g, LOBO, { relieve: 2, separar: true });
      for (let x = Math.round(tx - 5); x <= tx + 2; x += 2) pon(g, LOBO, 4, x, top - 1);
    } else if (clase === "picaro" || clase === "explorador" || clase === "bardo" || clase === "llano") {
      if (clase === "explorador") {
        const [, L, Rr] = fila(top);
        for (let k = 0; k <= hip - top; k++) { const x = Rr - Math.round(k * (Rr - L) / (hip - top)); pon(g, R.madera, 3, x, top + k); pon(g, R.madera, 1, x - 1, top + k); }
        pon(g, R.bronce, 4, Rr - 3, top + 3);
      }
      if (clase === "bardo") {
        for (let y = top + 2; y < hip - 1; y += 2) { const [, , Rr] = fila(y); pon(g, R.bronce, 4, Rr - 2, y); }
        for (let y = top + 1; y < hip; y++) { const [, , Rr] = fila(y); pon(g, ro.manga, 2, Rr - 1, y); }
        const [, L, Rr] = fila(top);
        for (let x = L + 1; x < Rr; x++) pon(g, R.tela.blanco, x % 2 ? 3 : 4, x, top);
      }
      if (clase === "picaro") {
        const [, L, Rr] = fila(top);
        for (let x = L; x <= Rr; x++) { pon(g, R.tela.granate, x === Rr ? 3 : 2, x, top); pon(g, R.tela.granate, 1, x, top + 1); }
        for (let k = 0; k <= hip - top - 2; k++) { const [, L2, R2] = fila(top + 2 + k); pon(g, R.madera, 2, R2 - 1 - Math.round(k * (R2 - L2 - 2) / (hip - top - 2)), top + 2 + k); }
      }
      if (clase === "llano") { const [, L, Rr] = fila(top); for (let x = L + 1; x < Rr; x++) pon(g, tela, 1, x, top + 1); }
    } else if (clase === "mago" || clase === "brujo") {
      const borde = D.ribete || (clase === "mago" ? R.bronce : R.sombra);
      for (let y = top + 1; y <= fin; y++) { const [, , Rr] = fila(y); pon(g, borde, 3, Rr - 2, y); if (y > cinY) pon(g, borde, 2, Rr - 1, y); }
      for (const yy of [fin, fin - 1]) { const [, L, Rr] = fila(yy); for (let x = L; x <= Rr; x++) pon(g, borde, yy === fin ? (x % 2 ? 2 : 3) : 1, x, yy); }
      const [, L, Rr] = fila(top);
      for (let x = L + 1; x < Rr; x++) pon(g, borde, 3, x, top);
      if (clase === "brujo") { const [, , R2] = fila(top + 3); pon(g, R.magia, 4, R2 - 3, top + 3); pon(g, R.magia, 3, R2 - 4, top + 3); pon(g, R.magia, 2, R2 - 3, top + 4); }
      else { for (let y = cinY + 3; y < fin - 2; y += 3) { const [, , R2] = fila(y); pon(g, R.bronce, 4, R2 - 2, y); } }
      /* Pliegues de la falda: surco hondo con su luz a la izquierda, abriéndose hacia el bajo. */
      for (let y = hip + 1; y < fin - 1; y++) {
        const [, L, Rr] = fila(y), n = Rr - L;
        for (const k of [0.3, 0.62]) { const x = Math.round(L + n * k - (y - hip) * 0.15 * (k < 0.5 ? 1 : -0.4)); if (g.rampa(x, y) === tela) { pon(g, tela, 1, x, y); if (g.rampa(x - 1, y) === tela) pon(g, tela, 3, x - 1, y); } }
      }
    }
    /* Cinturón de dos filas con hebilla. */
    if (clase !== "barbaro") {
      const cin = clase === "mago" ? R.bronce : clase === "brujo" ? R.sombra : R.madera;
      const [, L, Rr] = fila(cinY);
      for (let x = L; x <= Rr; x++) { pon(g, cin, x % 2 ? 2 : 3, x, cinY); pon(g, cin, 1, x, cinY + 1); }
      if (clase !== "mago" && clase !== "brujo") { pon(g, R.bronce, 4, Rr - 2, cinY); pon(g, R.bronce, 3, Rr - 1, cinY); pon(g, R.bronce, 2, Rr - 2, cinY + 1); pon(g, R.bronce, 2, Rr - 1, cinY + 1); }
      else { pon(g, LUZ[clase][3], 0, Rr - 2, cinY); pon(g, LUZ[clase], 3, Rr - 2, cinY); }
    } else { const [, L, Rr] = fila(hip - 1); for (let x = L; x <= Rr; x++) { pon(g, R.madera, 2, x, hip - 1); } pon(g, R.hueso, 4, Rr - 2, hip - 1); }
    G.fila = fila;
  }

  /* ---------- Hombrera del guerrero (encima del brazo cercano) ---------- */
  function hombrera(D, G) {
    const { g, top, tx } = G;
    const H_ = D.metal || R.hierro;
    /* Dos piezas: cúpula alta muy brillante y una lámina debajo, separadas por una línea honda. */
    const px = Math.round(tx - 2), py = Math.round(top + 0.5);
    const lam = K().ell(px + 0.3, py + 2.6, 3.6, 1.8);
    lam.pintar(g, H_, { relieve: 1.5, separar: true });
    for (let x = px - 4; x <= px + 4; x++) for (let y = py + 2; y <= py + 5; y++) if (lam.tiene(x, y)) pon(g, H_, !lam.tiene(x, y + 1) ? 1 : x < px ? 3 : 2, x, y);
    const hb = K().ell(px, py, 3.9, 2.6);
    hb.pintar(g, H_, { relieve: 2.2 });
    for (let x = px - 4; x <= px + 4; x++) for (let y = py - 3; y <= py + 3; y++) {
      if (!hb.tiene(x, y)) continue;
      const borde = !hb.tiene(x, y + 1);
      pon(g, H_, borde ? 1 : x > px + 2 ? 2 : y <= py - 1 && x <= px ? 4 : 3, x, y);
    }
    pon(g, H_, 4, px - 1, py - 1); pon(g, H_, 4, px - 2, py); pon(g, BLANCO_R, 4, px - 2, py - 1);
    pon(g, R.bronce, 4, px + 2, py); pon(g, R.bronce, 2, px + 2, py + 1);
  }

  /* ---------- Escudo (brazo lejano, por delante del cuerpo) ---------- */
  function escudoF(D, G, m) {
    const { g, S } = G;
    const alto = S.manoF[1] < 1;
    const sx = m[0] + (alto ? 1.5 : 1), sy = m[1] - (alto ? 1.5 : 2);
    /* Calidad de la armadura: madera y bronce, acero, mithril con borde de oro y, la legendaria, azul con el
       ave roja (o de escamas de dragón). */
    const n = (D.eq && D.eq.armadura) || 0;
    const borde = n >= 3 ? ORO_ARM : n >= 2 ? R.plata : R.bronce;
    const cara = n >= 4 ? (D.eq.estilo === "dragon" ? DRAGON : R.mar) : n >= 3 ? MITHRIL : D.tela;
    K().ell(sx, sy, 3.4, 6.2).pintar(g, borde, { relieve: 2.5, separar: true });
    K().ell(sx + 0.6, sy, 2.1, 4.8).pintar(g, cara, { relieve: 2 });
    if (n >= 4) { const ex = Math.round(sx + 0.6), ey = Math.round(sy); for (const [a, b] of [[0, -2], [-1, -1], [1, -1], [0, -1], [0, 0], [-1, 1], [1, 1]]) pon(g, D.eq.estilo === "dragon" ? ORO_ARM : DRAGON, 3, ex + a, ey + b); return; }
    const bx = Math.round(sx + 0.6), by = Math.round(sy);
    pon(g, R.hierro, 4, bx, by); pon(g, R.hierro, 3, bx + 1, by); pon(g, R.hierro, 2, bx, by + 1); pon(g, R.hierro, 1, bx + 1, by + 1);
    pon(g, R.bronce, 4, Math.round(sx - 1), Math.round(sy - 4));
  }

  /* ---------- Cabeza ---------- */
  function cabeza(D, G) {
    const { g, t, cab } = G;
    const [cx, cy] = cab;
    const { raza, piel } = D;
    const rx = t.rx, ry = t.ry;
    const drac = raza === "draconido";
    const top = cy - ry;
    const ex = Math.round(cx + 1), ey = Math.round(cy - 0.5);
    const E = { cx, cy, rx, ry, top, ex, ey, fx: ex + 6, nx: Math.round(cx + rx + 0.3) };
    const c = K().ell(cx, cy, rx, ry);
    if (!drac) { c.on(E.nx, ey + 3).on(E.nx, ey + 4); c.ell(cx + rx - 3, cy + 3.5, 2.2, 2.2); }
    c.pintar(g, piel, { relieve: 5 });
    /* Sombra bajo la barbilla y mejilla clara por delante. */
    for (let x = Math.round(cx - rx); x <= cx + rx; x++) { const y = Math.round(cy + ry); if (g.rampa(x, y) === piel) pon(g, piel, 1, x, y); }
    G.E = E;
    if (drac) hocico(D, G, E);
    /* Pelo (sale si el tocado no lo tapa entero). */
    const tapa = ["capucha", "cofia", "yelmo", "cuernos", "lobo"].includes(D.sombrero);
    if (!drac && !tapa) peloDelante(D, G, E);
    if (!drac) { oreja(D, G, E); cara(D, G, E); }
    if (D.barba !== "ninguna") barba(D, G, E);
    accesorioCara(D, G, E);
    if (!drac && tapa) peloBajoTocado(D, G, E);
    const ala = ["sombrero", "puntiagudo", "emplumado"].includes(D.sombrero);
    if (ala) rasgos(D, G, E);
    tocado(D, G, E);
    if (!ala) rasgos(D, G, E);
  }

  function hocico(D, G, E) {
    const { g } = G;
    const { cx, cy, ry, top } = E;
    const piel = D.piel;
    K().poly([[cx + 1, cy - 3], [cx + 11, cy - 1], [cx + 13.6, cy + 2], [cx + 12.6, cy + 5.2], [cx + 3, cy + 6.8]]).pintar(g, piel, { relieve: 3, separar: true });
    /* Escamas. */
    /* Escamas en hileras: un brillo y su sombra debajo, escalonadas (sin tramado de damero). */
    for (let y = Math.floor(top); y <= cy + ry; y++) for (let x = 0; x < W; x++) {
      if (y % 3 || (x + 2 * Math.floor(y / 3)) % 4 || g.rampa(x, y) !== piel) continue;
      const t = piel.indexOf(g.get(x, y));
      if (t < 2) continue;
      pon(g, piel, Math.min(4, t + 1), x, y);
      if (g.rampa(x + 1, y + 1) === piel && piel.indexOf(g.get(x + 1, y + 1)) >= 2) pon(g, piel, t - 1, x + 1, y + 1);
    }
    const ex = Math.round(cx + 3), ey = Math.round(cy - 1.5);
    /* Arco de la ceja. */
    for (let x = ex - 2; x <= ex + 2; x++) pon(g, piel, 1, x, ey - 1);
    pon(g, piel, 4, ex - 1, ey - 2); pon(g, piel, 4, ex, ey - 2);
    const gesto = G.S.gesto;
    if (gesto === "alegre" || gesto === "ko") { pon(g, NEGRO_R, 1, ex - 1, ey + 1); pon(g, NEGRO_R, 1, ex, ey); pon(g, NEGRO_R, 1, ex + 1, ey); pon(g, NEGRO_R, 1, ex + 2, ey + 1); }
    else if (gesto === "dolor") { pon(g, NEGRO_R, 1, ex, ey); pon(g, NEGRO_R, 1, ex + 1, ey + 1); pon(g, NEGRO_R, 1, ex, ey + 2); }
    else {
      pon(g, D.ojos, 4, ex, ey); pon(g, D.ojos, 3, ex + 1, ey); pon(g, NEGRO_R, 0, ex + 1, ey + 1); pon(g, D.ojos, 3, ex, ey + 1); pon(g, D.ojos, 2, ex, ey + 2); pon(g, D.ojos, 2, ex + 1, ey + 2);
      if (gesto === "furia") { pon(g, piel, 0, ex - 1, ey - 1); pon(g, piel, 0, ex, ey - 1); pon(g, piel, 0, ex + 1, ey); }
    }
    /* Orificio nasal, boca y dientes. */
    pon(g, piel, 0, Math.round(cx + 12), Math.round(cy + 1)); pon(g, piel, 0, Math.round(cx + 11), Math.round(cy + 1));
    for (let x = Math.round(cx + 4); x <= cx + 12; x++) pon(g, piel, 1, x, Math.round(cy + 4));
    pon(g, piel, 0, Math.round(cx + 4), Math.round(cy + 3));
    if (gesto === "furia" || gesto === "dolor") for (const x of [5, 7, 9, 11]) pon(g, BLANCO_R, 3, Math.round(cx + x), Math.round(cy + 4));
    if (gesto === "alegre") for (let x = Math.round(cx + 5); x <= cx + 10; x++) pon(g, R.sangre, 4, x, Math.round(cy + 4));
    /* Vientre claro bajo la mandíbula. */
    for (const [a, b, k] of [[3, 6, 3], [4, 6, 2], [5, 6, 3], [2, 5, 3], [6, 6, 2]]) pon(g, R.hueso, k, Math.round(cx + a), Math.round(cy + b));
  }

  function oreja(D, G, E) {
    const { g } = G;
    const { cx, cy } = E;
    const piel = D.piel;
    const ox = Math.round(cx - 3), oy = Math.round(cy);
    if (D.raza === "elfo" || D.raza === "gnomo" || D.raza === "semiorco" || D.raza === "tiefling") {
      const l = D.raza === "elfo" ? 7 : D.raza === "gnomo" ? 4 : 2.6;
      K().poly([[ox + 2.5, oy + 4], [ox + 2.5, oy - 1], [ox - 1.5 - l, oy - 2 - l * 0.55]]).rect(ox, oy, 3, 3).pintar(g, piel, { relieve: 1.5, min: 2, separar: 2 });
      pon(g, piel, 1, ox + 1, oy + 1); pon(g, piel, 1, ox + 1, oy); pon(g, piel, 1, ox, oy - 1); pon(g, piel, 4, ox + 2, oy - 1);
    } else {
      /* Oreja redonda: luz por delante, hueco interior y borde trasero más hondo (sin rodearla entera de sombra). */
      const o = K().ell(ox + 1, oy + 1.5, 1.5, 2);
      o.pintar(g, piel, { relieve: 1.5, min: 2, max: 3 });
      for (let y = oy - 1; y <= oy + 4; y++) for (let x = ox - 1; x <= ox + 3; x++) if (o.tiene(x, y) && (!o.tiene(x - 1, y) || !o.tiene(x, y + 1))) pon(g, piel, 1, x, y);
      pon(g, piel, 1, ox + 1, oy + 1); pon(g, piel, 2, ox + 1, oy + 2); pon(g, piel, 4, ox + 2, oy);
    }
    if (D.accesorio === "pendiente") { pon(g, R.bronce, 4, ox, oy + 4); pon(g, R.bronce, 3, ox, oy + 5); pon(g, R.bronce, 2, ox, oy + 6); }
  }

  function cara(D, G, E) {
    const { g } = G;
    const { ex, ey, fx, nx } = E;
    const piel = D.piel, ir = D.ojos;
    const sombra = D.clase === "brujo" && D.sombrero === "capucha";
    const gesto = G.S.gesto || D.gesto;
    const brilla = D.raza === "tiefling";
    if (sombra) {
      for (let y = ey - 3; y <= ey + 8; y++) for (let x = ex - 3; x < W; x++) if (g.rampa(x, y) === piel) { if (y < ey + 3) pon(g, R.sombra, y < ey ? 1 : 2, x, y); else if (y === ey + 3 && (x & 1)) pon(g, R.sombra, 2, x, y); else pon(g, piel, y > ey + 6 ? 0 : 1, x, y); }
      pon(g, piel, 0, fx - 1, ey + 6); pon(g, piel, 0, fx, ey + 6);
      pon(g, R.magia, 4, ex + 1, ey + 1); pon(g, R.magia, 3, ex, ey + 1); pon(g, R.magia, 2, ex + 1, ey + 2);
      pon(g, R.magia, 4, fx, ey + 1); pon(g, R.magia, 2, fx, ey + 2);
      return;
    }
    /* Cejas: cuentan mucho del gesto. */
    const ceja = D.peinado === "calvo" ? piel : D.pelo;
    const cejaT = D.peinado === "calvo" ? 1 : 0;
    const cj = (x, y) => pon(g, ceja, cejaT, x, y);
    if (gesto === "furia") { cj(ex - 1, ey - 3); cj(ex, ey - 2); cj(ex + 1, ey - 1); cj(fx, ey - 1); cj(fx + 1, ey - 2); }
    else if (gesto === "dolor") { cj(ex - 1, ey - 1); cj(ex, ey - 2); cj(ex + 1, ey - 2); cj(fx, ey - 2); cj(fx + 1, ey - 1); }
    else if (gesto === "alegre") { cj(ex - 1, ey - 2); cj(ex, ey - 3); cj(ex + 1, ey - 3); cj(fx, ey - 3); cj(fx + 1, ey - 2); }
    else if (gesto !== "ko") { cj(ex - 1, ey - 2); cj(ex, ey - 2); cj(ex + 1, ey - 2); cj(fx, ey - 2); cj(fx + 1, ey - 2); }
    /* Ojos: el cercano de 2×4 con brillo, el lejano de 1×4. */
    const ojo = (x, ancho) => {
      if (gesto === "alegre") {
        if (ancho > 1) { pon(g, NEGRO_R, 1, x - 1, ey + 2); pon(g, NEGRO_R, 1, x, ey + 1); pon(g, NEGRO_R, 1, x + 1, ey + 1); pon(g, NEGRO_R, 1, x + 2, ey + 2); }
        else { pon(g, NEGRO_R, 1, x - 1, ey + 2); pon(g, NEGRO_R, 1, x, ey + 1); pon(g, NEGRO_R, 1, x + 1, ey + 2); }
        return;
      }
      if (gesto === "ko") { for (let k = -1; k <= (ancho > 1 ? 2 : 1); k++) pon(g, NEGRO_R, 1, x + k, ey + 2); return; }
      if (gesto === "dolor") {
        if (ancho > 1) { pon(g, NEGRO_R, 1, x - 1, ey); pon(g, NEGRO_R, 1, x, ey + 1); pon(g, NEGRO_R, 1, x + 1, ey + 2); pon(g, NEGRO_R, 1, x, ey + 3); pon(g, NEGRO_R, 1, x - 1, ey + 4); }
        else { pon(g, NEGRO_R, 1, x + 1, ey); pon(g, NEGRO_R, 1, x, ey + 1); pon(g, NEGRO_R, 1, x - 1, ey + 2); pon(g, NEGRO_R, 1, x, ey + 3); pon(g, NEGRO_R, 1, x + 1, ey + 4); }
        return;
      }
      if (brilla) {
        pon(g, R.bronce, 4, x, ey + 1); pon(g, R.bronce, 4, x, ey + 2); pon(g, ir, 3, x, ey + 3); pon(g, NEGRO_R, 0, x, ey);
        if (ancho > 1) { pon(g, R.bronce, 4, x + 1, ey + 1); pon(g, ir, 4, x + 1, ey + 2); pon(g, ir, 2, x + 1, ey + 3); pon(g, NEGRO_R, 0, x + 1, ey); pon(g, NEGRO_R, 0, x - 1, ey); }
        return;
      }
      /* Ojos de Dragon Quest: óvalos negros con un único brillo (y un toque del color del iris abajo). */
      if (ancho > 1) {
        pon(g, NEGRO_R, 0, x, ey); pon(g, NEGRO_R, 0, x + 1, ey);
        pon(g, NEGRO_R, 0, x, ey + 1); pon(g, BLANCO_R, 4, x + 1, ey + 1);
        pon(g, NEGRO_R, 0, x, ey + 2); pon(g, NEGRO_R, 1, x + 1, ey + 2);
        pon(g, NEGRO_R, 1, x, ey + 3); pon(g, ir, 2, x + 1, ey + 3);
      } else {
        pon(g, NEGRO_R, 0, x, ey); pon(g, NEGRO_R, 0, x, ey + 1); pon(g, NEGRO_R, 0, x, ey + 2); pon(g, NEGRO_R, 1, x, ey + 3);
      }
      if (gesto === "furia") { pon(g, piel, 1, x, ey + 1); if (ancho > 1) pon(g, piel, 1, x + 1, ey + 1); else pon(g, NEGRO_R, 0, x, ey + 1); }
    };
    ojo(ex, 2);
    ojo(fx, 1);
    /* Rubor, nariz y boca. */
    pon(g, piel, 4, nx, ey + 3); pon(g, piel, 1, nx - 1, ey + 4); pon(g, piel, 1, nx, ey + 5);
    const by = ey + 6, bx = fx - 1;
    if (gesto === "alegre") { pon(g, NEGRO_R, 1, bx - 1, by); pon(g, R.sangre, 3, bx, by); pon(g, R.sangre, 4, bx + 1, by); pon(g, NEGRO_R, 1, bx + 2, by); pon(g, NEGRO_R, 1, bx, by + 1); pon(g, NEGRO_R, 1, bx + 1, by + 1); }
    else if (gesto === "dolor") { pon(g, NEGRO_R, 1, bx - 1, by + 1); pon(g, BLANCO_R, 3, bx, by); pon(g, BLANCO_R, 3, bx + 1, by); pon(g, NEGRO_R, 1, bx + 2, by + 1); pon(g, NEGRO_R, 1, bx, by + 1); pon(g, NEGRO_R, 1, bx + 1, by + 1); }
    else if (gesto === "furia") { pon(g, NEGRO_R, 1, bx, by); pon(g, BLANCO_R, 4, bx + 1, by); pon(g, NEGRO_R, 1, bx + 2, by); pon(g, R.sangre, 2, bx + 1, by + 1); pon(g, NEGRO_R, 1, bx, by + 1); }
    else if (gesto === "ko") { pon(g, NEGRO_R, 1, bx + 1, by); pon(g, NEGRO_R, 1, bx, by + 1); }
    else { pon(g, piel, 0, bx, by); pon(g, piel, 0, bx + 1, by); pon(g, piel, 1, bx - 1, by - 1); }
    if (D.raza === "semiorco") { pon(g, R.hueso, 4, bx + 2, by - 1); pon(g, R.hueso, 3, bx + 2, by); pon(g, R.hueso, 4, bx - 1, by - 1); pon(g, piel, 1, ex - 1, ey - 1); pon(g, piel, 1, fx, ey - 1); }
    if (D.clase === "picaro" && D.sombrero === "capucha") K().rect(ex - 2, ey + 4, 12, 5).pintar(g, D.tela, { relieve: 1.5, max: 2, separar: true });
    if (D.raza === "gnomo") { K().ell(nx + 0.5, ey + 3.5, 1.6, 1.6).pintar(g, piel, { relieve: 1, min: 2 }); pon(g, R.piel.roja, 4, nx + 1, ey + 3); pon(g, piel, 4, nx, ey + 2); }
  }

  function barba(D, G, E) {
    const { g } = G;
    const { cx, cy, ex, ey, fx } = E;
    const pelo = D.pelo, b = D.barba, v = G.S.viento || 0;
    const c = K();
    if (b === "larga") c.poly([[cx - 4, cy + 0.5], [cx + 10, cy + 3.5], [cx + 9, cy + 9], [cx + 4.5 - v * 0.6, cy + 16], [cx - 1.5, cy + 12]]);
    else if (b === "corta") c.poly([[cx - 4, cy + 0.5], [cx + 10, cy + 4.5], [cx + 7.5, cy + 9.5], [cx, cy + 9]]);
    else if (b === "perilla") c.rect(fx - 2, ey + 7, 4, 4).off(fx + 1, ey + 10).off(fx - 2, ey + 10);
    if (b === "larga" || b === "corta") { c.quitarRect(fx - 3, ey + 6, 5, 2); for (let y = 0; y < ey + 4; y++) c.quitarRect(ex - 2, y, 16, 1); }
    if (!c.vacia()) c.pintar(g, pelo, { relieve: 2.5, separar: true });
    /* Bigote. */
    if (b !== "perilla") { for (let x = fx - 3; x <= fx + 2; x++) pon(g, pelo, x === fx - 3 ? 2 : x === fx + 2 ? 2 : 3, x, ey + 5); pon(g, pelo, 1, fx - 2, ey + 6); pon(g, pelo, 1, fx + 2, ey + 6); }
    pon(g, NEGRO_R, 1, fx - 1, ey + 6); pon(g, NEGRO_R, 1, fx, ey + 6);
    if (b === "larga") for (let y = ey + 9; y < ey + 16; y += 2) { pon(g, pelo, 1, Math.round(cx + 2 + ((y >> 1) & 1)), y); pon(g, pelo, 4, Math.round(cx + 5 - ((y >> 1) & 1)), y - 1); }
    if (b === "corta") for (let y = ey + 3; y < ey + 9; y += 2) pon(g, pelo, 1, Math.round(cx + ((y >> 1) & 1)), y);
  }

  /* Pelo detrás del cuerpo (largo, coleta, trenzas, melena). */
  function peloTrasero(D, G) {
    if (D.raza === "draconido") return;
    const { g, cab, t, S } = G;
    const [cx, cy] = cab;
    const p = D.peinado, pelo = D.pelo, v = S.viento || 0;
    if (["capucha", "cofia", "lobo"].includes(D.sombrero) && p !== "trenzas") return;
    const c = K();
    if (p === "largo") c.poly([[cx - t.rx + 1.5, cy - 6], [cx - 1.5, cy - 4.5], [cx - 2.2 - v * 0.4, cy + 10.5], [cx - 4.5 - v * 1.2, cy + 14 - v * 0.6], [cx - t.rx - 2.2 - v * 1.6, cy + 13.5 - v * 0.9], [cx - t.rx - 1.5, cy]]);
    else if (p === "coleta") c.curva(cx - t.rx + 1.5, cy - 4.5, cx - t.rx - 6 - v, cy - v * 0.5, cx - t.rx - 3 - v * 2, cy + 10.5 - v * 1.4, 5, 2.2);
    else if (p === "trenzas") { for (let k = 0; k < 5; k++) c.ell(cx - t.rx + 0.8 - k * (0.6 + v * 0.45), cy + 3 + k * 2.6 - k * v * 0.25, 1.9, 1.7); }
    else return;
    c.pintar(g, pelo, { relieve: 2.5, separar: true });
    if (p === "trenzas") {
      for (let k = 0; k < 5; k++) pon(g, pelo, 1, Math.round(cx - t.rx + 0.8 - k * (0.6 + v * 0.45)), Math.round(cy + 4.4 + k * 2.6 - k * v * 0.25));
      const lx = Math.round(cx - t.rx - 2 - 4 * (0.6 + v * 0.45)), ly = Math.round(cy + 14 - 4 * v * 0.25);
      pon(g, R.tela.granate, 3, lx + 1, ly); pon(g, R.tela.granate, 4, lx + 2, ly); pon(g, R.tela.granate, 2, lx + 1, ly + 1);
    }
    if (p === "coleta") { pon(g, R.tela.granate, 3, Math.round(cx - t.rx), Math.round(cy - 3)); pon(g, R.tela.granate, 4, Math.round(cx - t.rx), Math.round(cy - 4)); pon(g, R.tela.granate, 2, Math.round(cx - t.rx - 1), Math.round(cy - 3)); }
    /* Mechones: surcos verticales, brillo en el lado de la luz y puntas hondas abajo. */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!c.tiene(x, y) || g.rampa(x, y) !== pelo) continue;
      const t = pelo.indexOf(g.get(x, y));
      if (!c.tiene(x, y + 1)) pon(g, pelo, 0, x, y);
      else if (!c.tiene(x - 1, y) && t >= 2) pon(g, pelo, 3, x, y);
      else if (p !== "trenzas" && (x + Math.floor(y / 5)) % 3 === 0 && y > cy - 2 && t >= 2) pon(g, pelo, 1, x, y);
      else if (p !== "trenzas" && (x + Math.floor(y / 5)) % 3 === 2 && y > cy - 4 && t >= 2 && t < 4) pon(g, pelo, t + 1, x, y);
    }
  }

  /* Pelo sobre la cabeza: coronilla, nuca y flequillo; la cara queda libre. */
  function peloDelante(D, G, E) {
    const { g, S } = G;
    const { cx, cy, rx, ry, top, ex, ey } = E;
    const p = D.peinado, pelo = D.pelo, v = S.viento || 0;
    if (p === "calvo") { pon(g, D.piel, 4, Math.round(cx - 2), Math.round(top + 2)); pon(g, D.piel, 4, Math.round(cx - 1), Math.round(top + 2)); pon(g, D.piel, 4, Math.round(cx - 2), Math.round(top + 3)); return; }
    const c = K();
    const ext = p === "rizado" ? 1.7 : p === "rapado" ? 0.15 : 0.9;
    c.ell(cx - 0.5, cy - 1, rx + ext, ry + (p === "rapado" ? 0.15 : 0.6));
    const cara = (x, y) => (x >= ex - 3 && y >= ey - 3) || (x >= cx + rx - 1.5 && y >= ey - 4);
    const nuca = cy + (p === "melena" ? 5 : 1.5);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && (cara(x, y) || y > nuca || (y > ey + 1 && x > cx - 4.5)) && !(p === "largo" && y <= cy + 6 && x < cx - 3)) c.off(x, y);
    /* Flequillo y patilla. */
    if (p !== "rapado") {
      c.rect(ex - 4, ey - 3, 2, 4).on(ex - 3, ey + 1).on(ex - 2, ey - 3).on(ex - 1, ey - 3);
      if (p === "puntas") c.on(ex + 1, ey - 3).on(ex + 2, ey - 2).on(ex + 4, ey - 3).on(ex + 5, ey - 2);
      else c.on(ex + 2, ey - 3).on(ex + 3, ey - 3);
    }
    if (p === "melena") { c.rect(Math.round(cx - rx - 0.5), Math.round(cy), 6, 6); c.rect(ex - 4, ey + 1, 2, 3); }
    if (p === "recogido") c.ell(cx - rx + 0.5, top + 2, 3.6, 3.3);
    if (p === "rizado") for (let k = -3; k <= 2; k++) c.ell(cx + k * 3, top + 0.8 + Math.abs(k + 0.5) * 1.3, 2.4, 2.4);
    if (p === "puntas") {
      c.poly([[cx - 6, top + 3], [cx - 13 - v, top - 1.5 + v * 0.5], [cx - 3, top + 1.5]]);
      c.poly([[cx - 1.5, top + 1.5], [cx - 4.5 - v * 0.5, top - 6], [cx + 3, top + 0.8]]);
      c.poly([[cx + 3, top + 1.5], [cx + 4.5, top - 4.5], [cx + 7.5, top + 3]]);
    }
    if (p === "cresta") {
      c.m.fill(0);
      c.poly([[cx - 9, cy - 1.5], [cx - 7.5 - v * 0.6, top - 3], [cx + 1.5, top - 5.2], [cx + 6, top - 0.8], [cx + 4.5, top + 3], [cx - 4.5, top + 3.8]]);
    }
    if (p === "coleta" || p === "trenzas") c.ell(Math.round(cx - rx), Math.round(cy - 3), 1, 1);
    if (p === "rapado") {
      for (let y = 0; y < H; y++) if (y > cy - 3) c.quitarRect(0, y, W, 1);
      c.pintar(g, pelo, { relieve: 4, max: 2 });
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && (x + y) % 2) pon(g, pelo, 1, x, y);
      return;
    }
    if (p === "cresta") {
      /* Laterales rapados: sombra de pelo corto, sin tramado ruidoso. */
      for (let y = Math.floor(top + 3); y < cy + 1.5; y++) for (let x = Math.round(cx - rx); x < ex - 2; x++) if (g.rampa(x, y) === D.piel && (x + 2 * y) % 4 === 0) pon(g, pelo, 2, x, y);
    }
    c.pintar(g, pelo, { relieve: 4, separar: true });
    modelarPelo(g, c, pelo, E, p);
  }
  /* Volumen de pelo al estilo 16 bits: masas gruesas con sombra honda por debajo (donde toca la cara o el cuello),
     mechones separados por surcos oscuros que bajan hacia delante y una banda de brillo partida en mechones
     siguiendo la curva del cráneo. */
  function modelarPelo(g, c, pelo, E, p) {
    const { cx, top } = E;
    const es = (x, y) => c.tiene(x, y) && g.rampa(x, y) === pelo;
    const banda = x => { const d = (x - (cx - 1.5)) / 7; return top + 2.6 + d * d * 2.4; };
    /* Tonos por zonas (no por distancia al borde, que da sombreado de almohada): luz arriba, banda de brillo,
       cuerpo medio, sombra abajo y por delante. Lo que el pintado marcó como separación (tono 0-1) se respeta. */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!es(x, y)) continue;
      const t0 = pelo.indexOf(g.get(x, y));
      if (t0 <= 1 && c.tiene(x - 1, y) && c.tiene(x + 1, y) && c.tiene(x, y - 1)) { /* separación interior */ continue; }
      const by = Math.round(banda(x));
      let tn = y < by - 1 ? 3 : y <= by ? 4 : y <= by + 3 ? 2 : (x % 3 === 0 ? 1 : 2);
      if (x > cx + 4 && tn > 1) tn--;
      if (x < cx - E.rx + 1.5 && y > by + 1 && tn > 1) tn--;
      if (!c.tiene(x, y - 1)) tn = x < cx + 3 ? Math.max(tn, 3) : 2;
      if (tn === 4 && (x % 4 === 0 || x < cx - 6 || x > cx + 3)) tn = 3;
      pon(g, pelo, tn, x, y);
    }
    /* Sombra inferior: dos filas sobre lo que no es pelo. */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!es(x, y) || c.tiene(x, y + 1)) continue;
      pon(g, pelo, 0, x, y);
      if (es(x, y - 1) && pelo.indexOf(g.get(x, y - 1)) < 4) pon(g, pelo, 1, x, y - 1);
    }
    /* Surcos entre mechones: líneas cortas en diagonal hacia delante-abajo que parten la banda en tramos. */
    if (p !== "rizado") for (let k = -2; k <= 2; k++) {
      const x0 = Math.round(cx - 1 + k * 3.4), y0 = Math.round(top + 1 + Math.abs(k) * 0.6);
      for (let j = 0; j < 5; j++) { const x = x0 + (j >> 1) * (k < 0 ? -1 : 1), y = y0 + 1 + j; if (es(x, y) && g.get(x, y) !== pelo[0]) pon(g, pelo, j < 2 ? 2 : 1, x, y); }
    }
    /* Rizos: cada bucle de 3×3 con su brillo arriba a la izquierda y su sombra abajo a la derecha. */
    if (p === "rizado") for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!es(x, y) || !c.tiene(x, y + 1) || !c.tiene(x, y - 1)) continue;
      const a = (x + 30) % 3, b = (y + 30 + (Math.floor(x / 3) & 1)) % 3, t = pelo.indexOf(g.get(x, y));
      if (a === 0 && b === 0) pon(g, pelo, Math.min(4, t + 1), x, y);
      else if (a === 2 && b === 2) pon(g, pelo, 1, x, y);
    }
  }
  /* Bajo yelmos y capuchas asoma un mechón en la frente. */
  function peloBajoTocado(D, G, E) {
    if (D.peinado === "calvo" || D.peinado === "rapado" || D.sombrero === "lobo") return;
    const { g } = G;
    if (D.sombrero === "yelmo" || D.sombrero === "cuernos") return;
    pon(g, D.pelo, 2, E.ex - 2, E.ey - 2); pon(g, D.pelo, 3, E.ex - 1, E.ey - 3); pon(g, D.pelo, 2, E.ex, E.ey - 3); pon(g, D.pelo, 3, E.ex + 2, E.ey - 3); pon(g, D.pelo, 1, E.ex - 2, E.ey - 1);
  }

  /* ---------- Tocados ---------- */
  function tocado(D, G, E) {
    const { g, t, top: tTop, tx, S } = G;
    const { cx, cy, rx, ry, top, ex, ey } = E;
    const s = D.sombrero, tela = D.tela;
    const v = S.viento || 0;
    const MT = D.metal || R.hierro;
    if (s === "capucha" || s === "cofia") {
      const ram = s === "cofia" ? MT : D.capa || tela;
      const c = K().ell(cx - 0.6, cy - 0.5, rx + 1.5, ry + 1.3);
      c.rect(Math.round(tx - t.m), tTop - 2, Math.round(2 * t.m) + 1, 4);
      if (s === "capucha") c.poly([[cx - 6, top + 1.5], [cx - 1.5, top], [cx - 12 - v * 1.5, top + 6 + v * 0.8]]);
      c.quitarEll(cx + 4.5, cy + 2.5, 6, ry - 2.6);
      c.pintar(g, ram, { relieve: 4, separar: true });
      if (s === "cofia") {
        /* Malla en hileras de anillas: un hueco oscuro y un brillo alternos cada dos filas. */
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && g.rampa(x, y) === ram) {
          const t = ram.indexOf(g.get(x, y));
          if (y % 2 === 0 && (x + (y >> 1)) % 2 === 0 && t > 1) pon(g, ram, t - 1, x, y);
          else if (y % 2 && (x + (y >> 1)) % 3 === 0 && t >= 2 && t < 4) pon(g, ram, t + 1, x, y);
        }
      } else {
        /* Borde de la capucha más oscuro alrededor de la cara y una costura. */
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && g.rampa(x + 1, y) !== ram && g.rampa(x + 1, y) && !c.tiene(x + 1, y)) { pon(g, ram, 1, x, y); if (c.tiene(x - 1, y)) pon(g, ram, 3, x - 1, y); }
        for (let y = Math.round(top + 1); y < cy + 3; y++) { const x = Math.round(cx - 3 - (y - top) * 0.25); if (c.tiene(x, y) && (y & 1)) pon(g, ram, 1, x, y); }
      }
    } else if (s === "yelmo" || s === "cuernos") {
      const y = K().ell(cx, cy - 0.8, rx + 0.9, ry + 0.6);
      for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) if ((j >= ey - 1 && x > cx - 3.5) || j > cy + 4.5) y.off(x, j);
      y.rect(Math.round(cx - 3.5), ey - 1, 2, 4);
      y.pintar(g, MT, { relieve: 4 });
      for (let x = 0; x < W; x++) if (g.rampa(x, ey - 2) === MT) { pon(g, R.bronce, x % 2 ? 2 : 3, x, ey - 2); pon(g, R.bronce, 1, x, ey - 3); }
      for (let x = 0; x < W; x++) if (g.rampa(x, ey - 2) === R.bronce && x % 3 === 0) pon(g, R.bronce, 4, x, ey - 2);
      for (let j = Math.round(top); j < ey - 3; j++) if (g.rampa(Math.round(cx - 1), j) === MT) pon(g, MT, 4, Math.round(cx - 1), j);
      if (s === "yelmo") {
        const pl = K().curva(cx + 1.5, top - 1.5, cx - 4.5, top - 6, cx - 12 - v * 1.5, top + 4.5 + v * 0.3, 3.8, 2.2);
        pl.pintar(g, tela, { relieve: 2.5, separar: true });
        for (let y2 = 0; y2 < H; y2++) for (let x = 0; x < W; x++) if (pl.tiene(x, y2) && (x + y2 * 2) % 5 === 0) pon(g, tela, 1, x, y2);
      } else {
        K().curva(cx - 4.5, top + 3, cx - 9, top + 1.5, cx - 9, top - 6, 3.6, 1.4).pintar(g, R.hueso, { relieve: 1.5, separar: true });
        K().curva(cx + 4.5, top + 2.2, cx + 9, top, cx + 7.5, top - 6, 3.2, 1.4).pintar(g, R.hueso, { relieve: 1.5, max: 3, separar: true });
      }
    } else if (s === "sombrero") {
      const ram = D.clase === "explorador" ? R.madera : R.tela.marron;
      K().ell(cx + 0.8, top + 3.9, rx + 4.5, 2.1).pintar(g, ram, { relieve: 2.5, separar: true });
      K().ell(cx - 0.8, top + 0.9, 6.3, 3.9).pintar(g, ram, { relieve: 4, separar: true });
      for (let x = Math.round(cx - 6); x <= cx + 4.5; x++) for (const yy of [Math.round(top + 2.5), Math.round(top + 3.5)]) if (g.rampa(x, yy) === ram) pon(g, tela, yy === Math.round(top + 2.5) ? 3 : 1, x, yy);
    } else if (s === "puntiagudo") {
      K().ell(cx + 0.8, top + 3.9, rx + 4.5, 2.4).pintar(g, tela, { relieve: 2.5, separar: true });
      const cono = K().poly([[cx - 6.8, top + 3.8], [cx + 6.8, top + 3.8], [cx + 2.2, top - 3.8], [cx - 6 - v * 1.8, top - 11.5 + Math.max(0, v) * 0.8], [cx - 3, top - 3.8]]);
      cono.pintar(g, tela, { relieve: 4, separar: true });
      for (let x = 0; x < W; x++) for (const yy of [Math.round(top + 1.5), Math.round(top + 2.5)]) if (cono.tiene(x, yy)) pon(g, R.bronce, yy === Math.round(top + 1.5) ? (x % 2 ? 3 : 4) : 1, x, yy);
      const sx = Math.round(cx - 1), sy = Math.round(top - 3);
      pon(g, R.bronce, 4, sx, sy); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pon(g, R.bronce, 3, sx + a, sy + b);
    } else if (s === "emplumado") {
      K().ell(cx + 0.8, top + 3.6, rx + 3, 2.2).pintar(g, tela, { relieve: 2.5, separar: true });
      K().ell(cx - 0.8, top + 0.6, 6, 3.9).pintar(g, tela, { relieve: 4, separar: true });
      for (let x = Math.round(cx - 6); x <= cx + 4.5; x++) { const yy = Math.round(top + 3); if (g.rampa(x, yy) === tela) pon(g, R.tela.granate, 3, x, yy); }
      const pluma = tela === R.tela.granate ? R.tela.blanco : R.tela.granate;
      const pc = K().curva(cx - 3, top, cx - 9, top - 3 - v * 0.5, cx - 13.5 - v * 0.8, top - 7.5 + Math.max(0, v) * 1.6, 3.6, 1.2);
      pc.pintar(g, pluma, { relieve: 1.5, separar: true });
      for (let k = 0; k <= 10; k++) { const tt = k / 10, u = 1 - tt; const x = u * u * (cx - 3) + 2 * u * tt * (cx - 9) + tt * tt * (cx - 13.5 - v * 0.8), y = u * u * top + 2 * u * tt * (top - 3 - v * 0.5) + tt * tt * (top - 7.5 + Math.max(0, v) * 1.6); if (pc.tiene(Math.round(x), Math.round(y))) pon(g, pluma, 4, x, y); }
    } else if (s === "corona_flores") {
      const y0 = top + 3;
      let k = 0;
      for (let x = Math.round(cx - rx + 1.5); x <= cx + rx - 1.5; x += 3) {
        const y = Math.round(y0 + Math.abs(x - cx) * 0.15);
        const fl = FLORES[(k++) % FLORES.length];
        pon(g, R.hoja, 2, x + 2, y); pon(g, R.hoja, 3, x + 2, y - 1);
        pon(g, fl, 3, x, y); pon(g, fl, 4, x, y - 1); pon(g, fl, 2, x + 1, y); pon(g, fl, 3, x - 1, y); pon(g, fl, 3, x, y + 1); pon(g, R.bronce, 4, x, y);
      }
    } else if (s === "diadema") {
      for (let x = Math.round(cx - rx + 1.5); x <= cx + rx - 1.5; x++) { const y = Math.round(top + 3.7 + (x - cx) * 0.25); if (g.get(x, y)) { pon(g, R.bronce, x % 2 ? 3 : 4, x, y); if (g.get(x, y + 1)) pon(g, R.bronce, 1, x, y + 1); } }
      const gx = Math.round(cx + 4), gy = Math.round(top + 4.6);
      pon(g, R.mar, 4, gx, gy); pon(g, R.mar, 3, gx + 1, gy); pon(g, R.mar, 2, gx, gy + 1); pon(g, R.mar, 1, gx + 1, gy + 1);
    } else if (s === "corona") {
      const y0 = Math.round(top + 1.5);
      const c = K().rect(Math.round(cx - 6), y0, 12, 3);
      for (const x of [cx - 6, cx - 2.2, cx + 1.5, cx + 5]) c.on(Math.round(x), y0 - 1).on(Math.round(x), y0 - 2).on(Math.round(x), y0 - 3);
      c.pintar(g, R.bronce, { relieve: 2, separar: true });
      pon(g, R.sangre, 4, Math.round(cx), y0 + 1); pon(g, R.mar, 4, Math.round(cx - 4), y0 + 1); pon(g, R.mar, 4, Math.round(cx + 4), y0 + 1);
      for (const x of [cx - 6, cx - 2.2, cx + 1.5, cx + 5]) pon(g, R.bronce, 4, Math.round(x), y0 - 3);
    } else if (s === "panuelo") {
      const ram = tela === R.tela.granate ? R.tela.azul : R.tela.granate;
      const c = K().ell(cx - 0.5, cy - 1.8, rx + 0.9, ry - 0.9);
      for (let y = 0; y < H; y++) if (y > ey - 3) c.quitarRect(0, y, W, 1);
      c.pintar(g, ram, { relieve: 4, separar: true });
      const ph = (S.f || 0) % 2;
      K().poly([[cx - rx, cy - 3], [cx - rx - 6 - v * 1.4, cy - 1.5 - v * 0.6 + ph], [cx - rx - 4.5 - v, cy + 3 - v * 0.4]]).pintar(g, ram, { relieve: 1.5, separar: true });
      for (let x = 0; x < W; x++) if (c.tiene(x, Math.round(cy - 4)) && x % 3 === 0) pon(g, BLANCO_R, 3, x, Math.round(cy - 5));
    } else if (s === "lobo") {
      const c = K().ell(cx - 0.8, cy - 2.4, rx + 1.3, ry - 0.9);
      for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) if ((j >= ey - 1 && x > cx - 4.5) || j > cy + 4.5) c.off(x, j);
      c.rect(Math.round(cx - rx - 1.5), Math.round(cy - 1.5), 4, 8);
      c.pintar(g, LOBO, { relieve: 4, separar: true });
      for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) if (c.tiene(x, j) && !c.tiene(x, j + 1) && (x % 2 === 0)) pon(g, LOBO, 1, x, j);
      for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) if (c.tiene(x, j) && j % 2 === 0 && (x + j) % 5 === 0 && c.tiene(x, j + 1)) { pon(g, LOBO, 1, x, j); pon(g, LOBO, 3, x - 1, j - 1); }
      /* Orejas. */
      K().poly([[cx - 6.8, top + 2.2], [cx - 2.2, top + 0.8], [cx - 6, top - 5.2]]).pintar(g, LOBO, { relieve: 1.5, separar: true });
      K().poly([[cx - 0.8, top + 0.8], [cx + 3.8, top + 1.5], [cx + 0.8, top - 5.2]]).pintar(g, LOBO, { relieve: 1.5, max: 3, separar: true });
      pon(g, LOBO, 0, Math.round(cx - 4.5), Math.round(top - 1.5)); pon(g, LOBO, 0, Math.round(cx + 0.8), Math.round(top - 1.5)); pon(g, LOBO, 0, Math.round(cx + 0.8), Math.round(top - 0.5));
      /* Hocico sobre la frente con dientes, nariz y ojo. */
      const sy = ey - 3;
      K().ell(cx + 7.5, sy, 3.9, 2.1).pintar(g, LOBO, { relieve: 2, min: 2, separar: true });
      pon(g, NEGRO_R, 0, Math.round(cx + 11), sy - 1); pon(g, NEGRO_R, 1, Math.round(cx + 11), sy); pon(g, NEGRO_R, 1, Math.round(cx + 10), sy - 1);
      for (let x = Math.round(cx + 4); x <= cx + 10; x += 2) { pon(g, BLANCO_R, 3, x, sy + 2); pon(g, BLANCO_R, 2, x, sy + 3); }
      pon(g, FLORES[1], 3, Math.round(cx + 3), sy - 3); pon(g, NEGRO_R, 0, Math.round(cx + 4), sy - 3);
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
      const c1 = K().curva(cx + 1.5, top + 3, cx - 1.5, top - 4.5 * k, cx - 6 - 3 * k, top - 1.5 * k, 3.9, 1.3);
      c1.pintar(g, ram, { relieve: 1.5, separar: true });
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c1.tiene(x, y) && (x + y) % 3 === 0) pon(g, ram, 1, x, y);
      K().curva(cx + 6, top + 3.8, cx + 6, top - 3 * k, cx + 2.2, top - 3 * k, 3, 1.2).pintar(g, ram, { relieve: 1.5, max: 2, separar: true });
    }
    if (r === "draconido" && !tapaCuernos) {
      K().linea(cx - 3, top + 3, cx - 10.5, top - 1.5, 3).pintar(g, R.hueso, { relieve: 1.5, separar: true });
      K().linea(cx - 10.5, top - 1.5, cx - 12, top - 2.5, 1).pintar(g, R.hueso, { relieve: 1, separar: true });
      K().linea(cx, top + 1.5, cx - 4.5, top - 3, 2).pintar(g, R.hueso, { relieve: 1, separar: true });
      for (let y = Math.round(top + 6); y < cy + ry; y += 3) { pon(g, R.hueso, 3, Math.round(cx - rx), y); pon(g, R.hueso, 2, Math.round(cx - rx), y + 1); }
    }
  }

  /* ---------- Accesorios ---------- */
  function accesorioCara(D, G, E) {
    const { g } = G;
    const { ex, ey, fx, cx, top } = E;
    const a = D.accesorio;
    if (D.raza === "draconido" && a !== "parche" && a !== "cicatriz") return;
    if (a === "parche") {
      const px = D.raza === "draconido" ? Math.round(cx + 3) : ex, py = D.raza === "draconido" ? Math.round(E.cy - 1.5) : ey;
      trazo(g, NEGRO_R, 0, px - 1, py, Math.round(cx - 8), Math.round(top + 3));
      K().rect(px - 1, py - 1, 4, 5).off(px - 1, py + 3).off(px + 2, py + 3).off(px + 2, py - 1).pintar(g, NEGRO_R, { plano: 1 });
      pon(g, NEGRO_R, 3, px, py); pon(g, NEGRO_R, 2, px + 1, py); pon(g, NEGRO_R, 2, px, py + 1);
    } else if (a === "cicatriz") {
      const x0 = D.raza === "draconido" ? Math.round(cx + 1) : ex - 1;
      trazo(g, R.piel.roja, 4, x0, ey - 3, x0 + 3, ey + 5);
      pon(g, R.piel.roja, 3, x0, ey - 1); pon(g, R.piel.roja, 3, x0 + 2, ey + 1);
    } else if (a === "gafas") {
      for (let x = ex - 2; x <= ex + 2; x++) { pon(g, R.bronce, 3, x, ey - 1); pon(g, R.bronce, 2, x, ey + 4); }
      for (let y = ey; y <= ey + 3; y++) { pon(g, R.bronce, 2, ex - 2, y); pon(g, R.bronce, 3, ex + 2, y); pon(g, R.bronce, 2, fx - 1, y); }
      pon(g, R.bronce, 3, ex + 3, ey + 1); pon(g, R.bronce, 3, ex + 4, ey + 1); pon(g, R.bronce, 3, fx, ey - 1); pon(g, R.bronce, 3, fx + 1, ey - 1); pon(g, R.bronce, 2, fx, ey + 4);
      trazo(g, R.bronce, 2, ex - 3, ey + 1, ex - 5, ey + 1);
      pon(g, BLANCO_R, 4, ex + 1, ey);
    } else if (a === "pecas") {
      for (const [x, y] of [[ex - 2, ey + 5], [ex, ey + 5], [ex - 1, ey + 6], [ex + 1, ey + 6], [fx + 1, ey + 5], [fx, ey + 6]]) pon(g, D.piel, 1, x, y);
    } else if (a === "pintura") {
      const ram = D.tela === R.tela.azul ? R.sangre : R.tela.azul;
      for (const x of [ex - 2, ex - 1, ex, ex + 1, ex + 2, fx, fx + 1]) pon(g, ram, 3, x, ey + 5);
      for (const x of [ex - 1, ex, ex + 1, fx]) pon(g, ram, 2, x, ey + 6);
      pon(g, ram, 3, ex - 3, ey + 4);
    }
  }
  function bufanda(D, G, trasera) {
    const { g, top, tx, S } = G;
    const ram = [R.tela.granate, R.tela.terracota, R.tela.rosa, R.tela.purpura].includes(D.tela) ? R.tela.ocre : R.tela.granate;
    const v = S.viento || 0, ph = (S.f || 0) % 2;
    if (trasera) {
      const c = K().poly([[tx - 3, top - 1], [tx - 10 - v * 1.6, top + 1.5 - v * 1.2 + ph], [tx - 11 - v * 1.6, top + 4 - v * 1.2 + ph], [tx - 3, top + 3]]);
      c.pintar(g, ram, { relieve: 1.5, separar: true });
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.tiene(x, y) && x % 3 === 0) pon(g, ram, 1, x, y);
      return;
    }
    const c = K().rect(Math.round(tx - 4.5), top - 2, 12, 4).off(Math.round(tx - 4.5), top + 1).off(Math.round(tx + 7.5) - 1, top + 1);
    c.pintar(g, ram, { relieve: 2, separar: true });
    for (let x = Math.round(tx - 3); x <= tx + 6; x += 3) { pon(g, ram, 4, x, top - 2); pon(g, ram, 1, x, top + 1); }
  }

  /* ---------- Objetos a la espalda ---------- */
  function cola(D, G) {
    const { g, hip, hx, S } = G;
    const piel = D.piel;
    const sw = [0, 1, 1, 0, -1, -1][(S.f || 0) % 6] + (S.viento || 0) * 0.5;
    const a = [hx - 3, hip - 1.5], c = [hx - 13.5, hip + 4.5], b = [hx - 12 - sw, hip - 7.5 + sw];
    K().curva(a[0], a[1], c[0], c[1], b[0], b[1], 2.4, 1.6).pintar(g, piel, { relieve: 1.5, separar: true });
    K().poly([[b[0] - 2.2, b[1] + 0.8], [b[0] + 2.2, b[1] + 0.8], [b[0], b[1] - 3.8]]).ell(b[0], b[1], 1.3, 1.3).pintar(g, piel, { relieve: 1.5, min: 2 });
    pon(g, piel, 4, Math.round(b[0] - 0.5), Math.round(b[1] - 2));
  }
  function aljaba(D, G) {
    const { g, top, hip, tx } = G;
    K().linea(tx - 4.5, top - 3, tx - 1.5, hip - 1.5, 4).pintar(g, R.madera, { relieve: 1.5, max: 2 });
    for (let k = 0; k < 6; k++) pon(g, R.madera, 0, Math.round(tx - 3 + k * 0.5), Math.round(top + 1 + k * 1.6));
    for (const [x, y] of [[tx - 6, top - 4.5], [tx - 4.5, top - 6], [tx - 3, top - 4.5]]) { pon(g, BLANCO_R, 3, x, y); pon(g, R.tela.granate, 3, x, y - 1); pon(g, R.tela.granate, 4, x - 1, y - 1); pon(g, R.tela.granate, 2, x, y - 2); }
  }
  function laudEspalda(D, G) {
    const { g, top, hip, tx } = G;
    K().ell(tx - 6, hip - 1.5, 3.9, 4.5).pintar(g, R.madera, { relieve: 2.5 });
    K().linea(tx - 4.5, hip - 6, tx - 1.5, top - 7.5, 2).pintar(g, R.madera, { relieve: 1, max: 2 });
    pon(g, NEGRO_R, 0, Math.round(tx - 6), Math.round(hip - 1.5));
  }

  /* ---------- Armas ---------- */
  function arma(D, G, A, M, lejos) {
    const { g } = G;
    const tipo = A.segunda ? "daga" : D.arma;
    const at = eje(M, A.ang || 0);
    const P = (u, v = 0) => at(u, v).map(Math.round);
    const T = (ram, tono, u0, v0, u1, v1) => { const a = P(u0, v0), b = P(u1, v1); trazo(g, ram, tono, a[0], a[1], b[0], b[1]); };
    const bl = lejos ? 3 : 4;
    const metal = D.filo || R.plata, HI = D.filo || HI, BR = D.guarda || BR;
    const hoja = (u0, u1, ancho = 2) => { T(metal, 2, u0, 1, u1 - 1, 1); if (ancho > 2) T(metal, 3, u0, -1, u1 - 1, -1); T(metal, bl, u0, 0, u1, 0); pon(g, metal, 4, ...P(u1 + 1, 0)); };
    switch (tipo) {
      case "espada":
        T(R.madera, 2, -1, 0, -2.5, 0); pon(g, BR, 3, ...P(-3.4, 0));
        T(BR, 3, 1, -2.5, 1, 2.5); pon(g, BR, 4, ...P(1, -2.5));
        hoja(2, 12);
        break;
      case "daga":
        T(BR, 2, 0.8, -1.5, 0.8, 1.5);
        T(metal, bl, 1.8, 0, 6, 0); T(metal, 2, 1.8, 1, 5, 1);
        break;
      case "dagas":
        T(BR, 2, 0.8, -1.5, 0.8, 1.5); T(R.madera, 2, -1, 0, -1.6, 0);
        hoja(1.8, 6.5);
        break;
      case "estoque":
        T(R.madera, 2, -1, 0, -2.5, 0);
        K().ell(...at(1.2, 0), 1.9, 1.9).pintar(g, BR, { relieve: 1.5, min: 2 });
        T(metal, bl, 2.5, 0, 15, 0); pon(g, metal, 4, ...P(15.6, 0)); T(metal, 2, 3, 1, 8, 1);
        break;
      case "cimitarra":
        T(R.madera, 2, -1, 0, -2.5, 0);
        T(BR, 3, 1, -2.2, 1, 2.2);
        for (let u = 2; u <= 11; u++) { const v = -((u - 2) * (u - 2)) / 24; pon(g, metal, bl, ...P(u, v)); pon(g, metal, 3, ...P(u, v + 1)); if (u < 10) pon(g, metal, 2, ...P(u, v + 2)); }
        pon(g, metal, 4, ...P(12, -3.6));
        break;
      case "mandoble":
        T(R.madera, 2, -1, 0, -4.5, 0); pon(g, BR, 4, ...P(-5.2, 0));
        T(BR, 3, 1, -3, 1, 3); pon(g, BR, 4, ...P(1, -3)); pon(g, BR, 4, ...P(1, 3));
        hoja(2, 16, 3);
        break;
      case "hacha":
        K().linea(...at(-4.5, 0), ...at(11, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        K().poly([at(6.5, 0), at(6, 6.5), at(13, 7.8), at(13.2, -1.8), at(10.5, -0.7)]).pintar(g, metal, { relieve: 2.5, separar: true });
        for (let k = 0; k <= 8; k++) pon(g, metal, 4, ...P(12.4 + k * 0.02, -1 + k * 1.05));
        break;
      case "garrote":
        K().linea(...at(-3, 0), ...at(4.5, 0), 2).linea(...at(4.5, 0), ...at(10.5, 0), 3).ell(...at(11, 0), 2.4, 2.4).pintar(g, R.madera, { relieve: 2, separar: true });
        pon(g, HI, 4, ...P(9, -2.2)); pon(g, HI, 4, ...P(12, 2.2)); pon(g, HI, 4, ...P(7, 2)); pon(g, HI, 4, ...P(13, -1));
        break;
      case "martillo":
        K().linea(...at(-4.5, 0), ...at(9, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        K().poly([at(7.5, -3.3), at(12.6, -3.3), at(12.6, 3.9), at(7.5, 3.9)]).pintar(g, HI, { relieve: 2.5, separar: true });
        T(BR, 3, 8.2, -3, 8.2, 3.5);
        break;
      case "maza":
        K().linea(...at(-3, 0), ...at(6, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        K().ell(...at(8.4, 0), 3, 3).pintar(g, HI, { relieve: 2, min: 2, separar: true });
        for (const v of [-3.6, 3.6]) { pon(g, HI, 3, ...P(8.4, v)); pon(g, HI, 2, ...P(8.4, v * 1.25)); }
        pon(g, HI, 3, ...P(12, 0)); pon(g, HI, 4, ...P(7.6, -1));
        break;
      case "lanza":
        K().linea(...at(-9, 0), ...at(13, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        K().poly([at(13, -2), at(18, 0), at(13, 2)]).pintar(g, metal, { relieve: 1.5, min: 3, separar: true });
        pon(g, metal, 4, ...P(16, 0));
        pon(g, D.tela, 3, ...P(11.5, 1.5)); pon(g, D.tela, 2, ...P(10.5, 2.5)); pon(g, D.tela, 3, ...P(11, 2.5)); pon(g, D.tela, 1, ...P(9.5, 3.5));
        break;
      case "hoz":
        K().linea(...at(-6, 0), ...at(12, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        for (let k = 0; k <= 9; k++) { const q = k / 9; pon(g, metal, k === 9 ? 4 : bl, ...P(13 - 3.5 * q * q, q * 10)); pon(g, metal, 2, ...P(12 - 3.5 * q * q, q * 9.5)); }
        break;
      case "baston":
      case "baston_sol":
        K().linea(...at(-9, 0), ...at(16, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        for (let u = -8; u < 16; u += 4) pon(g, R.madera, 1, ...P(u, 0.5));
        if (tipo === "baston") {
          T(R.madera, 2, 16, -1.5, 18, -2); T(R.madera, 2, 16, 1.5, 18, 2);
          K().ell(...at(19.2, 0), 2.4, 2.4).pintar(g, LUZ.mago, { relieve: 1.5, min: 2 });
          pon(g, BLANCO_R, 4, ...P(19.8, -1)); pon(g, LUZ.mago, 4, ...P(19.2, -0.4));
        } else {
          K().ell(...at(18.9, 0), 2.7, 2.7).pintar(g, BR, { relieve: 1.5, min: 2, separar: true });
          for (let k = 0; k < 7; k++) { const a = rad(-90 + k * 30); pon(g, LUZ.clerigo, 3, ...P(18.9 + Math.cos(a + Math.PI / 2) * 4.4, Math.sin(a + Math.PI / 2) * 4.4)); }
          pon(g, LUZ.clerigo, 4, ...P(18.9, 0)); pon(g, LUZ.clerigo, 4, ...P(19.6, -0.8));
        }
        break;
      case "varita":
        T(R.madera, 2, -1.5, 0, 6, 0); T(R.madera, 3, -1.5, 1, 4, 1);
        pon(g, LUZ.mago, 4, ...P(7.5, 0)); pon(g, LUZ.mago, 3, ...P(7.5, 1)); pon(g, LUZ.mago, 3, ...P(7.5, -1)); pon(g, LUZ.mago, 3, ...P(8.5, 0));
        break;
      case "libro": {
        const b = P(0, 0);
        const tapa = D.clase === "brujo" ? R.sangre : D.tela;
        if (A.abierto) {
          K().rect(b[0] - 3, b[1] - 4, 7, 3).off(b[0] - 3, b[1] - 4).off(b[0] + 3, b[1] - 4).pintar(g, R.hueso, { relieve: 1, min: 3 });
          for (let x = b[0] - 2; x <= b[0] + 2; x++) if (x !== b[0]) pon(g, R.hueso, 1, x, b[1] - 3);
          pon(g, R.hueso, 1, b[0], b[1] - 4); pon(g, R.hueso, 1, b[0], b[1] - 3); pon(g, R.hueso, 1, b[0], b[1] - 2);
          for (let x = b[0] - 3; x <= b[0] + 3; x++) pon(g, tapa, 2, x, b[1] - 1);
        } else {
          K().rect(b[0] - 2, b[1] - 5, 6, 7).pintar(g, tapa, { relieve: 2, separar: true });
          for (let y = b[1] - 4; y <= b[1] + 1; y++) pon(g, R.hueso, 3, b[0] + 3, y);
          pon(g, BR, 4, b[0], b[1] - 2); pon(g, BR, 3, b[0] + 1, b[1] - 2); pon(g, BR, 2, b[0], b[1] - 1);
        }
        break;
      }
      case "orbe":
        break; /* el orbe flota sobre la palma: se pinta aparte */
      case "arco": {
        const tira = A.tira || 0;
        const ad = at;
        /* u a lo largo del arco (hacia arriba con ang -90), v hacia delante. */
        const pts = [];
        for (let k = -9; k <= 9; k++) pts.push([k, 4 - (k * k) / 20]);
        const ta = ad(-9, 0).map(Math.round), tb = ad(9, 0).map(Math.round), tm = ad(0, tira).map(Math.round);
        const cuerda = tira === 1 ? 4 : 2;
        trazo(g, BLANCO_R, cuerda, ta[0], ta[1], tm[0], tm[1]); trazo(g, BLANCO_R, cuerda, tm[0], tm[1], tb[0], tb[1]);
        for (let i = 0; i < pts.length - 1; i++) { const a = ad(pts[i][0], pts[i][1]).map(Math.round), b = ad(pts[i + 1][0], pts[i + 1][1]).map(Math.round); trazo(g, R.madera, Math.abs(pts[i][0]) > 6 ? 2 : 3, a[0], a[1], b[0], b[1]); }
        for (const k of [-1, 0, 1]) pon(g, R.tela.granate, 3, ...ad(k, 4).map(Math.round));
        pon(g, R.madera, 4, ...ad(-7, 1.8).map(Math.round)); pon(g, R.madera, 4, ...ad(7, 1.8).map(Math.round));
        if (A.flecha) {
          const f0 = ad(0, tira).map(Math.round), largo = 13 - tira * 0.2;
          trazo(g, R.madera, 3, f0[0], f0[1], f0[0] + Math.round(largo), f0[1]);
          pon(g, metal, 4, f0[0] + Math.round(largo) + 1, f0[1]); pon(g, metal, 3, f0[0] + Math.round(largo), f0[1] - 1); pon(g, metal, 3, f0[0] + Math.round(largo), f0[1] + 1);
          pon(g, R.tela.granate, 3, f0[0] + 1, f0[1] - 1); pon(g, R.tela.granate, 3, f0[0] + 1, f0[1] + 1); pon(g, R.tela.granate, 4, f0[0] + 2, f0[1] - 1);
        }
        break;
      }
      case "ballesta":
        K().linea(...at(-3, 0), ...at(9, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        T(R.madera, 2, -3, 1.5, 2, 1.5);
        T(HI, 3, 7.5, -4.5, 7.5, 4.5); pon(g, HI, 4, ...P(7.5, -4.5)); pon(g, HI, 4, ...P(7.5, 4.5)); T(HI, 2, 7, -3, 7, 3);
        T(BLANCO_R, 1, 7.5, -4.5, 4, 0); T(BLANCO_R, 1, 7.5, 4.5, 4, 0);
        pon(g, HI, 4, ...P(9.6, 0));
        break;
      case "laud": {
        const c = at(0, 0);
        K().linea(...at(1.5, 0), ...at(10.5, 0), 2).pintar(g, R.madera, { relieve: 1, max: 2, separar: true });
        K().ell(c[0], c[1], 4.2, 3.9).pintar(g, R.madera, { relieve: 2.5, min: 2, separar: true });
        K().ell(c[0] + 0.5, c[1] - 0.5, 1, 1).pintar(g, NEGRO_R, { plano: 0 });
        K().rect(...P(11, -1), 3, 3).pintar(g, R.madera, { plano: 1 });
        for (let u = 1; u < 11; u++) pon(g, R.hueso, 2 + (u & 1), ...P(u, 0));
        pon(g, BR, 4, ...P(-2.5, 0)); pon(g, BR, 3, ...P(-2.5, 1));
        break;
      }
      case "flauta":
        K().linea(...at(-1.5, 0), ...at(9, 0), 2).pintar(g, R.madera, { relieve: 1, max: 3 });
        for (let u = 2; u <= 8; u += 2) pon(g, NEGRO_R, 1, ...P(u, 0));
        pon(g, BR, 4, ...P(-1.5, 0)); pon(g, BR, 4, ...P(9.5, 0));
        break;
      default:
        break;
    }
    /* Las armas buenas brillan: un destello en la punta (y chispas del elemento en las legendarias). */
    const e = D.eq || {};
    if (e.nivel >= 3 && !lejos && !A.segunda && LARGO[tipo]) {
      const pt = P(LARGO[tipo] + 1, 0);
      pon(g, BLANCO_R, 4, pt[0], pt[1]);
      if (e.nivel >= 4 || e.elem) { const ch = e.elem ? ELEM[e.elem] : ORO_ARM; pon(g, ch, 4, pt[0] + 1, pt[1] - 1); pon(g, ch, 3, pt[0] - 1, pt[1] + 1); }
    }
  }
  function orbe(D, G, m, S) {
    const { g } = G;
    const bob = [0, 1, 0, -1][(S.f || 0) % 4] * (S.nombre === "normal" ? 0.5 : 0);
    const x = m[0] + 2, y = m[1] - 4 + bob;
    K().ell(x, y, 2.7, 2.7).pintar(g, LUZ.brujo, { relieve: 2, min: 1 });
    pon(g, BLANCO_R, 4, Math.round(x - 1), Math.round(y - 1)); pon(g, LUZ.brujo, 4, Math.round(x - 1), Math.round(y)); pon(g, LUZ.brujo, 4, Math.round(x), Math.round(y - 1));
    const sw = (S.f || 0) % 2;
    pon(g, LUZ.brujo, 1, Math.round(x + 1 - sw), Math.round(y + 1)); pon(g, LUZ.brujo, 1, Math.round(x - sw), Math.round(y + 2));
  }

  /* ---------- Efectos (después del contorno) ---------- */
  function efecto(D, G, e, A) {
    const { g, shN, mN, mF, S } = G;
    const libre = (x, y) => !g.get(x, y);
    const punta = () => {
      if (!A) return [mN[0] + 2, mN[1] - 2];
      const M = A.mano === "F" ? mF : mN;
      return eje(M, A.ang || 0)(LARGO[D.arma] || 6, 0);
    };
    if (e.tipo === "estela") {
      /* Arco que barre el arma: centrado en el hombro, del radio de brazo más hoja. */
      const largo = LARGO[D.arma] || 10;
      const c = [shN[0] + 1, shN[1] - 1];
      const r = Math.hypot(mN[0] - c[0], mN[1] - c[1]) + largo * 0.92;
      const banda = e.debil ? 2 : 5;
      for (let a = e.a0; a <= e.a1; a += 2) {
        const k = (a - e.a0) / Math.max(1, e.a1 - e.a0);
        for (let dr = 0; dr < banda; dr++) {
          const rr = r + 0.5 - dr * (e.debil ? 1 : 0.9 + (1 - k) * 0.4);
          const x = Math.round(c[0] + Math.cos(rad(a)) * rr), y = Math.round(c[1] + Math.sin(rad(a)) * rr);
          if (!libre(x, y) || x < 1 || x > W - 2 || y < 1) continue;
          /* Tono: claro en el filo (dr pequeño) y cerca del arma (k alto); el principio se deshace con tramado. */
          let tono = e.debil ? 1 + (dr === 0 ? 1 : 0) : Math.round(1 + k * 3 - dr * 0.75);
          if (tono < 1) continue;
          if (e.debil && umbral(x, y) > 0.55) continue;
          if (!e.debil && k < 0.4 && umbral(x, y) > k * 2.4) continue;
          pon(g, ESTELA, Math.min(4, tono), x, y);
        }
      }
    } else if (e.tipo === "impacto") {
      /* Destello en estrella en la punta del arma. */
      const [px, py] = punta().map(Math.round);
      const L = [[0, 0, 4], [1, 0, 4], [-1, 0, 4], [0, 1, 4], [0, -1, 4], [2, 0, 3], [-2, 0, 3], [0, 2, 3], [0, -2, 3], [3, 0, 2], [-3, 0, 2], [0, 3, 2], [0, -3, 2], [2, 2, 2], [-2, -2, 2], [2, -2, 2], [-2, 2, 2], [4, 0, 1], [0, -4, 1], [0, 4, 1], [-4, 0, 1]];
      for (const [a, b, t] of L) { const x = px + a, y = py + b; if (x > 0 && x < W - 1 && y > 0 && (libre(x, y) || t >= 4)) pon(g, ESTELA, t, x, y); }
    } else if (e.tipo === "rayas") {
      const y0 = Math.round(mN[1]);
      const L = e.debil ? [[0, -12, -8]] : [[-4, -14, -8], [0, -18, -9], [4, -12, -7], [-2, -9, -6]];
      for (const [dy, x0, x1] of L) for (let x = G.hx + x0; x <= G.hx + x1; x++) if (libre(x, y0 + dy) && (x + dy) % 4 !== 0) pon(g, ESTELA, x > G.hx + x1 - 2 ? 3 : 2, x, y0 + dy);
    } else if (e.tipo === "flecha") {
      /* La flecha ya ha salido: se ve lejos, con su estela. */
      const y = Math.round(mF[1]), x0 = Math.round(mF[0] + 6);
      const x1 = Math.min(W - 2, x0 + 11);
      for (let x = x0; x < x1 - 1; x++) pon(g, R.madera, 3, x, y);
      pon(g, R.plata, 4, x1, y); pon(g, R.plata, 4, x1 - 1, y); pon(g, R.plata, 3, x1 - 1, y - 1); pon(g, R.plata, 3, x1 - 1, y + 1);
      pon(g, R.tela.granate, 3, x0, y - 1); pon(g, R.tela.granate, 3, x0, y + 1); pon(g, R.tela.granate, 4, x0 + 1, y - 1);
      for (const [dy, a, b] of [[-2, -10, -1], [2, -7, 0], [0, -14, -3]]) for (let x = x0 + a; x <= x0 + b; x++) if (libre(x, y + dy) && (x + dy) % 3 !== 0) pon(g, ESTELA, dy === 0 ? 3 : 2, x, y + dy);
    } else if (e.tipo === "virote") {
      const at = eje(mN, A ? A.ang : 0);
      const p0 = at(11, 0).map(Math.round), p1 = at(21, 0).map(Math.round);
      trazo(g, R.hierro, 3, p0[0], p0[1], p1[0], p1[1]); pon(g, R.plata, 4, p1[0], p1[1]);
      for (let u = 4; u < 10; u++) for (const v of [-3, 3]) { const p = at(u, v).map(Math.round); if (libre(p[0], p[1]) && (u & 1)) pon(g, ESTELA, 2, p[0], p[1]); }
      for (const [a, b] of [[8, -1], [8, 1], [7, 0]]) { const p = at(a, b).map(Math.round); if (libre(p[0], p[1])) pon(g, R.fuego, 4, p[0], p[1]); }
    } else if (e.tipo === "luz") {
      const ram = LUZ[D.clase] || LUZ.guerrero;
      let p = e.mano === "F" ? mF : mN;
      if (A && ["baston", "baston_sol", "lanza", "varita", "espada", "hacha", "martillo", "maza", "mandoble", "hoz", "estoque", "cimitarra", "garrote", "dagas"].includes(D.arma)) {
        p = eje(mN, A.ang || 0)((LARGO[D.arma] || 8) - (D.arma === "baston" || D.arma === "baston_sol" ? 0 : 1), 0);
      } else if (D.arma === "orbe") p = [mN[0] + 2, mN[1] - 4];
      else if (D.arma === "libro" && A && A.mano === "F") p = [mF[0], mF[1] - 6];
      else p = [p[0] + 1.5, p[1] - 1.5];
      const nivel = e.nivel || 0;
      const r = [4, 5.5, 7.2][nivel] - (e.apaga ? 1 : 0);
      const [px, py] = p;
      for (let y = Math.floor(py - r - 1); y <= py + r + 1; y++) for (let x = Math.floor(px - r - 1); x <= px + r + 1; x++) {
        const d = Math.hypot(x - px, y - py) / r;
        if (d > 1 || x < 1 || x > W - 2 || y < 1) continue;
        const v = (1 - d) * (e.apaga ? 3.4 : 4.4);
        const tono = Math.min(4, Math.floor(v + umbral(x, y) * 0.9));
        if (tono < 1) continue;
        if (!libre(x, y) && tono < 3) continue;
        pon(g, ram, tono, x, y);
      }
      /* Anillo de chispas que gira un poco en cada cuadro. */
      const n = nivel === 2 ? 6 : nivel === 1 ? 4 : 2, giro = ((e.f || 0) * 25) * Math.PI / 180;
      for (let k = 0; k < n; k++) {
        const a = giro + (k / n) * Math.PI * 2, rr = r + 2 + (k & 1) * 1.5;
        chispa(g, ram, Math.round(px + Math.cos(a) * rr), Math.round(py + Math.sin(a) * rr), nivel === 2 && (k & 1) === 0);
      }
    } else if (e.tipo === "runas") {
      /* Círculo mágico a los pies que se abre al conjurar. */
      const ram = LUZ[D.clase] || LUZ.guerrero;
      const cx = G.hx + 1, cy = SUELO + 1, rx = [0, 7, 10, 9][e.f || 0], ry = rx * 0.25;
      if (rx) for (let a = 0; a < 360; a += 6) {
        const x = Math.round(cx + Math.cos(rad(a + (e.f || 0) * 12)) * rx), y = Math.round(cy + Math.sin(rad(a)) * ry);
        if (y >= SUELO - 2 && y <= SUELO + 1 && libre(x, y) && ((a / 6) % 3 !== 0)) pon(g, ram, a < 180 ? 3 : 2, x, y);
      }
    } else if (e.tipo === "notas") {
      const ram = LUZ.bardo;
      const base = [mN[0] + 5, mN[1] - 9];
      const notas = [[[1, 2], [9, -3]], [[0, 0], [8, -5], [4, -12]], [[2, -3], [10, -8], [5, -15]], [[3, -1], [11, -10]]][(e.f || 0) % 4];
      for (const [a, b] of notas) nota(g, ram, Math.round(base[0] + a), Math.round(base[1] + b));
      if (e.onda) for (let k = 0; k < 3; k++) for (let a = -40; a <= 40; a += 10) { const rr = 5 + k * 3, x = Math.round(mN[0] + 3 + Math.cos(rad(a)) * rr), y = Math.round(mN[1] - 1 + Math.sin(rad(a)) * rr); if (libre(x, y) && x < W - 1) pon(g, ram, 3 - k, x, y); }
    } else if (e.tipo === "golpe") {
      const x = G.tx + 10, y = G.top - 4;
      for (const [a, b, t] of [[0, 0, 4], [1, 1, 4], [2, 2, 3], [-1, 1, 3], [0, 2, 3], [3, 0, 3], [4, -1, 2], [-1, 3, 2], [3, 3, 2], [1, -2, 2], [-2, -1, 2], [1, 4, 1], [5, 1, 1]]) if (libre(x + a, y + b) && x + a < W - 1) pon(g, R.fuego, t, x + a, y + b);
      chispa(g, BLANCO_R, Math.min(W - 3, x + 6), y + 6, true);
    } else if (e.tipo === "estrellas") {
      const cx = G.cab[0] - 1, cy = G.cab[1] - G.t.ry - 2;
      for (const [a, b] of [[-6, 0], [5, -2], [0, -3]]) chispa(g, LUZ.clerigo, Math.round(cx + a), Math.round(cy + b), false);
    } else if (e.tipo === "brillo") {
      const ram = LUZ.clerigo;
      const p = A ? eje(mN, A.ang || -90)(Math.min(14, LARGO[D.arma] || 8), 0) : [mN[0], mN[1] - 4];
      chispa(g, ram, Math.round(p[0]) + (e.f ? 3 : -3), Math.round(p[1]) - 2, true);
      chispa(g, ram, Math.round(p[0]) + (e.f ? -4 : 5), Math.round(p[1]) + 4, false);
      chispa(g, ram, Math.round(p[0]) + (e.f ? 6 : -6), Math.round(p[1]) + 9, false);
    } else if (e.tipo === "bloqueo") {
      const x = Math.round(mF[0] + 5), y = Math.round(mF[1] - 2);
      for (let k = -4; k <= 4; k++) if (libre(x + Math.round(Math.abs(k) * 0.4), y + k)) pon(g, ESTELA, 4 - Math.min(3, Math.abs(k)), x + Math.round(Math.abs(k) * 0.4), y + k);
      chispa(g, BLANCO_R, x + 2, y - 5, false);
    }
  }
  function chispa(g, ram, x, y, grande) {
    const libre = (a, b) => !g.get(a, b) && a > 0 && a < W - 1 && b > 0;
    if (libre(x, y)) pon(g, ram, 4, x, y);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (libre(x + a, y + b)) pon(g, ram, 3, x + a, y + b);
    if (grande) for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (libre(x + a, y + b)) pon(g, ram, 2, x + a, y + b);
  }
  function nota(g, ram, x, y) {
    for (const [a, b, t] of [[0, 3, 3], [1, 3, 3], [0, 4, 2], [1, 4, 2], [-1, 4, 2], [2, 3, 1], [1, 2, 4], [1, 1, 4], [1, 0, 4], [1, -1, 4], [2, -1, 3], [3, 0, 3]]) if (!g.get(x + a, y + b) && x + a > 0 && x + a < W - 1 && y + b > 0) pon(g, ram, t, x + a, y + b);
  }

  /* ================= API ================= */
  function preparar(look) {
    const D = normalizar(look);
    if (["normal", "esbelto", "fornido", "bajo", "ancho"].includes(look.cuerpo)) D.cuerpo = look.cuerpo;
    D.t = medidas(D.cuerpo);
    const e = D.eq || {};
    D.metal = e.armadura >= 4 ? (e.estilo === "dragon" ? DRAGON : e.estilo === "astral" ? ASTRAL : ORO_ARM)
      : e.armadura === 3 ? MITHRIL : e.estilo === "elfico" ? ELFICA : e.estilo === "espinas" ? ESPINO : R.hierro;
    D.filo = e.elem ? ELEM[e.elem] : e.nivel >= 4 ? ORO_ARM : e.nivel === 3 ? MITHRIL : e.nivel === 1 ? R.hierro : R.plata;
    D.guarda = e.nivel === 1 ? R.madera : e.nivel >= 3 ? ORO_ARM : R.bronce;
    D.ro = ropa(D);
    if (D.ro.tunica && e.armadura >= 2) { D.ribete = e.armadura >= 3 ? ORO_ARM : R.plata; if (e.armadura >= 4 && e.estilo === "astral") { D.ro.torso = ASTRAL; D.ro.manga = ASTRAL; } }
    D.hombreras = !D.ro.tunica && !["guerrero", "clerigo"].includes(D.clase) && e.armadura >= 2;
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
      const Gg = { g, S, shN: [0, 0], shF: [0, 0], mN: [W - 18, SUELO - 1], mF: [0, 0] };
      arma(D, Gg, { ang: D.arma === "arco" ? 0 : -8, mano: "N" }, [W - 18, D.arma === "arco" ? SUELO - 3 : SUELO - 1], true);
      if (D.arma === "orbe") orbe(D, Gg, [W - 12, SUELO + 1], S);
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = up.get(x, y);
      if (!c) continue;
      g.set(ox + (y - y0), oy + (x1 - x), c, up.rampa(x, y));
    }
    recortar(g);
    aplanar(g);
    if (!sinContorno) contornear(g);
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
  /* Cuadro que mejor resume cada pose cuando se pide una imagen fija. */
  const CLAVE = { ataque: 2, conjuro: 2, victoria: 2, andar: 0, normal: 0, herido: 0, caido: 0, defensa: 0 };
  function componer(look = {}) {
    const p = frames[look.pose] ? look.pose : "normal";
    const f = Number.isFinite(look.frame) ? look.frame : CLAVE[p];
    return pose(look, p, f);
  }

  window.HEROES_CHIBI = { W, H, SUELO, ESCALA, componer, pose, frames, POSES, CLAVE, OPCIONES, NOMBRES, RAMPAS: R, RAZAS, TELA_CLASE, ARMAS_CLASE, SOMBRERO_CLASE, normalizar };
})();
