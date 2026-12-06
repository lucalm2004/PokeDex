/* ---------- Sonido medieval: efectos y música sintetizados con Web Audio, sin archivos ----------
   SONIDO_MED.efecto(nombre, ctx, destino)   → efecto al instante. Si destino falta o es ctx.destination, va por la cadena maestra.
       dado, golpe, herido, magia, cura, fallo, victoria, nivel, botin, derrota, perfecto, bien, clic, bloqueo, pasos, fuego,
       hielo, critico, moneda, puerta, seleccion, zoom, encuentro, compra, subida
   const m = new SONIDO_MED.Musica(ctx, salida?) → m.pista(k), m.tick() cada ~50–100 ms, m.parar(), m.volumen(0..1), m.jingle("victoria")
       k: "taberna" | 0..4 (bosque, mazmorra, castillo, volcán, abismo) | "combate" | "jefe" | "tienda" | "mapa" | "viaje" | "victoria"
       Sin salida (o con ctx.destination) la música entra en la cadena maestra (EQ, reverberación, compresor y limitador).
   SONIDO_MED.maestro(ctx)          → nodo de entrada de la cadena maestra (conectar aquí cualquier otra cosa)
   SONIDO_MED.bus(ctx, "musica" | "efectos") → bus con su propia ganancia, dentro de la cadena maestra
   SONIDO_MED.volumen(ctx, bus, v)  → volumen de un bus (0..1)
   SONIDO_MED.desbloquear(ctx)      → llamar dentro de un gesto (touchend/click/keydown): reanuda el contexto en iOS,
                                      reproduce un búfer mudo y pide la sesión de audio "playback" (ignora el interruptor de silencio)
   SONIDO_MED.autoDesbloqueo(obtenerCtx) → instala una vez los oyentes de gesto y de visibilidad que llaman a desbloquear
   Todo es determinista (generador con semilla), con envolventes suaves y nodos que se liberan al acabar. */
