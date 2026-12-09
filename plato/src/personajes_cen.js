/* Dados y Mazmorras · personajes que andan por los mapas en vista cenital, al estilo de los Dragon Quest de
   Super Nintendo (diseños de Toriyama): píxel gordo, contorno negro grueso alrededor de toda la figura, cabeza
   grande y redonda (casi la mitad del cuerpo), sombreado plano de 2-3 tonos (sombra a la derecha y abajo, brillo
   arriba a la izquierda), colores primarios saturados y siluetas que se leen de un vistazo (pelo de pincho, capas,
   yelmos redondos, sombreros de mago puntiagudos). Andan con el clásico «paso arrastrado» de dos cuadros.
   window.PJ_CEN = { W, H, ESCALA, PIE, heroe, pnj, tipoDe, TIPOS_PNJ, frames, sombra }
   · Rejilla de W×H = 24×32 a ESCALA 1: cada píxel del sprite es un píxel lógico del escenario (en el búfer a
     SS = 2, un bloque de 2×2 físicos), así que la huella en el mapa es la misma de 24×32 de siempre. La suela está
     en la fila PIE (30): dibuja con y = pie − PIE·ESCALA.
   · heroe(look, dir, frame, pose) → Rejilla 24×32. dir: "abajo" | "arriba" | "izquierda" | "derecha".
       pose "andar" (por defecto): frame 0..3 (paso izquierdo, derecho, izquierdo, derecho).
       pose "quieto": frame 0..1 (los personajes de Dragon Quest siguen arrastrando los pies aunque no anden).
       Cualquier entero vale (módulo). Acepta el mismo look que HEROES_CHIBI (raza, clase, piel, pelo, tela, ojos,
       peinado, barba, sombrero, capa, accesorio, arma, cuerpo) más el equipo visible (eqArma, eqNivel, eqElem,
       eqArmadura, eqEstilo: ver lookDe en juego.js); lo que falte toma el valor de la raza o la clase con
       HEROES_CHIBI.normalizar.
   · pnj(tipo, dir, frame, semilla, opts) → Rejilla 24×32 de un vecino del lugar (TIPOS_PNJ). semilla cambia sus
       colores de forma determinista; opts.pose como en heroe; opts.espectral lo pinta translúcido (fantasmas).
   · tipoDe(clave, nombre) → tipo de TIPOS_PNJ para una clave de PNJ (tabernero, forastero, fantasma...) y, si se
       da, el nombre o título de la escena ("La tabernera", "El juglar sin laúd"...).
   · frames = { andar: 4, quieto: 2 }.
   · sombra(ancho) → lienzo con la sombra elíptica (a ESCALA, como el sprite).
   Todo es determinista: nada de Math.random. */
