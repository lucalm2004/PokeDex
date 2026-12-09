/* Dados y Mazmorras · personajes que andan por los mapas en vista cenital 3/4, al estilo 16 bits moderno
   (Chained Echoes, Sea of Stars): cabeza grande (unas 2,5 cabezas de alto), mata de pelo con banda de brillo,
   contorno selectivo (tono más hondo del color vecino, no negro puro), sombreado de 4-5 tonos con la luz arriba
   a la izquierda, brillos especulares en el metal y cara legible (ojos con brillo y rubor).
   window.PJ_CEN = { W, H, ESCALA, PIE, heroe, pnj, tipoDe, TIPOS_PNJ, frames, sombra }
   · Se dibuja a doble densidad: rejilla de W×H = 48×64 pintada a ESCALA 0,5, así que en el búfer del escenario
     (SS = 2) cada píxel del sprite es exactamente un píxel físico y la huella en el mapa es de 24×32 (como el
     héroe cenital antiguo). La suela está en la fila PIE (60): dibuja con y = pie − PIE·ESCALA.
   · heroe(look, dir, frame, pose) → Rejilla 48×64. dir: "abajo" | "arriba" | "izquierda" | "derecha".
       pose "andar" (por defecto): frame 0..3 (0 = quieto, 1 = paso izquierdo, 2 = cruce, 3 = paso derecho).
       pose "quieto": frame 0..1 (respiración: el cuerpo baja medio píxel). Cualquier entero vale (módulo).
       Acepta el mismo look que HEROES_CHIBI (raza, clase, piel, pelo, tela, ojos, peinado, barba, sombrero, capa,
       accesorio, arma, cuerpo); lo que falte toma el valor de la raza o la clase con HEROES_CHIBI.normalizar.
   · pnj(tipo, dir, frame, semilla, opts) → Rejilla 48×64 de un vecino del lugar (TIPOS_PNJ). semilla cambia sus
       colores de forma determinista; opts.pose como en heroe; opts.espectral lo pinta translúcido (fantasmas).
   · tipoDe(clave, nombre) → tipo de TIPOS_PNJ para una clave de PNJ (tabernero, forastero, fantasma...) y, si se
       da, el nombre o título de la escena ("La tabernera", "El juglar sin laúd"...).
   · frames = { andar: 4, quieto: 2 }.
   · sombra(ancho) → lienzo con la sombra elíptica suave (a doble densidad: dibújalo a ESCALA).
   Todo es determinista: nada de Math.random. */
