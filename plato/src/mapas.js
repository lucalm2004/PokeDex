/* Dados y Mazmorras · mapas cenitales de lugares (vista 3/4 desde arriba, estilo 16 bits).
   window.MAPAS = { W, H, TIPOS, ALIAS, escena, anim }
   · escena(tipo, semilla, opts) → { g, entrada, ruta, puestos, reunion, pnj, pnjDir, enemigos, luces, agua, humo, efectos, tipo, ... }
       g: Rejilla 256×320 con el lugar (sin personajes: el escenario pinta héroes, PNJ y monstruos encima).
       entrada → ruta → reunion: por dónde llega el grupo (la ruta solo pisa suelo libre).
       puestos: hasta 4 sitios libres en corrillo; pnj/pnjDir: dónde está el personaje del lugar.
       opts: { acto (0..4), lugar (id de LUGARES), variante }.
   · anim(ctx, t, esc) dibuja encima (en coordenadas del mapa) llamas, brillos, humo, agua, polvo...
   Todo es determinista (hashes y PX.azar con semilla). */
(() => {
  "use strict";
  const { Rejilla, Capa, RAMPAS: R, azar } = PX;
  const W = 256, H = 320;

  /* ================= Utilidades ================= */
  function hash(x, y, s = 0) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function ruido(x, y, esc, s = 0) {
    const fx = x / esc, fy = y / esc, xi = Math.floor(fx), yi = Math.floor(fy);
    let u = fx - xi, v = fy - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, esc, s) => ruido(x, y, esc, s) * 0.62 + ruido(x, y, esc / 2.3, s + 7) * 0.38;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  /* Estilo Dragon Quest de 16 bits: nada de tramados ni degradados. Cada material tiene tonos planos
     y el valor continuo se redondea al tono más cercano (bordes duros). */
  const umbral = () => 0.5;
  const tono = (v) => lim(Math.round(v), 0, 4);
  const suave = (v) => lim(Math.round(v), 0, 4);
  /* Rejilla de baldosas de 16×16: todas las texturas repiten un patrón por baldosa. */
  const T = 16;
  const md = (a, n) => ((a % n) + n) % n;

  /* ================= Rampas ================= */
  /* Paleta saturada y limitada (oscuro de contorno, sombra, base, luz, brillo), al estilo de los
     remakes de Super Famicom: verdes vivos, tejados rojos y azules, piedra gris azulada, madera naranja. */
  const OSC = "#0a0608", BLANCO = "#fffaf0", OJOS = "#0a0608";
  const TIERRA = ["#4a2410", "#94582a", "#cc8c48", "#e8b46c", "#fadc9c"];
  const HIERBA = ["#0a3a0c", "#1e7418", "#40a828", "#6cc83c", "#b4ec6c"];
  const ARBOL = ["#041e08", "#0c4c12", "#1a7c1e", "#36aa32", "#80d858"];
  const PINO = ["#021a10", "#06401e", "#0c6a2e", "#209640", "#5cc468"];
  const AGUA = ["#081c58", "#1040a8", "#2068d8", "#4c98f4", "#d0f4ff"];
  const ADOQUIN = ["#1c1c2c", "#50546c", "#8c90a8", "#b8bccc", "#eceef6"];
  const ADOQ_C = ["#2c1a10", "#6c4c34", "#a8845c", "#ccac80", "#f0dcb4"];
  const TABLA = ["#2c1004", "#72340c", "#b0601c", "#d88a34", "#f6c068"];
  const TABLA_G = ["#2a1006", "#663012", "#9c5620", "#c47c34", "#e8aa5c"];
  const LOSA = ["#0c0c1c", "#2c3458", "#4c5c88", "#7488b8", "#b0c4e8"];
  const PIEDRA = ["#18141c", "#4c4650", "#7c7880", "#aca8ac", "#e4e0dc"];
  const SILLAR = ["#10101e", "#363a5a", "#5c648c", "#8c96bc", "#c8d0ec"];
  const SILLAR_C = ["#24140a", "#5c3a20", "#90683c", "#bc9460", "#e8cc98"];
  const LADRILLO = ["#2c0806", "#701c12", "#ac3a22", "#d8643c", "#f8a070"];
  const ENLUCIDO = ["#5c4428", "#a8865a", "#e4cc9a", "#f6e6c0", "#fffcf0"];
  const TEJA_V = ["#062206", "#145a14", "#268c22", "#4cb83c", "#98e47a"];
  const TEJA_R = ["#3c0604", "#8c140c", "#d42c1c", "#f45c34", "#ffa880"];
  const TEJA_A = ["#060c3c", "#142c94", "#2450d0", "#4c80f4", "#a4c8ff"];
  const PAJA = ["#422a04", "#8c600c", "#d09c1c", "#f0cc40", "#fff4a8"];
  const NIEVE = ["#3c5088", "#7488c4", "#b4c4ec", "#e0ecff", "#ffffff"];
  const ROCA_N = ["#10101c", "#363848", "#5c6074", "#8c90a4", "#c4c8d8"];
  const CUEVA = ["#1c0c04", "#4c2810", "#80481c", "#ac7030", "#d8a05c"];
  const ROCA_C = ["#140a04", "#3c200c", "#683c18", "#985c28", "#c8884a"];
  const BASALTO = ["#0c0606", "#2c1410", "#4c261c", "#74402c", "#a06444"];
  const CENIZA = ["#241c1c", "#4c403e", "#786a64", "#a89888", "#d8ccbc"];
  const LAVA = ["#6c0800", "#c42000", "#f46000", "#ffb420", "#fff480"];
  const OBSIDIANA = ["#08040e", "#1c1034", "#342060", "#563c94", "#9478d8"];
  const VACIO = ["#030108", "#0a0618", "#160c34", "#28185c", "#40288c"];
  const ROCA_AB = ["#140c26", "#2c1c4c", "#46307c", "#6a50b0", "#a088e4"];
  const MUSGO_AB = ["#04282a", "#08504c", "#108070", "#28b88c", "#78f0bc"];
  const SEDA = ["#383650", "#6c6a8c", "#a8a6c8", "#dcdaf0", "#ffffff"];
  const ALFOMBRA = ["#3c0010", "#8c0420", "#cc1428", "#f0443c", "#ff9478"];
  const ALF_AZUL = ["#060a3c", "#10228c", "#1c40cc", "#4870f0", "#a0c0ff"];
  const MARMOL_N = ["#0c0a14", "#1e1c30", "#323048", "#4c4a68", "#706e90"];
  const SETO = ["#042006", "#0e5210", "#1c841c", "#40b432", "#8ce468"];
  const CULTIVO = ["#3a2806", "#7a5a0c", "#c09a1c", "#ecca38", "#fff088"];
  const MADERA = ["#280e04", "#6a300c", "#a85a1a", "#d88834", "#f8c070"];
  const HIERRO = ["#0e0e18", "#383a4c", "#686c84", "#a0a4bc", "#e4e6f4"];
  const ORO = ["#4a2400", "#a05c00", "#e0a010", "#ffd840", "#fff8b8"];
  const HUESO = ["#4c4034", "#8c7c64", "#c8b898", "#ece2c8", "#ffffff"];
  const FUEGO = ["#6c1000", "#c43000", "#f47000", "#ffbc28", "#fff4a0"];
  const MARMOL = ["#585470", "#8c8aa8", "#c4c4dc", "#e8e8f8", "#ffffff"];
  const FLORES = ["#ff3048", "#ffd820", "#ffffff", "#c060ff", "#ff8c1c", "#40a0ff"];

  /* ================= Texturas de suelo (devuelven un tono 0..4; patrón regular por baldosa) ================= */
  /* Adoquinado de ciudad: piedras rectangulares de 16×8 a tresbolillo, junta oscura y canto de luz. */
  function voronoi(x, y, tx, ty, s) {
    const fy = y / ty, cy = Math.floor(fy);
    let d1 = 9, d2 = 9, id = 0, px = 0, py = 0;
    for (let j = -1; j <= 1; j++) {
      const row = cy + j, off = (row & 1) * 0.5, cx = Math.floor(x / tx - off);
      for (let i = -1; i <= 1; i++) {
        const col = cx + i;
        const ux = col + off + 0.5, uy = row + 0.5;
        const dx = x / tx - ux, dy = y / ty - uy, d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) { d2 = d1; d1 = d; id = col * 7919 + row; px = dx; py = dy; } else if (d < d2) d2 = d;
      }
    }
    return { e: d2 - d1, id, px, py };
  }
  function texAdoquin(x, y, s) {
    x = Math.floor(x); y = Math.floor(y);
    const row = Math.floor(y / 8), jy = md(y, 8), off = (row & 1) * 8, jx = md(x + off, 16);
    if (jy === 7 || jx === 15) return 1;
    if (jy === 0 || jx === 0) return 3;
    if (jy === 6 || jx === 14) return 2;
    return 2 + (jx === 4 && jy === 3 && (Math.floor((x + off) / 16) + row) % 3 === 0 ? 1 : 0);
  }
  /* Tablas de madera horizontales de 8 de alto, juntas regulares y una veta fija. */
  function texTabla(x, y, s, hp = 8) {
    x = Math.floor(x); y = Math.floor(y);
    hp = hp >= 6 ? 8 : 4;
    const row = Math.floor(y / hp), jy = md(y, hp), jx = md(x + (row & 1) * 16 + (row % 3) * 8, 32);
    if (jy === hp - 1) return 0.6;
    if (jx === 0) return 0.6;
    if (jy === 0) return 3;
    if (hp === 8 && jy === 4 && jx > 6 && jx < 18) return 1.4;
    return 2;
  }
  /* Losas cuadradas de 16×16 (o 8×8) con bisel: arriba e izquierda claras, abajo y derecha oscuras. */
  function losaInfo(x, y, s, hy = 16) {
    const t = hy <= 8 ? 8 : 16;
    x = Math.floor(x); y = Math.floor(y);
    return { row: Math.floor(y / t), col: Math.floor(x / t), jx: md(x, t), jy: md(y, t), ancho: t, hy: t };
  }
  function texLosa(x, y, s, hy = 16) {
    const L = losaInfo(x, y, s, hy), t = L.ancho;
    if (L.jx === t - 1 || L.jy === t - 1) return 0.4;
    if (L.jx === 0 || L.jy === 0) return 3;
    if (L.jx === t - 2 || L.jy === t - 2) return 1.4;
    if (t === 16 && ((L.jx === 4 && L.jy === 5) || (L.jx === 10 && L.jy === 10)) && (L.col + L.row) % 2) return 1.4;
    return 2;
  }
  /* Ladrillo / sillería para caras de muro: 16×8 con mortero oscuro y canto superior iluminado. */
  function texSillar(x, y, s, hb = 8, wb = 16) {
    x = Math.floor(x); y = Math.floor(y);
    hb = hb >= 6 ? 8 : hb >= 4 ? 5 : 4; wb = wb >= 9 ? 16 : 8;
    const row = Math.floor(y / hb), jy = md(y, hb), jx = md(x + (row & 1) * (wb >> 1), wb);
    if (jy === hb - 1 || jx === wb - 1) return 0.4;
    if (jy === 0) return 3;
    if (jx === 0) return 2.6;
    if (jy === hb - 2) return 1.6;
    return 2;
  }
  /* Hierba: verde plano con matas en «v» siempre en el mismo sitio de cada baldosa (dos dibujos). */
  const MATA_A = [[2, 4], [3, 5], [4, 4], [5, 5], [6, 4], [10, 11], [11, 12], [12, 11], [13, 12], [14, 11]];
  const MATA_B = [[9, 3], [10, 4], [11, 3], [12, 4], [13, 3], [1, 12], [2, 13], [3, 12], [4, 13], [5, 12]];
  const MATA = [new Set(MATA_A.map(([a, b]) => a + b * 16)), new Set(MATA_B.map(([a, b]) => a + b * 16))];
  const LUZ_A = new Set(MATA_A.filter((p, k) => k % 2 === 0).map(([a, b]) => a + (b - 1) * 16));
  const LUZ_B = new Set(MATA_B.filter((p, k) => k % 2 === 0).map(([a, b]) => a + (b - 1) * 16));
  function texHierba(x, y, s) {
    x = Math.floor(x); y = Math.floor(y);
    const tx = Math.floor(x / T), ty = Math.floor(y / T), k = (tx + ty * 3 + (s & 3)) % 4 < 2 ? 0 : 1, i = md(x, T) + md(y, T) * 16;
    if (MATA[k].has(i)) return 1.2;
    if ((k ? LUZ_B : LUZ_A).has(i)) return 3;
    return 2;
  }
  /* Tierra: tono plano con guijarros fijos por baldosa. */
  function texTierra(x, y, s) {
    x = Math.floor(x); y = Math.floor(y);
    const jx = md(x, T), jy = md(y, T), k = (Math.floor(x / T) + Math.floor(y / T)) & 1;
    if (k ? (jx === 4 && jy === 5) || (jx === 12 && jy === 12) : (jx === 10 && jy === 3) || (jx === 3 && jy === 11)) return 3;
    if (k ? (jx === 5 && jy === 6) || (jx === 13 && jy === 13) : (jx === 11 && jy === 4) || (jx === 4 && jy === 12)) return 1;
    if (!k && jx >= 7 && jx <= 8 && jy === 9) return 1.4;
    return 2;
  }
  /* Roca de cueva: cuatro cantos de distinto tamaño por baldosa (siempre el mismo dibujo), con grieta
     oscura entre ellos, brillo arriba a la izquierda y sombra abajo a la derecha. */
  const CANTOS = [[5, 5, 4.6, 4.2], [12.6, 4, 3.2, 3.4], [11.2, 12, 4.4, 3.6], [3.6, 12.6, 3.2, 2.8]];
  function texRoca(x, y, s, esc = 16) {
    x = Math.floor(x); y = Math.floor(y);
    const t = esc >= 11 ? 16 : 8, f = 16 / t;
    const row = Math.floor(y / t), jy = md(y, t) * f, jx = md(x + (row & 1) * (t >> 1), t) * f;
    for (const [cx, cy, rx, ry] of CANTOS) {
      const dx = (jx - cx) / (rx + 0.2), dy = (jy - cy) / (ry + 0.2), d = dx * dx + dy * dy;
      if (d > 1) continue;
      if (d > 0.55) return dx * 0.6 + dy > 0.1 ? 1 : 2.6;
      if (dx + dy < -0.6) return 3;
      return 2;
    }
    return 0.4;
  }
  /* Agua: azul plano con ondas en «⌒» siempre en el mismo sitio de la baldosa (la animación las hace brillar). */
  function texAgua(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    const jx = md(x + (Math.floor(y / 8) & 1) * 8, 16), jy = md(y, 8);
    if (jy === 3 && (jx === 4 || jx === 7)) return 3;
    if (jy === 2 && (jx === 5 || jx === 6)) return 3;
    if (jy === 3 && (jx === 5 || jx === 6)) return 1.4;
    return 2;
  }
  /* Montañas en baldosas (como el mapa del mundo de Dragon Quest): un pico triangular por baldosa,
     ladera iluminada a la izquierda, sombra a la derecha, cumbre de nieve (o ceniza) y contorno negro. */
  function texMonte(x, y, roca, cima, fondo) {
    x = Math.floor(x); y = Math.floor(y);
    const PH = 21, PW = 26, FY = 12;
    const r0 = Math.floor(y / FY);
    for (let R = r0 + 1; R >= r0 - 1; R--) {
      const yb = R * FY + FY, yt = yb - PH, jy = y - yt;
      if (jy < 0 || jy > PH) continue;
      const off = (R & 1) * (PW >> 1), col = Math.round((x - off - PW / 2) / PW), cx = col * PW + off + PW / 2;
      const dx = x - cx, t = jy / PH, half = PW / 2 * Math.pow(t, 0.8) + 0.5;
      if (Math.abs(dx) > half) continue;
      if (Math.abs(dx) > half - 1.2 || jy >= PH - 1) return [roca, 0];
      const nieve = PH * 0.36 + (md(x, 4) < 2 ? 1 : -1) * (Math.abs(dx) > 2 ? 1 : 0);
      if (jy < nieve) return [cima, dx < -0.5 ? 4 : dx < 2 ? 3 : 2];
      if (Math.abs(dx + 0.5) < 0.8 && jy < PH * 0.7) return [roca, 1];
      if (md(jy, 5) === 0 && md(x + R * 3, 7) < 3 && Math.abs(dx) < half - 3) return [roca, dx < 0 ? 2 : 0];
      return [roca, dx < 0 ? 3 : 1];
    }
    return [fondo, 1];
  }
  /* Paja: briznas cortas en diagonal, en patrón fijo. */
  function texPaja(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (md(x + y * 2, 9) === 0 && md(y, 4) !== 3) return 1;
    if (md(x - y * 2 + 4, 11) === 0 && md(y, 4) !== 1) return 3;
    return 2;
  }
  /* Nieve: blanco plano con terrones de sombra y brillos en sitios fijos. */
  function texNieve(x, y, s) { const t = texHierba(x, y, s); return t < 2 ? 2 : t > 2 ? 4 : 3; }

  /* ================= Sprites ================= */
  function sprite(w, h, fn) {
    const g = new Rejilla(w, h);
    fn(g, (a = w, b = h) => new Capa(a, b));
    g.contorno(OSC);
    return g;
  }
  /* Rellena un rectángulo con una función de tono. */
  function rell(g, x0, y0, w, h, ram, fn, liso) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const v = fn(x, y);
      if (v === null || v === undefined) continue;
      g.set(x, y, ram[liso ? suave(v, x, y) : lim(Math.round(v), 0, 4)], ram);
    }
  }
  /* Caja en 3/4: cara de arriba (alto t) y cara frontal (alto f). */
  function caja3(g, x, y, w, t, f, rTop, rFr = rTop, op = {}) {
    for (let j = 0; j < t; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, rTop[j === 0 ? 4 : (i === 0 ? 4 : 3)], rTop);
    for (let j = 0; j < f; j++) for (let i = 0; i < w; i++) {
      let v = j === 0 ? 3 : j >= f - 1 ? 1 : 2;
      if (i === w - 1 && v > 1) v--;
      g.set(x + i, y + t + j, rFr[v], rFr);
    }
    if (op.vetas) for (let j = 2; j < f - 1; j += op.vetas) for (let i = 1; i < w - 1; i++) if (hash(i, j, w) > 0.25) g.set(x + i, y + t + j, rFr[1], rFr);
  }
  /* Cilindro vertical (tonel, columna, tronco): sombreado de izquierda a derecha. */
  const CIL = u => (u < 0.12 ? 2 : u < 0.28 ? 3 : u < 0.42 ? 4 : u < 0.62 ? 3 : u < 0.84 ? 2 : 1);
  function cilindro(g, x, y, w, h, ram, aros = [], aroRam = HIERRO) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      let v = CIL(u);
      if (j >= h - 2) v = Math.max(0, v - 1);
      g.set(x + i, y + j, ram[v], ram);
    }
    for (const a of aros) for (let i = 0; i < w; i++) g.set(x + i, y + a, aroRam[Math.max(0, CIL((i + 0.5) / w) - 1)], aroRam);
  }
  function elipse(g, cx, cy, rx, ry, ram, v, borde) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / (rx + 0.3), dy = (y - cy) / (ry + 0.3), d = dx * dx + dy * dy;
      if (d > 1) continue;
      let t = typeof v === "function" ? v(x, y, d, dx, dy) : v;
      if (borde !== undefined && d > 0.6) t = (dx + dy > 0) ? borde : Math.min(4, t + 1);
      g.set(x, y, ram[lim(Math.round(t), 0, 4)], ram);
    }
  }

  /* Volumen redondo plano (copa, mata, roca): unión de elipses con tres tonos duros. */
  function bola(g, lob, ram, Rr, cy, cx) {
    const xs = lob.map(l => [l[0] - l[2] - 1, l[0] + l[2] + 1]), ys = lob.map(l => [l[1] - l[3] - 1, l[1] + l[3] + 1]);
    const xa = Math.floor(Math.min(...xs.map(a => a[0]))), xb = Math.ceil(Math.max(...xs.map(a => a[1])));
    const ya = Math.floor(Math.min(...ys.map(a => a[0]))), yb = Math.ceil(Math.max(...ys.map(a => a[1])));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      if (!lob.some(([lx, ly, rx, ry]) => { const a = (x - lx) / (rx + 0.3), b = (y - ly) / (ry + 0.3); return a * a + b * b <= 1; })) continue;
      const dx = (x - cx) / Rr, dy = (y - cy) / Rr;
      let t = 2;
      if (dx * 0.55 + dy * 0.85 > 0.42) t = 1;
      else if (Math.hypot(dx + 0.3, dy + 0.36) < 0.36) t = Math.hypot(dx + 0.4, dy + 0.46) < 0.12 ? 4 : 3;
      g.set(x, y, ram[t], ram);
    }
  }

  /* Dibujo por filas de caracteres: cada letra es un color de la paleta (punto = vacío). */
  function mapaPx(g, x0, y0, filas, pal) {
    filas.forEach((f, j) => { for (let i = 0; i < f.length; i++) { const p = pal[f[i]]; if (p) g.set(x0 + i, y0 + j, p[0], p[1]); } });
  }
  const ICONOS = {
    espada: { f: [
      ".........WW",
      "........WWs",
      ".......WWs.",
      "......WWs..",
      ".....WWs...",
      ".gg.WWs....",
      "..gWWs.....",
      "...gs......",
      "..b.gg.....",
      ".b.........",
      "o.........."], pal: () => ({ W: [HIERRO[4], HIERRO], s: [HIERRO[2], HIERRO], g: [ORO[3], ORO], b: [MADERA[1], MADERA], o: [ORO[2], ORO] }) },
    posada: { f: [
      "M...........",
      "Mhh.........",
      "MhhhRRRRRRR.",
      "MRRRRRRRRRRM",
      "MrrrrrrrrrrM",
      "MMMMMMMMMMMM",
      "M..........M"], pal: () => ({ M: [MADERA[4], MADERA], h: [BLANCO], R: [ALFOMBRA[3], ALFOMBRA], r: [ALFOMBRA[2], ALFOMBRA] }) },
    objetos: { f: [
      "...RRRR...",
      "....RR....",
      "...cccc...",
      "..cCcccc..",
      ".cCcccccs.",
      ".cCccccss.",
      ".cccccsss.",
      "..cssssss.",
      "...ssss..."], pal: () => ({ R: [ALFOMBRA[3], ALFOMBRA], c: [HUESO[3], HUESO], C: [HUESO[4], HUESO], s: [HUESO[2], HUESO] }) },
    iglesia: { f: [
      "...GO...",
      "...GO...",
      ".GGGOOO.",
      ".oooooo.",
      "...Go...",
      "...Go...",
      "...Go...",
      "...oo..."], pal: () => ({ G: [ORO[4], ORO], O: [ORO[3], ORO], o: [ORO[2], ORO] }) },
    jarra: { f: [
      ".hhhhh..",
      "hhhhhhh.",
      "cOOOOOcc",
      "cOOOOOc.c",
      "cOooOOc.c",
      "cOooOOcc.",
      "cOOOOOc..",
      ".ccccc..."], pal: () => ({ h: [BLANCO], c: [HIERRO[3], HIERRO], O: [ORO[3], ORO], o: [ORO[2], ORO] }) }
  };

  const SPR = {
    barril(v = 0, tumbado = false) {
      if (tumbado) return sprite(16, 12, (g) => {
        cilindroH(g, 2, 2, 12, 9, MADERA);
        for (const x of [4, 11]) for (let j = 0; j < 9; j++) g.set(x, 2 + j, HIERRO[j < 3 ? 3 : j < 6 ? 2 : 1], HIERRO);
        elipse(g, 2.5, 6, 2, 4.2, MADERA, 3, 1);
        g.set(2, 6, MADERA[0], MADERA);
      });
      return sprite(13, 16, (g) => {
        cilindro(g, 1, 4, 11, 11, MADERA, [2, 8], HIERRO);
        for (let j = 0; j < 11; j += 1) for (const i of [3, 6, 9]) if (j % 3 !== 0) g.set(1 + i, 4 + j, MADERA[Math.max(0, CIL((i + 0.5) / 11) - 1)], MADERA);
        elipse(g, 6, 3.5, 5.2, 2.6, MADERA, (x, y, d) => (d > 0.55 ? 2 : 3 + (hash(x, y, 4) > 0.7 ? 1 : 0)));
        for (let i = 2; i <= 10; i++) g.set(i, 3, MADERA[2], MADERA);
        if (v > 0.6) { g.set(5, 2, HIERRO[3], HIERRO).set(6, 2, HIERRO[4], HIERRO); }
      });
    },
    caja(v = 0, w = 12) {
      return sprite(w, 13, (g) => {
        caja3(g, 0, 1, w, 4, 7, MADERA, MADERA);
        for (let i = 0; i < w; i++) { g.set(i, 5, MADERA[4], MADERA); g.set(i, 11, MADERA[1], MADERA); }
        for (let j = 5; j < 12; j++) { g.set(0, j, MADERA[3], MADERA); g.set(w - 1, j, MADERA[1], MADERA); }
        for (let k = 0; k < 6; k++) { const xx = 1 + Math.round(k * (w - 3) / 5); g.set(xx, 6 + k, MADERA[1], MADERA); }
        for (let i = 1; i < w - 1; i += 4) g.set(i, 2 + (i % 2), MADERA[2], MADERA);
        if (v > 0.5) { g.set(2, 7, HIERRO[3], HIERRO); g.set(w - 3, 9, HIERRO[3], HIERRO); }
      });
    },
    saco(v = 0) {
      const ram = v > 0.5 ? R.tela.blanco : R.tela.ocre;
      return sprite(11, 11, (g, C) => {
        C().ell(5, 6.5, 4.5, 3.8).ell(5, 3, 2.4, 2).pintar(g, ram, { relieve: 3 });
        g.set(4, 1, ram[1], ram).set(5, 1, ram[1], ram).set(6, 1, ram[1], ram);
        for (let i = 3; i <= 7; i++) g.set(i, 4, ram[1], ram);
      });
    },
    taburete() {
      return sprite(9, 9, (g) => {
        for (const x of [2, 6]) for (let j = 4; j < 8; j++) g.set(x, j, MADERA[j < 6 ? 2 : 1], MADERA);
        elipse(g, 4, 3, 3.6, 2.2, MADERA, (x, y, d) => (d > 0.5 ? 2 : 3), 1);
        g.set(3, 2, MADERA[4], MADERA);
      });
    },
    mesaRedonda(v = 0, cosas = 3) {
      return sprite(26, 18, (g) => {
        for (let j = 9; j < 16; j++) for (let i = 11; i < 15; i++) g.set(i, j, MADERA[i === 11 ? 2 : 1], MADERA);
        for (let i = 8; i < 18; i++) g.set(i, 16, MADERA[1], MADERA);
        elipse(g, 12.5, 9, 11.5, 4.5, MADERA, 1);
        elipse(g, 12.5, 7.5, 11.5, 5.5, MADERA, (x, y, d) => (d > 0.72 ? (y > 8 ? 2 : 4) : 3 - ((y + Math.floor(x / 6)) % 3 === 0 ? 1 : 0) * 0));
        for (let i = 3; i < 23; i++) if (hash(i, 1, v * 99) > 0.4) g.set(i, 5 + (i % 2), MADERA[2], MADERA);
        objetosMesa(g, 12.5, 7, v, cosas);
      });
    },
    mesaLarga(w = 34, v = 0, cosas = 4) {
      return sprite(w, 17, (g) => {
        for (const x of [2, w - 4]) for (let j = 9; j < 16; j++) { g.set(x, j, MADERA[2], MADERA); g.set(x + 1, j, MADERA[1], MADERA); }
        caja3(g, 0, 2, w, 7, 3, MADERA, MADERA);
        for (let j = 3; j < 9; j++) for (let i = 1; i < w - 1; i++) g.set(i, j, MADERA[(j === 5 ? 2 : 3) + (hash(i >> 3, j, 7) > 0.8 ? 1 : 0) - (j === 8 ? 1 : 0)], MADERA);
        objetosMesa(g, w / 2, 5, v, cosas, w - 8);
      });
    },
    banco(w = 26) {
      return sprite(w, 8, (g) => {
        for (const x of [2, w - 4]) for (let j = 4; j < 7; j++) g.set(x, j, MADERA[1], MADERA).set(x + 1, j, MADERA[1], MADERA);
        caja3(g, 0, 1, w, 3, 2, MADERA, MADERA);
      });
    },
    vela(alto = 4) {
      return sprite(5, alto + 6, (g) => {
        for (let j = 3; j < 3 + alto; j++) { g.set(1, j, HUESO[3], HUESO); g.set(2, j, HUESO[4], HUESO); g.set(3, j, HUESO[2], HUESO); }
        g.set(2, 2, FUEGO[3], FUEGO).set(2, 1, FUEGO[4], FUEGO);
        for (let i = 0; i < 5; i++) g.set(i, 3 + alto, HIERRO[2], HIERRO);
      });
    },
    candelabro() {
      return sprite(11, 22, (g) => {
        for (let j = 7; j < 20; j++) g.set(5, j, ORO[j % 4 === 0 ? 4 : 2], ORO);
        for (let i = 2; i < 9; i++) g.set(i, 20, ORO[i < 5 ? 3 : 2], ORO);
        for (let i = 1; i < 10; i++) g.set(i, 8, ORO[3], ORO);
        for (const x of [1, 5, 9]) {
          for (let j = 4; j < 8; j++) g.set(x, j, HUESO[3 + (j === 4 ? 1 : 0)], HUESO);
          g.set(x, 3, FUEGO[3], FUEGO); g.set(x, 2, FUEGO[4], FUEGO);
        }
      });
    },
    farol() {
      return sprite(9, 30, (g) => {
        for (let j = 9; j < 28; j++) { g.set(4, j, HIERRO[2], HIERRO); g.set(3, j, HIERRO[3], HIERRO); }
        for (let i = 2; i < 7; i++) g.set(i, 28, HIERRO[1], HIERRO), g.set(i, 27, HIERRO[2], HIERRO);
        for (let i = 1; i < 8; i++) g.set(i, 2, HIERRO[3], HIERRO);
        g.set(2, 1, HIERRO[3], HIERRO).set(3, 0, HIERRO[4], HIERRO).set(4, 0, HIERRO[3], HIERRO).set(5, 1, HIERRO[2], HIERRO).set(6, 1, HIERRO[2], HIERRO).set(4, 1, HIERRO[3], HIERRO).set(3, 1, HIERRO[4], HIERRO);
        for (let j = 3; j < 8; j++) for (let i = 2; i < 7; i++) g.set(i, j, i === 2 || i === 6 ? HIERRO[1] : FUEGO[j < 5 ? 4 : 3], i === 2 || i === 6 ? HIERRO : FUEGO);
        for (let i = 1; i < 8; i++) g.set(i, 8, HIERRO[2], HIERRO);
      });
    },
    antorchaPared() {
      return sprite(7, 12, (g) => {
        for (let j = 5; j < 11; j++) g.set(3, j, MADERA[j < 7 ? 3 : 2], MADERA);
        g.set(2, 6, HIERRO[3], HIERRO).set(4, 6, HIERRO[2], HIERRO).set(2, 9, HIERRO[2], HIERRO).set(3, 9, HIERRO[3], HIERRO).set(4, 9, HIERRO[2], HIERRO);
        new Capa(7, 12).ell(3, 3, 1.8, 2.6).pintar(g, FUEGO, { relieve: 1, min: 2 });
        g.set(3, 3, FUEGO[4], FUEGO).set(3, 1, FUEGO[3], FUEGO);
      });
    },
    brasero(ram = HIERRO) {
      return sprite(15, 19, (g) => {
        for (const [a, b] of [[3, 17], [7, 17], [11, 17]]) for (let j = 10; j <= b; j++) g.set(a, j, ram[j < 13 ? 2 : 1], ram);
        for (let i = 2; i < 13; i++) g.set(i, 13, ram[2], ram);
        elipse(g, 7, 9, 6.4, 3, ram, (x, y) => (y > 9 ? 1 : 3), 1);
        elipse(g, 7, 8.5, 4.6, 1.6, FUEGO, 1);
        new Capa(15, 19).ell(7, 5.5, 3.4, 3.8).ell(5, 7, 2, 1.6).ell(9.4, 7, 2, 1.6).pintar(g, FUEGO, { relieve: 2, min: 2 });
        g.set(7, 4, FUEGO[4], FUEGO).set(6, 6, FUEGO[4], FUEGO).set(7, 2, FUEGO[3], FUEGO);
      });
    },
    maceta(col, v = 0) {
      return sprite(10, 12, (g, C) => {
        for (let j = 7; j < 11; j++) for (let i = 2; i < 8; i++) g.set(i, j, TEJA_R[i < 4 ? 3 : i < 6 ? 2 : 1], TEJA_R);
        for (let i = 1; i < 9; i++) g.set(i, 7, TEJA_R[4], TEJA_R);
        C().ell(5, 4.5, 4.2, 3.2).pintar(g, HIERBA, { relieve: 2, max: 3 });
        for (let k = 0; k < 6; k++) { const x = 2 + Math.floor(hash(k, 1, v * 50) * 6), y = 2 + Math.floor(hash(k, 2, v * 50) * 4); g.set(x, y, col); if (k % 2) g.set(x + 1, y, "#fff4b0"); }
      });
    },
    arbusto(ram = SETO, v = 0, flor) {
      const w = 14 + Math.round(v * 2) * 2;
      return sprite(w, 12, (g) => {
        const lob = [[w * 0.3, 6.5, w * 0.24, 4], [w * 0.68, 6.5, w * 0.24, 4], [w * 0.5, 4.5, w * 0.26, 3.8], [w * 0.5, 7.5, w * 0.36, 3.4]];
        bola(g, lob, ram, w * 0.44, 6, w / 2);
        if (flor) for (const [x, y] of [[Math.round(w * 0.3), 5], [Math.round(w * 0.62), 4], [Math.round(w * 0.5), 8]]) { g.set(x, y, flor); g.set(x + 1, y, flor); g.set(x, y + 1, flor); g.set(x + 1, y + 1, BLANCO); }
      });
    },
    /* Árbol de copa redonda (como los de los pueblos de Dragon Quest): lóbulos, luz arriba a la izquierda,
       sombra en media luna abajo a la derecha, racimos de hojas dibujados y contorno negro. */
    arbol(v = 0, ram = ARBOL, tronco = MADERA) {
      const r = 11 + (v > 0.6 ? 1 : 0);
      return sprite(2 * r + 4, 2 * r + 9, (g) => {
        const cx = r + 2, cy = r + 1;
        for (let j = cy + r - 4; j < cy + r + 7; j++) for (let i = -2; i <= 1; i++) g.set(cx + i, j, tronco[i === -2 ? 3 : i === 1 ? 1 : 2], tronco);
        g.set(cx - 3, cy + r + 6, tronco[2], tronco).set(cx + 2, cy + r + 6, tronco[1], tronco);
        const lob = [[cx, cy, r - 2.5, r - 3]];
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + v * 2; lob.push([cx + Math.cos(a) * (r - 4.5), cy + Math.sin(a) * (r - 5), 3.6, 3.4]); }
        bola(g, lob, ram, r, cy, cx);
        /* racimos: arcos oscuros en la base y claros en la zona de luz */
        const RAC = [[-6, -2], [1, -6], [3, 1], [-3, 4], [-9, 3], [6, -2], [-2, -1], [7, 5]];
        for (const [dx, dy] of RAC) {
          const x = cx + dx, y = cy + dy, i = ram.indexOf(g.get(x, y));
          if (i < 1) continue;
          const col = i >= 3 ? ram[2] : ram[1];
          g.set(x - 1, y + 1, col, ram).set(x, y, col, ram).set(x + 1, y, col, ram).set(x + 2, y + 1, col, ram);
        }
      });
    },
    pino(v = 0, nieve = false) {
      const r = 10 + (v > 0.5 ? 1 : 0);
      return sprite(2 * r + 2, 2 * r + 11, (g) => {
        const cx = r + 1, top = 1, base = 2 * r + 3;
        for (let j = base - 2; j < base + 6; j++) for (let i = -1; i <= 1; i++) g.set(cx + i, j, MADERA[i < 0 ? 3 : i > 0 ? 1 : 2], MADERA);
        /* tres pisos de ramas en triángulo, cada uno con el borde de abajo festoneado */
        const pisos = [[top, top + 9, r * 0.5], [top + 5, top + 15, r * 0.78], [top + 10, base, r]];
        for (const [y0, y1, hw] of pisos) for (let y = y0; y <= y1; y++) {
          const half = (y - y0 + 1) / (y1 - y0 + 1) * hw;
          for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
            if (y === y1 && md(x - cx, 3) === 1) continue;
            const u = (x - cx) / (half + 0.5);
            const t = u < -0.35 ? 3 : u > 0.4 ? 1 : 2;
            g.set(x, y, PINO[y === y0 ? 3 : t], PINO);
          }
        }
        for (let y = top + 2; y < base; y += 3) g.set(cx - 1, y, PINO[4], PINO);
        if (nieve) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
          const i = PINO.indexOf(g.get(x, y));
          if (i >= 2 && PINO.indexOf(g.get(x, y - 2)) < 0) g.set(x, y, NIEVE[i >= 3 ? 4 : 3], NIEVE);
        }
      });
    },
    roca(ram = PIEDRA, v = 0, tam = 1) {
      const w = Math.round((9 + Math.round(v * 2) * 2) * tam), h = Math.round((7 + Math.round(v * 2)) * tam);
      return sprite(w + 2, h + 2, (g) => {
        const cx = (w + 1) / 2, cy = (h + 1) / 2 + 0.5;
        bola(g, [[cx, cy, w / 2, h / 2], [cx - w * 0.18, cy - h * 0.12, w * 0.32, h * 0.36]], ram, Math.max(w, h) / 2, cy, cx);
        g.set(Math.round(cx + 1), Math.round(cy + 1), ram[1], ram).set(Math.round(cx + 2), Math.round(cy), ram[1], ram);
      });
    },
    seta(v = 0) {
      return sprite(7, 7, (g) => {
        for (let j = 3; j < 6; j++) g.set(2, j, HUESO[3], HUESO).set(3, j, HUESO[4], HUESO);
        elipse(g, 3, 2.5, 2.7, 1.8, v > 0.5 ? R.sangre : ORO, (x, y) => (y < 2 ? 4 : 3), 1);
        g.set(2, 2, BLANCO).set(4, 1, BLANCO);
      });
    },
    hueso(v = 0) {
      return sprite(9, 7, (g) => {
        if (v > 0.6) {
          new Capa(9, 7).ell(4, 3, 2.8, 2.4).rect(3, 4, 3, 2).pintar(g, HUESO, { relieve: 2, min: 2 });
          g.set(3, 3, OJOS).set(5, 3, OJOS).set(4, 5, HUESO[1], HUESO);
        } else {
          new Capa(9, 7).linea(1.5, 4.5, 7, 2, 1).ell(1.5, 4.5, 1, 1).ell(7, 2, 1, 1).pintar(g, HUESO, { relieve: 1, min: 2 });
          if (v > 0.3) new Capa(9, 7).linea(2, 2, 6, 5, 1).pintar(g, HUESO, { relieve: 1, min: 3 });
        }
      });
    },
    tronco(w = 24, ram = MADERA) {
      return sprite(w, 12, (g) => {
        cilindroH(g, 2, 2, w - 5, 8, ram);
        for (let k = 0; k < w; k += 3) g.set(3 + k, 4 + (k % 2) * 3, ram[1], ram);
        elipse(g, w - 3, 6, 2.2, 3.8, TIERRA, (x, y, d) => (d > 0.5 ? 3 : d > 0.2 ? 4 : 2));
      });
    },
    hoguera() {
      return sprite(18, 16, (g, C) => {
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; elipse(g, 9 + Math.cos(a) * 6, 11 + Math.sin(a) * 3.4, 2, 1.6, PIEDRA, (x, y) => (y < 11 + Math.sin(a) * 3.4 ? 3 : 2)); }
        C().linea(4, 12, 13, 9, 2).pintar(g, MADERA, { relieve: 1 });
        C().linea(5, 9, 13, 12, 2).pintar(g, MADERA, { relieve: 1, separar: true });
        C().ell(9, 7, 3.4, 4.5).ell(7, 9, 2, 2).ell(11, 9, 2, 2).pintar(g, FUEGO, { relieve: 2, min: 2 });
        g.set(9, 5, FUEGO[4], FUEGO).set(8, 8, FUEGO[4], FUEGO).set(9, 2, FUEGO[3], FUEGO);
      });
    },
    tienda(ram = R.tela.oliva, v = 0) {
      return sprite(34, 28, (g, C) => {
        C().poly([[2, 25], [17, 3], [32, 25]]).pintar(g, ram, { plano: 2 });
        for (let y = 3; y <= 25; y++) for (let x = 2; x <= 32; x++) {
          if (!g.get(x, y)) continue;
          const lado = x < 17 ? 3 : 2, borde = Math.abs(x - 17) < 1 ? 4 : lado;
          g.set(x, y, ram[(y - 3) % 7 === 0 && x !== 17 ? lado - 1 : borde], ram);
        }
        C().poly([[11, 25], [17, 11], [23, 25]]).pintar(g, R.tela.negro, { plano: 1 });
        C().poly([[17, 12], [17, 25], [21, 25]]).pintar(g, ram, { plano: 1 });
        for (let j = 0; j < 4; j++) g.set(17, j, MADERA[3], MADERA);
        g.set(1, 26, MADERA[2], MADERA).set(33, 26, MADERA[2], MADERA);
      });
    },
    poste(textos = 2) {
      return sprite(22, 28, (g) => {
        for (let j = 3; j < 27; j++) { g.set(10, j, MADERA[3], MADERA); g.set(11, j, MADERA[2], MADERA); }
        const tabla = (y, izq) => {
          for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) {
            const x = izq ? 1 + i : 12 + i;
            g.set(x, y + j, MADERA[j === 0 ? 4 : j === 3 ? 2 : 3], MADERA);
          }
          g.set(izq ? 0 : 21, y + 1, MADERA[3], MADERA).set(izq ? 0 : 21, y + 2, MADERA[2], MADERA);
          for (let i = 2; i < 8; i += 2) g.set(izq ? 1 + i : 12 + i, y + 2, MADERA[1], MADERA);
        };
        tabla(5, false); tabla(11, true); if (textos > 2) tabla(17, false);
      });
    },
    pozo(techo = TEJA_R) {
      return sprite(30, 40, (g) => {
        /* brocal de piedra circular */
        elipse(g, 15, 30, 13, 7.5, PIEDRA, (x, y) => texSillar(x * 1.3, y * 1.6, 3, 5, 7) * 0.8 + 0.6);
        for (let y = 30; y < 38; y++) for (let x = 2; x < 29; x++) { const dx = (x - 15) / 13.3; if (dx * dx <= 1 && y > 30 + Math.sqrt(1 - dx * dx) * 0) { const e = Math.sqrt(1 - dx * dx) * 7.5; if (y - 30 <= e + 4 && y - 30 > e - 1) g.set(x, y, PIEDRA[lim(Math.round(texSillar(x, y, 4, 4, 7) - (x > 20 ? 0.6 : 0)), 0, 4)], PIEDRA); } }
        elipse(g, 15, 29, 9.5, 4.8, AGUA, (x, y, d) => (d > 0.7 ? 0 : d > 0.3 ? 1 : 2));
        /* postes y tejadillo */
        for (const x of [3, 26]) for (let j = 10; j < 31; j++) { g.set(x, j, MADERA[3], MADERA); g.set(x + 1, j, MADERA[2], MADERA); }
        for (let i = 4; i < 27; i++) g.set(i, 17, MADERA[i % 3 ? 2 : 3], MADERA);
        cilindroH(g, 8, 15, 14, 4, MADERA);
        for (let j = 19; j < 28; j++) g.set(15, j, HIERRO[2], HIERRO);
        for (let j = 0; j < 11; j++) for (let i = 0; i < 30; i++) {
          const ind = Math.abs(i - 14.5) - j * 0.2;
          if (ind > 15 - j * 0.15) continue;
          const v = j === 0 ? 4 : j % 3 === 0 ? 1 : (j < 5 ? 3 : 2) + ((i + (Math.floor(j / 3) % 2) * 2) % 4 === 0 ? -1 : 0);
          g.set(i, j + 1, techo[lim(v, 0, 4)], techo);
        }
      });
    },
    vagoneta(lleno = ROCA_N, brillo = R.plata) {
      return sprite(22, 18, (g) => {
        for (const x of [4, 15]) elipse(g, x + 1, 15, 2.4, 2.4, HIERRO, (x2, y2, d) => (d < 0.25 ? 4 : 1));
        caja3(g, 1, 3, 20, 5, 7, HIERRO, HIERRO);
        for (let j = 3; j < 8; j++) for (let i = 2; i < 20; i++) g.set(i, j, lleno[lim(Math.round(texRoca(i * 2, j * 2, 9, 3) + (j < 5 ? 0.6 : 0)), 0, 4)], lleno);
        for (let k = 0; k < 4; k++) g.set(4 + k * 4, 3 + (k % 2) * 2, brillo[4], brillo).set(5 + k * 4, 4 + (k % 2) * 2, brillo[3], brillo);
        for (let j = 8; j < 15; j++) { g.set(1, j, HIERRO[4], HIERRO); g.set(20, j, HIERRO[1], HIERRO); }
        for (let i = 1; i < 21; i++) g.set(i, 11, HIERRO[1], HIERRO);
        for (const x of [5, 16]) for (let j = 8; j < 15; j++) g.set(x, j, HIERRO[3], HIERRO);
      });
    },
    carro() {
      return sprite(46, 30, (g) => {
        /* rueda trasera al fondo, caja con paja, rueda delantera, varas */
        rueda(g, 9, 20, 7);
        caja3(g, 4, 8, 34, 9, 7, MADERA, MADERA, { vetas: 3 });
        for (let j = 1; j < 12; j++) for (let i = 6; i < 36; i++) {
          const dx = (i - 21) / 16, dy = (j - 9) / 8;
          if (dx * dx + dy * dy > 1) continue;
          g.set(i, j, PAJA[j % 3 === 2 ? 1 : dx < -0.2 && dy < 0 ? 3 : dx > 0.5 ? 1 : 2], PAJA);
        }
        rueda(g, 30, 21, 7);
        for (let i = 38; i < 46; i++) { g.set(i, 17 + (i - 38) * 0.3, MADERA[3], MADERA); g.set(i, 13 + (i - 38) * 0.3, MADERA[2], MADERA); }
      });
    },
    /* Cofre rojo de bandas doradas (el clásico de Dragon Quest). Abierto: tapa levantada y oro dentro. */
    /* Almiar: cúpula de paja en franjas horizontales, luz arriba a la izquierda. */
    almiar() {
      return sprite(26, 24, (g) => {
        for (let y = 2; y < 23; y++) for (let x = 1; x < 25; x++) {
          const dx = (x - 12.5) / 12, dy = (y - 22) / 20;
          if (dx * dx + dy * dy > 1) continue;
          let t = dx > 0.45 || y > 19 ? 1 : dx < -0.2 && y < 12 ? 3 : 2;
          if ((y - 2) % 5 === 4) t = Math.max(0, t - 1);
          else if ((y - 2) % 5 === 0 && t === 2 && (x + y) % 4 === 0) t = 3;
          g.set(x, y, PAJA[t], PAJA);
        }
        g.set(9, 3, PAJA[4], PAJA).set(10, 3, PAJA[4], PAJA).set(8, 4, PAJA[4], PAJA);
        for (let x = 11; x < 15; x++) g.set(x, 1, MADERA[2], MADERA);
      });
    },
    cofre(abierto = false) {
      const RJ = ALFOMBRA;
      return sprite(18, 16, (g) => {
        const banda = i => i === 3 || i === 4 || i === 13 || i === 14;
        if (!abierto) {
          for (let j = 2; j < 8; j++) for (let i = (j === 2 ? 2 : 1); i < (j === 2 ? 16 : 17); i++) {
            if (banda(i)) g.set(i, j, ORO[j === 2 ? 4 : i === 3 || i === 13 ? 3 : 2], ORO);
            else g.set(i, j, RJ[j === 2 ? 4 : j < 5 ? 3 : 2], RJ);
          }
        } else {
          for (let j = 0; j < 4; j++) for (let i = (j === 0 ? 2 : 1); i < (j === 0 ? 16 : 17); i++) {
            if (banda(i)) g.set(i, j, ORO[i === 3 || i === 13 ? 3 : 2], ORO);
            else g.set(i, j, RJ[j === 0 ? 2 : 1], RJ);
          }
          for (let j = 4; j < 8; j++) for (let i = 1; i < 17; i++) g.set(i, j, i === 1 || i === 16 ? ORO[2] : j === 4 ? VACIO[0] : ORO[(i + j) % 3 === 0 ? 4 : 3], ORO);
        }
        for (let i = 1; i < 17; i++) g.set(i, 8, ORO[i < 9 ? 4 : 3], ORO);
        for (let j = 9; j < 15; j++) for (let i = 1; i < 17; i++) {
          if (banda(i)) g.set(i, j, ORO[i === 3 || i === 13 ? 3 : 2], ORO);
          else g.set(i, j, RJ[j === 14 ? 1 : j < 11 ? 3 : 2], RJ);
        }
        for (let i = 1; i < 17; i++) g.set(i, 14, banda(i) ? ORO[1] : RJ[1], banda(i) ? ORO : RJ);
        /* cerradura */
        if (!abierto) mapaPx(g, 7, 6, ["GGGG", "GOOo", "GkkO", "GOko", ".oo."], { G: [ORO[4], ORO], O: [ORO[3], ORO], o: [ORO[2], ORO], k: [OSC] });
        else mapaPx(g, 7, 8, ["GGOo", "GooO", "Gkko"], { G: [ORO[4], ORO], O: [ORO[3], ORO], o: [ORO[2], ORO], k: [OSC] });
      });
    },
    estatua(ram = MARMOL, v = 0, rota = false) {
      return sprite(20, 40, (g, C) => {
        caja3(g, 1, 26, 18, 5, 8, ram, ram);
        for (let i = 1; i < 19; i++) g.set(i, 31, ram[4], ram);
        /* figura: caballero con espada y escudo */
        C().rect(6, 14, 8, 13).ell(10, 15, 5, 3).pintar(g, ram, { relieve: 3 });
        C().poly([[5, 26], [6, 18], [14, 18], [15, 26]]).pintar(g, ram, { relieve: 2, separar: true });
        if (!rota) C().ell(10, 9, 3.5, 3.8).pintar(g, ram, { relieve: 3, separar: true });
        else { g.set(9, 12, ram[1], ram).set(10, 13, ram[1], ram); }
        C().rect(15, 4, 2, 18).pintar(g, ram, { relieve: 1, separar: true });
        C().rect(13, 12, 6, 2).pintar(g, ram, { relieve: 1, separar: true });
        C().ell(5, 20, 3.4, 4.4).pintar(g, ram, { relieve: 2, separar: true });
        if (v > 0.5) for (let k = 0; k < 10; k++) g.set(4 + Math.floor(hash(k, 1, 3) * 12), 16 + Math.floor(hash(k, 2, 3) * 16), HIERBA[2 + (k % 2)], HIERBA);
      });
    },
    columna(ram = MARMOL, alto = 34, rota = 0) {
      const h = rota ? Math.round(alto * (0.3 + rota * 0.3)) : alto;
      return sprite(18, h + 10, (g) => {
        const y0 = 4;
        caja3(g, 1, h + 3, 16, 2, 4, ram, ram);
        cilindro(g, 3, y0 + 3, 12, h - 1, ram);
        for (let j = y0 + 4; j < h + 2; j++) for (const i of [5, 9, 12]) g.set(i, j, ram[Math.max(0, CIL((i - 2.5) / 12) - 1)], ram);
        if (!rota) { caja3(g, 1, y0 - 2, 16, 3, 3, ram, ram); }
        else {
          elipse(g, 9, y0 + 3, 6, 2, ram, (x, y) => (hash(x, y, 5) > 0.5 ? 3 : 2));
          for (let k = 0; k < 5; k++) g.quitar(3 + Math.floor(hash(k, 7, h) * 12), y0 + 1 + Math.floor(hash(k, 8, h) * 3));
        }
      });
    },
    columnaTumbada(ram = MARMOL, largo = 34) {
      return sprite(largo + 4, 14, (g) => {
        cilindroH(g, 2, 2, largo - 6, 10, ram);
        for (let k = 0; k < largo - 6; k += 4) for (let j = 4; j < 11; j++) if (j % 2) g.set(3 + k, j, ram[1], ram);
        elipse(g, largo - 3, 7, 3, 5, ram, (x, y, d) => (d > 0.55 ? 2 : 3 + (hash(x, y, 2) > 0.6 ? 1 : 0)));
      });
    },
    sarcofago(ram = PIEDRA, v = 0) {
      return sprite(26, 40, (g, C) => {
        caja3(g, 1, 3, 24, 27, 9, ram, ram);
        for (let j = 4; j < 30; j++) for (let i = 2; i < 24; i++) g.set(i, j, ram[(i === 2 || j === 4) ? 4 : (i === 23 || j === 29) ? 2 : 3], ram);
        for (let j = 6; j < 28; j++) for (let i = 4; i < 22; i++) if (i === 4 || j === 6) g.set(i, j, ram[2], ram); else if (i === 21 || j === 27) g.set(i, j, ram[4], ram);
        /* efigie yacente: cabeza, manos juntas sobre la espada */
        C().ell(13, 10, 3.6, 3.2).rect(9, 12, 9, 14).pintar(g, ram, { relieve: 3, min: 2 });
        for (let j = 13; j < 26; j++) g.set(13, j, HIERRO[j < 16 ? 4 : 3], HIERRO);
        for (let i = 10; i <= 16; i++) g.set(i, 15, HIERRO[3], HIERRO);
        g.set(12, 10, ram[1], ram).set(14, 10, ram[1], ram).set(12, 18, ram[4], ram).set(14, 18, ram[4], ram);
        for (let i = 3; i < 23; i += 4) { g.set(i, 33, ram[1], ram); g.set(i + 1, 33, ram[1], ram); g.set(i, 32, ram[4], ram); }
        for (let i = 2; i < 24; i++) g.set(i, 30, ram[4], ram);
        if (v > 0.55) for (let k = 0; k < 8; k++) g.set(18 + (k % 4), 5 + k * 3, HIERBA[1 + (k % 2)], HIERBA);
        if (v > 0.8) { g.quitar(22, 4); g.quitar(23, 5); g.set(21, 6, ram[1], ram); }
      });
    },
    trono(ram = ORO, tela = ALFOMBRA) {
      return sprite(28, 40, (g, C) => {
        /* respaldo alto */
        C().rect(5, 2, 18, 26).ell(14, 3, 9, 3).pintar(g, ram, { relieve: 2 });
        C().rect(8, 6, 12, 20).pintar(g, tela, { relieve: 2, separar: true });
        for (const x of [4, 22]) { cilindro(g, x, 1, 3, 30, ram); g.set(x + 1, 0, ram[4], ram); }
        g.set(13, 0, ram[4], ram).set(14, 0, ram[4], ram).set(13, 1, ram[3], ram);
        /* asiento y brazos */
        caja3(g, 4, 26, 20, 5, 6, ram, ram);
        for (let j = 27; j < 30; j++) for (let i = 8; i < 20; i++) g.set(i, j, tela[j === 27 ? 4 : 3], tela);
        caja3(g, 2, 22, 5, 4, 10, ram, ram); caja3(g, 21, 22, 5, 4, 10, ram, ram);
        g.set(14, 12, R.tela.azul[4], R.tela.azul).set(13, 12, R.tela.azul[3], R.tela.azul);
      });
    },
    yunque() {
      return sprite(20, 15, (g) => {
        caja3(g, 6, 8, 8, 2, 5, MADERA, MADERA);
        for (let i = 7; i < 13; i++) g.set(i, 7, HIERRO[2], HIERRO);
        caja3(g, 2, 2, 15, 3, 3, HIERRO, HIERRO);
        g.set(17, 3, HIERRO[3], HIERRO).set(18, 3, HIERRO[2], HIERRO).set(17, 4, HIERRO[2], HIERRO).set(1, 3, HIERRO[3], HIERRO);
        for (let i = 3; i < 15; i++) g.set(i, 2, HIERRO[4], HIERRO);
      });
    },
    abrevadero(w = 26) {
      return sprite(w, 12, (g) => {
        caja3(g, 0, 1, w, 6, 4, MADERA, MADERA);
        for (let j = 2; j < 6; j++) for (let i = 2; i < w - 2; i++) g.set(i, j, AGUA[j === 2 ? 1 : texAgua(i + 3, j)], AGUA);
        for (let i = 3; i < w - 3; i += 6) g.set(i, 8, HIERRO[2], HIERRO);
      });
    },
    armero(armas = 4) {
      return sprite(26, 24, (g) => {
        for (const x of [2, 22]) for (let j = 2; j < 22; j++) g.set(x, j, MADERA[3], MADERA).set(x + 1, j, MADERA[1], MADERA);
        for (let i = 2; i < 24; i++) { g.set(i, 5, MADERA[3], MADERA); g.set(i, 18, MADERA[2], MADERA); }
        for (let k = 0; k < armas; k++) {
          const x = 6 + k * 4;
          if (k % 2) { for (let j = 1; j < 20; j++) g.set(x, j, MADERA[2], MADERA); g.set(x, 0, HIERRO[4], HIERRO); g.set(x - 1, 1, HIERRO[3], HIERRO); g.set(x + 1, 1, HIERRO[2], HIERRO); }
          else { for (let j = 2; j < 16; j++) g.set(x, j, HIERRO[j < 4 ? 4 : 3], HIERRO); for (let i = -1; i <= 1; i++) g.set(x + i, 16, ORO[3], ORO); g.set(x, 17, MADERA[2], MADERA).set(x, 18, MADERA[2], MADERA); }
        }
      });
    },
    maniqui() {
      return sprite(16, 26, (g, C) => {
        for (let j = 12; j < 25; j++) g.set(7, j, MADERA[3], MADERA).set(8, j, MADERA[2], MADERA);
        for (let i = 4; i < 12; i++) g.set(i, 24, MADERA[1], MADERA);
        C().ell(7.5, 13, 5, 6).pintar(g, PAJA, { relieve: 3 });
        C().rect(1, 10, 14, 2).pintar(g, MADERA, { relieve: 1, separar: true });
        C().ell(7.5, 5, 3.4, 3.4).pintar(g, R.tela.blanco, { relieve: 2, separar: true });
        g.set(6, 5, ALFOMBRA[2], ALFOMBRA).set(9, 5, ALFOMBRA[2], ALFOMBRA);
      });
    },
    estalagmita(ram = ROCA_C, v = 0) {
      const h = 10 + Math.floor(v * 10);
      return sprite(10, h + 3, (g, C) => {
        C().poly([[1, h + 1], [4.5, 0], [8.5, h + 1]]).ell(5, h, 4.5, 2).pintar(g, ram, { relieve: 2, fuerza: 3 });
        for (let j = 2; j < h; j += 3) g.set(4, j, ram[4], ram);
      });
    },
    cristal(ram, v = 0) {
      return sprite(13, 17, (g, C) => {
        C().poly([[4, 16], [5.5, 1], [7.5, 16]]).poly([[7, 16], [10, 6], [11.5, 16]]).poly([[1, 16], [2, 8], [4.5, 16]]).pintar(g, ram, { relieve: 1.5, fuerza: 3 });
        for (let y = 3; y < 15; y++) g.set(5, y, ram[4], ram);
        g.set(9, 8, ram[4], ram);
      });
    },
    capullo(v = 0) {
      return sprite(10, 18, (g, C) => {
        for (let j = 0; j < 4; j++) g.set(5, j, SEDA[3], SEDA);
        bola(g, [[5, 10, 3.4, 6.4]], SEDA, 6, 10, 5);
        for (let j = 6; j < 16; j += 3) for (let i = 2; i < 9; i++) if (g.get(i, j)) g.set(i, j + (i % 2), SEDA[i < 6 ? 2 : 1], SEDA);
      });
    },
    oro(w = 30, h = 14, v = 0) {
      return sprite(w, h + 4, (g) => {
        for (let y = 0; y < h + 4; y++) for (let x = 0; x < w; x++) {
          const dx = (x - w / 2) / (w / 2), dy = (y - (h + 3)) / (h + 1);
          if (dx * dx + dy * dy > 1 || y > h + 2) continue;
          /* monedas apiladas al tresbolillo: hilera de 3 px, canto oscuro, brillo arriba */
          const fila = Math.floor(y / 3), lx = md(x + (fila % 2) * 2, 4), ly = y % 3;
          let t = dx < -0.25 && dy < -0.35 ? 3 : dx > 0.4 ? 2 : 3;
          if (lx === 3 || ly === 2) t -= 1;
          else if (ly === 0 && lx === 1) t = 4;
          g.set(x, y, ORO[lim(t, 1, 4)], ORO);
        }
        for (let k = 0; k < 5; k++) {
          const x = 4 + Math.floor(hash(k, 1, v) * (w - 8)), y = 4 + Math.floor(hash(k, 2, v) * (h - 2));
          if (!g.get(x, y)) continue;
          const gem = [R.tela.granate, ALF_AZUL, R.piel.esmeralda][k % 3];
          g.set(x, y, gem[4], gem).set(x + 1, y, gem[2], gem).set(x, y + 1, gem[2], gem);
        }
      });
    },
    /* Letrero colgante de tienda, como en Dragon Quest: tablero con marco y el icono del oficio
       (espada = armas, cama = posada, saco = objetos, cruz = iglesia, jarra = taberna). */
    cartelPared(icono) {
      return sprite(20, 20, (g) => {
        for (let i = 1; i < 19; i++) g.set(i, 1, HIERRO[i === 1 ? 3 : 2], HIERRO);
        for (const x of [4, 15]) for (let j = 2; j < 5; j++) g.set(x, j, HIERRO[1], HIERRO);
        for (let j = 5; j < 19; j++) for (let i = 1; i < 19; i++) {
          const borde = i === 1 || i === 18 || j === 5 || j === 18;
          g.set(i, j, borde ? MADERA[j === 5 || i === 1 ? 4 : 2] : MADERA[1], MADERA);
        }
        for (let i = 2; i < 18; i++) g.set(i, 17, MADERA[3], MADERA);
        const ic = ICONOS[icono] || ICONOS.jarra;
        const w = Math.max(...ic.f.map(f => f.length)), h = ic.f.length;
        mapaPx(g, 10 - Math.ceil(w / 2), 11 - Math.ceil(h / 2) + 1, ic.f, ic.pal());
      });
    },
    urna(v = 0) {
      const ram = v > 0.5 ? TEJA_R : PIEDRA;
      return sprite(10, 13, (g) => {
        for (let j = 3; j < 12; j++) { const w = j < 5 ? 2 : j < 10 ? 4 : 3; for (let i = -w; i < w; i++) g.set(5 + i, j, ram[CIL((i + w + 0.5) / (2 * w))], ram); }
        for (let i = 2; i < 8; i++) g.set(i, 2, ram[i < 4 ? 4 : 2], ram);
        g.set(3, 7, ram[1], ram).set(7, 7, ram[1], ram);
      });
    },
    escombros(ram = PIEDRA, v = 0) {
      return sprite(18, 10, (g, C) => {
        for (let k = 0; k < 6; k++) C().ell(3 + hash(k, 1, v * 50) * 12, 5 + hash(k, 2, v * 50) * 3, 1.6 + hash(k, 3, v * 50) * 2.2, 1.4 + hash(k, 4, v * 50) * 1.4).pintar(g, ram, { relieve: 2, separar: true });
      });
    },
    raices(v = 0) {
      return sprite(16, 10, (g, C) => {
        C().curva(1, 8, 5, 2, 9, 5, 1.6, 1).curva(9, 5, 12, 7, 15, 3, 1.4, 1).pintar(g, MADERA, { relieve: 1 });
      });
    }
  };
  function cilindroH(g, x, y, w, h, ram) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, ram[CIL((j + 0.5) / h)], ram);
  }
  function rueda(g, cx, cy, r) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x * 1.6, y);
      if (d > r + 0.3) continue;
      const aro = d > r - 1.6, cubo = d < 1.6, radio = !aro && !cubo && (Math.abs(y) < 0.7 || Math.abs(x * 1.6) < 0.9);
      if (aro || cubo || radio) g.set(cx + x, cy + y, MADERA[aro ? (y < 0 ? 3 : 1) : 2], MADERA);
    }
  }
  function objetosMesa(g, cx, cy, v, n, ancho = 14) {
    const sitios = [[-ancho * 0.35, -1], [ancho * 0.3, 0], [0, 1], [-ancho * 0.1, -2], [ancho * 0.15, 2]];
    for (let k = 0; k < n; k++) {
      const [ox, oy] = sitios[k % sitios.length];
      const x = Math.round(cx + ox + (hash(k, 1, v * 31) - 0.5) * 3), y = Math.round(cy + oy);
      const tipo = Math.floor(hash(k, 2, v * 31) * 5);
      if (tipo === 0 || tipo === 4) { /* jarra de cerveza con espuma */
        g.set(x, y, MADERA[1], MADERA).set(x + 1, y, MADERA[2], MADERA).set(x, y - 1, BLANCO).set(x + 1, y - 1, HUESO[3], HUESO).set(x + 2, y, MADERA[1], MADERA);
      } else if (tipo === 1) { /* plato */
        g.set(x - 1, y, HUESO[3], HUESO).set(x, y, HUESO[4], HUESO).set(x + 1, y, HUESO[2], HUESO).set(x, y - 1, TEJA_R[3], TEJA_R);
      } else if (tipo === 2) { /* libro */
        g.set(x, y, ALFOMBRA[2], ALFOMBRA).set(x + 1, y, ALFOMBRA[2], ALFOMBRA).set(x + 2, y, ALFOMBRA[1], ALFOMBRA).set(x, y - 1, HUESO[4], HUESO).set(x + 1, y - 1, HUESO[3], HUESO).set(x + 2, y - 1, HUESO[3], HUESO);
      } else { /* vela */
        g.set(x, y, HUESO[4], HUESO).set(x, y - 1, HUESO[3], HUESO).set(x, y - 2, FUEGO[4], FUEGO).set(x + 1, y, HIERRO[2], HIERRO);
      }
    }
  }

  /* ================= Construcción de un mapa ================= */
  const FORM = [[0, 0], [-20, 3], [20, 3], [-9, 16]];
  function nuevoMapa(tipo, semilla, opts) {
    const acto = lim((opts.acto | 0), 0, 4);
    const s = ((semilla | 0) * 7919 + tipo.length * 131 + acto * 17 + 3) | 0;
    const rnd = azar((Math.imul(s, 2654435761) >>> 0) || 1);
    const g = new Rejilla(W, H);
    const B = new Uint8Array(W * H);
    const c = {
      tipo, s, rnd, g, B, acto, opts, semilla: semilla | 0,
      v: (opts.variante !== undefined ? opts.variante : Math.abs(semilla | 0)) % 3,
      objs: [], luces: [], agua: [], humo: [], chispas: [], ojos: [], efectos: [], brillos: [],
      espejo: false,
      X(x) { return c.espejo ? W - 1 - x : x; },
      r(a, b) { return a + rnd() * (b - a); },
      ri(a, b) { return Math.floor(a + rnd() * (b - a + 1)); },
      bloq(x, y, w, h, v = 1) {
        for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) B[j * W + i] = v;
      },
      libre(x, y, w, h) {
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i < 0 || j < 0 || i >= W || j >= H || B[j * W + i]) return false;
        return true;
      },
      /* Coloca un sprite con la base (centro abajo) en x, y. op.som = radio de la sombra; op.pisable; op.alto = filas que bloquea. */
      pon(spr, x, y, op = {}) {
        if (!spr) return null;
        x = Math.round(x); y = Math.round(y);
        const o = { s: spr, x, y, som: op.som === undefined ? Math.max(3, spr.w * 0.42) : op.som, cap: op.cap || 0 };
        c.objs.push(o);
        if (!op.pisable) {
          const alto = op.alto || spr.h;
          c.bloq(x - (spr.w >> 1) + (op.mx || 0), y - alto + 1, spr.w - 2 * (op.mx || 0), alto);
        }
        return o;
      },
      /* ¿Cabe un sprite de w×h con base en x,y sin pisar nada (con margen m)? */
      cabe(x, y, w, h, m = 2) { return c.libre(Math.round(x - w / 2) - m, Math.round(y - h + 1) - m, w + 2 * m, h + 2 * m); },
      suelo(x0, y0, w, h, ram, fn, liso = true) { rell(g, x0, y0, w, h, ram, fn, liso); },
      luz(x, y, r, color = "#ffb050", llama = 1, f = 1) { c.luces.push([Math.round(x), Math.round(y), r, color, llama, f]); },
      dibujar() {
        c.objs.sort((a, b) => a.y - b.y);
        for (const o of c.objs) if (o.som) sombraSuave(g, o.x + 2, o.y - 1, o.som, Math.max(1.5, o.som * 0.42));
        for (const o of c.objs) g.pegar(o.s, o.x - (o.s.w >> 1), o.y - o.s.h + 1);
        c.objs = [];
      }
    };
    return c;
  }

  /* Sombra en el suelo: oscurece uno o dos tonos con borde tramado. */
  function sombraSuave(g, cx, cy, rx, ry, k = 1) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      if (!g.dentro(x, y)) continue;
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
      if (d > 1.15) continue;
      const ram = g.rampa(x, y);
      if (!ram || ram === FUEGO || ram === LAVA) continue;
      const i = ram.indexOf(g.get(x, y));
      if (i <= 0) continue;
      if (d > 0.8) continue;
      const p = 1;
      g.set(x, y, ram[Math.max(0, i - p)], ram);
    }
  }
  /* Oscurece una banda (sombra de muros y fachadas), más fuerte arriba. */
  function sombraBanda(g, x0, y0, w, h, fuerza = 2) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (!g.dentro(x, y)) continue;
      const ram = g.rampa(x, y);
      if (!ram || ram === FUEGO || ram === LAVA) continue;
      const i = ram.indexOf(g.get(x, y));
      if (i <= 0) continue;
      const f = (1 - (y - y0) / h) * fuerza;
      const p = Math.floor(f + umbral(x, y) * 0.999);
      if (p > 0) g.set(x, y, ram[Math.max(0, i - p)], ram);
    }
  }
  /* Iluminación cocida: oscurece lo que queda lejos de las luces (interiores y cuevas). */
  function iluminar(c, amb, extra = []) {
    const { g } = c;
    /* Estilo Dragon Quest: interiores y cuevas con luz pareja. Solo el claro nocturno del bosque
       conserva su círculo de luz (de borde duro) alrededor de la hoguera. */
    if (c.tipo !== "bosque") return;
    const L = c.luces.concat(extra);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i0 = y * W + x, ram = g.r[i0];
      if (!ram || ram === FUEGO || ram === LAVA) continue;
      let l = amb;
      for (const [lx, ly, r, , , f] of L) {
        const dx = x - lx, dy = (y - ly) * 1.2;
        if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
        const d = Math.sqrt(dx * dx + dy * dy) / r;
        if (d < 1) l += (1 - d) * (1 - d) * 0.9 * (f || 1);
      }
      /* Luz de bordes duros: solo dos niveles (iluminado / un tono más oscuro), nunca se aclara. */
      const q = l < 0.62 ? -1 : 0;
      if (!q) continue;
      const i = ram.indexOf(g.c[i0]);
      if (i < 0) continue;
      g.c[i0] = ram[lim(i + q, 0, 4)];
    }
  }

  /* ================= Rutas sobre suelo libre ================= */
  function dilatado(c) {
    const { B } = c, Hm = new Uint8Array(W * H), D = new Uint8Array(W * H);
    const RX = 6;
    for (let y = 0; y < H; y++) {
      let n = 0;
      for (let x = -RX; x < W + RX; x++) {
        const xa = x + RX; if (xa < W && B[y * W + xa]) n++;
        const xb = x - RX - 1; if (xb >= 0 && B[y * W + xb]) n--;
        if (x >= 0 && x < W) Hm[y * W + x] = n > 0 || x < 6 || x > W - 7 ? 1 : 0;
      }
    }
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      let b = 0;
      for (let k = -2; k <= 2 && !b; k++) { const yy = y + k; if (yy >= 0 && yy < H && Hm[yy * W + x]) b = 1; }
      D[y * W + x] = b || y < 2 ? 1 : 0;
    }
    return D;
  }
  function cercano(D, p, evitar = [], sep = 0) {
    const [px, py] = [Math.round(p[0]), Math.round(p[1])];
    for (let r = 0; r < 40; r++) {
      let mejor = null, md = 1e9;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const x = px + i, y = py + j;
        if (x < 0 || y < 0 || x >= W || y >= H || D[y * W + x]) continue;
        if (evitar.some(q => Math.hypot(q[0] - x, q[1] - y) < sep)) continue;
        const d = i * i + j * j;
        if (d < md) { md = d; mejor = [x, y]; }
      }
      if (mejor) return mejor;
    }
    return [px, py];
  }
  function bfs(D, a, b) {
    const dist = new Int32Array(W * H).fill(-1), cola = new Int32Array(W * H);
    let h = 0, t = 0;
    const ib = b[1] * W + b[0];
    dist[ib] = 0; cola[t++] = ib;
    const ia = a[1] * W + a[0];
    while (h < t) {
      const i = cola[h++];
      if (i === ia) break;
      const x = i % W, y = (i / W) | 0;
      for (let k = 0; k < 8; k++) {
        const dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dy = [0, 0, 1, -1, 1, -1, 1, -1][k];
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (dist[j] >= 0 || D[j]) continue;
        dist[j] = dist[i] + 1; cola[t++] = j;
      }
    }
    if (dist[ia] < 0) return null;
    const pts = [[a[0], a[1]]];
    let i = ia;
    while (dist[i] > 0) {
      const x = i % W, y = (i / W) | 0;
      let mejor = i;
      for (let k = 0; k < 8; k++) {
        const nx = x + [1, -1, 0, 0, 1, 1, -1, -1][k], ny = y + [0, 0, 1, -1, 1, -1, 1, -1][k];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (dist[j] >= 0 && dist[j] < dist[mejor]) mejor = j;
      }
      if (mejor === i) break;
      i = mejor; pts.push([i % W, (i / W) | 0]);
    }
    return pts;
  }
  function visible(D, a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(a[0] + (b[0] - a[0]) * k / (n || 1)), y = Math.round(a[1] + (b[1] - a[1]) * k / (n || 1));
      if (x >= 0 && y >= 0 && x < W && y < H && D[y * W + x]) return false;
    }
    return true;
  }
  function tensar(D, pts) {
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !visible(D, pts[i], pts[j])) j--;
      out.push(pts[j]); i = j;
    }
    return out;
  }
  /* Ruta por puntos de paso: cada tramo recto si se puede, si no busca el camino. */
  function trazar(c, D, pasos) {
    const pts = pasos.map((p, k) => (k === 0 && (p[1] >= H - 3 || p[1] <= 2 || p[0] <= 2 || p[0] >= W - 3)) ? [Math.round(p[0]), Math.round(p[1])] : cercano(D, p));
    let ruta = [pts[0]];
    for (let k = 0; k < pts.length - 1; k++) {
      const a = ruta[ruta.length - 1], b = pts[k + 1];
      const a2 = D[a[1] * W + a[0]] ? cercano(D, a) : a;
      if (a2 !== a) ruta.push(a2);
      if (visible(D, a2, b)) { ruta.push(b); continue; }
      const p = bfs(D, a2, b);
      if (!p) { c.avisos.push("sin camino " + a2 + " → " + b); ruta.push(b); continue; }
      ruta = ruta.concat(tensar(D, p).slice(1));
    }
    const lim2 = [ruta[0]];
    for (const p of ruta.slice(1)) { const q = lim2[lim2.length - 1]; if (p[0] !== q[0] || p[1] !== q[1]) lim2.push(p); }
    return lim2;
  }

  /* ================= Salas en 3/4 (interiores y cuevas talladas) ================= */
  /* op: { x0, x1, yCara, hCara, yAbajo, tapa(x,y)→[ram,v], cara(x,y,yy)→[ram,v], piso(x,y)→[ram,v], puerta:[x,ancho] } */
  function sala(c, op) {
    const { g } = c;
    const x0 = op.x0, x1 = op.x1, yc = op.yCara, hc = op.hCara, yp = yc + hc, ya = op.yAbajo;
    const pinta = (x, y, r) => { if (r) g.set(x, y, r[0][suave(r[1], x, y)], r[0]); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dentroX = x >= x0 && x <= x1;
      if (dentroX && y >= yp && y < ya) { pinta(x, y, op.piso(x, y)); continue; }
      if (dentroX && y >= yc && y < yp) {
        const yy = y - yc;
        let r = op.cara(x, y, yy);
        if (r && yy === hc - 1) r = [r[0], Math.min(r[1], 0.6)];
        else if (r && yy === hc - 2) r = [r[0], r[1] - 0.6];
        pinta(x, y, r); continue;
      }
      /* tapa del muro */
      const r = op.tapa(x, y);
      let v = r[1];
      const borde = (y === yc - 1 && dentroX) || ((x === x0 - 1 || x === x1 + 1) && y >= yc && y < ya) || (y === ya && dentroX);
      if (borde) v = 3.8;
      const borde2 = (y === yc - 2 && dentroX) || ((x === x0 - 2 || x === x1 + 2) && y >= yc - 1 && y <= ya) || (y === ya + 1 && x >= x0 - 2 && x <= x1 + 2);
      if (borde2) v = Math.min(v, 0.6);
      g.set(x, y, r[0][suave(v, x, y)], r[0]);
    }
    /* sombras: bajo la pared del fondo y junto a las laterales */
    sombraBanda(g, x0, yp, x1 - x0 + 1, 7, 2.2);
    for (let y = yp; y < ya; y++) { for (let k = 0; k < 4; k++) oscurecer(g, x0 + k, y, k < 2 ? 2 : 1); for (let k = 0; k < 2; k++) oscurecer(g, x1 - k, y, 1); }
    c.bloq(0, 0, W, yp - 1);
    c.bloq(0, 0, x0, H); c.bloq(x1 + 1, 0, W - x1 - 1, H); c.bloq(0, ya, W, H - ya);
    if (op.puerta) {
      const [px, pw] = op.puerta;
      for (let y = ya - 1; y < H; y++) for (let x = px - (pw >> 1); x < px + (pw >> 1); x++) {
        const r = op.umbral ? op.umbral(x, y) : op.piso(x, y);
        g.set(x, y, r[0][suave(r[1] - (y >= ya ? (y - ya) * 0.25 : 0), x, y)], r[0]);
      }
      for (let y = ya; y < H; y++) { g.set(px - (pw >> 1) - 1, y, OSC); g.set(px + (pw >> 1), y, OSC); }
      c.bloq(px - (pw >> 1), ya, pw, H - ya, 0);
    }
    return { x0, x1, yc, yp, ya };
  }
  function oscurecer(g, x, y, k = 1) {
    const ram = g.rampa(x, y);
    if (!ram) return;
    const i = ram.indexOf(g.get(x, y));
    if (i > 0) g.set(x, y, ram[Math.max(0, i - k)], ram);
  }
  /* Arco (puerta o nicho) dibujado sobre una cara de muro: marco de piedra y hueco oscuro. */
  function arco(g, cx, yBase, w, h, marco = SILLAR, hueco = VACIO, op = {}) {
    const r = w / 2;
    const dentro = (x, y, rr, hh) => { const dx = x - cx; if (Math.abs(dx) > rr) return false; const yTop = yBase - hh + rr - Math.sqrt(Math.max(0, rr * rr - dx * dx)); return y >= yTop && y <= yBase; };
    for (let y = yBase - h - 3; y <= yBase; y++) for (let x = Math.floor(cx - r - 3); x <= cx + r + 3; x++) {
      if (dentro(x, y, r, h)) {
        if (op.puertaMadera) {
          const v = Math.round(x - cx + 50) % 4 === 0 ? 1 : Math.round(x - cx + 50) % 4 === 1 ? 3 : 2;
          g.set(x, y, MADERA[suave(v, x, y)], MADERA);
        } else {
          const v = 0.2 + Math.max(0, (y - (yBase - h * 0.5)) / h) * 1.2;
          g.set(x, y, hueco[tono(v, x, y)], hueco);
        }
      } else if (dentro(x, y, r + 3, h + 3)) {
        const a = Math.atan2(y - (yBase - h + r), x - cx);
        const dov = Math.floor((a + Math.PI) / (Math.PI / 6));
        let v = 2.4 + (hash(dov, 1, cx) - 0.5) * 0.8;
        if (!dentro(x - 1, y - 1, r + 3, h + 3)) v = 3.7;
        if (dentro(x, y - 1, r, h) || dentro(x + 1, y, r, h)) v = 1.2;
        if (y > yBase - h + r && Math.round(y - yBase) % 5 === 0) v = 1;
        g.set(x, y, marco[suave(v, x, y)], marco);
      }
    }
    if (op.puertaMadera) {
      for (const yy of [yBase - h * 0.3, yBase - h * 0.7]) for (let x = Math.ceil(cx - r); x < cx + r - 1; x++) g.set(x, Math.round(yy), HIERRO[x < cx ? 2 : 1], HIERRO);
      g.set(Math.round(cx + r * 0.5), yBase - Math.round(h * 0.45), ORO[4], ORO);
    }
  }
  /* Ventana con cristal azulado y arco, en una fachada o pared. */
  function ventana(g, cx, yBase, w, h, op = {}) {
    const marco = op.marco || SILLAR, cristal = op.cristal || ["#101830", "#1c2c58", "#2c4a88", "#5a82c0", "#a8c8f0"];
    arco(g, cx, yBase, w, h, marco, cristal);
    const r = w / 2;
    for (let y = yBase - h + 1; y <= yBase; y++) for (let x = Math.ceil(cx - r); x <= cx + r; x++) {
      const ram = g.rampa(x, y);
      if (ram !== cristal) continue;
      let v = 1.6 + (x - cx < -r * 0.2 && y < yBase - h * 0.3 ? 1.4 : 0) + (op.luz ? 1.5 : 0);
      if (Math.round(x - cx) === 0 || y === yBase - Math.round(h * 0.45)) { g.set(x, y, OSC); continue; }
      g.set(x, y, cristal[lim(Math.round(v), 0, 4)], cristal);
    }
    for (let x = Math.round(cx - r - 2); x <= cx + r + 2; x++) { g.set(x, yBase + 1, marco[4], marco); g.set(x, yBase + 2, marco[1], marco); }
  }

  /* ================= Detalles sueltos ================= */
  /* Arrima objetos al azar dentro de un rectángulo (junto a paredes), sin pisar nada. */
  function arrimar(c, x0, y0, x1, y1, n, gen, op = {}) {
    let puestos = 0;
    for (let k = 0; k < n * 40 && puestos < n; k++) {
      const spr = gen(puestos, c.rnd());
      if (!spr) continue;
      const x = Math.round(x0 + c.rnd() * (x1 - x0)), y = Math.round(y0 + c.rnd() * (y1 - y0));
      if (!c.cabe(x, y, spr.w, spr.h, op.m === undefined ? 1 : op.m)) continue;
      c.pon(spr, x, y, op);
      puestos++;
    }
  }
  function flores(c, x, y, n = 4, col, ram = HIERBA) {
    const { g } = c;
    col = col || FLORES[Math.floor(c.rnd() * FLORES.length)];
    for (let m = 0; m < n; m++) {
      const fx = x + Math.round((c.rnd() - 0.5) * 8), fy = y + Math.round((c.rnd() - 0.5) * 6);
      if (!g.dentro(fx, fy) || c.B[fy * W + fx]) continue;
      g.set(fx, fy + 1, ram[1], ram).set(fx, fy, col).set(fx - 1, fy, col).set(fx + 1, fy, col).set(fx, fy - 1, col).set(fx, fy, "#fff4b0");
    }
  }
  function mata(g, x, y, ram = HIERBA) {
    /* mata alta en la rejilla de 8: dos briznas claras sobre una base oscura */
    x = Math.floor(x / 8) * 8 + 2; y = Math.floor(y / 8) * 8 + 6;
    g.set(x + 1, y - 2, ram[4], ram).set(x + 3, y - 2, ram[4], ram);
    g.set(x, y - 1, ram[3], ram).set(x + 1, y - 1, ram[1], ram).set(x + 3, y - 1, ram[1], ram).set(x + 4, y - 1, ram[3], ram);
    g.set(x + 1, y, ram[0], ram).set(x + 2, y, ram[1], ram).set(x + 3, y, ram[0], ram);
  }
  /* Malas hierbas y enredaderas en las juntas del empedrado. */
  /* Matas de hierba entre las losas: pocas y siempre en el mismo sitio de su baldosa. */
  function hierbajos(c, n, ok, ram = HIERBA) {
    const { g } = c;
    const max = Math.round(n / 4);
    let puestas = 0;
    for (let ty = 0; ty < H / T && puestas < max; ty++) for (let tx = 0; tx < W / T && puestas < max; tx++) {
      if (hash(tx, ty, c.s + 40) > 0.12) continue;
      const x = tx * T + 6, y = ty * T + 9;
      if (!ok(x, y) || !ok(x + 4, y) || !ok(x, y - 2)) continue;
      mata(g, x, y, ram); puestas++;
    }
  }
  /* (Antes: manchas de tierra irregulares. Ahora el empedrado queda limpio, como en los pueblos de 16 bits.) */
  function manchasTierra() {}
  function telarana(g, x, y, r, esquina) {
    /* esquina: "si" (arriba izquierda) | "sd" (arriba derecha) */
    const sx = esquina === "sd" ? -1 : 1;
    const col = (k) => k % 2 ? "rgba(0,0,0,0)" : null;
    for (let k = 0; k < 5; k++) {
      const a = (k / 4) * Math.PI / 2;
      for (let d = 0; d < r; d++) { const px = x + sx * Math.round(Math.cos(a) * d), py = y + Math.round(Math.sin(a) * d); if (hash(px, py, 9) > 0.15) g.set(px, py, SEDA[d < r * 0.5 ? 3 : 2], SEDA); }
    }
    for (let rr = 4; rr < r; rr += 4) for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI / 2;
      const px = x + sx * Math.round(Math.cos(a) * rr), py = y + Math.round(Math.sin(a) * rr);
      g.set(px, py, SEDA[2], SEDA);
    }
  }

  /* ================= Piezas de exterior ================= */
  /* Estandarte colgado con escudo (franjas y emblema). */
  function estandarte(g, x, y, w, h, ram, ram2 = R.tela.blanco, emblema = ORO) {
    for (let i = -1; i <= w; i++) g.set(x + i, y, ORO[i < 0 || i === w ? 2 : 4], ORO), g.set(x + i, y + 1, ORO[2], ORO);
    for (let j = 2; j < h; j++) for (let i = 0; i < w; i++) {
      const punta = j > h - 4 && Math.abs(i - (w - 1) / 2) < (j - (h - 4)) * 1.2 - 0.2 && (j - (h - 4)) > 0;
      if (punta && Math.abs(i - (w - 1) / 2) > (w / 2) - (j - (h - 4)) * 0.0) { /* recorte en V */ }
      const v = i < 1 ? 3 : i >= w - 1 ? 1 : 2 + (j < 4 ? 1 : 0);
      const banda = i < Math.round(w * 0.3) || i >= w - Math.round(w * 0.3);
      const rr = banda ? ram : ram2;
      if (j >= h - 3 && Math.abs(i - (w - 1) / 2) < (j - (h - 4))) continue;
      g.set(x + i, y + j, rr[v], rr);
    }
    /* emblema: escudo pequeño o letra */
    const ex = x + Math.round(w / 2) - 2, ey = y + Math.round(h * 0.35);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) if (!(j === 5 && (i === 0 || i === 3))) g.set(ex + i, ey + j, emblema[i < 2 ? 4 : 2], emblema);
    g.set(ex + 1, ey + 2, ram[2], ram).set(ex + 2, ey + 2, ram[2], ram).set(ex + 1, ey + 3, ram[1], ram);
  }
  /* Tejado de tejas en hileras regulares: canto claro, cuerpo, sombra y línea oscura bajo cada hilera. */
  function tejas(g, x0, y0, w, h, ram, s, op = {}) {
    for (let y = y0; y < y0 + h; y++) {
      const fila = Math.floor((y - y0) / 6), jy = (y - y0) % 6;
      for (let x = x0; x < x0 + w; x++) {
        const jx = md(x - x0 + (fila % 2) * 4, 8);
        let v = jy === 0 ? 3 : jy === 5 ? 0.4 : jy === 4 ? 1 : 2;
        if (jx === 0 && jy > 0 && jy < 5) v = 1;
        if (jx === 1 && jy > 0 && jy < 4) v = 3;
        g.set(x, y, ram[suave(v)], ram);
      }
    }
  }
  /* Edificio en 3/4: tejado, planta alta de entramado y planta baja de piedra. Devuelve la puerta. */
  function edificio(c, x0, w, yBase, op = {}) {
    const { g, s } = c;
    const hB = op.hBajo || 34, hA = op.hAlto === undefined ? 30 : op.hAlto, hT = op.hTecho || 40;
    const yG = yBase - hB, yU = yG - hA, yR = yU - hT;
    const techo = op.techo || TEJA_V, piedra = op.piedra || SILLAR, sd = s + x0 * 7;
    const pX = x0 + Math.round(w / 2) + (op.puertaDx || 0);
    /* Planta baja de piedra irregular. */
    for (let y = yG; y < yBase; y++) for (let x = x0; x < x0 + w; x++) {
      let v = texSillar(x, y - yG, sd, 7, 10 + (Math.floor((y - yG) / 7) % 3) * 2);
      if (y >= yBase - 3) v -= 0.7;
      if (y < yG + 3) v -= 1.2;
      g.set(x, y, piedra[suave(v, x, y)], piedra);
    }
    for (let x = x0 - 1; x <= x0 + w; x++) { g.set(x, yBase - 1, piedra[1], piedra); g.set(x, yBase - 2, piedra[3], piedra); }
    /* Planta alta: enlucido con vigas oscuras. */
    if (hA > 0) {
      const pan = op.panel || 18;
      for (let y = yU; y < yG; y++) for (let x = x0 - 2; x < x0 + w + 2; x++) {
        let v = 3 + (ruido(x, y, 3, sd) - 0.5) * 0.9 + (y < yU + 4 ? -1 : 0);
        g.set(x, y, ENLUCIDO[suave(v, x, y)], ENLUCIDO);
      }
      const viga = (xa, ya, xb, yb, g2 = 3) => {
        const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya));
        for (let k = 0; k <= n; k++) for (let q = 0; q < g2; q++) {
          const x = Math.round(xa + (xb - xa) * k / n) + (Math.abs(xb - xa) < Math.abs(yb - ya) || xa === xb ? q : 0), y = Math.round(ya + (yb - ya) * k / n) + (Math.abs(xb - xa) >= Math.abs(yb - ya) && xa !== xb ? q : 0);
          g.set(x, y, MADERA[q === 0 ? 3 : q === g2 - 1 ? 1 : 2], MADERA);
        }
      };
      const nP = Math.max(2, Math.round(w / pan)), paso = w / nP;
      for (let k = 0; k <= nP; k++) {
        const x = Math.round(x0 + k * paso) - (k === nP ? 3 : 0);
        viga(x, yU, x, yG - 1);
        if (k < nP) {
          const xa = x + 3, xb = Math.round(x0 + (k + 1) * paso) - 1;
          const tipo = op.panelTipo ? op.panelTipo(k, nP) : (k % 2 ? "x" : "d");
          if (tipo === "x") { viga(xa, yU + 3, xb - 2, yG - 4, 2); viga(xb - 2, yU + 3, xa, yG - 4, 2); }
          else if (tipo === "d") viga(k < nP / 2 ? xa : xb - 2, yG - 4, k < nP / 2 ? xb - 2 : xa, yU + 3, 2);
          else if (tipo === "v") {
            const cx = Math.round((xa + xb) / 2);
            for (let y = yU + 6; y < yG - 6; y++) for (let x2 = cx - 4; x2 <= cx + 4; x2++) {
              const borde = x2 === cx - 4 || x2 === cx + 4 || y === yU + 6 || y === yG - 7;
              g.set(x2, y, borde ? MADERA[2] : (x2 === cx || y === yU + 12 ? MADERA[1] : ["#101830", "#1c2c58", "#2c4a88", "#5a82c0", "#a8c8f0"][x2 < cx && y < yU + 12 ? 3 : 2]), MADERA);
            }
            for (let x2 = cx - 6; x2 <= cx + 6; x2++) g.set(x2, yG - 6, MADERA[3], MADERA);
          }
        }
      }
      viga(x0 - 2, yU, x0 + w + 1, yU, 3);
      viga(x0 - 3, yG - 3, x0 + w + 2, yG - 3, 4);
      /* canecillos bajo la viga */
      for (let k = 0; k <= nP; k++) { const x = Math.round(x0 + k * paso) - (k === nP ? 3 : 0); g.set(x, yG + 1, MADERA[2], MADERA).set(x + 1, yG + 1, MADERA[1], MADERA).set(x + 1, yG + 2, MADERA[1], MADERA); }
      sombraBanda(g, x0, yG + 1, w, 3, 1.5);
    }
    /* Tejado: faldón delantero, cumbrera y un poco del faldón trasero. */
    const ov = 4;
    tejas(g, x0 - ov, yR + 6, w + 2 * ov, hT - 4, techo, sd, { musgo: true });
    for (let y = yR; y < yR + 4; y++) for (let x = x0 - ov + 2; x < x0 + w + ov - 2; x++) g.set(x, y, techo[y === yR ? 1 : 0], techo);
    for (let y = yR + 3; y < yR + 6; y++) for (let x = x0 - ov; x < x0 + w + ov; x++) g.set(x, y, techo[y === yR + 3 ? 4 : y === yR + 4 ? 3 : 1], techo);
    for (let y = yR + 3; y < yU + 2; y++) { g.set(x0 - ov - 1, y, MADERA[2], MADERA); g.set(x0 + w + ov, y, MADERA[1], MADERA); }
    for (let x = x0 - ov; x < x0 + w + ov; x++) { g.set(x, yU + 1, MADERA[2], MADERA); g.set(x, yU + 2, MADERA[1], MADERA); }
    sombraBanda(g, x0 - 2, yU + 3, w + 4, 4, 2);
    /* Hastial frontal (como la posada de la referencia). */
    if (op.hastial) {
      const hw = op.hastial, cx = pX, ap = yR - 6, base = yU + 2;
      for (let y = ap; y <= base; y++) {
        const half = (y - ap) / (base - ap) * hw;
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
          const dist = half - Math.abs(x - cx);
          let col, ram;
          if (dist < 4) { ram = MADERA; col = dist < 1 ? 1 : x < cx ? 3 : 2; if (dist >= 3) col = 1; }
          else if (dist < 9 && y > ap + 8) { ram = techo; col = lim(Math.round(2 + (hash(x >> 1, y >> 1, sd) - 0.5) - (dist - 4) * 0.15), 0, 4); }
          else { ram = MADERA; col = (Math.round(x - cx) % 4 === 0) ? 1 : 2 + ((y - ap) < 8 ? 0 : 0) + (hash(Math.floor((x - cx + 100) / 4), y >> 3, sd) > 0.6 ? 1 : 0); }
          g.set(x, y, ram[col], ram);
        }
      }
      for (let x = Math.round(cx - hw); x <= cx + hw; x++) { g.set(x, base - 1, MADERA[3], MADERA); g.set(x, base, MADERA[1], MADERA); }
      /* ventanuco redondo */
      elipse(g, cx, ap + (base - ap) * 0.55, 4, 3.5, MADERA, 1);
      elipse(g, cx, ap + (base - ap) * 0.55, 2.6, 2.2, ["#101830", "#1c2c58", "#2c4a88", "#5a82c0", "#a8c8f0"], (x, y) => (x < cx && y < ap + (base - ap) * 0.55 ? 3 : 2));
    }
    /* Chimenea. */
    if (op.chimenea !== undefined) {
      const cx = x0 + op.chimenea, top = yR - 8;
      for (let y = top; y < yR + 14; y++) for (let x = cx - 4; x < cx + 5; x++) g.set(x, y, SILLAR_C[suave(texSillar(x, y, sd + 3, 4, 5) - (x > cx + 2 ? 0.6 : 0), x, y)], SILLAR_C);
      for (let x = cx - 5; x < cx + 6; x++) { g.set(x, top, SILLAR_C[4], SILLAR_C); g.set(x, top + 1, SILLAR_C[3], SILLAR_C); g.set(x, top + 2, SILLAR_C[1], SILLAR_C); }
      for (let x = cx - 3; x < cx + 4; x++) g.set(x, top - 1, OSC);
      sombraBanda(g, cx + 5, yR + 2, 4, 10, 1.6);
      c.humo.push([cx, top - 2]);
    }
    /* Puerta en arco con hoja abierta, ventanas y antorchas. */
    const anchoP = op.anchoPuerta || 20, altoP = Math.min(hB - 4, op.altoPuerta || 28);
    arco(g, pX, yBase - 2, anchoP, altoP, piedra, VACIO);
    for (let y = yBase - altoP + 8; y < yBase - 1; y++) for (let x = pX - anchoP / 2; x < pX - anchoP / 2 + 4; x++) g.set(x, y, MADERA[x === pX - anchoP / 2 ? 3 : 2], MADERA);
    for (let x = pX - anchoP / 2 + 1; x < pX + anchoP / 2; x++) g.set(x, yBase - 1, piedra[3], piedra);
    for (const dx of op.ventanas || [-w * 0.3, w * 0.3]) ventana(g, Math.round(pX + dx), yBase - 9, 11, 13, { marco: piedra });
    if (op.antorchas !== false) for (const dx of [-anchoP / 2 - 7, anchoP / 2 + 7]) {
      const t = SPR.antorchaPared();
      g.pegar(t, Math.round(pX + dx - 3), yBase - altoP - 2);
      c.luz(pX + dx, yBase - altoP + 1, 30, "#ffb050", 1, 0.7);
    }
    if (op.estandartes) for (const dx of op.estandartes) estandarte(g, Math.round(pX + dx - 5), yU + 4, 11, hA + 6, op.colEst || R.tela.oliva, R.tela.blanco);
    if (op.cartel) { const cs = SPR.cartelPared(op.cartel); g.pegar(cs, pX - 10 + (op.cartelDx || 0), yU + 2); }
    if (op.escudo) escudoCruzado(g, pX, yU + 10);
    sombraBanda(g, x0 - 2, yBase, w + 4, 5, 2);
    c.bloq(x0 - ov, Math.max(0, yR - 8), w + 2 * ov, yBase - Math.max(0, yR - 8));
    return [pX, yBase + 4];
  }
  function escudoCruzado(g, cx, y) {
    for (let k = -8; k <= 8; k++) { g.set(cx + k, y + 8 + Math.round(k * 0.6), HIERRO[3], HIERRO); g.set(cx + k, y + 8 - Math.round(k * 0.6), HIERRO[3], HIERRO); }
    for (let j = 0; j < 12; j++) for (let i = -5; i <= 5; i++) {
      if (j > 7 && Math.abs(i) > 12 - j) continue;
      const borde = Math.abs(i) === 5 || j === 0 || (j > 7 && Math.abs(i) === 12 - j);
      g.set(cx + i, y + 2 + j, borde ? ORO[i < 0 ? 4 : 2] : TEJA_V[i < 0 ? 3 : 2], borde ? ORO : TEJA_V);
    }
    g.set(cx, y + 6, ORO[4], ORO).set(cx - 1, y + 7, ORO[3], ORO).set(cx + 1, y + 7, ORO[3], ORO).set(cx, y + 8, ORO[3], ORO);
  }
  /* Barandilla de madera (pasamanos grueso y balaustres). */
  function barandilla(c, x0, x1, y, hueco) {
    const { g } = c;
    for (let x = x0; x <= x1; x++) {
      if (hueco && x >= hueco[0] && x <= hueco[1]) continue;
      for (let j = 0; j < 4; j++) g.set(x, y + j, MADERA[j === 0 ? 4 : j === 1 ? 3 : j === 2 ? 2 : 1], MADERA);
      if ((x - x0) % 6 < 2) for (let j = 4; j < 11; j++) g.set(x, y + j, MADERA[(x - x0) % 6 === 0 ? 3 : 1], MADERA);
      for (let j = 11; j < 13; j++) g.set(x, y + j, MADERA[j === 11 ? 3 : 1], MADERA);
      if ((x - x0) % 36 === 0 || (hueco && (x === hueco[0] - 4 || x === hueco[1] + 1))) for (let j = -3; j < 14; j++) for (let q = 0; q < 4; q++) g.set(x + q, y + j, MADERA[j === -3 ? 4 : q === 0 ? 3 : q === 3 ? 1 : 2], MADERA);
    }
    for (let x = x0; x <= x1; x++) { if (hueco && x >= hueco[0] && x <= hueco[1]) continue; oscurecer(g, x, y + 13, 2); oscurecer(g, x + 1, y + 14, 1); }
    c.bloq(x0, y - 3, x1 - x0 + 1, 17);
    if (hueco) c.bloq(hueco[0], y - 3, hueco[1] - hueco[0] + 1, 17, 0);
  }
  SPR.farolBrazo = (izq = false) => {
    const s = sprite(16, 38, (g) => {
      for (let j = 4; j < 37; j++) { g.set(11, j, MADERA[3], MADERA); g.set(12, j, MADERA[2], MADERA); g.set(13, j, MADERA[1], MADERA); }
      for (let i = 10; i < 15; i++) g.set(i, 36, MADERA[1], MADERA);
      for (let i = 3; i < 13; i++) { g.set(i, 4, MADERA[3], MADERA); g.set(i, 5, MADERA[1], MADERA); }
      g.set(10, 6, MADERA[2], MADERA).set(9, 6, MADERA[1], MADERA).set(10, 7, MADERA[1], MADERA);
      g.set(4, 6, HIERRO[2], HIERRO);
      for (let i = 2; i < 7; i++) g.set(i, 7, HIERRO[3], HIERRO);
      for (let j = 8; j < 14; j++) for (let i = 2; i < 7; i++) g.set(i, j, i === 2 || i === 6 ? HIERRO[1] : FUEGO[j < 10 ? 4 : 3], i === 2 || i === 6 ? HIERRO : FUEGO);
      for (let i = 2; i < 7; i++) g.set(i, 14, HIERRO[2], HIERRO);
      g.set(4, 15, HIERRO[1], HIERRO);
    });
    return izq ? s : s.espejo();
  };
  SPR.mostrador = (w, v = 0) => sprite(w, 26, (g) => {
    for (let j = 0; j < 8; j++) for (let i = 0; i < w; i++) g.set(i, 4 + j, TABLA[j === 0 ? 4 : j === 7 ? 2 : (texTabla(i, j, 5, 4) > 2.4 ? 4 : 3)], TABLA);
    for (let j = 12; j < 25; j++) for (let i = 0; i < w; i++) {
      const pi = i % 14, borde = pi === 0 || pi === 13 || j === 13 || j === 23;
      let v2 = borde ? 1 : pi === 1 || j === 14 ? 3 : 2;
      if (j === 12) v2 = 1; if (j === 24) v2 = 0;
      g.set(i, j, MADERA[v2], MADERA);
    }
    objetosMesa(g, w * 0.3, 8, v, 3, w * 0.4);
    objetosMesa(g, w * 0.75, 8, v + 1, 2, w * 0.3);
  });
  SPR.estante = (w, h, v = 0) => sprite(w, h, (g) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(i, j, MADERA[i === 0 || i === w - 1 ? 2 : (j % 11 === 10 ? 3 : 0)], MADERA);
    for (let j = 10; j < h; j += 11) for (let i = 0; i < w; i++) g.set(i, j, MADERA[3], MADERA), g.set(i, j + 1 < h ? j + 1 : j, MADERA[1], MADERA);
    const BOT = [R.piel.esmeralda, R.tela.granate, ALF_AZUL, ORO, R.tela.violeta, HUESO];
    for (let fila = 0; fila * 11 + 10 <= h; fila++) {
      const yb = fila * 11 + 9;
      for (let x = 2; x < w - 3;) {
        const k = Math.floor(hash(x, fila, v * 13) * 9);
        if (k < 6) { const ram = BOT[k]; const alto = 5 + (k % 3); for (let j = 0; j < alto; j++) { const ancho = j > alto - 3 ? 1 : 2; for (let q = 0; q < ancho; q++) g.set(x + q, yb - j, ram[j > alto - 3 ? 1 : q === 0 ? 4 : 2], ram); } g.set(x, yb - alto, MADERA[3], MADERA); x += 4; }
        else if (k < 8) { for (let j = 0; j < 4; j++) for (let q = 0; q < 3; q++) g.set(x + q, yb - j, HUESO[q === 0 ? 4 : 2], HUESO); x += 5; }
        else x += 3;
      }
    }
  });
  SPR.escalera = (w, n, ram = MADERA) => sprite(w, n * 5 + 2, (g) => {
    for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) for (let i = 1; i < w - 1; i++) {
      const v = j < 3 ? (3 + (k < n / 2 ? 0 : 0) - (hash(i >> 3, k, 5) > 0.7 ? 1 : 0)) : 1;
      g.set(i, k * 5 + j, ram[v - (k < 2 ? 1 : 0)], ram);
    }
    for (let j = 0; j < n * 5 + 2; j++) { g.set(0, j, ram[4], ram); g.set(w - 1, j, ram[1], ram); }
  });
  SPR.puesto = (toldo = ALFOMBRA, v = 0) => sprite(44, 40, (g) => {
    for (const x of [3, 39]) for (let j = 8; j < 38; j++) g.set(x, j, MADERA[3], MADERA).set(x + 1, j, MADERA[1], MADERA);
    /* mostrador con género */
    caja3(g, 1, 22, 42, 8, 8, MADERA, MADERA, { vetas: 3 });
    const GEN = [[TEJA_R, 1], [HIERBA, 0], [ORO, 1], [R.tela.violeta, 0], [PAJA, 1]];
    for (let k = 0; k < 5; k++) {
      const [ram] = GEN[(k + Math.floor(v * 5)) % 5], cx = 6 + k * 8;
      for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
        const dx = (i - 3) / 3.6, dy = (j - 3.5) / 3.2;
        if (dx * dx + dy * dy > 1) continue;
        g.set(cx + i - 1, 21 + j, ram[lim(Math.round(2.6 - dx - dy + ((i + j) % 2 ? 0.4 : -0.3)), 1, 4)], ram);
      }
    }
    /* toldo a rayas visto desde arriba */
    for (let j = 0; j < 14; j++) for (let i = 0; i < 44; i++) {
      const raya = Math.floor(i / 6) % 2 === 0;
      const ram = raya ? toldo : R.tela.blanco;
      let t = j < 2 ? 4 : j > 10 ? 1 : 3 - (i % 6 === 5 ? 1 : 0);
      g.set(i, 2 + j, ram[t], ram);
    }
    for (let i = 0; i < 44; i++) if (i % 6 < 4) g.set(i, 16, (Math.floor(i / 6) % 2 === 0 ? toldo : R.tela.blanco)[1], toldo);
  });

  /* Memoria de sprites: los mismos argumentos dan el mismo dibujo (los árboles se cuantizan a 8 variantes). */
  {
    const CUANT = { arbol: 1, pino: 1, roca: 1, arbusto: 1, seta: 1, hueso: 1, estalagmita: 1, capullo: 1 };
    for (const k of Object.keys(SPR)) {
      const f = SPR[k], memo = new Map();
      SPR[k] = (...a) => {
        if (CUANT[k] && typeof a[0] === "number") a[0] = Math.round(a[0] * 8) / 8;
        if (CUANT[k] && typeof a[1] === "number") a[1] = Math.round(a[1] * 8) / 8;
        const clave = a.map(x => (Array.isArray(x) ? x[2] : x)).join("|");
        if (!memo.has(clave)) memo.set(clave, f(...a));
        return memo.get(clave);
      };
    }
  }
  /* ================= Tipos de mapa ================= */
  const MAPA = {};

  /* ---------- Aldea: plaza empedrada frente a la posada ---------- */
  MAPA.aldea = (c) => {
    const { g, s, v } = c;
    const yF = 296;
    /* suelo: empedrado grande, con bordes de hierba y tierra */
    c.suelo(0, 0, W, H, ADOQUIN, (x, y) => texAdoquin(x, y, s, 11, 8.5));
    manchasTierra(c, 26, (x, y) => y > 136 && y < yF);
    arboleda(c, 128);
    const tav = v === 1 ? 92 : 128, techo = v === 2 ? TEJA_R : TEJA_V;
    const anchoT = 150;
    const puertaT = edificio(c, tav - anchoT / 2, anchoT, 134, { hBajo: 40, hAlto: 32, hTecho: 40, techo, hastial: 34, estandartes: [-44, 44], chimenea: v === 1 ? 20 : anchoT - 26, ventanas: [-40, 40], colEst: v === 2 ? R.tela.granate : R.tela.oliva, cartel: "posada", panelTipo: (k, n) => (k === 0 || k === n - 1 ? "v" : k % 2 ? "x" : "d") });
    /* casas vecinas a los lados */
    if (v === 1) {
      edificio(c, 178, 100, 128, { hBajo: 30, hAlto: 26, hTecho: 36, techo: PAJA, chimenea: 30, ventanas: [-26], puertaDx: 10, antorchas: false, cartel: "espada", panelTipo: k => (k % 2 ? "v" : "d") });
    } else {
      edificio(c, -40, 70, 126, { hBajo: 30, hAlto: 24, hTecho: 34, techo: v === 2 ? TEJA_V : TEJA_R, ventanas: [-22], puertaDx: 18, antorchas: false, cartel: v === 2 ? "iglesia" : "objetos", panelTipo: k => (k % 2 ? "v" : "x") });
      edificio(c, 220, 76, 126, { hBajo: 30, hAlto: 24, hTecho: 34, techo: v === 2 ? PAJA : TEJA_A, chimenea: 40, ventanas: [24], puertaDx: -20, antorchas: false, cartel: "espada", panelTipo: k => (k % 2 ? "x" : "v") });
    }
    /* barandilla abajo con hueco para entrar */
    const hx = v === 1 ? 150 : 128;
    c.suelo(0, yF + 10, W, H - yF - 10, HIERBA, (x, y) => texHierba(x, y, s));
    c.suelo(hx - 12, yF + 8, 24, H - yF - 8, TIERRA, (x, y) => texTierra(x, y, s) + (Math.abs(x - hx) > 10 ? -0.7 : 0));
    barandilla(c, 0, W - 1, yF, [hx - 13, hx + 12]);
    for (let k = 0; k < 18; k++) mata(g, Math.floor(hash(k, 1, s) * W), yF + 16 + Math.floor(hash(k, 2, s) * 8));
    /* farolas en poste junto a la entrada */
    for (const [x, izq] of [[24, false], [W - 25, true]]) { c.pon(SPR.farolBrazo(izq), x, yF - 2, { som: 4 }); c.luz(x + (izq ? -7 : 7), yF - 26, 34, "#ffd070", 1, 0.8); }
    /* junto a la posada: barriles, mesa con jarras, flores */
    const L = tav - anchoT / 2, Rr = tav + anchoT / 2;
    const P = [];
    P.push([SPR.barril(0.7), puertaT[0] + 26, 152], [SPR.barril(0.2), puertaT[0] + 38, 150]);
    P.push([SPR.mesaLarga(30, s, 5), Rr - 20, 156], [SPR.taburete(), Rr - 30, 166], [SPR.taburete(), Rr - 12, 166]);
    P.push([SPR.maceta(FLORES[0], 1), puertaT[0] - 20, 144], [SPR.maceta(FLORES[1], 2), Rr - 6, 142], [SPR.maceta(FLORES[3], 3), L + 6, 142]);
    P.push([SPR.banco(26), puertaT[0] - 38, 146]);
    P.push([SPR.mesaLarga(24, s + 3, 3), L + 16, 170], [SPR.taburete(), L + 4, 180], [SPR.taburete(), L + 26, 182]);
    for (const [sp, x, y] of P) if (x > -10 && x < W + 10) c.pon(sp, x, y);
    /* barriles apilados y cajas en las esquinas */
    c.pon(SPR.barril(0.5, true), W - 16, 176); c.pon(SPR.barril(0.1, true), W - 14, 188); c.pon(SPR.barril(0.9), W - 30, 190);
    c.pon(SPR.caja(0.2, 14), 12, 196); c.pon(SPR.caja(0.7, 12), 22, 204); c.pon(SPR.saco(0.3), 8, 210);
    if (v !== 2) { c.pon(SPR.carro(), 40, 250, { som: 16 }); c.pon(SPR.saco(0.6), 66, 252); }
    c.pon(SPR.maceta(FLORES[4], 6), W - 34, 240); c.pon(SPR.barril(0.3), W - 20, 244);
    /* mesas de abajo con libros y velas */
    c.pon(SPR.mesaLarga(28, s + 9, 4), 54, 274); c.pon(SPR.taburete(), 40, 284); c.pon(SPR.taburete(), 68, 284);
    c.pon(SPR.mesaLarga(30, s + 11, 4), 196, 272); c.pon(SPR.taburete(), 182, 282); c.pon(SPR.taburete(), 210, 282);
    c.luz(54, 268, 16, "#ffc060", 1, 0.5); c.luz(196, 266, 16, "#ffc060", 1, 0.5);
    let pnj = [puertaT[0] - 24, 160], pnjDir = "abajo";
    if (v === 1) {
      c.pon(SPR.pozo(TEJA_R), 200, 232, { som: 14 });
      c.pon(SPR.puesto(ALF_AZUL, 0.3), 196, 196 - 10, { som: 0 });
      pnj = [196, 168];
    } else if (v === 2) {
      c.pon(SPR.pozo(TEJA_V), 54, 232, { som: 14 });
      c.pon(SPR.puesto(ALFOMBRA, 0.6), 204, 222, { som: 0 });
      pnj = [204, 196];
    }
    hierbajos(c, 70, (x, y) => y > 140 && y < yF - 2 && !c.B[y * W + x]);
    c.dibujar();
    return { entrada: [hx, H - 1], pasos: [[hx, yF + 14]], reunion: [puertaT[0] + (v === 1 ? 10 : 0), 226], pnj, pnjDir, enemigos: [[60, 236], [206, 238], [128, 186]] };
  };

  /* ---------- Taberna: interior con barra, chimenea y mesas ---------- */
  MAPA.taberna = (c) => {
    const { g, s, v } = c;
    c.espejo = v === 1;
    const X = c.X;
    const yc = 14, hc = 58;
    const S = sala(c, {
      x0: 20, x1: 235, yCara: yc, hCara: hc, yAbajo: 302, puerta: [128, 24],
      tapa: (x, y) => [MADERA, 1.2 + (texTabla(y, x, s + 4, 5) > 2.4 ? 0.8 : 0)],
      cara: (x, y, yy) => {
        if (yy < 3) return [MADERA, yy === 0 ? 3 : 1.6];
        if (yy > 36) { const pl = Math.floor((x + 300) / 7); return [TABLA, (x % 7 === 0 ? 0.8 : 2.3 + (hash(pl, 1, s) - 0.5) * 0.8) + (yy === 37 ? 1.2 : 0) - (yy > 54 ? 0.8 : 0)]; }
        if (yy > 33) return [MADERA, yy === 34 ? 3 : 1.4];
        if ((x - 20) % 30 < 3) return [MADERA, (x - 20) % 30 === 0 ? 3 : 1.5];
        return [ENLUCIDO, 2.7 + (ruido(x, y, 3, s) - 0.5) * 0.9 - (yy < 6 ? 0.8 : 0)];
      },
      piso: (x, y) => [TABLA_G, texTabla(x, y, s, 6) + 0.2]
    });
    const yp = S.yp;
    /* alfombras */
    const alf = (x0, y0, w, h, ram) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const bx = Math.min(x - x0, x0 + w - 1 - x), by = Math.min(y - y0, y0 + h - 1 - y), b = Math.min(bx, by);
        let t = b === 0 ? 1 : b < 3 ? ((b === 1) ? 4 : 2) : ((Math.abs((x - x0 - w / 2)) + Math.abs(y - y0 - h / 2)) % 8 < 2 ? 3 : 2);
        
        g.set(x, y, ram[t], ram);
        if (b === 0 && (x + y) % 2 && (by === 0)) g.set(x, y + (y === y0 ? -1 : 1), HUESO[3], HUESO);
      }
    };
    /* chimenea en la pared del fondo */
    const fx = X(62);
    for (let y = 4; y < yp; y++) for (let x = fx - 24; x <= fx + 24; x++) {
      const hogar = y > yp - 26;
      const w2 = hogar ? 24 : 18 - Math.max(0, (yp - 26 - y) * 0) ;
      if (Math.abs(x - fx) > w2) continue;
      let vv = texSillar(x, y, s + 9, 6, 9);
      if (Math.abs(x - fx) === w2) vv = x < fx ? 3.6 : 1;
      g.set(x, y, SILLAR_C[suave(vv, x, y)], SILLAR_C);
    }
    arco(g, fx, yp - 2, 26, 20, SILLAR_C, VACIO);
    for (let y = yp - 10; y < yp - 1; y++) for (let x = fx - 11; x <= fx + 11; x++) { const d = Math.hypot((x - fx) / 11, (y - (yp - 2)) / 9); if (d < 1) g.set(x, y, FUEGO[lim(Math.round(4 - d * 4 + (hash(x, y, 2) - 0.5)), 0, 4)], FUEGO); }
    for (let x = fx - 8; x <= fx + 8; x += 4) g.set(x, yp - 2, MADERA[1], MADERA).set(x + 1, yp - 2, MADERA[2], MADERA);
    for (let x = fx - 27; x <= fx + 27; x++) { g.set(x, yp - 27, MADERA[4], MADERA); g.set(x, yp - 26, MADERA[3], MADERA); g.set(x, yp - 25, MADERA[1], MADERA); }
    g.pegar(SPR.vela(3), fx - 22, yp - 36); g.pegar(SPR.vela(5), fx + 18, yp - 38);
    escudoCruzado(g, fx, yc + 2);
    c.luz(fx, yp - 4, 80, "#ff9a40", 1, 1.3);
    c.luz(fx - 20, yp - 33, 14, "#ffc060", 0, 0.3); c.luz(fx + 20, yp - 35, 14, "#ffc060", 0, 0.3);
    /* ventana y puerta de la cocina */
    ventana(g, X(118), yc + 30, 14, 18, { marco: SILLAR_C, luz: true });
    c.luz(X(118), yc + 22, 40, "#a8c8ff", 0, 0.5);
    /* barra: estanterías al fondo, toneles y el mostrador */
    const ex = X(150) - (c.espejo ? 80 : 0);
    g.pegar(SPR.estante(80, 34, s), ex, yc + 4);
    const bx0 = c.espejo ? 20 : 146, bw = 236 - 146;
    c.pon(SPR.mostrador(bw, s), bx0 + bw / 2, yp + 44, { som: 0 });
    c.bloq(bx0, yp + 18, bw, 28);
    for (let x = bx0; x < bx0 + bw; x++) oscurecer(g, x, yp + 45, 2), oscurecer(g, x, yp + 46, 1), oscurecer(g, x + 2, yp + 47, 1);
    c.pon(SPR.barril(0.3), X(222), yp + 14, { som: 0 }); c.pon(SPR.barril(0.8), X(208), yp + 12, { som: 0 });
    c.pon(SPR.caja(0.2, 12), X(160), yp + 12, { som: 0 });
    for (let k = 0; k < 4; k++) c.pon(SPR.taburete(), X(162 + k * 18), yp + 56, { som: 4 });
    c.luz(X(190), yp + 28, 34, "#ffc060", 0, 0.6);
    /* escalera a las habitaciones */
    const esc = SPR.escalera(24, 11);
    c.pon(esc, X(32), yp + 56, { som: 0 });
    for (let j = yp; j < yp + 56; j++) g.set(X(45), j, MADERA[2], MADERA);
    /* alfombra y mesas */
    const v2 = v === 2;
    alf(X(c.espejo ? 152 : 66) + (v2 ? 10 : 0), yp + 92 + (v2 ? 70 : 0), 90, 64, v2 ? ALF_AZUL : ALFOMBRA);
    const mesas = v2 ? [[X(64), yp + 112], [X(110), yp + 196], [X(70), yp + 168], [X(140), yp + 128]] : [[X(70), yp + 118], [X(124), yp + 146], [X(80), yp + 190], [X(186), yp + 196]];
    mesas.forEach(([x, y], k) => {
      c.pon(SPR.mesaRedonda(s + k, 3), x, y);
      for (const [dx, dy] of [[-17, -2], [17, -1], [0, 10]]) if (hash(k, dx, s) > 0.2) c.pon(SPR.taburete(), x + dx, y + dy, { som: 4 });
      c.luz(x, y - 9, 26, "#ffc060", 0, 0.55);
    });
    /* barriles y cajas junto a la puerta */
    c.pon(SPR.barril(0.1), X(206), 284); c.pon(SPR.barril(0.6), X(220), 290); c.pon(SPR.barril(0.4), X(214), 270);
    c.pon(SPR.caja(0.4, 14), X(38), 290); c.pon(SPR.saco(0.2), X(52), 294); c.pon(SPR.saco(0.8), X(28), 276);
    c.pon(SPR.maceta(FLORES[0], 4), X(104), 296); c.pon(SPR.maceta(FLORES[1], 5), X(152), 296);
    /* mesa larga con bancos a la derecha y cosas junto a las paredes */
    c.pon(SPR.banco(44), X(194), yp + 120, { som: 0 });
    c.pon(SPR.mesaLarga(46, s + 7, 5), X(194), yp + 134);
    c.pon(SPR.banco(44), X(194), yp + 146, { som: 0 });
    c.luz(X(194), yp + 124, 30, "#ffc060", 0, 0.5);
    const lados = c.espejo ? [[200, yp + 96, 228, 290]] : [[26, yp + 66, 50, 280]];
    for (const [a, b, c2, d] of lados) arrimar(c, a, b, c2, d, 5, (k, r) => (r < 0.35 ? SPR.barril(r) : r < 0.6 ? SPR.caja(r, 12) : r < 0.8 ? SPR.saco(r) : SPR.maceta(FLORES[k % 6], r)));
    arrimar(c, c.espejo ? 26 : 210, yp + 70, c.espejo ? 50 : 230, 250, 4, (k, r) => (r < 0.4 ? SPR.barril(r) : r < 0.7 ? SPR.maceta(FLORES[(k + 2) % 6], r) : SPR.caja(r, 12)));
    /* antorchas de pared */
    for (const x of [X(98), X(138), X(228) - (c.espejo ? 0 : 0)]) { g.pegar(SPR.antorchaPared(), x - 3, yc + 20); c.luz(x, yc + 23, 36, "#ffb050", 1, 0.7); }
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.6);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [X(186), yp + 84], pnj: [X(188), yp + 20], pnjDir: "abajo", enemigos: [[X(60), 240], [X(140), 228], [X(100), 270]] };
  };

  /* ---------- Bosque: claro con hoguera (noche), roble viejo o arroyo ---------- */
  MAPA.bosque = (c) => {
    const { g, s, v, opts } = c;
    const lugar = opts.lugar || "";
    const modo = lugar === "campamento_krug" ? 0 : lugar === "robledal" ? 1 : v;
    const cx = 128, cy = 178;
    const claro = (x, y) => Math.hypot((x - cx) / 84, (y - cy) / 70) + (fbm(x, y, 14, s) - 0.5) * 0.5;
    const senda = (x, y) => Math.abs(x - (cx + Math.sin(y / 30 + s) * 10)) < 9 && y > cy;
    const arroyo = modo === 2 ? (x) => 236 - x * 0.35 + Math.sin(x / 18 + s) * 8 : null;
    c.suelo(0, 0, W, H, HIERBA, (x, y) => texHierba(x, y, s));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = claro(x, y);
      if ((k < 0.42 && modo === 0) || senda(x, y)) g.set(x, y, TIERRA[suave(texTierra(x, y, s) - (Math.abs(x - (cx + Math.sin(y / 30 + s) * 10)) > 7.5 && !(k < 0.4 && modo === 0) ? 1 : 0))], TIERRA);
      if (arroyo) {
        const d = Math.abs(y - arroyo(x));
        if (d < 7) { g.set(x, y, AGUA[suave(d > 5.5 ? 3 : texAgua(x, y))], AGUA); c.B[y * W + x] = 1; }
        else if (d < 9) g.set(x, y, TIERRA[d < 8 ? 1 : 2], TIERRA);
      }
    }
    if (arroyo) {
      for (let x = 4; x < W; x += 12) c.agua.push([x, Math.round(arroyo(x)) + (x % 3) - 1]);
      /* piedras para cruzar */
      const xs = cx + 4;
      for (let k = -2; k <= 2; k++) { const px = xs + k * 7, py = Math.round(arroyo(px)) + k * 1; elipse(g, px, py, 3, 2, PIEDRA, (x, y) => (y < py ? 3 : 2), 1); c.bloq(px - 3, py - 3, 7, 6, 0); }
    }
    for (let k = 0; k < 160; k++) { const x = Math.floor(hash(k, 1, s + 6) * W), y = Math.floor(hash(k, 2, s + 6) * H); if (claro(x, y) > 0.5 && !c.B[y * W + x]) mata(g, x, y); }
    for (let k = 0; k < 16; k++) flores(c, Math.floor(hash(k, 3, s) * W), Math.floor(hash(k, 4, s) * H), 3);
    /* Borde del bosque: hileras de árboles redondos a tresbolillo, como el bosque de los mapas de 16 bits. */
    const bordes = [];
    for (let fila = 0, y = -4; y < H + 12; fila++, y += 13) for (let x = (fila & 1) ? -2 : -11; x < W + 12; x += 18) {
      const k2 = claro(x, y);
      const sx = cx + Math.sin(y / 30 + s) * 10;
      if (k2 < 1.3 || (y > cy - 30 && Math.abs(x - sx) < 34)) continue;
      if (arroyo && Math.abs(y - arroyo(x)) < 14 && Math.abs(x - cx) < 40) continue;
      bordes.push([x, y]);
    }
    for (const [x, y] of bordes) { const vv = hash(x, y, s); c.pon(vv > 0.85 ? SPR.pino(vv) : SPR.arbol(vv), x, y + 14, { som: 0 }); }
    sembrar(c, 10, (x, y) => claro(x, y) > 0.85 && claro(x, y) < 1.25 && Math.abs(x - cx) > 24, 14).forEach(([x, y]) => c.pon(SPR.arbusto(SETO, hash(x, y, 2), hash(x, y, 3) > 0.6 ? FLORES[1] : null), x, y));
    sembrar(c, 6, (x, y) => claro(x, y) > 0.6 && claro(x, y) < 1.05, 12).forEach(([x, y]) => c.pon(SPR.roca(PIEDRA, hash(x, y, 4)), x, y));
    sembrar(c, 8, (x, y) => claro(x, y) > 0.7 && claro(x, y) < 1.2, 8).forEach(([x, y]) => c.pon(SPR.seta(hash(x, y, 5)), x, y, { som: 2 }));
    let pnj = [cx + 30, cy - 18], reunion = [cx, cy + 40], amb = null;
    if (modo === 0) {
      /* campamento nocturno: hoguera, troncos, tiendas, petates */
      c.pon(SPR.hoguera(), cx, cy + 4, { som: 0 });
      c.luz(cx, cy - 2, 96, "#ff9a40", 1, 1.6);
      c.chispas.push([cx, cy - 6]);
      c.humo.push([cx, cy - 12]);
      c.pon(SPR.tronco(26), cx - 28, cy + 6, { som: 6 }); c.pon(SPR.tronco(22), cx + 30, cy + 2, { som: 6 });
      c.pon(SPR.tronco(24), cx + 2, cy - 18, { som: 6 });
      c.pon(SPR.tienda(R.tela.oliva, 0.2), cx - 54, cy - 32); c.pon(SPR.tienda(R.tela.terracota, 0.6), cx + 56, cy - 36);
      c.pon(SPR.caja(0.4, 12), cx + 78, cy - 22); c.pon(SPR.saco(0.5), cx + 74, cy - 12); c.pon(SPR.barril(0.3), cx - 76, cy - 18);
      c.pon(SPR.armero(3), cx - 70, cy + 22);
      pnj = [cx + 22, cy - 6];
      amb = 0.28;
      c.efectos.push("luciernagas");
    } else if (modo === 1) {
      /* roble ancestral en el centro-arriba con raíces y piedras rúnicas */
      const roble = sprite(80, 76, (g2, C) => {
        const r = 32, ox = 40, oy = 34;
        for (let j = oy + 14; j < oy + 40; j++) for (let i = -6; i <= 6; i++) g2.set(ox + i, j, MADERA[CIL((i + 6.5) / 13)], MADERA);
        C().curva(ox - 6, oy + 38, ox - 14, oy + 40, ox - 22, oy + 41, 3, 1.5).curva(ox + 6, oy + 38, ox + 14, oy + 39, ox + 24, oy + 41, 3, 1.5).pintar(g2, MADERA, { relieve: 1 });
        const lob = [[ox, oy, r - 7, r - 11]];
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; lob.push([ox + Math.cos(a) * (r - 9), oy + Math.sin(a) * (r - 13), 8, 7]); }
        bola(g2, lob, ARBOL, r, oy - 2, ox);
        /* racimos de hojas en rejilla al tresbolillo: arcos claros en la luz, oscuros en la sombra */
        for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) {
          const x = ox - 30 + i * 7 + (j % 2) * 3, y = oy - 22 + j * 7;
          const t = ARBOL.indexOf(g2.get(x, y));
          if (t < 1 || ARBOL.indexOf(g2.get(x - 3, y + 2)) < 1 || ARBOL.indexOf(g2.get(x + 4, y + 2)) < 1) continue;
          const col = t >= 3 ? ARBOL[2] : t === 2 ? ARBOL[1] : ARBOL[0];
          g2.set(x - 2, y + 1, col, ARBOL).set(x - 1, y, col, ARBOL).set(x, y, col, ARBOL).set(x + 1, y, col, ARBOL).set(x + 2, y + 1, col, ARBOL);
          if (t === 2 && j < 4) g2.set(x - 1, y - 1, ARBOL[3], ARBOL).set(x, y - 1, ARBOL[3], ARBOL);
        }
      });
      c.pon(roble, cx, cy - 6, { som: 28 });
      for (const [dx, dy] of [[-44, 18], [44, 16]]) c.pon(sprite(10, 16, (g2) => { caja3(g2, 1, 2, 8, 3, 11, PIEDRA, PIEDRA); g2.set(4, 8, MUSGO_AB[4], MUSGO_AB).set(5, 9, MUSGO_AB[3], MUSGO_AB).set(4, 10, MUSGO_AB[4], MUSGO_AB); }), cx + dx, cy + dy);
      c.brillos.push([cx - 44, cy + 10], [cx + 44, cy + 8]);
      pnj = [cx + 18, cy + 4];
      c.efectos.push("hojas");
    } else {
      c.pon(SPR.tronco(28), cx - 40, cy + 10, { som: 6 });
      c.pon(SPR.arbusto(SETO, 0.4, FLORES[0]), cx + 46, cy - 10);
      pnj = [cx - 34, cy - 10];
      c.efectos.push("hojas");
    }
    c.dibujar();
    if (amb !== null) { iluminar(c, amb); noche(c, [cx, cy, 60]); }
    return { entrada: [cx + Math.round(Math.sin(H / 30 + s) * 10), H - 1], pasos: [[cx, cy + 70]], reunion, pnj, pnjDir: "abajo", enemigos: [[cx - 64, cy - 6], [cx + 66, cy + 10], [cx, cy - 50]] };
  };
  /* Tinte nocturno azulado (menos cerca de la luz indicada). */
  function noche(c, [lx, ly, lr], k = 0.32) {
    const { g } = c, cache = new Map();
    for (let i = 0; i < g.c.length; i++) {
      const col = g.c[i];
      if (!col || g.r[i] === FUEGO) continue;
      const x = i % W, y = (i / W) | 0, d = Math.hypot(x - lx, (y - ly) * 1.2) / lr;
      const f = d < 1 ? k * Math.max(0, d * d) : k;
      const q = Math.round(f * 8) / 8;
      if (q <= 0) continue;
      const clave = col + q;
      let nc = cache.get(clave);
      if (!nc) {
        const n = parseInt(col.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
        const m = (a, t) => Math.round(a + (t - a) * q);
        nc = "#" + ((1 << 24) + (m(r, 18) << 16) + (m(gg, 28) << 8) + m(b, 64)).toString(16).slice(1);
        cache.set(clave, nc);
      }
      g.c[i] = nc;
    }
  }
  /* Arboleda de fondo detrás de las casas (se pinta antes que los edificios). */
  function arboleda(c, yMax) {
    const { g, s } = c;
    c.suelo(0, 0, W, yMax, HIERBA, (x, y) => texHierba(x, y, s) - 0.8);
    for (let k = 0; k < 26; k++) {
      const x = Math.floor(hash(k, 1, s + 70) * (W + 30)) - 15, y = 18 + Math.floor(hash(k, 2, s + 70) * (yMax - 40));
      const t = SPR.arbol(hash(k, 3, s));
      sombraSuave(g, x + 2, y - 1, 10, 4);
      g.pegar(t, x - (t.w >> 1), y - t.h + 1);
    }
    for (let k = 0; k < 14; k++) { const x = Math.floor(hash(k, 4, s + 70) * W), y = yMax - 6 - Math.floor(hash(k, 5, s) * 10); const t = SPR.arbusto(SETO, hash(k, 6, s), k % 3 ? null : FLORES[k % 6]); g.pegar(t, x - (t.w >> 1), y - t.h + 1); }
  }
  /* Busca huecos libres al azar (para matorrales, rocas...). */
  function sembrar(c, n, ok, sep, intentos = n * 60) {
    const out = [];
    for (let k = 0; k < intentos && out.length < n; k++) {
      const x = Math.floor(c.rnd() * W), y = Math.floor(c.rnd() * H);
      if (!ok(x, y) || c.B[y * W + x]) continue;
      if (out.some(p => Math.abs(p[0] - x) < sep && Math.abs(p[1] - y) < sep)) continue;
      out.push([x, y]);
    }
    return out;
  }

  /* ================= Ayudas de exterior: caminos y cuevas ================= */
  /* Distancia a una polilínea gruesa: <0 dentro del camino. segs: [[x0,y0,x1,y1,ancho/2], ...] */
  function campo(segs, M = 50) {
    const E = new Float32Array(W * H).fill(99);
    for (const [x0, y0, x1, y1, hw] of segs) {
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
      const xa = Math.max(0, Math.floor(Math.min(x0, x1) - M)), xb = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + M));
      const ya = Math.max(0, Math.floor(Math.min(y0, y1) - M)), yb = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + M));
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        let t = ((x - x0) * dx + (y - y0) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = x - x0 - t * dx, ey = y - y0 - t * dy, v = Math.sqrt(ex * ex + ey * ey) - hw, i = y * W + x;
        if (v < E[i]) E[i] = v;
      }
    }
    return E;
  }
  const polil = (pts, hw) => pts.slice(1).map((p, k) => [pts[k][0], pts[k][1], p[0], p[1], hw]);
  /* Suelo exterior: hierba (o nieve, ceniza...) con un camino de tierra de borde irregular. */
  function sueloCamino(c, E, op = {}) {
    const { g, s } = c;
    const fondo = op.fondo || HIERBA, senda = op.senda || TIERRA, texF = op.texF || ((x, y) => texHierba(x, y, s));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const e = E[y * W + x] + (ruido(x, y, 10, s) - 0.5) * 2;
      if (e < 0) {
        let v = texTierra(x, y, s);
        if (e > -1.4) v -= 0.9; else if (e > -2.6) v -= 0.4;
        /* roderas */
        if (op.roderas && Math.abs(Math.abs(e + op.roderas) - 0) < 0.8) v -= 0.6;
        g.set(x, y, senda[suave(v, x, y)], senda);
      } else {
        let v = texF(x, y);
        if (e < 1.5) v -= 0.6;
        g.set(x, y, fondo[suave(v, x, y)], fondo);
      }
    }
    for (let k = 0; k < (op.matas || 160); k++) {
      const x = Math.floor(hash(k, 1, s + 6) * W), y = Math.floor(hash(k, 2, s + 6) * H);
      if (E[y * W + x] > 2) mata(g, x, y, fondo === HIERBA ? HIERBA : fondo);
    }
  }
  /* Cueva o muros tallados: F = máscara de suelo. Las caras de roca miran al sur (se ven en 3/4). */
  function cueva(c, F, op) {
    const { g } = c;
    const hc = op.hc || 14;
    const S = (x, y) => (x < 0 || x >= W || y < 0 ? 0 : y >= H ? (op.abiertoAbajo ? F[(H - 1) * W + x] : 0) : F[y * W + x]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (S(x, y)) { const r = op.piso(x, y); g.set(x, y, r[0][suave(r[1], x, y)], r[0]); continue; }
      let k = 0;
      const hcl = hc + Math.floor(hash(x >> 2, 3, c.s) * 4);
      for (let j = 1; j <= hcl; j++) if (S(x, y + j)) { k = j; break; }
      if (k) {
        const r = op.cara(x, y, k, hcl);
        let v = r[1];
        if (k === 1) v = Math.min(v, 0.7); else if (k === 2) v -= 0.6;
        if (k === hcl || !S(x, y + k) && false) v += 0;
        if (k >= hcl - 1) v = Math.max(v, 3.4);
        g.set(x, y, r[0][suave(v, x, y)], r[0]);
      } else {
        const r = op.tapa(x, y);
        let v = r[1];
        let borde = false;
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1]]) if (S(x + a, y + b)) borde = true;
        if (borde) v = 3.2;
        g.set(x, y, r[0][suave(v, x, y)], r[0]);
      }
      c.B[y * W + x] = 1;
    }
    /* sombra al pie de las caras */
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (S(x, y) && !S(x, y - 1)) for (let k = 0; k < 6; k++) if (S(x, y + k) && (6 - k) / 6 * 1.6 > umbral(x, y + k) + 0.15) oscurecer(g, x, y + k, k < 2 ? 2 : 1);
    for (let y = 0; y < H; y++) for (let x = 1; x < W - 1; x++) if (S(x, y) && (!S(x - 1, y) || !S(x + 1, y))) oscurecer(g, x, y, 1);
  }
  function mascara(fn) { const F = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) F[y * W + x] = fn(x, y) ? 1 : 0; return F; }
  /* Valla de madera (postes y dos travesaños) horizontal o vertical. */
  function valla(c, x0, y0, x1, y1) {
    const { g } = c;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const horiz = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n);
      if (horiz) {
        g.set(x, y - 6, MADERA[3], MADERA); g.set(x, y - 5, MADERA[1], MADERA); g.set(x, y - 2, MADERA[3], MADERA); g.set(x, y - 1, MADERA[1], MADERA);
        oscurecer(g, x + 1, y + 1, 1);
        if (k % 12 === 0) for (let j = -9; j <= 0; j++) { g.set(x, y + j, MADERA[j === -9 ? 4 : 3], MADERA); g.set(x + 1, y + j, MADERA[j === -9 ? 3 : 1], MADERA); }
        c.bloq(x, y - 9, 2, 10);
      } else {
        g.set(x, y, MADERA[3], MADERA); g.set(x + 1, y, MADERA[1], MADERA);
        if (k % 10 === 0) for (let j = -8; j <= 0; j++) { g.set(x, y + j, MADERA[j === -8 ? 4 : 3], MADERA); g.set(x + 1, y + j, MADERA[1], MADERA); }
        c.bloq(x - 1, y - 8, 4, 9);
      }
    }
  }
  /* Muro bajo en 3/4 (ruinas, patios): tapa arriba y cara al sur; borde roto opcional. */
  function muro(c, x0, w, yBase, alto, ram, op = {}) {
    const { g, s } = c;
    const tapa = op.tapa || 6;
    for (let x = x0; x < x0 + w; x++) {
      const roto = op.roto ? Math.floor(ruido(x, 0, 7, s + x0) * op.roto) : 0;
      const almena = op.almenas && ((x - x0) % 12) < 6 ? 5 : 0;
      const yTop = yBase - alto - tapa + roto - almena;
      for (let y = yTop; y < yBase; y++) {
        const enTapa = y < yBase - alto + roto * 0 && y < yTop + tapa;
        let v;
        if (y < yTop + tapa) v = (y === yTop ? 3.8 : 2.8) + (hash(x >> 2, y >> 2, s) - 0.5) * 0.6 - (x === x0 + w - 1 ? 1 : 0);
        else v = texSillar(x, y - yBase, s + x0, 6, 11) - (y >= yBase - 2 ? 0.8 : 0) - (y < yTop + tapa + 2 ? 0.8 : 0);
        if (x === x0) v = Math.max(v, 3);
        g.set(x, y, ram[suave(v, x, y)], ram);
      }
      g.set(x, yTop - 1, OSC);
    }
    sombraBanda(g, x0, yBase, w, 5, 2);
    c.bloq(x0, yBase - alto - tapa - (op.almenas ? 5 : 0), w, alto + tapa + (op.almenas ? 5 : 0));
  }

  /* ---------- Camino: senda entre campos, granja y carro ---------- */
  MAPA.camino = (c) => {
    const { g, s, v } = c;
    const ox = v === 1 ? -20 : v === 2 ? 16 : 0;
    const pts = [[128 + ox * 0.3, H + 4], [124 + ox, 250], [138 + ox, 170], [124 + ox, 96], [140 + ox, -6]];
    const E = campo(polil(pts, 12));
    sueloCamino(c, E, { roderas: 7 });
    /* campos de cultivo a un lado (surcos con plantas) */
    const izq = v !== 2;
    const cx0 = izq ? 6 : 160 + ox, cx1 = izq ? 96 + ox : 250, cy0 = 150, cy1 = 296;
    for (let y = cy0; y < cy1; y++) for (let x = cx0; x < cx1; x++) {
      if (E[y * W + x] < 8) continue;
      const surco = (y - cy0) % 7;
      let vv = surco < 2 ? 1.2 : 2.2 + (hash(x, y, s) - 0.5) * 0.6;
      const ram = surco < 2 ? TIERRA : (v === 1 ? CULTIVO : HIERBA);
      if (surco >= 2) vv += (surco === 2 ? 1.2 : surco === 6 ? -0.6 : 0) + ((x + (y >> 3)) % 4 === 0 ? 0.8 : 0);
      g.set(x, y, ram[suave(vv, x, y)], ram);
    }
    valla(c, cx0, cy0 - 2, cx1, cy0 - 2);
    valla(c, izq ? cx1 + 2 : cx0 - 2, cy0, izq ? cx1 + 2 : cx0 - 2, cy1 - 30);
    /* granja al otro lado */
    const fx = izq ? 168 + ox * 0.5 : 6, fw = 86;
    const puerta = edificio(c, fx, fw, 112, { hBajo: 28, hAlto: 22, hTecho: 34, techo: PAJA, chimenea: 20, ventanas: [-26], puertaDx: 12, antorchas: false, anchoPuerta: 16, panelTipo: k => (k % 2 ? "v" : "d") });
    
    /* senda de la puerta al camino */
    for (let y = puerta[1] - 4; y < puerta[1] + 22; y++) for (let x = puerta[0] - 6; x < puerta[0] + 6; x++) if (E[y * W + x] > 0 && !c.B[y * W + x]) g.set(x, y, TIERRA[suave(texTierra(x, y, s) - 0.3, x, y)], TIERRA);
    c.pon(SPR.barril(0.4), puerta[0] + 18, puerta[1] + 2); c.pon(SPR.caja(0.6), puerta[0] + 30, puerta[1] + 4);
    c.pon(SPR.abrevadero(24), fx + 20 + (izq ? 0 : 40), 136);
    const carroX = izq ? 180 + ox * 0.4 : 70, carroY = 214;
    c.pon(SPR.carro(), carroX, carroY, { som: 18 });
    c.pon(SPR.saco(0.4), carroX - 28, carroY + 6); c.pon(SPR.saco(0.8), carroX - 20, carroY + 10);
    /* almiares, poste indicador, setos y árboles */
    c.pon(SPR.almiar(), izq ? 60 : 210, 140, { som: 12 });
    const px = 128 + ox + (izq ? 22 : -22);
    c.pon(SPR.poste(2), px, 180, { som: 4 });
    for (const [x, y] of sembrar(c, 14, (x, y) => E[y * W + x] > 16 && (y < 140 || y > 300 || x < 4 || x > 250) && !c.B[y * W + x], 22)) c.pon(SPR.arbol(hash(x, y, s)), x, y + 14, { som: 11 });
    for (const [x, y] of sembrar(c, 8, (x, y) => E[y * W + x] > 6 && E[y * W + x] < 14, 16)) c.pon(SPR.arbusto(SETO, hash(x, y, 2), hash(x, y, 7) > 0.5 ? FLORES[(x + y) % 6] : null), x, y);
    for (let k = 0; k < 14; k++) flores(c, Math.floor(hash(k, 8, s) * W), Math.floor(hash(k, 9, s) * H), 3);
    c.efectos.push("hojas");
    c.dibujar();
    return { entrada: [Math.round(pts[0][0]), H - 1], pasos: [[124 + ox, 260]], reunion: [130 + ox, 196], pnj: [carroX - 30, carroY - 4], pnjDir: izq ? "izquierda" : "derecha", enemigos: [[126 + ox, 112], [104 + ox, 140], [154 + ox, 136]] };
  };

  /* ---------- Puente: río con puente de piedra o de madera, juncos y vado ---------- */
  MAPA.puente = (c) => {
    const { g, s, v } = c;
    const fase = hash(s, 1, 1) * 6;
    const rioY = x => 146 + Math.sin(x / 34 + fase) * 8 + Math.sin(x / 13) * 2;
    const ancho = 22;
    const bx = 128 + (v === 2 ? -30 : 0);
    const pts = [[bx, H + 4], [bx + 6, 240], [bx, rioY(bx) + 30], [bx, rioY(bx) - 30], [bx - 8, 60], [bx + 10, -6]];
    const E = campo(polil(pts, 11));
    sueloCamino(c, E, {});
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = y - rioY(x), ad = Math.abs(d);
      if (ad < ancho) {
        let vv = texAgua(x, y);
        if (ad > ancho - 2) vv = d < 0 ? 1 : 4;
        g.set(x, y, AGUA[suave(vv, x, y)], AGUA);
        c.B[y * W + x] = 1;
      } else if (ad < ancho + 4) {
        g.set(x, y, TIERRA[d < 0 ? (ad < ancho + 2 ? 1 : 2) : (ad < ancho + 2 ? 2 : 3)], TIERRA);
        if (d > 0 && ad < ancho + 2) g.set(x, y, PIEDRA[md(x, 6) === 0 ? 1 : 3], PIEDRA);
      }
    }
    for (let x = 4; x < W; x += 9) c.agua.push([x, Math.round(rioY(x) + (hash(x, 1, s) - 0.5) * 24)]);
    /* juncos en las orillas */
    for (let k = 0; k < 70; k++) {
      const x = Math.floor(hash(k, 3, s) * W), lado = hash(k, 4, s) > 0.5 ? 1 : -1;
      if (Math.abs(x - bx) < 24) continue;
      const y = Math.round(rioY(x) + lado * (ancho - 1 + hash(k, 5, s) * 3));
      for (let j = 0; j < 5 + (k % 3); j++) g.set(x + (j > 3 ? (k % 2) : 0), y - j, HIERBA[j < 2 ? 2 : 3 + (j === 4 ? 1 : 0)], HIERBA);
      if (k % 3 === 0) { g.set(x, y - 6, MADERA[2], MADERA); g.set(x, y - 7, MADERA[3], MADERA); }
    }
    /* el puente */
    const yN = Math.round(Math.min(rioY(bx - 18), rioY(bx + 18)) - ancho - 8), yS = Math.round(Math.max(rioY(bx - 18), rioY(bx + 18)) + ancho + 6);
    const madera = v === 1;
    if (v !== 2) {
      for (let y = yN; y < yS; y++) for (let x = bx - 18; x <= bx + 18; x++) {
        const parapeto = x < bx - 13 || x > bx + 13;
        let vv, ram;
        if (madera) { ram = MADERA; vv = parapeto ? (x === bx - 18 || x === bx + 14 ? 3.6 : x > bx ? 1.2 : 2.4) : ((y - yN) % 4 === 0 ? 1 : 2.6 + (hash(y, x >> 3, s) - 0.5)); }
        else { ram = SILLAR; vv = parapeto ? (x === bx - 18 || x === bx + 14 ? 3.8 : (x > bx ? 1.6 : 2.8) + ((y - yN) % 8 === 0 ? -1 : 0)) : texLosa(x, y, s + 5, 8, 8, 14) + 0.2; }
        g.set(x, y, ram[suave(vv, x, y)], ram);
      }
      /* sombra del puente sobre el agua y extremos */
      for (let y = yN; y < yS; y++) for (let k = 1; k < 6; k++) oscurecer(g, bx + 18 + k, y + 2, k < 3 ? 2 : 1);
      if (madera) for (const yy of [yN - 2, yS - 6]) for (const xx of [bx - 19, bx + 15]) caja3(g, xx, yy, 5, 3, 5, MADERA, MADERA);
      else for (const yy of [yN - 4, yS - 8]) for (const xx of [bx - 20, bx + 14]) caja3(g, xx, yy, 7, 4, 6, SILLAR, SILLAR);
      c.bloq(bx - 20, yN - 4, 7, yS - yN + 4); c.bloq(bx + 14, yN - 4, 7, yS - yN + 4);
      c.bloq(bx - 13, yN, 27, yS - yN, 0);
      c.bloq(bx - 20, yN - 4, 41, 8, 0); c.bloq(bx - 13, yN - 4, 27, 10, 0);
      c.bloq(bx - 20, yN - 4, 7, yS - yN + 4); c.bloq(bx + 14, yN - 4, 7, yS - yN + 4);
    } else {
      /* puente roto y vado de piedras */
      for (let k = -3; k <= 3; k++) { const px = bx + k * 3 + (k % 2) * 2, py = Math.round(rioY(px) + k * 7); elipse(g, px, py, 4.5, 2.6, PIEDRA, (x, y) => (y < py ? 3 : 2), 1); c.bloq(px - 6, py - 4, 13, 9, 0); }
      for (let x = bx - 12; x <= bx + 12; x++) for (let y = Math.round(rioY(bx)) - 6; y < Math.round(rioY(bx)) + 7; y++) if (!c.B[y * W + x] && Math.abs(x - bx) < 6) c.B[y * W + x] = 0;
      const rx = 170;
      for (let y = Math.round(rioY(rx) - ancho - 6); y < Math.round(rioY(rx) - 8); y++) for (let x = rx - 14; x <= rx + 14; x++) g.set(x, y, SILLAR[suave(texLosa(x, y, s, 8, 8, 14) - (x > rx + 10 ? 1 : 0), x, y)], SILLAR);
      for (let y = Math.round(rioY(rx) + 10); y < Math.round(rioY(rx) + ancho + 6); y++) for (let x = rx - 14; x <= rx + 14; x++) g.set(x, y, SILLAR[suave(texLosa(x, y, s, 8, 8, 14) - (x > rx + 10 ? 1 : 0), x, y)], SILLAR);
    }
    /* rocas, árboles, sauces */
    for (const k of [0, 1, 2, 3]) { const x = 30 + k * 64 + Math.floor(hash(k, 1, s) * 20); if (Math.abs(x - bx) > 30) c.pon(SPR.roca(PIEDRA, hash(k, 2, s), 1.3), x, Math.round(rioY(x) + (k % 2 ? ancho + 6 : -ancho - 1))); }
    for (const [x, y] of sembrar(c, 22, (x, y) => E[y * W + x] > 14 && Math.abs(y - rioY(x)) > ancho + 18, 22)) c.pon(hash(x, y, 3) > 0.7 ? SPR.pino(hash(x, y, s)) : SPR.arbol(hash(x, y, s)), x, y + 14, { som: 11 });
    for (const [x, y] of sembrar(c, 8, (x, y) => E[y * W + x] > 5 && Math.abs(y - rioY(x)) > ancho + 6, 14)) c.pon(SPR.arbusto(SETO, hash(x, y, 4)), x, y);
    c.pon(SPR.poste(2), bx + 26, yS + 20, { som: 4 });
    c.pon(SPR.barril(0.2, true), bx - 40, yS + 26);
    for (let k = 0; k < 10; k++) flores(c, Math.floor(hash(k, 8, s) * W), Math.floor(hash(k, 9, s) * H), 3);
    c.efectos.push("hojas");
    c.dibujar();
    return { entrada: [bx, H - 1], pasos: [[bx + 6, 250]], reunion: [bx, yS + 26], pnj: [bx - 34, yS + 12], pnjDir: "derecha", enemigos: [[bx, Math.round((yN + yS) / 2)], [bx - 16, yN - 22], [bx + 18, yN - 26]] };
  };

  /* ---------- Encrucijada: cruce de caminos con humilladero y poste ---------- */
  MAPA.encrucijada = (c) => {
    const { g, s, v } = c;
    const cx = 128 + (v === 1 ? 10 : 0), cy = 160 + (v === 2 ? -10 : 0);
    const segs = polil([[cx - 4, H + 4], [cx, cy]], 12).concat(polil([[cx, cy], [cx + 10, 80], [cx - 6, -6]], 10), polil([[cx, cy], [70, cy - 12], [-6, cy - 4]], 10), polil([[cx, cy], [190, cy + 10], [W + 6, cy + 2]], 10));
    const E = campo(segs);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, (y - cy) * 1.2) - 24; if (d < E[y * W + x]) E[y * W + x] = d; }
    sueloCamino(c, E, {});
    /* humilladero: cruz de piedra sobre gradas con velas y ofrendas */
    const hx = cx + (v === 1 ? -54 : 54), hy = cy - 34;
    const hum = sprite(30, 46, (g2) => {
      caja3(g2, 1, 30, 28, 6, 6, SILLAR, SILLAR); caja3(g2, 5, 24, 20, 5, 5, SILLAR, SILLAR);
      for (let j = 2; j < 26; j++) for (let i = 13; i < 17; i++) g2.set(i, j, SILLAR[i === 13 ? 4 : i === 16 ? 1 : 3], SILLAR);
      for (let j = 7; j < 11; j++) for (let i = 6; i < 24; i++) g2.set(i, j, SILLAR[j === 7 ? 4 : j === 10 ? 1 : 3], SILLAR);
      for (let k = 0; k < 6; k++) g2.set(13 + (k % 3), 12 + k * 2, MUSGO_AB[2], MUSGO_AB);
      for (const x of [7, 21]) { g2.set(x, 27, HUESO[4], HUESO); g2.set(x, 28, HUESO[3], HUESO); g2.set(x, 26, FUEGO[4], FUEGO); }
      g2.set(11, 33, FLORES[0]).set(12, 32, FLORES[1]).set(18, 33, FLORES[3]).set(19, 33, FLORES[0]);
    });
    c.pon(hum, hx, hy + 10, { som: 14 });
    c.luz(hx - 8, hy - 9, 16, "#ffc060", 1, 0.4); c.luz(hx + 6, hy - 9, 16, "#ffc060", 1, 0.4);
    c.pon(SPR.poste(3), cx + (v === 1 ? 26 : -26), cy - 14, { som: 4 });
    /* mojones, piedras y vallas viejas */
    c.pon(sprite(10, 14, (g2) => { caja3(g2, 1, 2, 8, 3, 9, PIEDRA, PIEDRA); g2.set(3, 7, PIEDRA[1], PIEDRA).set(4, 7, PIEDRA[1], PIEDRA); }), cx + 24, cy + 30);
    for (const [x, y] of sembrar(c, 26, (x, y) => E[y * W + x] > 14, 22)) c.pon(hash(x, y, 3) > 0.65 ? SPR.pino(hash(x, y, s)) : SPR.arbol(hash(x, y, s)), x, y + 14, { som: 11 });
    for (const [x, y] of sembrar(c, 10, (x, y) => E[y * W + x] > 5 && E[y * W + x] < 16, 14)) c.pon(hash(x, y, 2) > 0.4 ? SPR.arbusto(SETO, hash(x, y, 4), FLORES[(x * 3) % 6]) : SPR.roca(PIEDRA, hash(x, y, 5)), x, y);
    for (let k = 0; k < 18; k++) flores(c, Math.floor(hash(k, 8, s) * W), Math.floor(hash(k, 9, s) * H), 4);
    c.efectos.push("hojas");
    c.dibujar();
    return { entrada: [cx - 4, H - 1], pasos: [[cx - 2, 250]], reunion: [cx, cy + 34], pnj: [hx, hy + 22], pnjDir: "abajo", enemigos: [[cx, cy - 46], [cx - 60, cy - 6], [cx + 60, cy + 6]] };
  };

  /* ---------- Mercado: calle con puestos de toldo y fachadas ---------- */
  MAPA.mercado = (c) => {
    const { g, s, v } = c;
    c.suelo(0, 0, W, H, ADOQUIN, (x, y) => texAdoquin(x, y, s, 10, 8));
    arboleda(c, 122);
    const techos = [TEJA_R, TEJA_V, TEJA_A, PAJA];
    const ed = [[-10, 92], [86, 84], [174, 92]];
    const puertas = ed.map(([x, w], k) => edificio(c, x, w, 120, { hBajo: 30, hAlto: 26, hTecho: 34, techo: techos[(k + v) % 4], chimenea: k === 1 ? 60 : undefined, ventanas: [k % 2 ? 24 : -24], puertaDx: k === 0 ? 14 : k === 2 ? -14 : 0, antorchas: k === 1, estandartes: k === 1 ? [-30] : null, colEst: R.tela.granate, cartel: ["espada", "jarra", v === 1 ? "iglesia" : "objetos"][k], panelTipo: (i) => (i % 2 ? "v" : "x") }));
    manchasTierra(c, 20, (x, y) => y > 124);
    /* fila de puestos a ambos lados de la calle */
    const toldos = [ALFOMBRA, ALF_AZUL, TEJA_V, R.tela.ocre, R.tela.violeta];
    const filas = [[48, 172, 3], [208, 172, 3], [48, 262, 2], [208, 262, 2]];
    let pnj = [208, 140];
    filas.forEach(([x, y], k) => {
      c.pon(SPR.puesto(toldos[(k + v) % 5], hash(k, 1, s)), x, y, { som: 0 });
      for (let i = x - 22; i < x + 22; i++) { oscurecer(g, i, y + 1, 2); oscurecer(g, i + 2, y + 2, 1); }
      if (k === 1) pnj = [x, y - 22];
    });
    c.pon(SPR.caja(0.3, 14), 18, 196); c.pon(SPR.caja(0.7, 12), 22, 186); c.pon(SPR.saco(0.2), 82, 194); c.pon(SPR.saco(0.7), 88, 186);
    c.pon(SPR.barril(0.5), 236, 196); c.pon(SPR.barril(0.1), 176, 194); c.pon(SPR.caja(0.5), 236, 284); c.pon(SPR.saco(0.5), 176, 286);
    c.pon(SPR.maceta(FLORES[0], 1), puertas[1][0] - 22, 132); c.pon(SPR.maceta(FLORES[3], 2), puertas[1][0] + 22, 132);
    c.pon(SPR.carro(), 70, 304, { som: 16 });
    for (const [x, iz] of [[112, true], [146, false]]) { c.pon(SPR.farolBrazo(iz), x, 228, { som: 4 }); c.luz(x + (iz ? -7 : 7), 204, 30, "#ffd070", 1, 0.7); }
    c.pon(SPR.abrevadero(26), 196, 304);
    hierbajos(c, 50, (x, y) => y > 124 && !c.B[y * W + x]);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[110, 270]], reunion: [150, 214], pnj, pnjDir: "abajo", enemigos: [[100, 150], [156, 150], [128, 250]] };
  };

  /* ================= Interiores de piedra ================= */
  /* Escalera de bajada en la puerta de abajo (peldaños que suben hacia el borde). */
  function escalonesAbajo(c, px, pw, ya, ram) {
    const { g } = c;
    for (let y = ya - 2; y < H; y++) {
      const k = Math.floor((y - ya + 2) / 4), j = (y - ya + 2) % 4;
      for (let x = px - (pw >> 1); x < px + (pw >> 1); x++) g.set(x, y, ram[lim((j === 0 ? 4 : j === 3 ? 1 : 3) - (k > 3 ? 1 : 0), 0, 4)], ram);
    }
  }
  const tapaPiedra = (s, ram = MARMOL_N) => (x, y) => [ram, 1.3 + (texLosa(x, y, s + 21, 9, 12, 18) - 2) * 0.35];
  /* Nicho con calavera para la pared de una cripta. */
  function nicho(g, cx, yB, s) {
    arco(g, cx, yB, 12, 11, LOSA, VACIO);
    const v = hash(cx, yB, s);
    if (v > 0.35) { g.set(cx - 2, yB - 3, HUESO[3], HUESO).set(cx - 1, yB - 4, HUESO[4], HUESO).set(cx, yB - 4, HUESO[3], HUESO).set(cx + 1, yB - 3, HUESO[2], HUESO).set(cx - 1, yB - 3, OJOS).set(cx + 1, yB - 4, HUESO[3], HUESO).set(cx, yB - 2, HUESO[2], HUESO).set(cx - 1, yB - 2, HUESO[3], HUESO); }
    if (v > 0.7) for (let i = -4; i <= 3; i++) g.set(cx + i, yB - 1, HUESO[(i + 10) % 2 ? 2 : 3], HUESO);
  }

  /* ---------- Cripta / capilla / cámara del tesorero ---------- */
  MAPA.cripta = (c) => {
    const { g, s, v, opts } = c;
    const lugar = opts.lugar || "";
    const modo = /capilla/.test(lugar) ? 1 : lugar === "camara_tesorero" ? 2 : v;
    const yc = 16, hc = 54;
    const S = sala(c, {
      x0: 22, x1: 233, yCara: yc, hCara: hc, yAbajo: 300, puerta: [128, 22],
      tapa: tapaPiedra(s),
      cara: (x, y, yy) => [LOSA, texSillar(x, yy, s + 3, 7, 14) - (yy > hc - 8 ? 0.4 : 0)],
      piso: (x, y) => { const pas = Math.abs(x - 128) < 20; return [LOSA, texLosa(x, y, s + (pas ? 7 : 0), pas ? 10 : 12, pas ? 20 : 14, pas ? 20 : 24) + (pas ? 0.35 : -0.1) - (Math.abs(x - 128) === 20 ? 1.2 : 0)]; },
      umbral: (x, y) => [LOSA, 2.6]
    });
    escalonesAbajo(c, 128, 22, S.ya, LOSA);
    const yp = S.yp;
    /* pared: nichos con calaveras y arco central */
    for (let x = 40; x < 222; x += 18) if (Math.abs(x - 128) > 26) { nicho(g, x, yc + 22, s); nicho(g, x + 9, yc + 44, s + 1); }
    if (modo === 1) {
      /* capilla: vidriera y altar */
      ventana(g, 128, yc + 40, 22, 34, { marco: LOSA, cristal: ["#200a2a", "#4a1450", "#8a2a6a", "#d05a7a", "#ffc0a0"], luz: true });
      c.luz(128, yc + 30, 60, "#ff90b0", 0, 0.8);
      const altar = sprite(44, 22, (g2) => { caja3(g2, 1, 4, 42, 7, 9, MARMOL, MARMOL); for (let i = 3; i < 41; i++) g2.set(i, 11, ALFOMBRA[i % 6 < 3 ? 3 : 2], ALFOMBRA), g2.set(i, 12, ALFOMBRA[2], ALFOMBRA); for (let j = 13; j < 18; j += 2) for (let i = 4; i < 40; i += 6) g2.set(i, j, ORO[3], ORO); g2.set(21, 6, ORO[4], ORO).set(22, 6, ORO[3], ORO).set(21, 5, ORO[4], ORO).set(21, 7, ORO[3], ORO); });
      c.pon(altar, 128, yp + 26, { som: 0 });
      for (const dx of [-30, 30]) { c.pon(SPR.candelabro(), 128 + dx, yp + 26, { som: 4 }); c.luz(128 + dx, yp + 7, 40, "#ffc060", 1, 0.9); }
      /* bancos de iglesia */
      for (let k = 0; k < 4; k++) for (const lado of [-1, 1]) c.pon(SPR.banco(56), 128 + lado * 46, yp + 70 + k * 30, { som: 0 });
      if (lugar === "capilla_hundida" || v === 1) { for (let k = 0; k < 6; k++) { const p = sprite(26, 10, (g2) => { elipse(g2, 13, 5, 12, 4, AGUA, (x, y, d) => (d > 0.7 ? 3 : 2)); }); const x = 40 + Math.floor(hash(k, 1, s) * 170), y = yp + 50 + Math.floor(hash(k, 2, s) * 160); if (Math.abs(x - 128) > 20) { g.pegar(p, x - 13, y - 5); c.agua.push([x - 4, y]); } } c.efectos.push("gotas"); }
    } else {
      arco(g, 128, yp - 2, 26, 38, LOSA, VACIO);
      for (let x = 117; x <= 139; x += 4) for (let y = yp - 34; y < yp - 2; y++) g.set(x, y, HIERRO[x < 128 ? 2 : 1], HIERRO);
      /* columnas a ambos lados */
      for (const y of [yp + 66, yp + 150]) for (const x of [56, 200]) c.pon(SPR.columna(LOSA, 40), x, y, { som: 9 });
      if (modo === 2) {
        c.pon(SPR.oro(40, 14, 2), 128, yp + 30, { som: 0 });
        for (const dx of [-40, 40]) c.pon(SPR.cofre(dx > 0), 128 + dx, yp + 26);
        c.brillos.push([118, yp + 22, "#fff0a0"], [138, yp + 24, "#fff0a0"]);
        c.pon(SPR.estatua(MARMOL, 0.2), 70, yp + 30); c.pon(SPR.estatua(MARMOL, 0.7), 186, yp + 30);
        c.luz(128, yp + 20, 50, "#ffd070", 0, 0.7);
      } else {
        /* sarcófagos en fila con velas */
        for (const [x, y] of [[92, yp + 72], [164, yp + 72], [92, yp + 154], [164, yp + 154]]) {
          c.pon(SPR.sarcofago(modo === 0 ? PIEDRA : MARMOL, hash(x, y, s)), x, y, { som: 10 });
          c.pon(SPR.vela(4), x + (x < 128 ? -17 : 17), y - 6, { som: 0 }); c.luz(x + (x < 128 ? -17 : 17), y - 13, 34, "#ffc060", 1, 0.8);
        }
      }
    }
    /* huesos, telarañas, antorchas */
    for (const [x, y] of sembrar(c, 12, (x, y) => y > yp + 6 && y < 290 && x > 30 && x < 226 && Math.abs(x - 128) > 18, 14)) c.pon(SPR.hueso(hash(x, y, s)), x, y, { som: 0, pisable: true });
    arrimar(c, 28, yp + 8, 46, 290, 5, (k, r) => (r < 0.4 ? SPR.urna(r) : r < 0.7 ? SPR.escombros(LOSA, r) : SPR.vela(3 + Math.floor(r * 4))));
    arrimar(c, 210, yp + 8, 228, 290, 5, (k, r) => (r < 0.4 ? SPR.urna(r) : r < 0.7 ? SPR.escombros(LOSA, r) : SPR.vela(3 + Math.floor(r * 4))));
    for (const [x, y] of [[36, yp + 12], [220, yp + 12], [36, 286], [220, 286]]) { c.pon(SPR.candelabro(), x, y, { som: 3 }); c.luz(x, y - 18, 44, "#ffc060", 1, 0.9); }
    telarana(g, 22, yc, 22, "si"); telarana(g, 233, yc, 22, "sd");
    telarana(g, 22, S.yp, 14, "si"); telarana(g, 233, S.yp, 14, "sd");
    for (const x of [70, 186]) { g.pegar(SPR.antorchaPared(), x - 3, yc + 26); c.luz(x, yc + 29, 50, "#ffa040", 1, 1); }
    c.luz(128, 300, 40, "#8090c0", 0, 0.5);
    c.efectos.push("polvo");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.46);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 270]], reunion: [128, modo === 1 ? 236 : 248], pnj: [128, yp + (modo === 1 ? 36 : 14)], pnjDir: "abajo", enemigos: [[72, yp + 100], [184, yp + 100], [128, yp + 40]], oscuro: true };
  };

  /* ---------- Sótano / bodega / cocinas / perrera ---------- */
  MAPA.sotano = (c) => {
    const { g, s, v, opts } = c;
    const lugar = opts.lugar || "";
    const modo = lugar === "cocinas" ? 1 : lugar === "perrera" ? 2 : lugar === "pozo_ecos" ? 3 : v;
    const yc = 14, hc = 50;
    const S = sala(c, {
      x0: 22, x1: 233, yCara: yc, hCara: hc, yAbajo: 300,
      tapa: tapaPiedra(s, ROCA_C),
      cara: (x, y, yy) => (yy < 4 ? [MADERA, yy === 0 ? 3 : 1.5] : [LADRILLO, texSillar(x, yy, s + 3, 5, 10) - 0.2 - (yy > hc - 6 ? 0.5 : 0)]),
      piso: (x, y) => (modo === 2 ? [PAJA, texPaja(x, y)] : [SILLAR_C, texLosa(x, y, s, 9, 10, 16) - 0.3])
    });
    const yp = S.yp;
    /* vigas del techo vistas en la pared */
    for (let x = 30; x < 230; x += 34) for (let y = yc; y < yp - 1; y++) g.set(x, y, MADERA[y < yc + 4 ? 3 : 2], MADERA), g.set(x + 1, y, MADERA[1], MADERA), g.set(x + 2, y, MADERA[1], MADERA);
    /* escalera de madera que baja por la pared izquierda (por aquí se entra) */
    const ex = 24, ew = 22;
    for (let y = 0; y < yp + 54; y++) for (let x = ex; x < ex + ew; x++) {
      const j = y % 5;
      g.set(x, y, MADERA[(x === ex ? 4 : x === ex + ew - 1 ? 1 : j === 0 ? 4 : j > 3 ? 1 : 3) - (y < yc ? 1 : 0)], MADERA);
    }
    for (let y = 0; y < yp + 54; y++) { g.set(ex + ew, y, MADERA[2], MADERA); g.set(ex + ew + 1, y, OSC); }
    c.bloq(ex, 0, ew, yp + 54, 0); c.bloq(ex + ew, 0, 3, yp + 54);
    if (modo === 1) {
      /* cocina: hogar grande, mesa con comida, ollas, jamones */
      for (let y = yc; y < yp; y++) for (let x = 140; x < 200; x++) g.set(x, y, SILLAR_C[suave(texSillar(x, y, s + 9, 6, 9) - 0.2, x, y)], SILLAR_C);
      arco(g, 170, yp - 2, 34, 26, SILLAR_C, VACIO);
      for (let y = yp - 12; y < yp - 1; y++) for (let x = 156; x < 185; x++) { const d = Math.hypot((x - 170) / 14, (y - yp + 2) / 10); if (d < 1) g.set(x, y, FUEGO[lim(Math.round(4 - d * 4.2), 0, 4)], FUEGO); }
      for (let j = 0; j < 9; j++) for (let i = -5; i <= 5; i++) g.set(170 + i, yp - 22 + j, HIERRO[i < -2 ? 3 : i > 2 ? 1 : 2], HIERRO);
      c.luz(170, yp - 6, 80, "#ff9a40", 1, 1.3);
      for (const x of [70, 90, 110]) { for (let j = 0; j < 6; j++) g.set(x, yc + 6 + j, HUESO[2], HUESO); const jam = sprite(8, 11, (g2, C) => { C().ell(4, 6, 3, 4.5).pintar(g2, TEJA_R, { relieve: 2 }); }); g.pegar(jam, x - 4, yc + 11); }
      c.pon(SPR.mesaLarga(70, s, 5), 128, yp + 110, { som: 16 }); c.pon(SPR.banco(60), 128, yp + 122, { som: 0 });
      c.pon(SPR.barril(0.3), 214, yp + 20); c.pon(SPR.saco(0.2), 200, yp + 26); c.pon(SPR.saco(0.7), 218, yp + 34);
      c.pon(SPR.caja(0.5, 14), 60, yp + 16); c.pon(SPR.estante(40, 22, s), 90, yp + 4, { som: 0 });
    } else if (modo === 2) {
      /* perrera: jaulas con barrotes a los lados */
      for (const x0 of [60, 150]) {
        const jaula = sprite(60, 36, (g2) => { for (let j = 0; j < 30; j++) for (let i = 0; i < 60; i++) if (i % 5 === 0 || j === 0 || j === 29) g2.set(i, j + 4, HIERRO[j === 0 ? 4 : i % 10 === 0 ? 3 : 2], HIERRO); });
        c.pon(jaula, x0 + 30, yp + 40, { som: 0 });
      }
      for (const [x, y] of [[90, yp + 20], [180, yp + 24]]) c.pon(SPR.hueso(0.8), x, y, { som: 0 });
      c.pon(SPR.abrevadero(22), 128, yp + 30);
      for (let k = 0; k < 6; k++) c.pon(SPR.hueso(hash(k, 3, s)), 50 + k * 30, yp + 120 + (k % 2) * 30, { pisable: true, som: 0 });
    } else if (modo === 3) {
      /* pozo de los ecos: gran pozo circular en el centro */
      const pz = sprite(56, 40, (g2) => {
        elipse(g2, 28, 20, 26, 16, SILLAR_C, (x, y) => texSillar(x, y, 3, 4, 7) - (y > 24 ? 0.6 : 0) + 0.3);
        elipse(g2, 28, 19, 19, 11, VACIO, (x, y, d) => (d > 0.8 ? 2 : d > 0.5 ? 1 : 0));
      });
      c.pon(pz, 128, yp + 120, { som: 0 });
      c.brillos.push([128, yp + 98, "#6cd2aa"]);
      c.luz(128, yp + 100, 40, "#6cd2aa", 0, 0.6);
    }
    if (modo === 0 || modo === 3) {
      /* bodega: toneles grandes tumbados contra las paredes */
      const tonel = sprite(26, 24, (g2) => {
        for (const x of [3, 21]) for (let j = 16; j < 23; j++) g2.set(x, j, MADERA[1], MADERA).set(x + 1, j, MADERA[2], MADERA);
        elipse(g2, 13, 11, 12, 10.5, MADERA, (x, y, d) => (d > 0.85 ? 1 : d > 0.72 ? 2 : (Math.round(Math.hypot(x - 13, y - 11)) % 4 === 0 ? 2 : 3) + (x < 11 && y < 9 ? 1 : 0)));
        elipse(g2, 13, 11, 12, 10.5, MADERA, (x, y, d) => (d > 0.88 ? 1 : d > 0.78 ? 2 : -1));
        for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) { const d = Math.hypot((x - 13) / 12, (y - 11) / 10.5); if (d > 0.74 && d < 0.84) g2.set(x, y, HIERRO[y < 11 ? 3 : 1], HIERRO); }
        g2.set(13, 16, HIERRO[2], HIERRO).set(13, 17, MADERA[0], MADERA).set(12, 16, HIERRO[3], HIERRO);
      });
      for (let k = 0; k < 6; k++) c.pon(tonel, 74 + k * 28, yp + 24, { som: 0 });
      for (let k = 0; k < 4; k++) { c.pon(tonel, 214, yp + 70 + k * 30, { som: 8 }); }
      c.pon(SPR.barril(0.2), 40, yp + 110); c.pon(SPR.barril(0.6), 50, yp + 122); c.pon(SPR.caja(0.4, 14), 36, 280); c.pon(SPR.caja(0.8, 12), 48, 290); c.pon(SPR.saco(0.5), 62, 292);
      c.pon(SPR.estante(36, 22, s), 120, 300 - 1, { som: 0 });
    }
    arrimar(c, 60, yp + 60, 190, 290, 5, (k, r) => (r < 0.3 ? SPR.caja(r, 14) : r < 0.55 ? SPR.saco(r) : r < 0.8 ? SPR.barril(r) : SPR.escombros(SILLAR_C, r)));
    /* charcos, ratas, telarañas, faroles */
    for (let k = 0; k < 3; k++) { const x = 80 + Math.floor(hash(k, 1, s) * 100), y = yp + 150 + Math.floor(hash(k, 2, s) * 60); const p = sprite(18, 8, (g2) => elipse(g2, 9, 4, 8, 3, AGUA, (xx, yy, d) => (d > 0.7 ? 3 : 1))); g.pegar(p, x - 9, y - 4); c.agua.push([x - 3, y]); }
    telarana(g, 233, yc, 20, "sd"); telarana(g, 22 + 26, yp, 10, "si");
    const lamp = SPR.farol();
    for (const [x, y] of [[100, yp + 6], [180, 286]]) { c.pon(lamp, x, y, { som: 3 }); c.luz(x, y - 24, 60, "#ffc060", 1, 1); }
    c.luz(35, 10, 50, "#c0b090", 0, 0.7);
    c.efectos.push("polvo", "gotas");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.38);
    c.dibujar();
    return { entrada: [35, 1], pasos: [[35, yp + 56], [70, yp + 110]], reunion: [128, 220], pnj: [modo === 1 ? 170 : 150, modo === 1 ? yp + 90 : yp + 80], pnjDir: "abajo", enemigos: [[90, 270], [170, 250], [128, yp + 66]], oscuro: true };
  };

  /* ---------- Castillo: galería con alfombra o patio de armas ---------- */
  MAPA.castillo = (c) => {
    const { g, s, v, opts } = c;
    const modo = opts.lugar === "patio_armas" ? 1 : opts.lugar ? 0 : (v === 1 ? 1 : 0);
    if (modo === 1) {
      /* patio: losas al aire libre, muralla almenada con puerta, estafermos y armeros */
      c.suelo(0, 0, W, H, SILLAR_C, (x, y) => texLosa(x, y, s, 12, 14, 22) + 0.2);
      for (let k = 0; k < 40; k++) { const x = Math.floor(hash(k, 1, s) * W), y = 90 + Math.floor(hash(k, 2, s) * 220); mata(g, x, y); }
      muro(c, 0, W, 86, 46, SILLAR, { almenas: true, tapa: 8 });
      arco(g, 128, 84, 34, 40, SILLAR, VACIO);
      for (let x = 112; x <= 144; x += 4) for (let y = 48; y < 70; y++) g.set(x, y, HIERRO[2], HIERRO);
      for (let y = 48; y < 70; y += 5) for (let x = 112; x <= 144; x++) g.set(x, y, HIERRO[1], HIERRO);
      for (const dx of [-40, 40]) estandarte(g, 128 + dx - 6, 42, 13, 34, R.tela.granate, R.tela.negro);
      for (const dx of [-24, 24]) { g.pegar(SPR.antorchaPared(), 128 + dx - 3, 56); c.luz(128 + dx, 59, 30, "#ffb050", 1, 0.7); }
      c.pon(SPR.maniqui(), 54, 150); c.pon(SPR.maniqui(), 84, 168); c.pon(SPR.armero(4), 210, 120, { som: 0 }); c.pon(SPR.armero(3), 40, 112, { som: 0 });
      c.pon(SPR.pozo(TEJA_A), 200, 210, { som: 14 });
      c.pon(SPR.almiar(), 46, 236, { som: 12 });
      c.pon(SPR.barril(0.3), 30, 270); c.pon(SPR.barril(0.7), 44, 276); c.pon(SPR.caja(0.4, 14), 226, 272); c.pon(SPR.caja(0.2, 12), 214, 282);
      muro(c, 0, 18, 320, 260, SILLAR, { tapa: 18 });
      muro(c, 238, 18, 320, 260, SILLAR, { tapa: 18 });
      c.efectos.push("polvo");
      c.dibujar();
      return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [128, 200], pnj: [128, 96], pnjDir: "abajo", enemigos: [[128, 120], [80, 130], [176, 130]] };
    }
    const yc = 14, hc = 62;
    const S = sala(c, {
      x0: 24, x1: 231, yCara: yc, hCara: hc, yAbajo: 302, puerta: [128, 26],
      tapa: tapaPiedra(s, MARMOL_N),
      cara: (x, y, yy) => (yy > hc - 12 ? [MADERA, 2.2 + ((x % 10) === 0 ? -1 : 0) + (yy === hc - 12 ? 1.4 : 0)] : [SILLAR, texSillar(x, yy, s + 3, 8, 16)]),
      piso: (x, y) => [SILLAR, texLosa(x, y, s, 12, 14, 14) + 0.3]
    });
    const yp = S.yp;
    /* ventanales y estandartes alternos; puerta del fondo */
    arco(g, 128, yp - 2, 28, 44, SILLAR, VACIO, { puertaMadera: true });
    for (const x of [52, 204]) ventana(g, x, yc + 40, 16, 30, { marco: SILLAR, luz: true });
    for (const x of [52, 204]) c.luz(x, yc + 60, 40, "#c0d8ff", 0, 0.6);
    for (const x of [86, 170]) estandarte(g, x - 7, yc + 4, 15, 40, R.tela.granate, R.tela.negro);
    /* alfombra roja desde la puerta */
    for (let y = yp; y < 302; y++) for (let x = 108; x < 148; x++) {
      const b = Math.min(x - 108, 147 - x);
      g.set(x, y, ALFOMBRA[b === 0 ? 1 : b === 2 ? 4 : b < 2 ? 2 : (y % 16 < 2 ? 2 : 3)], ALFOMBRA);
      if (b === 3 && y % 6 === 0) g.set(x, y, ORO[3], ORO);
    }
    for (let y = yp; y < 302; y++) oscurecer(g, 148, y, 2), oscurecer(g, 149, y, 1);
    /* columnas y armaduras alternas, braseros */
    for (let k = 0; k < 3; k++) {
      const y = yp + 50 + k * 72;
      c.pon(SPR.columna(SILLAR, 44), 54, y, { som: 9 }); c.pon(SPR.columna(SILLAR, 44), 202, y, { som: 9 });
      if (k < 2) { c.pon(SPR.estatua(HIERRO, 0), 84, y + 36, { som: 8 }); c.pon(SPR.estatua(HIERRO, 0), 172, y + 36, { som: 8 }); }
    }
    for (const x of [94, 162]) { c.pon(SPR.brasero(), x, yp + 18); c.luz(x, yp + 6, 60, "#ff9a40", 1, 1.1); }
    c.efectos.push("polvo");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.5);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [128, 214], pnj: [128, yp + 6], pnjDir: "abajo", enemigos: [[128, yp + 50], [100, yp + 90], [156, yp + 90]] };
  };

  /* ---------- Trono: salón del trono, de baile o tesorería ---------- */
  MAPA.trono = (c) => {
    const { g, s, v, opts } = c;
    const modo = opts.lugar === "salon_baile" ? 1 : opts.lugar === "tesoreria" ? 2 : v;
    const yc = 12, hc = 64;
    const vidr = ["#1a0a2a", "#3a1a6a", "#7a3aa8", "#d070c0", "#ffd0f0"];
    const S = sala(c, {
      x0: 20, x1: 235, yCara: yc, hCara: hc, yAbajo: 302, puerta: [128, 28],
      tapa: tapaPiedra(s, MARMOL_N),
      cara: (x, y, yy) => [SILLAR, texSillar(x, yy, s + 3, 8, 18) + 0.2],
      piso: modo === 1 ? (x, y) => { const a = (Math.floor(x / 16) + Math.floor(y / 16)) % 2, b = md(x, 16) === 0 || md(y, 16) === 0; return a ? [MARMOL, b ? 1 : 2.4] : [MARMOL_N, b ? 1 : 2.6]; } : (x, y) => [MARMOL, texLosa(x, y, s, 14, 16, 16) - 0.5]
    });
    const yp = S.yp;
    for (const x of [44, 84, 172, 212]) { ventana(g, x, yc + 50, 18, 40, { marco: SILLAR, cristal: vidr, luz: true }); c.luz(x, yc + 74, 34, "#d090ff", 0, 0.6); }
    for (const x of [62, 194]) estandarte(g, x - 8, yc + 2, 17, 50, ALF_AZUL, ORO, R.tela.blanco);
    if (modo !== 1) {
      /* estrado con escalones y el trono */
      for (let k = 0; k < 3; k++) for (let y = yp + k * 6; y < yp + 6 + k * 6; y++) for (let x = 70 - k * 8; x < 186 + k * 8; x++) {
        const ar = y === yp + k * 6;
        if (y < yp + 30 - (2 - k) * 0) g.set(x, y, MARMOL[ar ? 4 : y - (yp + k * 6) > 3 ? 1 : 3], MARMOL);
      }
      for (let y = yp; y < yp + 18; y++) for (let x = 112; x < 144; x++) g.set(x, y, ALFOMBRA[(y - yp) % 6 === 0 ? 4 : 3], ALFOMBRA);
      c.pon(SPR.trono(ORO, ALFOMBRA), 128, yp + 10, { som: 0 });
      c.bloq(62, yp, 132, 18);
      c.bloq(118, yp + 4, 20, 12, 0);
    }
    for (let y = yp + 18; y < 302; y++) for (let x = 112; x < 144; x++) {
      if (modo === 1) break;
      const b = Math.min(x - 112, 143 - x);
      g.set(x, y, ALFOMBRA[b === 0 ? 1 : b === 2 ? 4 : b < 2 ? 2 : 3], ALFOMBRA);
      if (b === 4 && y % 8 === 0) g.set(x, y, ORO[4], ORO);
    }
    for (let k = 0; k < 4; k++) { const y = yp + 70 + k * 56; c.pon(SPR.columna(MARMOL, 46), 50, y, { som: 9 }); c.pon(SPR.columna(MARMOL, 46), 206, y, { som: 9 }); }
    for (const x of [90, 166]) { c.pon(SPR.brasero(ORO), x, yp + 36); c.luz(x, yp + 24, 64, "#ff9a40", 1, 1.1); }
    if (modo === 2) {
      for (const [x, y] of [[50, yp + 28], [206, yp + 28], [80, 270], [180, 274]]) c.pon(SPR.oro(34, 14, x), x, y, { som: 0 });
      for (const [x, y] of [[40, 230], [216, 230]]) c.pon(SPR.cofre(true), x, y);
      for (let k = 0; k < 6; k++) c.brillos.push([40 + k * 36, yp + 26 + (k % 2) * 220, "#fff0a0"]);
    }
    if (modo === 1) { c.luz(128, 170, 90, "#ffe0a0", 0, 0.5); for (const x of [60, 196]) c.pon(SPR.candelabro(), x, 200); }
    c.efectos.push("polvo");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.5);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [128, 220], pnj: [128, modo === 1 ? yp + 30 : yp + 16], pnjDir: "abajo", enemigos: [[128, yp + 54], [96, yp + 74], [160, yp + 74]] };
  };

  /* ---------- Forja: horno, yunque, pila de temple y herramientas ---------- */
  MAPA.forja = (c) => {
    const { g, s, v, acto } = c;
    const yc = 14, hc = 60;
    const enana = acto >= 3 || v === 2;
    const S = sala(c, {
      x0: 22, x1: 233, yCara: yc, hCara: hc, yAbajo: 302, puerta: [128, 24],
      tapa: tapaPiedra(s, ROCA_C),
      cara: (x, y, yy) => [enana ? BASALTO : SILLAR_C, texSillar(x, yy, s + 3, 8, 14) + (enana ? 0.4 : 0)],
      piso: (x, y) => [enana ? CENIZA : SILLAR_C, texLosa(x, y, s, 12, 14, 22) - 0.4]
    });
    const yp = S.yp;
    /* horno grande con campana */
    const fx = 128 + (v === 1 ? -50 : 0);
    for (let y = 0; y < yp; y++) for (let x = fx - 30; x <= fx + 30; x++) {
      const ancho = y < yc + 18 ? 16 : 30;
      if (Math.abs(x - fx) > ancho) continue;
      let vv = texSillar(x, y, s + 9, 7, 10) - 0.2;
      if (Math.abs(x - fx) === ancho) vv = x < fx ? 3.6 : 0.8;
      g.set(x, y, SILLAR_C[suave(vv, x, y)], SILLAR_C);
    }
    for (let x = fx - 32; x <= fx + 32; x++) { g.set(x, yc + 18, HIERRO[4], HIERRO); g.set(x, yc + 19, HIERRO[2], HIERRO); g.set(x, yc + 20, HIERRO[1], HIERRO); }
    arco(g, fx, yp + 6, 40, 28, SILLAR_C, VACIO);
    for (let y = yp - 18; y < yp + 6; y++) for (let x = fx - 19; x <= fx + 19; x++) { const d = Math.hypot((x - fx) / 19, (y - yp - 6) / 18); if (d < 1 && g.rampa(x, y) === VACIO) g.set(x, y, FUEGO[d < 0.3 ? 4 : d < 0.55 ? 3 : d < 0.8 ? 2 : 1], FUEGO); }
    c.bloq(fx - 30, yp - 2, 61, 10);
    c.luz(fx, yp - 6, 110, "#ff8a30", 1, 1.6); c.chispas.push([fx, yp - 10]); c.humo.push([fx, yc + 2]);
    /* fuelle */
    c.pon(sprite(22, 16, (g2, C) => { C().poly([[1, 8], [16, 2], [16, 14]]).pintar(g2, R.tela.terracota, { relieve: 3 }); for (let i = 16; i < 21; i++) g2.set(i, 8, HIERRO[2], HIERRO); for (let j = 3; j < 14; j += 3) g2.set(9, j, R.tela.terracota[1], R.tela.terracota); }), fx + 44, yp + 14);
    /* yunque delante del horno (aquí trabaja el herrero) */
    c.pon(SPR.yunque(), fx, yp + 50);
    c.pon(SPR.abrevadero(28), fx - 46, yp + 30); c.brillos.push([fx - 50, yp + 24, "#b0e6ff"]);
    /* herramientas en la pared, armeros, lingotes, carbón */
    for (let k = 0; k < 6; k++) { const x = (fx < 128 ? 150 : 40) + k * 12; for (let j = 0; j < 14; j++) g.set(x, yc + 24 + j, MADERA[2], MADERA); for (let i = -2; i <= 2; i++) g.set(x + i, yc + 22 + (k % 2), HIERRO[3], HIERRO); g.set(x, yc + 21, OSC); }
    c.pon(SPR.armero(4), fx < 128 ? 206 : 50, yp + 28, { som: 0 }); c.pon(SPR.armero(3), fx < 128 ? 176 : 80, yp + 28, { som: 0 });
    const carbon = sprite(26, 12, (g2) => { for (let y = 0; y < 12; y++) for (let x = 0; x < 26; x++) { const d = Math.hypot((x - 13) / 13, (y - 11) / 11); if (d < 1) { const fila = Math.floor(y / 3), lx = md(x + (fila % 2) * 2, 4), ly = y % 3; let t = x < 11 && y < 7 ? 3 : x > 18 ? 1 : 2; if (lx === 3 || ly === 2) t -= 1; else if (ly === 0 && lx === 1) t = Math.min(4, t + 1); g2.set(x, y, BASALTO[lim(t, 0, 4)], BASALTO); } } });
    c.pon(carbon, fx + 48, yp + 40, { som: 0 });
    c.pon(sprite(20, 10, (g2) => { for (let k = 0; k < 3; k++) caja3(g2, 1 + k * 6, 2 + (k === 1 ? -1 : 0), 6, 2, 3, ORO, ORO); for (let k = 0; k < 2; k++) caja3(g2, 4 + k * 6, 4, 6, 2, 3, HIERRO, HIERRO); }), 60, 240);
    arrimar(c, 196, 150, 228, 290, 4, (k, r) => (r < 0.5 ? SPR.barril(r) : SPR.caja(r, 12)));
    arrimar(c, enana ? 52 : 30, 150, enana ? 70 : 60, 260, 3, (k, r) => (r < 0.5 ? SPR.saco(r) : SPR.caja(r, 12)));
    c.pon(SPR.barril(0.2), 214, 270); c.pon(SPR.barril(0.6), 220, 286); c.pon(SPR.caja(0.5, 14), 40, 286); c.pon(SPR.mesaLarga(40, s + 5, 0), 186, 220, { som: 12 });
    if (enana) {
      /* canal de lava a la izquierda con rejilla */
      for (let y = yp + 70; y < 290; y++) for (let x = 30; x < 44; x++) { g.set(x, y, LAVA[suave(2.4 + (ruido(x, y * 0.5, 4, s) - 0.5) * 2.5 - (x === 30 || x === 43 ? 1.4 : 0), x, y)], LAVA); c.B[y * W + x] = 1; }
      for (let k = 0; k < 6; k++) c.luz(37, yp + 80 + k * 34, 40, "#ff6a20", 0, 0.7);
      for (let k = 0; k < 5; k++) c.brillos.push([37, yp + 90 + k * 36, "#fff07a"]);
      c.efectos.push("ceniza");
    }
    for (const x of [60, 196]) { g.pegar(SPR.antorchaPared(), x - 3, yc + 28); c.luz(x, yc + 31, 40, "#ffb050", 1, 0.7); }
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.42);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [fx + (fx < 128 ? 40 : 0), 210], pnj: [fx, yp + 34], pnjDir: "abajo", enemigos: [[fx - 40, yp + 70], [fx + 40, yp + 76], [128, 160]], oscuro: true };
  };

  /* ================= Cuevas, montaña, ruinas y abismo ================= */
  /* Forma de cueva: unión de elipses deformadas por ruido. */
  function forma(c, blobs, ruidoK = 0.35, esc = 16) {
    return mascara((x, y) => {
      const n = (fbm(x, y, esc, c.s + 31) - 0.5) * ruidoK;
      return blobs.some(([bx, by, rx, ry]) => ((x - bx) / rx) ** 2 + ((y - by) / ry) ** 2 < 1 - n * 2);
    });
  }
  /* Cara de acantilado: estratos verticales (grieta oscura y canto claro) con repisas cada 7 filas. */
  const caraRoca = (c, ram) => (x, y, k, hc) => {
    const banda = Math.floor(y / 7), jx = md(x + Math.floor(hash(banda, x >> 4, c.s) * 6), 6), jy = md(y, 7);
    let v = jx === 0 ? 1 : jx === 1 ? 3 : 2;
    if (jy === 6) v = 1;
    if (k > hc - 3) v = 3;
    return [ram, v];
  };
  /* Encima de la roca: cantos oscuros (el fondo se aparta y la cueva se lee bien). */
  const tapaRoca = (c, ram) => (x, y) => { const t = texRoca(x, y, c.s + 5, 16); return [ram, t < 0.5 ? 0 : t < 2.5 ? 1 : 2]; };

  /* ---------- Mina: galería con raíles, vagoneta, entibos y vetas ---------- */
  MAPA.mina = (c) => {
    const { g, s, v, acto, opts } = c;
    const volcan = acto >= 3;
    const ram = volcan ? BASALTO : ROCA_C, suelo = volcan ? CENIZA : CUEVA;
    const veta = volcan ? LAVA : opts.lugar === "mina_plata" ? R.plata : (v === 2 ? ["#0c2448", "#1a4a90", "#3480d8", "#78c4ff", "#e8faff"] : ORO);
    const ax = 128 + (v === 1 ? -14 : 0);
    const F = forma(c, [[ax, 330, 52, 130], [ax + 6, 200, 96, 56], [ax - 4, 110, 66, 76], [ax + 34, 50, 50, 44]], 0.35);
    cueva(c, F, { hc: 18, piso: (x, y) => [suelo, texTierra(x, y, s) - 0.5], cara: caraRoca(c, ram), tapa: tapaRoca(c, ram), abiertoAbajo: true });
    /* vetas de mineral en las caras de roca */
    for (let k = 0; k < 70; k++) {
      const x = Math.floor(hash(k, 1, s) * W), y = Math.floor(hash(k, 2, s) * H);
      if (F[y * W + x]) continue;
      let cara = false; for (let j = 1; j < 16; j++) if (F[Math.min(H - 1, y + j) * W + x]) { cara = true; break; }
      if (!cara) continue;
      for (let m = 0; m < 4; m++) { const px = x + Math.round((hash(k, m, 5) - 0.5) * 6), py = y + Math.round((hash(k, m, 6) - 0.5) * 4); if (!F[py * W + px]) g.set(px, py, veta[m === 0 ? 4 : 3 - (m % 2)], veta); }
      if (k % 4 === 0) c.brillos.push([x, y, volcan ? "#ffd070" : "#ffffff"]);
    }
    /* raíles por el centro */
    const railX = y => ax + Math.sin(y / 40) * 4;
    for (let y = 40; y < H; y++) {
      const x = Math.round(railX(y));
      if (!F[y * W + x]) continue;
      if (y % 6 === 0) for (let i = -8; i <= 8; i++) { g.set(x + i, y, MADERA[2], MADERA); g.set(x + i, y + 1, MADERA[1], MADERA); }
      for (const dx of [-6, 6]) { g.set(x + dx, y, HIERRO[4], HIERRO); g.set(x + dx + 1, y, HIERRO[2], HIERRO); }
    }
    /* vagoneta al final de la vía */
    const vy = 112;
    c.pon(SPR.vagoneta(ram, veta), Math.round(railX(vy)), vy, { som: 9 });
    /* entibos de madera contra las paredes, con farol */
    const entibo = (lado) => sprite(14, 40, (g2) => {
      for (let j = 6; j < 39; j++) { g2.set(5, j, MADERA[3], MADERA); g2.set(6, j, MADERA[2], MADERA); g2.set(7, j, MADERA[1], MADERA); }
      for (let i = 0; i < 14; i++) for (let j = 2; j < 6; j++) g2.set(i, j, MADERA[j === 2 ? 4 : j === 5 ? 1 : 2], MADERA);
      g2.set(lado ? 10 : 3, 9, HIERRO[2], HIERRO);
    });
    const lamparas = [];
    for (const y of [176, 250, 304]) for (const lado of [-1, 1]) {
      let x = ax + lado * 20;
      while (F[(y - 2) * W + x + lado * 8] && Math.abs(x - ax) < 90) x += lado;
      c.pon(entibo(lado > 0), x, y, { som: 5 });
      lamparas.push([x - lado * 4, y - 30]);
    }
    for (const [x, y] of lamparas.filter((_, k) => k % 2 === 0)) { const f = SPR.farol(); g.pegar(sprite(9, 12, (g2) => { for (let j = 0; j < 3; j++) g2.set(4, j, HIERRO[2], HIERRO); for (let j = 3; j < 9; j++) for (let i = 2; i < 7; i++) g2.set(i, j, i === 2 || i === 6 ? HIERRO[1] : FUEGO[j < 5 ? 4 : 3], i === 2 || i === 6 ? HIERRO : FUEGO); }), x - 4, y); c.luz(x, y + 6, 70, "#ffc060", 1, 1.1); }
    /* cajas, picos, barriles, rocas sueltas */
    c.pon(SPR.caja(0.3, 14), ax + 50, 214); c.pon(SPR.caja(0.6, 12), ax + 60, 222); c.pon(SPR.barril(0.4), ax - 54, 220);
    c.pon(sprite(14, 14, (g2) => { for (let k = 0; k < 12; k++) g2.set(2 + k, 12 - k, MADERA[2], MADERA); for (let i = -4; i <= 4; i++) g2.set(10 + i, 2 + Math.abs(i) * 0.4, HIERRO[i < 0 ? 4 : 2], HIERRO); }), ax - 44, 236, { som: 2 });
    for (const [x, y] of sembrar(c, 8, (x, y) => F[y * W + x] && F[(y - 6) * W + x] && Math.abs(x - ax) > 14, 14)) c.pon(SPR.roca(ram, hash(x, y, s)), x, y);
    if (opts.lugar === "salas_ancestros") for (const dx of [-60, 60]) c.pon(SPR.estatua(PIEDRA, 0.3), ax + dx, 200);
    if (volcan) c.efectos.push("ceniza"); else c.efectos.push("polvo", "gotas");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.46);
    c.dibujar();
    return { entrada: [ax, H - 1], pasos: [[ax, 270]], reunion: [ax, 214], pnj: [ax + 30, 160], pnjDir: "izquierda", enemigos: [[ax - 20, 120], [ax + 30, 92], [ax + 14, 60]], oscuro: true };
  };

  /* ---------- Guarida: cueva del monstruo con tesoro, huesos y ojos ---------- */
  MAPA.guarida = (c) => {
    const { g, s, v, acto, opts } = c;
    const dragon = acto >= 3 || /dragon|muladar/.test(opts.lugar || "");
    const kobold = opts.lugar === "templo_kobold";
    const ram = dragon ? BASALTO : ROCA_C, suelo = dragon ? CENIZA : CUEVA;
    const F = forma(c, [[128, 330, 30, 80], [128, 220, 92, 64], [128, 120, 100, 70], [80, 80, 40, 30], [180, 74, 46, 34]], 0.45, 20);
    cueva(c, F, { hc: 20, piso: (x, y) => [suelo, texTierra(x, y, s) - 0.5], cara: caraRoca(c, ram), tapa: tapaRoca(c, ram), abiertoAbajo: true });
    /* charcas de lava o agua negra */
    const charca = (cx, cy, rx, ry, lava) => {
      for (let y = cy - ry - 2; y <= cy + ry + 2; y++) for (let x = cx - rx - 2; x <= cx + rx + 2; x++) {
        if (!g.dentro(x, y) || !F[y * W + x]) continue;
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (ruido(x, y, 4, s) - 0.5) * 0.4;
        if (d > 1.15) continue;
        if (d > 1) { g.set(x, y, BASALTO[1], BASALTO); continue; }
        const R2 = lava ? LAVA : AGUA;
        g.set(x, y, R2[suave(lava ? 3.4 - d * 2 + (ruido(x, y, 3, s) - 0.5) : 1.2 + (1 - d), x, y)], R2);
        c.B[y * W + x] = 1;
      }
      if (lava) { c.luz(cx, cy, rx * 3.5, "#ff6a20", 0, 1.2); for (let k = 0; k < 3; k++) c.brillos.push([cx - rx / 2 + k * rx / 2, cy, "#fff07a"]); }
      else c.agua.push([cx - 3, cy], [cx + 3, cy + 1]);
    };
    if (dragon) { charca(56, 190, 18, 10, true); charca(206, 230, 16, 9, true); } else charca(196, 200, 18, 9, false);
    if (kobold) {
      /* ídolo con braseros */
      const idolo = sprite(30, 46, (g2, C) => { caja3(g2, 2, 30, 26, 5, 9, PIEDRA, PIEDRA); C().ell(15, 18, 9, 12).pintar(g2, R.piel.bronce, { relieve: 5 }); C().ell(15, 9, 7, 6).pintar(g2, R.piel.bronce, { relieve: 4, separar: true }); g2.set(12, 8, "#ff3a2a").set(18, 8, "#ff3a2a"); C().poly([[8, 6], [5, 0], [11, 4]]).poly([[22, 6], [25, 0], [19, 4]]).pintar(g2, CUERNO_K, { relieve: 1 }); });
      c.pon(idolo, 128, 100, { som: 12 });
      for (const dx of [-36, 36]) { c.pon(SPR.brasero(), 128 + dx, 106); c.luz(128 + dx, 94, 70, "#ff9a40", 1, 1.2); }
      c.pon(SPR.oro(30, 10, 3), 128, 120, { som: 0 });
    } else {
      /* montón de tesoro al fondo (y nido) */
      c.pon(SPR.oro(dragon ? 96 : 60, dragon ? 30 : 18, s), 128, dragon ? 110 : 96, { som: 0 });
      for (const dx of [-54, 50]) c.pon(SPR.cofre(dx > 0), 128 + dx, 112);
      for (let k = 0; k < 8; k++) c.brillos.push([90 + k * 10, 92 + (k % 3) * 6, "#fff0a0"]);
      c.luz(128, 96, 80, "#ffc060", 0, dragon ? 0.9 : 0.6);
    }
    /* huesos por todas partes y marcas de garras */
    for (const [x, y] of sembrar(c, 26, (x, y) => F[y * W + x] && y > 120, 12)) c.pon(SPR.hueso(hash(x, y, s)), x, y, { som: 0, pisable: true });
    const costilla = sprite(30, 16, (g2) => { for (let i = 1; i < 29; i++) g2.set(i, 12 + Math.sin(i / 5), HUESO[3], HUESO); for (let k = 0; k < 6; k++) for (let j = 0; j < 9; j++) g2.set(3 + k * 5 + Math.round(j * 0.3), 12 - j, HUESO[j < 4 ? 3 : 4], HUESO); });
    c.pon(costilla, 72, 250); c.pon(costilla.espejo(), 190, 150);
    for (const [x, y] of sembrar(c, 10, (x, y) => F[y * W + x] && F[(y - 10) * W + x], 20)) c.pon(SPR.estalagmita(ram, hash(x, y, s)), x, y, { som: 4 });
    /* ojos que brillan en las grietas oscuras */
    for (let k = 0; k < 6; k++) {
      for (let t = 0; t < 40; t++) {
        const x = 20 + Math.floor(hash(k, t, s + 4) * 216), y = 30 + Math.floor(hash(k, t + 50, s + 4) * 250);
        if (F[y * W + x] || F[(y + 3) * W + x] || !g.get(x, y)) continue;
        if (g.rampa(x, y) !== ram) continue;
        c.ojos.push([x, y, k % 2 ? "#ffd23a" : "#ff3a2a"]); break;
      }
    }
    if (dragon) c.efectos.push("ceniza"); else c.efectos.push("gotas");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.4, [[128, 240, 60, "#ffffff", 0, 0.5]]);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [128, 236], pnj: [128, 140], pnjDir: "abajo", enemigos: [[128, 146], [80, 170], [178, 172]], oscuro: true };
  };
  const CUERNO_K = ["#1a1014", "#33222c", "#54404a", "#7d6670", "#a8949a"];

  /* ---------- Telaraña: cueva o bosque cubierto de seda ---------- */
  MAPA.telarana = (c) => {
    const { g, s, v, opts } = c;
    const bosqueSeda = opts.lugar === "bosque_seda" || (!opts.lugar && v === 1);
    let F;
    if (bosqueSeda) {
      F = mascara(() => 1);
      c.suelo(0, 0, W, H, ROCA_AB, (x, y) => texTierra(x, y, s) - 0.6);
      for (const [x, y] of sembrar(c, 26, (x, y) => Math.abs(x - 128) > 34 || y < 90, 22)) {
        const arbolMuerto = sprite(30, 40, (g2, C) => { for (let j = 18; j < 39; j++) for (let i = -2; i <= 2; i++) g2.set(15 + i, j, ROCA_C[CIL((i + 2.5) / 5)], ROCA_C); C().curva(15, 22, 6, 14, 2, 4, 2, 1).curva(15, 20, 24, 12, 28, 6, 2, 1).curva(15, 18, 14, 8, 17, 1, 2, 1).pintar(g2, ROCA_C, { relieve: 1 }); });
        c.pon(arbolMuerto, x, y + 20, { som: 8 });
      }
    } else {
      F = forma(c, [[128, 330, 36, 90], [128, 210, 96, 70], [128, 110, 90, 64]], 0.5, 18);
      cueva(c, F, { hc: 18, piso: (x, y) => [ROCA_AB, 1.6 + (texRoca(x, y, s, 10) - 2) * 0.5], cara: caraRoca(c, ROCA_AB), tapa: tapaRoca(c, VACIO), abiertoAbajo: true });
    }
    /* sábanas de telaraña: grandes redes radiales */
    const red = (cx, cy, r) => {
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; for (let d = 0; d < r; d++) { const x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * 0.8); if (g.dentro(x, y)) g.set(x, y, SEDA[d < r / 2 ? 3 : 2], SEDA); } }
      for (let rr = 5; rr < r; rr += 5) for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, x = Math.round(cx + Math.cos(a) * rr), y = Math.round(cy + Math.sin(a) * rr * 0.8); if (g.dentro(x, y)) g.set(x, y, SEDA[k % 4 ? 2 : 1], SEDA); }
    };
    red(128, 60, 50); red(40, 120, 30); red(220, 170, 34); red(30, 260, 26);
    for (let k = 0; k < 14; k++) { const x0 = Math.floor(hash(k, 1, s) * W), y0 = Math.floor(hash(k, 2, s) * H); for (let m = 0; m < 24; m++) { const x = x0 + m, y = y0 + Math.round(Math.sin(m / 6 + k) * 3 + m * 0.3); if (g.dentro(x, y)) g.set(x, y, SEDA[1], SEDA); } }
    /* capullos colgando y sacos de huevos */
    for (const [x, y] of sembrar(c, 9, (x, y) => F[y * W + x] && y > 80 && y < 260 && Math.abs(x - 128) > 24, 22)) c.pon(SPR.capullo(hash(x, y, s)), x, y, { som: 4 });
    for (const [x, y] of sembrar(c, 5, (x, y) => F[y * W + x] && y < 150, 20)) c.pon(sprite(16, 12, (g2) => { const HV = ["#2a3020", "#4a5636", "#748a50", "#a4c070", "#e0f0b0"]; for (let k = 0; k < 4; k++) { const ex = 4 + k * 3, ey = 7 - (k % 2) * 2; bola(g2, [[ex, ey, 2.4, 2.2]], HV, 3, ey, ex); } }), x, y, { som: 3 });
    for (const [x, y] of sembrar(c, 14, (x, y) => F[y * W + x] && y > 120, 12)) c.pon(SPR.hueso(hash(x, y, s)), x, y, { som: 0, pisable: true });
    /* setas que brillan */
    const setasL = [];
    for (const [x, y] of sembrar(c, 10, (x, y) => F[y * W + x] && (!F[(y - 4) * W + x] || !F[y * W + x - 8] || !F[y * W + x + 8] || bosqueSeda), 14)) {
      c.pon(sprite(7, 7, (g2) => { for (let j = 3; j < 6; j++) g2.set(3, j, MUSGO_AB[3], MUSGO_AB); elipse(g2, 3, 2.5, 2.7, 1.8, MUSGO_AB, 4, 3); }), x, y, { som: 0 });
      setasL.push([x, y - 3]);
    }
    for (const [x, y] of setasL.slice(0, 6)) c.luz(x, y, 34, "#6cd2aa", 0, 0.8);
    for (let k = 0; k < 8; k++) { const x = 30 + Math.floor(hash(k, 3, s) * 196), y = 20 + Math.floor(hash(k, 4, s) * 120); if (!F[y * W + x]) c.ojos.push([x, y, "#c040ff"]); }
    c.efectos.push("motas");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.34, [[128, 250, 70, "#fff", 0, 0.4]]);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [128, 232], pnj: [128, 150], pnjDir: "abajo", enemigos: [[128, 110], [70, 150], [186, 150]], oscuro: true };
  };

  /* ---------- Pico: paso nevado o ladera de ceniza con río de lava ---------- */
  MAPA.pico = (c) => {
    const { g, s, v, acto, opts } = c;
    const volcan = acto === 3 || /ceniza|lava|hollin/.test(opts.lugar || "");
    const fondo = volcan ? CENIZA : NIEVE, roca = volcan ? BASALTO : ROCA_N;
    const lava = volcan && (opts.lugar === "rio_lava" || v === 1);
    const camp = opts.lugar === "campamento_hollin" || v === 2;
    /* senda que sube en zigzag entre acantilados */
    const pts = [[128, H + 4], [110, 250], [150, 170], [118, 90], [134, -6]];
    const E = campo(polil(pts, 14));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const e = E[y * W + x] + (ruido(x, y, 6, s) - 0.5) * 6;
      const v2 = volcan ? texTierra(x, y, s) - 0.4 : texNieve(x, y, s);
      g.set(x, y, fondo[suave(e < 0 ? v2 - (volcan ? 0.3 : 0.9) : v2, x, y)], fondo);
    }
    /* acantilados a los lados (caras al sur) */
    const F = mascara((x, y) => E[y * W + x] + (fbm(x, y, 12, s + 9) - 0.5) * 22 < 34 + (camp && Math.hypot(x - 180, y - 220) < 50 ? 60 : 0));
    const piso = (x, y) => [g.rampa(x, y) || fondo, Math.max(0, (g.rampa(x, y) || fondo).indexOf(g.get(x, y)))];
    const copia = g.copia();
    cueva(c, F, { hc: 22, piso: (x, y) => { const r0 = copia.rampa(x, y) || fondo; return [r0, r0.indexOf(copia.get(x, y))]; }, cara: caraRoca(c, roca), tapa: volcan ? (x, y) => texMonte(x, y, roca, CENIZA, BASALTO) : (x, y) => texMonte(x, y, roca, NIEVE, ROCA_N), abiertoAbajo: true });
    if (lava) {
      /* río de lava cruzando con piedras-puente */
      const ly = x => 150 + Math.sin(x / 30 + s) * 6;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = Math.abs(y - ly(x));
        if (d < 9 && F[y * W + x]) { g.set(x, y, LAVA[suave(3.2 - d / 9 * 1.6 + (ruido(x * 0.5, y, 4, s) - 0.5) * 1.4, x, y)], LAVA); c.B[y * W + x] = 1; }
        else if (d < 11 && F[y * W + x]) g.set(x, y, BASALTO[1], BASALTO);
      }
      const bx = Math.round(150 - 0);
      const xc = Math.round(pts[2][0] - 12);
      for (let k = -2; k <= 2; k++) { const px = xc + k * 2, py = Math.round(ly(px)) + k * 5; elipse(g, px, py, 7, 3, BASALTO, (x, y) => (y < py ? 3 : 2), 1); c.bloq(px - 7, py - 3, 15, 7, 0); }
      for (let x = 10; x < W; x += 24) { c.luz(x, Math.round(ly(x)), 50, "#ff6a20", 0, 0.9); c.brillos.push([x + 6, Math.round(ly(x)), "#fff07a"]); }
    }
    /* mojón de piedras, pinos o rocas humeantes */
    c.pon(sprite(16, 20, (g2, C) => { C().ell(8, 16, 7, 3.5).pintar(g2, roca, { relieve: 2 }); C().ell(8, 12, 5.5, 3).pintar(g2, roca, { relieve: 2, separar: true }); C().ell(8, 8, 4, 2.5).pintar(g2, roca, { relieve: 2, separar: true }); C().ell(8, 4.5, 2.5, 2).pintar(g2, roca, { relieve: 2, separar: true }); }), pts[2][0] + 26, 178);
    for (const [x, y] of sembrar(c, volcan ? 8 : 16, (x, y) => F[y * W + x] && E[y * W + x] > 18 && F[(y - 12) * W + x], 20)) {
      if (volcan) { c.pon(SPR.roca(BASALTO, hash(x, y, s), 1.2), x, y); if (hash(x, y, 3) > 0.5) c.humo.push([x, y - 8]); }
      else c.pon(SPR.pino(hash(x, y, s), true), x, y + 12, { som: 8 });
    }
    for (const [x, y] of sembrar(c, 6, (x, y) => F[y * W + x] && E[y * W + x] > 8, 16)) c.pon(volcan ? sprite(10, 12, (g2, C) => { C().poly([[2, 11], [3.5, 2], [5, 11]]).poly([[4, 11], [6.5, 4], [8, 11]]).pintar(g2, OBSIDIANA, { relieve: 1, fuerza: 3 }); }) : SPR.roca(ROCA_N, hash(x, y, s)), x, y);
    if (camp) {
      const cx = 184, cy = 224;
      c.pon(SPR.tienda(R.tela.terracota, 0.4), cx, cy - 18); c.pon(SPR.hoguera(), cx - 30, cy + 12, { som: 0 }); c.luz(cx - 30, cy + 6, 70, "#ff9a40", 1, 1.2); c.chispas.push([cx - 30, cy + 2]);
      c.pon(SPR.caja(0.4, 12), cx + 26, cy - 6); c.pon(SPR.saco(0.3), cx + 24, cy + 6);
    }
    c.efectos.push(volcan ? "ceniza" : "nieve");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    if (volcan) iluminar(c, 0.62);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[110, 250], [150, 190]], reunion: [146, 200], pnj: camp ? [170, 236] : [pts[2][0] + 26, 196], pnjDir: "izquierda", enemigos: [[120, 100], [140, 120], [104, 126]] };
  };

  /* ---------- Ruinas: columnas rotas, losas entre la hierba y estatua ---------- */
  MAPA.ruinas = (c) => {
    const { g, s, v, acto, opts } = c;
    const abismo = acto >= 4;
    const fondo = abismo ? ROCA_AB : HIERBA, losa = abismo ? LOSA : SILLAR, col = abismo ? LOSA : MARMOL;
    c.suelo(0, 0, W, H, fondo, abismo ? (x, y) => texTierra(x, y, s) - 0.5 : (x, y) => texHierba(x, y, s));
    /* pavimento roto */
    for (let y = 40; y < H; y++) for (let x = 10; x < 246; x++) {
      const tx0 = Math.floor(x / 16) * 16 + 8, ty0 = Math.floor(y / 16) * 16 + 8, falta = fbm(tx0, ty0, 30, s + 5) + (Math.abs(tx0 - 128) < 30 ? 0.25 : 0) > 0.52;
      if (!falta) continue;
      const L = losaInfo(x, y, s, 16);
      if (hash(L.col, L.row, s + 9) < 0.1) continue;
      g.set(x, y, losa[suave(texLosa(x, y, s, 16) - (abismo ? 0.3 : 0), x, y)], losa);
    }
    if (abismo) for (let k = 0; k < 6; k++) { let x = 30 + Math.floor(hash(k, 1, s) * 196), y = 60 + Math.floor(hash(k, 2, s) * 220); for (let m = 0; m < 24; m++) { g.set(x, y, VACIO[1], VACIO); g.set(x + 1, y, MUSGO_AB[3], MUSGO_AB); x += hash(k, m, 3) > 0.5 ? 1 : -1; y += 1; } c.brillos.push([x, y, "#6cd2aa"]); }
    hierbajos(c, 90, (x, y) => g.rampa(x, y) === losa, abismo ? MUSGO_AB : HIERBA);
    /* muros rotos al fondo y a los lados */
    muro(c, 20, 90, 70, 34, losa, { roto: 26, tapa: 6 });
    muro(c, 150, 86, 64, 30, losa, { roto: 22, tapa: 6 });
    if (opts.lugar === "torre_vigia" || (!abismo && v === 1)) {
      /* base de torre circular */
      const torre = sprite(64, 64, (g2) => {
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
          const dx = (x - 32) / 30, top = 18 + Math.round(ruido(x, 0, 6, 3) * 14);
          if (Math.abs(dx) > 1) continue;
          const yt = top - Math.sqrt(1 - dx * dx) * 8, yb = 56 + Math.sqrt(1 - dx * dx) * 6;
          if (y < yt || y > yb) continue;
          const anillo = y < yt + 6;
          g2.set(x, y, losa[lim(Math.round(anillo ? 3.2 + (y === Math.ceil(yt) ? 0.8 : 0) : texSillar(x, y, 5, 6, 10) - Math.abs(dx) * 0.8 + (dx < -0.3 ? 0.4 : 0)), 0, 4)], losa);
        }
      });
      c.pon(torre, 128, 112, { som: 26 });
    } else {
      c.pon(SPR.estatua(col, 0.8, true), 128, 110, { som: 9 });
    }
    /* columnas en pie, rotas y caídas */
    const colsPos = [[52, 120], [204, 120], [52, 196], [204, 200]];
    colsPos.forEach(([x, y], k) => c.pon(SPR.columna(col, 40, hash(k, 1, s) > 0.4 ? hash(k, 2, s) : 0), x, y, { som: 8 }));
    c.pon(SPR.columnaTumbada(col, 40), 80, 262); c.pon(SPR.columnaTumbada(col, 30), 190, 280);
    for (const [x, y] of sembrar(c, 12, (x, y) => y > 80 && Math.abs(x - 128) > 30, 16)) c.pon(SPR.roca(losa, hash(x, y, s), 0.8), x, y);
    if (!abismo) {
      for (const [x, y] of sembrar(c, 7, (x, y) => (x < 30 || x > 226 || y < 40 || y > 296), 22)) c.pon(SPR.arbol(hash(x, y, s)), x, y + 14, { som: 11 });
      for (let k = 0; k < 12; k++) flores(c, Math.floor(hash(k, 8, s) * W), 60 + Math.floor(hash(k, 9, s) * 250), 3);
      c.efectos.push("hojas");
    } else {
      for (const [x, y] of sembrar(c, 7, (x, y) => y > 60 && Math.abs(x - 128) > 34, 26)) { c.pon(SPR.cristal(hash(x, y, 2) > 0.5 ? ["#2a0c48", "#4e1a86", "#8234c8", "#c078f0", "#f6e0ff"] : ["#0c2448", "#1a4a90", "#3480d8", "#78c4ff", "#e8faff"], 0), x, y, { som: 0 }); c.luz(x, y - 8, 40, "#a070ff", 0, 0.8); c.brillos.push([x, y - 10]); }
      c.efectos.push("motas");
      for (const x of [100, 156]) { c.pon(SPR.brasero(), x, 150); c.luz(x, 138, 60, "#a060ff", 1, 1); }
    }
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    if (abismo) iluminar(c, 0.45);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 280]], reunion: [128, 220], pnj: [128, 130], pnjDir: "abajo", enemigos: [[128, 150], [84, 160], [172, 160]] };
  };

  /* ---------- Abismo: saliente, puente de losas sobre el vacío e isla con altar ---------- */
  MAPA.abismo = (c) => {
    const { g, s, v, opts } = c;
    const modo = opts.lugar === "altar_ojo" ? 1 : opts.lugar === "escalera_rota" ? 2 : v;
    /* vacío con nebulosa y estrellas */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const st = hash(x, y, s + 9);
      if (st > 0.996) { g.set(x, y, BLANCO, VACIO); continue; }
      if (st > 0.99) { g.set(x, y, VACIO[4], VACIO); continue; }
      g.set(x, y, VACIO[1], VACIO);
      c.B[y * W + x] = 1;
    }
    /* tierra firme: saliente abajo, isla arriba, puente estrecho entre ambos */
    const isla = (x, y) => Math.hypot((x - 128) / 74, (y - 78) / 44) + (fbm(x, y, 14, s) - 0.5) * 0.4 < 1;
    const saliente = (x, y) => y > 238 + (fbm(x, y * 0.3, 20, s) - 0.5) * 30;
    const px = y => 128 + Math.sin(y / 22 + s) * (modo === 2 ? 22 : 8);
    const puente = (x, y) => y > 112 && y < 250 && Math.abs(x - px(y)) < 9 && !(hash(Math.floor(y / 9), 1, s) > 0.86 && Math.abs(x - px(y)) > 4);
    const F = mascara((x, y) => isla(x, y) || saliente(x, y) || puente(x, y));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!F[y * W + x]) {
        /* grosor de la roca bajo el borde sur de cada pieza (cara que cae al vacío) */
        let k = 0; for (let j = 1; j < 16; j++) if (F[(y - j) * W + x] && y - j >= 0) { k = j; break; }
        if (k) { const prof = puente(x, y - k) ? 6 : 16; if (k < prof) { g.set(x, y, ROCA_AB[suave(2.4 - k / prof * 2.4 + (texRoca(x, y, s, 6) - 2) * 0.5, x, y)], ROCA_AB); } }
        continue;
      }
      const p = puente(x, y) && !isla(x, y) && !saliente(x, y);
      const r = p ? [LOSA, texLosa(x, y, s, 9, 18, 18) - 0.2] : [ROCA_AB, 2 + (texRoca(x, y, s, 8) - 2) * 0.6];
      g.set(x, y, r[0][suave(r[1], x, y)], r[0]);
      c.B[y * W + x] = 0;
    }
    /* bordes iluminados por arriba */
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (F[y * W + x] && !F[(y - 1) * W + x]) { const r0 = g.rampa(x, y); if (r0) g.set(x, y, r0[4], r0); }
    /* cristales, rocas flotantes, altar u ojo */
    const flotan = [[34, 150, 1], [222, 186, 0.8], [210, 40, 0.7], [40, 30, 0.6]];
    for (const [x, y, t] of flotan) c.pon(sprite(Math.round(30 * t) + 4, Math.round(26 * t) + 4, (g2, C) => { const w = Math.round(30 * t), h = Math.round(26 * t); C().ell(w / 2 + 2, h * 0.35 + 2, w / 2, h * 0.3).pintar(g2, ROCA_AB, { relieve: 3 }); C().poly([[2, h * 0.4 + 2], [w + 2, h * 0.4 + 2], [w / 2 + 2, h + 2]]).pintar(g2, ROCA_AB, { relieve: 2, max: 2, separar: true }); }), x, y, { som: 0 });
    if (modo === 1) {
      const ojo = sprite(40, 40, (g2, C) => { caja3(g2, 4, 26, 32, 5, 8, LOSA, LOSA); C().ell(20, 15, 14, 10).pintar(g2, R.piel.roja, { relieve: 6 }); C().ell(20, 15, 10, 7).pintar(g2, HUESO, { relieve: 5, separar: true }); C().ell(20, 15, 5, 5).pintar(g2, ["#2a0c00", "#6a2000", "#c05a00", "#ffa424", "#fff07a"], { relieve: 3, separar: true }); C().ell(20, 15, 2, 3.5).pintar(g2, VACIO, { plano: 0 }); g2.set(17, 12, BLANCO); });
      c.pon(ojo, 128, 90, { som: 10 }); c.luz(128, 76, 80, "#ff7a30", 0, 1);
    } else {
      const altar = sprite(30, 46, (g2) => { caja3(g2, 1, 32, 28, 6, 7, OBSIDIANA, OBSIDIANA); for (let j = 2; j < 34; j++) for (let i = 10; i < 20; i++) g2.set(i, j, OBSIDIANA[i === 10 ? 4 : i === 19 ? 1 : (j % 9 === 0 ? 2 : 3)], OBSIDIANA); for (let j = 4; j < 30; j += 6) g2.set(14, j, "#c078f0").set(15, j + 1, "#f6e0ff"); });
      c.pon(altar, 128, 88, { som: 10 }); c.luz(128, 60, 70, "#a070ff", 0, 1); c.brillos.push([128, 50, "#f6e0ff"]);
    }
    for (const [x, y] of sembrar(c, 6, (x, y) => (isla(x, y) || saliente(x, y)) && Math.abs(x - 128) > 30, 24)) { c.pon(SPR.cristal(["#2a0c48", "#4e1a86", "#8234c8", "#c078f0", "#f6e0ff"], 0), x, y, { som: 0 }); c.luz(x, y - 8, 30, "#a070ff", 0, 0.6); c.brillos.push([x, y - 10]); }
    c.efectos.push("motas");
    /* la luz solo toca suelo y muros: los objetos quedan nítidos */
    iluminar(c, 0.55);
    c.dibujar();
    return { entrada: [128, H - 1], pasos: [[128, 290], [Math.round(px(240)), 246]], reunion: [128, 280], pnj: [128, 104], pnjDir: "abajo", enemigos: [[Math.round(px(170)), 170], [100, 110], [156, 110]], oscuro: true };
  };

  /* ================= Montaje ================= */
  const ALIAS = { capilla: "cripta", templo: "ruinas", bodega: "sotano", cocina: "sotano", patio: "castillo", salon: "trono", cueva: "guarida", tienda: "mercado", calle: "mercado", campamento: "bosque", rio: "puente", volcan: "pico" };
  function escena(tipo, semilla = 1, opts = {}) {
    tipo = ALIAS[tipo] || tipo;
    if (!MAPA[tipo]) tipo = "camino";
    const c = nuevoMapa(tipo, semilla, opts || {});
    c.avisos = [];
    const d = MAPA[tipo](c);
    if (c.objs.length) c.dibujar();
    for (let i = 0; i < c.g.c.length; i++) if (!c.g.c[i]) c.g.c[i] = OSC;
    const D = dilatado(c);
    const reunion = cercano(D, d.reunion);
    const ruta = trazar(c, D, [d.entrada].concat(d.pasos || [], [reunion]));
    const puestos = [];
    for (const [fx, fy] of FORM) puestos.push(cercano(D, [reunion[0] + fx, reunion[1] + fy], puestos, 16));
    let pnj = d.pnj ? [Math.round(d.pnj[0]), Math.round(d.pnj[1])] : null;
    if (pnj && D[pnj[1] * W + pnj[0]]) { const q = cercano(D, pnj, puestos, 16); if (Math.hypot(q[0] - pnj[0], q[1] - pnj[1]) < 14) pnj = q; }
    const ocupados = puestos.concat(pnj ? [pnj] : []);
    const enemigos = (d.enemigos || []).slice(0, 3).map(e => { const q = cercano(D, e, ocupados, 18); ocupados.push(q); return q; });
    return {
      tipo, g: c.g, W, H, entrada: ruta[0].slice(), ruta, reunion, puestos, pnj, pnjDir: d.pnjDir || "abajo", enemigos,
      luces: c.luces, agua: c.agua, humo: c.humo, chispas: c.chispas, ojos: c.ojos, brillos: c.brillos, efectos: c.efectos,
      oscuro: !!d.oscuro, acto: c.acto, avisos: c.avisos, libre: (x, y) => x >= 0 && y >= 0 && x < W && y < H && !D[(y | 0) * W + (x | 0)]
    };
  }

  /* ================= Animación ligera ================= */
  const halos = new Map();
  /* Halo de luz de bordes duros: dos discos pixelados (sin degradado). */
  function halo(color, r) {
    const k = color + r;
    if (halos.has(k)) return halos.get(k);
    const cv = document.createElement("canvas");
    const d = Math.max(4, Math.ceil(r * 2));
    cv.width = cv.height = d;
    const x = cv.getContext("2d");
    const c0 = (d - 1) / 2;
    for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) {
      const q = Math.hypot(i - c0, (j - c0) * 1.15) / (d / 2);
      if (q > 1) continue;
      x.fillStyle = q < 0.55 ? color : color + "70";
      x.fillRect(i, j, 1, 1);
    }
    halos.set(k, cv);
    return cv;
  }
  const hex = (c) => (c.length === 4 ? "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c);
  function anim(ctx, t, esc) {
    if (!esc) return;
    const T = t / 1000;
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, w, h); };
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    (esc.luces || []).forEach(([x, y, rad, col, llama, f], k) => {
      const parpadeo = llama ? 0.78 + 0.22 * hash(Math.floor(T * 10 + k * 3), k, 7) : 0.92 + 0.08 * Math.sin(T * 1.5 + k);
      if (!llama) return;
      ctx.globalAlpha = Math.min(0.32, 0.16 * (f || 1)) * (parpadeo > 0.9 ? 1 : 0.8);
      const rr = Math.min(9, Math.max(4, rad * 0.16));
      ctx.drawImage(halo(hex(col), Math.round(rr)), Math.round(x - rr), Math.round(y - rr));
    });
    ctx.restore();
    (esc.luces || []).forEach(([x, y, , , llama], k) => {
      if (!llama) return;
      const f = Math.floor(T * 9 + k * 3), a = hash(f, k, 1), b = hash(f, k, 2);
      r(x - 1 + (a > 0.5 ? 1 : 0), y - 2 - (b > 0.6 ? 1 : 0), 2, 2, "#ffa53a");
      r(x + (a > 0.5 ? 0 : -1) + 1, y - 2, 1, 1, "#ffe08a");
      if (b > 0.75) r(x + (a > 0.3 ? 1 : -1), y - 5 - Math.floor(b * 3), 1, 1, "#ffcf6a");
    });
    (esc.humo || []).forEach(([x, y], k) => {
      for (let m = 0; m < 4; m++) {
        const f = (T * 0.3 + k * 0.17 + m / 4) % 1, tam = 2 + Math.floor(f * 5);
        ctx.fillStyle = `rgba(150,140,140,${0.42 * (1 - f)})`;
        ctx.fillRect(Math.round(x + Math.sin(f * 5 + k) * 3 + f * 6 - tam / 2), Math.round(y - f * 30), tam, tam);
      }
    });
    (esc.chispas || []).forEach(([x, y], k) => {
      for (let m = 0; m < 5; m++) {
        const f = (T * 0.7 + m * 0.2 + k * 0.13) % 1;
        r(x + Math.sin(T * 3 + m * 2) * (2 + f * 5), y - f * 26, 1, 1, f < 0.5 ? "#ffe08a" : f < 0.8 ? "#ffa424" : "#a82206");
      }
    });
    (esc.agua || []).forEach(([x, y], k) => {
      const f = (T * 1.2 + k * 0.37) % 1.8;
      if (f < 0.5) r(x + Math.floor(f * 6), y, f < 0.25 ? 2 : 1, 1, f < 0.25 ? "#ffffff" : "#b0e6ff");
    });
    (esc.brillos || []).forEach(([x, y, col], k) => {
      const f = (T * 0.6 + k * 0.41) % 2.4;
      if (f < 0.3) { r(x - 1, y, 3, 1, col || "#ffffff"); r(x, y - 1, 1, 3, col || "#ffffff"); }
      else if (f < 0.45) r(x, y, 1, 1, col || "#e8faff");
    });
    (esc.ojos || []).forEach(([x, y, col], k) => {
      const ciclo = (T * 0.5 + k * 0.37) % 3;
      if (ciclo > 2.75) return;
      const c2 = col || "#ff3a2a";
      r(x - 2, y, 1, 1, c2); r(x + 2, y, 1, 1, c2);
    });
    for (const e of esc.efectos || []) {
      if (e === "luciernagas") for (let k = 0; k < 12; k++) {
        const x = (hash(k, 1, 3) * 256 + Math.sin(T * 0.5 + k) * 14 + 256) % 256, y = hash(k, 2, 3) * 300 + Math.sin(T * 0.7 + k * 2) * 10;
        if (Math.sin(T * 2 + k * 1.3) > 0) { r(x, y, 1, 1, "#e8ff8a"); ctx.fillStyle = "rgba(200,255,120,0.18)"; ctx.fillRect((x | 0) - 1, (y | 0) - 1, 3, 3); }
      } else if (e === "hojas") for (let k = 0; k < 5; k++) {
        const f = (T * 0.1 + k * 0.23) % 1;
        r(20 + k * 51 + Math.sin(T * 1.5 + k) * 8, f * 330 - 6, 2, 1, k % 2 ? "#8fd04a" : "#dcb17c");
      } else if (e === "polvo") for (let k = 0; k < 10; k++) {
        r((k * 37 + T * 3 + Math.sin(T * 0.4 + k) * 5) % 256, (k * 59 + Math.sin(T * 0.5 + k) * 10 + 320) % 320, 1, 1, "rgba(255,230,180,0.45)");
      } else if (e === "nieve") for (let k = 0; k < 26; k++) {
        const f = (T * 0.07 + hash(k, 3, 1)) % 1;
        r((hash(k, 4, 1) * 256 + Math.sin(T + k) * 6 + 256) % 256, f * 330 - 5, k % 4 ? 1 : 2, 1, "rgba(250,252,255,0.85)");
      } else if (e === "ceniza") for (let k = 0; k < 16; k++) {
        const f = (T * 0.12 + hash(k, 3, 2)) % 1;
        r((hash(k, 4, 2) * 256 + Math.sin(T * 0.8 + k) * 8 + 256) % 256, 325 - f * 335, 1, 1, f < 0.5 ? "#ffa424" : "rgba(150,140,140,0.8)");
      } else if (e === "motas") for (let k = 0; k < 22; k++) {
        const f = (T * 0.05 + hash(k, 1, 5)) % 1;
        r((hash(k, 2, 5) * 256 + Math.sin(T * 0.8 + k) * 4) % 256, 325 - f * 335, 1, 1, k % 3 === 0 ? "#e2d8ff" : k % 3 === 1 ? "#a294d8" : "#6cd2aa");
      } else if (e === "gotas") for (let k = 0; k < 3; k++) {
        const per = T * 0.45 + k * 0.33, f = per % 1, n = Math.floor(per);
        const x = 40 + Math.floor(hash(n, k, 3) * 176), y = 90 + Math.floor(hash(n, k, 4) * 200);
        if (f < 0.25) { const w = 1 + Math.floor(f * 14); ctx.fillStyle = "rgba(180,220,255,0.35)"; ctx.fillRect(x - w, y, w * 2 + 1, 1); }
      }
    }
  }

  window.MAPAS = { W, H, TIPOS: Object.keys(MAPA), ALIAS, escena, anim };
})();