(() => {
  "use strict";
  const { Rejilla, Capa, RAMPAS: R0 } = PX;
  const W = 24, H = 32, ESCALA = 1, PIE = 30;
  const frames = { andar: 4, quieto: 2 };
  const CHIBI = () => (typeof HEROES_CHIBI !== "undefined" && HEROES_CHIBI) || null;
  const RAMP = () => (CHIBI() && CHIBI().RAMPAS) || R0;

  /* ================= Rampas propias (saturadas, de 16 bits clásico) ================= */
  const OUT = "#100810", OJOS = "#100810", BLANCO = "#fffaf0";
  const ACERO = ["#1d2132", "#46506e", "#7a88aa", "#b4c2dc", "#f2f6ff"];
  const MITHRIL = ["#10223e", "#2e5a8e", "#5c9ad6", "#a6dcff", "#ffffff"];
  const ORO_ARM = ["#4a2004", "#9a5a08", "#dc9a14", "#ffd23e", "#fff6b4"];
  const DRAGON = ["#30060e", "#741422", "#c42c2a", "#f86a3a", "#ffd08a"];
  const ASTRAL = ["#120a3a", "#2c1e7a", "#5040c0", "#8a7cf0", "#e0d8ff"];
  const ELFICA = ["#0a2a1e", "#1e5a3a", "#3a9a5a", "#86d68a", "#eaffd8"];
  const ESPINO = ["#120e16", "#2e2834", "#58505e", "#8a8090", "#c8bece"];
  const CUERO = ["#2a1410", "#5a2e18", "#8e4e26", "#c27a3a", "#eeac6a"];
  const ORO = ["#4a2806", "#9a6010", "#d89a1e", "#ffd040", "#fff4a8"];
  const CUERNO = ["#1a1014", "#3a2630", "#644c58", "#927a84", "#c4b0b6"];
  const HUESO = ["#5a4c40", "#9a866e", "#d2bc9a", "#f2e4c8", "#fffcf0"];
  const LOBO = ["#25242a", "#4e4c56", "#7c7a86", "#b4b2bc", "#eeecf2"];
  const NEGRO_R = ["#0c0a10", "#1e1a26", "#342c40", "#4e4460", "#70668a"];
  const BLANCO_R = ["#6a6058", "#a89a88", "#dccfb8", "#f6eedc", "#ffffff"];
  const PAJA = ["#5a3a10", "#9a7020", "#d0a840", "#f4d468", "#fff4b0"];
  const HOJA = ["#0e2a12", "#1c5a1c", "#2e8a2a", "#5cbc3c", "#a8ec68"];
  const FLOR = ["#7a1030", "#c0204a", "#f45a7a", "#ff9cb4", "#ffe4ec"];
  const MAGIA = ["#2a0a3e", "#6018a0", "#a040e8", "#d890ff", "#fbeaff"];
  const LUZAZUL = ["#0e2a5a", "#2a5cb0", "#4e9aee", "#9ad4ff", "#f0fbff"];
  const ESPECTRO = ["#1c2c50", "#3a5a8e", "#6a9acc", "#a8d6f4", "#eafcff"];
  /* Filos según el elemento del arma equipada (fuego, hielo...). */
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

  /* ================= Utilidades ================= */
  const K = () => new Capa(W, H);
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  function hash(x, y, s = 0) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

  /* ================= Dibujo al estilo Dragon Quest ================= */
  /* Medidas por complexión: fila de arriba de la cabeza (hy), media anchura del torso (tw) y filas del torso.
     La cabeza mide siempre 14×12; el torso empieza justo debajo (by = hy + 12); las piernas llegan a la fila 28 y
     las botas ocupan la 29 y la 30 (PIE). */
  const CUERPOS = {
    normal: { hy: 6, tw: 5, torso: 6 },
    esbelto: { hy: 6, tw: 4, torso: 6 },
    fornido: { hy: 6, tw: 6, torso: 6 },
    bajo: { hy: 9, tw: 5, torso: 5 },
    ancho: { hy: 9, tw: 6, torso: 5 },
    nino: { hy: 11, tw: 4, torso: 4 }
  };
  const HX = 5; /* columna izquierda de la cabeza (14 de ancho: 5..18, centro entre la 11 y la 12) */

  const ponC = (g, ram, t, x, y) => { if (typeof ram === "string") g.set(x, y, ram, null); else if (ram) g.set(x, y, ram[lim(t, 0, ram.length - 1)], ram); };
  /* Pinta una máscara con sombreado plano de Dragon Quest: tono base, una fila/columna de sombra en el borde de
     la derecha y de abajo, y (si se pide) brillo en la esquina de arriba a la izquierda. */
  function parte(g, c, ram, o = {}) {
    const b = o.b !== undefined ? o.b : 3, s = o.s !== undefined ? o.s : 2, l = o.l !== undefined ? o.l : 4;
    const pts = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!c.tiene(x, y)) continue;
      let t = b;
      const der = !c.tiene(x + 1, y), aba = !c.tiene(x, y + 1), izq = !c.tiene(x - 1, y), arr = !c.tiene(x, y - 1);
      if ((o.der !== false && der) || (o.abajo !== false && aba)) t = s;
      else if (o.luz && izq && arr) t = l;
      else if (o.luzIzq && izq) t = l;
      pts.push(x, y, t);
    }
    if (o.sep) separar(g, c);
    for (let i = 0; i < pts.length; i += 3) ponC(g, ram, pts[i + 2], pts[i], pts[i + 1]);
  }
  /* Línea interior: lo ya pintado que toca la máscara por fuera se oscurece a su tono más hondo, como las líneas
     negras que separan brazos, cabeza y escudo del cuerpo en los sprites de Dragon Quest. */
  function separar(g, c) {
    const pts = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (c.tiene(x, y) || !g.get(x, y)) continue;
      if (c.tiene(x + 1, y) || c.tiene(x - 1, y) || c.tiene(x, y + 1) || c.tiene(x, y - 1)) pts.push(x, y);
    }
    for (let i = 0; i < pts.length; i += 2) {
      const r = g.rampa(pts[i], pts[i + 1]);
      g.set(pts[i], pts[i + 1], r && r[0] && r[0][0] === "#" ? mezclaOsc(r[0]) : OUT, r);
    }
  }
  const cacheOsc = new Map();
  function mezclaOsc(c) {
    let o = cacheOsc.get(c);
    if (!o) { const a = hex(c), b = hex(OUT); o = "#" + a.map((v, i) => Math.round(v + (b[i] - v) * 0.45).toString(16).padStart(2, "0")).join(""); cacheOsc.set(c, o); }
    return o;
  }
  /* Dibujo a mano con letras: ley = { letra: [rampa, tono] | "#color" | null (borra) }. */
  function ascii(g, as, ox, oy, ley, espejo = false) {
    if (!as) return;
    if (Array.isArray(as) && as.length && typeof as[0] !== "string") { for (const a of as) ascii(g, a, ox, oy, ley, espejo); return; }
    const { dx = 0, dy = 0, f } = Array.isArray(as) ? { f: as } : as;
    f.forEach((fila, j) => {
      for (let i = 0; i < fila.length; i++) {
        const ch = fila[i];
        if (ch === "." || ch === " ") continue;
        const v = ley[ch];
        if (v === undefined) continue;
        const x = espejo ? ox + 13 - dx - i : ox + dx + i, y = oy + dy + j;
        if (v === null) g.quitar(x, y);
        else if (typeof v === "string") g.set(x, y, v, null);
        else ponC(g, v[0], v[1], x, y);
      }
    });
  }
  /* Igual, pero antes marca una línea honda alrededor sobre lo que ya hay debajo. */
  function asciiSep(g, as, ox, oy, l, espejo = false) {
    const tmp = new Rejilla(W, H);
    ascii(tmp, as, ox, oy, l, espejo);
    const c = K();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tmp.get(x, y)) c.on(x, y);
    separar(g, c);
    ascii(g, as, ox, oy, l, espejo);
  }
  /* Espejo respecto al eje de la cabeza (columna 6,5 de la cabeza): x' = 13 − x. */
  const A = (dx, dy, f) => ({ dx, dy, f });
  const mascara = (as, ox, oy) => { const c = K(); (as.f || as).forEach((fila, j) => { for (let i = 0; i < fila.length; i++) if (fila[i] !== "." && fila[i] !== " ") c.on(ox + (as.dx || 0) + i, oy + (as.dy || 0) + j); }); return c; };

  /* ---------- Cabeza ---------- */
  const CABEZA = A(0, 0, [
    "....XXXXXX....",
    "..XXXXXXXXXX..",
    ".XXXXXXXXXXXX.",
    ".XXXXXXXXXXXX.",
    "XXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXX",
    ".XXXXXXXXXXXX.",
    ".XXXXXXXXXXXX.",
    "..XXXXXXXXXX.."
  ]);

  /* ---------- Peinados: F (de frente), B (de espaldas), S (de lado, mirando a la derecha) ----------
     H pelo, h sombra, L brillo, d hondo, B cinta. Coordenadas desde la esquina de la cabeza. */
  const CORTO = {
    F: A(0, 0, [
      "....HHHHHH....",
      "..HHLLHHHHHH..",
      ".HHLLHHHHHHHh.",
      ".HLHHHHHHHHHh.",
      "HHHHHHHHHHHHhh",
      "HHHHHHHHHHHHhh",
      "HHh.HHh.hHh.hh",
      "Hh..........hh",
      "h............h"]),
    B: A(0, 0, [
      "....HHHHHH....",
      "..HHLLHHHHHH..",
      ".HHLLHHHHHHHh.",
      ".HLHHHHHHHHHh.",
      "HHHHHHHHHHHHhh",
      "HHHHHHHHHHHHhh",
      "HHHHHHHHHHHHhh",
      "HHHHHHHHHHHhhh",
      "hHHHHHHHHHHhhh",
      ".hHHHHHHHHhhh.",
      ".hh.hhh.hhh.h."]),
    S: A(0, 0, [
      "....HHHHHH....",
      "..HLLHHHHHHH..",
      ".HLLHHHHHHHHh.",
      ".HHHHHHHHHHHHh",
      "HHHHHHHHHHHHhh",
      "HHHHHHHHHHh.h.",
      "HHHHHHHh......",
      "HHHHH.........",
      "HHHHh.........",
      "hHHh..........",
      ".hh..........."])
  };
  const RAPADO = {
    F: A(0, 0, ["....hhhhhh....", "..hhHHhhhhhh..", ".hHHhhhhhhhhh.", ".hhhhhhhhhhhh.", "hh..........hh", "h............h"]),
    B: A(0, 0, ["....hhhhhh....", "..hhHHhhhhhh..", ".hHHhhhhhhhhh.", ".hhhhhhhhhhhh.", "hhhhhhhhhhhhhh", "hhhhhhhhhhhhhh", "hhhhhhhhhhhhhh", "hhhhhhhhhhhhhh", ".hhhhhhhhhhhh.", "..h.h.h.h.h.."]),
    S: A(0, 0, ["....hhhhhh....", "..hHHhhhhhhh..", ".hHhhhhhhhhhh.", ".hhhhhhhhhhh..", "hhhhhhhh......", "hhhhh.........", "hhhh..........", "hhhh..........", ".hh..........."])
  };
  const PICOS = {
    F: [A(0, -3, ["...H....H...H.", "..HH...HH..HH.", ".HHHH.HHHHHHh."]), A(-1, 4, ["H..............H", "HH............hh", ".H............h."])],
    B: [A(0, -3, ["...H....H...H.", "..HH...HH..HH.", ".HHHH.HHHHHHh."]), A(-1, 4, ["H..............H", "HH............hh", ".H............h."])],
    S: [A(0, -3, ["..H...H.......", ".HH..HH..H....", ".HHHHHHHHHh..."]), A(-2, 3, ["HH....", ".HH...", "HH....", "..H..."])]
  };
  const CRESTA = {
    F: A(0, -4, ["......HH......", ".....HHHh.....", ".....HLHh.....", ".....HHHh.....", "......Hh......"]),
    B: A(0, -4, ["......HH......", ".....HHHh.....", ".....HLHh.....", ".....HHHh.....", "......Hh......"]),
    S: A(0, -3, ["....HH.HH.....", "...HLHHHHHh...", "..HHHHHHHHh...", "...hhhhhhh...."])
  };
  const RIZOS = {
    F: A(-1, -1, ["....H.H..H.H....", "................", "................", "H..............H", "HH............hh", "H..............h", "HH............hh", "H..............h", "HH............hh", ".H............h."]),
    B: A(-1, -1, ["....H.H..H.H....", "................", "................", "H..............H", "HH............hh", "H..............h", "HH............hh", "H..............h", "HH............hh", ".H............h.", ".hHh.hH..Hh.hHh."]),
    S: A(-1, -1, ["...H.H..H.H.....", "................", "................", "H...............", "HH..............", "H...............", "HH..............", "H...............", "HH..............", ".H.............."])
  };
  const MECHONES = {
    F: A(-1, 7, ["HH............hh", "HH............hh", "HH............hh", "HH............hh", "HH............hh", "Hh............hh", "hh............hh", ".h............h."]),
    B: A(0, 9, ["HHHHHHHHHHHHhh", "HHHHHHHHHHHHhh", "HHHHHHHHHHHhhh", "hHHHHHHHHHHhh.", ".HHHHHHHHHHhh.", ".hHHHHHHHHhh..", "..h.hhh.hh.h.."]),
    S: A(-1, 8, ["HHHHH.", "HHHHh.", "HHHHh.", "HHHh..", "HHHh..", "hHh...", "hh....", ".h...."])
  };
  const MONO = {
    F: A(0, -3, [".....HHHH.....", "....HLHHHh....", ".....hhhh....."]),
    B: A(0, -3, [".....HHHH.....", "....HLHHHh....", ".....hhhh....."]),
    S: A(-1, 0, [".HH.", "HLHh", "HHHh", ".hh."])
  };
  const COLETA = {
    F: null,
    B: A(4, 9, ["..BB..", ".HHHh.", ".HHHh.", "..HHh.", "..Hh..", "..hh.."]),
    S: A(-3, 3, ["..BB", "HHHh", "HHh.", "HHh.", "Hh..", "hh.."])
  };
  const TRENZAS = {
    F: A(0, 8, ["HH..........HH", "Hh..........hH", "hH..........Hh", "Hh..........hH", "hH..........Hh", "Hh..........hH", "BB..........BB"]),
    B: A(0, 9, [".HH........HH.", ".Hh........hH.", ".hH........Hh.", ".Hh........hH.", ".hH........Hh.", ".BB........BB."]),
    S: A(1, 9, ["HH", "Hh", "hH", "Hh", "hH", "BB"])
  };
  const PEINADOS = {
    corto: CORTO,
    largo: { F: [CORTO.F, MECHONES.F], B: [CORTO.B, MECHONES.B], S: [CORTO.S, MECHONES.S] },
    melena: { F: [CORTO.F, RIZOS.F, MECHONES.F], B: [CORTO.B, RIZOS.B, MECHONES.B], S: [CORTO.S, RIZOS.S, MECHONES.S] },
    recogido: { F: [CORTO.F, MONO.F], B: [CORTO.B, MONO.B], S: [CORTO.S, MONO.S] },
    rizado: { F: [CORTO.F, RIZOS.F], B: [CORTO.B, RIZOS.B], S: [CORTO.S, RIZOS.S] },
    rapado: RAPADO,
    coleta: { F: CORTO.F, B: [CORTO.B, COLETA.B], S: [CORTO.S, COLETA.S] },
    trenzas: { F: [CORTO.F, TRENZAS.F], B: [CORTO.B, TRENZAS.B], S: [CORTO.S, TRENZAS.S] },
    cresta: { F: [RAPADO.F, CRESTA.F], B: [RAPADO.B, CRESTA.B], S: [RAPADO.S, CRESTA.S] },
    puntas: { F: [CORTO.F, PICOS.F], B: [CORTO.B, PICOS.B], S: [CORTO.S, PICOS.S] },
    calvo: { F: null, B: null, S: null }
  };

  /* ---------- Barbas (de frente y de lado) ---------- */
  const BARBAS = {
    corta: { F: A(0, 8, ["H............H", "HH..........HH", ".HHH.hhhh.HHH.", "..HHHHHHHHHh..", "....hHHHHh...."]), S: A(4, 8, ["H.......", "HH...hhh", "HHHHHHHh", ".HHHHHh."]) },
    larga: {
      F: A(0, 8, ["H............H", "HH..........HH", ".HHH.hhhh.HHH.", ".HHHHHHHHHHHh.", "..HHHHHHHHHh..", "..HHLHHHHHhh..", "...HHHHHHhh...", "....HHHHhh....", ".....hHHh.....", "......hh......"]),
      S: A(4, 8, ["H.......", "HH...hhh", "HHHHHHHh", ".HHHHHHh", "..HHHHH.", "..HHHHh.", "...HHh..", "....h..."])
    },
    bigote: { F: A(0, 9, ["....hHHHHh....", "....h....h...."]), S: A(10, 9, ["HHh", "H.."]) },
    perilla: { F: A(0, 10, ["......HH......", "......Hh......"]), S: A(11, 10, ["Hh", "h."]) }
  };

  /* ---------- Tocados ----------
     A tela/metal del tocado, a sombra, l brillo, d hondo, B cinta, b su sombra, G oro, g su sombra, W blanco, K negro,
     F pluma o flor, f su sombra, V hoja, X gema. */
  const YELMO_F = A(0, -1, [
    "....AAAAAA....",
    "..AAllAAAAAA..",
    ".AAllAAAAAAAa.",
    ".AAlAAAAAAAAa.",
    "AAAAAAAAAAAAaa",
    "AAAAAAAAAAAAaa",
    "dddddddddddddd",
    "Aa..........aA",
    "Aa..........aA",
    "Aa..........aA",
    ".a..........a."]);
  const YELMO_B = A(0, -1, [
    "....AAAAAA....",
    "..AAllAAAAAA..",
    ".AAllAAAAAAAa.",
    ".AAlAAAAAAAAa.",
    "AAAAAAAAAAAAaa",
    "AAAAAAAAAAAAaa",
    "dddddddddddddd",
    "AAAAAAAAAAAAaa",
    "AAAAAAAAAAAAaa",
    "AAAAAAAAAAAaaa",
    ".aaaaaaaaaaaa.",
    ".aaaaaaaaaaaa.",
    "..aaaaaaaaaa.."]);
  const YELMO_S = A(0, -1, [
    "...AAAAAA.....",
    ".AAllAAAAAA...",
    ".AlAAAAAAAAA..",
    "AAAAAAAAAAAAA.",
    "AAAAAAAAAAAAAa",
    "AAAAAAAAAAAAaa",
    "ddddddddddddd.",
    "AAAAa.........",
    "AAAAa.........",
    "AAAa..........",
    "aaa..........."]);
  const PENACHO = { F: A(0, -5, ["......FF......", ".....FFFf.....", ".....FFFf.....", "......Ff......"]), S: A(0, -5, [".....FF.......", "...FFFFf......", "..FFFFf.......", "...ff........."]) };
  const PICO_YELMO = { F: A(0, -3, ["......GG......", "......Gg......"]), S: A(0, -3, [".....GG.......", ".....Gg......."]) };
  const CUERNOS_F = [A(-3, -3, ["W..", "Wa.", ".WW", "..W"]), A(14, -3, ["..a", ".aW", "aa.", "a.."])];
  const CUERNOS_S = A(-2, -3, ["W...", "Wa..", ".WW.", "..W."]);
  const CAPUCHA_F = A(-1, -1, [
    ".....AAAAAA.....",
    "...AAllAAAAAA...",
    "..AAlAAAAAAAAa..",
    ".AAlAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAAAddddddAAAa.",
    ".AAAd......dAAa.",
    ".AAd........dAa.",
    ".AAd........dAa.",
    ".AAd........dAa.",
    ".AAd........dAa.",
    ".AAAd......dAAa.",
    "AAAAAd....dAAAAa",
    "AAAAAAAAAAAAAAAa",
    ".aaaaaaaaaaaaaa."]);
  const CAPUCHA_B = A(-1, -1, [
    ".....AAAAAA.....",
    "...AAllAAAAAA...",
    "..AAlAAAAAAAAa..",
    ".AAlAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAAAAAAAAAAAaa.",
    ".AAAAAAAAAAAAaa.",
    ".AAAAAAAAAAAAaa.",
    ".AAAAAAAAAAAaaa.",
    ".AAAAAAAAAAAaaa.",
    "AAAAAAAAAAAAaaaa",
    "AAAAAAAAAAAAaaaa",
    ".aaaaaaaaaaaaaa."]);
  const CAPUCHA_S = A(-1, -1, [
    "....AAAAAA......",
    "..AAllAAAAAA....",
    ".AAlAAAAAAAAA...",
    ".AlAAAAAAAAAAA..",
    "AAAAAAAAAAAAAAa.",
    "AAAAAAAAAAddddd.",
    "AAAAAAAAAd......",
    "AAAAAAAAd.......",
    "AAAAAAAAd.......",
    "AAAAAAAAd.......",
    "AAAAAAAAd.......",
    "AAAAAAAAAd......",
    "AAAAAAAAAAd.....",
    ".AAAAAAAAAAAa...",
    "..aaaaaaaaaa...."]);
  const LOBO_F = A(-1, -3, [
    "..AA........AA..",
    "..AlA......AAa..",
    "..AAAAAAAAAAAa..",
    ".AAlAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAKAAAAAAAAKAa.",
    ".AAAAAWWWWAAAAa.",
    ".aAAAWWWWWWAAAa.",
    ".aAa..WKKW..aAa.",
    ".aA..........Aa.",
    ".aA..........Aa.",
    ".aA..........Aa.",
    ".aA..........Aa.",
    ".aAa........aAa.",
    "aAAAa......aAAAa",
    "aAAAAa....aAAAAa"]);
  const LOBO_B = A(-1, -3, [
    "..AA........AA..",
    "..AlA......AAa..",
    "..AAAAAAAAAAAa..",
    ".AAlAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAAAAAAAAAAAAa.",
    ".AAAAAAAAAAAAaa.",
    ".AAAAAAAAAAAAaa.",
    ".AAAAAAAAAAAAaa.",
    ".AAAAAAAAAAAaaa.",
    ".AAAAAAAAAAAaaa.",
    ".aAAAAAAAAAAaaa.",
    ".aAAAAAAAAAaaaa.",
    "aAAAAAAAAAAAaaaa",
    "aAAAAAAAAAAAaaaa"]);
  const LOBO_S = A(-1, -3, [
    "...AA..AA.......",
    "...AlA.AAa......",
    "..AAAAAAAAAA....",
    ".AAlAAAAAAAAAa..",
    "AAAAAAAAAAAKAAA.",
    "AAAAAAAAAAAAAWWW",
    "AAAAAAAAAAAWWWWK",
    "AAAAAAAAAa.aaaa.",
    "AAAAAAAAa.......",
    "AAAAAAAAa.......",
    "AAAAAAAa........",
    "AAAAAAAa........",
    "AAAAAAAa........",
    "AAAAAAaa........",
    ".aaaaaa........."]);
  const SOMBRERO_ALA = A(-2, -3, [
    "......AAAAAA......",
    ".....AllAAAAa.....",
    ".....AlAAAAAa.....",
    ".....BBBBBBBb.....",
    "..aAAAAAAAAAAAAa..",
    "aAAAAAAAAAAAAAAAAa",
    ".aaaaaaaaaaaaaaaa."]);
  const PUNTIAGUDO = A(-2, -7, [
    "............ll....",
    "...........AAa....",
    ".........AAAa.....",
    "........AAAAa.....",
    ".......lAAAAa.....",
    ".......lAAAAa.....",
    "......lAAAAAAa....",
    "......AAAAAAAa....",
    ".....GGGGGGGGg....",
    ".AlAAAAAAAAAAAAAa.",
    "..aaaaaaaaaaaaaa.."]);
  const EMPLUMADO = A(-1, -5, [
    "...............F",
    "..............Ff",
    ".............Ff.",
    "....AAAAAA..Ff..",
    "..AAllAAAAAAF...",
    ".AAlAAAAAAAAAa..",
    ".AAAAAAAAAAAAAa.",
    "..BBBBBBBBBBBb.."]);
  const PANUELO_F = A(-1, 0, [
    ".....AAAAAA.....",
    "...AAllAAAAAA...",
    "..AAlAAAAAAAAa..",
    "..AAAAAAAAAAAa..",
    ".AaaaaaaaaaaaaAA",
    "..............aA",
    "...............a"]);
  const PANUELO_B = A(-1, 0, [
    ".....AAAAAA.....",
    "...AAllAAAAAA...",
    "..AAlAAAAAAAAa..",
    "..AAAAAAAAAAAa..",
    ".AAAAAAAAAAAAaAA",
    "..aAAAAAAAAAaaaA",
    "....aaaaaaaa...a"]);
  const PANUELO_S = A(-1, 0, [
    ".....AAAAAA.....",
    "...AAllAAAAAA...",
    "..AAlAAAAAAAAa..",
    ".AAAAAAAAAAAAa..",
    "AAaAAAAAaaaaa...",
    "Aa..............",
    "a..............."]);
  const CORONA = A(2, -3, ["G..G..G..G", "GG.GG.GG.G", "GGGGGGGGGg", "gXgggggXgg"]);
  const CORONA_FLORES = A(0, 2, ["..F.V.F.V.F...", ".FfVFfVFfVFfV."]);
  const DIADEMA = A(1, 4, ["GGGGGXGGGGgg"]);

  /* ---------- Rasgos de raza ---------- */
  const OREJAS = {
    elfo: { F: A(-3, 4, ["S..", "sS.", ".SS", "..s"]), S: A(2, 5, ["S...", "sSS.", ".sSS"]) },
    gnomo: { F: A(-2, 5, [".S", "SS", "Ss", ".s"]), S: A(4, 6, ["SS.", "SSs", ".ss"]) },
    orco: { F: A(-2, 5, ["S.", "sS", ".s"]), S: A(3, 6, ["S..", "sSS", ".ss"]) },
    satiro: { F: A(-3, 6, ["sSS", "..s"]), S: A(3, 6, ["sSS.", "..ss"]) }
  };
  const CUERNOS_RAZA = {
    tiefling: { F: [A(1, -3, ["a..", "Aa.", ".AA", ".AA"]), A(10, -3, ["..a", ".aA", "AA.", "AA."])], S: A(5, -3, ["a...", "Aa..", ".AA.", ".AA."]) },
    satiro: { F: [A(1, -2, ["AA", "A."]), A(11, -2, ["AA", ".A"])], S: A(6, -2, ["AA", "A."]) },
    draco: { F: [A(-1, 0, ["A..", "Aa.", ".Aa"]), A(12, 0, ["..A", ".aA", "aA."])], S: A(0, 0, ["AA..", ".AAa", "..Aa"]) }
  };

  /* ---------- Armas en la mano (de frente; de lado y de espaldas se reutilizan) ----------
     Origen: la columna exterior de la mano y su fila de arriba. M filo, m sombra, N brillo, G guarda, g su sombra,
     w mango, X gema o brillo mágico, x su sombra, P cuerda o adorno. */
  const ARMAS = {
    espada: A(-1, -9, ["..N.", ".Nm.", ".Nm.", ".Nm.", ".Nm.", ".Nm.", ".Nm.", ".Nm.", "GGGg", ".ww.", ".ww.", ".Gg."]),
    mandoble: A(-2, -12, ["...N..", "..NMm.", "..NMm.", "..NMm.", "..NMm.", "..NMm.", "..NMm.", "..NMm.", "..NMm.", "..NMm.", "GGGGGg", "...w..", "...w..", "..Gg.."]),
    estoque: A(-1, -10, [".N..", ".N..", ".N..", ".N..", ".N..", ".N..", ".N..", ".Nm.", ".GG.", "GgXG", ".w..", ".w..", ".G.."]),
    cimitarra: A(-1, -9, ["...N", "..Nm", "..Nm", ".NMm", ".NM.", ".NM.", ".NM.", ".Nm.", "GGGg", ".ww.", ".ww.", ".Gg."]),
    dagas: A(-1, -4, [".N..", ".Nm.", ".Nm.", "GGGg", ".ww.", ".ww."]),
    hacha: A(-3, -9, ["...w.", "NMMwM", "NMMwm", "NMMw.", ".Mmw.", "...w.", "...w.", "...w.", "...w.", "...w.", "...w.", "...w."]),
    martillo: A(-2, -9, [".NMMm", "NMMMm", "NMMMm", ".mmm.", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w.."]),
    maza: A(-2, -9, ["..N..", ".NMm.", "NMMMm", ".MMm.", "..m..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w.."]),
    garrote: A(-1, -9, [".ww.", "wwwW", "wwww", "wwww", ".www", ".ww.", ".w..", ".w..", ".w..", ".w..", ".w..", ".w.."]),
    lanza: A(-1, -16, [".N.", "NMm", "NMm", ".M.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w."]),
    hoz: A(-4, -14, ["NMMm.", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w", "....w"].map((r, i) => i === 1 ? "N...w" : r)),
    baston: A(-1, -15, [".X.", "XXx", ".x.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w."]),
    baston_sol: A(-2, -15, ["G.G.G", ".GXG.", "GXXXg", ".GXg.", "g.w.g", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w..", "..w.."]),
    varita: A(0, -5, ["X.", "Xx", "w.", "w.", "w.", "w."]),
    orbe: A(-1, -3, [".XX.", "XXXx", ".xx."]),
    libro: A(-1, -1, ["GMMm", "GMMm", "Gmmm"]),
    arco: A(-1, -9, [".w..", "w.P.", "w.P.", "w..P", "w..P", "w..P", "w..P", "w..P", "w..P", "w..P", "w..P", "w.P.", "w.P.", ".w.."]),
    ballesta: A(-2, -2, ["wwwwww", "..w...", "..w..."]),
    laud: null, flauta: null, ninguna: null
  };

  /* ---------- Escudos (de frente) ---------- */
  const ESCUDO = A(0, 0, [".RRRR.", "RCCCCr", "RCEECr", "RCEECr", ".rCCr.", "..rr.."]);
  const ESCUDO_DORSO = A(0, 0, [".RRRR.", "RwwwwR", "RwRRwR", "RwwwwR", ".rwwr.", "..rr.."]);

  /* ---------- Objetos de los vecinos ---------- */
  const OBJETOS_PNJ = {
    jarra: A(-1, -1, ["WWWW", "MMMm", "MMMm", "mmm."]),
    bolsa: A(-1, 0, [".P.", "MMM", "MMm", "mmm"]),
    cesta: A(-2, 0, [".PPPP.", "MmMmMm", "mMmMmM", ".mmmm."]),
    pico: A(-3, -6, ["MMMMm..", "M..w..m", "...w...", "...w...", "...w...", "...w...", "...w...", "...w..."].map(r => r.slice(0, 5))),
    baston_viejo: A(-2, -3, ["ww..", "..w.", "..w.", "..w.", "..w.", "..w.", "..w.", "..w."]),
    escoba: A(-1, -10, [".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", "PPP", "PPp", "PpP"]),
    flor: A(-1, -3, ["FfF", ".V.", ".V.", "..."])
  };

  /* ================= Fases del paso «arrastrado» ================= */
  /* Dos cuadros: pierna izquierda levantada (A) o derecha (B). Andando: A B A B; quieto: A B (más lento). */
  function fase(pose, frame) {
    const n = pose === "quieto" ? 2 : 4;
    const f = ((frame | 0) % n + n) % n;
    return { f, paso: f % 2 === 0 ? 1 : -1 };
  }

  function dibujar(D, dir, pose, frame) {
    const F = fase(pose, frame);
    const C0 = CUERPOS[D.cuerpo] || CUERPOS.normal;
    const t = Object.assign({}, C0, { by: C0.hy + 12 });
    t.L = 12 - t.tw; t.R = 11 + t.tw; /* columnas del torso */
    const g = new Rejilla(W, H);
    const C = { D, t, F, g, dir };
    if (dir === "izquierda" || dir === "derecha") lado(C);
    else frente(C, dir === "arriba");
    contornear(g, D.espectral);
    if (D.espectral) espectral(g);
    return dir === "izquierda" ? g.espejo() : g;
  }

  /* Contorno negro de 1 píxel alrededor de toda la figura (como en los Dragon Quest). */
  function contornear(g, suave) {
    const nuevos = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g.get(x, y)) continue;
      if (g.get(x, y - 1) || g.get(x - 1, y) || g.get(x, y + 1) || g.get(x + 1, y)) nuevos.push([x, y]);
    }
    for (const [x, y] of nuevos) g.set(x, y, suave ? "#1c2c50" : OUT, null);
  }

  /* ---------- Colores de cada parte ---------- */
  function leyPelo(D) { const p = D.pelo; return { H: [p, 3], h: [p, 2], L: [p, 4], d: [p, 1], B: [D.tela, 3] }; }
  function leyTocado(D, tipo) {
    const metal = D.metalYelmo || ACERO;
    const tela = D.tela || R0.tela.azul;
    const base = {
      yelmo: metal, cuernos: metal, cofia: metal,
      capucha: D.capuchaRam || D.capa || tela,
      lobo: LOBO,
      sombrero: D.sombreroRam || CUERO,
      puntiagudo: D.sombreroRam || tela,
      emplumado: D.sombreroRam || (D.clase === "bardo" && D.ropa && D.ropa.manga ? D.ropa.manga : tela),
      panuelo: D.panueloRam || tela,
      corona: ORO, diadema: ORO, corona_flores: HOJA
    }[tipo] || tela;
    const cinta = D.cintaRam || (tipo === "emplumado" ? ORO : tipo === "sombrero" ? tela : ORO);
    const k = tipo === "lobo" ? -1 : 0;
    return {
      A: [base, 3 + k], a: [base, 2 + k], l: [base, 4 + k], d: [base, 1], B: [cinta, 3], b: [cinta, 2], G: [ORO, 3], g: [ORO, 2],
      W: [tipo === "lobo" ? BLANCO_R : HUESO, 3], K: OUT, F: [D.plumaRam || (tipo === "corona_flores" ? FLOR : tipo === "yelmo" ? D.penachoRam || R0.tela.granate || FLOR : FLOR), 3],
      f: [D.plumaRam || (tipo === "yelmo" ? D.penachoRam || FLOR : FLOR), 2], V: [HOJA, 3], X: [D.gema || LUZAZUL, 3]
    };
  }

  /* ---------- Vista de frente y de espaldas ---------- */
  function frente(C, espalda) {
    const { D, t, F, g } = C;
    const ro = D.ropa;
    const mira = espalda ? "B" : "F";
    const conArma = !!ARMAS[D.arma] && !["laud", "flauta", "ninguna"].includes(D.arma);
    const objeto = D.objeto && OBJETOS_PNJ[D.objeto] ? D.objeto : null;
    /* Mano que lleva el arma: la derecha del personaje (a la izquierda de la pantalla de frente). */
    const manoArmaIzq = !espalda;
    /* 1) Capa por detrás (de frente asoma por los lados y entre las piernas). */
    if (D.capa && !espalda) capaDetras(C);
    if (espalda) { colaRaza(C, true); }
    /* Pelo largo, coleta... que caen por detrás: de espaldas van encima; de frente ya los pinta la cabeza. */
    /* 2) Arma (detrás del brazo). */
    const manoY = t.by + t.torso - 1;
    const xArmaIzq = t.L - 3, xArmaDer = t.R + 2;
    if (conArma || objeto) {
      const gx = manoArmaIzq ? xArmaIzq : xArmaDer;
      const dy = (F.paso === (manoArmaIzq ? 1 : -1)) ? -1 : 0;
      if (espalda) dibujarArma(C, gx + 1, manoY + dy, true);
    }
    /* 3) Piernas y botas. */
    piernas(C);
    /* 4) Torso. */
    torso(C, espalda);
    if (D.capa && espalda) capaEspalda(C);
    /* 5) Brazos. */
    brazos(C, espalda, conArma || !!objeto);
    if (D.escudo && !espalda) escudo(C, t.R + 1, t.by + 1, false);
    if (D.escudo && espalda) escudo(C, t.L - 4, t.by + 1, true);
    if ((conArma || objeto) && !espalda) {
      const dy = F.paso === 1 ? -1 : 0;
      dibujarArma(C, xArmaIzq, manoY + dy, false);
      mano(C, xArmaIzq, manoY + dy);
    }
    if (D.arma === "laud" && !espalda) laudFrente(C);
    if (D.arma === "laud" && espalda) laudEspalda(C);
    /* 6) Cabeza. */
    cabeza(C, mira);
    if (!espalda) colaRaza(C, false);
    /* Hombreras del equipo (armaduras de mallas o mejores en clases sin placas), por encima de capuchas y pieles. */
    if (D.hombreras) for (const x0 of [t.L - 3, t.R]) parte(g, K().rect(x0, t.by + 1, 4, 2), D.hombreras, { luz: true, sep: true });
  }

  function capaDetras(C) {
    const { D, t, g } = C;
    const c = K().rect(t.L - 3, t.by + 1, (t.R + 3) - (t.L - 3) + 1, Math.min(28, t.by + t.torso + 3) - (t.by + 1) + 1);
    parte(g, c, D.capa, { b: 2, s: 1 });
  }
  function capaEspalda(C) {
    const { D, t, g, F } = C;
    const y1 = Math.min(28, t.by + t.torso + 3);
    const c = K().rect(t.L - 1, t.by - 1, t.R - t.L + 3, y1 - t.by + 2);
    /* Bajo ondulado que cambia con el paso. */
    for (let x = t.L - 1; x <= t.R + 1; x++) if ((x + (F.paso > 0 ? 0 : 1)) % 3 === 0) c.on(x, y1 + 1);
    parte(g, c, D.capa, { luzIzq: true });
    for (let y = t.by + 1; y < y1; y++) ponC(g, D.capa, 2, 11 + (y % 2), y); /* pliegue */
  }

  function piernas(C) {
    const { D, t, F, g, dir } = C;
    const ro = D.ropa;
    const lw = Math.max(2, t.tw - 2);
    const x0 = 11 - lw, x1 = 12 + 1; /* pierna izquierda x0..10, derecha 13..13+lw-1 */
    const yTop = t.by + t.torso;
    const sube = [F.paso === 1 ? 1 : 0, F.paso === -1 ? 1 : 0];
    const pie = ro.bota || D.piel;
    const pierna = ro.pierna || (ro.tunica || ro.falda ? null : D.piel);
    [[x0, 0], [x1, 1]].forEach(([px, k]) => {
      const s = sube[k];
      const yb = 29 - s; /* fila de arriba de la bota */
      if (pierna && !D.rz.pezunas) parte(g, K().rect(px, yTop, lw, yb - yTop), pierna, { abajo: false });
      if (D.rz.pezunas) {
        parte(g, K().rect(px, yTop, lw, yb - yTop), D.pelo, { abajo: false });
        parte(g, K().rect(px, yb, lw, 2), CUERNO, { b: 2, s: 1 });
      } else {
        const bx = k === 0 ? px - 1 : px; /* la bota sobresale un píxel hacia fuera */
        const bc = K().rect(bx, yb, lw + 1, 2);
        parte(g, bc, pie, { luz: true });
      }
    });
  }

  function torso(C, espalda) {
    const { D, t, F, g } = C;
    const ro = D.ropa;
    const { L, R, by } = t;
    const y1 = by + t.torso - 1; /* última fila del torso */
    const tun = ro.tunica || ro.falda;
    const c = K().rect(L, by, R - L + 1, t.torso);
    if (tun) {
      /* Túnica o falda: baja hasta la fila 28 ensanchándose; asoman los pies. */
      const fin = ro.falda ? 27 : 28;
      for (let y = y1 + 1; y <= fin; y++) { const e = Math.min(2, Math.floor((y - y1) / 2)); c.rect(L - e, y, R - L + 1 + 2 * e, 1); }
      /* Bajo con el paso: el lado del pie levantado sube un poco. */
      if (F.paso === 1) c.off(L - 2, fin); else c.off(R + 2, fin);
    }
    const ram = ro.torso;
    parte(g, c, ram, { luzIzq: !espalda });
    const xc = 11;
    if (tun && ro.ribete) {
      const fin = ro.falda ? 27 : 28;
      for (let x = 0; x < W; x++) if (c.tiene(x, fin)) ponC(g, ro.ribete, 3, x, fin);
      if (!espalda) for (let y = by + 1; y <= fin; y++) ponC(g, ro.ribete, y === fin ? 3 : 2, xc, y), ponC(g, ro.ribete, 3, xc + 1, y);
    }
    if (ro.runa && !espalda) { ponC(g, MAGIA, 4, xc - 2, y1 + 3); ponC(g, MAGIA, 4, xc + 3, y1 + 4); }
    /* Armadura: peto de placas, cota de malla o correas de piel. */
    if (ro.armadura === "placa" || ro.armadura === "malla") {
      if (!espalda) {
        ponC(g, ram, 4, L + 1, by + 1); ponC(g, ram, 4, L + 2, by + 1);
        for (let x = L + 1; x <= R - 1; x++) ponC(g, ram, 2, x, by + 3);
      }
    }
    if (ro.tabardo && !espalda) {
      const tc = K().rect(xc - 1, by + 1, 4, t.torso + (ro.armadura === "placa" ? 2 : 1));
      parte(g, tc, ro.tabardo, { luzIzq: true });
      if (ro.sol) { ponC(g, ORO, 3, xc, by + 2); ponC(g, ORO, 3, xc + 1, by + 2); ponC(g, ORO, 4, xc, by + 3); ponC(g, ORO, 3, xc + 1, by + 3); }
      else { ponC(g, ORO, 3, xc, by + 2); ponC(g, ORO, 2, xc + 1, by + 2); }
    }
    if (ro.armadura === "piel") {
      /* Bárbaro: correa de piel cruzada y taparrabos. */
      for (let k = 0; k < t.torso - 1; k++) ponC(g, CUERO, k % 2 ? 2 : 3, (espalda ? R - 1 - k : L + 1 + k), by + k);
      if (ro.taparrabos) parte(g, K().rect(xc - 1, y1 + 1, 4, 3), ro.taparrabos, {});
    }
    if (ro.delantal && !espalda) {
      const fin = ro.falda ? 26 : y1 + 2;
      parte(g, K().rect(xc - 2, by + 2, 6, fin - (by + 2) + 1), ro.delantal, { luzIzq: true });
    }
    if (ro.bandolera && !espalda) for (let k = 0; k < t.torso; k++) ponC(g, CUERO, 2, L + k + 1, by + k);
    if (ro.bandolera && espalda) for (let k = 0; k < t.torso; k++) ponC(g, CUERO, 2, R - k - 1, by + k);
    if (ro.cinturon && !tun) {
      for (let x = L; x <= R; x++) ponC(g, ro.cinturon, x === R ? 1 : 2, x, y1);
      if (!espalda) { ponC(g, ORO, 3, xc, y1); ponC(g, ORO, 4, xc + 1, y1); }
    } else if (ro.cinturon && tun) {
      for (let x = L; x <= R; x++) ponC(g, ro.cinturon, x === R ? 2 : 3, x, y1);
    }
    if (ro.botones && !espalda) for (let y = by + 1; y < y1; y += 2) ponC(g, ORO, 4, xc + 1, y);
    if (ro.bufanda) { for (let x = L + 1; x <= R - 1; x++) ponC(g, ro.bufanda, x > R - 3 ? 2 : 3, x, by); if (!espalda) { ponC(g, ro.bufanda, 3, R - 2, by + 1); ponC(g, ro.bufanda, 2, R - 2, by + 2); } }
    if (D.accesorio === "bufanda") { const b = R0.tela.granate; for (let x = L; x <= R; x++) ponC(g, b, x > R - 2 ? 2 : 3, x, by); ponC(g, b, 3, L + 1, by + 1); ponC(g, b, 2, L + 1, by + 2); }
  }

  function brazos(C, espalda, llevaAlgo) {
    const { D, t, F, g } = C;
    const ro = D.ropa;
    const manga = ro.manga || D.piel;
    const mano = ro.guante || D.piel;
    const { L, R, by } = t;
    const ancha = ro.mangaAncha || ro.abullonada;
    const yMano = by + t.torso - 1;
    /* Brazo izquierdo de pantalla y derecho; el que lleva el arma se abre hacia fuera. */
    [[L - 2, -1, 1], [R + 1, 1, -1]].forEach(([x0, lado, pasoSube]) => {
      const sube = F.paso === pasoSube ? -1 : 0;
      if (llevaAlgo && lado === -1 && !espalda) {
        /* Brazo abierto: hombro, antebrazo hacia fuera y la mano la pinta quien dibuja el arma. */
        const c = K().rect(x0, by, 2, 3).rect(x0 - 1, by + 3, 2, Math.max(1, t.torso - 4 + sube));
        parte(g, c, manga, { luz: true, sep: true });
        if (ancha) ponC(g, manga, 3, x0 - 1, by + 1);
        return;
      }
      const c = K().rect(x0, by, 2, t.torso - 1 + sube);
      if (ancha) c.rect(lado < 0 ? x0 - 1 : x0 + 1, by + t.torso - 3 + sube, 2, 2);
      parte(g, c, manga, { luz: lado < 0, sep: true });
      const mx = ancha ? (lado < 0 ? x0 : x0) : x0;
      parte(g, K().rect(mx, yMano + sube, 2, 2), mano, { b: 3, s: 2 });
    });
  }
  function mano(C, x, y) {
    const { D, g } = C;
    parte(g, K().rect(x, y, 2, 2), D.ropa.guante || D.piel, {});
  }

  function rampaFilo(D) {
    const e = D.eq || {};
    if (e.elem && ELEM[e.elem]) return ELEM[e.elem];
    return e.nivel >= 4 ? ORO_ARM : e.nivel === 3 ? MITHRIL : ACERO;
  }
  function dibujarArma(C, gx, gy, espejo) {
    const { D, g } = C;
    const e = D.eq || {};
    const filo = rampaFilo(D);
    const guarda = e.nivel >= 2 || !e.nivel ? ORO : CUERO;
    const madera = D.arma === "baston" && e.nivel >= 3 ? ORO_ARM : CUERO;
    const magia = e.elem && ELEM[e.elem] ? ELEM[e.elem] : D.arma === "orbe" || D.arma === "libro" ? MAGIA : LUZAZUL;
    const lib = D.arma === "libro" ? (e.elem === "sombra" ? NEGRO_R : R0.tela.granate || CUERO) : filo;
    const lw = {
      M: [D.arma === "libro" ? lib : filo, 3], m: [D.arma === "libro" ? lib : filo, 2], N: [filo, 4], G: [guarda, 3], g: [guarda, 2],
      w: [madera, 2], W: [madera, 3], X: [magia, 3], x: [magia, 2], P: [BLANCO_R, 3]
    };
    const ob = D.objeto && OBJETOS_PNJ[D.objeto];
    if (ob) {
      const lo = { M: [D.objeto === "jarra" ? CUERO : D.objeto === "cesta" || D.objeto === "bolsa" ? PAJA : ACERO, 3], m: [D.objeto === "jarra" ? CUERO : D.objeto === "cesta" || D.objeto === "bolsa" ? PAJA : ACERO, 2], W: [BLANCO_R, 4], w: [CUERO, 2], P: [D.objeto === "escoba" ? PAJA : CUERO, 3], p: [PAJA, 2], F: [FLOR, 3], f: [FLOR, 4], V: [HOJA, 3] };
      ascii(g, espejo ? espejar(ob) : ob, gx, gy, lo);
      return;
    }
    const as = ARMAS[D.arma];
    if (!as) return;
    asciiSep(g, espejo ? espejar(as) : as, gx, gy, lw);
    /* Destello en la punta de las armas de calidad. */
    if (e.nivel >= 3 && !espejo && ["espada", "mandoble", "estoque", "lanza", "cimitarra"].includes(D.arma)) {
      const ty = gy + (as.dy || 0) - 1, tx = gx + (as.dx || 0) + as.f[0].search(/[NM]/);
      if (ty >= 0) g.set(tx, ty, "#ffffff", null);
    }
  }
  /* Espejo de algo que se lleva en la mano, respecto al centro de la mano (2 px de ancho). */
  function espejar(as) {
    const w = Math.max(...as.f.map(r => r.length));
    return { dx: 1 - (as.dx || 0) - (w - 1), dy: as.dy || 0, f: as.f.map(r => r.padEnd(w, ".").split("").reverse().join("")) };
  }
  function escudo(C, x, y, dorso) {
    const { D, g } = C;
    const n = (D.eq && D.eq.armadura) || 0;
    const borde = n >= 3 ? ORO : n >= 2 ? ACERO : D.clase === "guerrero" ? ORO : ACERO;
    const cara = n >= 4 ? (D.eq.estilo === "dragon" ? DRAGON : LUZAZUL) : n >= 3 ? MITHRIL : n >= 2 ? (D.tela || ACERO) : D.clase === "guerrero" ? (D.tela || DRAGON) : CUERO;
    const emb = n >= 4 ? (D.eq.estilo === "dragon" ? ORO : DRAGON) : n >= 3 ? BLANCO_R : ORO;
    const l = { R: [borde, 3], r: [borde, 2], C: [cara, 3], E: [emb, 3], w: [CUERO, 2] };
    asciiSep(g, dorso ? ESCUDO_DORSO : ESCUDO, x, y, l);
  }
  function laudFrente(C) {
    const { t, g } = C;
    const x = 12, y = t.by + t.torso - 3;
    ascii(g, A(0, 0, ["...ww", "..w..", "PPPw.", "PPPP.", ".pp.."]), x - 1, y - 2, { P: [PAJA, 3], p: [PAJA, 2], w: [CUERO, 2] });
  }
  function laudEspalda(C) {
    const { t, g } = C;
    ascii(g, A(0, 0, ["w....", ".w...", "..PPP", "..PPp", "...pp"]), t.L, t.by, { P: [PAJA, 3], p: [PAJA, 2], w: [CUERO, 2] });
  }
  function colaRaza(C, espalda) {
    const { D, t, F, g } = C;
    if (!D.rz.cola) return;
    const x = espalda ? 12 : t.R + 2, y = t.by + t.torso;
    const s = F.paso > 0 ? 0 : 1;
    if (espalda) ascii(g, A(0, 0, ["S.", "S.", ".S", ".S", "SS"]), x - s, y, { S: [D.piel, 3] });
    else ascii(g, A(0, 0, [".S", "S.", "SS"]), x, y - 1 + s, { S: [D.piel, 3] });
  }

  /* ---------- Cabeza de frente o de espaldas ---------- */
  function tapaPelo(D) { return ["capucha", "yelmo", "cuernos", "lobo", "cofia"].includes(D.sombrero); }
  function cabeza(C, mira) {
    const { D, t, g } = C;
    const ox = HX, oy = t.hy;
    const piel = D.piel;
    /* Pelo largo por detrás de la cabeza (de frente) va antes. */
    parte(g, mascara(CABEZA, ox, oy), piel, { luz: false, sep: true });
    if (mira === "F") cara(C, ox, oy);
    else if (D.peinado === "calvo" || !D.pelo) { ponC(g, piel, 4, ox + 4, oy + 1); ponC(g, piel, 4, ox + 5, oy + 1); }
    const lp = leyPelo(D);
    const P = PEINADOS[D.peinado] || CORTO;
    const tapa = tapaPelo(D);
    if (!tapa && P[mira]) ascii(g, P[mira], ox, oy, lp);
    else if (tapa && mira === "F" && D.sombrero !== "lobo" && P.F) {
      /* Bajo capuchas y yelmos solo asoma el flequillo y lo que cae por los lados. */
      ascii(g, A(0, 5, CORTO.F.f.slice(5)), ox, oy, lp);
    }
    if (mira === "F" && BARBAS[D.barba]) ascii(g, BARBAS[D.barba].F, ox, oy, lp);
    if (mira === "F" && D.rz.hocico) hocico(C, ox, oy, "F");
    tocado(C, mira, ox, oy);
    rasgosCabeza(C, mira, ox, oy);
  }
  function cara(C, ox, oy) {
    const { D, g } = C;
    const piel = D.piel;
    const oscura = D.encapuchado || (D.sombrero === "capucha" && D.brilloOjos);
    if (oscura) {
      for (let y = 5; y <= 11; y++) for (let x = 2; x <= 11; x++) if (g.get(ox + x, oy + y)) ponC(g, NEGRO_R, y > 9 ? 2 : 1, ox + x, oy + y);
    }
    const ojos = D.brilloOjos || null;
    const ey = oy + 7;
    for (const ex of [ox + 4, ox + 9]) {
      if (ojos) { ponC(g, ojos, 4, ex, ey); ponC(g, ojos, 3, ex, ey + 1); }
      else { g.set(ex, ey, OJOS, null); g.set(ex, ey + 1, OJOS, null); }
    }
    if (oscura) return;
    /* Boca pequeña; labios de color si el personaje los lleva. */
    const boca = D.boca || null;
    if (boca) { ponC(g, boca, 2, ox + 6, oy + 10); ponC(g, boca, 2, ox + 7, oy + 10); }
    else ponC(g, piel, 1, ox + 6, oy + 10), ponC(g, piel, 1, ox + 7, oy + 10);
    if (D.arrugas) { ponC(g, piel, 2, ox + 2, oy + 9); ponC(g, piel, 2, ox + 11, oy + 9); }
    if (D.rz.narizota) { ponC(g, piel, 4, ox + 6, oy + 8); ponC(g, piel, 3, ox + 7, oy + 8); ponC(g, piel, 2, ox + 6, oy + 9); ponC(g, piel, 2, ox + 7, oy + 9); }
    if (D.rz.colmillos) { g.set(ox + 5, oy + 10, BLANCO, null); g.set(ox + 8, oy + 10, BLANCO, null); }
    const a = D.accesorio;
    if (a === "gafas") { for (const x of [3, 5, 8, 10]) ponC(g, ORO, 3, ox + x, oy + 7); ponC(g, ORO, 2, ox + 6, oy + 7); ponC(g, ORO, 2, ox + 7, oy + 7); }
    if (a === "parche") { for (let x = 1; x <= 12; x++) if (x !== 4) ponC(g, NEGRO_R, 2, ox + x, oy + 6); g.set(ox + 4, oy + 7, OUT, null); g.set(ox + 4, oy + 8, OUT, null); g.set(ox + 3, oy + 7, OUT, null); g.set(ox + 5, oy + 7, OUT, null); }
    if (a === "cicatriz") { ponC(g, R0.sangre || FLOR, 3, ox + 10, oy + 6); ponC(g, R0.sangre || FLOR, 3, ox + 10, oy + 9); }
    if (a === "pendiente") { ponC(g, ORO, 4, ox, oy + 10); ponC(g, ORO, 4, ox + 13, oy + 10); }
    if (a === "pecas") for (const x of [3, 5, 8, 10]) ponC(g, piel, 2, ox + x, oy + 9);
    if (a === "pintura") for (const x of [3, 4, 9, 10]) ponC(g, FLOR, 1, ox + x, oy + 9);
  }
  function hocico(C, ox, oy, mira) {
    const { D, g } = C;
    const p = D.piel;
    if (mira === "F") ascii(g, A(4, 9, [".LLLL.", "LdLLdL", ".llll."]), ox, oy, { L: [p, 4], l: [p, 3], d: [p, 1] });
    else ascii(g, A(11, 8, ["LLLL", "LLLd", "lll."]), ox, oy, { L: [p, 4], l: [p, 3], d: [p, 1] });
  }
  function tocado(C, mira, ox, oy) {
    const { D, g } = C;
    const tipo = D.sombrero;
    if (!tipo || tipo === "ninguno") return;
    const l = leyTocado(D, tipo);
    const esp = mira === "B";
    switch (tipo) {
      case "yelmo":
      case "cuernos":
        ascii(g, mira === "F" ? YELMO_F : mira === "B" ? YELMO_B : YELMO_S, ox, oy, l);
        if (tipo === "cuernos") { if (mira === "S") ascii(g, CUERNOS_S, ox, oy, l); else ascii(g, CUERNOS_F, ox, oy, l); }
        else if (D.penacho) ascii(g, mira === "S" ? PENACHO.S : PENACHO.F, ox, oy, l);
        else ascii(g, mira === "S" ? PICO_YELMO.S : PICO_YELMO.F, ox, oy, l);
        break;
      case "cofia":
      case "capucha": {
        const as = mira === "F" ? CAPUCHA_F : mira === "B" ? CAPUCHA_B : CAPUCHA_S;
        /* La cofia de malla lleva anillas: filas alternas más oscuras. */
        ascii(g, tipo === "cofia" ? Object.assign({}, as, { f: as.f.map((r, j) => j > 1 && j % 2 === 0 ? r.replace(/A/g, "a") : r) }) : as, ox, oy, l);
        break;
      }
      case "lobo":
        ascii(g, mira === "F" ? LOBO_F : mira === "B" ? LOBO_B : LOBO_S, ox, oy, l);
        break;
      case "sombrero":
        ascii(g, SOMBRERO_ALA, ox, oy, l);
        break;
      case "puntiagudo":
        ascii(g, PUNTIAGUDO, ox, oy, l, mira === "S");
        break;
      case "emplumado":
        ascii(g, EMPLUMADO, ox, oy, l, mira === "S" || esp);
        break;
      case "panuelo":
        ascii(g, mira === "F" ? PANUELO_F : mira === "B" ? PANUELO_B : PANUELO_S, ox, oy, l);
        break;
      case "corona":
        ascii(g, CORONA, ox, oy, l);
        break;
      case "corona_flores":
        ascii(g, CORONA_FLORES, ox, oy, l);
        break;
      case "diadema":
        if (mira !== "S") ascii(g, DIADEMA, ox, oy, l); else ascii(g, A(5, 4, ["GGGGGGGX"]), ox, oy, l);
        break;
    }
  }
  function rasgosCabeza(C, mira, ox, oy) {
    const { D, g } = C;
    const rz = D.rz;
    const ls = { S: [D.piel, 3], s: [D.piel, 2] };
    const tapaOrejas = ["capucha", "cofia", "lobo"].includes(D.sombrero);
    if (rz.orejas && OREJAS[rz.orejas] && !tapaOrejas) {
      const o = OREJAS[rz.orejas];
      if (mira === "S") ascii(g, o.S, ox, oy, ls);
      else { ascii(g, o.F, ox, oy, ls); ascii(g, o.F, ox, oy, ls, true); }
    }
    const tipo = rz.cuernos;
    if (tipo && CUERNOS_RAZA[tipo] && !(tipo !== "draco" && ["yelmo", "cuernos", "lobo"].includes(D.sombrero))) {
      const lc = { A: [tipo === "draco" ? HUESO : CUERNO, 3], a: [tipo === "draco" ? HUESO : CUERNO, 2] };
      ascii(g, mira === "S" ? CUERNOS_RAZA[tipo].S : CUERNOS_RAZA[tipo].F, ox, oy, lc);
    }
  }

  /* ---------- Vista de lado (mirando a la derecha; la izquierda es su espejo) ---------- */
  function lado(C) {
    const { D, t, F, g } = C;
    const ro = D.ropa;
    const ox = HX, oy = t.hy;
    const sw = Math.max(3, t.tw - 1);
    const L = 12 - sw, R = 11 + sw - 1; /* torso algo más estrecho de lado */
    const by = t.by, y1 = by + t.torso - 1;
    const abierto = F.paso === 1; /* cuadro A: piernas abiertas; B: juntas */
    const conArma = !!ARMAS[D.arma] && !["laud", "flauta", "ninguna"].includes(D.arma);
    const objeto = D.objeto && OBJETOS_PNJ[D.objeto] ? D.objeto : null;
    /* 1) Capa ondeando por detrás. */
    if (D.capa) {
      const c = K();
      const y2 = Math.min(28, y1 + 4);
      for (let y = by; y <= y2; y++) { const e = Math.floor((y - by) / 3) + (abierto ? 1 : 0); c.rect(L - 1 - e, y, 3 + e, 1); }
      parte(g, c, D.capa, { luzIzq: true });
    }
    if (D.rz.cola) ascii(g, A(0, 0, ["S..", ".S.", "..S"].reverse()), L - 3, y1 - 1 + (abierto ? 0 : 1), { S: [D.piel, 3] });
    if (D.arma === "laud") ascii(g, A(0, 0, ["w....", ".w...", ".PPP.", "PPPp.", ".pp.."]), L - 3, by - 1, { P: [PAJA, 3], p: [PAJA, 2], w: [CUERO, 2] });
    if (D.clase === "explorador" || D.arma === "arco") ascii(g, A(0, 0, ["P..", "MM.", "MMm", "MMm", ".mm"]), L - 2, by - 1, { P: [BLANCO_R, 3], M: [CUERO, 3], m: [CUERO, 2] });
    /* 2) Piernas: abiertas (una delante y otra detrás) o juntas. */
    const pierna = ro.pierna || (ro.tunica || ro.falda ? null : D.piel);
    const bota = ro.bota || D.piel;
    const yTop = by + t.torso;
    const pies = abierto ? [[L, true], [R - 1, false]] : [[L + 1, true], [L + 3, false]];
    for (const [px, lejos] of pies) {
      const pr = D.rz.pezunas ? D.pelo : pierna;
      if (pr) parte(g, K().rect(px, yTop, 2 + (abierto ? 0 : 1), 29 - yTop), lejos ? desplazar(pr, -1) : pr, { abajo: false });
      if (D.rz.pezunas) parte(g, K().rect(px, 29, 2, 2), CUERNO, { b: 2, s: 1 });
      else parte(g, K().rect(px, 29, 3, 2), lejos ? desplazar(bota, -1) : bota, { luz: true });
    }
    /* 3) Torso. */
    const c = K().rect(L, by, R - L + 1, t.torso);
    const tun = ro.tunica || ro.falda;
    if (tun) { const fin = ro.falda ? 27 : 28; for (let y = y1 + 1; y <= fin; y++) { const e = Math.min(2, Math.floor((y - y1) / 2)); c.rect(L - e + (abierto ? 0 : 1), y, R - L + 1 + e + (abierto ? 1 : 0), 1); } }
    parte(g, c, ro.torso, { luzIzq: true });
    if (tun && ro.ribete) { const fin = ro.falda ? 27 : 28; for (let x = 0; x < W; x++) if (c.tiene(x, fin)) ponC(g, ro.ribete, 3, x, fin); }
    if (ro.tabardo) parte(g, K().rect(R - 2, by + 1, 3, t.torso + 1), ro.tabardo, {});
    if (ro.delantal) parte(g, K().rect(R - 1, by + 2, 2, (ro.falda ? 26 : y1 + 2) - by - 1), ro.delantal, {});
    if (ro.armadura === "piel" && ro.taparrabos) parte(g, K().rect(L + 1, y1 + 1, R - L, 3), ro.taparrabos, {});
    if (ro.armadura === "piel") for (let k = 0; k < t.torso - 1; k++) ponC(g, CUERO, 2, L + 1 + Math.floor(k / 2), by + k);
    if (ro.cinturon) for (let x = L; x <= R; x++) ponC(g, ro.cinturon, tun ? 3 : 2, x, y1);
    if (ro.bufanda || D.accesorio === "bufanda") { const b = ro.bufanda || R0.tela.granate; for (let x = L; x <= R; x++) ponC(g, b, 3, x, by); ponC(g, b, 2, L - 1, by + 1); ponC(g, b, 2, L - 2, by + 2); }
    if (D.hombreras) parte(g, K().rect(L + 2, by, 3, 2), D.hombreras, { luz: true });
    /* 4) Brazo cercano que se balancea (con el arma o el objeto en la mano). */
    const manga = ro.manga || D.piel, mn = ro.guante || D.piel;
    const ax = L + 2 + (abierto ? 1 : -1);
    const brazo = K().rect(L + 2, by, 2, 2).rect(ax, by + 2, 2, t.torso - 3);
    const hx = ax + (abierto ? 1 : 0), hy = by + t.torso - 1;
    if (conArma || objeto) dibujarArma(C, hx, hy, false);
    parte(g, brazo, manga, { luzIzq: true, sep: true });
    parte(g, K().rect(hx, hy, 2, 2), mn, {});
    /* 5) Cabeza de perfil. */
    const piel = D.piel;
    parte(g, mascara(CABEZA, ox, oy), piel, { sep: true });
    const lp = leyPelo(D);
    const tapa = tapaPelo(D);
    const P = PEINADOS[D.peinado] || CORTO;
    if (!tapa && P.S) ascii(g, P.S, ox, oy, lp);
    else if (!tapa && (D.peinado === "calvo" || !D.pelo)) { ponC(g, piel, 4, ox + 4, oy + 1); ponC(g, piel, 4, ox + 5, oy + 1); }
    /* Oreja, ojo y boca. */
    if (!tapa && !D.rz.orejas) { ponC(g, piel, 3, ox + 5, oy + 7); ponC(g, piel, 2, ox + 5, oy + 8); ponC(g, piel, 2, ox + 6, oy + 8); }
    const oscura = D.encapuchado || (D.sombrero === "capucha" && D.brilloOjos);
    if (oscura) for (let y = 5; y <= 11; y++) for (let x = 8; x <= 13; x++) if (g.get(ox + x, oy + y)) ponC(g, NEGRO_R, 1, ox + x, oy + y);
    if (D.brilloOjos) { ponC(g, D.brilloOjos, 4, ox + 10, oy + 7); ponC(g, D.brilloOjos, 3, ox + 10, oy + 8); }
    else { g.set(ox + 10, oy + 7, OJOS, null); g.set(ox + 10, oy + 8, OJOS, null); }
    if (!oscura) {
      ponC(g, D.boca || piel, D.boca ? 2 : 1, ox + 12, oy + 10);
      if (D.rz.narizota) { ponC(g, piel, 4, ox + 13, oy + 8); ponC(g, piel, 3, ox + 14, oy + 8); ponC(g, piel, 2, ox + 14, oy + 9); }
      if (D.rz.colmillos) g.set(ox + 12, oy + 9, BLANCO, null);
      if (D.accesorio === "gafas") { ponC(g, ORO, 3, ox + 9, oy + 7); ponC(g, ORO, 3, ox + 11, oy + 7); ponC(g, ORO, 2, ox + 12, oy + 7); }
      if (D.accesorio === "parche") { g.set(ox + 10, oy + 7, OUT, null); for (let x = 3; x <= 11; x++) if (x !== 10) ponC(g, NEGRO_R, 2, ox + x, oy + 6); }
      if (D.accesorio === "pecas") { ponC(g, piel, 2, ox + 9, oy + 9); ponC(g, piel, 2, ox + 11, oy + 9); }
      if (D.accesorio === "pintura") { ponC(g, FLOR, 1, ox + 9, oy + 9); ponC(g, FLOR, 1, ox + 10, oy + 9); }
      if (D.arrugas) ponC(g, piel, 2, ox + 9, oy + 10);
    }
    if (BARBAS[D.barba]) ascii(g, BARBAS[D.barba].S, ox, oy, lp);
    if (D.rz.hocico) hocico(C, ox, oy, "S");
    tocado(C, "S", ox, oy);
    rasgosCabeza(C, "S", ox, oy);
  }
  const desplazar = (ram, d) => ram.map((_, i) => ram[lim(i + d, 0, ram.length - 1)]);

  /* Translúcido azulado para los fantasmas (se desvanece hacia los pies). */
  function espectral(g) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = g.get(x, y);
      if (!c) continue;
      const r = g.rampa(x, y);
      let i = r ? r.indexOf(c) : -1;
      if (i < 0) i = c === OUT || c === "#1c2c50" ? 0 : 3;
      if (y > 25 && (y + x) % 2 === 0) { g.quitar(x, y); continue; }
      if (y > 28) { g.quitar(x, y); continue; }
      const [a, b, d] = hex(ESPECTRO[i]);
      g.set(x, y, `rgba(${a},${b},${d},${y > 23 ? 0.55 : 0.8})`, ESPECTRO);
    }
  }


  /* ================= Descripción del personaje ================= */
  /* Ropa por clase (como en HEROES_CHIBI y CENITAL, para que el look se reconozca en las dos vistas). */
  function ropaClase(clase, tela, piel, R) {
    const T = R.tela;
    return ({
      guerrero: { torso: ACERO, manga: ACERO, pierna: ACERO, bota: CUERO, guante: ACERO, armadura: "placa", tabardo: tela, cinturon: CUERO },
      clerigo: { torso: ACERO, manga: ACERO, pierna: T.negro || NEGRO_R, bota: CUERO, armadura: "malla", tabardo: BLANCO_R, cinturon: ORO, sol: true },
      barbaro: { torso: piel, manga: null, pierna: piel, bota: LOBO, armadura: "piel", taparrabos: tela, cinturon: CUERO },
      picaro: { torso: tela, manga: tela, pierna: T.negro || NEGRO_R, bota: CUERO, cinturon: CUERO, bufanda: T.granate },
      explorador: { torso: tela, manga: tela, pierna: CUERO, bota: CUERO, cinturon: CUERO, bandolera: true },
      mago: { torso: tela, manga: tela, pierna: null, bota: CUERO, tunica: true, ribete: ORO, mangaAncha: true },
      brujo: { torso: tela, manga: tela, pierna: null, bota: NEGRO_R, tunica: true, ribete: R0.sombra, runa: true, mangaAncha: true },
      bardo: { torso: tela, manga: tela === T.granate ? T.azul : T.granate, pierna: T.negro || NEGRO_R, bota: CUERO, cinturon: CUERO, abullonada: true, botones: true },
      llano: { torso: tela, manga: tela, pierna: T.marron || CUERO, bota: CUERO, cinturon: CUERO }
    })[clase] || { torso: tela, manga: tela, pierna: CUERO, bota: CUERO, cinturon: CUERO };
  }
  function rasgosRaza(raza) {
    return {
      orejas: raza === "elfo" ? "elfo" : raza === "gnomo" ? "gnomo" : raza === "semiorco" ? "orco" : raza === "satiro" ? "satiro" : null,
      cuernos: raza === "tiefling" ? "tiefling" : raza === "satiro" ? "satiro" : raza === "draconido" ? "draco" : null,
      cola: raza === "tiefling", hocico: raza === "draconido", colmillos: raza === "semiorco", escamas: raza === "draconido",
      pezunas: raza === "satiro", descalzo: raza === "mediano", narizota: raza === "gnomo"
    };
  }
  /* Normalización de reserva (si HEROES_CHIBI no está cargado). */
  function normalizarReserva(look) {
    const R = RAMP();
    const RZ = { humano: ["normal", "clara", "castano"], elfo: ["esbelto", "clara", "rubio"], enano: ["ancho", "clara", "cobrizo"], mediano: ["bajo", "clara", "castano"], semiorco: ["fornido", "verde", "negro"], tiefling: ["normal", "roja", "negro"], draconido: ["fornido", "bronce", "negro"], gnomo: ["bajo", "clara", "rubio"], satiro: ["normal", "oliva", "castano"] };
    const TC = { guerrero: "granate", barbaro: "terracota", picaro: "negro", explorador: "oliva", mago: "azul", brujo: "violeta", clerigo: "blanco", bardo: "ocre" };
    const SC = { guerrero: "yelmo", barbaro: "lobo", picaro: "capucha", explorador: "capucha", mago: "puntiagudo", brujo: "capucha", clerigo: "cofia", bardo: "emplumado" };
    const AC = { guerrero: "espada", barbaro: "hacha", picaro: "dagas", explorador: "arco", mago: "baston", brujo: "orbe", clerigo: "maza", bardo: "laud" };
    const raza = RZ[look.raza] ? look.raza : "humano", clase = TC[look.clase] ? look.clase : "guerrero", d = RZ[raza];
    const tela = R.tela[look.tela] || R.tela[TC[clase]];
    let sombrero = look.sombrero && look.sombrero !== "clase" ? look.sombrero : SC[clase] || "ninguno";
    let arma = look.arma && look.arma !== "clase" ? look.arma : AC[clase];
    if (typeof look.eqArma === "string" && look.eqArma) arma = look.eqArma;
    const capa = look.capa && look.capa !== "clase" ? R.tela[look.capa] || null : ["guerrero", "picaro", "explorador", "brujo"].includes(clase) ? tela : null;
    const barba = typeof look.barba === "string" ? look.barba : raza === "enano" ? "larga" : "ninguna";
    return { raza, clase, cuerpo: d[0], piel: R.piel[look.piel] || R.piel[d[1]], pelo: R.pelo[look.pelo] || R.pelo[d[2]], tela, peinado: raza === "draconido" ? "calvo" : look.peinado || "corto", barba, ojos: (R.ojos || {})[look.ojos] || null, sombrero, capa, arma, accesorio: look.accesorio || "ninguno" };
  }
  /* Equipo visible (lo pone lookDe en juego.js a partir de lo que lleva equipado el héroe). */
  function equipoDe(look) {
    const n = v => (Number.isFinite(+v) ? lim(Math.round(+v), 0, 4) : 0);
    return { arma: typeof look.eqArma === "string" ? look.eqArma : null, nivel: n(look.eqNivel), elem: ELEM[look.eqElem] ? look.eqElem : null, armadura: n(look.eqArmadura), estilo: typeof look.eqEstilo === "string" ? look.eqEstilo : null };
  }
  const MARCIALES = ["guerrero", "barbaro", "clerigo"];
  function descripcionHeroe(look = {}) {
    const R = RAMP();
    const N = CHIBI() && CHIBI().normalizar ? CHIBI().normalizar(look) : normalizarReserva(look);
    const cuerpo = CUERPOS[look.cuerpo] ? look.cuerpo : N.cuerpo || "normal";
    const ropa = ropaClase(N.clase, N.tela, N.piel, R);
    const rz = rasgosRaza(N.raza);
    if (rz.pezunas) { ropa.pierna = N.pelo; ropa.bota = CUERNO; ropa.tunica = false; }
    if (rz.descalzo && !["guerrero", "clerigo"].includes(N.clase)) ropa.bota = N.piel;
    if (N.raza === "draconido" && ropa.tunica) ropa.bota = N.piel;
    const eq = equipoDe(look);
    /* Metal de la armadura según su calidad: acero, mithril (azulado) y, las legendarias, oro, escamas de dragón
       o el manto astral. */
    const metal = eq.armadura >= 4 ? (eq.estilo === "dragon" ? DRAGON : eq.estilo === "astral" ? ASTRAL : ORO_ARM)
      : eq.armadura === 3 ? MITHRIL : eq.estilo === "elfico" ? ELFICA : eq.estilo === "espinas" ? ESPINO : ACERO;
    for (const k of ["torso", "manga", "pierna", "guante"]) if (ropa[k] === ACERO) ropa[k] = metal;
    let sombrero = N.sombrero || "ninguno";
    const porDefecto = !look.sombrero || look.sombrero === "clase";
    if (porDefecto && MARCIALES.includes(N.clase) && eq.armadura >= 3) sombrero = N.clase === "clerigo" ? "yelmo" : eq.armadura >= 4 || N.clase === "barbaro" ? "cuernos" : "yelmo";
    const tunica = !!ropa.tunica;
    if (tunica && eq.armadura >= 2) { ropa.ribete = eq.armadura >= 3 ? ORO : ACERO; if (eq.armadura >= 4 && eq.estilo === "astral") { ropa.torso = ASTRAL; ropa.manga = ASTRAL; } }
    const hombreras = !tunica && !ropa.armadura && eq.armadura >= 2 ? metal : !tunica && ropa.armadura === "piel" && eq.armadura >= 2 ? metal : null;
    return {
      raza: N.raza, clase: N.clase, cuerpo, piel: N.piel, pelo: N.pelo, ojos: N.ojos || (R.ojos ? R.ojos.castano : ["#1b1210", "#3a2214", "#6b3e1e", "#a06a3a", "#d0a070"]),
      peinado: N.peinado || "corto", barba: N.barba || "ninguna", sombrero, capa: N.capa || null,
      arma: N.arma || "ninguna", accesorio: N.accesorio || "ninguno", ropa, rz, tela: N.tela, eq,
      metalYelmo: sombrero === "yelmo" || sombrero === "cuernos" ? metal : ACERO,
      penacho: N.clase === "guerrero" && sombrero === "yelmo", penachoRam: N.tela,
      escudo: N.clase === "guerrero" || (N.clase === "clerigo" && eq.armadura >= 2),
      hombreras,
      brilloOjos: N.clase === "brujo" && sombrero === "capucha" ? MAGIA : null
    };
  }


  /* ================= Héroes ================= */
  const cacheD = new Map();
  function heroe(look = {}, dir = "abajo", frame = 0, pose = "andar") {
    const k = JSON.stringify(look);
    let D = cacheD.get(k);
    if (!D) { D = descripcionHeroe(look); if (cacheD.size > 200) cacheD.clear(); cacheD.set(k, D); }
    return dibujar(D, dir, pose === "quieto" ? "quieto" : "andar", frame);
  }

  /* ================= Vecinos (PNJ) ================= */
  const elegir = (lista, s, sal) => lista[Math.floor(hash(s | 0, sal, 77) * lista.length) % lista.length];
  /* Cada tipo: función (semilla) → descripción parcial. Lo que no diga se rellena con un aldeano. */
  const TIPOS = {
    tabernero: s => ({ cuerpo: "fornido", peinado: "rapado", barba: "bigote", pelo: elegir(["castano", "negro", "cobrizo"], s, 1), sombrero: "ninguno", ropa: { torso: TT("ocre"), manga: null, pierna: TT("marron"), bota: CUERO, cinturon: CUERO, delantal: BLANCO_R }, objeto: "jarra" }),
    tabernera: s => ({ peinado: "recogido", pelo: elegir(["cobrizo", "castano", "rubio", "negro"], s, 1), boca: FLOR, sombrero: "ninguno", ropa: { torso: TT(elegir(["granate", "verde", "azul"], s, 2)), manga: BLANCO_R, bota: CUERO, falda: true, delantal: BLANCO_R }, objeto: "jarra" }),
    guardia: s => ({ peinado: "corto", barba: elegir(["ninguna", "corta", "bigote"], s, 3), sombrero: "yelmo", tela: TT(elegir(["granate", "azul", "verde"], s, 2)), ropa: { torso: ACERO, manga: ACERO, pierna: ACERO, bota: CUERO, guante: ACERO, armadura: "placa", tabardo: TT(elegir(["granate", "azul", "verde"], s, 2)), cinturon: CUERO }, arma: "lanza" }),
    mercader: s => ({ cuerpo: "fornido", barba: elegir(["corta", "perilla", "bigote"], s, 3), sombrero: "sombrero", sombreroRam: TT(elegir(["purpura", "granate", "turquesa"], s, 4)), cintaRam: ORO, ropa: { torso: TT(elegir(["purpura", "turquesa", "granate", "ocre"], s, 2)), manga: TT(elegir(["ocre", "blanco"], s, 5)), pierna: null, bota: CUERO, tunica: true, ribete: ORO, cinturon: ORO }, objeto: "bolsa" }),
    encapuchado: s => ({ encapuchado: true, sombrero: "capucha", capuchaRam: TT(elegir(["negro", "gris", "purpura"], s, 2)), brilloOjos: elegir([MAGIA, ORO, LUZAZUL], s, 6), piel: elegir(["morena", "clara", "ceniza"], s, 7), ropa: { torso: TT(elegir(["negro", "gris", "purpura"], s, 2)), manga: TT(elegir(["negro", "gris", "purpura"], s, 2)), pierna: null, bota: NEGRO_R, tunica: true, ribete: R0.sombra, mangaAncha: true }, capa: TT(elegir(["negro", "gris", "purpura"], s, 2)) }),
    encapuchada: s => ({ encapuchado: true, sombrero: "capucha", capuchaRam: TT(elegir(["purpura", "turquesa", "granate"], s, 2)), boca: FLOR, piel: elegir(["clara", "palida", "canela"], s, 7), ropa: { torso: TT(elegir(["purpura", "turquesa", "granate"], s, 2)), manga: TT(elegir(["purpura", "turquesa", "granate"], s, 2)), pierna: null, bota: NEGRO_R, tunica: true, ribete: ORO, mangaAncha: true }, capa: TT(elegir(["purpura", "turquesa", "granate"], s, 2)), objeto: "orbe_pnj" }),
    monje: s => ({ peinado: "rapado", pelo: elegir(["castano", "canoso", "negro"], s, 1), barba: elegir(["ninguna", "corta"], s, 3), sombrero: "ninguno", ropa: { torso: TT("marron"), manga: TT("marron"), pierna: null, bota: CUERO, tunica: true, cinturon: PAJA, mangaAncha: true }, arma: "baston_sol" }),
    aldeana: s => ({ peinado: elegir(["trenzas", "recogido", "largo", "coleta"], s, 1), pelo: elegir(["castano", "rubio", "cobrizo", "negro", "miel"], s, 8), boca: FLOR, sombrero: elegir(["panuelo", "ninguno", "corona_flores"], s, 9), panueloRam: TT(elegir(["granate", "azul", "ocre"], s, 10)), ropa: { torso: TT(elegir(["verde", "azul", "granate", "ocre", "rosa"], s, 2)), manga: BLANCO_R, bota: CUERO, falda: true, delantal: BLANCO_R }, objeto: "cesta" }),
    aldeano: s => ({ peinado: elegir(["corto", "rizado", "puntas"], s, 1), barba: elegir(["ninguna", "corta", "bigote"], s, 3), sombrero: elegir(["sombrero", "ninguno"], s, 9), sombreroRam: PAJA, cintaRam: TT("granate"), ropa: { torso: TT(elegir(["oliva", "marron", "azul", "ocre"], s, 2)), manga: TT(elegir(["oliva", "marron", "azul", "ocre"], s, 2)), pierna: TT("marron"), bota: CUERO, cinturon: CUERO }, objeto: elegir(["ninguno", "pico", "bolsa"], s, 11) }),
    nino: s => ({ cuerpo: "nino", peinado: elegir(["puntas", "corto", "coleta", "rizado"], s, 1), pelo: elegir(["rubio", "castano", "cobrizo", "negro"], s, 8), sombrero: "ninguno", ropa: { torso: TT(elegir(["azul", "granate", "verde", "ocre"], s, 2)), manga: TT(elegir(["azul", "granate", "verde", "ocre"], s, 2)), pierna: TT("marron"), bota: CUERO, cinturon: CUERO }, accesorio: "pecas" }),
    bardo: s => ({ peinado: elegir(["largo", "rizado", "corto"], s, 1), pelo: elegir(["rubio", "cobrizo", "castano"], s, 8), barba: elegir(["ninguna", "perilla"], s, 3), sombrero: "emplumado", sombreroRam: TT(elegir(["granate", "turquesa", "purpura"], s, 4)), ropa: { torso: TT(elegir(["ocre", "turquesa", "rosa"], s, 2)), manga: TT(elegir(["granate", "azul", "purpura"], s, 5)), pierna: NEGRO_R, bota: CUERO, cinturon: CUERO, abullonada: true, botones: true }, arma: "laud", capa: TT(elegir(["granate", "azul"], s, 12)) }),
    herrero: s => ({ cuerpo: "fornido", peinado: elegir(["rapado", "corto", "calvo"], s, 1), barba: elegir(["corta", "larga"], s, 3), pelo: elegir(["negro", "cobrizo", "castano"], s, 8), piel: elegir(["morena", "clara", "oliva"], s, 7), sombrero: "ninguno", ropa: { torso: TT("gris"), manga: null, pierna: TT("marron"), bota: CUERO, guante: CUERO, cinturon: CUERO, delantal: CUERO }, arma: "martillo" }),
    herrera: s => ({ cuerpo: "fornido", peinado: elegir(["coleta", "recogido"], s, 1), pelo: elegir(["negro", "cobrizo", "rojo"], s, 8), piel: elegir(["morena", "clara", "canela"], s, 7), boca: FLOR, sombrero: "panuelo", panueloRam: TT("granate"), ropa: { torso: TT("gris"), manga: null, pierna: TT("marron"), bota: CUERO, guante: CUERO, cinturon: CUERO, delantal: CUERO }, arma: "martillo" }),
    anciana: s => ({ cuerpo: "bajo", peinado: "recogido", pelo: "canoso", arrugas: true, sombrero: elegir(["ninguno", "panuelo"], s, 9), panueloRam: TT("violeta"), ropa: { torso: TT(elegir(["violeta", "marron", "azul"], s, 2)), manga: TT(elegir(["violeta", "marron", "azul"], s, 2)), bota: CUERO, falda: true, bufanda: TT("ocre") }, objeto: "baston_viejo" }),
    anciano: s => ({ cuerpo: "bajo", peinado: "calvo", pelo: "canoso", barba: "larga", arrugas: true, sombrero: "ninguno", ropa: { torso: TT(elegir(["marron", "azul", "gris"], s, 2)), manga: TT(elegir(["marron", "azul", "gris"], s, 2)), pierna: null, bota: CUERO, tunica: true, cinturon: CUERO }, objeto: "baston_viejo" }),
    caballero: s => ({ escudo: true, penacho: true, cuerpo: "fornido", peinado: "corto", sombrero: elegir(["yelmo", "cuernos"], s, 9), tela: TT(elegir(["azul", "granate", "celeste"], s, 2)), ropa: { torso: ACERO, manga: ACERO, pierna: ACERO, bota: ACERO, guante: ACERO, armadura: "placa", tabardo: TT(elegir(["azul", "granate", "celeste"], s, 2)), cinturon: CUERO }, capa: TT(elegir(["azul", "granate", "celeste"], s, 2)), arma: "espada" }),
    bruja: s => ({ peinado: elegir(["largo", "melena"], s, 1), pelo: elegir(["negro", "violeta", "rojo", "verde"], s, 8), piel: elegir(["palida", "verde", "clara"], s, 7), boca: R0.tela.violeta, ojos: "verde", sombrero: "puntiagudo", tela: TT(elegir(["purpura", "negro", "violeta"], s, 2)), ropa: { torso: TT(elegir(["purpura", "negro", "violeta"], s, 2)), manga: TT(elegir(["purpura", "negro", "violeta"], s, 2)), pierna: null, bota: NEGRO_R, tunica: true, ribete: ORO, mangaAncha: true }, objeto: "escoba" }),
    explorador: s => ({ peinado: elegir(["corto", "coleta", "puntas"], s, 1), barba: elegir(["ninguna", "corta"], s, 3), sombrero: "capucha", capuchaRam: TT(elegir(["bosque", "oliva", "marron"], s, 2)), tela: TT(elegir(["bosque", "oliva", "marron"], s, 2)), ropa: { torso: TT(elegir(["bosque", "oliva"], s, 4)), manga: TT(elegir(["bosque", "oliva"], s, 4)), pierna: CUERO, bota: CUERO, cinturon: CUERO, bandolera: true }, capa: TT(elegir(["bosque", "oliva", "marron"], s, 2)), arma: "arco", clase: "explorador" }),
    fantasma: s => Object.assign(TIPOS.encapuchado(s), { espectral: true, brilloOjos: LUZAZUL }),
    driada: s => ({ esbelto: true, cuerpo: "esbelto", peinado: "melena", pelo: elegir(["verde", "miel"], s, 8), piel: elegir(["esmeralda", "oliva", "verde"], s, 7), ojos: "ambar", boca: FLOR, sombrero: "corona_flores", raza: "elfo", ropa: { torso: HOJA, manga: null, bota: null, falda: true }, objeto: "flor" }),
    gnomo: s => ({ cuerpo: "bajo", raza: "gnomo", peinado: "corto", pelo: "canoso", barba: "larga", sombrero: "puntiagudo", tela: TT(elegir(["granate", "azul", "verde"], s, 2)), ropa: { torso: TT(elegir(["azul", "ocre", "verde"], s, 4)), manga: TT(elegir(["azul", "ocre", "verde"], s, 4)), pierna: TT("marron"), bota: CUERO, cinturon: CUERO }, accesorio: "gafas", objeto: "bolsa" }),
    planar: s => ({ piel: elegir(["violeta", "azul", "ceniza"], s, 7), peinado: "largo", pelo: elegir(["platino", "azul", "violeta"], s, 8), brilloOjos: LUZAZUL, sombrero: "diadema", ropa: { torso: TT(elegir(["celeste", "purpura", "turquesa"], s, 2)), manga: TT(elegir(["celeste", "purpura", "turquesa"], s, 2)), pierna: null, bota: NEGRO_R, tunica: true, ribete: ORO, mangaAncha: true }, objeto: "orbe_pnj" }),
    pnj: s => TIPOS.aldeano(s)
  };
  function TT(n) { const T = RAMP().tela; return T[n] || R0.tela[n] || T.marron || R0.tela.terracota; }
  /* Variantes: la mercadera (Brunilda y compañía) y el herrero enano, bajo y ancho. */
  TIPOS.mercadera = sd => Object.assign(TIPOS.mercader(sd), { cuerpo: "normal", barba: "ninguna", peinado: elegir(["trenzas", "recogido", "coleta"], sd, 1), pelo: elegir(["cobrizo", "castano", "negro", "miel"], sd, 8), boca: FLOR, sombrero: "panuelo", panueloRam: TT(elegir(["purpura", "granate", "turquesa"], sd, 4)) });
  TIPOS.herrero_enano = sd => Object.assign(TIPOS.herrero(sd), { cuerpo: "ancho", raza: "enano", barba: "larga", pelo: elegir(["cobrizo", "rojo", "castano"], sd, 8) });
  const TIPOS_PNJ = Object.keys(TIPOS);
  function descripcionPnj(tipo, semilla) {
    const R = RAMP();
    const fn = TIPOS[tipo] || TIPOS.pnj;
    const s = (semilla | 0) + 1;
    const P = fn(s);
    const raza = P.raza || "humano";
    const piel = R.piel[P.piel] || R.piel[elegir(["clara", "oliva", "morena", "clara", "oscura", "canela"], s, 13)] || R0.piel.clara;
    const pelo = R.pelo[P.pelo] || R.pelo[elegir(["castano", "negro", "rubio", "cobrizo", "castano"], s, 14)] || R0.pelo.castano;
    const ojos = (R.ojos || {})[P.ojos || elegir(["castano", "azul", "verde", "castano", "gris"], s, 15)] || ["#1b1210", "#3a2214", "#6b3e1e", "#a06a3a", "#d0a070"];
    const ropa = Object.assign({ torso: TT("marron"), manga: TT("marron"), pierna: TT("marron"), bota: CUERO }, P.ropa || {});
    if (ropa.falda && ropa.bota === null) ropa.bota = piel;
    const rz = rasgosRaza(raza);
    let objeto = P.objeto && P.objeto !== "ninguno" ? P.objeto : null, arma = P.arma || "ninguna";
    if (objeto === "orbe_pnj") { objeto = null; arma = "orbe"; }
    return Object.assign({}, P, {
      raza, clase: P.clase || "llano", cuerpo: P.cuerpo || "normal", piel, pelo, ojos, peinado: P.peinado || "corto", barba: P.barba || "ninguna",
      sombrero: P.sombrero || "ninguno", capa: P.capa || null, arma, accesorio: P.accesorio || "ninguno", ropa, rz, tela: P.tela || ropa.torso,
      objeto, espectral: !!P.espectral
    });
  }
  const cacheP = new Map();
  function pnj(tipo = "pnj", dir = "abajo", frame = 0, semilla = 0, opts = {}) {
    const k = tipo + "|" + semilla + "|" + (opts.espectral ? 1 : 0);
    let D = cacheP.get(k);
    if (!D) { D = descripcionPnj(tipo, semilla); if (opts.espectral) D.espectral = true; if (cacheP.size > 200) cacheP.clear(); cacheP.set(k, D); }
    return dibujar(D, dir, opts.pose === "andar" ? "andar" : "quieto", frame);
  }

  /* Clave del PNJ (y nombre o título de la escena, si se tiene) → arquetipo. */
  const PALABRAS = [
    [/tabernera|posadera|camarera|mesonera/, "tabernera"], [/tabernero|posadero|mesonero|cervecer/, "tabernero"],
    [/encapuchada|hechicera|vidente|adivina|profetisa|sacerdotisa/, "encapuchada"], [/encapuchado|forastero|desconocido|extra[nñ]o|vigia|vigía|tiz[oó]n/, "encapuchado"],
    [/guardia|centinela|soldado|alguacil|carcelero/, "guardia"], [/caballero|escudero|paladin|paladín|capit[aá]n/, "caballero"],
    [/brunilda|mercadera|tendera|vendedora|buhonera|comerciante de/, "mercadera"], [/mercader|buhoner|comerciante|tendero|vendedor|tesorero|cambista/, "mercader"], [/monje|fraile|sacerdote|cl[eé]rigo|abad|ermita[nñ]o|enterrador|sabio/, "monje"],
    [/herrera|forjadora/, "herrera"], [/herrero|forjador|minero|mineros|picapedrero/, "herrero"], [/bruja|curandera|herbolaria/, "bruja"],
    [/anciana|abuela|vieja/, "anciana"], [/anciano|abuelo|viejo/, "anciano"], [/ni[nñ]o|ni[nñ]a|chico|chica|cr[ií]o|muchach|hija|hijo/, "nino"],
    [/bardo|juglar|trovador|m[uú]sico|laud|laúd|canci[oó]n|vals|dama/, "bardo"], [/explorador|cartograf|cart[oó]graf|cazador|guia|guía|rastreador|pescador/, "explorador"],
    [/aldeana|granjera|campesina|pastora|lechera|reina|aldara/, "aldeana"], [/aldeano|granjero|campesino|pastor|labrador|padre/, "aldeano"],
    [/dr[ií]ada|ninfa/, "driada"], [/gnomo|fizwick|inventor/, "gnomo"], [/planar|otro plano/, "planar"]
  ];
  function tipoDe(clave = "", nombre = "", texto = "") {
    const t = tipoBase(clave, nombre), x = (String(nombre || "") + " " + String(texto || "")).toLowerCase();
    return /\benan[oa]s?\b/.test(x) && TIPOS[t + "_enano"] ? t + "_enano" : t;
  }
  function tipoBase(clave = "", nombre = "") {
    const n = String(nombre || "").toLowerCase();
    for (const [re, tipo] of PALABRAS) if (n && re.test(n)) return tipo;
    const c = String(clave || "").toLowerCase();
    const directo = { tabernero: "tabernero", forastero: "encapuchado", mercader: "mercader", driada: "driada", gnomo: "gnomo", fantasma: "fantasma", herrero: "herrero", planar: "planar" };
    if (directo[c]) return directo[c];
    if (TIPOS[c]) return c;
    for (const [re, tipo] of PALABRAS) if (re.test(c)) return tipo;
    return "pnj";
  }

  /* Sombra elíptica plana (un solo tono translúcido, esquinas recortadas), a la escala del sprite. */
  const cacheS = new Map();
  function sombra(ancho = 14) {
    const w = Math.max(4, Math.round(ancho)), h = Math.max(3, Math.round(ancho * 0.32));
    const k = w + "x" + h;
    if (cacheS.has(k)) return cacheS.get(k);
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const c = cv.getContext("2d");
    c.fillStyle = "rgba(10,4,14,0.38)";
    for (let y = 0; y < h; y++) {
      const dy = (y + 0.5 - h / 2) / (h / 2), half = (w / 2) * Math.sqrt(Math.max(0, 1 - dy * dy));
      const x0 = Math.round(w / 2 - half), x1 = Math.round(w / 2 + half);
      if (x1 > x0) c.fillRect(x0, y, x1 - x0, 1);
    }
    cacheS.set(k, cv);
    return cv;
  }

  window.PJ_CEN = { W, H, ESCALA, PIE, heroe, pnj, tipoDe, TIPOS_PNJ, frames, sombra };
})();