(() => {
  "use strict";
  const { Rejilla, Capa, RAMPAS: R0 } = PX;
  const W = 48, H = 64, ESCALA = 0.5, PIE = 60;
  const frames = { andar: 4, quieto: 2 };
  const CHIBI = () => (typeof HEROES_CHIBI !== "undefined" && HEROES_CHIBI) || null;
  const RAMP = () => (CHIBI() && CHIBI().RAMPAS) || R0;

  /* ================= Rampas propias ================= */
  const OJOS = "#1b1018", BLANCO = "#fffaf0", OSC = "#120a12";
  const ACERO = ["#1d2132", "#384058", "#626e8a", "#9eabc4", "#e2e9f4"];
  const BRILLO = "#ffffff";
  const CUERO = ["#2a1410", "#4a2618", "#743f24", "#a06036", "#cc8c56"];
  const ORO = ["#4a2806", "#8a5810", "#c8901e", "#f2c63e", "#fff2a0"];
  const CUERNO = ["#1a1014", "#33222c", "#584450", "#836c76", "#b09ca2"];
  const HUESO = ["#5a4c40", "#8c7a66", "#c2ae94", "#e8dac2", "#fffaec"];
  const LOBO = ["#25242a", "#45444c", "#717078", "#a4a2a8", "#dcdade"];
  const PELLEJO = ["#241c18", "#463830", "#6e5c4e", "#9c8a76", "#d0c2ac"];
  const NEGRO_R = ["#0c0a10", "#1a1620", "#2c2634", "#433a4c", "#5e5468"];
  const BLANCO_R = ["#6a6058", "#a09484", "#d4c8b4", "#eee6d4", "#fffcf2"];
  const PAJA = ["#5a3a10", "#8a6420", "#c09a40", "#e8c868", "#fff0a8"];
  const HOJA = ["#0e2a12", "#1c4a1c", "#2e7a2a", "#56a83c", "#9ad860"];
  const FLOR = ["#7a1030", "#b8264a", "#ee5a78", "#ff98b0", "#ffe0ea"];
  const MAGIA = ["#2a0a3e", "#5a1a8a", "#9a3ad8", "#d08aff", "#fbeaff"];
  const LUZAZUL = ["#0e2a5a", "#2a5cb0", "#4e9aee", "#9ad4ff", "#f0fbff"];
  const ESPECTRO = ["#1c2c50", "#3a5a8e", "#6a9acc", "#a8d6f4", "#eafcff"];

  /* ================= Utilidades ================= */
  const K = () => new Capa(W, H);
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const pon = (g, ram, i, x, y) => g.set(x, y, ram[lim(Math.round(i), 0, ram.length - 1)], ram);
  function hash(x, y, s = 0) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const aHex = (r, g, b) => "#" + ((1 << 24) | (lim(Math.round(r), 0, 255) << 16) | (lim(Math.round(g), 0, 255) << 8) | lim(Math.round(b), 0, 255)).toString(16).slice(1);
  const cacheMez = new Map();
  function mezcla(a, b, t) {
    const k = a + b + t;
    if (cacheMez.has(k)) return cacheMez.get(k);
    if (!a || a[0] !== "#" || !b || b[0] !== "#") return a || b;
    const p = hex(a), q = hex(b), r = aHex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
    cacheMez.set(k, r);
    return r;
  }
  /* Rampa más oscura o más clara (para la pierna lejana, el interior de una capucha...). */
  const desplazar = (ram, d) => ram.map((_, i) => ram[lim(i + d, 0, ram.length - 1)]);
  const rubor = piel => mezcla(piel[3], "#ff4a5a", 0.42);

  /* Sombreado de una máscara como si fuera un volumen redondeado (elipsoide de su caja o el que se pida),
     con la luz arriba a la izquierda. o: { cx, cy, rx, ry, sesgo, hl (permite el tono 4), min, max, plano,
     borde (línea oscura donde toca lo ya pintado: true → tono 0, número → ese tono), rim (oscurece el canto
     en sombra; true por defecto) }. */
  function som(g, c, ram, o = {}) {
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return;
    const cx = o.cx !== undefined ? o.cx : (x0 + x1 + 1) / 2, cy = o.cy !== undefined ? o.cy : (y0 + y1 + 1) / 2;
    const rx = o.rx || Math.max(1, (x1 - x0 + 1) / 2), ry = o.ry || Math.max(1, (y1 - y0 + 1) / 2);
    const s = o.sesgo || 0, tope = o.hl ? 4 : 3, out = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!c.m[y * W + x]) continue;
      let t;
      if (o.plano !== undefined) t = o.plano;
      else {
        let nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        const d = nx * nx + ny * ny;
        if (d > 1) { const k = 1 / Math.sqrt(d); nx *= k; ny *= k; }
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const l = -0.52 * nx - 0.5 * ny + 0.69 * nz + s;
        t = l > 0.9 ? 4 : l > 0.55 ? 3 : l > 0.2 ? 2 : l > -0.22 ? 1 : 0;
        t = Math.min(t, tope);
        if (o.rim !== false && t > 1 && (!c.tiene(x + 1, y) || !c.tiene(x, y + 1)) && nx + ny > 0.25) t--;
      }
      if (o.min !== undefined) t = Math.max(t, o.min);
      if (o.max !== undefined) t = Math.min(t, o.max);
      if (o.borde !== undefined && o.borde !== false) {
        const b = o.borde === true ? 0 : o.borde;
        if ((!c.tiene(x + 1, y) && g.get(x + 1, y)) || (!c.tiene(x - 1, y) && g.get(x - 1, y)) || (!c.tiene(x, y + 1) && g.get(x, y + 1)) || (!c.tiene(x, y - 1) && g.get(x, y - 1))) t = Math.min(t, b);
      }
      out.push(x, y, t);
    }
    for (let i = 0; i < out.length; i += 3) pon(g, ram, out[i + 2], out[i], out[i + 1]);
  }
  /* Contorno exterior de 1 px: el tono más hondo del color vecino, oscurecido; más oscuro abajo y a la derecha. */
  function contornear(g) {
    const nuevos = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g.get(x, y)) continue;
      const ar = g.get(x, y - 1), iz = g.get(x - 1, y), ab = g.get(x, y + 1), de = g.get(x + 1, y);
      if (!(ar || iz || ab || de)) continue;
      const sombra = !!(ar || iz);
      const [sx, sy] = ar ? [x, y - 1] : iz ? [x - 1, y] : ab ? [x, y + 1] : [x + 1, y];
      const ram = g.rampa(sx, sy), base = ram && ram[0] && ram[0][0] === "#" ? ram[0] : "#2a1a20";
      nuevos.push([x, y, mezcla(base, OSC, sombra ? 0.6 : 0.3)]);
    }
    for (const [x, y, c] of nuevos) g.set(x, y, c, null);
  }

  /* ================= Medidas del cuerpo ================= */
  const MEDIDAS = {
    normal: { hy: 18, rx: 11.5, ry: 10.5, top: 29, cint: 41, cad: 44, m: 6.5, pw: 5, aw: 4 },
    esbelto: { hy: 18, rx: 11, ry: 10.5, top: 29, cint: 41, cad: 44, m: 5.5, pw: 4, aw: 3 },
    fornido: { hy: 17, rx: 12, ry: 10.5, top: 28, cint: 41, cad: 44, m: 8.5, pw: 6, aw: 5 },
    bajo: { hy: 24, rx: 11.5, ry: 10, top: 34, cint: 45, cad: 48, m: 6.5, pw: 5, aw: 4 },
    ancho: { hy: 24, rx: 12, ry: 10, top: 34, cint: 45, cad: 48, m: 8.5, pw: 6, aw: 5 },
    nino: { hy: 29, rx: 11, ry: 9.5, top: 38, cint: 47, cad: 50, m: 5.5, pw: 4, aw: 3 }
  };
  function medidas(cuerpo, oy) {
    const M = MEDIDAS[cuerpo] || MEDIDAS.normal;
    const t = Object.assign({ cuerpo, cx: 23.5, pie: PIE }, M);
    t.hy += oy; t.top += oy; t.cint += oy; t.cad += oy;
    t.L = 24 - Math.round(M.m + 0.5); t.R = 47 - t.L;
    t.ey = Math.round(t.hy + 3.6); /* fila de arriba de los ojos */
    t.flequillo = t.ey - 3; /* hasta dónde baja el flequillo en el centro (con los picos, hasta ey − 1) */
    return t;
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
    const capa = look.capa && look.capa !== "clase" ? R.tela[look.capa] || null : ["guerrero", "picaro", "explorador", "brujo"].includes(clase) ? tela : null;
    const barba = typeof look.barba === "string" ? look.barba : raza === "enano" ? "larga" : "ninguna";
    return { raza, clase, cuerpo: d[0], piel: R.piel[look.piel] || R.piel[d[1]], pelo: R.pelo[look.pelo] || R.pelo[d[2]], tela, peinado: raza === "draconido" ? "calvo" : look.peinado || "corto", barba, ojos: (R.ojos || {})[look.ojos] || null, sombrero, capa, arma, accesorio: look.accesorio || "ninguno" };
  }
  function descripcionHeroe(look = {}) {
    const R = RAMP();
    const N = CHIBI() && CHIBI().normalizar ? CHIBI().normalizar(look) : normalizarReserva(look);
    const cuerpo = MEDIDAS[look.cuerpo] ? look.cuerpo : N.cuerpo || "normal";
    const ropa = ropaClase(N.clase, N.tela, N.piel, R);
    const rz = rasgosRaza(N.raza);
    if (rz.pezunas) { ropa.pierna = N.pelo; ropa.bota = CUERNO; ropa.tunica = false; }
    if (rz.descalzo && !["guerrero", "clerigo"].includes(N.clase)) ropa.bota = N.piel;
    if (N.raza === "draconido" && ropa.tunica) ropa.bota = N.piel;
    return {
      raza: N.raza, clase: N.clase, cuerpo, piel: N.piel, pelo: N.pelo, ojos: N.ojos || (R.ojos ? R.ojos.castano : ["#1b1210", "#3a2214", "#6b3e1e", "#a06a3a", "#d0a070"]),
      peinado: N.peinado || "corto", barba: N.barba || "ninguna", sombrero: N.sombrero || "ninguno", capa: N.capa || null,
      arma: N.arma || "ninguna", accesorio: N.accesorio || "ninguno", ropa, rz, tela: N.tela,
      brilloOjos: N.clase === "brujo" && N.sombrero === "capucha" ? MAGIA : null
    };
  }

  /* ================= Dibujo ================= */
  /* Fases del paso: pie adelantado (+1 abajo) y pie levantado (−2), balanceo de brazos y bote del cuerpo. */
  function fase(pose, frame) {
    if (pose === "quieto") { const f = ((frame | 0) % 2 + 2) % 2; return { f, paso: 0, oy: f, brazo: f ? 1 : 0 }; }
    const f = ((frame | 0) % 4 + 4) % 4;
    return { f, paso: [0, 1, 0, -1][f], oy: [0, 1, 0, 1][f], brazo: 0 };
  }

  function dibujar(D, dir, pose, frame) {
    const F = fase(pose, frame);
    const t = medidas(D.cuerpo, F.oy);
    const g = new Rejilla(W, H);
    const C = { D, t, F, g, dir };
    if (dir === "izquierda" || dir === "derecha") lado(C);
    else frente(C, dir === "arriba");
    contornear(g);
    if (D.espectral) espectral(g);
    return dir === "izquierda" ? g.espejo() : g;
  }

  /* ---------------- Vista de frente y de espaldas ---------------- */
  function frente(C, espalda) {
    const { D, t, F, g } = C;
    const ro = D.ropa, cx = t.cx;
    /* Pies: el adelantado baja 1 px; el levantado sube 2. En espaldas, el adelantado es el que se aleja. */
    const sI = espalda ? -F.paso : F.paso;
    const pieI = PIE + (sI > 0 ? 1 : sI < 0 ? -2 : 0), pieD = PIE + (sI < 0 ? 1 : sI > 0 ? -2 : 0);
    /* Manos: la del lado del pie adelantado va atrás (sube), la otra adelante (baja). */
    const manoY = t.cint - 2 + F.brazo;
    const mI = manoY + (sI > 0 ? -1 : sI < 0 ? 1 : 0), mD = manoY + (sI < 0 ? -1 : sI > 0 ? 1 : 0);
    C.manos = { I: [t.L - t.aw, mI], D: [t.R + 1, mD] };
    C.pies = { I: pieI, D: pieD };

    /* 1) Detrás de todo. */
    if (!espalda) {
      if (D.capa) capaFrente(C);
      if (D.rz.cola) colaFrente(C, false);
      objetosEspalda(C, false);
      peloTrasero(C, false);
    }
    armaFrente(C, espalda, "antes");
    /* 2) Piernas y pies. */
    if (ro.tunica || ro.falda) piesTunica(C);
    else piernasFrente(C);
    /* 3) Tronco. */
    torsoFrente(C, espalda);
    /* 4) Brazos. */
    brazosFrente(C, espalda);
    /* 5) De espaldas: capa por encima del cuerpo, cola y pelo largo. */
    if (espalda) {
      if (D.rz.cola) colaFrente(C, true);
      if (D.capa) capaEspalda(C);
    }
    /* 6) Cabeza. */
    cabezaFrente(C, espalda);
    if (espalda) { objetosEspalda(C, true); }
    else if (D.peinado === "trenzas" && !tapaPelo(D)) trenza(C, "frente");
    armaFrente(C, espalda, "despues");
    if (D.objeto) objetoFrente(C, espalda);
  }

  function piernasFrente(C) {
    const { D, t, g } = C, ro = D.ropa, pw = t.pw;
    const xs = [24 - 1 - pw, 25];
    [["I", xs[0]], ["D", xs[1]]].forEach(([k, x]) => {
      const pie = C.pies[k];
      const bota = D.rz.pezunas ? 3 : D.rz.descalzo ? 3 : 5;
      const piern = K().rect(x, t.cad - 1, pw, Math.max(1, pie - bota - (t.cad - 1) + 1));
      som(g, piern, ro.pierna || D.piel, { rx: pw / 2 + 0.5, sesgo: 0.05 });
      if (D.rz.pezunas) {
        const p = K().rect(x + (k === "I" ? 0 : 1), pie - 2, pw - 1, 3);
        som(g, p, CUERNO, { borde: 1 });
        pon(g, CUERNO, 0, x + Math.floor(pw / 2), pie);
      } else if (D.rz.descalzo) {
        const p = K().rect(x - (k === "I" ? 1 : 0), pie - 2, pw + 1, 3);
        som(g, p, D.piel, { borde: 1, sesgo: 0.1 });
        for (let i = 0; i < pw; i += 2) pon(g, D.piel, 1, x - (k === "I" ? 1 : 0) + i + 1, pie);
      } else {
        const bx = x - (k === "I" ? 1 : 0);
        const b = K().rect(bx, pie - 4, pw + 1, 5).off(bx, pie - 4).off(bx + pw, pie - 4);
        som(g, b, ro.bota, { borde: 1, sesgo: 0.05 });
        for (let i = bx; i <= bx + pw; i++) pon(g, ro.bota, 0, i, pie);
        pon(g, ro.bota, 4, bx + 1, pie - 3);
      }
    });
  }
  function piesTunica(C) {
    const { D, t, g } = C, ro = D.ropa;
    for (const [k, x] of [["I", 18], ["D", 25]]) {
      const pie = C.pies[k];
      if (pie < PIE - 1) continue; /* levantado: queda bajo la túnica */
      const b = K().rect(x, pie - 3, 5, 4).off(x, pie - 3).off(x + 4, pie - 3);
      som(g, b, ro.bota || CUERO, { sesgo: 0.05 });
      for (let i = x; i < x + 5; i++) pon(g, ro.bota || CUERO, 0, i, pie);
    }
  }

  function torsoFrente(C, espalda) {
    const { D, t, F, g } = C, ro = D.ropa, cx = t.cx, L = t.L, R = t.R;
    if (ro.tunica || ro.falda) {
      const bajo = ro.falda ? 56 : 57;
      const vuelo = F.paso ? 1 : 0;
      const tu = K().poly([[L - 0.5, t.top + 1], [R + 1.5, t.top + 1], [R + 3.5 + vuelo, bajo + 1], [L - 2.5 - vuelo, bajo + 1]]).rect(L + 1, t.top, R - L - 1, 2);
      som(g, tu, ro.torso, { cx: cx - 2, cy: t.top + 8, rx: (R - L) / 2 + 4, ry: 18, sesgo: 0.08 });
      /* Pliegues verticales y bajo oscuro. */
      for (let y = t.cint + 3; y <= bajo; y++) {
        for (const px of [cx - 4.5, cx + 3.5]) if (tu.tiene(Math.round(px), y)) pon(g, ro.torso, 1, px, y);
      }
      for (let x = 0; x < W; x++) if (tu.tiene(x, bajo)) pon(g, ro.torso, ro.ribete ? 0 : 1, x, bajo);
      if (ro.ribete) { for (let x = 0; x < W; x++) if (tu.tiene(x, bajo - 1)) pon(g, ro.ribete, 3 - (x % 3 === 0 ? 1 : 0), x, bajo - 1); if (!espalda) for (let y = t.top + 3; y < bajo - 1; y++) { pon(g, ro.ribete, 3, 23, y); pon(g, ro.ribete, 2, 24, y); } }
      if (ro.delantal && !espalda) delantal(C, ro.delantal, bajo - 3);
    } else {
      const tor = K().rect(L, t.top, R - L + 1, t.cad - t.top + 1).off(L, t.top).off(R, t.top);
      if (ro.armadura === "piel") {
        som(g, tor, D.piel, { sesgo: 0.12, hl: true });
        if (!espalda) {
          /* Pectorales y abdomen marcados. */
          for (let x = L + 2; x <= R - 2; x++) if (x !== 23 && x !== 24) pon(g, D.piel, 1, x, t.top + 6);
          for (let y = t.top + 3; y < t.cint; y++) pon(g, D.piel, 1, 23 + (y > t.top + 6 ? 0 : 0), y);
          for (const y of [t.top + 8, t.top + 10]) { pon(g, D.piel, 2, 21, y); pon(g, D.piel, 2, 26, y); }
          /* Correa en bandolera. */
          for (let k = 0; k <= R - L; k++) { pon(g, CUERO, 2, L + k, t.top + 1 + Math.round(k * 0.8)); pon(g, CUERO, 1, L + k, t.top + 2 + Math.round(k * 0.8)); }
        } else for (let y = t.top + 2; y < t.cint; y++) pon(g, D.piel, 1, 23, y);
      } else {
        som(g, tor, ro.torso, { sesgo: ro.armadura === "placa" ? 0 : 0.06, hl: ro.armadura === "placa" });
      }
      if (ro.armadura === "placa") {
        /* Peto: arista central brillante y brillos especulares. */
        if (!espalda) {
          for (let y = t.top + 2; y < t.cint; y++) { pon(g, ACERO, 4, 23, y); pon(g, ACERO, 2, 24, y); }
          g.set(L + 2, t.top + 2, BRILLO, ACERO).set(L + 3, t.top + 2, BRILLO, ACERO).set(L + 2, t.top + 3, ACERO[4], ACERO);
          for (let x = L + 1; x < R; x++) pon(g, ACERO, 1, x, t.top + 7);
        } else for (let y = t.top + 2; y < t.cint; y++) pon(g, ACERO, 1, 23 + (y % 2), y);
      } else if (ro.armadura === "malla") {
        for (let y = t.top; y <= t.cad; y++) for (let x = L; x <= R; x++) if (tor.tiene(x, y) && (x + y) % 2 === 0) { const i = ACERO.indexOf(g.get(x, y)); if (i > 0) pon(g, ACERO, i - 1, x, y); }
      }
      /* Tabardo o túnica abierta por delante. */
      if (ro.tabardo) {
        const ancho = ro.armadura === "malla" ? R - L - 3 : 5;
        const x0 = Math.round(cx - ancho / 2);
        const tb = K().rect(x0, t.top + (ro.armadura === "malla" ? 2 : 3), ancho, t.cad - t.top + 2).off(x0, t.cad + 3).off(x0 + ancho - 1, t.cad + 3);
        som(g, tb, ro.tabardo, { borde: 1, sesgo: 0.1 });
        if (ro.sol && !espalda) {
          const y = t.top + 6;
          for (const [a, b, i] of [[0, 0, 4], [1, 0, 3], [0, 1, 3], [1, 1, 2], [-1, 0, 3], [2, 0, 2], [0, -1, 3], [1, -1, 3], [0, 2, 2], [1, 2, 2]]) pon(g, ORO, i, 23 + a, y + b);
        }
      }
      /* Cuello en pico de la ropa de tela. */
      if (!ro.armadura && !espalda && ro.torso !== D.piel) { pon(g, ro.torso, 0, 22, t.top); pon(g, ro.torso, 0, 25, t.top); pon(g, ro.torso, 1, 22, t.top + 1); pon(g, ro.torso, 1, 25, t.top + 1); pon(g, ro.torso, 1, 23, t.top + 2); pon(g, ro.torso, 1, 24, t.top + 2); pon(g, D.piel, 2, 23, t.top); pon(g, D.piel, 2, 24, t.top); pon(g, D.piel, 1, 23, t.top + 1); pon(g, D.piel, 1, 24, t.top + 1); }
      if (ro.botones && !espalda) for (let y = t.top + 2; y < t.cint; y += 3) { pon(g, ORO, 4, 23, y); pon(g, ORO, 2, 24, y); }
      if (ro.bandolera && !espalda) for (let k = 0; k <= R - L; k++) { pon(g, CUERO, 3, R - k, t.top + Math.round(k * 0.85)); pon(g, CUERO, 1, R - k, t.top + 1 + Math.round(k * 0.85)); }
      if (ro.bandolera && espalda) for (let k = 0; k <= R - L; k++) { pon(g, CUERO, 2, L + k, t.top + Math.round(k * 0.85)); }
      if (ro.runa && !espalda) { pon(g, MAGIA, 4, 23, t.top + 4); pon(g, MAGIA, 3, 24, t.top + 4); }
      if (ro.delantal && !espalda) delantal(C, ro.delantal, t.cad + 6);
    }
    /* Cinturón. */
    if (ro.cinturon) {
      const c = K();
      for (let x = 0; x < W; x++) for (const y of [t.cint, t.cint + 1]) if (g.get(x, y) && x >= L - (ro.tunica ? 1 : 0) && x <= R + (ro.tunica ? 1 : 0)) c.on(x, y);
      som(g, c, ro.cinturon, { max: 2, min: 1 });
      for (let x = L; x <= R; x++) pon(g, ro.cinturon, 3, x, t.cint);
      if (!espalda) { pon(g, ORO, 4, 23, t.cint); pon(g, ORO, 3, 24, t.cint); pon(g, ORO, 2, 23, t.cint + 1); pon(g, ORO, 1, 24, t.cint + 1); }
    }
    if (ro.taparrabos) {
      const tp = K().rect(20, t.cint + 2, 8, 7).off(20, t.cint + 8).off(27, t.cint + 8);
      som(g, tp, ro.taparrabos, { borde: 1 });
    }
    /* Hombreras. */
    if (ro.armadura === "placa") hombreras(C, ACERO, true);
    else if (ro.armadura === "piel") hombreras(C, LOBO, false);
    else if (ro.abullonada) hombreras(C, ro.manga, false, true);
    if (ro.bufanda && !espalda) bufanda(C, ro.bufanda);
  }
  function hombreras(C, ram, metal, abullonada) {
    const { t, g } = C;
    for (const s of [-1, 1]) {
      const x = s < 0 ? t.L - t.aw / 2 + 0.5 : t.R + t.aw / 2 + 0.5;
      const rx = abullonada ? t.aw / 2 + 1.2 : t.aw / 2 + 2, ry = abullonada ? 2.6 : 3.4;
      const h = K().ell(x - 0.5, t.top + 2, rx, ry);
      som(g, h, ram, { hl: true, borde: 1, sesgo: metal ? 0.05 : 0.1 });
      if (metal) {
        /* Canto inferior y brillo especular arriba a la izquierda. */
        const xl = Math.round(x - rx * 0.45 - 0.5), yl = Math.round(t.top + 2 - ry * 0.55);
        g.set(xl, yl, BRILLO, ram).set(xl + 1, yl, BRILLO, ram).set(xl, yl + 1, ram[4], ram);
        for (let i = Math.ceil(x - rx); i <= Math.floor(x + rx) - 1; i++) if (h.tiene(i, Math.round(t.top + 2 + ry) - 1)) pon(g, ram, 1, i, Math.round(t.top + 2 + ry) - 1);
      } else if (!abullonada) {
        for (let i = Math.ceil(x - rx); i <= x + rx; i += 2) if (h.tiene(i, Math.round(t.top + 2 + ry))) pon(g, ram, 1, i, Math.round(t.top + 2 + ry));
      }
    }
  }
  function delantal(C, ram, bajo) {
    const { t, g } = C;
    const d = K().rect(t.L + 2, t.top + 4, t.R - t.L - 3, bajo - (t.top + 4) + 1).off(t.L + 2, bajo).off(t.R - 2, bajo);
    som(g, d, ram, { borde: 1, sesgo: 0.12 });
    for (let x = t.L + 3; x < t.R - 2; x++) pon(g, ram, 1, x, t.cint + 1);
    pon(g, ram, 1, 23, bajo - 2); pon(g, ram, 1, 23, bajo - 3);
  }
  function bufanda(C, ram) {
    const { t, g } = C;
    const b = K().rect(t.L + 1, t.top - 1, t.R - t.L - 1, 3).rect(t.R - 4, t.top + 1, 3, 6);
    som(g, b, ram, { borde: 1, sesgo: 0.1 });
  }

  function brazosFrente(C, espalda) {
    const { D, t, g } = C, ro = D.ropa;
    for (const k of ["I", "D"]) {
      const [x, my] = C.manos[k];
      const aw = t.aw;
      const ram = ro.manga || D.piel;
      const largo = my - (t.top + 1);
      const b = K().rect(x, t.top + 1, aw, largo + 1);
      if (ro.mangaAncha) { b.rect(x - (k === "I" ? 1 : 0), my - 4, aw + 1, 5); }
      som(g, b, ram, { borde: 1, sesgo: 0.05, rx: aw / 2 + 1 });
      const mano = K().rect(x, my, aw, 3).on(x + 1, my + 3).on(x + aw - 2, my + 3);
      som(g, mano, ro.guante || D.piel, { sesgo: 0.12, borde: ro.mangaAncha ? 1 : undefined, hl: !!ro.guante });
      if (ro.guante) g.set(x + (k === "I" ? 0 : 0), my, BRILLO, ro.guante);
    }
  }

  /* ---------------- Capa ---------------- */
  function capaFrente(C) {
    const { D, t, F, g } = C;
    const v = F.paso ? 1 : 0;
    const c = K().poly([[t.L - 2, t.top + 1], [t.R + 3, t.top + 1], [t.R + 4 + v, 55], [t.L - 3 - v, 55]]);
    som(g, c, desplazar(D.capa, -1), { max: 2 });
  }
  function capaEspalda(C) {
    const { D, t, F, g } = C;
    const v = F.paso;
    const fondo = 55;
    const c = K().poly([[t.L - 0.5, t.top], [t.R + 1.5, t.top], [t.R + 3 + Math.max(0, v), fondo], [t.L - 2 + Math.min(0, v), fondo]]);
    for (let x = 0; x < W; x++) if ((x + F.f) % 6 === 0) c.off(x, fondo);
    som(g, c, D.capa, { cx: t.cx - 3, cy: t.top + 6, rx: 12, ry: 20, sesgo: 0.05, borde: 1 });
    /* Pliegues. */
    for (let y = t.top + 5; y < fondo; y++) for (const x0 of [t.cx - 4.5, t.cx + 0.5, t.cx + 5.5]) {
      const x = Math.round(x0 + (y - t.top) * (x0 - t.cx) / 40);
      if (c.tiene(x, y)) pon(g, D.capa, 1, x, y);
    }
    for (let x = t.L; x <= t.R; x++) pon(g, D.capa, 3, x, t.top);
    pon(g, ORO, 4, t.L + 1, t.top + 1); pon(g, ORO, 4, t.R - 1, t.top + 1);
  }
  function colaFrente(C, espalda) {
    const { D, t, F, g } = C;
    const ram = D.piel, s = F.f === 1 || F.f === 3 ? 1 : 0;
    const c = K();
    if (espalda) c.curva(23.5, t.cad, 24, t.cad + 8, 31 + s, t.cad + 5, 2.6, 1.6);
    else c.curva(28, t.cad - 1, 35, t.cad + 3, 34 + s, t.cad - 6, 2.4, 1.4);
    som(g, c, ram, { borde: 1, sesgo: 0.1 });
    const [px, py] = espalda ? [31 + s, t.cad + 5] : [34 + s, t.cad - 6];
    const p = K().poly([[px - 2, py + 1], [px + 2, py + 1], [px, py - 3]]);
    som(g, p, ram, { min: 1, borde: 1 });
  }

  /* ---------------- Cabeza ---------------- */
  const tapaPelo = D => ["capucha", "yelmo", "cuernos", "lobo", "cofia"].includes(D.sombrero);
  function cabezaFrente(C, espalda) {
    const { D, t, g } = C;
    const cx = t.cx, hy = t.hy;
    const cab = K().ell(cx, hy, t.rx, t.ry);
    som(g, cab, D.piel, { cx: cx - 3, cy: hy - 3, rx: t.rx + 4, ry: t.ry + 4, sesgo: 0.3, borde: 1 });
    if (D.rz.escamas) escamas(C, cab);
    if (!espalda) cara(C);
    if (!espalda && D.barba !== "ninguna" && !D.rz.hocico) barba(C);
    if (!tapaPelo(D) && D.peinado !== "calvo") peloCabeza(C, espalda ? "espalda" : "frente");
    else if (D.peinado === "calvo" && !tapaPelo(D)) { pon(g, D.piel, 4, cx - 4, hy - 6); pon(g, D.piel, 4, cx - 3, hy - 6); pon(g, D.piel, 4, cx - 4, hy - 5); }
    orejas(C, espalda ? "espalda" : "frente");
    if (!espalda && D.accesorio !== "ninguno") accesorio(C);
    sombrero(C, espalda ? "espalda" : "frente");
    cuernos(C, espalda ? "espalda" : "frente");
    if (!espalda && D.rz.hocico) hocico(C);
  }
  function escamas(C, cab) {
    const { D, g } = C;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cab.tiene(x, y) && (x + y * 2) % 5 === 0 && g.get(x, y) === D.piel[3]) pon(g, D.piel, 2, x, y);
  }
  function ojo(g, ojos, x, y, brillo) {
    /* 2×3: pestaña oscura arriba, iris con brillo blanco arriba a la izquierda. */
    if (brillo) { g.set(x, y + 1, brillo[4], brillo).set(x + 1, y + 1, brillo[3], brillo).set(x, y + 2, brillo[2], brillo).set(x + 1, y + 2, brillo[2], brillo); return; }
    g.set(x, y, OJOS).set(x + 1, y, OJOS);
    g.set(x, y + 1, BLANCO).set(x + 1, y + 1, ojos[1], ojos);
    g.set(x, y + 2, ojos[3], ojos).set(x + 1, y + 2, ojos[2], ojos);
  }
  function cara(C) {
    const { D, t, g } = C;
    const cx = t.cx, ey = t.ey, p = D.piel;
    if (D.rz.hocico) {
      ojo(g, ORO, 17, ey, null); ojo(g, ORO, 29, ey, null);
      g.set(18, ey + 1, OJOS).set(30, ey + 1, OJOS);
      return;
    }
    const sombraCapucha = D.sombrero === "capucha" && (D.clase === "brujo" || D.encapuchado);
    if (sombraCapucha) {
      for (let y = Math.floor(t.hy - t.ry); y <= ey + 3; y++) for (let x = 0; x < W; x++) if (g.rampa(x, y) === p) pon(g, p, y < ey + 2 ? 0 : 1, x, y);
    }
    ojo(g, D.ojos, 18, ey, D.brilloOjos);
    ojo(g, D.ojos, 28, ey, D.brilloOjos);
    if (D.brilloOjos) return;
    /* Cejas (se ven si no hay flequillo). */
    if (D.peinado === "calvo" || D.peinado === "rapado" || D.peinado === "cresta" || D.sombrero === "yelmo" || D.sombrero === "cofia") {
      const c = D.peinado === "calvo" ? p[1] : D.pelo[1];
      g.set(17, ey - 2, c).set(18, ey - 2, c).set(19, ey - 2, c).set(28, ey - 2, c).set(29, ey - 2, c).set(30, ey - 2, c);
    }
    /* Nariz, boca y rubor. */
    pon(g, p, 2, 24, ey + 3);
    pon(g, p, 1, 23, ey + 5); pon(g, p, 1, 24, ey + 5);
    if (D.boca) { pon(g, D.boca, 2, 23, ey + 5); pon(g, D.boca, 3, 24, ey + 5); }
    const rb = rubor(p);
    g.set(16, ey + 3, rb, p).set(17, ey + 3, rb, p).set(30, ey + 3, rb, p).set(31, ey + 3, rb, p);
    if (D.rz.colmillos) { g.set(21, ey + 5, HUESO[4], HUESO).set(21, ey + 4, HUESO[3], HUESO).set(26, ey + 5, HUESO[4], HUESO).set(26, ey + 4, HUESO[3], HUESO); }
    if (D.rz.narizota) { pon(g, p, 4, 23, ey + 2); pon(g, p, 3, 24, ey + 2); pon(g, p, 3, 23, ey + 3); pon(g, p, 1, 24, ey + 4); }
    if (D.arrugas) { pon(g, p, 1, 16, ey + 1); pon(g, p, 1, 31, ey + 1); pon(g, p, 1, 21, ey + 4); pon(g, p, 1, 26, ey + 4); }
  }
  function barba(C) {
    const { D, t, g } = C;
    const ey = t.ey, cx = t.cx, pelo = D.pelo;
    const b = K();
    if (D.barba === "bigote") {
      b.rect(20, ey + 4, 8, 1).rect(19, ey + 5, 3, 1).rect(26, ey + 5, 3, 1);
    } else if (D.barba === "perilla") {
      b.rect(21, ey + 4, 6, 1).rect(22, ey + 6, 4, 2).on(23, ey + 8).on(24, ey + 8);
    } else {
      const largo = D.barba === "larga";
      b.ell(cx, ey + 4.5, t.rx - 0.8, 4.5);
      b.quitarRect(0, 0, W, ey + 3);
      if (largo) b.poly([[cx - 8, ey + 5], [cx + 8, ey + 5], [cx + 5, t.top + 11], [cx, t.top + 14], [cx - 5, t.top + 11]]);
      b.quitarRect(22, ey + 5, 4, 1);
      b.on(20, ey + 4).on(27, ey + 4);
    }
    som(g, b, pelo, { cx: cx - 2, cy: ey + 2, rx: 10, ry: 10, sesgo: 0.05, borde: 1 });
    if (D.barba === "corta" || D.barba === "larga") {
      for (let y = ey + 6; y < H; y++) for (let x = 0; x < W; x++) if (b.tiene(x, y) && x % 3 === 0 && (y + x) % 4 !== 0 && g.get(x, y) !== pelo[0]) pon(g, pelo, 1, x, y);
      pon(g, D.piel, 0, 23, ey + 5); pon(g, D.piel, 0, 24, ey + 5);
    }
  }

  /* Máscara del pelo según el peinado y la vista. */
  function mascaraPelo(C, vista) {
    const { D, t } = C;
    const cx = vista === "lado" ? t.cx - 0.5 : t.cx, hy = t.hy, rx = t.rx, ry = t.ry, ey = t.ey;
    const pz = D.peinado;
    const vol = { melena: 2.6, rizado: 2, puntas: 1.6, largo: 1.4, rapado: 0.2, cresta: 0 }[pz] !== undefined ? { melena: 2.6, rizado: 2, puntas: 1.6, largo: 1.4, rapado: 0.2, cresta: 0 }[pz] : 1.1;
    const c = K().ell(cx, hy - 1.5, rx + vol, ry + vol * 0.55);
    const largo = pz === "largo" || pz === "melena";
    if (vista === "frente") {
      for (let x = 0; x < W; x++) {
        const dx = Math.abs(x + 0.5 - cx);
        const z = [0, 1, 2, 1][((x - 4) % 4 + 4) % 4] * (pz === "puntas" ? 1.5 : 1);
        let fondo = t.flequillo + Math.round(z) - (pz === "puntas" ? 1 : 0);
        if (dx > rx - 3.5) fondo = largo ? t.top + (pz === "melena" ? 6 : 10) : hy + 4;
        else if (dx > rx - 5.5) fondo = Math.max(fondo, hy + 1);
        c.quitarRect(x, Math.ceil(fondo) + 1, 1, H);
      }
      if (largo) for (const s of [-1, 1]) c.rect(Math.round(cx + s * (rx - 1) - (s < 0 ? 2 : 1)), hy, 4, (pz === "melena" ? t.top + 6 : t.top + 10) - hy);
    } else if (vista === "espalda") {
      c.quitarRect(0, Math.ceil(hy + ry - (largo ? 0 : 2)), W, H);
      if (largo) {
        const fin = pz === "melena" ? t.top + 7 : t.top + 11;
        c.rect(Math.round(cx - rx + 1), hy, Math.round(2 * rx - 1), fin - hy);
        for (let x = 0; x < W; x++) if (((x - 4) % 4 + 4) % 4 === 0) c.off(x, fin - 1);
      }
    } else {
      /* De lado (mirando a la derecha): la cara queda libre delante, el pelo cae por detrás. */
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!c.tiene(x, y)) continue;
        const z = [0, 1, 2, 1][((x - 4) % 4 + 4) % 4];
        if (x >= cx + 1 && y > t.flequillo + z - 1) c.off(x, y);
        else if (x >= cx - 2 && x < cx + 1 && y > hy + 3) c.off(x, y);
        else if (x < cx - 2 && y > (largo ? t.top + 10 : hy + ry - 2)) c.off(x, y);
      }
      if (largo) c.rect(Math.round(cx - rx), hy, Math.round(rx) - 2, (pz === "melena" ? t.top + 6 : t.top + 10) - hy);
    }
    if (pz === "recogido") { if (vista === "lado") c.ell(cx - rx + 2.5, hy - ry + 1.5, 3.6, 3.4); else c.ell(cx, hy - ry - 1.5, 4, 3.4); }
    if (pz === "rizado") {
      for (let k = 0; k < 16; k++) {
        const a = Math.PI * (k / 15), x = cx - Math.cos(a) * (rx + 1), y = hy - 2 - Math.sin(a) * (ry + 0.5);
        c.ell(x, y, 2.2, 2.2);
      }
    }
    if (pz === "puntas") {
      for (let k = -2; k <= 2; k++) {
        const bx = cx + k * 4.6, by = hy - ry - 0.5 + Math.abs(k) * 1.8;
        c.poly([[bx - 2.8, by + 3.5], [bx + 2.8, by + 3.5], [bx + k * 2, by - 4.5 + Math.abs(k) * 0.5]]);
      }
    }
    if (pz === "cresta") {
      const cr = K().rect(Math.round(cx - 2.5), Math.round(hy - ry - 3), 6, vista === "espalda" ? Math.round(ry * 2) : Math.round(ry + 1));
      if (vista === "lado") { cr.quitarRect(0, 0, W, H); cr.ell(cx - 1, hy - ry + 0.5, rx - 1, 3.5); cr.quitarRect(0, Math.round(hy - ry + 1), W, H); }
      return { cap: cr, cx, vol: 0 };
    }
    if (pz === "rapado") { c.quitarRect(0, vista === "espalda" ? Math.round(hy + 2) : Math.round(t.ey - 3), W, H); }
    return { cap: c, cx, vol };
  }
  function peloCabeza(C, vista) {
    const { D, t, g } = C;
    const { cap, cx, vol } = mascaraPelo(C, vista);
    const pelo = D.pelo, hy = t.hy, ry = t.ry, rx = t.rx;
    /* Bajo un sombrero de ala, el flequillo queda tapado: solo asoman los mechones de los lados. */
    if ((D.sombrero === "sombrero" || D.sombrero === "puntiagudo") && vista !== "espalda") {
      const bajoAla = hy + (D.sombrero === "sombrero" ? 0.5 : -1.2);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y > bajoAla && (vista === "lado" ? x > cx - 2 : Math.abs(x + 0.5 - cx) < rx - 3.5)) cap.off(x, y);
    }
    if (D.peinado === "rapado") {
      /* Pelo al rape: una sola mancha de tono medio entre el pelo y la piel, con un brillo arriba. */
      const r = [mezcla(pelo[0], D.piel[0], 0.4), mezcla(pelo[1], D.piel[1], 0.45), mezcla(pelo[2], D.piel[2], 0.5), mezcla(pelo[3], D.piel[3], 0.55), mezcla(pelo[4], D.piel[4], 0.6)];
      som(g, cap, r, { cx: cx - 2, cy: hy - 4, rx: rx + 2, ry: ry + 3, sesgo: 0.08, borde: 1, hl: true });
      return;
    }
    som(g, cap, pelo, { cx: cx - 2, cy: hy - 4, rx: rx + vol + 2, ry: ry + 3, sesgo: 0.02, borde: 1 });
    /* Mechones: líneas oscuras que bajan hacia el flequillo cada 4 columnas. */
    if (vista !== "espalda") {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!cap.tiene(x, y)) continue;
        if (((x - 4) % 4 + 4) % 4 === 2 && y > t.flequillo - 5 && y <= t.flequillo + 2 && g.get(x, y) !== pelo[0]) pon(g, pelo, 1, x, y);
      }
    } else {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cap.tiene(x, y) && ((x - 4) % 5 + 5) % 5 === 0 && y > hy - 2 && hash(x, 3, 9) > 0.3) pon(g, pelo, 1, x, y);
    }
    /* Banda de brillo: un arco que sigue la cabeza, roto en mechones. */
    const yb0 = vista === "espalda" ? hy - ry * 0.35 : hy - ry * 0.62;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!cap.tiene(x, y)) continue;
      const u = (x + 0.5 - cx) / (rx + vol);
      const yb = yb0 + u * u * ry * 0.7;
      const dy = y - yb;
      if (u > 0.62 || u < -0.85) continue;
      const corte = ((x - 4) % 4 + 4) % 4 === 2;
      if (dy >= -0.5 && dy < 1.5 && !corte) pon(g, pelo, u < 0.3 ? 4 : 3, x, y);
      else if (dy >= -1.5 && dy < -0.5 && !corte && u < 0.2) pon(g, pelo, 3, x, y);
    }
    /* Rizos con puntos de luz. */
    if (D.peinado === "rizado") for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cap.tiene(x, y) && (x * 3 + y * 5) % 9 === 0 && g.get(x, y) === pelo[2]) pon(g, pelo, 3, x, y);
    if (D.peinado === "coleta" && vista === "espalda") coleta(C, "espalda");
    if (D.peinado === "trenzas" && vista === "espalda") trenza(C, "espalda");
  }
  /* Pelo que queda detrás del cuerpo (vista de frente: coleta o melena larga que asoma por los lados). */
  function peloTrasero(C, lado) {
    const { D, t, g } = C;
    if (tapaPelo(D) || D.peinado === "calvo") return;
    if (D.peinado === "coleta" && !lado) {
      const c = K().ell(t.cx - t.rx - 0.5, t.hy + 5, 2.5, 5.5);
      som(g, c, D.pelo, { sesgo: -0.05 });
    }
    if ((D.peinado === "largo" || D.peinado === "melena") && !lado) {
      const fin = D.peinado === "melena" ? t.top + 7 : t.top + 11;
      const c = K().rect(Math.round(t.cx - t.rx - 1), t.hy, Math.round(2 * t.rx + 2), fin - t.hy);
      som(g, c, desplazar(D.pelo, -1), { max: 2 });
    }
  }
  function coleta(C, vista) {
    const { D, t, F, g } = C;
    const c = K();
    const s = F.f % 2;
    if (vista === "espalda") c.curva(23.5, t.hy + 2, 23 + s, t.hy + 8, 24 - s, t.top + 9, 4.5, 2.5);
    else c.curva(t.cx - t.rx + 2, t.hy - 2, t.cx - t.rx - 3, t.hy + 4, t.cx - t.rx - 1 - s, t.top + 7, 4.2, 2.4);
    som(g, c, D.pelo, { borde: 1, sesgo: 0.04 });
    pon(g, D.ropa.manga || D.pelo, 3, 23, t.hy + 2);
  }
  function trenza(C, vista) {
    const { D, t, g } = C;
    const pts = vista === "espalda" ? [[23.5, t.hy + 3], [23.5, t.hy + 7], [23.5, t.hy + 11], [23.5, t.hy + 15]]
      : vista === "lado" ? [[t.cx - t.rx + 1, t.hy + 3], [t.cx - t.rx, t.hy + 7], [t.cx - t.rx, t.hy + 11]]
      : [[t.R - 1, t.hy + 6], [t.R - 1, t.hy + 10], [t.R - 1.5, t.hy + 14]];
    for (const [x, y] of pts) som(g, K().ell(x, y, 2.2, 2.2), D.pelo, { borde: 1, hl: true });
    const [x, y] = pts[pts.length - 1];
    pon(g, R0.tela.granate, 3, x - 0.5, y + 2.5); pon(g, R0.tela.granate, 2, x + 0.5, y + 2.5);
  }

  function orejas(C, vista) {
    const { D, t, g } = C;
    const o = D.rz.orejas, ey = t.ey;
    if (!o) {
      /* Orejas humanas solo si no hay pelo que las tape. */
      if ((D.peinado === "calvo" || D.peinado === "rapado" || D.peinado === "cresta") && !tapaPelo(D) && vista !== "lado") {
        for (const s of [-1, 1]) som(g, K().ell(t.cx + s * (t.rx + 0.3), ey + 1.5, 1.5, 2.2), D.piel, { borde: 1, sesgo: 0.05 });
      }
      if (D.accesorio === "pendiente" && vista === "frente") { g.set(Math.round(t.cx - t.rx), ey + 4, ORO[4], ORO).set(Math.round(t.cx - t.rx), ey + 5, ORO[2], ORO); }
      return;
    }
    const largo = o === "elfo" ? 6 : o === "gnomo" ? 3.5 : o === "satiro" ? 3 : 2;
    const sube = o === "elfo" ? 4.5 : o === "orco" ? 1 : 2.5;
    const lados = vista === "lado" ? [-1] : [-1, 1];
    for (const s of lados) {
      const bx = vista === "lado" ? t.cx - 1 : t.cx + s * (t.rx - 1.5);
      const tipx = vista === "lado" ? bx - largo : bx + s * largo;
      const e = K().poly([[bx, ey - 1], [tipx, ey - sube - 1], [bx + (vista === "lado" ? 1.5 : s * 0.5), ey + 3.5]]);
      if (vista !== "lado") e.ell(bx, ey + 1, 1.6, 2.2);
      som(g, e, D.piel, { borde: 1, sesgo: 0.08 });
      if (vista !== "espalda") pon(g, D.piel, 1, Math.round(bx + (vista === "lado" ? -1 : s)), ey + 1);
      if (D.accesorio === "pendiente" && s < 0) { g.set(Math.round(bx), ey + 4, ORO[4], ORO); }
    }
  }
  function cuernos(C, vista) {
    const { D, t, g } = C;
    const c = D.rz.cuernos;
    if (!c) return;
    const top = t.hy - t.ry;
    const ram = c === "draco" ? HUESO : c === "satiro" ? HUESO : CUERNO;
    const lados = vista === "lado" ? [-1] : [-1, 1];
    for (const s of lados) {
      const k = K();
      if (vista === "lado") {
        if (c === "draco") k.curva(t.cx - 2, top + 3, t.cx - 7, top + 1, t.cx - 11, top + 3, 3.2, 1.4);
        else if (c === "tiefling") k.curva(t.cx + 1, top + 2, t.cx - 2, top - 4, t.cx - 7, top - 2, 3.2, 1.2);
        else k.curva(t.cx + 1, top + 2, t.cx - 1, top - 1, t.cx - 3, top - 1, 2.4, 1.2);
      } else {
        const bx = t.cx + s * (t.rx * 0.45);
        if (c === "draco") k.curva(bx, top + 3, bx + s * 5, top - 1, bx + s * 7, top - 5, 3.2, 1.4);
        else if (c === "tiefling") k.curva(bx, top + 3, bx + s * 4, top - 3, bx + s * 2, top - 6, 3.4, 1.3);
        else k.curva(bx, top + 2, bx + s * 2, top - 1, bx + s * 3.5, top - 2, 2.6, 1.3);
      }
      som(g, k, ram, { borde: 1, hl: true });
    }
  }
  function hocico(C) {
    const { D, t, g } = C;
    const h = K().ell(t.cx, t.ey + 5, 5, 3.2);
    som(g, h, D.piel, { sesgo: 0.18, borde: 1, hl: true });
    g.set(21, t.ey + 4, D.piel[0]).set(26, t.ey + 4, D.piel[0]);
    for (let x = 20; x <= 27; x++) pon(g, D.piel, 1, x, t.ey + 7);
  }
  function accesorio(C) {
    const { D, t, g } = C;
    const ey = t.ey, a = D.accesorio;
    if (a === "parche") {
      for (let x = 17; x <= 20; x++) for (let y = ey - 1; y <= ey + 2; y++) g.set(x, y, NEGRO_R[x === 17 || y === ey + 2 ? 1 : 2], NEGRO_R);
      for (let k = 0; k < 6; k++) pon(g, NEGRO_R, 1, 21 + k, ey - 2 - Math.round(k * 0.5));
    } else if (a === "cicatriz") {
      for (let k = 0; k < 5; k++) pon(g, D.piel, 0, 27 + Math.round(k * 0.5), ey - 2 + k);
    } else if (a === "gafas") {
      for (const x0 of [17, 27]) { for (const [a2, b] of [[0, -1], [1, -1], [2, -1], [3, -1], [-1, 0], [-1, 1], [-1, 2], [4, 0], [4, 1], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3]]) pon(g, ORO, a2 < 1 && b < 1 ? 4 : 2, x0 + a2, ey + b); }
      for (let x = 21; x <= 26; x++) pon(g, ORO, 3, x, ey);
    } else if (a === "pecas") {
      for (const [x, y] of [[17, 4], [19, 4], [18, 5], [28, 4], [30, 4], [29, 5]]) pon(g, D.piel, 1, x, ey + y);
    } else if (a === "pintura") {
      for (let y = ey + 3; y <= ey + 5; y++) { pon(g, R0.sangre, 3, 18, y); pon(g, R0.sangre, 3, 19, y); pon(g, R0.sangre, 3, 28, y); pon(g, R0.sangre, 3, 29, y); }
    } else if (a === "bufanda") bufanda(C, R0.tela.granate);
  }

  /* ---------------- Sombreros y tocados ---------------- */
  function sombrero(C, vista) {
    const { D, t, F, g } = C;
    const s = D.sombrero, cx = vista === "lado" ? t.cx - 0.5 : t.cx, hy = t.hy, rx = t.rx, ry = t.ry, ey = t.ey;
    const top = hy - ry;
    const tela = D.tela || R0.tela.terracota;
    if (s === "capucha" || s === "lobo" || s === "cofia") {
      const ram = s === "lobo" ? PELLEJO : s === "cofia" ? ACERO : D.capuchaRam || D.capa || tela;
      const cap = K().ell(cx, hy - 1, rx + 1.3, ry + 1.2);
      /* Manto sobre los hombros. */
      cap.poly([[cx - rx, hy + 3], [cx + rx + 1, hy + 3], [t.R + 2.5, t.top + 4], [t.L - 1.5, t.top + 4]]);
      /* Hueco de la cara. */
      const hx = vista === "lado" ? cx + 4.5 : cx, hrx = vista === "lado" ? rx - 4 : rx - 2.4;
      const hyc = ey + 1.5, hry = ry - (s === "cofia" ? 3.6 : 3.1);
      if (vista !== "espalda") cap.quitarEll(hx, hyc, hrx, hry);
      if (s === "capucha") { if (vista === "espalda") cap.poly([[cx - 3, top + 1], [cx + 3, top + 1], [cx, top - 2.5]]); else if (vista === "lado") cap.poly([[cx - rx + 1, top + 3], [cx - rx + 6, top], [cx - rx - 2, top - 1]]); }
      som(g, cap, ram, { cx: cx - 2, cy: hy - 3, rx: rx + 5, ry: ry + 6, sesgo: s === "lobo" ? -0.06 : 0.08, borde: 1, hl: s === "cofia" });
      if (vista !== "espalda") {
        const y0 = Math.ceil(hyc - hry); /* primera fila libre del hueco */
        /* Mechones que asoman bajo la capucha (flequillo corto en zigzag). */
        if (s === "capucha" && D.peinado !== "calvo" && D.peinado !== "rapado" && !D.encapuchado && D.clase !== "brujo") {
          for (let x = 0; x < W; x++) for (let y = y0; y <= y0 + 2; y++) {
            if (cap.tiene(x, y) || g.rampa(x, y) !== D.piel) continue;
            const z = [0, 1, 2, 1][((x - 4) % 4 + 4) % 4];
            if (y - y0 <= z) pon(g, D.pelo, y - y0 === z ? 1 : ((x - 4) % 4 + 4) % 4 === 0 ? 2 : 3, x, y);
          }
        }
        /* Sombra de la capucha sobre la frente y canto claro del borde. */
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
          if (cap.tiene(x, y)) continue;
          if (cap.tiene(x, y - 1) && g.rampa(x, y) === D.piel) pon(g, D.piel, 1, x, y);
        }
        for (let x = 0; x < W; x++) { const y = y0 - 1; if (cap.tiene(x, y) && !cap.tiene(x, y + 1)) pon(g, ram, 3, x, y); }
      }
      if (s === "cofia") for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cap.tiene(x, y) && (x + y) % 2 === 0) { const i = ACERO.indexOf(g.get(x, y)); if (i > 0) pon(g, ACERO, i - 1, x, y); }
      if (s === "lobo") {
        /* Cabeza de lobo encima: orejas, ojos y hocico sobre la frente; colmillos en el borde del hueco. */
        for (const sx of vista === "lado" ? [-1] : [-1, 1]) {
          const ox = vista === "lado" ? cx - 3 : cx + sx * 5.5;
          som(g, K().poly([[ox - 3, top + 3], [ox + 3, top + 3], [ox + sx * 1.5, top - 3.5]]), PELLEJO, { borde: 1, hl: true });
          pon(g, R0.piel.roja, 2, ox + sx * 0.5, top + 1); pon(g, R0.piel.roja, 1, ox + sx * 0.5, top + 2);
        }
        if (vista === "frente") {
          const y0 = Math.ceil(hyc - hry);
          /* Hocico que baja sobre la frente, con la nariz negra en la punta. */
          const hoc = K().ell(cx, top + 4.5, 4.2, 3.2).rect(Math.round(cx - 3), Math.round(top + 4), 6, Math.max(2, y0 - 2 - Math.round(top + 4))).ell(cx, y0 - 2, 3, 1.6);
          som(g, hoc, PELLEJO, { borde: 1, hl: true, sesgo: 0.3, min: 2 });
          for (let y = Math.round(top + 2); y < y0 - 3; y++) pon(g, PELLEJO, 2, cx + 1.5, y);
          g.set(cx - 0.5, y0 - 2, OJOS).set(cx + 0.5, y0 - 2, OJOS).set(cx - 0.5, y0 - 3, PELLEJO[1]).set(cx + 0.5, y0 - 3, NEGRO_R[3]);
          g.set(cx - 5.5, top + 5, ORO[4], ORO).set(cx - 4.5, top + 5, OJOS).set(cx + 4.5, top + 5, ORO[4], ORO).set(cx + 3.5, top + 5, OJOS);
          for (const fx of [cx - hrx + 2.5, cx + hrx - 2.5]) { g.set(fx, y0, HUESO[4], HUESO); g.set(fx, y0 + 1, HUESO[3], HUESO); }
        } else if (vista === "lado") {
          const hoc = K().ell(cx + 4, top + 4, 4.5, 2.6);
          som(g, hoc, PELLEJO, { borde: 1, hl: true, sesgo: 0.25, min: 2 });
          g.set(cx + 8, top + 4, OJOS).set(cx + 1, top + 2, ORO[4], ORO);
        }
      }
      if (s === "capucha" && D.capa && vista !== "espalda") { pon(g, ORO, 4, cx - 0.5, t.top + 3); pon(g, ORO, 2, cx + 0.5, t.top + 3); }
      return;
    }
    if (s === "yelmo" || s === "cuernos") {
      const y = K().ell(cx, hy - 1.5, rx + 1.2, ry + 0.6);
      if (vista === "frente") {
        y.quitarRect(0, ey - 1, W, H);
        y.rect(Math.round(cx - rx - 1), ey - 1, 3, 7).rect(Math.round(cx + rx - 1), ey - 1, 3, 7); /* carrilleras */
        y.rect(23, ey - 1, 2, 5); /* nasal */
      } else if (vista === "lado") {
        for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) if (y.tiene(x, yy) && x > cx + 1 && yy >= ey - 1) y.off(x, yy);
        y.quitarRect(0, Math.round(hy + ry - 1), W, H);
      } else y.quitarRect(0, Math.round(hy + ry), W, H);
      som(g, y, ACERO, { cx: cx - 3, cy: hy - 5, rx: rx + 3, ry: ry + 2, hl: true, borde: 1 });
      /* Visera: banda de remaches y brillo especular. */
      const yv = vista === "espalda" ? hy + 2 : ey - 2;
      for (let x = 0; x < W; x++) if (y.tiene(x, yv)) pon(g, ACERO, x % 3 === 0 ? 4 : 1, x, yv);
      const xs = Math.round(cx - rx * 0.45), ys = Math.round(hy - ry * 0.6);
      g.set(xs, ys, BRILLO, ACERO).set(xs + 1, ys, BRILLO, ACERO).set(xs, ys + 1, BRILLO, ACERO).set(xs + 2, ys - 1, ACERO[4], ACERO);
      /* Penacho del color de la tela. */
      const pen = K();
      if (vista === "lado") pen.curva(cx, top - 0.5, cx - 5, top - 3, cx - 10, top + 2, 3.2, 2);
      else pen.ell(cx, top - 0.5, 1.8, 2.6);
      if (s === "yelmo") som(g, pen, tela, { borde: 1, hl: true });
      if (s === "cuernos") {
        for (const sx of vista === "lado" ? [-1] : [-1, 1]) {
          const k = K(), bx = vista === "lado" ? cx - 2 : cx + sx * (rx - 1);
          if (vista === "lado") k.curva(bx, hy - 3, bx - 6, hy - 6, bx - 5, top - 5, 3.4, 1.2);
          else k.curva(bx, hy - 3, bx + sx * 5, hy - 5, bx + sx * 4, top - 6, 3.4, 1.2);
          som(g, k, HUESO, { borde: 1, hl: true });
        }
      }
      return;
    }
    if (s === "sombrero" || s === "puntiagudo") {
      const pun = s === "puntiagudo";
      const ram = pun ? tela : D.sombreroRam || CUERO;
      const yb = hy - (pun ? 4.5 : 3.5);
      const ala = K().ell(cx, yb, rx + (pun ? 3 : 5.5), pun ? 2.6 : 3.8);
      const copa = K();
      if (pun) {
        /* Cono alto que se dobla hacia un lado en la punta. */
        const inc = vista === "lado" ? -1 : 1, alto = Math.min(16, yb - 1);
        copa.poly([[cx - 6, yb + 0.5], [cx + 6, yb + 0.5], [cx + 2.5, yb - alto * 0.55], [cx - 2, yb - alto * 0.55]]);
        copa.curva(cx + 0.2 * inc, yb - alto * 0.5, cx + 1 * inc, yb - alto - 0.5, cx + (8 + (C.F.f % 2)) * inc, yb - alto + 2.5, 5.2, 1.6);
      } else copa.ell(cx, yb - 3.5, rx - 3.5, 4).rect(Math.round(cx - rx + 3.5), Math.round(yb - 3), Math.round(2 * rx - 7), 3);
      som(g, ala, ram, { cx: cx - 3, cy: yb - 2, rx: rx + 8, ry: 6, sesgo: 0.06, borde: 1 });
      /* Sombra del ala sobre la cara. */
      for (let x = 0; x < W; x++) { const y0 = Math.ceil(yb + (pun ? 2.6 : 3.8)) + 1; if (g.rampa(x, y0) === D.piel) pon(g, D.piel, 1, x, y0); }
      for (let x = 0; x < W; x++) for (let yy = 0; yy < H; yy++) if (ala.tiene(x, yy) && !ala.tiene(x, yy + 1)) pon(g, ram, 1, x, yy);
      som(g, copa, ram, { cx: cx - 3, cy: yb - 8, rx: rx, ry: 10, sesgo: 0.06, borde: 1, hl: true });
      /* Cinta. */
      const cin = pun ? ORO : (D.cintaRam || R0.tela.granate);
      for (let x = 0; x < W; x++) for (const yy of [Math.round(yb - 1), Math.round(yb - 2)]) if (copa.tiene(x, yy)) pon(g, cin, yy === Math.round(yb - 2) ? 3 : 2, x, yy);
      if (pun && vista !== "espalda") { const xs = Math.round(cx - 2), ys = Math.round(yb - 6); pon(g, ORO, 4, xs, ys); pon(g, ORO, 3, xs + 1, ys); pon(g, ORO, 3, xs, ys + 1); pon(g, ORO, 2, xs + 1, ys + 1); }
      return;
    }
    if (s === "emplumado") {
      const ram = D.sombreroRam || (D.ropa.manga && D.ropa.manga !== tela ? D.ropa.manga : tela);
      const b = K().ell(cx - (vista === "lado" ? 1 : 1), top + 2.5, rx - 1, 4).rect(Math.round(cx - rx + 1), Math.round(top + 3), Math.round(2 * rx - 2), 3);
      som(g, b, ram, { borde: 1, hl: true, sesgo: 0.05 });
      for (let x = 0; x < W; x++) if (b.tiene(x, Math.round(top + 5))) pon(g, ram, 1, x, Math.round(top + 5));
      const p = K();
      if (vista === "lado") p.curva(cx - 2, top + 1, cx - 8, top - 4, cx - 13, top - 1, 3, 1.2);
      else p.curva(cx + 4, top + 2, cx + 9, top - 3, cx + 12, top - 6 - (F.f % 2), 3, 1.2);
      som(g, p, D.plumaRam || (tela === R0.tela.granate ? BLANCO_R : R0.tela.granate), { borde: 1, hl: true });
      return;
    }
    if (s === "panuelo") {
      const ram = D.panueloRam || R0.tela.granate;
      const p = K().ell(cx, hy - 2, rx + 1.2, ry);
      if (vista === "frente") p.quitarRect(0, Math.round(t.flequillo - 1), W, H);
      else if (vista === "lado") { for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) if (x > cx && yy > t.flequillo - 2) p.off(x, yy); p.quitarRect(0, Math.round(hy + 2), W, H); }
      else p.quitarRect(0, Math.round(hy + 3), W, H);
      if (vista !== "frente") p.poly([[cx - (vista === "lado" ? rx : 2), hy + 1], [cx - (vista === "lado" ? rx - 3 : -2), hy + 1], [cx - (vista === "lado" ? rx + 2 : 0), hy + 8]]);
      som(g, p, ram, { cx: cx - 3, cy: hy - 5, rx: rx + 3, ry: ry + 2, borde: 1, hl: true });
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p.tiene(x, y) && x % 5 === 1 && y % 4 === 1 && g.get(x, y) !== ram[0]) pon(g, ram, 4, x, y);
      return;
    }
    if (s === "corona_flores") {
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (0.1 + 0.8 * k / 6), x = cx - Math.cos(a) * (rx - 0.5), y = hy - 3 - Math.sin(a) * (ry - 3) * (vista === "espalda" ? -0.3 : 0.55);
        const col = [FLOR, PAJA, BLANCO_R][k % 3];
        som(g, K().ell(x, y, 1.6, 1.4), col, { hl: true, borde: 1 });
        pon(g, ORO, 4, x, y);
      }
      for (const [x, y] of [[cx - rx + 2, hy - 1], [cx + rx - 2, hy - 1]]) som(g, K().ell(x, y, 1.4, 1.2), HOJA, { borde: 1 });
      return;
    }
    if (s === "diadema" || s === "corona") {
      const y0 = vista === "espalda" ? hy - 2 : t.flequillo - 3;
      const c = K();
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5 - cx) / (rx + 0.5);
        if (Math.abs(u) > 1) continue;
        const yy = Math.round(y0 + u * u * 2.5);
        c.on(x, yy);
        if (s === "corona") { c.on(x, yy - 1); if (((x - 2) % 4 + 4) % 4 === 0) { c.on(x, yy - 2); c.on(x, yy - 3); } }
      }
      som(g, c, ORO, { hl: true, borde: 1, sesgo: 0.1 });
      if (vista !== "lado") { pon(g, FLOR, 3, 23, y0 - (s === "corona" ? 1 : 0)); pon(g, FLOR, 4, 24, y0 - (s === "corona" ? 1 : 0)); }
      return;
    }
  }

  /* ---------------- Armas y objetos ---------------- */
  const LARGAS = ["lanza", "baston", "baston_sol"];
  const ESPALDA = ["mandoble", "laud", "arco"];
  /* En vista de frente el arma va en la mano de la derecha de la pantalla; de espaldas, en la de la izquierda. */
  function armaFrente(C, espalda, fase) {
    const { D, t, g } = C;
    const a = D.arma;
    if (!a || a === "ninguna" || ESPALDA.includes(a)) return;
    const [hx0, hy0] = espalda ? C.manos.I : C.manos.D;
    const hx = hx0 + t.aw / 2, hy = hy0 + 1.5; /* centro de la mano */
    const s = espalda ? -1 : 1;
    if (LARGAS.includes(a)) {
      if (fase !== "antes") return;
      const x = Math.round(hx - 1), top = (a === "lanza" ? 1 : 3) + C.F.oy;
      const p = K().rect(x, top + 4, 2, PIE - 1 - top - 4);
      som(g, p, R0.madera, { rx: 1.5, sesgo: 0.05 });
      if (a === "lanza") {
        const pt = K().poly([[x - 1.5, top + 6], [x + 3.5, top + 6], [x + 1, top - 1]]);
        som(g, pt, ACERO, { hl: true, borde: 1 }); g.set(x, top + 2, BRILLO, ACERO);
        pon(g, D.tela || R0.tela.granate, 3, x, top + 7); pon(g, D.tela || R0.tela.granate, 2, x + 1, top + 7);
      } else if (a === "baston") {
        som(g, K().ell(x + 1, top + 2.5, 3, 3), LUZAZUL, { hl: true, borde: 1, sesgo: 0.2 });
        g.set(x, top + 1, BRILLO, LUZAZUL);
        som(g, K().rect(x - 1, top + 5, 4, 2), R0.madera, { borde: 1 });
      } else {
        const sol = K().ell(x + 1, top + 2.5, 3.4, 3.4);
        for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4; sol.on(x + 1 + Math.cos(ang) * 4.6, top + 2.5 + Math.sin(ang) * 4.6); }
        som(g, sol, ORO, { hl: true, borde: 1, sesgo: 0.15 });
      }
      return;
    }
    if (fase !== "despues") return;
    const x = Math.round(hx), y = Math.round(hy + 2);
    if (a === "espada" || a === "estoque" || a === "cimitarra") {
      const largo = a === "estoque" ? 13 : 11;
      const hoja = K();
      if (a === "cimitarra") hoja.curva(x, y + 1, x + s * 1, y + 7, x + s * 4, y + largo, 2.4, 1.2);
      else hoja.rect(x - (a === "estoque" ? 0 : 1), y + 1, a === "estoque" ? 1 : 2, largo).on(x - (a === "estoque" ? 0 : 0), y + largo + 1);
      som(g, hoja, ACERO, { hl: true, rx: 1, sesgo: 0.25 });
      for (let k = 2; k < largo; k += 3) g.set(x - (a === "estoque" ? 0 : 1), y + k, ACERO[4], ACERO);
      const gu = K().rect(x - 2, y, 5, 1);
      som(g, gu, ORO, { hl: true, borde: 1 });
      return;
    }
    if (a === "dagas") {
      for (const [mx, my] of [C.manos.I, C.manos.D]) {
        const dx = Math.round(mx + t.aw / 2), dy = Math.round(my + 4);
        som(g, K().rect(dx - 1, dy, 2, 5).on(dx - 1, dy + 5), ACERO, { hl: true, sesgo: 0.3 });
        som(g, K().rect(dx - 2, dy - 1, 4, 1), ORO, { borde: 1 });
      }
      return;
    }
    if (a === "martillo" || a === "maza" || a === "garrote" || a === "hacha" || a === "hoz") {
      const mango = K().rect(x - 1, y - 2, 2, 11);
      som(g, mango, R0.madera, { rx: 1.5 });
      const cab = K();
      if (a === "martillo") cab.rect(x - 4, y + 8, 8, 5);
      else if (a === "maza") { cab.ell(x - 0.5, y + 10, 3.4, 3.4); }
      else if (a === "garrote") { cab.ell(x - 0.5, y + 9, 3, 4.5); }
      else if (a === "hacha") cab.poly([[x, y + 5], [x + s * 6, y + 3], [x + s * 6.5, y + 11], [x, y + 9]]);
      else cab.curva(x, y + 8, x + s * 7, y + 6, x + s * 6, y + 12, 2.2, 1.2);
      som(g, cab, a === "garrote" ? R0.madera : ACERO, { hl: true, borde: 1 });
      if (a === "maza") for (const [ox, oy] of [[-4, 0], [3, 0], [0, -4], [0, 4]]) pon(g, ACERO, 3, x - 0.5 + ox, y + 10 + oy);
      if (a !== "garrote") g.set(x + (s < 0 ? 1 : -2), y + 9, BRILLO, ACERO);
      return;
    }
    if (a === "ballesta") {
      som(g, K().rect(x - 1, y - 1, 3, 9), R0.madera, { borde: 1 });
      som(g, K().curva(x - 5, y + 4, x + 1, y + 1, x + 6, y + 4, 2, 2), R0.madera, { borde: 1 });
      for (let i = -4; i <= 5; i++) pon(g, HUESO, 3, x + i, y + 5);
      return;
    }
    if (a === "varita") {
      som(g, K().rect(x, y, 1, 7), R0.madera, { plano: 2 });
      pon(g, LUZAZUL, 4, x, y + 7); pon(g, LUZAZUL, 3, x + 1, y + 7); pon(g, LUZAZUL, 3, x - 1, y + 7); pon(g, LUZAZUL, 3, x, y + 8);
      return;
    }
    if (a === "libro") {
      const l = K().rect(x - 3, y - 1, 6, 7);
      som(g, l, R0.tela.granate, { borde: 1, hl: true });
      for (let k = y; k < y + 5; k++) pon(g, HUESO, 4, x + 2 + (espalda ? -5 : 0), k);
      pon(g, ORO, 4, x - 1, y + 2);
      return;
    }
    if (a === "orbe") {
      const ox = x + s * 4, oy = y - 1 + (C.F.f % 2);
      som(g, K().ell(ox, oy, 3, 3), MAGIA, { hl: true, sesgo: 0.2, borde: 1 });
      g.set(ox - 1, oy - 1, BRILLO, MAGIA);
      return;
    }
    if (a === "flauta") {
      som(g, K().rect(x - 1, y, 2, 7), R0.madera, { hl: true });
      pon(g, R0.madera, 0, x - 1, y + 2); pon(g, R0.madera, 0, x - 1, y + 4);
    }
  }
  /* Arco, laúd, mandoble y aljaba: a la espalda (de frente asoman tras el hombro). */
  function objetosEspalda(C, espalda) {
    const { D, t, g } = C;
    const a = D.arma;
    const aljaba = a === "arco" || a === "ballesta" || D.clase === "explorador";
    if (espalda) {
      if (aljaba) {
        const q = K().poly([[t.L + 1, t.top - 1], [t.L + 5, t.top - 3], [t.R - 2, t.cint + 1], [t.R - 6, t.cint + 3]]);
        som(g, q, CUERO, { borde: 1, sesgo: 0.05 });
        for (const [x, y] of [[t.L + 2, t.top - 4], [t.L + 4, t.top - 5], [t.L + 5, t.top - 4]]) { pon(g, BLANCO_R, 4, x, y); pon(g, R0.tela.granate, 3, x, y - 1); }
      }
      if (a === "arco") som(g, K().curva(t.R + 2, t.top - 4, t.cx - 4, t.cx, t.L - 2, t.cint + 4, 2, 2), R0.madera, { borde: 1, hl: true });
      if (a === "mandoble") {
        const h = K().linea(t.R + 1, t.top - 6, t.L - 1, t.cint + 6, 3);
        som(g, h, ACERO, { hl: true, borde: 1, sesgo: 0.15 });
        som(g, K().linea(t.R - 2, t.top - 6, t.R + 4, t.top - 2, 2), ORO, { borde: 1 });
      }
      if (a === "laud") {
        som(g, K().ell(t.L + 4, t.cint + 1, 5, 6), R0.madera, { borde: 1, hl: true, sesgo: 0.1 });
        som(g, K().linea(t.L + 6, t.cint - 4, t.R + 1, t.top - 6, 2), CUERO, { borde: 1 });
        pon(g, NEGRO_R, 0, t.L + 4, t.cint + 1);
      }
      return;
    }
    /* De frente: lo que asoma por detrás de los hombros. */
    if (aljaba) { for (const [x, y] of [[t.L - 1, t.top - 3], [t.L + 1, t.top - 4], [t.L + 2, t.top - 3]]) { som(g, K().rect(x, y, 1, 4), CUERO, { plano: 2 }); pon(g, BLANCO_R, 4, x, y - 1); pon(g, R0.tela.granate, 3, x, y - 2); } }
    if (a === "arco") { som(g, K().curva(t.R + 5, t.top - 5, t.R + 9, t.cint - 2, t.R + 5, PIE - 6, 2, 2), R0.madera, { hl: true }); for (let y = t.top - 4; y <= PIE - 7; y++) pon(g, HUESO, 4, t.R + 5, y); }
    if (a === "mandoble") { som(g, K().linea(t.L - 1, t.top - 7, t.L + 3, t.top + 1, 2), CUERO, {}); som(g, K().linea(t.L - 3, t.top - 3, t.L + 2, t.top - 6, 2), ORO, {}); }
    if (a === "laud") { som(g, K().linea(t.R + 2, t.top - 7, t.R - 2, t.top + 2, 2), CUERO, {}); som(g, K().rect(t.R + 1, t.top - 9, 3, 3), R0.madera, {}); }
  }
  /* Objetos de los vecinos (jarra, cesta, bolsa...) en la mano libre. */
  function objetoFrente(C, espalda) {
    const { D, t, g } = C;
    const o = D.objeto;
    const [mx, my] = espalda ? C.manos.D : C.manos.I;
    const x = Math.round(mx + t.aw / 2), y = Math.round(my + 2);
    if (o === "jarra") {
      som(g, K().rect(x - 3, y - 1, 6, 6), R0.madera, { borde: 1, hl: true });
      for (let i = x - 3; i < x + 3; i++) { pon(g, ACERO, 3, i, y); pon(g, ACERO, 2, i, y + 3); }
      som(g, K().ell(x, y - 1.5, 3, 1.4), BLANCO_R, { min: 3, borde: 1 });
    } else if (o === "bolsa") {
      som(g, K().ell(x, y + 3, 3.2, 3.6), CUERO, { borde: 1, hl: true });
      pon(g, ORO, 4, x - 1, y + 2); pon(g, ORO, 3, x, y);
    } else if (o === "cesta") {
      som(g, K().rect(x - 4, y + 1, 8, 5).off(x - 4, y + 5).off(x + 3, y + 5), PAJA, { borde: 1 });
      som(g, K().curva(x - 4, y + 1, x, y - 5, x + 3, y + 1, 1, 1), PAJA, { plano: 1 });
      for (const [a, b, c] of [[-2, 0, FLOR], [1, 0, HOJA], [0, 1, R0.sangre]]) pon(g, c, 3, x + a, y + b);
      for (let i = x - 3; i < x + 3; i += 2) pon(g, PAJA, 1, i, y + 3);
    } else if (o === "baston_viejo") {
      som(g, K().rect(x - 1, y - 2, 2, PIE - y + 1).rect(x - 1, y - 3, 4, 2), R0.madera, { rx: 1.5 });
    } else if (o === "farol") {
      som(g, K().rect(x - 2, y + 2, 5, 6), CUERO, { borde: 1 });
      som(g, K().rect(x - 1, y + 3, 3, 4), R0.fuego, { min: 3, hl: true });
    } else if (o === "escoba") {
      som(g, K().rect(x - 1, y - 12, 2, 18), R0.madera, { rx: 1.5 });
      som(g, K().poly([[x - 2, y + 5], [x + 2, y + 5], [x + 4, PIE], [x - 4, PIE]]), PAJA, { borde: 1 });
    } else if (o === "pergamino") {
      som(g, K().rect(x - 2, y, 5, 7), HUESO, { borde: 1, hl: true });
      for (let k = y + 2; k < y + 6; k += 2) { pon(g, NEGRO_R, 2, x - 1, k); pon(g, NEGRO_R, 2, x, k); }
    } else if (o === "flor") {
      pon(g, HOJA, 2, x, y + 2); pon(g, HOJA, 2, x, y + 1);
      som(g, K().ell(x, y - 1, 1.6, 1.6), FLOR, { hl: true, borde: 1 });
    } else if (o === "pico") {
      som(g, K().rect(x - 1, y - 6, 2, 13), R0.madera, { rx: 1.5 });
      som(g, K().curva(x - 6, y - 4, x, y - 9, x + 6, y - 4, 2, 2), ACERO, { hl: true, borde: 1 });
    }
  }

  /* ---------------- Vista de lado (mirando a la derecha) ---------------- */
  function lado(C) {
    const { D, t, F, g } = C;
    const ro = D.ropa, cx = t.cx;
    const m = Math.max(4.5, (t.R - t.L + 1) / 2 - 1.5); /* medio ancho del tronco de perfil */
    const tL = Math.round(cx - m), tR = Math.round(cx + m) - 1;
    C.tL = tL; C.tR = tR;
    const zancada = F.paso * 3; /* pierna cercana adelante (+) o atrás (−) */
    const balanceo = -F.paso * 2;
    const manoY = t.cint - 2 + F.brazo;
    /* 1) Detrás: capa, cola, pelo largo, brazo lejano, pierna lejana. */
    if (D.capa) capaLado(C);
    if (D.rz.cola) { const c = K().curva(tL + 1, t.cad - 1, tL - 6, t.cad + 2, tL - 5 - (F.f % 2), t.cad - 6, 2.4, 1.4); som(g, c, D.piel, { borde: 1 }); som(g, K().poly([[tL - 7, t.cad - 5], [tL - 3, t.cad - 5], [tL - 5, t.cad - 9]]), D.piel, { borde: 1 }); }
    objetosLado(C, "detras");
    if (!tapaPelo(D) && (D.peinado === "largo" || D.peinado === "melena")) {
      const fin = D.peinado === "melena" ? t.top + 6 : t.top + 10;
      som(g, K().rect(Math.round(cx - t.rx), t.hy, Math.round(t.rx) - 1, fin - t.hy), desplazar(D.pelo, -1), { max: 2 });
    }
    brazoLado(C, cx - 1 - balanceo, manoY, true);
    /* 2) Piernas. */
    if (ro.tunica || ro.falda) {
      const pieA = Math.round(cx + 1 + zancada / 2), pieB = Math.round(cx - 3 - zancada / 2);
      for (const [x, lej] of [[pieB, true], [pieA, false]]) {
        const b = K().rect(x - 1, PIE - 3, 6, 4).off(x - 1, PIE - 3);
        som(g, b, lej ? desplazar(ro.bota || CUERO, -1) : ro.bota || CUERO, { borde: 1 });
      }
    } else {
      piernaLado(C, Math.round(cx - t.pw / 2 - zancada), true);
      piernaLado(C, Math.round(cx - t.pw / 2 + zancada), false);
    }
    /* 3) Tronco. */
    if (ro.tunica || ro.falda) {
      const bajo = ro.falda ? 56 : 57, v = F.paso ? 1 : 0;
      const tu = K().poly([[tL, t.top + 1], [tR + 1, t.top + 1], [tR + 3 + v, bajo + 1], [tL - 3 - v, bajo + 1]]).rect(tL + 1, t.top, tR - tL - 1, 2);
      som(g, tu, ro.torso, { cx: cx - 2, cy: t.top + 8, rx: m + 4, ry: 18, sesgo: 0.08 });
      for (let y = t.cint + 3; y <= bajo; y++) { const xp = Math.round(cx - 1 + (y - t.cint) * 0.1); if (tu.tiene(xp, y)) pon(g, ro.torso, 1, xp, y); }
      for (let x = 0; x < W; x++) if (tu.tiene(x, bajo)) pon(g, ro.torso, 1, x, bajo);
      if (ro.ribete) for (let x = 0; x < W; x++) if (tu.tiene(x, bajo - 1)) pon(g, ro.ribete, 3, x, bajo - 1);
      if (ro.delantal) som(g, K().rect(tR - 2, t.top + 4, 4, bajo - t.top - 6), ro.delantal, { borde: 1 });
    } else {
      const tor = K().rect(tL, t.top, tR - tL + 1, t.cad - t.top + 1).off(tL, t.top).off(tR, t.top).on(tR + 1, t.top + 3).on(tR + 1, t.top + 4);
      som(g, tor, ro.armadura === "piel" ? D.piel : ro.torso, { hl: ro.armadura === "placa" || ro.armadura === "piel", sesgo: 0.04 });
      if (ro.armadura === "placa") { g.set(tR - 2, t.top + 2, BRILLO, ACERO).set(tR - 1, t.top + 3, ACERO[4], ACERO); for (let x = tL; x <= tR; x++) pon(g, ACERO, 1, x, t.top + 7); }
      if (ro.armadura === "malla") for (let y = t.top; y <= t.cad; y++) for (let x = tL; x <= tR + 1; x++) if (tor.tiene(x, y) && (x + y) % 2 === 0) { const i = ACERO.indexOf(g.get(x, y)); if (i > 0) pon(g, ACERO, i - 1, x, y); }
      if (ro.tabardo) som(g, K().rect(tR - 2, t.top + 2, 3, t.cad - t.top + 3), ro.tabardo, { borde: 1 });
      if (ro.taparrabos) som(g, K().rect(tR - 3, t.cint + 2, 4, 7), ro.taparrabos, { borde: 1 });
      if (ro.delantal) som(g, K().rect(tR - 1, t.top + 4, 3, t.cad - t.top + 2), ro.delantal, { borde: 1 });
      if (ro.bandolera) for (let y = t.top; y < t.cint; y++) pon(g, CUERO, 2, Math.round(tL + (y - t.top) * 0.6), y);
    }
    if (ro.cinturon) { for (let x = tL - (ro.tunica ? 1 : 0); x <= tR + 1; x++) if (g.get(x, t.cint)) { pon(g, ro.cinturon, 3, x, t.cint); pon(g, ro.cinturon, 1, x, t.cint + 1); } pon(g, ORO, 4, tR, t.cint); }
    if (ro.bufanda) som(g, K().rect(tL, t.top - 1, tR - tL + 2, 3).rect(tL - 2, t.top, 3, 5), ro.bufanda, { borde: 1 });
    /* 4) Cabeza (encima del tronco) y brazo cercano. */
    cabezaLado(C);
    objetosLado(C, "delante");
    brazoLado(C, cx - 1 + balanceo, manoY + (F.paso ? 0 : 0), false);
    if (D.peinado === "trenzas" && !tapaPelo(D)) trenza(C, "lado");
  }
  function piernaLado(C, x, lejana) {
    const { D, t, g } = C, ro = D.ropa, pw = t.pw;
    const sube = lejana ? (C.F.paso < 0 ? 2 : 0) : (C.F.paso > 0 ? 0 : C.F.paso < 0 ? 0 : 0);
    const pie = PIE - (lejana && C.F.paso ? 1 : 0) - sube * 0;
    const osc = r => (lejana ? desplazar(r, -1) : r);
    const p = K().rect(x, t.cad - 1, pw, pie - 3 - (t.cad - 1));
    som(g, p, osc(ro.pierna || D.piel), { rx: pw / 2 + 0.5, borde: lejana ? undefined : 1 });
    if (D.rz.pezunas) { som(g, K().rect(x, pie - 2, pw, 3), CUERNO, { borde: 1 }); return; }
    if (D.rz.descalzo) { som(g, K().rect(x, pie - 2, pw + 3, 3).off(x + pw + 2, pie - 2), osc(D.piel), { borde: 1 }); return; }
    const b = K().rect(x, pie - 4, pw + 1, 5).rect(x + pw + 1, pie - 2, 2, 3).off(x + pw + 2, pie - 2);
    som(g, b, osc(ro.bota), { borde: 1 });
    for (let i = x; i <= x + pw + 2; i++) if (b.tiene(i, pie)) pon(g, ro.bota, 0, i, pie);
  }
  function brazoLado(C, x0, my, lejano) {
    const { D, t, g } = C, ro = D.ropa, aw = t.aw;
    const ram = ro.manga || D.piel;
    const osc = r => (lejano ? desplazar(r, -1) : r);
    const xh = Math.round(x0), x = Math.round(t.cx - aw / 2);
    const b = K().linea(x + aw / 2 - 0.5, t.top + 2, xh + aw / 2 - 0.5, my, aw);
    if (ro.mangaAncha) b.rect(xh - 1, my - 4, aw + 2, 4);
    som(g, b, osc(ram), { borde: lejano ? undefined : 1, rx: aw / 2 + 1, sesgo: 0.05 });
    som(g, K().rect(xh, my, aw, 3).on(xh + 1, my + 3), osc(ro.guante || D.piel), { borde: 1, sesgo: 0.1 });
    if (!lejano) {
      if (ro.armadura === "placa" || ro.armadura === "piel" || ro.abullonada) {
        const ramH = ro.armadura === "placa" ? ACERO : ro.armadura === "piel" ? LOBO : ro.manga;
        const h = K().ell(t.cx - 0.5, t.top + 2.5, aw / 2 + 2, 3.4);
        som(g, h, ramH, { hl: true, borde: 1 });
        if (ro.armadura === "placa") g.set(Math.round(t.cx - 2), t.top + 1, BRILLO, ACERO).set(Math.round(t.cx - 1), t.top + 1, BRILLO, ACERO);
      }
      armaLado(C, xh + aw / 2, my + 1.5);
    }
  }
  function armaLado(C, hx, hy) {
    const { D, g } = C;
    const a = D.arma, x = Math.round(hx), y = Math.round(hy);
    if (!a || a === "ninguna" || ESPALDA.includes(a)) { if (D.objeto) objetoLado(C, x, y); return; }
    if (LARGAS.includes(a)) {
      const top = (a === "lanza" ? 1 : 3) + C.F.oy, px = x + 1;
      som(g, K().rect(px, top + 4, 2, PIE - 1 - top - 4), R0.madera, { rx: 1.5 });
      if (a === "lanza") { som(g, K().poly([[px - 1.5, top + 6], [px + 3.5, top + 6], [px + 1, top - 1]]), ACERO, { hl: true, borde: 1 }); g.set(px, top + 2, BRILLO, ACERO); }
      else if (a === "baston") { som(g, K().ell(px + 1, top + 2.5, 3, 3), LUZAZUL, { hl: true, borde: 1, sesgo: 0.2 }); g.set(px, top + 1, BRILLO, LUZAZUL); }
      else { const sol = K().ell(px + 1, top + 2.5, 3.4, 3.4); for (let k = 0; k < 8; k++) sol.on(px + 1 + Math.cos(k * Math.PI / 4) * 4.6, top + 2.5 + Math.sin(k * Math.PI / 4) * 4.6); som(g, sol, ORO, { hl: true, borde: 1, sesgo: 0.15 }); }
      som(g, K().rect(x - 1, y - 1, 4, 3), D.ropa.guante || D.piel, { borde: 1, sesgo: 0.1 });
      return;
    }
    /* Arma corta apuntando adelante y abajo. */
    if (a === "espada" || a === "estoque" || a === "cimitarra" || a === "dagas") {
      const largo = a === "estoque" ? 13 : a === "dagas" ? 6 : 11;
      const h = K();
      if (a === "cimitarra") h.curva(x + 1, y + 1, x + 6, y + 3, x + 10, y + 8, 2.2, 1.2);
      else h.linea(x + 1, y + 1, x + 1 + largo * 0.7, y + 1 + largo * 0.7, a === "estoque" ? 1 : 2);
      som(g, h, ACERO, { hl: true, sesgo: 0.25 });
      som(g, K().linea(x - 1, y + 2, x + 2, y - 1, 1), ORO, { borde: 1 });
      return;
    }
    if (a === "martillo" || a === "maza" || a === "garrote" || a === "hacha" || a === "hoz") {
      som(g, K().linea(x, y - 1, x + 6, y + 8, 2), R0.madera, {});
      const cab = K();
      if (a === "martillo") cab.poly([[x + 3, y + 8], [x + 8, y + 5], [x + 11, y + 9], [x + 6, y + 12]]);
      else if (a === "maza") cab.ell(x + 7, y + 9, 3.2, 3.2);
      else if (a === "garrote") cab.ell(x + 7, y + 9, 3.2, 4);
      else if (a === "hacha") cab.poly([[x + 4, y + 6], [x + 10, y + 3], [x + 11, y + 10], [x + 6, y + 9]]);
      else cab.curva(x + 6, y + 8, x + 12, y + 7, x + 11, y + 2, 2.2, 1.2);
      som(g, cab, a === "garrote" ? R0.madera : ACERO, { hl: true, borde: 1 });
      if (a !== "garrote") g.set(x + 7, y + 7, BRILLO, ACERO);
      return;
    }
    if (a === "ballesta") { som(g, K().rect(x - 1, y, 10, 3), R0.madera, { borde: 1 }); som(g, K().rect(x + 7, y - 4, 2, 11), R0.madera, { borde: 1 }); return; }
    if (a === "varita") { som(g, K().linea(x + 1, y + 1, x + 6, y + 4, 1), R0.madera, { plano: 2 }); pon(g, LUZAZUL, 4, x + 7, y + 5); pon(g, LUZAZUL, 3, x + 7, y + 4); pon(g, LUZAZUL, 3, x + 8, y + 5); return; }
    if (a === "libro") { som(g, K().rect(x - 1, y - 2, 6, 7), R0.tela.granate, { borde: 1, hl: true }); for (let k = y - 1; k < y + 4; k++) pon(g, HUESO, 4, x + 4, k); return; }
    if (a === "orbe") { const oy = y - 2 + (C.F.f % 2); som(g, K().ell(x + 5, oy, 3, 3), MAGIA, { hl: true, sesgo: 0.2, borde: 1 }); g.set(x + 4, oy - 1, BRILLO, MAGIA); return; }
    if (a === "flauta") { som(g, K().linea(x, y, x + 6, y + 3, 2), R0.madera, { hl: true }); }
  }
  function objetoLado(C, x, y) {
    const { D, g } = C;
    const o = D.objeto;
    if (o === "jarra") { som(g, K().rect(x, y - 1, 6, 6), R0.madera, { borde: 1, hl: true }); som(g, K().ell(x + 3, y - 1.5, 3, 1.3), BLANCO_R, { min: 3, borde: 1 }); }
    else if (o === "bolsa") { som(g, K().ell(x + 2, y + 3, 3.2, 3.6), CUERO, { borde: 1, hl: true }); pon(g, ORO, 4, x + 1, y + 2); }
    else if (o === "cesta") { som(g, K().rect(x - 1, y + 1, 8, 5), PAJA, { borde: 1 }); pon(g, FLOR, 3, x + 1, y); pon(g, HOJA, 3, x + 4, y); }
    else if (o === "baston_viejo") som(g, K().rect(x + 1, y - 2, 2, PIE - y + 1).rect(x + 1, y - 3, 4, 2), R0.madera, { rx: 1.5 });
    else if (o === "farol") { som(g, K().rect(x, y + 2, 5, 6), CUERO, { borde: 1 }); som(g, K().rect(x + 1, y + 3, 3, 4), R0.fuego, { min: 3, hl: true }); }
    else if (o === "escoba") { som(g, K().rect(x + 1, y - 12, 2, 18), R0.madera, { rx: 1.5 }); som(g, K().poly([[x, y + 5], [x + 4, y + 5], [x + 6, PIE], [x - 2, PIE]]), PAJA, { borde: 1 }); }
    else if (o === "pergamino") som(g, K().rect(x, y, 5, 7), HUESO, { borde: 1, hl: true });
    else if (o === "flor") { pon(g, HOJA, 2, x + 2, y + 1); som(g, K().ell(x + 2, y - 1, 1.6, 1.6), FLOR, { hl: true, borde: 1 }); }
    else if (o === "pico") { som(g, K().rect(x + 1, y - 6, 2, 13), R0.madera, { rx: 1.5 }); som(g, K().curva(x - 4, y - 4, x + 2, y - 9, x + 8, y - 4, 2, 2), ACERO, { hl: true, borde: 1 }); }
  }
  function capaLado(C) {
    const { D, t, F, g } = C;
    const v = F.paso ? 2 : 0;
    const c = K().poly([[C.tL + 1, t.top], [C.tR - 1, t.top], [C.tL + 2, 55], [C.tL - 6 - v, 54]]);
    som(g, c, D.capa, { cx: C.tL, cy: t.top + 8, rx: 8, ry: 20, sesgo: 0.05 });
    for (let y = t.top + 6; y < 54; y += 1) { const x = Math.round(C.tL - 1 - (y - t.top) * (3 + v) / 26); if (c.tiene(x, y)) pon(g, D.capa, 1, x, y); }
  }
  function objetosLado(C, capa) {
    const { D, t, g } = C;
    const a = D.arma, aljaba = a === "arco" || a === "ballesta" || D.clase === "explorador";
    if (capa === "detras") {
      if (aljaba) { som(g, K().poly([[C.tL - 3, t.top - 2], [C.tL + 1, t.top - 3], [C.tL + 2, t.cint + 1], [C.tL - 2, t.cint + 2]]), CUERO, { borde: 1 }); for (const x of [C.tL - 2, C.tL, C.tL + 1]) { pon(g, BLANCO_R, 4, x, t.top - 4); pon(g, R0.tela.granate, 3, x, t.top - 5); } }
      if (a === "mandoble") som(g, K().linea(C.tL + 3, t.top - 7, C.tL - 3, t.cint + 6, 3), ACERO, { hl: true, borde: 1 });
      if (a === "laud") { som(g, K().ell(C.tL - 1, t.cint, 4, 5.5), R0.madera, { borde: 1, hl: true }); som(g, K().linea(C.tL, t.cint - 4, C.tL + 4, t.top - 7, 2), CUERO, { borde: 1 }); }
    } else if (a === "arco") {
      som(g, K().curva(C.tL - 1, t.top - 2, C.tR + 2, t.cint - 4, C.tR + 3, t.cad + 4, 2, 2), R0.madera, { borde: 1, hl: true });
    }
  }
  function cabezaLado(C) {
    const { D, t, g } = C;
    const cx = t.cx + 0.5, hy = t.hy, ey = t.ey, p = D.piel;
    const cab = K().ell(cx, hy, t.rx - 0.5, t.ry);
    som(g, cab, p, { cx: cx - 1, cy: hy - 3, rx: t.rx + 4, ry: t.ry + 4, sesgo: 0.3, borde: 1 });
    if (D.rz.escamas) escamas(C, cab);
    const fx = Math.round(cx + t.rx - 0.5); /* columna del perfil */
    if (D.rz.hocico) {
      som(g, K().ell(fx + 1, ey + 4, 4.5, 3), p, { sesgo: 0.18, borde: 1, hl: true });
      g.set(fx + 4, ey + 3, p[0]);
      for (let x = fx - 2; x <= fx + 4; x++) pon(g, p, 1, x, ey + 6);
      ojo(g, ORO, fx - 5, ey, null); g.set(fx - 4, ey + 1, OJOS);
    } else {
      /* Nariz y barbilla asoman por el perfil. */
      g.set(fx + 1, ey + 2, p[3], p).set(fx + 1, ey + 3, p[2], p);
      const sombraCapucha = D.sombrero === "capucha" && (D.clase === "brujo" || D.encapuchado);
      if (sombraCapucha) for (let y = Math.floor(hy - t.ry); y <= ey + 3; y++) for (let x = 0; x < W; x++) if (g.rampa(x, y) === p) pon(g, p, y < ey + 2 ? 0 : 1, x, y);
      if (D.brilloOjos) ojo(g, D.ojos, fx - 4, ey, D.brilloOjos);
      else {
        g.set(fx - 4, ey, OJOS).set(fx - 3, ey, OJOS).set(fx - 4, ey + 1, BLANCO).set(fx - 3, ey + 1, D.ojos[1], D.ojos).set(fx - 4, ey + 2, D.ojos[3], D.ojos).set(fx - 3, ey + 2, D.ojos[2], D.ojos);
        g.set(fx - 6, ey + 3, rubor(p), p).set(fx - 5, ey + 3, rubor(p), p);
        pon(g, p, 1, fx, ey + 5);
        if (D.rz.colmillos) g.set(fx - 1, ey + 4, HUESO[4], HUESO);
        if (D.rz.narizota) { pon(g, p, 3, fx + 1, ey + 1); pon(g, p, 3, fx + 2, ey + 2); pon(g, p, 2, fx + 2, ey + 3); }
        if (D.peinado === "calvo" || D.peinado === "rapado" || D.sombrero === "yelmo") { g.set(fx - 5, ey - 2, D.pelo[1]).set(fx - 4, ey - 2, D.pelo[1]).set(fx - 3, ey - 2, D.pelo[1]); }
      }
      if (D.barba !== "ninguna") {
        const b = K();
        if (D.barba === "bigote") b.rect(fx - 3, ey + 4, 4, 1);
        else if (D.barba === "perilla") b.rect(fx - 2, ey + 5, 3, 3);
        else { b.ell(cx + 2, ey + 4.5, t.rx - 2.5, 4.5); b.quitarRect(0, 0, W, ey + 3); b.quitarRect(0, 0, Math.round(cx - 3), H); if (D.barba === "larga") b.poly([[cx - 2, ey + 5], [fx + 1, ey + 5], [fx - 2, t.top + 12], [cx, t.top + 10]]); }
        som(g, b, D.pelo, { borde: 1, sesgo: 0.05 });
      }
      if (D.accesorio === "parche") { for (let x = fx - 5; x <= fx - 2; x++) for (let y = ey - 1; y <= ey + 2; y++) pon(g, NEGRO_R, 2, x, y); for (let k = 0; k < 9; k++) pon(g, NEGRO_R, 1, fx - 6 - k, ey - 1 - Math.round(k * 0.3)); }
      if (D.accesorio === "gafas") { for (const [a, b] of [[-5, -1], [-4, -1], [-3, -1], [-2, -1], [-6, 0], [-6, 1], [-6, 2], [-1, 0], [-1, 1], [-1, 2], [-5, 3], [-4, 3], [-3, 3], [-2, 3]]) pon(g, ORO, 3, fx + a, ey + b); for (let k = 0; k < 8; k++) pon(g, CUERO, 2, fx - 7 - k, ey); }
      if (D.accesorio === "pecas") for (const [a, b] of [[-6, 4], [-4, 4], [-5, 5]]) pon(g, p, 1, fx + a, ey + b);
      if (D.accesorio === "pintura") for (let y = ey + 3; y <= ey + 5; y++) { pon(g, R0.sangre, 3, fx - 4, y); pon(g, R0.sangre, 3, fx - 3, y); }
      if (D.accesorio === "cicatriz") for (let k = 0; k < 5; k++) pon(g, p, 0, fx - 3 + Math.round(k * 0.4), ey - 2 + k);
    }
    if (!tapaPelo(D) && D.peinado !== "calvo") { peloCabeza(C, "lado"); if (D.peinado === "coleta") coleta(C, "lado"); }
    else if (D.peinado === "calvo" && !tapaPelo(D)) { pon(g, p, 4, cx - 4, hy - 6); pon(g, p, 4, cx - 3, hy - 6); }
    /* Oreja (si no la tapa el pelo). */
    if (!D.rz.orejas && (D.peinado === "calvo" || D.peinado === "rapado" || D.peinado === "cresta") && !tapaPelo(D)) som(g, K().ell(cx - 1.5, ey + 1.5, 1.6, 2.4), p, { borde: 1, sesgo: 0.05 });
    orejas(C, "lado");
    sombrero(C, "lado");
    cuernos(C, "lado");
  }

  /* Translúcido azulado para los fantasmas (se desvanece hacia los pies). */
  function espectral(g) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = g.get(x, y);
      if (!c) continue;
      const r = g.rampa(x, y);
      let i = r ? r.indexOf(c) : -1;
      if (i < 0) { const [a, b, d] = hex(c[0] === "#" ? c : "#808080"); i = lim(Math.round(((a + b + d) / 3) / 64), 0, 4); }
      if (y > 50 && (y - 50) / 10 > ((x * 7 + y * 3) % 10) / 10) { g.quitar(x, y); continue; }
      const [a, b, d] = hex(ESPECTRO[i]);
      g.set(x, y, `rgba(${a},${b},${d},${y > 46 ? 0.6 : 0.82})`, ESPECTRO);
    }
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
    caballero: s => ({ cuerpo: "fornido", peinado: "corto", sombrero: elegir(["yelmo", "cuernos"], s, 9), tela: TT(elegir(["azul", "granate", "celeste"], s, 2)), ropa: { torso: ACERO, manga: ACERO, pierna: ACERO, bota: ACERO, guante: ACERO, armadura: "placa", tabardo: TT(elegir(["azul", "granate", "celeste"], s, 2)), cinturon: CUERO }, capa: TT(elegir(["azul", "granate", "celeste"], s, 2)), arma: "espada" }),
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

  /* Sombra elíptica suave (dos tonos de transparencia), a doble densidad. */
  const cacheS = new Map();
  function sombra(ancho = 14) {
    const w = Math.max(4, Math.round(ancho * 2)), h = Math.max(4, Math.round(ancho * 0.6)) & ~1;
    const k = w + "x" + h;
    if (cacheS.has(k)) return cacheS.get(k);
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const c = cv.getContext("2d");
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2), d = dx * dx + dy * dy;
      if (d > 1) continue;
      c.fillStyle = d < 0.45 ? "rgba(8,4,12,0.42)" : "rgba(8,4,12,0.24)";
      c.fillRect(x, y, 1, 1);
    }
    cacheS.set(k, cv);
    return cv;
  }

  window.PJ_CEN = { W, H, ESCALA, PIE, heroe, pnj, tipoDe, TIPOS_PNJ, frames, sombra };
})();