(function () {
  "use strict";
  const RAIZ = typeof window !== "undefined" ? window : globalThis;

  /* ---------- Utilidades ---------- */
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function prng(semilla) {
    let a = (semilla >>> 0) || 1;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(a, b) {
    let h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x632BE5AB, 0xC2B2AE35);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  const azar = prng(0x5EED5);   // variación de los efectos entre llamadas, pero reproducible
  const conectar = (n, d) => { if (Array.isArray(d)) d.forEach(x => n.connect(x)); else n.connect(d); };
  const soltar = (fuente, ...nodos) => { fuente.onended = () => { try { fuente.disconnect(); } catch (e) {} nodos.forEach(n => { try { n.disconnect(); } catch (e) {} }); }; };
  function rampa(p, ahora, v, dt) {
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(ahora); else { p.cancelScheduledValues(ahora); p.setValueAtTime(p.value, ahora); }
    p.linearRampToValueAtTime(v, ahora + dt);
  }

  /* Envolventes: ataque lineal y caída exponencial hasta -80 dB (sin chasquidos). */
  function envolvente(p, t, a, v, dur) {
    a = Math.max(0.001, Math.min(a, dur * 0.8));
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(v, t + a);
    p.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function sostenida(p, t, a, v, dur, rel) {
    a = Math.max(0.002, Math.min(a, dur * 0.7)); rel = Math.max(0.02, Math.min(rel, dur - a - 0.001));
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(v, t + a);
    p.setValueAtTime(v, t + dur - rel);
    p.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  /* Curva de valores [[dt, v], ...] con rampas exponenciales. */
  function curva(p, t, pts) {
    p.setValueAtTime(pts[0][1], t + pts[0][0]);
    for (let i = 1; i < pts.length; i++) p.exponentialRampToValueAtTime(pts[i][1], t + pts[i][0]);
  }

  /* ---------- Caché por contexto: ruido, ondas, cuerdas Karplus–Strong y respuesta de la sala ---------- */
  const CACHE = new WeakMap();
  function cache(ctx) {
    let c = CACHE.get(ctx);
    if (!c) {
      const sr = ctx.sampleRate, n = Math.floor(sr * 2), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), r = prng(9001);
      for (let i = 0; i < n; i++) d[i] = r() * 2 - 1;
      c = { ruido: b, ks: new Map(), ondas: {}, rev: null };
      CACHE.set(ctx, c);
    }
    return c;
  }
  const ONDAS = {
    flauta: [0, 1, 0.22, 0.07, 0.03, 0.012],
    organo: [0, 1, 0.55, 0.32, 0.28, 0.08, 0.14, 0, 0.1, 0, 0.04],
    ocarina: [0, 1, 0.08, 0.04],
    dron: [0, 1, 0.6, 0.42, 0.3, 0.2, 0.12, 0.07, 0.04],
    bajo: [0, 1, 0.55, 0.3, 0.18, 0.1, 0.05]      // armónicos 2–4 audibles en altavoces de móvil
  };
  function onda(ctx, k) {
    const c = cache(ctx);
    if (!c.ondas[k]) { const im = new Float32Array(ONDAS[k]), re = new Float32Array(im.length); c.ondas[k] = ctx.createPeriodicWave(re, im); }
    return c.ondas[k];
  }
  /* Timbres de cuerda pulsada: t60 = segundos hasta -60 dB, brillo de la excitación, posición de pulsación, s = filtro del lazo. */
  const LAUD = { n: "laud", dur: 1.1, t60: 1.0, brillo: 5, pos: 0.19, s: 0.5, tono: [10, 4, 0.45] };
  const LAUD_CORTO = { n: "laudc", dur: 0.6, t60: 0.5, brillo: 5.5, pos: 0.17, s: 0.5, tono: [10, 4, 0.3] };
  const ARPA = { n: "arpa", dur: 1.4, t60: 1.7, brillo: 7, pos: 0.13, s: 0.58, tono: [14, 5, 0.7] };
  const ARPA_EF = { n: "arpae", dur: 1.0, t60: 1.0, brillo: 9, pos: 0.1, s: 0.6, tono: [18, 6, 0.6] };
  const BAJO = { n: "bajo", dur: 0.9, t60: 0.85, brillo: 3.5, pos: 0.22, s: 0.5, tono: [10, 4, 0.35] };
  const BAJO_CORTO = { n: "bajoc", dur: 0.45, t60: 0.35, brillo: 4, pos: 0.2, s: 0.5, tono: [10, 4, 0.2] };
  function ksBuffer(ctx, f, tb) {
    const c = cache(ctx), clave = tb.n + "|" + f.toFixed(2);
    let b = c.ks.get(clave);
    if (b) { c.ks.delete(clave); c.ks.set(clave, b); return b; }   // LRU
    const sr = ctx.sampleRate, n = Math.floor(sr * tb.dur), out = new Float32Array(n);
    const P = sr / f;
    let L = Math.floor(P - (1 - tb.s)), d = P - (1 - tb.s) - L;
    if (d < 0.2) { L -= 1; d += 1; }
    const C = (1 - d) / (1 + d), gl = Math.pow(0.001, 1 / (f * tb.t60));
    const linea = new Float32Array(L), ex = new Float32Array(L), r = prng(Math.round(f * 100) + tb.n.length * 7919);
    /* Excitación: ruido con pasa-bajos de 2 polos relativo a la nota (brillo = nº de armónicos que suenan fuertes). */
    const ke = 1 - Math.exp(-2 * Math.PI * Math.min(f * tb.brillo, 11000) / sr);
    let lp = 0, lp2 = 0;
    for (let k = 0; k < 2; k++) for (let i = 0; i < L; i++) { lp += ke * ((r() * 2 - 1) - lp); lp2 += ke * (lp - lp2); ex[i] = lp2; }   // 2 vueltas: sin transitorio inicial
    const k = Math.max(1, Math.round(L * tb.pos));
    let media = 0;
    for (let i = 0; i < L; i++) { linea[i] = ex[i] - 0.9 * (i >= k ? ex[i - k] : 0); media += linea[i]; }
    media /= L;
    for (let i = 0; i < L; i++) linea[i] -= media;
    let p = 0, prev = 0, ax = 0, ay = 0, dcx = 0, dcy = 0, pico = 1e-9, ka = 1, l1 = 0, l2 = 0;
    for (let i = 0; i < n; i++) {
      const x = linea[p], v = gl * (tb.s * x + (1 - tb.s) * prev);
      prev = x;
      const y = C * v + ax - C * ay;
      ax = v; ay = y; linea[p] = y;
      p = p + 1 === L ? 0 : p + 1;
      let o = x - dcx + 0.995 * dcy; dcx = x; dcy = o;    // sin continua
      /* Apagado natural de la cuerda: pasa-bajos de 2 polos que se cierra de f·tono[0] a f·tono[1] en tono[2] s
         (sin él, las notas graves zumban demasiado brillantes durante mucho tiempo). */
      if (tb.tono) {
        if ((i & 31) === 0) {
          const u = Math.min(1, i / (sr * tb.tono[2])), fc = Math.min(9000, f * (tb.tono[0] * Math.pow(tb.tono[1] / tb.tono[0], u)));
          ka = 1 - Math.exp(-2 * Math.PI * fc / sr);
        }
        l1 += ka * (o - l1); l2 += ka * (l1 - l2); o = l2;
      }
      out[i] = o;
      if (Math.abs(o) > pico) pico = Math.abs(o);
    }
    const ini = Math.floor(sr * 0.0025), fin = Math.floor(n * 0.3);
    for (let i = 0; i < n; i++) {
      let e = 1 / pico;
      if (i < ini) e *= i / ini;
      if (i > n - fin) e *= Math.pow((n - i) / fin, 2);
      out[i] *= e;
    }
    b = ctx.createBuffer(1, n, sr);
    b.getChannelData(0).set(out);
    if (c.ks.size > 72) c.ks.delete(c.ks.keys().next().value);   // ~12 MB como mucho
    c.ks.set(clave, b);
    return b;
  }
  /* Respuesta al impulso estéreo: reflexiones tempranas + cola de ruido que se oscurece al decaer. */
  function sala(ctx) {
    const c = cache(ctx);
    if (c.rev) return c.rev;
    const sr = ctx.sampleRate, n = Math.floor(sr * 2.3), b = ctx.createBuffer(2, n, sr), pre = Math.floor(sr * 0.016);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), r = prng(4242 + ch * 77);
      let lp = 0;
      for (let i = pre; i < n; i++) {
        const x = (i - pre) / (n - pre), a = 0.6 - 0.5 * x;
        lp += a * ((r() * 2 - 1) - lp);
        d[i] = lp * Math.exp(-x * 6.2) * (1 - x * x);
      }
      [[0.009, 0.5], [0.021, -0.38], [0.034, 0.3], [0.047, -0.22]].forEach(([dt, a], j) => {
        const i = pre + Math.floor(sr * (dt + (ch ? 0.0037 * (j + 1) : 0)));
        if (i < n) d[i] += a * 0.25;
      });
      let e = 0;
      for (let i = 0; i < n; i++) e += d[i] * d[i];
      const k = 1 / Math.sqrt(e);
      for (let i = 0; i < n; i++) d[i] *= k;
    }
    c.rev = b;
    return b;
  }

  /* ---------- Cadena maestra (una por contexto) ----------
     bus música ─┐
     bus efectos ┼─ entrada ─ HPF 45 Hz ─ estante grave -4 dB ─ presencia +1.5 dB (1.8 kHz) ─ estante agudo -1.5 dB (8.5 kHz)
     envío ─ HPF 260 ─ convolución ┘          ─ compresor suave ─ ganancia ─ limitador ─ saturación suave (techo -1 dBFS) ─ altavoz */
  const MAESTROS = new WeakMap();
  function maestroDe(ctx) {
    let M = MAESTROS.get(ctx);
    if (M) return M;
    const bq = (tipo, f, q, g) => { const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; if (q !== undefined) x.Q.value = q; if (g !== undefined) x.gain.value = g; return x; };
    const entrada = ctx.createGain(), musica = ctx.createGain(), efectos = ctx.createGain(), envio = ctx.createGain();
    musica.gain.value = 1; efectos.gain.value = 2.4; entrada.gain.value = 1; envio.gain.value = 1;
    /* Los efectos pasan por un recortador suave propio (-5 dBFS): sus chasquidos de 1–2 ms no hacen bombear al limitador. */
    const recorte = ctx.createWaveShaper(), cr = new Float32Array(1024), PICO_EF = 0.56;
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; cr[i] = (PICO_EF * Math.tanh((2 * x) / PICO_EF)) / 2; }
    recorte.curve = cr; recorte.oversample = "2x";
    const efPre = ctx.createGain(), efPost = ctx.createGain();
    efPre.gain.value = 0.5; efPost.gain.value = 2;
    musica.connect(entrada); efectos.connect(efPre); efPre.connect(recorte); recorte.connect(efPost); efPost.connect(entrada);
    const hpR = bq("highpass", 260, 0.6), conv = ctx.createConvolver(), ret = ctx.createGain();
    conv.normalize = false; conv.buffer = sala(ctx); ret.gain.value = 0.55;
    envio.connect(hpR); hpR.connect(conv); conv.connect(ret); ret.connect(entrada);
    const hp = bq("highpass", 45, 0.7), grave = bq("lowshelf", 120, undefined, -4), medio = bq("peaking", 1800, 0.8, 1.5), agudo = bq("highshelf", 8500, undefined, -1.5);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24; comp.knee.value = 12; comp.ratio.value = 2; comp.attack.value = 0.012; comp.release.value = 0.3;
    const empuje = ctx.createGain(); empuje.gain.value = 1.6;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 1; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.09;
    /* Saturación tanh: lineal por debajo de -8 dB, nunca supera -1 dBFS. La entrada se escala ×0.5 para cubrir ±2. */
    const pre = ctx.createGain(), sat = ctx.createWaveShaper(), TECHO = 0.89, N = 2048, cur = new Float32Array(N);
    pre.gain.value = 0.5;
    for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; cur[i] = TECHO * Math.tanh((2 * x) / TECHO); }
    sat.curve = cur; sat.oversample = "2x";
    if (RAIZ.SONIDO_MED_CRUDO) entrada.connect(ctx.destination); else
    entrada.connect(hp); hp.connect(grave); grave.connect(medio); medio.connect(agudo); agudo.connect(comp);
    comp.connect(empuje); empuje.connect(lim); lim.connect(pre); pre.connect(sat); sat.connect(ctx.destination);
    M = { entrada, musica, efectos, envio, comp, lim, musicas: new Set(), vivos: [], desbloqueado: false };
    MAESTROS.set(ctx, M);
    return M;
  }
  function maestro(ctx) { return maestroDe(ctx).entrada; }
  function bus(ctx, k) { const M = maestroDe(ctx); return k === "efectos" ? M.efectos : M.musica; }
  function volumen(ctx, k, v) { rampa(bus(ctx, k).gain, ctx.currentTime, Math.max(0, Math.min(1.5, +v || 0)), 0.08); }
  /* Baja la música un momento para que se oiga un efecto grande. */
  function agachar(ctx, cuanto, dur) {
    const M = maestroDe(ctx), t = ctx.currentTime;
    M.musicas.forEach(m => m._agachar(t, cuanto, dur));
  }

  /* ---------- Desbloqueo de audio en móviles ---------- */
  let audioMudo = null;
  function wavMudo() {
    const sr = 8000, n = 2000, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  }
  const esIOS = () => typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  function desbloquear(ctx) {
    if (!ctx || ctx.state === "closed") return;
    try {   // Safari 16.4+/17: categoría "playback" → suena aunque el interruptor de silencio esté activado
      if (typeof navigator !== "undefined" && navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback";
    } catch (e) {}
    if (ctx.state !== "running") { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
    const M = maestroDe(ctx);
    if (!M.desbloqueado) {
      M.desbloqueado = true;
      try {
        const s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); soltar(s);
      } catch (e) {}
      /* iOS antiguo sin audioSession: un <audio> mudo en bucle pasa la página a "reproducción" e ignora el interruptor. */
      if (esIOS() && !(navigator.audioSession) && typeof Audio !== "undefined" && !audioMudo) {
        try {
          audioMudo = new Audio(wavMudo());
          audioMudo.loop = true; audioMudo.setAttribute("playsinline", ""); audioMudo.preload = "auto";
        } catch (e) { audioMudo = null; }
      }
    }
    if (audioMudo && audioMudo.paused && (typeof document === "undefined" || !document.hidden)) { try { const p = audioMudo.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  }
  let autoInstalado = false;
  function autoDesbloqueo(obtener) {
    if (autoInstalado || typeof document === "undefined") return;
    autoInstalado = true;
    const al = () => { let c = null; try { c = obtener(); } catch (e) {} if (c) desbloquear(c); };
    ["touchend", "pointerup", "click", "keydown"].forEach(ev => document.addEventListener(ev, al, { capture: true, passive: true }));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { if (audioMudo) try { audioMudo.pause(); } catch (e) {} return; }
      al();
    });
  }

  /* ---------- Piezas básicas (devuelven el nº de fuentes que suenan) ---------- */
  function ruido(ctx, dest, t, o) {
    const s = ctx.createBufferSource();
    s.buffer = cache(ctx).ruido; s.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = o.tipo || "bandpass"; fl.Q.value = o.q === undefined ? 1 : o.q;
    if (o.fs) curva(fl.frequency, t, o.fs);
    else { fl.frequency.setValueAtTime(o.f, t); if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + (o.tf || o.dur)); }
    const g = ctx.createGain();
    if (o.rel) sostenida(g.gain, t, o.a || 0.002, o.v, o.dur, o.rel); else envolvente(g.gain, t, o.a || 0.002, o.v, o.dur);
    s.connect(fl); fl.connect(g); conectar(g, dest);
    s.start(t, (o.off === undefined ? hash(Math.round(t * 997), 3) : o.off) * 1.8);
    s.stop(t + o.dur + 0.02);
    soltar(s, fl, g);
    return 1;
  }
  function osc(ctx, dest, t, o) {
    const s = ctx.createOscillator();
    if (o.onda) s.setPeriodicWave(onda(ctx, o.onda)); else s.type = o.tipo || "sine";
    if (o.fs) curva(s.frequency, t, o.fs);
    else { s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.tf || o.dur)); }
    if (o.det) s.detune.value = o.det;
    const g = ctx.createGain();
    if (o.rel) sostenida(g.gain, t, o.a || 0.005, o.v, o.dur, o.rel); else envolvente(g.gain, t, o.a || 0.002, o.v, o.dur);
    let ult = s;
    const nodos = [g];
    if (o.lp) {
      const fl = ctx.createBiquadFilter();
      fl.type = o.lp.tipo || "lowpass"; fl.Q.value = o.lp.q || 0.7;
      if (o.lp.fs) curva(fl.frequency, t, o.lp.fs); else fl.frequency.value = o.lp.f;
      s.connect(fl); ult = fl; nodos.push(fl);
    }
    ult.connect(g); conectar(g, dest);
    s.start(t); s.stop(t + o.dur + 0.02);
    soltar(s, ...nodos);
    return 1;
  }
  /* Presupuesto de cuerdas nuevas por llamada de la música: al cambiar de pista no se calculan 30 búferes de golpe
     (tirón de 20–30 ms). Mientras tanto suena un punteo sencillo con oscilador. */
  function ksListo(ctx, f, tb) { return cache(ctx).ks.has(tb.n + "|" + f.toFixed(2)); }
  function punteo(ctx, dest, t, f, v, dur) {
    return osc(ctx, dest, t, { tipo: "triangle", f, dur: Math.max(0.12, dur), v: v * 0.6, a: 0.003, lp: { fs: [[0, Math.min(f * 8, 9000)], [Math.max(0.1, dur * 0.6), f * 2]], q: 0.5 } });
  }
  function cuerda(ctx, dest, t, f, v, tb, dur, presupuesto) {
    if (presupuesto && !ksListo(ctx, f, tb)) {
      if (presupuesto.n <= 0) return punteo(ctx, dest, t, f, v, Math.min(dur || tb.dur, tb.dur));
      presupuesto.n--;
    }
    const b = ksBuffer(ctx, f, tb), s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b;
    dur = Math.max(0.1, Math.min(dur || b.duration, b.duration));
    g.gain.setValueAtTime(v, t);
    if (dur < b.duration - 0.01) { g.gain.setValueAtTime(v, t + dur - 0.07); g.gain.linearRampToValueAtTime(0, t + dur); }
    s.connect(g); conectar(g, dest);
    s.start(t); s.stop(t + dur + 0.01);
    soltar(s, g);
    return 1;
  }
  /* Parciales senoidales (campanas, metal, monedas). det > 0 añade una copia desafinada que bate. */
  function parciales(ctx, dest, t, f, rat, amp, dec, v, det, at) {
    let n = 0;
    for (let i = 0; i < rat.length; i++) {
      const fi = f * rat[i];
      if (fi > ctx.sampleRate * 0.45) continue;
      n += osc(ctx, dest, t, { f: fi, dur: dec[i], v: v * amp[i], a: at || 0.0015 });
      if (det && i < 4) n += osc(ctx, dest, t, { f: fi * (1 + det), dur: dec[i] * 0.9, v: v * amp[i] * 0.6, a: at || 0.0015 });
    }
    return n;
  }
  /* Metal (trompa/cuerno): dos sierras desafinadas con filtro que se abre al soplar y se cierra al sostener. */
  function trompa(ctx, dest, t, f, dur, v) {
    dur = Math.max(dur, 0.1);
    const lp = { q: 1.1, fs: [[0, f * 1.2], [0.06, Math.min(f * 5, 4200)], [Math.max(0.08, dur * 0.7), Math.min(f * 2.6, 2600)]] };
    const fs = [[0, f * 0.97], [0.045, f]], rel = Math.min(0.14, dur * 0.4);
    osc(ctx, dest, t, { tipo: "sawtooth", fs, dur, v, a: 0.03, rel, lp });
    osc(ctx, dest, t, { tipo: "sawtooth", fs: fs.map(([a, b]) => [a, b * 1.004]), dur, v: v * 0.7, a: 0.035, rel, lp });
    return 2;
  }
  /* Cuerdas frotadas: pares de sierras desafinadas por un único pasa-bajos, ataque lento. */
  function cuerdas(ctx, dest, t, ms, v, dur, o = {}) {
    const at = o.a || 0.35, rel = o.rel || 0.5, corte = o.corte || 1900, total = dur + rel;
    const fl = ctx.createBiquadFilter(), g = ctx.createGain();
    fl.type = "lowpass"; fl.Q.value = 0.5;
    fl.frequency.setValueAtTime(corte * 0.45, t); fl.frequency.linearRampToValueAtTime(corte, t + at + 0.15);
    sostenida(g.gain, t, at, v / Math.sqrt(ms.length), total, rel);
    fl.connect(g); conectar(g, dest);
    let ult = null;
    ms.forEach((m, i) => [-8, 8].forEach(det => {
      const s = ctx.createOscillator();
      s.type = "sawtooth"; s.frequency.value = hz(m); s.detune.value = det + (i % 2 ? 2 : -2);
      s.connect(fl); s.start(t); s.stop(t + total + 0.03);
      if (ult) soltar(s); ult = s;
    }));
    if (ult) soltar(ult, fl, g);
    return ms.length * 2;
  }
  /* Tambor de marco / bombo: cuerpo con caída de tono + armónico (audible en móvil) + golpe de piel. */
  function marco(ctx, dest, t, f, v, dec) {
    osc(ctx, dest, t, { f: f * 1.7, f2: f, tf: 0.035, dur: dec, v: v * 0.8, a: 0.0015 });
    osc(ctx, dest, t, { tipo: "triangle", f: f * 2.6, f2: f * 2.05, tf: 0.03, dur: dec * 0.5, v: v * 0.45, a: 0.001 });
    ruido(ctx, dest, t, { dur: 0.045, v: v * 0.35, tipo: "bandpass", f: 1100, f2: 480, q: 0.9 });
    return 3;
  }
  function bombo(ctx, dest, t, f, v, dec) { return marco(ctx, dest, t, f, v, dec); }
  function tabor(ctx, dest, t, v) {
    ruido(ctx, dest, t, { dur: 0.13, v, tipo: "bandpass", f: 1900, q: 0.8 });
    osc(ctx, dest, t, { tipo: "triangle", f: 250, f2: 165, tf: 0.05, dur: 0.09, v: v * 0.8 });
    return 2;
  }
  function campana(ctx, dest, t, f, v, dur) {
    return parciales(ctx, dest, t, f, [0.5, 1, 1.19, 1.5, 2, 2.51, 3.01],
      [0.35, 1, 0.45, 0.3, 0.55, 0.2, 0.12], [dur, dur * 0.85, dur * 0.6, dur * 0.5, dur * 0.45, dur * 0.3, dur * 0.22], v);
  }
  /* Carillón (glockenspiel): pocas parciales, brillo limpio. */
  function campanita(ctx, dest, t, f, v, dur) {
    return parciales(ctx, dest, t, f, [1, 2.76, 5.4], [1, 0.22, 0.06], [dur, dur * 0.35, dur * 0.15], v, 0, 0.001);
  }
  function moneda(ctx, dest, t, esc, v) {
    ruido(ctx, dest, t, { dur: 0.012, v: v * 0.5, tipo: "bandpass", f: 6500, q: 1.5 });
    return 1 + parciales(ctx, dest, t, 2650 * esc, [1, 1.49, 2.03, 2.62], [1, 0.7, 0.5, 0.3], [0.28, 0.2, 0.13, 0.09], v);
  }
  function voz(ctx, dest, t, o) {
    const s = ctx.createOscillator(), g = ctx.createGain(), sal = ctx.createGain();
    s.type = "sawtooth";
    curva(s.frequency, t, o.fs);
    envolvente(g.gain, t, o.a || 0.04, o.v, o.dur);
    s.connect(g);
    const nodos = [g, sal];
    o.formantes.forEach(([f, q, a]) => {
      const fl = ctx.createBiquadFilter(), ga = ctx.createGain();
      fl.type = "bandpass"; fl.frequency.value = f; fl.Q.value = q; ga.gain.value = a;
      g.connect(fl); fl.connect(ga); ga.connect(sal); nodos.push(fl, ga);
    });
    conectar(sal, dest);
    s.start(t); s.stop(t + o.dur + 0.02);
    soltar(s, ...nodos);
    return 1;
  }

  /* ---------- Efectos ---------- */
  const EFECTOS = {
    dado(ctx, d, t) {
      [0, 0.04 + azar() * 0.012, 0.078 + azar() * 0.018].forEach((dt, i) => {
        const v = [1, 0.62, 0.36][i], f = 650 + azar() * 380;
        ruido(ctx, d, t + dt, { dur: 0.028, v: 0.55 * v, tipo: "bandpass", f: 1900 + azar() * 1200, q: 2.5 });
        osc(ctx, d, t + dt, { tipo: "triangle", f, dur: 0.05, v: 0.32 * v });
        osc(ctx, d, t + dt, { f: f * 2.35, dur: 0.03, v: 0.12 * v });
      });
      ruido(ctx, d, t, { dur: 0.06, v: 0.18, tipo: "bandpass", f: 420, q: 1.2 });   // cuerpo de la mesa
    },
    golpe(ctx, d, t) {
      ruido(ctx, d, t, { dur: 0.08, a: 0.055, v: 0.14, tipo: "bandpass", f: 900, f2: 3500, q: 1.2 });
      const ti = t + 0.06;
      osc(ctx, d, ti, { f: 150, f2: 55, tf: 0.12, dur: 0.2, v: 0.55 });
      osc(ctx, d, ti, { tipo: "triangle", f: 300, f2: 130, tf: 0.07, dur: 0.12, v: 0.35 });   // cuerpo audible en móvil
      ruido(ctx, d, ti, { dur: 0.13, v: 0.5, tipo: "lowpass", f: 1400, f2: 300, q: 0.7 });
      ruido(ctx, d, ti, { dur: 0.035, v: 0.4, tipo: "bandpass", f: 3200, q: 1 });
      parciales(ctx, d, ti, 1250, [1, 1.62, 2.33, 3.1], [1, 0.6, 0.4, 0.25], [0.3, 0.22, 0.15, 0.1], 0.08, 0.004);
    },
    herido(ctx, d, t) {
      osc(ctx, d, t, { f: 110, f2: 42, tf: 0.15, dur: 0.24, v: 0.55 });
      osc(ctx, d, t, { tipo: "triangle", f: 240, f2: 110, tf: 0.1, dur: 0.14, v: 0.3 });
      ruido(ctx, d, t, { dur: 0.16, v: 0.5, tipo: "lowpass", f: 700, f2: 160, q: 0.7 });
      voz(ctx, d, t + 0.05, { fs: [[0, 128], [0.07, 138], [0.42, 88]], dur: 0.46, a: 0.05, v: 0.55,
        formantes: [[450, 7, 1], [820, 8, 0.6], [2600, 10, 0.12]] });
    },
    magia(ctx, d, t) {
      ruido(ctx, d, t, { dur: 0.7, a: 0.18, v: 0.2, tipo: "bandpass", f: 600, f2: 5200, tf: 0.55, q: 4 });
      const trem = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      trem.gain.value = 0.6; lfo.frequency.value = 17; lg.gain.value = 0.4;
      lfo.connect(lg); lg.connect(trem.gain); trem.connect(d);
      lfo.start(t); lfo.stop(t + 0.9); soltar(lfo, lg, trem);
      [660, 990, 1320].forEach((f, i) => osc(ctx, trem, t + i * 0.03, { tipo: i ? "sine" : "triangle", f, f2: f * 1.5, tf: 0.5, dur: 0.75, a: 0.12, v: 0.12 }));
      for (let i = 0; i < 6; i++) osc(ctx, d, t + 0.08 + i * 0.085, { f: 2600 + azar() * 3400, dur: 0.14, v: 0.06, a: 0.006 });
    },
    cura(ctx, d, t) {
      [72, 76, 79, 84].forEach((m, i) => parciales(ctx, d, t + i * 0.09, hz(m), [1, 2, 3, 2.76], [1, 0.3, 0.1, 0.08], [0.95, 0.6, 0.35, 0.3], 0.16, 0, 0.005));
      osc(ctx, d, t, { f: hz(60), dur: 1.25, a: 0.3, v: 0.08 });
      osc(ctx, d, t, { f: hz(67), dur: 1.2, a: 0.35, v: 0.06 });
    },
    fallo(ctx, d, t) {
      ruido(ctx, d, t, { dur: 0.34, a: 0.12, v: 0.4, tipo: "bandpass", fs: [[0, 350], [0.12, 1800], [0.32, 650]], q: 2.2 });
      ruido(ctx, d, t, { dur: 0.3, a: 0.11, v: 0.12, tipo: "bandpass", fs: [[0, 1100], [0.12, 2600], [0.28, 1400]], q: 9 });
      osc(ctx, d, t + 0.05, { tipo: "triangle", f: hz(62), f2: hz(55), tf: 0.3, dur: 0.32, v: 0.12, a: 0.02 });
    },
    victoria(ctx, d, t) {
      [[0, 67, 0.11, 0.3], [0.13, 67, 0.08, 0.24], [0.22, 72, 0.11, 0.28], [0.35, 76, 0.11, 0.28], [0.5, 79, 0.72, 0.32], [0.5, 72, 0.72, 0.2]]
        .forEach(([dt, m, du, v]) => trompa(ctx, d, t + dt, hz(m), du, v));
      [48, 55, 60, 64, 67].forEach((m, i) => cuerda(ctx, d, t + 0.5 + i * 0.016, hz(m), 0.2, LAUD, 0.9));
      marco(ctx, d, t, 90, 0.35, 0.25); marco(ctx, d, t + 0.5, 80, 0.45, 0.4);
    },
    nivel(ctx, d, t) {
      [60, 64, 67, 72, 76, 79, 84, 88].forEach((m, i) => cuerda(ctx, d, t + i * 0.05, hz(m), 0.32, ARPA_EF, 1.0));
      osc(ctx, d, t + 0.35, { f: hz(96), dur: 0.7, a: 0.05, v: 0.04 });
    },
    botin(ctx, d, t) {
      let tt = t;
      for (let i = 0; i < 7; i++) { moneda(ctx, d, tt, 0.9 + azar() * 0.3, 0.12 * (1 - i * 0.09)); tt += 0.045 + azar() * 0.05; }
    },
    derrota(ctx, d, t) {
      [45, 57, 60, 64].forEach((m, i) => osc(ctx, d, t + 0.04 * i, { tipo: "sawtooth", f: hz(m), det: (i - 1.5) * 4, dur: 1.4, a: 0.12, v: 0.1,
        lp: { fs: [[0, 1400], [1.3, 380]], q: 0.8 } }));
      [69, 64, 60, 57].forEach((m, i) => cuerda(ctx, d, t + i * 0.13, hz(m), 0.22, LAUD, 1.0));
    },
    perfecto(ctx, d, t) {
      campana(ctx, d, t, hz(84), 0.13, 1.3);
      ruido(ctx, d, t, { dur: 0.45, a: 0.08, v: 0.08, tipo: "highpass", f: 5000, f2: 9000, q: 0.7 });
      for (let i = 0; i < 5; i++) osc(ctx, d, t + 0.05 + i * 0.06, { f: 3500 + azar() * 3500, dur: 0.12, v: 0.045, a: 0.005 });
    },
    bien(ctx, d, t) {
      tabor(ctx, d, t, 0.6);
      ruido(ctx, d, t, { dur: 0.05, v: 0.18, tipo: "highpass", f: 5000, q: 0.7 });
      osc(ctx, d, t, { tipo: "triangle", f: hz(79), dur: 0.16, v: 0.12 });
    },
    clic(ctx, d, t) {
      ruido(ctx, d, t, { dur: 0.06, a: 0.02, v: 0.3, tipo: "bandpass", f: 2400, f2: 4800, q: 0.9 });
      ruido(ctx, d, t + 0.035, { dur: 0.03, v: 0.25, tipo: "highpass", f: 3200, q: 0.7 });
      ruido(ctx, d, t + 0.005, { dur: 0.09, a: 0.035, v: 0.14, tipo: "lowpass", f: 1300, q: 0.5 });
    },
    bloqueo(ctx, d, t) {
      osc(ctx, d, t, { f: 190, f2: 70, tf: 0.08, dur: 0.16, v: 0.5 });
      ruido(ctx, d, t, { dur: 0.05, v: 0.4, tipo: "bandpass", f: 2600, q: 0.8 });
      parciales(ctx, d, t, 620, [1, 1.47, 2.09, 2.56, 3.37, 4.18], [1, 0.8, 0.6, 0.5, 0.35, 0.25], [0.5, 0.42, 0.33, 0.26, 0.2, 0.15], 0.1, 0.005);
    },
    pasos(ctx, d, t) {
      [0, 0.3, 0.6].forEach((dt, i) => {
        const tt = t + dt, v = [0.9, 1, 0.85][i];
        ruido(ctx, d, tt, { dur: 0.09, v: 0.5 * v, tipo: "lowpass", f: 750, f2: 250, q: 0.8 });
        osc(ctx, d, tt, { f: 160, f2: 80, dur: 0.07, v: 0.35 * v });
        ruido(ctx, d, tt + 0.012, { dur: 0.06, a: 0.005, v: 0.14 * v, tipo: "bandpass", f: 2200 + azar() * 600, q: 1.5 });
        ruido(ctx, d, tt + 0.055, { dur: 0.05, v: 0.3 * v, tipo: "bandpass", f: 450, q: 1 });
      });
    },
    fuego(ctx, d, t) {
      ruido(ctx, d, t, { dur: 1.05, a: 0.2, v: 0.45, tipo: "lowpass", fs: [[0, 250], [0.25, 2600], [1.0, 450]], q: 1.2 });
      ruido(ctx, d, t, { dur: 1.0, a: 0.25, v: 0.3, tipo: "bandpass", f: 260, q: 0.8 });
      for (let i = 0; i < 10; i++) ruido(ctx, d, t + 0.05 + azar() * 0.85, { dur: 0.014, v: 0.12 + azar() * 0.16, tipo: "highpass", f: 3000, q: 0.7 });
    },
    hielo(ctx, d, t) {
      let tt = t;
      for (let i = 0; i < 9; i++) {
        ruido(ctx, d, tt, { dur: 0.016, v: 0.3, tipo: "highpass", f: 4500, q: 0.7 });
        if (i % 3 === 0) parciales(ctx, d, tt, 2900 + azar() * 1800, [1, 1.52, 2.17], [1, 0.6, 0.35], [0.16, 0.11, 0.08], 0.07);
        tt += 0.09 - i * 0.008;
      }
      ruido(ctx, d, t, { dur: 0.45, a: 0.03, v: 0.12, tipo: "bandpass", f: 1800, q: 3 });
      parciales(ctx, d, t + 0.38, 2093, [1, 1.51, 2.2, 2.95], [1, 0.6, 0.4, 0.25], [0.75, 0.55, 0.4, 0.3], 0.07);
    },
    critico(ctx, d, t) {
      osc(ctx, d, t, { f: 120, f2: 38, tf: 0.25, dur: 0.42, v: 0.6 });
      osc(ctx, d, t, { tipo: "triangle", f: 260, f2: 90, tf: 0.12, dur: 0.2, v: 0.35 });
      ruido(ctx, d, t, { dur: 0.08, v: 0.5, tipo: "bandpass", f: 1800, q: 0.7 });
      ruido(ctx, d, t, { dur: 0.22, v: 0.35, tipo: "lowpass", f: 900, f2: 200, q: 0.7 });
      parciales(ctx, d, t, 330, [1, 1.34, 1.87, 2.41, 2.93, 3.6, 4.4], [1, 0.8, 0.7, 0.55, 0.45, 0.3, 0.2],
        [1.35, 1.15, 0.95, 0.75, 0.6, 0.45, 0.35], 0.09, 0.004);
    },
    moneda(ctx, d, t) {
      const e = 0.95 + azar() * 0.1;
      moneda(ctx, d, t, e, 0.15); moneda(ctx, d, t + 0.11, e, 0.07); moneda(ctx, d, t + 0.17, e, 0.035);
    },
    puerta(ctx, d, t) {
      const s = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), sal = ctx.createGain();
      s.type = "sawtooth";
      curva(s.frequency, t, [[0, 36], [0.3, 56], [0.6, 44], [0.95, 64]]);
      lfo.frequency.value = 7.3; lg.gain.value = 9; lfo.connect(lg); lg.connect(s.frequency);
      sostenida(g.gain, t, 0.08, 1, 1.0, 0.12);
      const lpf = ctx.createBiquadFilter();
      lpf.type = "lowpass"; lpf.frequency.value = 3200; lpf.Q.value = 0.5;
      s.connect(lpf); lpf.connect(g);
      const nodos = [lg, lpf, g, sal];
      [[520, 6, 0.9], [1250, 8, 0.55], [2600, 10, 0.25]].forEach(([f, q, a]) => {
        const fl = ctx.createBiquadFilter(), ga = ctx.createGain();
        fl.type = "bandpass"; fl.frequency.value = f; fl.Q.value = q; ga.gain.value = a;
        g.connect(fl); fl.connect(ga); ga.connect(sal); nodos.push(fl, ga);
      });
      sal.gain.value = 0.9; sal.connect(d);
      s.start(t); s.stop(t + 1.03); lfo.start(t); lfo.stop(t + 1.03); soltar(s, ...nodos); soltar(lfo);
      marco(ctx, d, t + 1.0, 70, 0.5, 0.25);
      ruido(ctx, d, t + 1.0, { dur: 0.16, v: 0.4, tipo: "lowpass", f: 450, q: 0.7 });
    },
    /* --- nuevos --- */
    seleccion(ctx, d, t) {
      osc(ctx, d, t, { tipo: "triangle", f: hz(84), dur: 0.07, v: 0.32 });
      osc(ctx, d, t + 0.045, { tipo: "triangle", f: hz(91), dur: 0.12, v: 0.28 });
      osc(ctx, d, t + 0.045, { f: hz(103), dur: 0.06, v: 0.05 });
      ruido(ctx, d, t, { dur: 0.015, v: 0.08, tipo: "highpass", f: 6000, q: 0.7 });
    },
    zoom(ctx, d, t) {
      ruido(ctx, d, t, { dur: 0.58, a: 0.4, rel: 0.14, v: 0.42, tipo: "bandpass", fs: [[0, 260], [0.42, 2600], [0.58, 1300]], q: 1.4 });
      ruido(ctx, d, t + 0.1, { dur: 0.48, a: 0.33, rel: 0.12, v: 0.14, tipo: "highpass", fs: [[0, 2500], [0.38, 7500], [0.48, 5000]], q: 0.7 });
      osc(ctx, d, t, { tipo: "triangle", f: 110, f2: 330, tf: 0.45, dur: 0.5, a: 0.35, rel: 0.08, v: 0.18 });
      marco(ctx, d, t + 0.46, 70, 0.55, 0.4);
    },
    encuentro(ctx, d, t) {
      /* Remolino: pares de notas que bajan por semitonos, cada vez más rápido, y golpe orquestal en la menor. */
      const seq = [76, 75, 74, 73, 72, 71, 70, 69, 68, 67, 66, 65, 64, 63, 62, 61];
      let tt = t;
      seq.forEach((m, i) => {
        const f = hz(m + (i % 2 ? 0 : 12) - 12);
        osc(ctx, d, tt, { tipo: "sawtooth", f, dur: 0.085, v: 0.13, a: 0.003, lp: { f: Math.min(f * 4, 4000), q: 0.8 } });
        tt += 0.048 - i * 0.0012;
      });
      ruido(ctx, d, t, { dur: tt - t + 0.05, a: tt - t, rel: 0.04, v: 0.16, tipo: "bandpass", fs: [[0, 400], [tt - t, 4000]], q: 1.2 });
      const h = tt + 0.02;
      [57, 60, 64, 69].forEach((m, i) => trompa(ctx, d, h, hz(m), 0.85, 0.15 - i * 0.015));
      cuerdas(ctx, d, h, [45, 52, 57, 64, 72], 0.2, 0.7, { a: 0.01, rel: 0.4, corte: 3200 });
      marco(ctx, d, h, 55, 0.7, 0.7); marco(ctx, d, h, 110, 0.3, 0.3);
      ruido(ctx, d, h, { dur: 1.1, v: 0.12, tipo: "highpass", f: 4500, q: 0.5 });
    },
    compra(ctx, d, t) {
      ruido(ctx, d, t, { dur: 0.03, v: 0.45, tipo: "bandpass", f: 2300, q: 2 });           // teclas
      ruido(ctx, d, t + 0.06, { dur: 0.04, v: 0.4, tipo: "bandpass", f: 1500, q: 2 });     // cajón
      osc(ctx, d, t + 0.06, { tipo: "triangle", f: 220, f2: 110, dur: 0.08, v: 0.3 });
      parciales(ctx, d, t + 0.11, 2093, [1, 2, 2.76, 4.07], [1, 0.45, 0.3, 0.12], [0.9, 0.6, 0.4, 0.25], 0.15, 0.003);   // ¡cling!
      parciales(ctx, d, t + 0.17, 2637, [1, 2, 2.76, 4.07], [1, 0.45, 0.3, 0.12], [0.8, 0.5, 0.35, 0.2], 0.11, 0.003);
      for (let i = 0; i < 4; i++) moneda(ctx, d, t + 0.25 + i * 0.06 + azar() * 0.02, 0.9 + azar() * 0.3, 0.08 * (1 - i * 0.15));
    },
    subida(ctx, d, t) {
      [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => cuerda(ctx, d, t + i * 0.055, hz(m), 0.3, ARPA_EF, 0.9));
      const tt = t + 0.42;
      [[48, 0.13], [72, 0.2], [76, 0.16], [79, 0.16]].forEach(([m, v]) => trompa(ctx, d, tt, hz(m), 0.75, v));
      campanita(ctx, d, tt, hz(96), 0.1, 0.9); campanita(ctx, d, tt + 0.12, hz(91), 0.07, 0.7);
      ruido(ctx, d, tt, { dur: 0.6, a: 0.05, v: 0.05, tipo: "highpass", f: 7000, q: 0.5 });
      marco(ctx, d, tt, 85, 0.35, 0.3);
    }
  };
  /* Ganancia de cada efecto para que suenen parejos (calibrado midiendo el RMS de su tramo más fuerte). */
  const NIVEL = {
    dado: 1.54, golpe: 0.43, herido: 0.62, magia: 0.951, cura: 0.573, fallo: 1.82, victoria: 0.235, nivel: 0.775, botin: 0.991, derrota: 0.788, perfecto: 0.768, bien: 1.36, clic: 1.82, bloqueo: 0.68, pasos: 1.05, fuego: 0.775, hielo: 1.17, critico: 0.42, moneda: 0.929, puerta: 0.533,
    seleccion: 0.9, zoom: 0.52, encuentro: 0.32, compra: 0.63, subida: 0.43
  };
  /* Duración aproximada (para liberar el bus), envío a la reverberación y si baja la música. */
  const DUR = { victoria: 1.6, derrota: 1.7, cura: 1.4, puerta: 1.4, critico: 1.5, encuentro: 2.2, subida: 1.5, compra: 1.2, nivel: 1.4, hielo: 1.3, fuego: 1.2 };
  const ENVIO = { clic: 0.04, seleccion: 0.06, dado: 0.06, pasos: 0.05, zoom: 0.1, golpe: 0.1, herido: 0.08, critico: 0.12, magia: 0.3, cura: 0.3, nivel: 0.25, subida: 0.25, perfecto: 0.28, victoria: 0.22, encuentro: 0.2, derrota: 0.25 };
  const AGACHA = { encuentro: [0.35, 1.6], victoria: [0.45, 1.3], derrota: [0.45, 1.5], subida: [0.5, 1.2], nivel: [0.6, 1.0], critico: [0.65, 0.6] };
  const VOL_EFECTOS = 1, MAX_EFECTOS = 10;
  function efecto(nombre, ctx, destino) {
    const f = EFECTOS[nombre];
    if (!f || !ctx || ctx.state === "closed") return;
    const M = maestroDe(ctx), ahora = ctx.currentTime;
    M.vivos = M.vivos.filter(x => x > ahora);
    if (M.vivos.length >= MAX_EFECTOS && (nombre === "clic" || nombre === "seleccion" || nombre === "pasos" || nombre === "moneda" || nombre === "dado")) return;
    if (!destino || destino === ctx.destination) destino = M.efectos;
    const dur = DUR[nombre] || 1.1, d = ctx.createGain(), e = ctx.createGain();
    d.gain.value = (NIVEL[nombre] || 1) * VOL_EFECTOS;
    e.gain.value = ENVIO[nombre] === undefined ? 0.12 : ENVIO[nombre];
    d.connect(destino); d.connect(e); e.connect(M.envio);
    M.vivos.push(ahora + dur);
    f(ctx, d, ahora + 0.01);
    if (AGACHA[nombre]) agachar(ctx, AGACHA[nombre][0], AGACHA[nombre][1]);
    const fin = ctx.createConstantSource ? ctx.createConstantSource() : ctx.createOscillator();   // desconecta el bus del efecto al acabar
    const z = ctx.createGain(); z.gain.value = 0; fin.connect(z); z.connect(d);
    fin.start(ahora); fin.stop(ahora + dur + 0.1); soltar(fin, z, d, e);
  }

  /* ---------- Música: partituras escritas a mano ----------
     Cada pista: bpm (negras), compas (corcheas por compás), orden de secciones, y por sección:
       ac:  acordes por compás, separados por "|" (dos acordes en un compás = mitad y mitad)
       mel: melodía en corcheas, "|" entre compases. "-" alarga, "." silencio, "a4/b4" = dos semicorcheas.
     La rejilla interna va en semicorcheas. La contramelodía se deriva de los acordes (notas del acorde que se
     mueven poco, preferentemente una 3.ª o 6.ª por debajo de la melodía). */
  const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function nota(s) {
    const r = /^([a-g])(#|b)?(\d)$/.exec(s);
    if (!r) throw new Error("nota mal escrita: " + s);
    return 12 * (+r[3] + 1) + PC[r[1]] + (r[2] === "#" ? 1 : r[2] === "b" ? -1 : 0);
  }
  const CALIDAD = { "": [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7], "7": [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };
  const ACORDES = {};
  function acordeDe(s) {
    if (ACORDES[s]) return ACORDES[s];
    const r = /^([A-G])(#|b)?(.*)$/.exec(s);
    if (!r || !CALIDAD[r[3]]) throw new Error("acorde mal escrito: " + s);
    const raiz = (PC[r[1].toLowerCase()] + (r[2] === "#" ? 1 : r[2] === "b" ? -1 : 0) + 12) % 12;
    return (ACORDES[s] = { r: raiz, iv: CALIDAD[r[3]], pcs: CALIDAD[r[3]].map(i => (raiz + i) % 12), nombre: s });
  }
  /* Nota del acorde (grado i: 0 raíz, 1 tercera, 2 quinta, 3 séptima) en la octava más cercana por encima de lo. */
  function enAcorde(ac, i, lo) {
    const pc = (ac.r + ac.iv[i % ac.iv.length]) % 12;
    let m = lo + ((pc - lo) % 12 + 12) % 12;
    return m + 12 * Math.floor(i / ac.iv.length);
  }
  /* Disposición cerrada del acorde con la nota más grave ≥ lo (y sin pasar de hi). */
  function disposicion(ac, lo, hi, n) {
    const out = [];
    for (let i = 0; i < (n || ac.iv.length); i++) {
      let m = enAcorde(ac, i % ac.iv.length, lo);
      while (out.length && m <= out[out.length - 1]) m += 12;
      while (hi && m > hi) m -= 12;
      out.push(m);
    }
    return out.sort((a, b) => a - b);
  }
  function compilar(P) {
    if (P._c) return P._c;
    const SB = P.compas * 2, secs = {};
    P.orden.forEach(nombre => {
      if (secs[nombre]) return;
      const S = P[nombre], barrasAc = S.ac.split("|").map(x => x.trim().split(/\s+/).map(acordeDe)), nb = barrasAc.length;
      const acs = [];
      for (let b = 0; b < nb; b++) for (let s = 0; s < SB; s++) acs.push(barrasAc[b][Math.floor(s * barrasAc[b].length / SB)]);
      const rej = [];
      const barras = S.mel.split("|").map(b => b.trim().split(/\s+/));
      if (barras.length !== nb) throw new Error(`${nombre}: ${barras.length} compases de melodía y ${nb} de acordes`);
      barras.forEach((tk, bi) => {
        if (tk.length !== P.compas) throw new Error(`${nombre} compás ${bi + 1}: ${tk.length} corcheas`);
        tk.forEach(x => {
          const partes = x.includes("/") ? x.split("/") : [x, x === "." ? "." : "-"];
          partes.forEach(p => rej.push(p === "-" ? "-" : p === "." ? "." : nota(p)));
        });
      });
      const mel = new Array(rej.length).fill(null), suena = new Array(rej.length).fill(null);
      let cur = null;
      rej.forEach((g, i) => {
        if (typeof g === "number") { cur = { m: g, d: 1 }; mel[i] = cur; }
        else if (g === "-") { if (cur) cur.d++; }
        else cur = null;
        suena[i] = cur ? cur.m : null;
      });
      /* Contramelodía */
      const lo = P.contra[0], hi = P.contra[1], medio = SB / 2, con = new Array(rej.length).fill(null);
      let prev = Math.round((lo + hi) / 2);
      for (let i = 0; i < rej.length; i += medio) {
        const ac = acs[i], mm = suena[i] === null ? suena[Math.min(rej.length - 1, i + 2)] : suena[i];
        let mejor = prev, pm = 1e9;
        for (let x = lo; x <= hi; x++) {
          if (ac.pcs.indexOf(x % 12) < 0) continue;
          let p = Math.abs(x - prev);
          if (mm !== null) {
            const dv = mm - x, k = ((dv % 12) + 12) % 12;
            if (dv > 0 && (k === 3 || k === 4 || k === 8 || k === 9)) p -= 2.5;
            if (k === 0) p += 5;
            if (Math.abs(dv) < 3) p += 6;
          }
          for (let j = i; j < i + medio; j++) {   // ninguna 2.ª menor / 9.ª menor con la melodía mientras dura
            const q = suena[j];
            if (q === null) continue;
            const k = (((q - x) % 12) + 12) % 12;
            if (k === 1 || k === 11) { p += 8; break; }
          }
          if (x === prev) p += 1.2;   // que se mueva algo
          if (p < pm) { pm = p; mejor = x; }
        }
        con[i] = { m: mejor, d: medio };
        prev = mejor;
      }
      secs[nombre] = { nb, acs, mel, con };
    });
    return (P._c = secs);
  }

  /* Ayudas para los arreglos */
  const raizEn = (ac, lo) => enAcorde(ac, 0, lo);

  const PISTAS = {
    /* Taberna: giga irlandesa en 6/8, re mayor con giro mixolidio (do natural) en la segunda parte. */
    taberna: {
      bpm: 168, compas: 6, orden: ["A", "B"], contra: [57, 69], nivel: 1,
      A: { ac: "D | G | D | A | D | G | A | D",
        mel: "d5 - a4 f#4 a4 d5 | e5 - d5 b4 - g4 | f#4 - a4 d5 - f#5 | e5 - c#5 a4 - - | d5 - a4 f#4 a4 d5 | g5 - f#5 e5 d5 b4 | a4 - b4 c#5 - e5 | d5 - a4 d5 - ." },
      B: { ac: "D | C | D | G | D | C | A | D",
        mel: "f#5 - e5 d5 - a4 | e5 - d5 c5 - g4 | f#5 - e5 d5 - f#5 | g5 - d5 b4 - d5 | a5 - f#5 d5 - f#5 | g5 - e5 c5 - e5 | e5 - d5 c#5 - a4 | d5 - - - . ." },
      toca(m, e) {
        const { t, s, ac, paso } = e, v = e.vuelta % 2;
        if (e.mel) {
          if (v === 0) m.laud(t, e.mel.m, 0.4, e.mel.d + 0.35, { prio: 2 });
          else { m.flauta(t, e.mel.m, 0.14, e.mel.d, { prio: 2 }); m.laud(t, e.mel.m - 12, 0.16, e.mel.d + 0.2, { pan: "L" }); }
        }
        if (e.con && v === 1) m.arpa(t, e.con.m, 0.13, e.con.d * 1 + 0.3, { pan: "R" });
        const r = raizEn(ac, 38);
        if (s === 0) m.bajo(t, r, 0.42, paso * 6);
        if (s === 6) m.bajo(t, r + 7, 0.34, paso * 6);
        if (s === 2 || s === 4 || s === 8 || s === 10) m.rasgueo(t, disposicion(ac, 55, 69), s % 6 === 2 ? 0.12 : 0.09, paso * 2.4, { pan: "L" });
        if (s === 0) m.marco(t, 95, 0.5, 0.3); else if (s === 6) m.marco(t, 100, 0.34, 0.25);
        else if ((s === 4 || s === 10) && v) m.marco(t, 120, 0.12, 0.12);
        if (e.fin && e.sec === "B" && s >= 6 && s % 2 === 0) m.marco(t, 120, 0.2, 0.12);
        if (s % 2 === 0) m.pandereta(t, s % 6 === 0 ? 0.18 : 0.09);
      }
    },
    /* Bosque: vals pastoral en sol mayor, flauta y arpa, cuerdas suaves en la repetición. */
    0: {
      bpm: 92, compas: 6, orden: ["A", "B"], contra: [62, 74], nivel: 1,
      A: { ac: "G | Em | C | D | G | Bm | C | D",
        mel: "d5 - - - b4 c5 | e5 - b4 - g4 - | c5 - - - e5 d5 | a4 - - - f#4 a4 | b4 - - - g4 b4 | d5 - - - b4 f#4 | e4 - g4 - c5 - | a4 - - - - -" },
      B: { ac: "Em | C | G | D | C | D | G D | G",
        mel: "g4 - b4 - e5 - | e5 - d5 - c5 - | b4 - d5 - g5 - | f#5 - - - e5 d5 | e5 - - - c5 e5 | d5 - - - a4 c5 | b4 - - - a4 - | g4 - - - - ." },
      toca(m, e) {
        const { t, s, ac, paso } = e, v = e.vuelta % 2;
        if (e.mel) m.flauta(t, e.mel.m, 0.24, e.mel.d, { prio: 2 });
        if (e.mel && v) m.arpa(t, e.mel.m - 12, 0.1, 1.0, { pan: "R" });
        if (s % 2 === 0) { const ns = disposicion(ac, 50, 76, 4), pat = [0, 1, 2, 3, 2, 1]; m.arpa(t, ns[pat[s / 2]], 0.13, 1.3, { pan: "L" }); }
        if (s === 0) m.bajo(t, raizEn(ac, 40), 0.3, paso * 12, { tb: ARPA });
        if (v && e.nuevo) m.cuerdas(t, disposicion(ac, 55, 67), 0.05, e.durAc - 0.1, { pan: "R", a: 0.6 });
        if (v && e.con && s % 6 === 0) m.flauta(t, e.con.m, 0.09, e.con.d - 0.05, { pan: "R", onda: "ocarina" });
        if (s === 6 && hash(e.n, 5) < 0.18) m.pajaro(t, 0.04);
        if (v && s % 4 === 2) m.pandereta(t, 0.025);
      }
    },
    /* Mazmorra: la menor con mi mayor (armónica) y napolitano (si bemol); pedal grave, gotas, arpa lejana. */
    1: {
      bpm: 66, compas: 8, orden: ["A", "B"], contra: [57, 69], nivel: 1,
      A: { ac: "Am | Am | F | E | Am | Dm | E | E",
        mel: "a4 - - - c5 - b4 - | a4 - - - - - . . | f4 - a4 - c5 - - - | b4 - - - g#4 - - - | c5 - - - e5 - d5 - | f5 - - - e5 - d5 - | e5 - - - d5 - b4 - | g#4 - - - - - . ." },
      B: { ac: "F | G | Am | Am | Dm | Bb | E | Am",
        mel: "a4 - - - c5 - f5 - | g5 - - - f5 - d5 - | e5 - - - - - c5 - | a4 - - - - - . . | d5 - - - f4 - a4 - | d5 - - - bb4 - - - | g#4 - - - b4 - d5 - | a4 - - - - - - ." },
      toca(m, e) {
        const { t, s, ac, paso, b } = e, v = e.vuelta % 2, compas = paso * 16;
        if (s === 0 && b % 2 === 0) { m.dron(t, 45, 0.11, compas * 2 + 0.6); if (ac.pcs.indexOf(4) >= 0 && e.acs[(b + 1) * 16] && e.acs[(b + 1) * 16].pcs.indexOf(4) >= 0) m.dron(t, 52, 0.06, compas * 2 + 0.6); }
        if (e.nuevo) m.cuerdas(t, disposicion(ac, 52, 64), 0.035, e.durAc - 0.2, { pan: "L", a: 1.0, rel: 1.0, corte: 900, envio: "l" });
        if (e.mel) m.flauta(t, e.mel.m, 0.15, e.mel.d, { onda: "ocarina", envio: "l", prio: 2 });
        if ((v || b % 2 === 1) && s % 4 === 0) { const ns = disposicion(ac, 57, 76, 4); m.arpa(t, ns[(s / 4 + b) % 4], 0.08, 1.3, { pan: "R", envio: "l" }); }
        if (v && e.con && s === 8) m.vidrio(t, e.con.m + 12, 0.035, paso * 7, { pan: "R" });
        if (s === 0) m.marco(t, 60, 0.32, 0.45); else if (s === 3) m.marco(t, 60, 0.16, 0.35);
        if (hash(e.n + 977, 1) < 0.05) m.gota(t, 1100 + hash(e.n, 2) * 1500, 0.06);
        if (s === 0 && b % 4 === 2) m.campana(t, 69, 0.045, 2.6);
      }
    },
    /* Castillo: marcha solemne en do menor; metales, cuerdas, timbales y caja. */
    2: {
      bpm: 96, compas: 8, orden: ["A", "B"], contra: [55, 67], nivel: 1,
      A: { ac: "Cm | Cm | Ab | G | Cm | Fm | G | G",
        mel: "c5 - - g4 c5 - d5 eb5 | g5 - - - eb5 - c5 - | ab4 - - c5 eb5 - c5 - | d5 - - - b4 - g4 - | c5 - - g4 c5 - d5 eb5 | f5 - - eb5 f5 - ab5 - | g5 - - f5 d5 - b4 - | g4 - - - - - . ." },
      B: { ac: "Ab | Bb | Eb | Eb | Fm | Cm | G7 | G",
        mel: "eb5 - - - c5 - ab4 - | f5 - - - d5 - bb4 - | g5 - - - eb5 - bb4 - | eb5 - - f5 g5 - - - | ab5 - - - f5 - c5 - | eb5 - - - c5 - g4 - | b4 - - - d5 - f5 - | d5 - - - b4 - - ." },
      toca(m, e) {
        const { t, s, ac, paso, b } = e, v = e.vuelta % 2, compas = paso * 16;
        if (e.mel) { m.metal(t, e.mel.m - 12, 0.13, e.mel.d * 0.95, { prio: 2 }); if (v) m.flauta(t, e.mel.m, 0.1, e.mel.d, { pan: "R" }); }
        if (e.nuevo) m.cuerdas(t, disposicion(ac, 53, 67), 0.07, e.durAc - 0.1, { pan: "L", a: 0.25 });
        if (s === 0 || s === 8) { const r = raizEn(ac, 36); m.bajo(t, r, 0.4, paso * 8); }
        if (v && e.con && s % 8 === 0) m.metal(t, e.con.m - 12, 0.05, paso * 7, { pan: "R" });
        if (s === 0) m.marco(t, 72, 0.5, 0.6); else if (s === 8) m.marco(t, 80, 0.32, 0.5);
        if (e.fin && s >= 8) m.marco(t, 78, 0.1 + (s - 8) * 0.03, 0.2);
        if (s === 4 || s === 12) m.caja(t, 0.13); else if (s === 14 || s === 15) m.caja(t, 0.05);
        if (s === 0 && b === 0) m.campana(t, 72, 0.04, 2.4);
      }
    },
    /* Volcán: mi frigio con ostinato de semicorcheas, taikos, yunque y metales. */
    3: {
      bpm: 136, compas: 8, orden: ["A", "B"], contra: [55, 67], nivel: 1,
      A: { ac: "Em | F | Em | F | Am | G | F | E",
        mel: "e5 - - - b4 - e5 f5 | a5 - - - f5 - c5 - | b4 - - - e5 - g5 - | a5 - g5 - f5 - - - | e5 - - - c5 - a4 - | d5 - - - b4 - g4 - | a4 - c5 - f5 - - - | g#4 - - - b4 - e5 -" },
      B: { ac: "C | D | Em | Em | C | D | B7 | B",
        mel: "e5 - - - g5 - - - | f#5 - - - a5 - - - | g5 - f#5 - e5 - b4 - | e5 - - - - - . . | g4 - c5 - e5 - g5 - | a4 - d5 - f#5 - a5 - | b5 - - - a5 - f#5 - | d#5 - - - f#5 - - -" },
      toca(m, e) {
        const { t, s, ac, paso, b } = e, v = e.vuelta % 2;
        const r = raizEn(ac, 40), pat = [0, 0, 12, 0, 0, 12, 0, 7];
        if (s % 2 === 0) m.bajo(t, r + pat[s / 2], s % 4 === 0 ? 0.36 : 0.24, paso * 1.8, { tb: BAJO_CORTO });
        const tk = { 0: 0.55, 3: 0.25, 6: 0.32, 8: 0.48, 11: 0.25, 14: 0.3 }[s];
        if (tk) m.marco(t, s === 0 || s === 8 ? 64 : 78, tk, 0.4);
        if (e.fin && s >= 12) m.marco(t, 85, 0.2, 0.15);
        if (s === 4 || s === 12) m.caja(t, 0.16);
        if (s === 10 && b % 2) m.yunque(t, 0.05);
        if (e.nuevo) { disposicion(ac, 52, 64).forEach(x => m.metal(t, x, 0.045, 0.32, { pan: "L" })); m.cuerdas(t, disposicion(ac, 52, 67), 0.04, e.durAc - 0.1, { pan: "R", a: 0.2 }); }
        if (e.mel) { m.metal(t, e.mel.m - 12, 0.13, e.mel.d * 0.9, { prio: 2 }); if (v) m.laud(t, e.mel.m, 0.18, e.mel.d + 0.2, { tb: LAUD_CORTO, pan: "R" }); }
        if (s % 2 === 1 && v) m.pandereta(t, 0.035);
      }
    },
    /* Abismo: re menor con mediantes cromáticas, coro sin palabras, vidrio, gotas y latido. */
    4: {
      bpm: 56, compas: 8, orden: ["A", "B"], contra: [60, 72], nivel: 1,
      A: { ac: "Dm | Eb | Dm | C#dim | Bb | Gm | A | A",
        mel: "d5 - - - - - f5 - | g5 - - - - - . . | a5 - - - f5 - - - | e5 - - - - - . . | d5 - - - f5 - - - | bb4 - - - - - d5 - | c#5 - - - e5 - - - | a4 - - - - - . ." },
      B: { ac: "Dm | Fm | Dm | Bbm | Gm | Eb | A | A",
        mel: "f5 - - - - - . . | ab5 - - - - - c5 - | a5 - - - - - f5 - | db5 - - - - - . . | d5 - - - bb4 - - - | g4 - - - bb4 - eb5 - | e5 - - - c#5 - - - | a4 - - - - - . ." },
      toca(m, e) {
        const { t, s, ac, paso, b } = e, v = e.vuelta % 2, compas = paso * 16;
        if (e.nuevo) { m.coro(t, disposicion(ac, 57, 69), 0.09, e.durAc + 0.4); m.pad(t, raizEn(ac, 50), 0.035, e.durAc + 1.0); }
        if (s === 0 && b % 2 === 0) m.dron(t, 38, 0.1, compas * 2 + 0.8);
        if (e.mel) m.vidrio(t, e.mel.m, 0.06, e.mel.d + 0.4, { prio: 2 });
        if (v && e.con && s === 8) m.flauta(t, e.con.m, 0.05, paso * 7, { onda: "ocarina", pan: "R", envio: "l" });
        if (s === 8 && hash(b + 31, 9) < 0.5) m.susurro(t, 0.045);
        if (s === 0) m.marco(t, 55, 0.28, 0.5); else if (s === 2) m.marco(t, 55, 0.16, 0.4);
        if (hash(e.n * 31, 4) < 0.035) m.gota(t, 600 + hash(e.n, 6) * 500, 0.05);
        if (s === 0 && b % 4 === 0) m.campana(t, 62, 0.03, 3.0);
      }
    },
    /* Combate: re menor a 138, laúd y flauta, bajo a corcheas, tambores y pandereta. */
    combate: {
      bpm: 138, compas: 8, orden: ["A", "B"], contra: [57, 69], nivel: 1,
      A: { ac: "Dm | C | Bb | C | Dm | C | Bb | A",
        mel: "d5 - a4 - d5 e5 f5 - | e5 - c5 - g4 - c5 - | d5 - bb4 - f4 - bb4 d5 | c5 - - - e5/f5 g5 - e5 | f5 - e5 - d5 - a4 - | g5 - f5 - e5 - c5 - | d5 - - - f5 - d5 bb4 | c#5 - - - e5 - a5 -" },
      B: { ac: "Gm | Gm | Dm | Dm | Bb | C | A | A7",
        mel: "bb5 - a5 - g5 - d5 - | g5 - f5 - d5 - bb4 - | a5 - - - f5 - d5 - | f5 - e5 - d5 - a4 - | bb4 - d5 - f5 - bb5 - | g5 - e5 - c5 - e5 - | c#5 - e5 - a5 - g5 - | e5 - - - c#5 - - -" },
      toca(m, e) {
        const { t, s, ac, paso, b } = e, v = e.vuelta % 2;
        if (s === 0 || s === 6 || s === 8 || (s === 10 && b % 2)) m.marco(t, 85, s % 8 === 0 ? 0.5 : 0.32, 0.25);
        if (s === 4 || s === 12) m.caja(t, 0.14);
        if (e.fin && s >= 12) m.caja(t, 0.06 + (s - 12) * 0.02);
        if (s % 2 === 0) m.pandereta(t, s % 4 === 2 ? 0.075 : 0.04);
        const r = raizEn(ac, 38);
        if (s % 2 === 0) m.bajo(t, r + (s === 4 || s === 12 ? 12 : 0), s % 4 === 0 ? 0.36 : 0.25, paso * 1.8, { tb: BAJO_CORTO });
        if (e.mel) { m.laud(t, e.mel.m, 0.36, e.mel.d + 0.15, { tb: LAUD_CORTO, prio: 2 }); if (v) m.flauta(t, e.mel.m, 0.08, e.mel.d, { pan: "R" }); }
        if (s === 4 || s === 12) m.rasgueo(t, disposicion(ac, 55, 67), 0.08, 0.25, { pan: "L" });
        if (e.nuevo && (v || e.sec === "B")) m.cuerdas(t, disposicion(ac, 50, 64), 0.05, e.durAc - 0.15, { pan: "L", a: 0.15 });
        if (v && e.con && s % 8 === 0) m.metal(t, e.con.m - 12, 0.05, paso * 7, { pan: "R" });
      }
    },
    /* Jefe: do menor a 148; ostinato, coro, metales en octavas, tambores grandes y platillo. */
    jefe: {
      bpm: 148, compas: 8, orden: ["A", "B"], contra: [55, 67], nivel: 1,
      A: { ac: "Cm | Cm | Ab | G7 | Cm | Cm | Db | G",
        mel: "g4 - - - c5 - - - | eb5 - - - d5 - c5 - | eb5 - - - ab5 - - - | g5 - - - f5 - d5 - | c5 - - - eb5 - g5 - | g5 - - - f5 - eb5 - | f5 - - - db5 - ab4 - | b4 - - - d5 - g5 -" },
      B: { ac: "Fm | Fm | Cm | Cm | Ab | Bb | G | G7",
        mel: "ab5 - - - g5 - f5 - | c5 - - - f5 - ab5 - | g5 - - - eb5 - c5 - | eb5 - d5 - c5 - g4 - | c5 - - - eb5 - ab5 - | bb5 - - - f5 - d5 - | d5 - - - g5 - f5 - | d5 - - - b4 - - -" },
      toca(m, e) {
        const { t, s, ac, paso, b } = e, v = e.vuelta % 2;
        const r = raizEn(ac, 36), pat = [0, 0, 12, 0, 0, 12, 0, 12];
        if (s % 2 === 0) m.bajo(t, r + pat[s / 2], s % 4 === 0 ? 0.38 : 0.26, paso * 1.8, { tb: BAJO_CORTO, prio: 2 });
        const ns = disposicion(ac, 60, 76, 3), arp = [0, 1, 2, 1];
        m.laud(t, ns[arp[s % 4]], s % 4 === 0 ? 0.12 : 0.08, 0.2, { tb: LAUD_CORTO, pan: "R" });
        const tk = { 0: 0.55, 3: 0.3, 6: 0.36, 8: 0.5, 10: 0.28, 11: 0.3, 14: 0.34 }[s];
        if (tk) m.marco(t, s === 0 || s === 8 ? 62 : 74, tk, 0.38);
        if (s === 4 || s === 12) m.caja(t, 0.22);
        if (e.fin && s >= 8) m.caja(t, 0.06 + (s - 8) * 0.025);
        if (s === 0 && b % 4 === 0) m.platillo(t, 0.06);
        if (e.nuevo) m.coro(t, disposicion(ac, 55, 67), 0.1, e.durAc);
        if (e.mel) { m.metal(t, e.mel.m - 12, 0.13, e.mel.d * 0.92, { prio: 2 }); m.metal(t, e.mel.m - 24, v ? 0.08 : 0.05, e.mel.d * 0.92, { pan: "L" }); }
        if (v && e.con && s % 8 === 0) m.cuerdas(t, [e.con.m + 12], 0.06, paso * 7.5, { pan: "R", a: 0.08 });
      }
    },
    /* Tienda: polca alegre en fa mayor; laúd pizzicato, carillón, umpa del bajo. */
    tienda: {
      bpm: 120, compas: 8, orden: ["A", "B"], contra: [60, 72], nivel: 1,
      A: { ac: "F | C7 | F | Bb | F | C | Bb C | F",
        mel: "c5 - a4 - f4 - a4/bb4 c5 | bb4 - g4 - e4 - g4 bb4 | a4 - c5 - f5 - - - | d5 - f5 - d5 - bb4 - | c5 - a4 - f4 - a4/bb4 c5 | e5 - g5 - e5 - c5 - | d5 - bb4 - e5 - g5 - | f5 - - - - - . ." },
      B: { ac: "Bb | F | C | F | Bb | F | G | C7",
        mel: "f5 - d5 - bb4 - d5 - | c5 - a4 - f4 - - - | g4 - c5 - e5 - g5 - | f5 - - - a4 - c5 - | d5 - - - f5 - d5 - | c5 - - - a4 - f4 - | g4 - b4 - d5 - g5 - | e5 - - - c5 - bb4 -" },
      toca(m, e) {
        const { t, s, ac, paso } = e, v = e.vuelta % 2;
        if (e.mel) { m.laud(t, e.mel.m, 0.5, Math.min(e.mel.d, 0.5) + 0.15, { tb: LAUD_CORTO, prio: 2 }); if (v) m.campanita(t, e.mel.m + 12, 0.03, 0.6); }
        if (v && e.con && s % 8 === 0) m.flauta(t, e.con.m, 0.05, paso * 7, { pan: "R" });
        const r = raizEn(ac, 41);
        if (s === 0) m.bajo(t, r, 0.5, paso * 3.5, { tb: BAJO_CORTO }); else if (s === 8) m.bajo(t, r + 7 > 52 ? r - 5 : r + 7, 0.42, paso * 3.5, { tb: BAJO_CORTO });
        if (s === 4 || s === 12) m.rasgueo(t, disposicion(ac, 57, 69), 0.15, 0.22, { pan: "L" });
        if (s % 2 === 0) m.pandereta(t, s % 4 === 2 ? 0.025 : 0.012);
        if (s === 0 || s === 8) m.marco(t, 110, 0.2, 0.15);
      }
    },
    /* Mapa / viaje: aventura en re mayor, galope en el tambor, flauta y luego metales. */
    mapa: {
      bpm: 112, compas: 8, orden: ["A", "B"], contra: [59, 71], nivel: 1,
      A: { ac: "D | C | G | D | D | C | G | A",
        mel: "d5 - - - a4 - d5 e5 | g5 - - - e5 - c5 - | d5 - b4 - g4 - b4 - | a4 - - - - - . . | d5 - - - f#5 - a5 - | g5 - - - e5 - c5 e5 | d5 - b4 - g4 - b4 - | a4 - - - c#5 - e5 -" },
      B: { ac: "Bm | G | D | A | Bm | G | Em | A",
        mel: "f#5 - - - d5 - b4 - | g5 - - - d5 - b4 - | a5 - - - f#5 - d5 - | e5 - - - c#5 - a4 - | d5 - - - f#5 - b5 - | b5 - a5 - g5 - d5 - | e5 - - - g5 - b4 - | a4 - - - c#5 - e5 -" },
      toca(m, e) {
        const { t, s, ac, paso } = e, v = e.vuelta % 2;
        if (e.mel) {
          if (!v) { m.flauta(t, e.mel.m, 0.2, e.mel.d, { prio: 2 }); m.laud(t, e.mel.m - 12, 0.12, e.mel.d + 0.2, { pan: "L" }); }
          else { m.metal(t, e.mel.m - 12, 0.12, e.mel.d * 0.95, { prio: 2 }); }
        }
        if (v && e.con && s % 8 === 0) m.flauta(t, e.con.m + 12, 0.07, paso * 7, { pan: "R" });
        if (s % 4 === 0) m.marco(t, 95, s % 8 === 0 ? 0.36 : 0.24, 0.2); else if (s % 4 >= 2) m.marco(t, 130, 0.08, 0.08);
        const r = raizEn(ac, 38);
        if (s === 0) m.bajo(t, r, 0.36, paso * 6); else if (s === 6) m.bajo(t, r + 7, 0.26, paso * 2); else if (s === 8) m.bajo(t, r + 12, 0.3, paso * 6);
        if (s % 2 === 0) { const ns = disposicion(ac, 55, 79, 4), pat = [0, 1, 2, 3, 2, 3, 1, 2]; m.arpa(t, ns[pat[s / 2]], 0.09, 0.9, { pan: "R" }); }
        if (e.nuevo) m.cuerdas(t, disposicion(ac, 50, 64), v ? 0.06 : 0.035, e.durAc - 0.15, { pan: "L" });
        if (v && s % 4 === 2) m.pandereta(t, 0.04);
      }
    },
    /* Victoria: fanfarria corta, no se repite. */
    victoria: {
      bpm: 132, compas: 8, orden: ["A"], contra: [55, 67], nivel: 1, unaVez: true,
      A: { ac: "C | F G | C | C",
        mel: "g3/c4 e4/g4 c5 - - - g4 - | a4 - - - b4 - - - | c5 - - - - - - - | - - - - - - . ." },
      toca(m, e) {
        const { t, s, ac, paso, b } = e;
        if (e.mel) { m.metal(t, e.mel.m, 0.15, Math.min(e.mel.d, 2.2), { prio: 2 }); if (e.mel.m >= 67) m.metal(t, e.mel.m - 12, 0.08, Math.min(e.mel.d, 2.2), { pan: "L", prio: 2 }); }
        if (e.nuevo && b < 3) m.cuerdas(t, disposicion(ac, 48, 64, 4), 0.09, b === 2 ? 2.6 : e.durAc - 0.05, { pan: "L", a: 0.05 });
        if (b === 0 && s < 8) m.arpa(t, disposicion(ac, 60, 96, 8)[s], 0.13, 1.2, { pan: "R" });
        if (b === 0 && s === 0) m.marco(t, 75, 0.45, 0.4);
        if (b === 1 && s >= 8) m.marco(t, 75, 0.08 + (s - 8) * 0.03, 0.15);
        if (b === 2 && s === 0) { m.marco(t, 65, 0.6, 0.8); m.platillo(t, 0.07); m.campana(t, 84, 0.04, 2.2); m.bajo(t, 36, 0.4, 0.9); }
        if (b === 1 && (s === 0 || s === 8)) m.bajo(t, raizEn(ac, 41), 0.35, paso * 7);
      }
    }
  };
  PISTAS.viaje = PISTAS.mapa;
  const NIVEL_PISTA = { taberna: 0.75, 0: 0.796, 1: 0.771, 2: 1.061, 3: 1.117, 4: 0.922, combate: 1.6, jefe: 1.117, tienda: 3.407, mapa: 1.016, victoria: 1.06 };
  const VOL_MUSICA = 0.4, MAX_VOCES = 32, ADELANTO = 0.45, FUNDIDO_SALIDA = 1.2, FUNDIDO_ENTRADA = 0.8;
  const PAN = { C: 0, L: -0.35, R: 0.35 }, ENVIOS = { s: 0.14, m: 0.32, l: 0.7 };

  class Musica {
    constructor(ctx, salida) {
      this.c = ctx;
      const M = maestroDe(ctx);
      this.M = M;
      this.out = ctx.createGain(); this.outEnv = ctx.createGain();
      this.vol = 1; this.agacho = 1;
      this.out.gain.value = VOL_MUSICA; this.outEnv.gain.value = VOL_MUSICA;
      this.out.connect(salida && salida !== ctx.destination ? salida : M.musica);
      this.outEnv.connect(M.envio);
      M.musicas.add(this);
      this.trk = null; this.jin = null; this.nombre = null; this.viejas = []; this.voces = []; this._T = null; this._ks = { n: 3 }; this.jinFin = 0;
    }
    volumen(v) {
      this.vol = Math.max(0, Math.min(1.5, +v || 0));
      const g = this.vol * this.agacho * VOL_MUSICA, a = this.c.currentTime;
      rampa(this.out.gain, a, g, 0.1); rampa(this.outEnv.gain, a, g, 0.1);
    }
    _agachar(t, cuanto, dur) {
      const g = this.vol * VOL_MUSICA;
      [this.out.gain, this.outEnv.gain].forEach(p => { rampa(p, t, g * cuanto, 0.04); p.setValueAtTime(g * cuanto, t + dur); p.linearRampToValueAtTime(g, t + dur + 0.6); });
    }
    _buses(k, nivel, ahora, fadeIn) {
      const c = this.c, sal = c.createGain(), env = c.createGain(), nodos = [sal, env];
      [sal, env].forEach(g => { g.gain.setValueAtTime(0, ahora); g.gain.linearRampToValueAtTime(nivel, ahora + fadeIn); });
      sal.connect(this.out); env.connect(this.outEnv);
      const pan = {}, envios = {};
      Object.keys(PAN).forEach(p => {
        let n;
        if (PAN[p] && c.createStereoPanner) { n = c.createStereoPanner(); n.pan.value = PAN[p]; } else n = c.createGain();
        n.connect(sal); pan[p] = n; nodos.push(n);
      });
      Object.keys(ENVIOS).forEach(k2 => { const g = c.createGain(); g.gain.value = ENVIOS[k2]; g.connect(env); envios[k2] = g; nodos.push(g); });
      /* Formantes de "ah" para el coro */
      const fo = c.createGain();
      nodos.push(fo);
      [[700, 6, 1], [1150, 8, 0.55], [2800, 10, 0.2]].forEach(([f, q, a]) => {
        const fl = c.createBiquadFilter(), ga = c.createGain();
        fl.type = "bandpass"; fl.frequency.value = f; fl.Q.value = q; ga.gain.value = a * 2.2;
        fo.connect(fl); fl.connect(ga); ga.connect(pan.C); ga.connect(envios.m); nodos.push(fl, ga);
      });
      return { sal, env, pan, envios, fo, nodos };
    }
    _crear(k, ahora, fadeIn) {
      const P = PISTAS[k];
      const T = this._buses(k, NIVEL_PISTA[k] || 1, ahora, fadeIn);
      return Object.assign(T, { k, P, C: compilar(P), si: 0, b: 0, s: 0, vuelta: 0, n: 0, t: ahora + 0.05, fin: false, acPrev: null });
    }
    pista(nombre) {
      if (nombre === null || nombre === undefined || nombre === false) return this.parar();
      let k = String(nombre);
      if (!PISTAS[k]) k = "taberna";
      if (k === "viaje") k = "mapa";
      if (k === this.nombre && this.trk) return;
      const ahora = this.c.currentTime;
      this._soltar(this.trk, ahora);
      this.trk = this._crear(k, ahora, this.nombre ? FUNDIDO_ENTRADA : 0.3);
      this.nombre = k;
      if (this.jinFin > ahora + 0.5) this._bajoJingle(this.trk, ahora);   // la fanfarria sigue sonando: entra por debajo
    }
    _bajoJingle(T, ahora) {
      const n = NIVEL_PISTA[T.k] || 1, fin = this.jinFin;
      [T.sal.gain, T.env.gain].forEach(p => { rampa(p, ahora, 0.15 * n, 0.2); p.setValueAtTime(0.15 * n, Math.max(ahora + 0.2, fin - 1)); p.linearRampToValueAtTime(n, fin + 1); });
    }
    /* Fanfarria por encima de la pista actual (que se baja mientras suena y vuelve después). */
    jingle(nombre) {
      const k = String(nombre || "victoria");
      if (!PISTAS[k]) return;
      const ahora = this.c.currentTime;
      this._soltar(this.jin, ahora);
      this.jin = this._crear(k, ahora, 0.02);
      const P = PISTAS[k], dur = (15 / P.bpm) * P.compas * 2 * compilar(P)[P.orden[0]].nb;
      this.jinFin = ahora + dur;
      if (this.trk) this._bajoJingle(this.trk, ahora);
    }
    parar() { const a = this.c.currentTime; this._soltar(this.trk, a); this._soltar(this.jin, a); this.trk = null; this.jin = null; this.nombre = null; this.jinFin = 0; }
    tick() {
      const c = this.c;
      if (c.state === "closed") return;
      const ahora = c.currentTime;
      this._limpiar(ahora);
      this._ks = { n: 3 };
      [this.trk, this.jin].forEach(T => { if (T && !T.fin) this._programar(T, ahora); });
      if (this.jin && this.jin.fin && ahora > this.jin.t + 3) { this._soltar(this.jin, ahora); this.jin = null; }
    }
    _avanzar(T) {
      const P = T.P, SB = P.compas * 2;
      T.t += 15 / P.bpm; T.n++;
      if (++T.s < SB) return;
      T.s = 0;
      if (++T.b < T.C[P.orden[T.si]].nb) return;
      T.b = 0;
      if (++T.si < P.orden.length) return;
      T.si = 0; T.vuelta++;
      if (P.unaVez) T.fin = true;
    }
    _programar(T, ahora) {
      const P = T.P, paso = 15 / P.bpm, SB = P.compas * 2;
      /* Si el temporizador llegó tarde (pestaña en segundo plano, iOS) se saltan pasos sin perder el compás. */
      if (T.t < ahora) {
        let k = Math.ceil((ahora - T.t) / paso);
        if (k > 4096) { T.t += (k - 64) * paso; k = 64; }
        while (k-- > 0 && !T.fin) this._avanzar(T);
      }
      this._T = T;
      while (!T.fin && T.t < ahora + ADELANTO) {
        const sec = P.orden[T.si], S = T.C[sec], i = T.b * SB + T.s, ac = S.acs[i];
        const mel = S.mel[i], con = S.con[i];
        let j = i + 1;
        if (T.s === 0 || ac !== S.acs[i - 1]) while (j < S.acs.length && S.acs[j] === ac) j++;
        const e = {
          t: T.t, s: T.s, b: T.b, nb: S.nb, sec, vuelta: T.vuelta, n: T.n, paso, ac, acs: S.acs,
          nuevo: T.s === 0 || ac !== S.acs[i - 1], durAc: (j - i) * paso, fin: T.b === S.nb - 1,
          mel: mel ? { m: mel.m, d: mel.d * paso } : null, con: con ? { m: con.m, d: con.d * paso } : null
        };
        this._tPaso = T.t;
        try { P.toca(this, e); } catch (err) { /* nunca romper el bucle del juego */ }
        this._avanzar(T);
      }
      this._T = null;
    }
    _soltar(T, ahora) {
      if (!T) return;
      [T.sal.gain, T.env.gain].forEach(p => rampa(p, ahora, 0, FUNDIDO_SALIDA));
      this.viejas.push({ nodos: T.nodos, fin: ahora + FUNDIDO_SALIDA + ADELANTO + 3 });
      T.fin = true;
    }
    _limpiar(ahora) {
      if (this.viejas.length) this.viejas = this.viejas.filter(v => {
        if (ahora < v.fin) return true;
        v.nodos.forEach(n => { try { n.disconnect(); } catch (e) {} });
        return false;
      });
      if (this.voces.length) this.voces = this.voces.filter(f => f > ahora);
    }
    /* Límite de voces: lo accesorio se omite antes que la melodía o el bajo. */
    _voz(n, fin, prio) {
      const lim = prio === 2 ? MAX_VOCES + 6 : prio === 1 ? MAX_VOCES : MAX_VOCES - 6, t = this._tPaso || 0;
      let sonando = 0;
      for (let i = 0; i < this.voces.length; i++) if (this.voces[i] > t) sonando++;   // voces que siguen sonando cuando empieza esta
      if (sonando + n > lim) { this.rechazos = (this.rechazos || 0) + 1; return false; }
      for (let i = 0; i < n; i++) this.voces.push(fin);
      return true;
    }
    _d(o, pan, envio) {
      const T = this._T || this.trk;
      const p = T.pan[o.pan || pan || "C"], e = o.envio === undefined ? envio : o.envio;
      return e ? [p, T.envios[e]] : p;
    }

    /* ---- Instrumentos ---- */
    laud(t, m, v, dur, o = {}) {
      const tb = o.tb || LAUD;
      dur = Math.max(0.12, Math.min(dur, tb.dur));
      if (this._voz(1, t + dur, o.prio)) cuerda(this.c, this._d(o, "C", "s"), t, hz(m), v, tb, dur, this._ks);
    }
    arpa(t, m, v, dur, o = {}) { this.laud(t, m, v, dur, Object.assign({ tb: ARPA, envio: "m" }, o)); }
    rasgueo(t, ms, v, dur, o = {}) { ms.forEach((m, i) => this.laud(t + i * 0.012, m, v, dur - i * 0.012, Object.assign({ prio: 0 }, o))); }
    bajo(t, m, v, dur, o = {}) {
      const tb = o.tb || BAJO;
      dur = Math.max(0.12, Math.min(dur, tb.dur));
      if (!this._voz(2, t + dur, 2)) return;
      const d = this._d(o, "C", null);
      cuerda(this.c, d, t, hz(m), v, tb, dur, this._ks);
      cuerda(this.c, d, t, hz(m + 12), v * 0.35, tb, dur, this._ks);   // octava: el móvil no reproduce la fundamental
    }
    flauta(t, m, v, dur, o = {}) {
      dur = Math.max(dur, 0.18);
      if (!this._voz(3, t + dur + 0.12, o.prio)) return;
      const c = this.c, d = this._d(o, "C", "m"), f = hz(m);
      const s = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      s.setPeriodicWave(onda(c, o.onda || "flauta"));
      s.frequency.setValueAtTime(f * 0.985, t); s.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      lfo.frequency.value = 5.2;
      lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + Math.min(0.25, dur * 0.5)); lg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.6, dur));
      lfo.connect(lg); lg.connect(s.frequency);
      sostenida(g.gain, t, 0.045, v * 0.5, dur + 0.1, 0.12);   // tono sostenido: la mitad que una cuerda pulsada
      s.connect(g); conectar(g, d);
      s.start(t); s.stop(t + dur + 0.12); lfo.start(t); lfo.stop(t + dur + 0.12);
      soltar(s, g); soltar(lfo, lg);
      /* soplo: golpe de aire al principio y algo de aliento mientras suena */
      ruido(c, d, t, { dur: Math.min(dur + 0.08, 1.6), a: 0.02, rel: 0.1, v: v * 0.05, tipo: "bandpass", f: Math.min(f * 2, 7000), q: 2.5 });
    }
    organo(t, m, v, dur, o = {}) {
      if (this._voz(1, t + dur, o.prio)) osc(this.c, this._d(o, "C", "m"), t, { onda: "organo", f: hz(m), dur, v, a: 0.05, rel: 0.25 });
    }
    coro(t, ms, v, dur) {
      if (!this._voz(ms.length * 2, t + dur, 0)) return;
      const T = this._T || this.trk;
      ms.forEach(m => [-9, 9].forEach(det => osc(this.c, T.fo, t, { tipo: "sawtooth", f: hz(m), det, dur, v: v * 0.5 / Math.sqrt(ms.length), a: 0.5, rel: 0.7 })));
    }
    cuerdas(t, ms, v, dur, o = {}) {
      if (this._voz(ms.length * 2, t + dur + (o.rel || 0.5), o.prio === undefined ? 1 : o.prio)) cuerdas(this.c, this._d(o, "L", "m"), t, ms, v, dur, o);
    }
    metal(t, m, v, dur, o = {}) {
      if (this._voz(2, t + dur, o.prio)) trompa(this.c, this._d(o, "C", "m"), t, hz(m), dur, v);
    }
    campanita(t, m, v, dur, o = {}) { if (this._voz(3, t + dur, 0)) campanita(this.c, this._d(o, "R", "m"), t, hz(m), v, dur); }
    marco(t, f, v, dec, o = {}) { if (this._voz(3, t + dec, 1)) marco(this.c, this._d(o, "C", "s"), t, f, v, dec); }
    tambor(t, f, v, dec) { this.marco(t, f, v, dec); }
    caja(t, v, o = {}) { if (this._voz(2, t + 0.13, 1)) tabor(this.c, this._d(o, "C", "s"), t, v); }
    pandereta(t, v) {
      if (!this._voz(1, t + 0.09, 0)) return;
      ruido(this.c, this._d({}, "R", null), t, { dur: 0.075, v, tipo: "bandpass", f: 8200, q: 1.1 });
    }
    platillo(t, v) { if (this._voz(1, t + 1.2, 0)) ruido(this.c, this._d({}, "C", "m"), t, { dur: 1.2, v, tipo: "highpass", f: 5000, q: 0.5 }); }
    campana(t, m, v, dur) { if (this._voz(7, t + dur, 0)) campana(this.c, this._d({}, "C", "l"), t, hz(m), v, dur); }
    gota(t, f, v) { if (this._voz(1, t + 0.1, 0)) osc(this.c, this._d({}, hash(f | 0, 3) < 0.5 ? "L" : "R", "l"), t, { f, f2: f * 1.9, tf: 0.03, dur: 0.09, v }); }
    yunque(t, v) { if (this._voz(4, t + 0.5, 0)) parciales(this.c, this._d({}, "R", "m"), t, 1850, [1, 2.32, 3.86, 5.5], [1, 0.6, 0.4, 0.2], [0.5, 0.35, 0.22, 0.15], v); }
    dron(t, m, v, dur) {
      if (this._voz(1, t + dur, 2)) osc(this.c, this._d({}, "C", "m"), t, { onda: "dron", f: hz(m), dur, v, a: 1.0, rel: 1.0, lp: { f: 1400, q: 0.5 } });
    }
    pad(t, m, v, dur) {
      if (!this._voz(2, t + dur, 1)) return;
      [-11, 11].forEach(det => osc(this.c, this._d({}, "C", "m"), t, { tipo: "sawtooth", f: hz(m), det, dur, v, a: 1.2, rel: 1.2,
        lp: { fs: [[0, 220], [dur * 0.5, 850], [dur, 260]], q: 1.5 } }));
    }
    sub(t, v, dur) { if (this._voz(1, t + dur, 1)) osc(this.c, this._d({}, "C", null), t, { onda: "bajo", f: 52, f2: 40, tf: dur, dur, v, a: 0.4 }); }
    susurro(t, v) { if (this._voz(1, t + 2.2, 0)) ruido(this.c, this._d({}, "L", "l"), t, { dur: 2.2, a: 1.1, v, tipo: "bandpass", fs: [[0, 300], [1.2, 1300], [2.2, 500]], q: 5 }); }
    vidrio(t, m, v, dur, o = {}) {
      dur = Math.max(dur, 0.5);
      if (!this._voz(2, t + dur, o.prio)) return;
      const c = this.c, s = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = hz(m);
      s.setPeriodicWave(onda(c, "ocarina")); s.frequency.value = f; lfo.frequency.value = 3.7; lg.gain.value = f * 0.007;
      lfo.connect(lg); lg.connect(s.frequency);
      sostenida(g.gain, t, 0.25, v, dur, 0.4);
      s.connect(g); conectar(g, this._d(o, "C", "l"));
      s.start(t); s.stop(t + dur + 0.02); lfo.start(t); lfo.stop(t + dur + 0.02);
      soltar(s, g); soltar(lfo, lg);
    }
    pajaro(t, v) {
      if (!this._voz(3, t + 0.5, 0)) return;
      for (let i = 0; i < 3; i++) osc(this.c, this._d({}, "R", "m"), t + i * 0.13, { fs: [[0, 2900], [0.035, 4300], [0.08, 3300]], dur: 0.09, v, a: 0.01 });
    }
  }

  RAIZ.SONIDO_MED = {
    efecto, Musica, maestro, bus, volumen, desbloquear, autoDesbloqueo,
    efectos: Object.keys(EFECTOS), pistas: ["taberna", 0, 1, 2, 3, 4, "combate", "jefe", "tienda", "mapa", "viaje", "victoria"],
    _PISTAS: PISTAS, _compilar: compilar, _maestro: maestroDe
  };
})();
