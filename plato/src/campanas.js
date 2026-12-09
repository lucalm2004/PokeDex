/* Dados y Mazmorras · campañas: tramas distintas para que cada partida sea otra historia.
   Se carga después de tienda.js (y por tanto de datos, historia, lugares y epílogos) y antes de juego.js.

   Cada CAMPAÑA define:
   · titulo, opcion (texto del botón al elegirla), gancho (resultado) y crimen (para las pistas).
   · origen: la escena con la que empieza la partida (con una primera decisión que deja una marca).
   · rival: el personaje que reaparece acto tras acto reaccionando a lo que hicisteis.
   · sospechosos: tres PNJ; uno, sorteado al empezar, es el traidor. Sus pistas salen en sucesos y escenas
     ({pista}) y al empezar el Acto IV hay que acusar a alguien (acusacion). Acertar da premio.
   · actos[i] = { nombre, relato, jefe: { nombre, texto, victoria, variantes }, escenas: { intro, medio, antesJefe } }.
     Si una campaña no trae un acto, se usa el contenido de siempre (DATOS.ACTOS y DATOS.HISTORIA).
   · ayudas: efectos al empezar el combate contra el jefe según las marcas (como AYUDAS_JEFE).
   · final: escena final con opciones que dependen de las marcas; finales: textos; codas: «qué fue de…».

   Condiciones (si): "marca", "!marca" (que no esté), "a|b" (una de las dos) o una lista (todas).
   Las marcas de campaña viven en S.campana.flags; las de siempre (S.memoria) se consultan con "m:marca".
   Efectos nuevos en fx: campana (elegir trama), cmarca / cquita (marcas de campaña), cpista (anotar la pista
   que muestra la escena) y cadios (un compañero de campaña se va o traiciona al grupo).
   Textos: {rival}, {traidor}, {crimen} y {pista} se rellenan al crear la escena.

   Todo lo que se guarda en S es JSON plano: S.campana = { clave, flags, semillas, elegida, vistos, jefe }. */
const CAMPANAS = (() => {
  "use strict";
  const D = DATOS;
  const INT = "raz", FUE = "ani", CAR = "elo", SAB = "tem";
  /* Opción sin tirada y opción con tirada. x lleva el resto (si, etiqueta…). */
  const o = (txt, t, fx, x) => Object.assign({ txt, stat: null, ok: { t, fx: fx || {} } }, x || {});
  const t = (txt, stat, cd, okT, okFx, koT, koFx, x) => Object.assign({ txt, stat, cd, ok: { t: okT, fx: okFx || {} }, ko: { t: koT, fx: koFx || {} } }, x || {});
  const azar = a => a[Math.floor(Math.random() * a.length)];
  const copia = x => JSON.parse(JSON.stringify(x));
  const barajar = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* Escenas de recambio para el último paso antes de un jefe del Abismo. */
  const vigilia = (texto, extra = []) => ({ titulo: "Antes del final", texto, opciones: [
    t("Rezar a Solara", SAB, 13, "Una chispa de alba os responde, incluso aquí abajo.", { bendicion: 2, xp: 5 }, "Solo responde el eco.", { xp: 2 }),
    t("Gritar vuestros nombres", CAR, 12, "El eco os los devuelve con fuerza. Seguís siendo vosotros.", { almaTodos: 4, xp: 5 }, "El vacío se traga vuestros nombres. Os cuesta recordarlos.", { almaTodos: -2, xp: 2 }),
    o("Comer algo antes del final", "Pan duro y queso. Sabe a Villabruma.", { comida: -1, curaPct: 0.4 })].concat(extra) });

  /* ---------- Presagios: una semilla al azar que cambia un poco cada partida ---------- */
  const PRESAGIOS = [
    { id: "luna_roja", nombre: "Luna roja", texto: "La luna sale roja. Los jefes de este viaje tendrán más sangre en las venas.", fx: { xp: 4 },
      ayuda: { acto: 1, efecto: "cura", valor: 8, texto: "La luna roja da fuerzas al enemigo." } },
    { id: "cometa", nombre: "Cometa", texto: "Un cometa cruza el cielo la noche antes de partir. Buena señal para los valientes.", fx: { bendicion: 1 } },
    { id: "cuervos", nombre: "Tres cuervos", texto: "Tres cuervos os siguen desde el primer día y comen de vuestra mano.", fx: { pocion: 1 },
      ayuda: { acto: 2, efecto: "debilita", valor: 2, texto: "Los tres cuervos picotean los ojos del enemigo." } },
    { id: "niebla", nombre: "Niebla de otoño", texto: "Niebla espesa en los caminos: nadie os verá venir. Ni vosotros a ellos.", fx: { comida: 2 },
      ayuda: { acto: 0, efecto: "aturde", valor: 1, texto: "La niebla oculta vuestra llegada: el enemigo pierde el turno." } },
    { id: "eclipse", nombre: "Eclipse", texto: "Un eclipse al partir. Los sacerdotes dicen que no significa nada. Lo dicen muy deprisa.", fx: { pm: 3, xp: 6 },
      ayuda: { acto: 3, efecto: "fuerte", valor: 2, texto: "El eclipse vuelve: el enemigo se crece en la oscuridad." } },
    { id: "golondrinas", nombre: "Golondrinas", texto: "Las golondrinas vuelan bajo y hacia el norte: viento a favor.", fx: { comida: 2 },
      ayuda: { acto: 3, efecto: "dano", valor: 8, texto: "Una racha de viento a favor desequilibra al enemigo." } }
  ];

  /* ---------- Pistas: sucesos compartidos que revelan rasgos del traidor de cada campaña ---------- */
  const PISTAS_EV = [
    { id: "p_mensajero", titulo: "Un mensajero caído",
      texto: "Un mensajero yace junto al camino con una flecha en la espalda. Su zurrón guarda una carta a medio quemar sobre {crimen}.",
      opciones: [
        t("Leer lo que queda", INT, 11, "Entre la ceniza se lee algo: «{pista}»", { cpista: 1, xp: 3 }, "La ceniza se os deshace entre los dedos.", { xp: 1 }),
        o("Darle sepultura", "Le cerráis los ojos. Entre sus ropas, unas monedas que ya no necesita.", { oro: 6, moral: 1 })] },
    { id: "p_borracho", titulo: "Un borracho que habla de más", pnj: "tabernero",
      texto: "En una posada de paso, un borracho jura que vio algo la noche de {crimen}. «Por una ronda os lo cuento todo… o casi.»",
      opciones: [
        o("Pagarle la ronda (−3 po c/u)", "Entre hipo e hipo: «{pista}»", { oro: -3, cpista: 1, xp: 2 }),
        t("Sonsacarle sin pagar", CAR, 13, "«{pista}» Luego se duerme encima de la mesa.", { cpista: 1, xp: 3 }, "Se ofende, vomita y se va. En ese orden.", { xp: 1 })] },
    { id: "p_huellas", titulo: "Rastro en el barro",
      texto: "Huellas de dos personas que discutían y un trozo de tela enganchado en una zarza. Alguien huyó por aquí tras {crimen}.",
      opciones: [
        t("Seguir el rastro", SAB, 12, "Al final del rastro, una nota olvidada: «{pista}»", { cpista: 1, xp: 3 }, "El rastro se pierde en un arroyo. Os mojáis hasta las rodillas.", { almaTodos: -1 }),
        o("Guardar la tela", "Huele a humo y a perfume caro. De momento, no os dice gran cosa.", { xp: 2 })] },
    { id: "p_cuervo", titulo: "Un cuervo con mensaje",
      texto: "Un cuervo herido cae a vuestros pies con un cilindro atado a la pata. Alguien informa sobre vosotros… y sobre {crimen}.",
      opciones: [
        t("Descifrar el mensaje", INT, 12, "La clave es sencilla y el mensaje dice más de lo que debería: «{pista}»", { cpista: 1, xp: 4 }, "Está en clave, y la clave os gana.", { xp: 1 }),
        t("Curar al cuervo", SAB, 11, "Se recupera y os deja una pluma que brilla. El mensaje se lo lleva.", { bendicion: 1 }, "Os picotea y huye con el mensaje.", { alma: -1 })] },
    { id: "p_criada", titulo: "Una criada asustada",
      texto: "Una criada que huyó de su casa os detiene en el camino. «Serví a quien está detrás de {crimen}. No digáis que os lo conté.»",
      opciones: [
        t("Prometer protegerla", CAR, 11, "Habla en susurros: «{pista}»", { cpista: 1, moral: 1, xp: 3 }, "Le tiembla la voz y no se atreve. Os deja una poción por las molestias.", { pocion: 1 }),
        o("Pagar su silencio… y su voz (−5 po c/u)", "Coge el oro y lo suelta todo: «{pista}»", { oro: -5, cpista: 1 })] }
  ];

  /* ---------- Compañeros de campaña (se añaden a COMPANEROS de juego.js) ---------- */
  const COMPANEROS = {
    nieve: { nombre: "Nieve Saltaluz", sprite: "forastero", desc: "Ladrona de guante blanco y lengua afilada.", ataque: "Puñal por la espalda", tipo: "fisica", dado: [2, 6], aplica: ["sangrado", 2, 0.5], combates: 4, coste: 0,
      texto: "Nieve Saltaluz se sacude el polvo: «Os sigo. Alguien tiene que robar con estilo en este grupo.»" },
    ysolde: { nombre: "Ysolde Picocuervo", sprite: "forastero", desc: "Médica de la peste con máscara de cuervo.", ataque: "Ungüento de cuervo", cura: [2, 4], combates: 4, coste: 0,
      texto: "Ysolde se ajusta la máscara de cuervo: «Vosotros pegáis, yo coso. Reparto justo.»" },
    bastian: { nombre: "Sir Bastian Roble", sprite: "herrero", desc: "Capitán de la guardia real, leal hasta que deja de serlo.", ataque: "Mandoble real", tipo: "fisica", dado: [2, 8], combates: 4, coste: 0,
      texto: "Sir Bastian Roble desenvaina: «Por el rey. Por el que fue y por el que será.»" },
    rasca: { nombre: "Rasca Diezdedos", sprite: "mercader", desc: "Contrabandista con diez anillos y ningún escrúpulo.", ataque: "Ballesta de contrabando", tipo: "fisica", dado: [1, 10], aplica: ["veneno", 2, 0.4], combates: 3, coste: 0,
      texto: "Rasca Diezdedos carga la ballesta: «Socios hasta que deje de convenirnos.»" },
    corvo: { nombre: "Corvo Miraestrellas", sprite: "gnomo", desc: "Astrónomo gnomo que habla con las constelaciones.", ataque: "Lluvia de chispas", tipo: "arcana", dado: [1, 8], area: true, combates: 3, coste: 0,
      texto: "Corvo se cuelga el telescopio: «¡Ciencia! Y, si hace falta, chispas.»" }
  };

  const LISTA = {}, ORDEN = [];
  const registrar = C => { LISTA[C.clave] = C; ORDEN.push(C.clave); };

  /* =====================================================================================
     1 · LA SOMBRA DE IGNÁRAX: la trama de siempre, con un comienzo nuevo y un espía en el concejo.
     ===================================================================================== */
  registrar({
    clave: "ignarax", titulo: "La sombra de Ignárax",
    opcion: "Matar a un dragón por encargo",
    gancho: "El concejo de Villabruma paga bien. Los dragones, en cambio, no suelen dejarse cobrar.",
    crimen: "la quema de Villabruma",
    origen: { titulo: "El concejo en llamas", fondo: "taberna", pnj: "tabernero",
      texto: "El Grifo Tuerto aún humea. La alcaldesa Odila reúne al concejo entre jarras chamuscadas: «Ignárax quemó media villa. ¿Quién sube al Pico?»",
      opciones: [
        o("Aceptar la bolsa del concejo", "Odila os paga por adelantado. «Si morís, que sea con el estómago lleno.»", { oro: 12, comida: 2, cmarca: "contrato" }),
        t("Jurar por Valdur, sin cobrar", SAB, 11, "El templo entero os oye jurar. Valdur también: os sentís más firmes.", { bendicion: 1, xp: 3, moral: 1, cmarca: "juramento" },
          "Os trabáis a mitad del juramento. Valdur toma nota igualmente.", { xp: 1, cmarca: "juramento" }),
        t("Exigir un tercio del tesoro", CAR, 13, "El concejo traga saliva y firma. Un tercio del oro del dragón será vuestro.", { xp: 3, cmarca: "parte" },
          "Os echan entre abucheos. Acabáis firmando por media bolsa.", { oro: 5, cmarca: "contrato" })] },
    sospechosos: [
      { nombre: "Odila, la alcaldesa", desc: "la alcaldesa que nunca se quita los guantes", pistas: [
        "Las cartas al Pico van selladas con cera roja y huellas de guante: nadie las tocó con la mano desnuda.",
        "Quien avisó a los sectarios pagó con monedas del concejo, recién acuñadas.",
        "El traidor viajaba en carruaje: las ruedas llevan el herraje de la casa consistorial."] },
      { nombre: "Maese Corbin", desc: "el boticario de dedos manchados de azufre", pistas: [
        "El papel de la carta está manchado de azufre amarillo.",
        "El traidor compró sal de dragón, la que solo venden los boticarios.",
        "Alguien vio una lámpara verde, de botica, haciendo señales hacia el Pico."] },
      { nombre: "Hermano Tadeo", desc: "el sacristán que lee las estrellas", pistas: [
        "La carta habla de estrellas y conjunciones: quien la escribió sabe leer el cielo.",
        "El mensaje huele a cera de vela de templo.",
        "La letra es pequeña y apretada, de quien copia libros sagrados."] }],
    acusacion: { titulo: "El traidor del concejo",
      texto: "Un cuervo trae carta de Villabruma: el concejo quiere que nombréis al traidor que guió al dragón y a la secta hasta la villa. Vuestra palabra basta para colgarlo.",
      acierto: "Nombráis a {acusado}. El cuervo vuelve al día siguiente: confesó y pagó. Con su fortuna, el concejo os manda oro y una caja de provisiones.",
      error: "{acusado} cuelga al alba jurando su inocencia. Esa misma noche, alguien vuelve a escribir al Pico. El traidor sigue suelto.",
      trampa: "Dejáis correr un rumor falso y esperáis. Quien lo repite en el Pico es {traidor}. Ya no hay duda.",
      nadie: "No ahorcáis a nadie por una corazonada. El traidor, agradecido, sigue escribiendo.",
      ayudaOk: "Sin su espía, el enemigo no sabía que veníais: lo pilláis desprevenido.",
      ayudaKo: "El traidor avisó de vuestra llegada: el enemigo os esperaba." },
    eventos: [
      { id: "ig_odila", actos: [1, 2], si: "contrato", titulo: "Un recado del concejo",
        texto: "Un correo del concejo os alcanza: Odila pide un informe de gastos «con recibos». Al dorso, alguien ha escrito a lápiz: «No os fiéis de todos».",
        opciones: [o("Mandar un informe inventado", "Gastos: dos pociones, un trol, tres sustos. El concejo paga la diferencia.", { oro: 10, xp: 2 }),
          t("Analizar la letra del dorso", INT, 12, "Letra temblorosa. Quien la escribió tiene miedo de alguien de dentro.", { xp: 4 }, "Es lápiz. Se borra al tocarlo.", { xp: 1 })] },
      { id: "ig_valdur", actos: [2, 3], si: "juramento", titulo: "Un templo de Valdur",
        texto: "En lo alto de un risco, un templo de Valdur medio en ruinas. El escudo del altar brilla al veros: recuerda vuestro juramento.",
        opciones: [o("Renovar el juramento", "El escudo se calienta. Vuestros golpes también.", { mejora: 1, xp: 3 }),
          t("Pedir una señal", SAB, 12, "Una visión: el dragón, encadenado por una voz que sube de abajo.", { xp: 5, pm: 3 }, "Valdur está ocupado. Los dioses también tienen agenda.", { xp: 1 })] }],
    final: { titulo: "El tesoro del dragón", fondo: "guarida",
      texto: "Oro de mil reinos. Villabruma está medio quemada y los enanos llevan cien años sin hogar. ¿Qué hacéis con él?",
      opciones: [
        { txt: "Repartirlo con Villabruma y los enanos", final: "heroes" },
        { txt: "Cumplir el juramento: todo, para los enanos", final: "ignarax_juramento", si: "juramento" },
        { txt: "Cobrar el tercio pactado y ni una moneda más", final: "ignarax_pacto", si: "parte" },
        { txt: "Quedároslo todo", final: "codicia" }] },
    finales: {
      ignarax_juramento: { titulo: "Palabra de Valdur", texto: [
        "Devolvéis hasta la última moneda a los enanos de Barak-Thur. Lloran, cantan y os nombran hermanos de la piedra.",
        "Sois pobres, famosos y, por alguna razón, felices. Valdur sonríe desde su escudo."] },
      ignarax_pacto: { titulo: "Socios del concejo", texto: [
        "Contáis el tercio moneda a moneda, ante el concejo y un notario enano. Ni una más, ni una menos.",
        "Villabruma se reconstruye con el resto. Os llaman tacaños y honrados a la vez, que en Valdren es casi un título nobiliario."] } },
    codas: [
      { si: "contrato", texto: "Odila enmarcó vuestro contrato en el salón del concejo. Debajo pone: «Así se contrata a un héroe». Encima, alguien ha escrito: «barato»." },
      { si: "juramento", texto: "Los clérigos de Valdur citan vuestro juramento en sus sermones. Lo citan mal, pero con mucho sentimiento." },
      { si: "parte", texto: "El notario enano que firmó vuestro tercio se jubiló rico. Nadie sabe cómo. Bueno, vosotros sí." },
      { si: ["acierto", "t0"], texto: "La alcaldesa Odila confesó que vendió la villa a la secta a cambio de un puesto en el «nuevo orden». Ahora gobierna una celda. Con guantes." },
      { si: ["acierto", "t1"], texto: "Maese Corbin, el boticario, cambió el azufre por una celda húmeda. Sus vecinos dicen que la villa huele mejor desde entonces." },
      { si: ["acierto", "t2"], texto: "El hermano Tadeo leyó en las estrellas que lo atraparían. Lo leyó tarde. Ahora copia libros en una torre sin ventanas." },
      { si: "error|huido|sinacusar", texto: "El espía del concejo nunca pagó. A veces, en Villabruma, una lámpara verde parpadea de noche hacia el Pico." }]
  });

  /* =====================================================================================
     2 · EL CORAZÓN DE VALDREN: un robo, una subasta de máscaras y una cámara acorazada.
     ===================================================================================== */
  registrar({
    clave: "reliquia", titulo: "El Corazón de Valdren",
    opcion: "Limpiar vuestro nombre de un robo",
    gancho: "Alguien robó el Corazón de Valdren de la catedral y os ha dejado a vosotros la culpa. Todo un detalle.",
    crimen: "el robo del Corazón", rival: { nombre: "Nieve Saltaluz" },
    origen: { titulo: "La carreta de presos", fondo: "camino",
      texto: "Despertáis encadenados en una carreta. El inquisidor Severo Caldén os mira: «Robasteis el Corazón de Valdren. Devolvedlo y quizá no os ahorquen.»",
      opciones: [
        o("Aceptar el trato del inquisidor", "Os quita los grilletes y os da un salvoconducto sellado. «Tres semanas. Ni una más.»", { cmarca: "trato", oro: 8, xp: 2 }),
        t("Romper los grilletes y huir", FUE, 13, "La cadena cede, la carreta vuelca y corréis al bosque. Ahora sí sois fugitivos.", { xp: 4, cmarca: "fugitivos" },
          "La cadena cede tarde: los guardias os persiguen a palos hasta el bosque.", { almaTodos: -3, cmarca: "fugitivos" }),
        t("Hablar con la presa de al lado", CAR, 12, "Nieve Saltaluz, ladrona. «Sé quién lo robó. Sacadme y os lo cuento por el camino.»", { cmarca: "nieve", companero: "nieve", xp: 3 },
          "La ladrona os ignora. En la siguiente parada se escapa sola… con vuestra bolsa.", { oro: -5, cmarca: "nieve_suelta" })] },
    sospechosos: [
      { nombre: "Fray Odo", desc: "el sacristán que huele a incienso", pistas: [
        "La puerta lateral se abrió desde dentro, con una llave que huele a incienso.",
        "El ladrón conocía la hora exacta de los maitines.",
        "En la cerradura quedó cera de vela de altar."] },
      { nombre: "Severo Caldén", desc: "el inquisidor de guantes negros", pistas: [
        "El robo se pagó con plata marcada con el sello de la Inquisición.",
        "Junto al altar vacío apareció un botón de cuero negro, de guante caro.",
        "La orden de busca contra vosotros se firmó antes del robo."] },
      { nombre: "Dama Rosalind Vey", desc: "la mecenas de anillos de esmeralda", pistas: [
        "En el altar quedó una esquirla de esmeralda.",
        "El carro de la huida salió de unas caballerizas nobles.",
        "La nota del encargo está escrita en papel perfumado con agua de rosas."] }],
    acusacion: { titulo: "¿Quién abrió la puerta?",
      texto: "Alguien abrió la catedral desde dentro la noche del robo. Antes de entrar en la Cámara del Pico, tenéis que decidir a quién señaláis.",
      acierto: "{acusado} palidece y confiesa: fue quien abrió la puerta. Os entrega lo que cobró y el camino más corto hasta la Cámara.",
      error: "{acusado} jura que es inocente, y lo es. Lo sabréis tarde: el verdadero culpable ya ha avisado a la Cámara.",
      trampa: "Soltáis el rumor de que el Corazón es falso. Solo una persona corre a comprobarlo: {traidor}.",
      nadie: "Sin pruebas no hay culpable. El culpable, encantado, os desea suerte.",
      ayudaOk: "Sin su cómplice, el guardián no sabía que veníais: lo pilláis desprevenido.",
      ayudaKo: "Alguien avisó a la Cámara de vuestra llegada: el guardián os esperaba despierto." },
    actos: [
      { nombre: "Fugitivos del bosque",
        relato: "El Corazón de Valdren mantiene dormidos a los muertos del reino desde hace siglos. Sin él en la catedral, las tumbas ya crujen. Y todo el mundo os señala a vosotros.",
        jefe: { nombre: "Gorgo, el perista del puente", texto: "Gorgo compra y vende todo lo que pasa bajo su puente. Dice que el Corazón pasó por aquí. Para hablar, quiere que le ganéis… o que ardáis.",
          victoria: "Gorgo, entre quejidos, suelta lo que sabe: el Corazón viajó hacia la cripta, escondido en una caja de difunto." },
        escenas: {
          medio: { titulo: "Carteles con vuestra cara",
            texto: "En cada árbol del camino hay un cartel de «Se busca» con vuestras caras. Mal dibujadas, pero reconocibles. Una patrulla se acerca.",
            opciones: [
              t("Esconderse en la cuneta", SAB, 12, "Pasan de largo comentando lo feos que salís en el cartel.", { xp: 3 }, "Os reconocen. Pagáis una multa enorme para que miren a otro lado.", { oro: -8 }),
              o("Enseñar el salvoconducto", "El sargento lo lee al revés, asiente y os saluda.", { xp: 2, comida: 1 }, { si: "trato" }),
              t("Robarles los caballos", FUE, 13, "Galopáis lejos y los vendéis en la siguiente aldea.", { oro: 10, xp: 3 }, "Los caballos no colaboran. La patrulla tampoco.", { almaTodos: -2 }, { si: "fugitivos" }),
              o("Arrancar los carteles", "Hacéis una hoguera con vuestras caras. Calienta lo justo.", { xp: 1, cmarca: "carteles" })],
            variantes: [{ si: "nieve", texto: "Nieve arranca un cartel: «Os han dibujado más guapos que a mí. Intolerable.» Por el camino se acerca una patrulla." }] },
          antesJefe: { titulo: "El precio del perista",
            texto: "Bajo el puente, Gorgo cuenta monedas entre huesos. «¿El Corazón? Pasó por aquí. ¿Qué me dais por saber adónde fue?»",
            opciones: [
              o("Pagar su precio (−10 po c/u)", "Os lo cuenta y luego intenta comeros igual. Es un trol: lo lleva en la sangre.", { oro: -10, xp: 3 }),
              t("Pagarle con oro falso", INT, 13, "Las monedas de plomo pintado le encantan. Mientras las muerde, lo cuenta todo.", { xp: 5 },
                "Muerde una moneda y se le rompe un diente. Está furioso.", { cmarca: "gorgo_furioso" }),
              o("Que Nieve le hable", "Nieve y Gorgo se conocen: «Me debe tres favores y un dedo.» El trol, nervioso, se corta contando.", { xp: 4, cmarca: "gorgo_herido" }, { si: "nieve" })] } } },
      { nombre: "Ladrones de tumbas",
        relato: "La pista lleva a la Cripta de los Reyes Olvidados. Sin el Corazón, los muertos se dan la vuelta en sus nichos. Alguien quiere despertarlos del todo.",
        jefe: { nombre: "Malakar, el Archivero", texto: "Malakar se hace llamar el Archivero: cataloga a los muertos para cuando vuelvan. Con el Corazón, los despertaría a todos a la vez.",
          victoria: "El Archivero se deshace en polvo. En su escritorio, un recibo: «Corazón, vendido al Marqués de las Máscaras»." },
        escenas: {
          intro: { titulo: "Una caja de difunto",
            texto: "En la entrada de la cripta hay un ataúd forzado. Dentro no hay muerto: solo un forro de terciopelo con la forma de un corazón de rubí.",
            opciones: [
              t("Estudiar el terciopelo", INT, 12, "Lleva el sello de un taller de la capital, el que hace estuches de joyas para nobles.", { xp: 3, cmarca: "sello_taller" }, "Solo es terciopelo. Muy suave, eso sí.", { xp: 1 }),
              o("Llevarse el forro", "Os sirve de almohada. Es lo más elegante que tenéis.", { xp: 1, comida: 1 })],
            variantes: [{ si: "gorgo_furioso", texto: "El ataúd forzado está donde dijo el trol antes de intentar comeros. Dentro no hay muerto: solo terciopelo con forma de corazón." }] },
          medio: { titulo: "Nieve vuelve a aparecer", pnj: "forastero",
            texto: "Nieve Saltaluz os espera sentada en un sarcófago. «Sí, ayudé a sacar el Corazón de la catedral. No sabía para quién era. Ahora sí.»",
            opciones: [
              t("Exigirle la verdad", CAR, 12, "«Alguien de dentro nos abrió la puerta.» Y añade: «{pista}»", { cpista: 1, xp: 4, cmarca: "verdad_nieve" }, "«La verdad es cara, y vosotros sois pobres.»", { xp: 1 }),
              o("Entregarla a la Inquisición", "La atáis y la dejáis con una nota para Severo. Os mira como se mira a un perro que muerde.", { oro: 15, moral: -1, cmarca: "nieve_entregada", cadios: "nieve" }),
              o("Ofrecerle la mitad de la recompensa", "«La mitad de nada es nada… pero me gusta vuestro estilo.» Se une.", { companero: "nieve", cmarca: "socia", xp: 2 })],
            variantes: [
              { si: "nieve", texto: "De noche, Nieve confiesa junto al fuego: «Ayudé a sacar el Corazón de la catedral. No sabía para quién era. Ahora lo sé, y me da miedo.»",
                opciones: [
                  t("Exigirle la verdad", CAR, 10, "«Alguien de dentro nos abrió la puerta.» Baja la voz: «{pista}»", { cpista: 1, xp: 4, cmarca: "verdad_nieve" }, "«Mañana. Hoy no.»", { xp: 1 }),
                  o("Perdonarla", "«Nadie me había perdonado nunca. Qué incómodo.» Se queda más cerca del fuego.", { xp: 3, moral: 1, cmarca: "socia" }),
                  o("Entregarla a la Inquisición", "La atáis mientras duerme. No grita. Solo os mira.", { oro: 15, moral: -1, cmarca: "nieve_entregada", cadios: "nieve" })] },
              { si: "nieve_suelta", texto: "Nieve, la que os robó la bolsa en la carreta, está sentada en un sarcófago. «Os la devuelvo si me escucháis: ayudé a robar el Corazón y me engañaron.»" }] },
          antesJefe: { titulo: "El catálogo de los muertos",
            texto: "Estanterías de huesos etiquetados hasta el techo. En una ficha nueva: «Los vivos que robaron el Corazón». Son vuestros nombres.",
            opciones: [
              o("Quemar el catálogo", "El papel viejo arde de maravilla. Sin catálogo, los muertos del Archivero no saben quiénes son.", { xp: 4, cmarca: "catalogo" }),
              t("Leer las fichas", INT, 13, "Entre las fichas, el nombre del comprador: el Marqués de las Máscaras.", { xp: 5, cmarca: "marques" }, "Las fichas os leen a vosotros. Se os eriza todo.", { almaTodos: -2 }),
              t("Corregir vuestra ficha", CAR, 11, "Tacháis vuestros nombres y ponéis el del Archivero. Al leerlo, se tambalea.", { xp: 4, cmarca: "ficha" }, "Tenéis una letra horrible. No cuela.", { xp: 1 })] } } },
      { nombre: "La subasta de máscaras",
        relato: "El Marqués de las Máscaras, al que los criados llaman Lord Varkhul cuando creen que no oye, subasta el Corazón esta noche. Solo se entra con máscara e invitación.",
        jefe: { nombre: "Varkhul, Marqués de las Máscaras", texto: "Varkhul se quita la máscara de porcelana. Debajo hay otra cara, y debajo otra. «El Corazón no se vende a ladrones. Se les quita.»",
          victoria: "El Marqués cae entre máscaras rotas. Pero la urna está vacía: alguien se llevó el Corazón al Pico durante la pelea." },
        escenas: {
          intro: { titulo: "Sin invitación",
            texto: "Ante el castillo, carruajes y máscaras doradas. Un mayordomo pide invitación. Vosotros traéis barro, sangre y cara de pocos amigos.",
            opciones: [
              t("Falsificar una invitación", INT, 13, "Pergamino, tinta y cara de aburridos. El mayordomo os anuncia como los Duques de Nadie.", { xp: 5, cmarca: "dentro" },
                "El mayordomo nota la tinta fresca. Entráis por las cocinas, entre ratas.", { combate: "rata" }),
              t("Colarse por las cocinas", SAB, 12, "Entre ollas y pinches con prisa, nadie os mira dos veces.", { xp: 3, comida: 2, cmarca: "dentro" },
                "Os confunden con pinches y os toca fregar. Y pelear con lo que vive en el fregadero.", { combate: "cubo" }),
              o("Que Nieve os cuele", "Nieve abre una ventana con una horquilla en dos segundos. «Lo difícil es no robar nada al pasar.»", { xp: 4, cmarca: "dentro" }, { si: "socia" }),
              o("Enseñar el salvoconducto", "El mayordomo palidece al ver el sello inquisitorial. Os ofrece vino. Sin ajo.", { xp: 3, cmarca: "dentro" }, { si: "trato" })] },
          medio: { titulo: "La puja",
            texto: "En el salón, máscaras pujando en susurros. El Corazón late en una urna de cristal. «¡Quinientas coronas!», ofrece una dama con anillos de esmeralda.",
            opciones: [
              o("Pujar (−25 po c/u)", "Gana vuestra puja. El Marqués sonríe: «Vendido… y ahora, devolvedlo.» Era una trampa.", { oro: -25, xp: 4, cmarca: "pujado" }),
              t("Cambiar la urna por una falsa", SAB, 14, "Un pase de manos perfecto. El Corazón late ya en vuestra mochila.", { xp: 7, cmarca: "cambiazo" },
                "La urna falsa suena a hueca. Cien máscaras se giran hacia vosotros.", { almaTodos: -3, cmarca: "descubiertos" }),
              t("Observar a los pujadores", SAB, 11, "Una máscara no puja: vigila. En su manga, una nota: «{pista}»", { cpista: 1, xp: 4 }, "Todas las máscaras se parecen. Os mareáis.", { xp: 1 })] },
          antesJefe: { titulo: "Las máscaras caen",
            texto: "Se apagan las velas. Cuando vuelven a encenderse, todos los invitados llevan la misma máscara: la vuestra. El Marqués ríe desde el balcón.",
            opciones: [
              t("Romper los espejos", FUE, 12, "Sin reflejos, el hechizo de las máscaras se cae a trozos.", { xp: 4, cmarca: "espejos" }, "Siete años de mala suerte y unos cuantos cortes.", { almaTodos: -2 }),
              t("Gritar vuestros verdaderos nombres", CAR, 12, "Las máscaras falsas se agrietan con cada nombre. El Marqués deja de reír.", { xp: 5, almaTodos: 3 }, "Os sale un hilillo de voz. Las máscaras se ríen con vuestra risa.", { xp: 1 })],
            variantes: [{ si: "cambiazo", texto: "El Corazón late en vuestra mochila. El Marqués lo nota al fin: «Ladrones en mi casa… qué apropiado.» Y se apagan las velas." }] } } },
      { nombre: "La Cámara del Pico",
        relato: "El Corazón ha acabado en el Pico Cenizo, en la cámara acorazada que los enanos construyeron para guardar lo que no debe salir. Allí lo ha llevado quien orquestó todo.",
        jefe: { nombre: "El Guardián de la Cámara", clave: "golem",
          texto: "El gólem de la Cámara se pone en pie con el Corazón incrustado en el pecho. Late en rojo, al ritmo de vuestra culpa.",
          victoria: "El gólem se apaga. El Corazón cae, tibio, en vuestras manos. Todos los muertos de Valdren parecen contener el aliento.",
          variantes: [{ si: "despertar", nombre: "Ignárax, el durmiente", clave: "dragon",
            texto: "La explosión ha despertado a Ignárax, que dormía sobre la Cámara. El dragón quiere el Corazón para su tesoro. Y a vosotros, de cena.",
            victoria: "Ignárax cae sobre la puerta reventada. Entre sus garras, el Corazón late tibio. Todos los muertos de Valdren contienen el aliento." }] },
        escenas: {
          intro: { titulo: "La puerta de las siete llaves",
            texto: "La Cámara tiene siete cerraduras y ninguna llave. En la piedra, una advertencia en enano: «Lo que aquí se guarda, aquí se queda».",
            opciones: [
              t("Forzar las cerraduras", INT, 14, "Siete clics. Ni un rasguño.", { xp: 6 }, "La sexta cerradura escupe ácido.", { almaTodos: -3 }),
              t("Volar la puerta", FUE, 13, "Pólvora enana. La puerta y media montaña dicen adiós. Algo ruge arriba.", { xp: 4, cmarca: "despertar" },
                "La explosión os tumba a vosotros. Y despierta algo muy grande.", { almaTodos: -3, cmarca: "despertar" })],
            variantes: [{ si: "socia", texto: "Nieve silba ante la puerta de las siete cerraduras. «Esto es arte. Dadme un minuto y no me miréis.»",
              opciones: [o("Darle su minuto", "Siete clics y una reverencia. «De nada.»", { xp: 6, curaPct: 0.2 }),
                t("Volar la puerta igualmente", FUE, 13, "Nieve se tapa los oídos y os llama bárbaros. La puerta salta. Algo ruge arriba.", { xp: 4, cmarca: "despertar" }, "La explosión os tumba. Y despierta algo muy grande.", { almaTodos: -3, cmarca: "despertar" })] }] },
          medio: { titulo: "El latido",
            texto: "Desde lo hondo de la Cámara se oye el Corazón latir. Con cada latido, los huesos de los enanos muertos se mueven un poco en sus nichos.",
            opciones: [
              t("Rezar por los enanos muertos", SAB, 12, "Los huesos se aquietan. Uno os deja su hacha a modo de agradecimiento.", { xp: 4, botin: true }, "Los huesos no os escuchan. Siguen moviéndose.", { xp: 1 }),
              o("Correr", "Corréis por los pasillos. Os cansáis, pero ganáis tiempo.", { almaTodos: -2, xp: 3 }),
              t("Seguir el rastro del culpable", SAB, 13, "Huellas recientes en el polvo, y algo más: «{pista}»", { cpista: 1, xp: 4 }, "El polvo se ha asentado. Nada.", { xp: 1 })] },
          antesJefe: { titulo: "La escolta del inquisidor",
            texto: "Ante la última puerta os alcanza Severo Caldén con su escolta. «El Corazón está ahí dentro. Sacadlo, dádmelo, y vuestros crímenes serán olvidados.»",
            opciones: [
              o("Aceptar su escolta", "Sus hombres van delante. Los primeros golpes del guardián serán para ellos.", { xp: 3, cmarca: "escolta" }),
              t("Rechazarlo", CAR, 12, "«Esto lo terminamos nosotros.» Severo duda… y se aparta.", { xp: 4, cmarca: "solos" }, "Severo se encoge de hombros. «Entonces, morid primero.»", { xp: 1, cmarca: "solos" }),
              t("Dejarlo encerrado fuera", INT, 13, "Cerráis la puerta tras vosotros. Lo que pase dentro, es solo vuestro.", { xp: 5, cmarca: "encerrado" }, "Se cuela por la rendija. Os mira con desconfianza.", { xp: 1 })] } } },
      { nombre: "Lo que los muertos sueñan",
        relato: "El Corazón no mantenía dormidos a los muertos: los protegía de algo que los llama desde abajo. Bajo la Cámara hay una grieta, y los muertos de Valdren bajan por ella en fila.",
        jefe: { nombre: "Nhazgul, el que llama a los muertos", texto: "En el fondo del vacío, el Ojo se abre. Para eso querían el Corazón: para dárselo de comer. Nhazgul os mira como a un postre.",
          victoria: "El Ojo se cierra. Los muertos de Valdren dan media vuelta y suben, despacio, a seguir durmiendo." },
        escenas: {
          intro: { titulo: "La procesión",
            texto: "Una fila de muertos baja por la grieta: reyes, campesinos, enanos, un perro. No os miran. Uno lleva la cara de alguien que conocisteis.",
            opciones: [
              t("Seguir la procesión", SAB, 12, "Los muertos conocen el camino. Bajáis sin un tropiezo.", { xp: 5, comida: 1 }, "Un muerto os pisa. Pesa más de lo que parece.", { almaTodos: -2, xp: 2 }),
              t("Despertar al conocido", CAR, 13, "Os reconoce un instante. «Daos prisa.» Y os da su última moneda, que brilla.", { xp: 6, bendicion: 1 }, "Os mira sin veros y sigue bajando.", { xp: 2 })] },
          medio: { titulo: "El precio del Corazón",
            texto: "El Corazón late más fuerte aquí abajo. Una voz os ofrece un trato: «Dádmelo y os devolveré a vuestros muertos. A todos.»",
            opciones: [
              t("Negarse", SAB, 13, "La voz se calla, ofendida. El Corazón brilla más.", { xp: 6, bendicion: 1 }, "La voz insiste toda la noche. No pegáis ojo.", { almaTodos: -3 }),
              o("Escuchar su oferta", "Os enseña a quien perdisteis. Volver a mirar al frente os cuesta un trozo de alma.", { maxTodos: -2, xp: 8, pm: 5 })] },
          antesJefe: vigilia("El Ojo os ve. El Corazón tiembla en vuestras manos como un pájaro asustado. Podéis usarlo de escudo… o de arma.", [
            o("Usar el Corazón de escudo", "El rubí os envuelve en una luz roja y tibia.", { curaPct: 0.5, xp: 4, cmarca: "escudo" }),
            t("Lanzar el Corazón contra el Ojo", FUE, 14, "El Corazón estalla contra el Ojo como un sol pequeño.", { xp: 8, cmarca: "lanzado" }, "Falláis. El Corazón rebota y vuelve rodando, ofendido.", { xp: 2 })]) } }
    ],
    ayudas: [
      { si: "gorgo_furioso", acto: 0, efecto: "fuerte", valor: 2, texto: "Gorgo os esperaba con un diente roto y muchas ganas de venganza." },
      { si: "gorgo_herido", acto: 0, efecto: "dano", valor: 8, texto: "Nieve le recuerda a Gorgo el dedo que le debe. Literalmente." },
      { si: "catalogo", acto: 1, efecto: "debilita", valor: 3, texto: "Sin catálogo, los muertos del Archivero no saben a quién obedecer." },
      { si: "ficha", acto: 1, efecto: "aturde", valor: 1, texto: "El Archivero relee su propia ficha y duda un turno entero." },
      { si: "espejos", acto: 2, efecto: "maldice", valor: 99, texto: "Sin espejos, el Marqués no encuentra su cara: recibe más daño." },
      { si: "descubiertos", acto: 2, efecto: "fuerte", valor: 2, texto: "Cien invitados enmascarados jalean a su anfitrión." },
      { si: "escolta", acto: 3, efecto: "dano", valor: 10, texto: "La escolta de Severo carga primero. No vuelve ninguno, pero el guardián lo nota." },
      { si: "lanzado", acto: 4, efecto: "dano", valor: 15, texto: "El Corazón arde en la pupila del Ojo." },
      { si: "escudo", acto: 4, efecto: "debilita", valor: 3, texto: "La luz del Corazón desvía la mirada del Ojo." }],
    eventos: [
      { id: "re_inquisicion", actos: [0, 1, 2], si: "fugitivos", titulo: "Los perros de la Inquisición",
        texto: "Ladridos en el bosque: la Inquisición os sigue la pista con perros. Por el olor, han traído también a un trol domado.",
        opciones: [t("Cruzar el río para borrar el rastro", SAB, 12, "Los perros pierden el olor en la orilla.", { xp: 4 }, "Os encuentran a medio cruzar.", { combate: "lobo" }),
          o("Dejarles un regalo falso", "Les dejáis vuestras capas viejas río abajo. Siguen a las capas.", { xp: 3 })] },
      { id: "re_copo", actos: [2, 3], si: "nieve_entregada", titulo: "Un copo de papel",
        texto: "Al despertar os falta una bolsa de monedas. En su lugar, un copo de nieve de papel, perfectamente recortado.",
        opciones: [o("Guardar el copo", "Es bonito. Caro, pero bonito.", { oro: -6, xp: 3 }),
          t("Buscarla", SAB, 14, "No la encontráis a ella, pero sí vuestra bolsa, con una nota: «Estamos en paz».", { xp: 5, moral: 1, cquita: "nieve_entregada" }, "Nieve no se deja encontrar.", { xp: 1 })] }],
    final: { titulo: "El Corazón en vuestras manos", fondo: "guarida",
      texto: "El rubí late, tibio y paciente. La catedral lo espera, Severo lo exige y la parte más oscura de vosotros susurra que unas manos tan valientes merecen un reino.",
      opciones: [
        { txt: "Devolverlo a la catedral", final: "reliquia_catedral" },
        { txt: "Entregárselo a Severo Caldén", final: "reliquia_severo", si: "trato|escolta" },
        { txt: "Romperlo: que los muertos duerman sin dueño", final: "reliquia_roto", si: "verdad_nieve|catalogo|lanzado" },
        { txt: "Quedároslo y gobernar a los que duermen", final: "reliquia_corona" }] },
    finales: {
      reliquia_catedral: { titulo: "El Corazón vuelve a casa", texto: [
        "Devolvéis el Corazón a la catedral a plena luz del día, ante la multitud que os quería ahorcar. Ahora os tiran flores, que pesan menos.",
        "Los muertos de Valdren vuelven a dormir. Algunos, dicen, sonríen."] },
      reliquia_severo: { titulo: "La paz de la Inquisición", texto: [
        "Severo recibe el Corazón con una reverencia. Vuestros crímenes se olvidan; los suyos, también.",
        "Al año, la Inquisición gobierna Valdren con un ejército que nunca duerme ni come. Cada invierno os manda una carta de agradecimiento. Da escalofríos."] },
      reliquia_roto: { titulo: "El sueño sin dueño", texto: [
        "Rompéis el rubí contra el altar. Un suspiro recorre todas las tumbas del reino.",
        "Los muertos ya no necesitan guardián: duermen porque quieren. Nadie volverá a robarles el sueño, aunque los sacristanes se han quedado sin trabajo."] },
      reliquia_corona: { titulo: "Reyes de los que duermen", texto: [
        "Os quedáis el Corazón. Al principio solo lo usáis para que los muertos os traigan la cena.",
        "Luego para que guarden las murallas. Luego para que voten. Valdren tiene un gobierno muy estable: nadie se queja, porque nadie respira."] } },
    codas: [
      { texto: "La catedral cambió todas sus cerraduras. Por si acaso, también al sacristán." },
      { si: "socia", texto: "Nieve Saltaluz abrió una escuela de cerrajería en la capital. Se aprueba al salir del aula sin que ella te robe la bolsa." },
      { si: "nieve_entregada", texto: "Nieve escapó de la Inquisición a la semana. Desde entonces, cada vez que perdéis algo, encontráis un copo de nieve de papel." },
      { si: "trato", texto: "Severo Caldén archivó vuestro caso con una nota al margen: «Útiles. Vigilar»." },
      { si: "fugitivos", texto: "Los carteles con vuestras caras siguen clavados en algunos árboles del bosque. Los niños les pintan bigotes." },
      { si: "marques", texto: "Las máscaras del Marqués se venden en el mercado como recuerdo. Algunas, de noche, todavía sonríen." },
      { si: ["acierto", "t0"], texto: "Fray Odo confesó entre lágrimas: le prometieron resucitar a su madre. Ahora barre la catedral en silencio, con grilletes de seda." },
      { si: ["acierto", "t1"], texto: "Severo Caldén fue juzgado por su propia Inquisición. Se condenó a sí mismo con una eficacia admirable." },
      { si: ["acierto", "t2"], texto: "Dama Rosalind Vey perdió sus esmeraldas, sus títulos y su agua de rosas. Ahora vende flores en la plaza. Se le da bien." },
      { si: "error|huido|sinacusar", texto: "Quien abrió la catedral nunca pagó. A veces alguien deja una vela encendida a vuestro nombre. No es un homenaje." }]
  });

  /* =====================================================================================
     3 · LA PESTE GRIS: una plaga que hace caminar a los enfermos hacia el norte, y una secta que lo celebra.
     ===================================================================================== */
  registrar({
    clave: "peste", titulo: "La Peste Gris",
    opcion: "Seguir el rastro de una plaga",
    gancho: "Los enfermos de la Peste Gris se levantan de noche y caminan dormidos hacia el norte. Alguien tiene que ir a ver qué les llama.",
    crimen: "la Peste Gris", rival: { nombre: "Ysolde" },
    origen: { titulo: "Un funeral sin muerto", fondo: "aldea",
      texto: "Enterráis a Berta, la panadera de Villabruma. A mitad del responso, alguien llama desde dentro del ataúd. Tres golpes. Silencio. Otros tres.",
      opciones: [
        t("Abrir el ataúd", FUE, 11, "Berta se incorpora, gris como la ceniza, y señala al norte antes de caer otra vez. Ahora del todo.", { xp: 3, cmarca: "senal" },
          "La tapa se resiste. Cuando cede, el ataúd está vacío y la tierra de alrededor, removida.", { xp: 1, cmarca: "vacio" }),
        o("Quemar el ataúd sin abrirlo", "Las llamas suben grises y huelen a incienso dulce. El pueblo os mira con miedo… y con respeto.", { xp: 2, moral: -1, cmarca: "fuego" }),
        t("Llamar a la médica de la peste", SAB, 11, "Una figura con máscara de cuervo aparta a la gente. «Me llamo Ysolde. Por fin alguien con sentido común.»", { companero: "ysolde", cmarca: "ysolde", xp: 2 },
          "La médica llega tarde y de mal humor. «Os buscaré en el camino. Si seguís vivos.»", { cmarca: "ysolde_tarde" })] },
    sospechosos: [
      { nombre: "Ysolde Picocuervo", desc: "la médica de la máscara de cuervo", pistas: [
        "Las semillas de la peste se guardaban en frascos de botica con tapón de cera negra.",
        "Quien la siembra lleva guantes largos: nunca toca a los enfermos con la piel.",
        "Vieron una sombra con pico de pájaro junto al pozo de Villabruma la noche antes del brote."] },
      { nombre: "El abad Ansgar", desc: "el abad que bendice los pozos", pistas: [
        "El agua de los pozos enfermos estaba bendecida… con algo más que agua bendita.",
        "El sembrador lleva un rosario de cuentas grises, como la ceniza de la peste.",
        "La peste brotó en todas las aldeas que el abad visitó en primavera."] },
      { nombre: "Mirta la molinera", desc: "la molinera de las manos enharinadas", pistas: [
        "La peste viajó en sacos de harina: los primeros enfermos comían pan.",
        "En el polvo gris de la peste hay restos de cáscara de trigo.",
        "El sembrador tiene las uñas blancas, siempre manchadas de polvo."] }],
    acusacion: { titulo: "¿Quién siembra la peste?",
      texto: "El viento del Pico trae ceniza gris. La peste no nació sola: alguien la sembró en los pozos, en el pan y en las aldeas. Antes de subir, decidid a quién señaláis.",
      acierto: "{acusado} deja caer la máscara de inocencia. Confiesa entre toses y os entrega sus notas: cómo se siembra la peste… y cómo se corta.",
      error: "{acusado} llora, jura y os maldice. Es inocente. Y mientras discutís, el verdadero sembrador sube al Pico con una cesta de frascos.",
      trampa: "Dejáis un frasco falso de «cura» en el camino. Quien vuelve a por él de noche, con guantes, es {traidor}.",
      nadie: "No señaláis a nadie. La peste tampoco señala: entra donde quiere.",
      ayudaOk: "Con las notas del sembrador, sabéis dónde está enferma la bestia.",
      ayudaKo: "El sembrador llegó antes: la bestia respira con más fuerza." },
    actos: [
      { nombre: "Los sonámbulos",
        relato: "La Peste Gris empieza con una tos seca y acaba con los enfermos caminando dormidos hacia el norte, siempre hacia el norte. Nadie que los haya seguido ha vuelto.",
        jefe: { nombre: "Grisáceo, el trol apestado", texto: "El trol del puente también ha enfermado: le cubren costras grises que se regeneran más rápido que la piel. Tose esporas.",
          victoria: "El trol se derrumba y deja de toser. Entre sus costras encontráis un frasco vacío con tapón de cera negra." },
        escenas: {
          medio: { titulo: "La fila del norte",
            texto: "Por el camino desfila una fila de sonámbulos grises, en silencio, con los ojos abiertos. Entre ellos camina un niño descalzo.",
            opciones: [
              t("Despertar al niño", SAB, 12, "Le ponéis vuestra capa y abre los ojos. «Me llamaba una señora sin cara.»", { xp: 4, moral: 1, cmarca: "nino" }, "El niño se suelta y sigue andando. Duele más que una herida.", { xp: 1 }),
              t("Seguirlos a distancia", SAB, 11, "Los sonámbulos esquivan cada trampa como si alguien les guiara. Imitándolos, os ahorráis disgustos.", { xp: 3, comida: 1 }, "Os adelantáis y caéis en un cepo que ellos esquivaron.", { alma: -3 }),
              o("Taparse la boca y apartarse", "Mejor no respirar ese aire. Los veis alejarse hacia el norte.", { xp: 1 })],
            variantes: [{ si: "ysolde", texto: "Ysolde se agacha junto a una fila de sonámbulos grises. «Fascinante. Y terrible. Necesito una muestra.» Entre ellos camina un niño descalzo.",
              opciones: [
                t("Despertar al niño", SAB, 12, "Le ponéis vuestra capa y abre los ojos. «Me llamaba una señora sin cara.»", { xp: 4, moral: 1, cmarca: "nino" }, "El niño se suelta y sigue andando.", { xp: 1 }),
                t("Ayudar a Ysolde con las muestras", INT, 12, "Raspáis ceniza de las uñas de un sonámbulo. Ysolde la guarda como si fuera oro.", { xp: 4, cmarca: "muestras" }, "La ceniza os hace toser toda la tarde, pero la conseguís.", { almaTodos: -2, cmarca: "muestras" })] }] },
          antesJefe: { titulo: "El puente gris",
            texto: "El puente del barranco está cubierto de ceniza. Bajo él, el trol tose; los sonámbulos le pasan al lado como si no existiera. A vosotros sí os ve.",
            opciones: [
              o("Quemar la ceniza del puente", "El fuego gris prende y el trol aúlla: las costras le arden.", { xp: 3, cmarca: "puente_quemado" }),
              t("Cruzar entre los sonámbulos", SAB, 13, "Imitáis su paso lento. El trol duda, y sois vosotros quienes elegís dónde empieza la pelea.", { xp: 5, cmarca: "emboscada" }, "Tosed una vez. Solo una. Basta.", { xp: 1 }),
              o("Darle un remedio de Ysolde", "Ysolde lanza un frasco a la boca del trol. «A ver qué pasa.» Pasa que vomita un minuto entero.", { xp: 4, cmarca: "vomito" }, { si: "ysolde" })] } } },
      { nombre: "El Primer Enfermo",
        relato: "En la Cripta de los Reyes Olvidados, la ceniza cubre el suelo como nieve. Los sonámbulos bajan allí a dormir entre los reyes. Alguien les canta una nana.",
        jefe: { nombre: "Malakar, el Primer Enfermo", texto: "Malakar fue el primer enfermo de la Peste Gris, hace mil años. La enfermedad le gustó tanto que se quedó a vivir en ella.",
          victoria: "El liche se deshace en ceniza gris. En la ceniza, un nombre escrito con un dedo: «Hermandad del Último Aliento»." },
        escenas: {
          intro: { titulo: "Una nana en la cripta",
            texto: "Desde lo hondo llega una nana. Los sonámbulos duermen en los nichos de los reyes, abrazados a los huesos. Respiran despacio, muy despacio.",
            opciones: [
              t("Seguir la nana", SAB, 12, "La voz se calla al acercaros, pero deja atrás una lámpara con aceite.", { xp: 3, comida: 1 }, "La nana os da sueño. Despertáis tumbados en un nicho.", { almaTodos: -2 }),
              t("Contar a los dormidos", INT, 11, "Ciento doce. Todos con la misma marca gris en la muñeca: un ojo cerrado.", { xp: 4, cmarca: "marca_ojo" }, "Perdéis la cuenta. Y el ánimo.", { xp: 1 })] },
          medio: { titulo: "La Hermandad del Último Aliento",
            texto: "Monjes con velos grises recogen el aliento de los dormidos en frascos. «Cada suspiro es una ofrenda», dice su superiora, Madre Velo.",
            opciones: [
              t("Romper los frascos", FUE, 12, "Los suspiros escapan y vuelven a sus dueños. Varios dormidos despiertan tosiendo.", { xp: 5, moral: 1, cmarca: "frascos" }, "Madre Velo os sopla ceniza a la cara.", { almaTodos: -3 }),
              t("Hacerse pasar por novicios", CAR, 13, "Os dan velo y frasco. En la sala capitular oís algo: «{pista}»", { cpista: 1, xp: 5, cmarca: "novicios" }, "Los velos grises os quedan fatal. Os descubren.", { combate: "esqueleto" }),
              t("Preguntar por la cura", CAR, 11, "«¿Curar? Esto es la cura. La vida es la enfermedad.» Madre Velo os deja ir, divertida.", { xp: 2 }, "Madre Velo os ignora y sigue cantando.", { xp: 1 })] },
          antesJefe: { titulo: "El lecho de ceniza",
            texto: "Malakar descansa en un lecho de ceniza respirando el aliento de cien enfermos. Abre un ojo: «Llegáis tarde. Ya respiro por ellos.»",
            opciones: [
              t("Despertar a los dormidos", CAR, 13, "Gritáis sus nombres. Uno a uno despiertan y le roban el aire al liche.", { xp: 6, cmarca: "despiertos" }, "Ni se inmutan. Respiran para él.", { xp: 1 }),
              t("Abrir las troneras", INT, 12, "Entra aire fresco. Malakar tose por primera vez en mil años.", { xp: 5, cmarca: "aire" }, "Las troneras están tapiadas con huesos.", { xp: 1 }),
              o("Echarle el remedio de Ysolde", "Ysolde ha preparado algo con las muestras. Lo arrojáis al lecho: la ceniza se vuelve barro.", { xp: 6, cmarca: "remedio" }, { si: "muestras" })] } } },
      { nombre: "El Barón de la Cura",
        relato: "Lord Varkhul vende la cura de la Peste Gris en su castillo: un frasquito por cada hijo, cada tierra, cada alma. Los ricos hacen cola. Los pobres, fila hacia el norte.",
        jefe: { nombre: "Varkhul, el Barón de la Cura", texto: "Varkhul se limpia los labios con un pañuelo gris. «¿La cura? Es mi sangre. Un sorbo os protege… y os hace míos.»",
          victoria: "El Barón cae. Sus frascos de cura se rompen: sangre de vampiro, nada más. Las colas se disuelven en silencio." },
        escenas: {
          intro: { titulo: "La cola de la cura",
            texto: "Ante el castillo, una cola de nobles con pañuelos en la boca. Un mayordomo reparte frasquitos rojos a cambio de escrituras. «Cura garantizada», canturrea.",
            opciones: [
              t("Probar un frasco", SAB, 13, "Sabe a hierro. Sangre. Lo escupís a tiempo y entendéis el negocio.", { xp: 4, cmarca: "sangre" }, "Lo tragáis. Os sentís bien. Demasiado bien. Y con sed.", { maxTodos: -1, pm: 4, cmarca: "mordidos" }),
              t("Avisar a la cola", CAR, 12, "Algunos os escuchan y se van. Una dama os da su escritura: «Mejor en vuestras manos».", { xp: 4, oro: 10, moral: 1 }, "Os abuchean: os estáis colando.", { xp: 1 }),
              t("Robar frascos para estudiarlos", SAB, 12, "Tres frascos en la manga. El mayordomo cuenta mal.", { xp: 3, pocion: 1 }, "El mayordomo cuenta bien.", { combate: "armadura" })] },
          medio: { titulo: "Ysolde en el castillo", pnj: "forastero",
            texto: "Ysolde Picocuervo os espera en la biblioteca del Barón, entre tratados de medicina. «He descubierto qué es la peste. No os va a gustar.»",
            opciones: [
              o("Escucharla", "«No es una enfermedad: es una llamada. Algo, al norte, respira por los enfermos.»", { xp: 4, cmarca: "llamada" }),
              t("Observarla mientras habla", SAB, 13, "Algo no encaja. Os fijáis en un detalle: «{pista}»", { cpista: 1, xp: 4, cmarca: "desconfianza" }, "No veis nada raro. Quizá solo es rara.", { xp: 1 }),
              o("Pedirle que os acompañe", "«Pensé que nunca lo pediríais.» Se ajusta la máscara y se une.", { companero: "ysolde", xp: 2, cmarca: "ysolde" }, { si: "!ysolde" })],
            variantes: [{ si: "ysolde", texto: "De noche, en la biblioteca del Barón, Ysolde cierra un tratado de golpe. «Ya sé qué es la peste. No os va a gustar.»" }] },
          antesJefe: { titulo: "La sala de sangrías",
            texto: "En la sala de sangrías, decenas de enfermos donan sangre a cambio de cura. El Barón bebe de cada copa. «Una cadena perfecta», sonríe.",
            opciones: [
              t("Liberar a los donantes", FUE, 12, "Rompéis las correas. Los donantes huyen y el Barón se queda sin cena.", { xp: 5, moral: 1, cmarca: "donantes" }, "Las correas son de plata… y os quemáis vosotros.", { almaTodos: -2 }),
              t("Envenenar las copas", INT, 13, "Ajo destilado en cada copa. El Barón brinda contento. Qué pena.", { xp: 6, cmarca: "ajo" }, "Se os cae el frasco. Toda la sala huele a ajo.", { xp: 1 })] } } },
      { nombre: "La Bestia Gris",
        relato: "Al norte, en el Pico Cenizo, la peste nace del aliento de Ignárax. El dragón duerme enfermo y, cada vez que exhala, la ceniza gris viaja con el viento hasta las aldeas.",
        jefe: { nombre: "Ignárax, la Bestia Gris", texto: "Ignárax tiene las escamas grises y los ojos en blanco. Respira por los sonámbulos que duermen a su alrededor. Cuando os ve, deja de respirar por ellos.",
          victoria: "El dragón cae y su último aliento es limpio. Al sur, en mil aldeas, los enfermos despiertan a la vez y preguntan qué día es." },
        escenas: {
          intro: { titulo: "El viento gris",
            texto: "La ceniza cae como nieve en el Pico. Los sonámbulos se tumban alrededor de la cueva del dragón y respiran a su ritmo: él inspira, ellos exhalan.",
            opciones: [
              o("Taparse la boca y avanzar", "Un paño húmedo, mucha fe y pasitos cortos.", { xp: 3, comida: -1 }),
              t("Despertar a algunos dormidos", CAR, 13, "Tres despiertan y huyen montaña abajo. Uno os da su amuleto de la suerte.", { xp: 5, bendicion: 1, moral: 1 }, "Os miran sin veros. Respiran más fuerte.", { almaTodos: -2 })],
            variantes: [{ si: "nino", texto: "Entre los sonámbulos del Pico está el niño descalzo del camino, despierto. «La señora sin cara vive aquí. Os enseño por dónde.»",
              opciones: [o("Seguir al niño", "Os guía por un atajo y desaparece antes de que podáis darle las gracias.", { xp: 5, curaPct: 0.3 })] }] },
          medio: { titulo: "El laboratorio escondido",
            texto: "En una cueva lateral, un laboratorio: alambiques, frascos de cera negra y diarios. Alguien lleva meses cultivando la peste aquí.",
            opciones: [
              t("Leer los diarios", INT, 12, "Firmados con una inicial. Y una pista: «{pista}»", { cpista: 1, xp: 5 }, "Letra de médico: ilegible.", { xp: 1 }),
              t("Destruir el laboratorio", FUE, 11, "Cristales rotos y humo gris. Sea quien sea, tendrá que empezar de cero.", { xp: 4, cmarca: "laboratorio" }, "Un alambique estalla en vuestra cara. Pero el laboratorio cae.", { almaTodos: -3, cmarca: "laboratorio" }),
              o("Llevarse los reactivos", "Ingredientes caros. Cualquier boticario pagaría bien.", { oro: 15 })],
            variantes: [{ si: ["ysolde", "t0"], texto: "Ysolde se queda muy quieta ante un laboratorio escondido: alambiques, frascos de cera negra, diarios. «No toquéis nada», dice. Demasiado rápido." }] },
          antesJefe: { titulo: "La cueva del aliento",
            texto: "Ignárax duerme con los ojos abiertos. Cada respiración suya mueve cien pechos dormidos. Si lo despertáis de golpe, quizá se los lleve con él.",
            opciones: [
              t("Sacar antes a los dormidos", SAB, 13, "Uno a uno, los arrastráis fuera. Agotador, pero nadie morirá con él.", { xp: 6, almaTodos: -2, cmarca: "salvados" }, "Solo sacáis a unos pocos antes de que el dragón se mueva.", { xp: 2 }),
              o("Atacar mientras duerme", "Sin ceremonias. A veces la ceremonia es lo que mata.", { xp: 3, cmarca: "sorpresa" }),
              o("Darle el remedio de Ysolde", "El remedio le cae en las fauces. Ignárax despierta tosiendo, gris y débil.", { xp: 5, cmarca: "curado" }, { si: "remedio" })] } } },
      { nombre: "El que respira",
        relato: "Bajo la cueva del dragón, la grieta. Por ella sube un aliento frío: lo que respiraba por Ignárax, por los sonámbulos y quizá por vosotros. La peste tenía dueño.",
        jefe: { nombre: "Nhazgul, el Último Aliento", texto: "El Ojo se abre en el vacío. Por fin entendéis la peste: Nhazgul respira por los vivos para no tener que despertar del todo.",
          victoria: "El Ojo se cierra y Valdren entero toma aire a la vez, como al salir de debajo del agua." },
        escenas: {
          intro: { titulo: "Ceniza que sube",
            texto: "Aquí la ceniza gris sube en lugar de caer. Los pulmones se os llenan de un aire que no es vuestro. Cada paso cuesta un suspiro.",
            opciones: [
              t("Contener la respiración y bajar", FUE, 13, "Bajáis a pulmón. Arriba, la ceniza os pierde la pista.", { xp: 6 }, "Respiráis sin querer. Os cuesta un trozo de alma.", { maxTodos: -1, xp: 3 }),
              t("Respirar despacio, sin miedo", SAB, 12, "Aprendéis a respirar con el vacío, no contra él.", { xp: 5, pm: 4 }, "Os mareáis y caéis varios metros.", { almaTodos: -3 })] },
          medio: { titulo: "Madre Velo",
            texto: "Madre Velo reza ante el Ojo con todos sus frascos de suspiros. «Le daremos el aliento de Valdren entero y por fin dormirá en paz.»",
            opciones: [
              t("Romper sus frascos", FUE, 13, "Mil suspiros escapan hacia arriba. Madre Velo se queda sin voz.", { xp: 7, cmarca: "velo" }, "Ella sopla y os deja sin aire.", { almaTodos: -4 }),
              t("Convencerla", CAR, 14, "«¿Y si despierta del todo?» Se le cae el velo y se marcha llorando.", { xp: 8, moral: 1 }, "No os escucha: canta.", { xp: 2 })] },
          antesJefe: vigilia("El Ojo inspira y todo el vacío se inclina hacia él. Os queda aire para un grito, una plegaria o un plan.", [
            t("Taparle el aliento con ceniza de dragón", INT, 13, "El Ojo tose. Un Ojo tosiendo da menos miedo.", { xp: 6, cmarca: "tos" }, "La ceniza se os vuela a la cara.", { almaTodos: -2 })]) } }
    ],
    ayudas: [
      { si: "puente_quemado", acto: 0, efecto: "dano", valor: 8, texto: "Las costras grises del trol arden como yesca." },
      { si: "vomito", acto: 0, efecto: "debilita", valor: 3, texto: "El trol aún vomita el remedio de Ysolde: golpea sin fuerza." },
      { si: "emboscada", acto: 0, efecto: "aturde", valor: 1, texto: "Cruzasteis entre los sonámbulos: el trol no os ve llegar." },
      { si: "despiertos", acto: 1, efecto: "debilita", valor: 3, texto: "Sin el aliento de los dormidos, Malakar se ahoga." },
      { si: "aire", acto: 1, efecto: "maldice", valor: 99, texto: "El aire limpio le quema por dentro: recibe más daño." },
      { si: "remedio", acto: 1, efecto: "dano", valor: 10, texto: "La ceniza del lecho es barro: Malakar se hunde." },
      { si: "mordidos", acto: 2, efecto: "fuerte", valor: 2, texto: "La sangre del Barón os llama: os cuesta golpearle." },
      { si: "ajo", acto: 2, efecto: "maldice", valor: 99, texto: "El ajo de las copas le quema la garganta." },
      { si: "donantes", acto: 2, efecto: "debilita", valor: 3, texto: "Sin donantes, el Barón está hambriento y débil." },
      { si: "curado", acto: 3, efecto: "aturde", valor: 1, texto: "El remedio de Ysolde deja a Ignárax tosiendo un turno entero." },
      { si: "sorpresa", acto: 3, efecto: "dano", valor: 10, texto: "Le atacáis dormido." },
      { si: "velo", acto: 4, efecto: "dano", valor: 12, texto: "Los suspiros liberados golpean al Ojo desde dentro." },
      { si: "tos", acto: 4, efecto: "debilita", valor: 3, texto: "El Ojo sigue tosiendo ceniza." }],
    eventos: [
      { id: "pe_aldea", actos: [0, 1, 2], titulo: "Una aldea en cuarentena", pnj: "tabernero",
        texto: "Una aldea con las puertas tapiadas y una cruz gris pintada. Desde dentro, alguien pide pan por una rendija.",
        opciones: [o("Pasarles comida", "Una mano gris coge el pan. Otra os devuelve una bendición escrita en un trapo.", { comida: -1, bendicion: 1, moral: 1 }),
          t("Entrar a ayudar", SAB, 13, "Cuidáis a los enfermos una noche entera. Nadie muere esa noche.", { xp: 6, moral: 1 }, "La peste os roza. Toséis gris durante días.", { maxTodos: -1, xp: 2 }),
          o("Rodear la aldea", "Hay cosas que no se pueden arreglar con una espada.", { xp: 1 })] },
      { id: "pe_ysolde", actos: [1, 2, 3], si: "ysolde", titulo: "Ysolde no duerme", pnj: "forastero",
        texto: "De madrugada, Ysolde escribe a la luz de una vela sin quitarse la máscara. Al veros, tapa el cuaderno con el brazo.",
        opciones: [t("Preguntarle qué escribe", CAR, 12, "«Una cura. O una disculpa. Aún no lo sé.» Os deja un frasco de prueba.", { pocion: 1, xp: 3 }, "«Nada que os incumba.» Apaga la vela.", { xp: 1 }),
          t("Leer el cuaderno cuando duerma", SAB, 13, "Fórmulas, dibujos de pulmones y una frase: «{pista}»", { cpista: 1, xp: 4, moral: -1 }, "Se despierta y os mira. No dice nada.", { xp: 1 })] }],
    final: { titulo: "El aire limpio", fondo: "aldea",
      texto: "La peste ha perdido su aliento, pero miles de enfermos siguen grises en las aldeas. Ysolde dice que hay cura. La Hermandad dice que hay paz. El fuego dice que hay certeza.",
      opciones: [
        { txt: "Repartir la cura de Ysolde", final: "peste_cura", si: ["muestras|remedio", "!t0|acierto"] },
        { txt: "Repartir la cura de Ysolde", final: "peste_cura_falsa", si: ["muestras|remedio", "t0", "!acierto"] },
        { txt: "Cuidar a los enfermos uno a uno", final: "peste_cuidar" },
        { txt: "Quemar las aldeas grises", final: "peste_fuego" }] },
    finales: {
      peste_cura: { titulo: "La cura de la máscara", texto: [
        "Ysolde reparte su cura aldea por aldea. Los grises recuperan el color, la tos y las ganas de quejarse.",
        "Le erigen una estatua con máscara de cuervo. Ella dice que es horrible y la visita todos los días."] },
      peste_cura_falsa: { titulo: "La cura que no lo era", texto: [
        "Ysolde reparte su cura aldea por aldea. Los enfermos despiertan… y caminan hacia el norte, más rápido que nunca.",
        "Nadie volvió a verla. En el Pico, dicen, alguien con máscara de cuervo espera a que el Ojo vuelva a tener hambre."] },
      peste_cuidar: { titulo: "Manos que no tiemblan", texto: [
        "No hay cura rápida: hay caldo, mantas y paciencia. Pasáis un invierno entero cuidando enfermos.",
        "En primavera, el último gris se levanta, os da las gracias y os roba una manzana. Está curado."] },
      peste_fuego: { titulo: "La certeza del fuego", texto: [
        "Quemáis las aldeas grises con todo lo que hay dentro. La peste muere. La gente, también.",
        "Valdren os da las gracias en voz alta. En voz baja, los niños cantan sobre vosotros una nana que no se puede repetir."] } },
    codas: [
      { texto: "En Villabruma enterraron por fin a Berta, la panadera. Esta vez no llamó." },
      { si: ["ysolde", "!t0"], texto: "Ysolde Picocuervo escribió un tratado sobre la Peste Gris. Vosotros salís en el capítulo «Pacientes difíciles»." },
      { si: "nino", texto: "El niño descalzo creció y se hizo médico. Lleva máscara de cuervo, por respeto, y botas, por experiencia." },
      { si: "fuego", texto: "Donde quemasteis el ataúd de Berta creció un rosal gris. Nadie se atreve a arrancarlo." },
      { si: "salvados", texto: "Los sonámbulos que sacasteis de la cueva del dragón fundaron una aldea. Se llama Despertar y allí nadie duerme la siesta." },
      { si: "frascos", texto: "Los frascos de la Hermandad se venden como amuletos. Si los abres, sale un suspiro. Muy decorativo." },
      { si: ["acierto", "t0"], texto: "Ysolde confesó: creó la peste buscando la cura de otra. La encerraron en una torre con un laboratorio. Sigue buscando." },
      { si: ["acierto", "t1"], texto: "El abad Ansgar fue expulsado de su orden. Ahora bendice pozos en otra comarca, vigilado por dos monjas muy grandes." },
      { si: ["acierto", "t2"], texto: "Mirta la molinera molió su última harina gris ante el tribunal. Se la hicieron comer. No le sentó bien." },
      { si: "error|huido|sinacusar", texto: "Quien sembró la peste nunca fue juzgado. Cada primavera, en algún pozo de Valdren, el agua sale un poco gris." }]
  });

  /* =====================================================================================
     4 · LA CORONA ROTA: un rey envenenado, un príncipe que se vuelve de piedra y una regente con prisa.
     ===================================================================================== */
  registrar({
    clave: "corona", titulo: "La Corona Rota",
    opcion: "Proteger a un príncipe maldito",
    gancho: "El rey ha muerto envenenado en su propio banquete y el heredero se está volviendo de piedra. Mantenerlo vivo no va a ser barato.",
    crimen: "el envenenamiento del rey", rival: { nombre: "Sir Bastian" },
    origen: { titulo: "Banquete en Altamira", fondo: "castillo",
      texto: "Os contrataron para animar el banquete del rey Edmund. A los postres, el rey cae de bruces en la tarta. Su hijo Aurel grita: tiene la mano izquierda de piedra.",
      opciones: [
        t("Sacar al príncipe de allí", FUE, 12, "Lo cargáis al hombro y saltáis por una ventana. Abajo hay un foso. Arriba, gritos de «¡Traidores!».", { xp: 4, cmarca: "principe" },
          "Salís, pero Aurel se da un golpe, y vosotros tres.", { almaTodos: -2, cmarca: "principe" }),
        t("Ponerse al servicio de la duquesa", CAR, 11, "La duquesa Morwen, regente desde hace un minuto, os paga en el acto. «Encontrad al príncipe. Vivo… preferiblemente.»", { oro: 15, cmarca: "duquesa" },
          "La duquesa os paga la mitad, «por los postres», y os manda a buscar al príncipe.", { oro: 7, cmarca: "duquesa" }),
        t("Guardar la copa del rey", INT, 12, "Envolvéis la copa en una servilleta. Huele a almendra amarga y a algo más: «{pista}»", { cpista: 1, xp: 4, cmarca: "copa" },
          "La copa se os cae y se rompe. Alguien sonríe en la mesa.", { xp: 1 })] },
    sospechosos: [
      { nombre: "La duquesa Morwen", desc: "la regente de guantes de terciopelo violeta", pistas: [
        "El veneno se compró con monedas de la tesorería de la regencia.",
        "En el borde de la copa había pelusa de terciopelo violeta.",
        "Quien envenenó al rey sabía que la regencia pasaría a su hermana."] },
      { nombre: "Maese Ilyan", desc: "el mago de la corte de barba teñida de azul", pistas: [
        "La maldición del príncipe se lanzó con tiza azul: quedan restos en su almohada.",
        "El veneno no es de botica: es alquímico, de laboratorio de mago.",
        "Alguien leyó en voz alta un hechizo de piedra en la torre del mago esa tarde."] },
      { nombre: "Guillermina, la catadora", desc: "la catadora real, que nunca enferma", pistas: [
        "Quien probó la tarta antes que el rey no cayó: estaba inmunizada.",
        "En la cocina apareció un frasco de antídoto vacío.",
        "El veneno iba en la tarta, no en el vino, y la tarta solo se tocó en las cocinas."] }],
    acusacion: { titulo: "¿Quién envenenó al rey?",
      texto: "Ante la montaña del dragón, la verdad pesa más que la armadura. El reino necesitará un culpable cuando haya un rey. Mejor que sea el de verdad.",
      acierto: "{acusado} se derrumba y confiesa. Con su confesión firmada, media guardia de la regencia se pasa a vuestro lado.",
      error: "{acusado} os mira con odio y pena. Era inocente, y el verdadero envenenador acaba de enterarse de que vais a por él.",
      trampa: "Hacéis correr que el rey sobrevivió al veneno. Solo una persona huye esa misma noche: {traidor}.",
      nadie: "Sin culpable, el reino tendrá que conformarse con un héroe. Y el envenenador, con esperar su momento.",
      ayudaOk: "La guardia que se pasó a vuestro lado distrae al enemigo.",
      ayudaKo: "El envenenador ha avisado al enemigo: os esperaba." },
    actos: [
      { nombre: "Los caminos del exilio",
        relato: "Altamira está en manos de la regente y los caminos, llenos de carteles. El príncipe Aurel se va volviendo de piedra, dedo a dedo. Dicen que en la cripta real hay quien sabe curarlo.",
        jefe: { nombre: "El trol del peaje real", texto: "Un trol con la librea de la regencia cobra peaje en el puente. Tiene orden de no dejar pasar a nadie con cara de príncipe. Y de comérselo.",
          victoria: "El trol cae al barranco con la librea puesta. En su bolsa, una orden firmada: «Ni vivo, ni de piedra»." },
        escenas: {
          medio: { titulo: "Una aldea leal",
            texto: "En una aldea del camino reconocen el sello real. El alcalde os ofrece cama y cena… y mira de reojo los carteles de recompensa.",
            opciones: [
              t("Aceptar su hospitalidad", SAB, 12, "Dormís con un ojo abierto, pero el alcalde es leal de verdad. Al alba os da provisiones.", { comida: 3, xp: 3 }, "A medianoche vuelve con medio pueblo y antorchas. Os vais sin cenar.", { xp: 1, almaTodos: -2 }),
              o("Pagar su silencio (−8 po c/u)", "El oro compra lealtad hasta la mañana. Con suerte, más.", { oro: -8, xp: 2, curaPct: 0.3 }),
              t("Que Aurel les hable", CAR, 12, "El príncipe enseña su mano de piedra. Los aldeanos se arrodillan. «Larga vida al rey.»", { xp: 5, cmarca: "aldea_leal" }, "El príncipe tartamudea. Un niño se ríe. Os vais pronto.", { xp: 1 }, { si: "principe" })],
            variantes: [{ si: "duquesa", texto: "En una aldea del camino vieron pasar al príncipe con unos encapuchados. El alcalde mira los blasones de la regencia y escupe al suelo.",
              opciones: [
                t("Interrogarlo", CAR, 12, "Sí, pasó por aquí. Iba hacia la cripta real.", { xp: 3, cmarca: "rastro_principe" }, "No suelta prenda. Pero sus ojos miran hacia la cripta.", { xp: 1 }),
                o("Amenazarlo", "Os lo cuenta todo, y os odiará siempre.", { xp: 2, moral: -1, cmarca: "rastro_principe" })] }] },
          antesJefe: { titulo: "Sir Bastian Roble", pnj: "herrero",
            texto: "En el puente os alcanza Sir Bastian Roble, capitán de la guardia, con la armadura abollada. «El rey era mi amigo. Dejadme ayudaros.»",
            opciones: [
              o("Aceptarlo", "«No os arrepentiréis.» Se pone delante, como siempre hizo con el rey.", { companero: "bastian", cmarca: "bastian", xp: 2 }),
              t("Ponerlo a prueba", SAB, 13, "Le preguntáis por la noche del banquete. Responde sin dudar, y añade: «{pista}»", { cpista: 1, companero: "bastian", cmarca: "bastian", xp: 4 },
                "Responde bien. Demasiado bien. No sabéis qué pensar.", { companero: "bastian", cmarca: ["bastian", "sospecha_bastian"] }),
              o("Rechazarlo", "«Como queráis.» Se marcha, y no parece sorprendido.", { xp: 1, cmarca: "sin_bastian" })] } } },
      { nombre: "La cripta de los reyes",
        relato: "La cripta real guarda a cuarenta reyes y a un mago: el viejo Malakar, consejero de los primeros, que quizá sepa deshacer la maldición. Si se deja preguntar.",
        jefe: { nombre: "Malakar, consejero de reyes", texto: "Malakar se levanta del sitial del consejero. «Cuarenta reyes he aconsejado. Al cuadragésimo primero le aconsejo que se quede aquí, conmigo.»",
          victoria: "El liche se derrumba. Entre sus papeles, la fórmula para romper la maldición: «Una lágrima de vampiro y el fuego de un dragón»." },
        escenas: {
          intro: { titulo: "Cuarenta coronas",
            texto: "Cada rey de la cripta está enterrado con su corona. Las cuarenta brillan en la oscuridad. Ninguna os mira con buenos ojos.",
            opciones: [
              t("Rendir homenaje a los reyes", SAB, 11, "Una corona se inclina hacia vosotros. Los muertos aprueban.", { xp: 3, bendicion: 1 }, "Los reyes no os reconocen como súbditos.", { xp: 1 }),
              o("Llevarse una corona", "Pesa como una culpa. Vale como un castillo.", { oro: 20, moral: -1, cmarca: "corona_robada" })],
            variantes: [{ si: "principe", texto: "Aurel se arrodilla ante la tumba de su abuelo. Ya tiene el brazo entero de piedra. «Si no nos damos prisa, me enterraréis aquí.»" }] },
          medio: { titulo: "El príncipe de piedra",
            texto: "Aurel ya no mueve el brazo izquierdo y esta noche la piedra le llega al hombro. «Prometedme que no me pondréis en un jardín», bromea, sin gracia.",
            opciones: [
              t("Prometérselo", CAR, 11, "Se ríe, y la piedra se detiene un poco. La risa también es un remedio.", { xp: 3, moral: 1 }, "No os sale. Él finge que no le importa.", { xp: 1 }),
              t("Buscar remedio en las tumbas", INT, 12, "Entre las ofrendas, un ungüento real contra maldiciones. Frena la piedra unos días.", { xp: 4, cmarca: "unguento" }, "Solo encontráis polvo y un ratón ofendido.", { xp: 1 }),
              t("Estudiar la maldición", INT, 13, "La piedra tiene un patrón. Quien la lanzó lo firmó a su manera: «{pista}»", { cpista: 1, xp: 5 }, "La piedra no habla.", { xp: 1 })],
            variantes: [{ si: "duquesa", texto: "Por fin dais con el príncipe, escondido entre las tumbas, con el brazo de piedra. «¿Venís a matarme de parte de mi tía?»",
              opciones: [
                o("Llevarlo ante la duquesa", "Lo atáis. Llora en silencio. La duquesa pagará bien.", { oro: 20, moral: -1, cmarca: "entregado" }),
                o("Cambiar de bando y protegerlo", "Rompéis el contrato. «La regente os perseguirá.» Lo sabéis.", { xp: 4, moral: 1, cmarca: ["principe", "renegados"], cquita: "duquesa" }),
                t("Estudiar su maldición primero", INT, 13, "Mientras él tiembla, leéis la piedra: «{pista}»", { cpista: 1, xp: 4 }, "La piedra no os dice nada.", { xp: 1 })] }] },
          antesJefe: { titulo: "El sitial del consejero",
            texto: "Malakar consulta un libro de leyes muertas. «Según el protocolo, el heredero se entierra con su padre. Yo solo cumplo el protocolo.»",
            opciones: [
              t("Discutir el protocolo", INT, 13, "Encontráis una excepción de hace tres siglos. Malakar, ofendido, la reconoce.", { xp: 6, cmarca: "protocolo" }, "El protocolo tiene más páginas que vuestra paciencia.", { xp: 1 }),
              o("Quemar el libro de leyes", "Sin ley que cumplir, el liche duda.", { xp: 3, cmarca: "sin_ley" })],
            variantes: [{ si: "entregado", texto: "Malakar mira al príncipe atado. «Lo entregáis a la regente… qué tradición tan bonita. Los traidores también acaban aquí, ¿sabéis?»" }] } } },
      { nombre: "La lágrima del vampiro",
        relato: "La fórmula pide una lágrima de vampiro. Lord Varkhul no ha llorado en trescientos años. Además, la regente le ha prometido el reino de los vivos a cambio de su ayuda.",
        jefe: { nombre: "Lord Varkhul, aliado de la regencia", texto: "Varkhul alza la copa por la regente. «Me prometió el reino de los vivos. Vosotros solo me prometéis problemas.»",
          victoria: "Varkhul cae. Al ver el sol por una grieta, por primera vez en tres siglos, una lágrima le resbala por la mejilla." },
        escenas: {
          intro: { titulo: "Las cartas de la regente",
            texto: "En el castillo, un mensajero de la regente espera respuesta. Lleva una carta sellada en violeta para Lord Varkhul.",
            opciones: [
              t("Robar la carta", SAB, 12, "Morwen promete a Varkhul el reino de los vivos a cambio de la cabeza del príncipe.", { xp: 4, cmarca: "carta" }, "El mensajero grita. Viene la guardia.", { combate: "armadura" }),
              t("Cambiar la carta", INT, 14, "Ahora la regente promete a Varkhul… un huerto de ajos. Qué despiste.", { xp: 7, cmarca: "carta_falsa" }, "Vuestra letra no se parece a la de nadie.", { xp: 1 })] },
          medio: { titulo: "Bastian, de noche", pnj: "herrero",
            texto: "De noche, Sir Bastian afila la espada mirando hacia Altamira. «El rey me pidió una cosa antes de morir. Todavía no os la puedo contar.»",
            opciones: [
              t("Insistir", CAR, 13, "«Me pidió que, si la piedra le llegaba al corazón, acabara con él antes.» Baja la cabeza.", { xp: 5, cmarca: "secreto_bastian" }, "«Todavía no.» Y sigue afilando.", { xp: 1 }),
              o("Dejarle con sus fantasmas", "Cada cual carga con lo suyo. Él, con más que nadie.", { xp: 2 }),
              t("Hacerle jurar lealtad al príncipe", SAB, 12, "Jura por Valdur con la mano en la espada. Esta vez le creéis.", { xp: 4, cmarca: "bastian_jura" }, "Jura. Pero no os mira a los ojos.", { xp: 1 }, { si: "principe" })],
            variantes: [
              { si: "sin_bastian", titulo: "Una sombra conocida",
                texto: "Sir Bastian Roble, el que rechazasteis en el puente, cena en el castillo con el mensajero de la regente. Os ve. Levanta la copa. No sonríe.",
                opciones: [
                  t("Acercarse a hablar", CAR, 13, "«Elegisteis mal en el puente. Aún podéis elegir bien.» Os da una llave del castillo.", { xp: 4, cmarca: "llave" }, "«Ya es tarde.» Se marcha con el mensajero.", { xp: 1, cmarca: "bastian_enemigo" }),
                  o("Ignorarlo", "Él tampoco os quita ojo en toda la noche.", { xp: 1, cmarca: "bastian_enemigo" })] },
              { si: "!bastian", titulo: "Una sombra conocida",
                texto: "Sir Bastian Roble cena en el castillo con el mensajero de la regente. Os mira largo rato antes de hablar: «¿También vosotros buscáis al príncipe?»",
                opciones: [
                  t("Ganárselo para vuestra causa", CAR, 12, "«El rey era mi amigo.» Deja la copa y se pone a vuestro lado.", { companero: "bastian", cmarca: "bastian", xp: 4 }, "«Ya veremos.» Se marcha.", { xp: 1, cmarca: "bastian_enemigo" }),
                  o("Mentirle", "Él sabe que mentís. Vosotros sabéis que lo sabe.", { xp: 1, cmarca: "bastian_enemigo" })] }] },
          antesJefe: { titulo: "La corte de medianoche",
            texto: "Varkhul celebra corte de medianoche con nobles pálidos. «Traedme al príncipe. Su sangre real debe de saber a historia.»",
            opciones: [
              o("Abrirse paso hasta el estrado", "Abrís hueco a espadazos entre nobles pálidos.", { xp: 4 }),
              t("Calcular la hora del alba", INT, 13, "El amanecer está a una hora: si alargáis la pelea, el sol entrará por las cortinas.", { xp: 5, cmarca: "amanecer" }, "No hay reloj, ni ventanas, ni manera de saberlo.", { xp: 1 }),
              o("Leer la carta de la regente en voz alta", "Los nobles murmuran: la regente les ha prometido a todos lo mismo.", { xp: 6, cmarca: "corte_dividida" }, { si: "carta|carta_falsa" }),
              o("Usar la llave de Bastian", "La llave abre la galería de las cortinas. Con un tirón, entrará el sol.", { xp: 5, cmarca: "amanecer" }, { si: "llave" })] } } },
      { nombre: "El fuego del dragón",
        relato: "Falta el fuego de un dragón. Ignárax es el guardián jurado de la corona de Valdren desde su fundación: sirve al rey legítimo. Y la regente se ha adelantado.",
        jefe: { nombre: "Ignárax, el dragón juramentado", texto: "Ignárax lleva al cuello la cadena de oro de los pactos reales. «Sirvo a quien se sienta en el trono. Hoy, es ella.»",
          victoria: "Ignárax cae de rodillas. Su fuego se apaga en un último suspiro y la piedra del príncipe empieza a resquebrajarse.",
          variantes: [{ si: "pacto_dragon", nombre: "Ignárax, sin pacto", texto: "Sin cadena, el dragón ya no obedece a nadie. Pero tiene su orgullo: «Demostradme que el chico merece mi fuego.»" }] },
        escenas: {
          intro: { titulo: "La cadena de los pactos",
            texto: "Por la ladera baja una cadena de oro gigantesca, desde la cueva del dragón hasta la capital. Mientras exista, Ignárax obedece al trono.",
            opciones: [
              t("Romper un eslabón", FUE, 14, "El eslabón cede con un chasquido que se oye en todo el reino. El dragón ya no obedece a nadie.", { xp: 6, cmarca: "cadena_rota" }, "El oro os quema las manos.", { almaTodos: -3 }),
              o("Seguir la cadena hasta la cueva", "La cadena os guía por el camino más seguro.", { xp: 3 })] },
          medio: { titulo: "La regente llega",
            texto: "La duquesa Morwen llega al Pico con su escolta violeta. «Que el dragón queme al príncipe y a sus amigos. Y así, todo en orden.»",
            opciones: [
              t("Desafiarla en público", CAR, 13, "Sus soldados dudan. Algunos bajan las lanzas.", { xp: 5, cmarca: "escolta_dividida" }, "Se ríe. Sus soldados también.", { xp: 1 }),
              t("Emboscar a su escolta", FUE, 12, "Los soldados huyen ladera abajo. La regente, también.", { xp: 5, oro: 10 }, "La escolta os rechaza.", { almaTodos: -3 })],
            variantes: [{ si: "duquesa|entregado", texto: "La duquesa Morwen os recibe en su tienda, en la ladera del Pico. «Mis leales mercenarios. Que el dragón haga el trabajo sucio y el reino será nuestro.»",
              opciones: [
                o("Seguir con ella", "«Buenos chicos.» Os da una bolsa y un frasco contra el fuego.", { oro: 20, pocion: 1, cmarca: "leales" }),
                t("Traicionarla ahora", CAR, 13, "Le arrancáis el sello de la regencia delante de todos.", { xp: 6, cmarca: ["sello", "renegados"], cquita: "duquesa" }, "Os expulsa a latigazos.", { almaTodos: -3, cmarca: "renegados", cquita: "duquesa" })] }] },
          antesJefe: { titulo: "Ante la cueva",
            texto: "Ante la cueva del dragón el aire tiembla de calor. Es el último paso. Lo que traigáis en la mochila, en el corazón o en la conciencia, es lo que hay.",
            opciones: [
              t("Rezar a Valdur", SAB, 12, "Valdur no habla, pero el calor os pesa menos.", { bendicion: 1, xp: 3 }, "Valdur está mirando otra guerra.", { xp: 1 }),
              t("Hablar con el dragón", CAR, 13, "«Sin cadena, sin dueño. Quizá un rey sin trono me interese más que una reina sin honor.»", { xp: 5, cmarca: "pacto_dragon" }, "El dragón responde con humo.", { xp: 1 }, { si: "cadena_rota" }),
              o("Comer algo", "Puede ser la última comida. Mejor que sea caliente.", { comida: -1, curaPct: 0.4 })],
            variantes: [
              { si: ["principe", "bastian", "!bastian_jura"], titulo: "La espada de Bastian",
                texto: "El príncipe ya es piedra hasta el pecho. Sir Bastian desenvaina: «Se lo prometí a su padre. Si le llega al corazón, será un rey de piedra para siempre.»",
                opciones: [
                  t("Detenerle", FUE, 13, "Le desarmáis. Bastian llora y se queda atrás.", { xp: 5, cadios: "bastian", cmarca: "bastian_fuera" }, "Le detenéis a duras penas. Os deja una herida.", { almaTodos: -3, cadios: "bastian", cmarca: "bastian_fuera" }),
                  t("Convencerle de esperar", CAR, 13, "«Un día más. Por vosotros.» Guarda la espada y carga contra el dragón a vuestro lado.", { xp: 6, cmarca: "bastian_carga" },
                    "No escucha. Hiere al príncipe y huye montaña abajo.", { cmarca: ["principe_herido", "bastian_traidor"], cadios: "bastian" })] },
              { si: ["bastian", "bastian_jura"], titulo: "La promesa de Bastian",
                texto: "Sir Bastian se planta delante del príncipe de piedra. «Lo juré. El dragón tendrá que pasar por encima de mí.»",
                opciones: [o("Cargar juntos", "«¡Por el rey!» El grito retumba en toda la cueva.", { xp: 4, cmarca: "bastian_carga" })] },
              { si: "bastian_enemigo", titulo: "El capitán de la regente",
                texto: "Sir Bastian os espera ante la cueva con la escolta de la regente. «El reino necesita orden, no un niño de piedra.»",
                opciones: [
                  t("Batirse en duelo", FUE, 14, "Le vencéis. Se rinde y os tiende la espada: «Haced vos lo correcto».", { xp: 7, botin: true }, "Os hiere y se retira para avisar al dragón.", { almaTodos: -4, cmarca: "avisado" }),
                  o("Pasar de largo", "Os deja en paz… y avisa al dragón.", { cmarca: "avisado" })] }] } } },
      { nombre: "La piedra y el vacío",
        relato: "El fuego del dragón ha resquebrajado la piedra del príncipe, pero no la maldición: bajo el Pico, algo la alimenta. El hechizo de piedra se tomó prestado del Abismo.",
        jefe: { nombre: "Nhazgul, padre de las maldiciones", texto: "El Ojo se abre en el vacío, rodeado de estatuas. «Un reino entero de piedra. Y vosotros, de adorno.»",
          victoria: "El Ojo se cierra. Arriba, en Altamira, todas las estatuas del jardín real estornudan a la vez." },
        escenas: {
          intro: { titulo: "Los reyes de piedra",
            texto: "La grieta está llena de estatuas: reyes antiguos de Valdren, todos de piedra, todos con la misma cara de sorpresa. La maldición tiene historia.",
            opciones: [
              t("Leer sus nombres", INT, 12, "Reyes que la historia dio por desaparecidos. Ahora sabéis quién los quería quietos.", { xp: 5, bendicion: 1 }, "Los nombres se borran al tocarlos.", { xp: 2 }),
              t("Rezar por ellos", SAB, 12, "Una estatua cierra los ojos de piedra. Descansa.", { xp: 5, curaPct: 0.2 }, "Nada. La piedra no reza.", { xp: 2 })] },
          medio: { titulo: "La regente, de piedra",
            texto: "La duquesa Morwen está aquí abajo, convertida en estatua a medias. «Me prometieron la corona a cambio de un rey de piedra. No dijeron cuál.»",
            opciones: [
              t("Liberarla", SAB, 13, "Le rompéis la piedra de las piernas. Huye hacia arriba, llorando de rabia.", { xp: 6, moral: 1, cmarca: "morwen_libre" }, "La piedra le sube hasta la boca. Ya no dirá nada más.", { xp: 3 }),
              o("Dejarla", "Cada cual con su corona.", { xp: 3, moral: -1 })] },
          antesJefe: vigilia("El Ojo se abre y las estatuas giran la cabeza hacia él. Os queda poco tiempo antes de ser parte de la colección.", [
            t("Gritar el nombre del rey Edmund", CAR, 12, "Las estatuas de los reyes se estremecen. El Ojo, también.", { xp: 6, cmarca: "edmund" }, "El eco os devuelve un susurro.", { xp: 2 })]) } }
    ],
    ayudas: [
      { si: "aldea_leal", acto: 0, efecto: "dano", valor: 8, texto: "Los aldeanos leales lanzan piedras al trol desde el barranco." },
      { si: "protocolo", acto: 1, efecto: "aturde", valor: 1, texto: "Malakar relee la excepción del protocolo y pierde el turno." },
      { si: "sin_ley", acto: 1, efecto: "debilita", valor: 3, texto: "Sin ley que cumplir, el liche pelea sin convicción." },
      { si: "entregado", acto: 1, efecto: "fuerte", valor: 2, texto: "Malakar huele traición en vosotros, y eso le da fuerzas." },
      { si: "amanecer", acto: 2, efecto: "maldice", valor: 99, texto: "Un rayo de sol se cuela por la cortina: Varkhul arde." },
      { si: "corte_dividida", acto: 2, efecto: "debilita", valor: 3, texto: "Los nobles de la corte nocturna no defienden a su señor." },
      { si: "carta_falsa", acto: 2, efecto: "dano", valor: 8, texto: "Varkhul cree que la regente le ha traicionado con ajos: pelea ciego de rabia." },
      { si: "pacto_dragon", acto: 3, efecto: "debilita", valor: 3, texto: "Ignárax pelea sin ganas: solo quiere comprobar quiénes sois." },
      { si: "cadena_rota", acto: 3, efecto: "aturde", valor: 1, texto: "Sin cadena, el dragón duda a quién sirve." },
      { si: "bastian_carga", acto: 3, efecto: "dano", valor: 12, texto: "¡Sir Bastian carga contra el dragón!" },
      { si: "avisado", acto: 3, efecto: "fuerte", valor: 2, texto: "Bastian avisó al dragón: os esperaba." },
      { si: "morwen_libre", acto: 4, efecto: "dano", valor: 10, texto: "Morwen vuelve con su escolta violeta y dispara al Ojo." },
      { si: "edmund", acto: 4, efecto: "debilita", valor: 3, texto: "Los reyes de piedra miran al Ojo con desprecio de reyes." }],
    eventos: [
      { id: "co_heraldo", actos: [0, 1, 2], titulo: "Un heraldo de la regencia",
        texto: "Un heraldo lee un bando en una plaza: «La regente Morwen, por la gracia de nadie, sube los impuestos para pagar el luto».",
        opciones: [t("Interrumpir el bando", CAR, 12, "El pueblo os aplaude y os da de comer. El heraldo huye sin la trompeta.", { comida: 2, xp: 4 }, "Os tiran tomates. A vosotros, no al heraldo.", { xp: 1 }),
          o("Robarle la trompeta", "Suena fatal y vale poco, pero es vuestra.", { oro: 5, xp: 2 })] },
      { id: "co_aurel", actos: [1, 2, 3], si: "principe", titulo: "Aurel pregunta",
        texto: "Junto al fuego, Aurel se mira el brazo de piedra. «Si llego a rey… ¿qué rey debería ser?» Os mira de verdad, esperando una respuesta.",
        opciones: [o("«Uno justo»", "Asiente despacio. La piedra cruje un poco, como si escuchara.", { xp: 4, moral: 1, cmarca: "consejo_justo" }),
          o("«Uno temido»", "Asiente también. La piedra avanza un dedo.", { xp: 4, moral: -1, cmarca: "consejo_temido" }),
          o("«Uno vivo, para empezar»", "Se ríe por primera vez en días.", { xp: 3, almaTodos: 3 })] }],
    final: { titulo: "Una corona sin dueño", fondo: "trono",
      texto: "La corona de Valdren descansa en vuestras manos, abollada y fría. El reino espera un nombre. Cualquiera que digáis en voz alta será ley mañana.",
      opciones: [
        { txt: "Coronar al príncipe Aurel", final: "corona_aurel", si: ["principe", "!principe_herido"] },
        { txt: "Coronar al príncipe, aunque sea de piedra", final: "corona_piedra", si: "principe_herido" },
        { txt: "Entregar la corona a la regente", final: "corona_morwen", si: "duquesa|leales" },
        { txt: "Fundar un concejo de Valdren", final: "corona_concejo" },
        { txt: "Ponérosla vosotros", final: "corona_vuestra" }] },
    finales: {
      corona_aurel: { titulo: "Larga vida al rey Aurel", texto: [
        "Aurel se corona con una mano de carne y otra de piedra, que conserva como recuerdo. Gobierna bien: nunca miente, porque la piedra le pica.",
        "Os nombra consejeros. Le aconsejáis fatal, pero él os escucha con cariño."] },
      corona_piedra: { titulo: "El rey de piedra", texto: [
        "Aurel reina desde un trono que no puede abandonar, inmóvil y sabio. Los súbditos le consultan como a un oráculo.",
        "Cada primavera le cambian la capa y le quitan las palomas. Dicen que, a veces, sonríe."] },
      corona_morwen: { titulo: "La regente eterna", texto: [
        "Morwen se pone la corona con sus guantes violeta. Os paga, os condecora y os destierra en la misma tarde, por si acaso.",
        "Valdren prospera con impuestos nuevos y horcas nuevas. Todo muy ordenado."] },
      corona_concejo: { titulo: "El concejo de Valdren", texto: [
        "Partís la corona en siete trozos y fundáis un concejo. Las reuniones duran semanas y nadie está de acuerdo en nada.",
        "Es el gobierno más lento de la historia de Valdren. También el primero que no ha envenenado a nadie."] },
      corona_vuestra: { titulo: "Reyes por accidente", texto: [
        "Os ponéis la corona por turnos: los lunes uno, los martes otro. Los heraldos no dan abasto.",
        "A los dos años descubrís que gobernar es más aburrido que matar dragones. Pero la tarta de los banquetes es mucho mejor."] } },
    codas: [
      { texto: "En Altamira se prohibieron por ley las tartas en los banquetes reales. Por si acaso." },
      { si: "bastian_carga", texto: "Sir Bastian Roble protegió al hijo de su amigo hasta el final. Le dieron un castillo; él pidió un banco frente a la tumba del rey." },
      { si: "bastian_traidor", texto: "Sir Bastian vaga por los caminos con una espada que no se atreve a usar. A veces deja flores en Altamira, de noche." },
      { si: "corona_robada", texto: "La corona que os llevasteis de la cripta pesa cada año un poco más. Ningún joyero quiere tocarla." },
      { si: "carta_falsa", texto: "Lord Varkhul murió convencido de que la regente le había enviado un huerto de ajos. Hay malentendidos que duran siglos." },
      { si: "consejo_justo", texto: "Aurel mandó grabar vuestro consejo sobre la puerta del salón del trono. Con faltas de ortografía, pero con cariño." },
      { si: ["acierto", "t0"], texto: "La duquesa Morwen fue juzgada por envenenar a su hermano. Pidió ser ejecutada con guantes. Se los concedieron." },
      { si: ["acierto", "t1"], texto: "Maese Ilyan perdió la barba azul en el juicio y la magia en la cárcel. Ahora echa la buenaventura en el mercado: siempre acierta lo malo." },
      { si: ["acierto", "t2"], texto: "Guillermina la catadora confesó que la tarta llevaba veneno y nueces. Lo peor, dijo el tribunal, fueron las nueces." },
      { si: "error|huido|sinacusar", texto: "El envenenador del rey Edmund nunca fue juzgado. En cada banquete de Altamira, alguien deja intacto un trozo de tarta." }]
  });

  /* =====================================================================================
     5 · LA CARAVANA PERDIDA: un naufragio, contrabandistas tuertos y un secreto con escamas.
     ===================================================================================== */
  registrar({
    clave: "caravana", titulo: "La Caravana Perdida",
    opcion: "Encontrar una caravana desaparecida",
    gancho: "La caravana de la Casa Pardo desapareció con cuarenta carros y un secreto. Pagan muy bien por encontrarla. Sospechosamente bien.",
    crimen: "la desaparición de la caravana", rival: { nombre: "Rasca Diezdedos" },
    origen: { titulo: "Naufragio en la Costa Gris", fondo: "camino",
      texto: "Despertáis en una playa llena de restos. Vuestro barco, contratado para escoltar a la caravana de la Casa Pardo, ha naufragado. Alguien encendió luces falsas en los acantilados.",
      opciones: [
        t("Sacar a los supervivientes del agua", FUE, 12, "Salváis a Tobías Pardo, el hijo del mercader. Tiembla, os abraza y os promete una fortuna.", { xp: 4, moral: 1, cmarca: "tobias" },
          "Solo salváis a Tobías, a duras penas. El mar se queda con el resto.", { almaTodos: -2, cmarca: "tobias" }),
        t("Rescatar la carga", SAB, 11, "Entre las olas flotan cofres de la Casa Pardo. Uno lleva oro; otro, papeles con un sello extraño.", { oro: 12, xp: 2, cmarca: "carga" },
          "Solo rescatáis barriles de arenques. Comida, al menos.", { comida: 3, cmarca: "carga" }),
        t("Trepar hasta las luces falsas", FUE, 13, "Arriba, los raqueros huyen. Dejan una linterna con un ojo tuerto pintado: la marca de los Tuertos de la Niebla.", { xp: 4, cmarca: "raqueros" },
          "Resbaláis en la roca mojada. Arriba ya no queda nadie.", { alma: -3 })] },
    sospechosos: [
      { nombre: "Tobías Pardo", desc: "el hijo del mercader, de botas nuevas", pistas: [
        "Quien vendió la ruta estrenó botas caras la semana siguiente.",
        "El chivato sabía el orden de los carros, y eso solo lo conocía la familia Pardo.",
        "En la carta a los contrabandistas hay una mancha de lacre con el sello de los Pardo."] },
      { nombre: "Maese Ulfo", desc: "el guía tuerto de la caravana", pistas: [
        "Los contrabandistas se hacen llamar los Tuertos, y su informante también lo es.",
        "La caravana se desvió en un cruce que solo un guía veterano conocía.",
        "Quien les vendió la ruta huele a tabaco de mascar."] },
      { nombre: "Hermana Clotilde", desc: "la monja que bendijo los carros", pistas: [
        "Cada carro robado llevaba una cinta de bendición: la señal del chivato.",
        "El traidor deja las notas escritas en latín de iglesia.",
        "Los contrabandistas pagaron con donativos robados de un convento."] }],
    acusacion: { titulo: "¿Quién vendió la ruta?",
      texto: "Alguien vendió la ruta de la caravana a los Tuertos de la Niebla. Con el Pico a la vista y una dragona furiosa encima, toca decidir quién fue.",
      acierto: "{acusado} no aguanta la mirada y confiesa. Os da el lugar exacto donde los Tuertos esconden el resto del botín.",
      error: "{acusado} os mira con los ojos llenos de lágrimas. Inocente. El chivato de verdad ya ha corrido a avisar a los Tuertos.",
      trampa: "Hacéis correr que la caravana lleva un segundo huevo. Quien vende la noticia esa misma noche es {traidor}.",
      nadie: "No acusáis a nadie. Los Tuertos de la Niebla, por su parte, tampoco olvidan.",
      ayudaOk: "Los Tuertos que servían al chivato se rinden: el enemigo pelea solo.",
      ayudaKo: "El chivato avisó a los Tuertos: el enemigo tiene refuerzos." },
    actos: [
      { nombre: "Tras las ruedas",
        relato: "Desde la costa, las huellas de cuarenta carros se adentran en el Bosque Susurrante. La Casa Pardo dice que llevaban telas. Las telas no dejan surcos tan hondos, ni huelen a azufre.",
        jefe: { nombre: "Pontazgo, el trol de los Tuertos", texto: "Pontazgo cobra a los Tuertos de la Niebla por dejar pasar sus carros bajo el puente. A vosotros os cobra en carne. Sobre todo, en carne.",
          victoria: "El trol cae y suelta su libro de cuentas: cuarenta carros, pasados hace una semana, rumbo a la cripta." },
        escenas: {
          medio: { titulo: "Rasca Diezdedos", pnj: "mercader",
            texto: "Una mujer con diez anillos y una ballesta os corta el paso. «Rasca Diezdedos, contrabandista honrada. Yo también busco esa caravana: me la robaron a mí antes que a vosotros.»",
            opciones: [
              o("Unir fuerzas", "«Socios hasta que deje de convenirnos.» Escupe en la mano y os la tiende.", { companero: "rasca", cmarca: "rasca", xp: 2 }),
              t("Interrogarla", CAR, 12, "Sabe más de lo que dice. Suelta, con una sonrisa: «{pista}»", { cpista: 1, xp: 4 }, "«Lo que yo sé vale más de lo que tenéis.» Se va silbando.", { xp: 1 }),
              t("Echarla del camino", FUE, 12, "Huye, pero os mira con una promesa en los ojos. Mala.", { xp: 3, cmarca: "rasca_enemiga" }, "Os dispara en la pierna antes de irse. Una advertencia.", { alma: -3, cmarca: "rasca_enemiga" })] },
          antesJefe: { titulo: "Las cuentas del trol",
            texto: "Bajo el puente, Pontazgo cuenta monedas con unos dedos enormes. Tiene un libro de cuentas y una cicatriz por cada impago.",
            opciones: [
              o("Pagar el peaje (−6 po c/u)", "Cobra, apunta… y os ataca igual. «Era peaje de ida.»", { oro: -6, xp: 2 }),
              t("Desordenarle las cuentas", INT, 12, "Le cambiáis dos números. El trol se pone a recontar, gruñendo.", { xp: 5, cmarca: "cuentas" }, "Os pilla con el lápiz en la mano.", { xp: 1 }),
              o("Que Rasca le hable", "«Pontazgo, cariño, ¿te acuerdas de lo que me debes?» El trol palidece, que en un trol es verde claro.", { xp: 4, cmarca: "pontazgo_debe" }, { si: "rasca" })] } } },
      { nombre: "El almacén de los muertos",
        relato: "Los Tuertos de la Niebla usan la Cripta de los Reyes Olvidados como almacén. Los muertos no hacen preguntas ni cobran aduanas. Las huellas de los carros acaban en la puerta.",
        jefe: { nombre: "Malakar, el Contable", texto: "Malakar lleva las cuentas de los Tuertos desde hace un siglo: cobra en almas lo que no se paga en oro. «Vuestra deuda es… considerable.»",
          victoria: "El Contable se deshace en polvo y papeles. En el último asiento: «Un huevo rojo. Vendido al castillo. Precio: incalculable»." },
        escenas: {
          intro: { titulo: "Carros vacíos",
            texto: "En la entrada de la cripta hay cuarenta carros vacíos con los toldos de la Casa Pardo. Las telas, tiradas por el suelo. Lo que iba debajo no está.",
            opciones: [
              t("Registrar los carros", SAB, 12, "En un doble fondo: paja chamuscada y una escama roja del tamaño de una mano.", { xp: 4, cmarca: "escama" }, "Solo telas y arañas.", { xp: 1 }),
              t("Buscar a los carreteros", SAB, 12, "Los encontráis atados en un nicho, vivos y hambrientos. Os lo agradecen como pueden.", { xp: 4, moral: 1, cmarca: "carreteros" }, "Encontráis cuerdas cortadas. Se los llevaron más adentro.", { xp: 1 })],
            variantes: [{ si: "tobias", texto: "Tobías Pardo reconoce los carros vacíos de su padre en la entrada de la cripta y se pone muy pálido. Muy, muy pálido. «Eran… telas.»",
              opciones: [
                t("Apretar a Tobías", CAR, 12, "«¡Vale! Llevábamos un huevo de dragón. Mi padre se lo compró a los kobolds.»", { xp: 4, cmarca: "secreto" }, "«¡Telas!», insiste, sudando.", { xp: 1 }),
                t("Registrar los carros", SAB, 12, "En un doble fondo: paja chamuscada y una escama roja del tamaño de una mano.", { xp: 4, cmarca: "escama" }, "Solo telas y arañas.", { xp: 1 })] }] },
          medio: { titulo: "La contabilidad de los Tuertos",
            texto: "En una sala llena de libros de cuentas, un esqueleto con visera de contable apunta cifras. Los Tuertos mueven de todo: oro, armas, reliquias y algo con escamas.",
            opciones: [
              t("Robar el libro mayor", SAB, 13, "Entre asientos y sobornos, una línea interesante: «{pista}»", { cpista: 1, xp: 5, cmarca: "libro" }, "El esqueleto contable os ve. Y avisa.", { combate: "esqueleto" }),
              t("Falsificar una entrada", INT, 13, "Según los libros, ahora los Tuertos os deben mil coronas. Alguien pagará.", { xp: 5, oro: 12 }, "La tinta no seca. El esqueleto lo nota.", { combate: "esqueleto" })],
            variantes: [{ si: "rasca", texto: "Rasca silba ante los libros de los Tuertos. «Mis antiguos socios. Me echaron por no robar lo suficiente.» Un esqueleto contable apunta cifras." }] },
          antesJefe: { titulo: "Una deuda de almas",
            texto: "El Contable consulta su libro: «Os debo… no, me debéis. Cuarenta carros, un barco hundido y tres molestias.» Afila la pluma.",
            opciones: [
              o("Saldar la deuda (−10 po c/u)", "El liche acepta, cobra intereses y pelea igual. Pero menos convencido.", { oro: -10, xp: 3, cmarca: "saldado" }),
              t("Declararse en quiebra", CAR, 13, "Le soltáis tanta jerga legal que el Contable duda de su propio libro.", { xp: 6, cmarca: "quiebra" }, "«La quiebra se cobra en almas», responde.", { maxTodos: -1 }),
              o("Quemar los libros", "Sin libros, el Contable no sabe cuánto le debéis. Se le nota nervioso.", { xp: 4, cmarca: "sin_libros" }, { si: "libro" })] } } },
      { nombre: "El castillo del comprador",
        relato: "Lord Varkhul ha comprado el huevo rojo a los Tuertos. Un vampiro de trescientos años quiere un dragón propio y piensa criarlo a oscuras, para que nunca conozca el sol.",
        jefe: { nombre: "Varkhul, criador de dragones", texto: "Varkhul acuna el huevo rojo en el salón del trono. «Lo criaré a oscuras. Un dragón que no conozca el sol solo me conocerá a mí.»",
          victoria: "Varkhul cae y el huevo rueda por la alfombra, caliente. Desde el Pico Cenizo, un rugido hace temblar las vidrieras." },
        escenas: {
          intro: { titulo: "Los Tuertos en el castillo",
            texto: "En el patio, los Tuertos de la Niebla cobran su parte en cofres del vampiro. Su jefe, un tuerto con parche de plata, os ve llegar.",
            opciones: [
              t("Robarles el pago", SAB, 13, "Un cofre menos para ellos, uno más para vosotros.", { oro: 18, xp: 3, cmarca: "pago_robado" }, "Os ven. Toca correr.", { almaTodos: -2 }),
              t("Negociar con ellos", CAR, 12, "«El vampiro paga mal. Si os lleváis el huevo, mejor: nos lo volverá a encargar.» Os dejan pasar.", { xp: 4 }, "No negocian con quien les estropea el negocio.", { combate: "lobo" })] },
          medio: { titulo: "Rasca en la escalera", pnj: "mercader",
            texto: "Rasca Diezdedos aparece en lo alto de una escalera con su ballesta. «El vampiro paga el doble que vosotros. Nada personal.»",
            opciones: [
              t("Esquivar sus virotes", SAB, 12, "Los virotes pasan rozando. Rasca suelta una carcajada y se esfuma.", { xp: 4 }, "Uno os acierta.", { almaTodos: -3 }),
              t("Ofrecerle un trato mejor", CAR, 13, "«Contáis con mi ballesta. De momento.»", { xp: 4, companero: "rasca", cmarca: ["rasca", "rasca_leal"] }, "Os dispara al sombrero y se va.", { xp: 1 })],
            variantes: [
              { si: "rasca", titulo: "El precio de Rasca",
                texto: "Rasca baja la ballesta en mitad del pasillo. «El vampiro me ofrece el doble por entregaros. Y lo estoy pensando en voz alta.»",
                opciones: [
                  o("Ofrecerle el triple (−15 po c/u)", "«Me encanta negociar con gente rica.» Se queda.", { oro: -15, xp: 3, cmarca: "rasca_leal" }),
                  t("Apelar a su honor", CAR, 14, "«¿Honor? Qué antiguo… Está bien. Por esta vez.»", { xp: 6, cmarca: "rasca_leal" }, "«El honor no paga el barco.» Desaparece con vuestro mapa.", { cadios: "rasca", cmarca: "rasca_traidora" }),
                  o("Dejarla ir", "«Sin rencores.» Se lleva vuestra mejor poción de recuerdo.", { pocion: -1, cadios: "rasca", cmarca: "rasca_traidora" })] },
              { si: "rasca_enemiga", titulo: "Una vieja promesa",
                texto: "Rasca Diezdedos, la que echasteis del camino, os espera en lo alto de una escalera. «El vampiro paga bien por vuestras cabezas. Y yo cobro en rencor.»",
                opciones: [
                  t("Batiros con ella", FUE, 13, "Le quitáis la ballesta. Se ríe: «Así me caéis mejor».", { xp: 5, cquita: "rasca_enemiga" }, "Os acribilla y corre a avisar al vampiro.", { almaTodos: -4, cmarca: "rasca_avisa" }),
                  t("Pedirle perdón", CAR, 14, "«¿Perdón? Nadie me había pedido perdón.» Baja la ballesta, desconcertada.", { xp: 6, cquita: "rasca_enemiga", cmarca: "rasca_leal", companero: "rasca" }, "Se ríe y se va a avisar al vampiro.", { cmarca: "rasca_avisa" })] }] },
          antesJefe: { titulo: "La cuna en la oscuridad",
            texto: "En el salón del trono, sin una sola vela, el huevo rojo descansa en una cuna de terciopelo negro. Varkhul le canta. Desafinado.",
            opciones: [
              t("Coger el huevo y correr", SAB, 14, "Lo tenéis: caliente, late contra vuestro pecho. Varkhul ruge.", { xp: 6, cmarca: "huevo" }, "Varkhul os ve. El huevo se queda en la cuna y vosotros, en un lío.", { xp: 1 }),
              t("Encender todas las velas", INT, 12, "La luz llena el salón. El huevo late más fuerte; Varkhul, más débil.", { xp: 5, cmarca: "luz" }, "Las velas no prenden: alguien las mojó antes.", { xp: 1 })] } } },
      { nombre: "La madre",
        relato: "Ignárax no despertó por casualidad: le robaron un huevo. La dragona baja del Pico Cenizo quemando todo lo que huele a contrabando. Y vosotros oléis muchísimo a contrabando.",
        jefe: { nombre: "Ignárax, la madre", texto: "La dragona aterriza sobre el oro. «Me robasteis a mi cría.» No es una pregunta.",
          victoria: "Ignárax cae, malherida. Mira el huevo una última vez y cierra los ojos. Al día siguiente, la cáscara empieza a romperse.",
          variantes: [{ si: "devuelto", clave: "golem", nombre: "El gólem de los Tuertos",
            texto: "La dragona recupera a su cría y se aparta. Pero los Tuertos de la Niebla han traído su arma: un gólem enano robado, para quedarse con huevo y dragona.",
            victoria: "El gólem se desmorona. La dragona os mira desde lo alto, con su cría bajo el ala, e inclina la cabeza: una deuda de dragón." }] },
        escenas: {
          intro: { titulo: "Humo en el horizonte",
            texto: "Las aldeas del Pico arden una a una. En la ceniza hay huellas de garras, y un rugido repite una sola palabra en dracónico: «cría».",
            opciones: [
              t("Evacuar las aldeas", SAB, 12, "Sacáis a los aldeanos antes de que llegue el fuego. Os lo pagan con pan y bendiciones.", { xp: 5, comida: 2, moral: 1, cmarca: "evacuados" }, "Llegáis tarde a la última aldea.", { xp: 2 }),
              o("Seguir el rastro de fuego", "Directo al nido. Ni un minuto que perder.", { xp: 3 })] },
          medio: { titulo: "El huevo de los Tuertos",
            texto: "Los Tuertos de la Niebla llegan al Pico con el huevo robado del castillo: quieren vendérselo de vuelta a la madre. A precio de oro.",
            opciones: [
              t("Robarles el huevo", SAB, 13, "Mientras discuten el precio, el huevo cambia de manos. Ahora late contra las vuestras.", { xp: 5, cmarca: "huevo" }, "Os ven y sueltan a sus bestias.", { combate: "kobold" }),
              o("Dejar que lo vendan", "Que se las apañen con la dragona.", { xp: 2, cmarca: "tuertos_venden" })],
            variantes: [{ si: "huevo", titulo: "El huevo late",
              texto: "Cada noche el huevo late más fuerte. Algo dentro rasca la cáscara. Sea lo que sea, os oye hablar.",
              opciones: [
                t("Cantarle al huevo", CAR, 11, "El huevo se calma. Vosotros también.", { xp: 4, cmarca: "cancion" }, "Le cantáis fatal. El huevo patalea.", { xp: 1 }),
                o("Pensar en venderlo", "Los kobolds pagarían una fortuna. El huevo deja de latir un momento, como si escuchara.", { xp: 2, cmarca: "tentacion" })] }] },
          antesJefe: { titulo: "Frente a la madre",
            texto: "La dragona os espera sobre el oro de su nido vacío. «¿Traéis a mi cría o traéis excusas?»",
            opciones: [
              o("Devolverle el huevo", "Lo dejáis sobre el oro. Ella lo envuelve con el ala y, por primera vez, os mira sin fuego.", { xp: 8, moral: 1, cmarca: "devuelto", cquita: "huevo" }, { si: "huevo" }),
              o("Usar el huevo de escudo", "No escupirá fuego sobre su cría. Eso os da ventaja. Y su odio eterno.", { xp: 4, moral: -1, cmarca: "escudo_huevo" }, { si: "huevo" }),
              t("Explicarle quién lo robó", CAR, 14, "«Los Tuertos…» El fuego cambia de dirección. Luchará, pero dividida.", { xp: 6, cmarca: "explicado" }, "No escucha excusas.", { xp: 1 }, { si: "!huevo" }),
              o("Prepararse para pelear", "Escudos arriba. Esto va a quemar.", { xp: 2 })] } } },
      { nombre: "Lo que despertó el huevo",
        relato: "El latido del huevo no solo despertó a la madre. Bajo el nido, en la grieta, algo lleva siglos escuchándolo. Los kobolds dicen que el huevo era una llave.",
        jefe: { nombre: "Nhazgul, el que esperaba la eclosión", texto: "El Ojo se abre en el vacío. Llevaba mil años esperando a que un dragón naciera para comérselo al salir del cascarón.",
          victoria: "El Ojo se cierra. Arriba, en el Pico, se oye un chillido diminuto y feliz: alguien acaba de nacer." },
        escenas: {
          intro: { titulo: "Las cuerdas de los Tuertos",
            texto: "Los Tuertos de la Niebla han bajado antes que vosotros, con cuerdas y faroles. Hasta su contrabando tiene un comprador ahí abajo.",
            opciones: [
              t("Bajar por sus cuerdas", SAB, 12, "En una cornisa encontráis víveres de los contrabandistas.", { comida: 2, xp: 5 }, "Una cuerda estaba cortada. A propósito.", { almaTodos: -3, xp: 2 }),
              o("Saltar a la oscuridad", "Caéis una eternidad. El golpe duele, pero el aire os llena de magia fría.", { almaTodos: -2, xp: 4, pm: 3 })] },
          medio: { titulo: "El último cargamento",
            texto: "En una cornisa, los Tuertos descargan su mercancía ante el Ojo: armas, reliquias, almas embotelladas. «Nuestro mejor cliente», sonríe el del parche de plata.",
            opciones: [
              t("Arrojar la mercancía al vacío", FUE, 13, "Cajas y botellas caen a la nada. El Ojo se queda sin cena.", { xp: 7, cmarca: "sin_mercancia" }, "Los Tuertos os rechazan a culatazos.", { almaTodos: -3 }),
              t("Unirse al negocio", CAR, 12, "Os dan una parte. El Ojo os mira con interés de cliente.", { oro: 30, moral: -1, cmarca: "socios_ojo" }, "No os quieren de socios.", { xp: 1 })] },
          antesJefe: vigilia("El Ojo se abre y la grieta tiembla. Arriba, muy lejos, un huevo late. Aquí abajo solo estáis vosotros.") } }
    ],
    ayudas: [
      { si: "cuentas", acto: 0, efecto: "aturde", valor: 1, texto: "Pontazgo sigue recontando monedas: pierde el turno." },
      { si: "pontazgo_debe", acto: 0, efecto: "debilita", valor: 3, texto: "El trol no se atreve a pegar fuerte delante de su acreedora." },
      { si: "quiebra", acto: 1, efecto: "aturde", valor: 1, texto: "El Contable revisa vuestra quiebra: pierde el turno." },
      { si: "sin_libros", acto: 1, efecto: "debilita", valor: 3, texto: "Sin libros, el Contable no sabe ni cuántos brazos tiene." },
      { si: "luz", acto: 2, efecto: "maldice", valor: 99, texto: "Las velas queman la piel de Varkhul." },
      { si: "rasca_avisa", acto: 2, efecto: "fuerte", valor: 2, texto: "Rasca avisó al vampiro: os esperaba." },
      { si: "rasca_leal", acto: 2, efecto: "dano", valor: 8, texto: "¡Rasca dispara a Varkhul desde la galería!" },
      { si: "escudo_huevo", acto: 3, efecto: "debilita", valor: 3, texto: "La madre no se atreve a escupir fuego cerca de su cría." },
      { si: "explicado", acto: 3, efecto: "debilita", valor: 2, texto: "La dragona pelea mirando de reojo a los Tuertos." },
      { si: "sin_mercancia", acto: 4, efecto: "debilita", valor: 3, texto: "Sin su cargamento, el Ojo llega hambriento y débil." },
      { si: "socios_ojo", acto: 4, efecto: "fuerte", valor: 2, texto: "El Ojo conoce a sus socios: sabe dónde golpearos." }],
    eventos: [
      { id: "ca_luces", actos: [0, 1], si: "raqueros", titulo: "Otra linterna tuerta",
        texto: "Junto al camino, otra linterna con el ojo tuerto pintado, todavía caliente. Los Tuertos vigilan quién sigue a la caravana.",
        opciones: [t("Tenderles una emboscada", FUE, 12, "Cae un vigía. Lleva encima un mapa de sus escondites.", { xp: 5, oro: 8 }, "El vigía os ve primero y silba.", { combate: "goblin" }),
          o("Apagarla y seguir", "Mejor que no sepan cuántos sois.", { xp: 2 })] },
      { id: "ca_tobias", actos: [1, 2, 3], si: "tobias", titulo: "Tobías hace cuentas",
        texto: "Tobías Pardo cuenta con los dedos cuánto vale la caravana. Cuando cree que no le miráis, cuenta también cuánto valdría sin la Casa Pardo.",
        opciones: [t("Preguntarle qué cuenta", CAR, 12, "Se sonroja. «Deudas.» Y suelta algo que no debería: «{pista}»", { cpista: 1, xp: 4 }, "«Ovejas», dice. No hay ovejas.", { xp: 1 }),
          o("Darle una palmada en la espalda", "Se le caen tres monedas de oro de la manga. Os las quedáis.", { oro: 6, xp: 1 })] }],
    final: { titulo: "El final de la ruta", fondo: "guarida",
      texto: "La caravana está en vuestras manos: lo que queda de ella, lo que llevaba y lo que valía. La Casa Pardo espera, los Tuertos esperan y, en el Pico, quizá alguien con escamas también.",
      opciones: [
        { txt: "Devolver la caravana a la Casa Pardo", final: "caravana_pardo" },
        { txt: "Quedaros la ruta de contrabando", final: "caravana_tuertos" },
        { txt: "Criar al dragoncito", final: "caravana_cria", si: "huevo|escudo_huevo" },
        { txt: "Subir a visitar a la madre dragona", final: "caravana_madre", si: "devuelto" }] },
    finales: {
      caravana_pardo: { titulo: "Cuarenta carros a casa", texto: [
        "Devolvéis a la Casa Pardo lo que quedó de su caravana y una lista de sus negocios turbios. Os pagan la recompensa para que perdáis la lista.",
        "La perdéis. Más o menos. Tenéis copias."] },
      caravana_tuertos: { titulo: "Los nuevos Tuertos", texto: [
        "Os quedáis con la ruta, los barcos y los sobornos. Os ponéis parches por solidaridad.",
        "En un año controláis la Costa Gris. Las luces falsas de los acantilados ahora son vuestras. Dormís mal, pero en sábanas de seda."] },
      caravana_cria: { titulo: "Padres de dragón", texto: [
        "El huevo se rompe en vuestras manos y sale una dragoncita roja que estornuda chispas. Os mira y decide que sois su madre. Todos.",
        "Ahora tenéis un problema que crece medio palmo por semana y come vacas. Valdren no ha visto nada igual. Todavía."] },
      caravana_madre: { titulo: "Deuda de dragón", texto: [
        "Cada primavera, la dragona baja del Pico con su cría y deja una montaña de oro a vuestra puerta. Las aldeas del valle ya no tienen miedo: tienen turistas.",
        "Los Tuertos de la Niebla no volvieron a acercarse al Pico. Lo que queda de ellos, al menos."] } },
    codas: [
      { texto: "En la Costa Gris, las luces de los acantilados se apagan al anochecer. Por ley, y por miedo." },
      { si: ["tobias", "!t0"], texto: "Tobías Pardo heredó la casa de su padre y la llevó a la ruina en dos años. Honradamente, eso sí." },
      { si: "rasca_leal", texto: "Rasca Diezdedos se compró un barco con lo que le pagasteis. Lo llamó «Socios hasta que deje de convenirnos»." },
      { si: "rasca_traidora", texto: "Rasca Diezdedos navega por la Costa Gris con vuestro mapa. Cada año os manda una postal: «Gracias por el mapa»." },
      { si: "carreteros", texto: "Los carreteros que liberasteis en la cripta fundaron una cooperativa. Sus carros llevan pintado vuestro escudo, mal dibujado." },
      { si: ["acierto", "t0"], texto: "Tobías Pardo confesó que vendió la ruta para pagar sus deudas de juego. Su padre lo desheredó y lo puso a contar arenques." },
      { si: ["acierto", "t1"], texto: "Maese Ulfo, el guía tuerto, se pudre en una celda sin ventanas. Dicen que aun así sabe por dónde sale el sol." },
      { si: ["acierto", "t2"], texto: "La hermana Clotilde fue expulsada del convento por vender bendiciones a los contrabandistas. Ahora las vende por su cuenta, más caras." },
      { si: "error|huido|sinacusar", texto: "Quien vendió la ruta de la caravana sigue vendiendo rutas. Si algún día naufragáis otra vez, ya sabéis a quién no preguntar." }]
  });

  /* =====================================================================================
     6 · LA NOCHE SIN ESTRELLAS: una estrella cae en mitad de una pelea de taberna y el cielo se vacía.
     ===================================================================================== */
  registrar({
    clave: "estrellas", titulo: "La Noche sin Estrellas",
    opcion: "Investigar una estrella caída",
    gancho: "Una estrella cayó en mitad de una pelea de taberna. Ahora faltan estrellas en el cielo y sobran diablillos en la tierra.",
    crimen: "la caída de las estrellas", rival: { nombre: "Corvo" },
    origen: { titulo: "Pelea en el Grifo Tuerto", fondo: "taberna", pnj: "tabernero",
      texto: "Volaban sillas en el Grifo Tuerto cuando una estrella atravesó el techo y cayó sobre una mesa. Del cráter humeante asoman tres diablillos, muy sonrientes.",
      opciones: [
        t("Seguir la pelea, ahora contra los diablillos", FUE, 12, "Toda la taberna se une a la paliza. Los diablillos huyen por la chimenea.", { xp: 4, cmarca: "bronca" },
          "Los diablillos os prenden fuego a la ropa antes de escapar.", { almaTodos: -2, cmarca: "bronca" }),
        t("Arrancar un trozo de la estrella", SAB, 12, "La esquirla os quema la mano y luego se enfría. Brilla y susurra cosas que aún no entendéis.", { xp: 3, pm: 3, cmarca: "esquirla" },
          "Os deja una cicatriz en forma de estrella. Y la esquirla, igualmente.", { alma: -2, cmarca: "esquirla" }),
        t("Sacar a todo el mundo de la taberna", CAR, 11, "Nadie se quema. El tabernero os invita el resto de vuestra vida, que puede ser corta.", { xp: 3, moral: 1, comida: 2, cmarca: "refugiados" },
          "Salen todos… pisándoos.", { almaTodos: -1, cmarca: "refugiados" })] },
    sospechosos: [
      { nombre: "Corvo Miraestrellas", desc: "el astrónomo gnomo de lentes ahumadas", pistas: [
        "Quien baja las estrellas usa un telescopio: hay marcas de trípode junto a cada cráter.",
        "Las estrellas caídas llevan grabados cálculos en letra diminuta, de gnomo.",
        "Quien las llama mira el cielo con lentes ahumadas para no quedarse ciego."] },
      { nombre: "Lady Selene Aubrac", desc: "la noble que colecciona meteoritos", pistas: [
        "Cada estrella caída acaba en una colección privada de meteoritos.",
        "El invocador paga a los diablillos con perlas negras, de collar caro.",
        "Quien llama a las estrellas tiene un observatorio en su mansión."] },
      { nombre: "El viejo Mateo", desc: "el borracho del Grifo Tuerto que lo vio todo", pistas: [
        "Las estrellas siempre caen cerca de una taberna.",
        "El invocador apesta a aguardiente de ciruela.",
        "Quien lo hizo estaba en el Grifo Tuerto la noche de la caída y no se movió de su taburete."] }],
    acusacion: { titulo: "¿Quién llama a las estrellas?",
      texto: "Sobre el Pico ya no queda ni una estrella. Alguien las ha ido llamando una a una, y el Abismo se las ha comido. Es hora de decir un nombre.",
      acierto: "{acusado} se quita el disfraz de inocencia y confiesa. Os entrega su instrumento de invocación: con él sabéis dónde caerá la siguiente.",
      error: "{acusado} no entiende nada. Es inocente. Esa noche cae otra estrella, más cerca que nunca, y alguien se ríe en la oscuridad.",
      trampa: "Hacéis creer que una estrella nueva brilla sobre el Pico. Solo una persona sale a mirarla con instrumentos: {traidor}.",
      nadie: "No acusáis a nadie. El cielo, por su parte, sigue apagándose.",
      ayudaOk: "Sin invocador, el enemigo no recibe más luz robada.",
      ayudaKo: "El invocador sigue llamando estrellas: el enemigo brilla con luz robada." },
    actos: [
      { nombre: "Cráteres en el bosque",
        relato: "Desde la noche del Grifo Tuerto faltan siete estrellas en el cielo. Donde cayeron, en el bosque, quedan cráteres humeantes y diablillos que ríen. Cada noche, el cielo es más negro.",
        jefe: { nombre: "El trol de la estrella", texto: "El trol del puente se ha comido una estrella caída. Ahora brilla por dentro, se regenera el doble y habla en una lengua que no es suya.",
          victoria: "El trol escupe la estrella al caer. Rueda hasta vuestros pies, apagada. Alguien en el cielo la echará de menos." },
        escenas: {
          medio: { titulo: "Corvo Miraestrellas", pnj: "gnomo",
            texto: "Un gnomo con lentes ahumadas mide un cráter con un compás enorme. «¡Siete en un mes! Alguien las está llamando. Lo sé porque yo…» Se calla. «…soy astrónomo.»",
            opciones: [
              o("Invitarle a venir", "«¡Por fin alguien con interés científico!» Se une, con el telescopio a cuestas.", { companero: "corvo", cmarca: "corvo", xp: 2 }),
              t("Preguntarle qué sabe", CAR, 12, "Habla durante una hora. Entre fórmulas, algo útil: «{pista}»", { cpista: 1, xp: 4 }, "Habla durante una hora. Nada útil.", { xp: 1 }),
              t("Robarle el telescopio", SAB, 12, "Lo vendéis en la siguiente aldea. Corvo os maldice en gnomo, que suena a estornudo.", { oro: 14, moral: -1, cmarca: "corvo_enemigo" }, "Os pilla y os muerde un tobillo.", { alma: -2, cmarca: "corvo_enemigo" })],
            variantes: [{ si: "esquirla", texto: "Un gnomo de lentes ahumadas se queda mirando vuestra esquirla. «¡Eso es un trozo de Vela Sur! ¡Dádmelo! Digo… ¿me dejáis estudiarlo?»",
              opciones: [
                o("Invitarle a venir", "«¡Por fin alguien con interés científico!» Se une, con el telescopio a cuestas.", { companero: "corvo", cmarca: "corvo", xp: 2 }),
                t("Dejarle estudiar la esquirla", INT, 11, "Corvo la mide y palidece: «Esto no cayó. La arrancaron». Decide acompañaros.", { xp: 4, cmarca: ["corvo", "arrancada"], companero: "corvo" }, "Corvo la toca y se quema. Grita como un búho.", { xp: 1 }),
                t("Robarle el telescopio", SAB, 12, "Lo vendéis en la siguiente aldea. Corvo os maldice en gnomo.", { oro: 14, moral: -1, cmarca: "corvo_enemigo" }, "Os pilla y os muerde un tobillo.", { alma: -2, cmarca: "corvo_enemigo" })] }] },
          antesJefe: { titulo: "Una estrella en el estómago",
            texto: "Bajo el puente, el trol brilla como un farol. Cada vez que respira salen chispas. Los diablillos bailan a su alrededor, adorándolo.",
            opciones: [
              t("Espantar a los diablillos", FUE, 12, "Huyen chillando. Sin su coro, el trol parece mucho menos divino.", { xp: 4, cmarca: "sin_coro" }, "Os queman los pies.", { almaTodos: -2 }),
              t("Buscar su punto débil", INT, 12, "La estrella late en su estómago: ahí hay que golpear.", { xp: 4, cmarca: "punto_debil" }, "Os deslumbra.", { xp: 1 }),
              o("Hacer brillar la esquirla", "La esquirla canta. La estrella del trol responde y le revuelve las tripas.", { xp: 5, cmarca: "canto_estrella" }, { si: "esquirla" })] } } },
      { nombre: "La puerta de Malakar",
        relato: "Los diablillos salen de la Cripta de los Reyes Olvidados como hormigas de un hormiguero. Allí abajo, Malakar ha abierto una puerta que no lleva a ninguna parte de este mundo.",
        jefe: { nombre: "Malakar, portero del Abismo", texto: "El liche sostiene la puerta con las dos manos. Del otro lado sopla un viento sin estrellas. «Alguien tiene que abrirles. Me pagan en eternidad.»",
          victoria: "Malakar cae y la puerta se cierra de golpe. En el suelo queda otra marca, más grande, señalando al norte: al Pico." },
        escenas: {
          intro: { titulo: "Diablillos en la cripta",
            texto: "Los diablillos han convertido la cripta en una fiesta: juegan a los bolos con calaveras y se prueban las coronas de los reyes. Al veros, se ríen más.",
            opciones: [
              t("Retarles a los bolos", SAB, 12, "Ganáis tres partidas. Los diablillos, malos perdedores, se largan.", { xp: 4, oro: 8 }, "Perdéis. La apuesta era vuestra comida.", { comida: -2 }),
              t("Echarlos a patadas", FUE, 12, "Salen volando entre chispas e insultos en infernal.", { xp: 3 }, "Os queman las botas antes de irse.", { almaTodos: -3 })] },
          medio: { titulo: "Refugiados en la cripta",
            texto: "En una sala sellada se esconden aldeanos que huyen de los diablillos. «Arriba ya no hay noche: hay oscuridad. Aquí, al menos, los muertos son educados.»",
            opciones: [
              o("Compartir provisiones", "Coméis menos y dormís mejor. Una niña os regala un dibujo de las estrellas que faltan.", { comida: -1, xp: 4, moral: 1, cmarca: "dibujo" }),
              t("Preguntarles qué vieron", CAR, 11, "La noche de la primera caída vieron a alguien en el bosque: «{pista}»", { cpista: 1, xp: 4 }, "Solo recuerdan gritos y chispas.", { xp: 1 }),
              o("Pedirles que os sigan", "Os reconocen del Grifo Tuerto. «Nos salvasteis una vez.» Os siguen y os guardan las espaldas.", { xp: 3, cmarca: "escolta_refugiados" }, { si: "refugiados" })] },
          antesJefe: { titulo: "La puerta sin marco",
            texto: "En el centro de la cripta hay una puerta sin pared detrás. Malakar la sostiene. Al otro lado, un cielo negro donde las estrellas caen hacia arriba.",
            opciones: [
              t("Cerrar la puerta un poco", FUE, 13, "Empujáis entre todos. La puerta cruje y Malakar tiene que soltar una mano.", { xp: 5, cmarca: "puerta" }, "La puerta pesa como una montaña.", { almaTodos: -2 }),
              t("Leer las runas del marco", INT, 13, "Son instrucciones de cierre. Muy mal traducidas, pero funcionan a medias.", { xp: 5, cmarca: "runas" }, "Las runas os leen a vosotros.", { almaTodos: -2 })] } } },
      { nombre: "El castillo cerrado",
        relato: "Lord Varkhul ha cerrado su castillo a cal y canto. Los refugiados se agolpan ante sus puertas mientras la noche sin estrellas avanza. Un vampiro, al fin y al cabo, está cómodo a oscuras.",
        jefe: { nombre: "Varkhul, señor de la noche eterna", texto: "Varkhul ha pactado con el Abismo: noche eterna a cambio de abrir sus puertas a los diablillos. «Nunca más amanecerá. ¿No es precioso?»",
          victoria: "Varkhul cae. Por las ventanas, una sola estrella vuelve a encenderse. Los refugiados la señalan llorando.",
          variantes: [{ si: "alianza_varkhul", clave: "sombra", nombre: "La Sombra que devoró a Varkhul",
            texto: "Varkhul cumplió su palabra y abrió las puertas a los refugiados. Por eso el Abismo se lo comió. Lo que queda de él tiene hambre y vuestra cara en los ojos.",
            victoria: "La sombra se deshace. En el suelo quedan la capa de Varkhul y una nota: «Cuidad de mis invitados»." }] },
        escenas: {
          intro: { titulo: "Ante las puertas",
            texto: "Cien refugiados golpean las puertas del castillo. Arriba, en las almenas, Lord Varkhul observa con una copa. «Los invitados entran con invitación. Y por la cocina.»",
            opciones: [
              t("Abrir las puertas por la fuerza", FUE, 13, "El portón cede. Los refugiados entran en tropel y arrollan a la guardia.", { xp: 5, moral: 1, cmarca: "puertas" }, "El portón aguanta. Vosotros, no tanto.", { almaTodos: -3 }),
              t("Pedir audiencia", CAR, 12, "Varkhul os recibe en el balcón, curioso. «Tenéis aplomo. Hablemos.»", { xp: 4, cmarca: "audiencia" }, "Os tira la copa desde arriba. Era vino. Creéis.", { xp: 1 })] },
          medio: { titulo: "Un trato con el vampiro",
            texto: "Varkhul os ofrece una copa. «El Abismo me prometió la noche eterna, pero yo quiero súbditos, no cenizas. Luchemos juntos contra él.»",
            opciones: [
              o("Darle la esquirla a cambio", "Varkhul la guarda en el pecho, donde tuvo el corazón. «Trato hecho.» Abre las puertas a los refugiados.", { xp: 5, cquita: "esquirla", cmarca: "alianza_varkhul" }, { si: "esquirla" }),
              t("Prometerle el oro del dragón", CAR, 14, "Le brillan los colmillos. «Acepto. Las puertas, abiertas.»", { xp: 6, cmarca: "alianza_varkhul" }, "«Mentís peor que mi mayordomo.» Rompe la copa.", { xp: 1 }),
              o("Rechazar el trato", "«Lástima. Erais muy buena conversación.»", { xp: 2 })],
            variantes: [{ si: "corvo", texto: "Corvo reconoce el telescopio del balcón de Varkhul: «¡Es mío! Me lo robaron… o lo vendí, no me acuerdo.» Varkhul os ofrece una copa y un trato contra el Abismo." }] },
          antesJefe: { titulo: "El salón sin ventanas",
            texto: "El salón del trono no tiene ventanas ni velas. Solo la voz de Varkhul, que llega de todas partes. «En mi casa, manda la noche.»",
            opciones: [
              o("Encender la esquirla", "La esquirla brilla como una estrella pequeña. Varkhul sisea.", { xp: 5, cmarca: "luz_esquirla" }, { si: "esquirla" }),
              t("Pelear a ciegas", SAB, 13, "Escucháis su capa rozar el suelo. Ya sabéis dónde está.", { xp: 5, cmarca: "oido" }, "Dais golpes al aire.", { almaTodos: -2 }),
              t("Rezar a Solara", SAB, 12, "Una chispa de alba os ilumina, incluso aquí.", { bendicion: 1, xp: 3 }, "Solara no llega hasta aquí abajo.", { xp: 1 })],
            variantes: [{ si: "alianza_varkhul", texto: "Varkhul cumplió y abrió las puertas, pero algo le pasa: sus ojos se han vuelto negros y su voz suena a muchas voces. «Corred… el Abismo cobra sus deudas.»" }] } } },
      { nombre: "El último guardián",
        relato: "Las estrellas caídas forman una flecha en el mapa y apuntan al Pico Cenizo. Ignárax no es un dragón cualquiera: es el sello del Abismo, y lo están volviendo loco desde abajo.",
        jefe: { nombre: "Ignárax, el sello enloquecido", texto: "Ignárax tiene las escamas cubiertas de ojos que no son suyos. «No puedo… parar…», ruge, y escupe fuego negro.",
          victoria: "Ignárax cae y os mira con sus propios ojos por última vez. «Bajad. Cerradlo.» Bajo él, la grieta se abre." },
        escenas: {
          intro: { titulo: "El cielo vacío",
            texto: "Sobre el Pico ya no queda ni una estrella. Los diablillos bajan de la montaña en procesión, cantando. Alguien les ha prometido un mundo nuevo.",
            opciones: [
              t("Contar las estrellas que quedan en el horizonte", INT, 12, "Siete, tan bajas que casi se tocan. Aún hay esperanza.", { xp: 4, bendicion: 1 }, "Ninguna. Quizá solo es que estáis cansados.", { xp: 1 }),
              t("Colarse entre la procesión", SAB, 12, "Con capuchas y cantando mal, nadie os mira. Subís rápido.", { xp: 5 }, "Cantáis tan mal que os descubren.", { almaTodos: -2 })] },
          medio: { titulo: "El observatorio abandonado",
            texto: "En la ladera, un observatorio en ruinas. Cartas celestes por el suelo: alguien calculó dónde caería cada estrella antes de que cayera.",
            opciones: [
              t("Estudiar las cartas", INT, 12, "Las cartas lo dejan claro: «{pista}»", { cpista: 1, xp: 5 }, "Demasiados números.", { xp: 1 }),
              o("Quemar las cartas", "Sin cartas, nadie podrá calcular la próxima caída.", { xp: 3, cmarca: "cartas_quemadas" })],
            variantes: [
              { si: ["corvo", "t0"], texto: "Corvo se detiene en un observatorio abandonado, nervioso. Las cartas del suelo tienen su letra. «Puedo explicarlo», dice. Y no lo explica." },
              { si: "corvo", texto: "Corvo se lanza sobre las cartas de un observatorio abandonado. «Alguien calculó cada caída antes de que pasara. Alguien muy bueno.» Parece celoso." }] },
          antesJefe: { titulo: "El sello",
            texto: "Ignárax se retuerce sobre su oro, luchando contra la voz que lleva dentro. Si lo matáis, el sello se rompe. Si no, la voz ganará igualmente.",
            opciones: [
              t("Hablarle al dragón", CAR, 14, "«Matadme… pero luego bajad y terminadlo.» El dragón os presta un poco de su fuerza.", { xp: 6, curaPct: 0.3, cmarca: "bendicion_dragon" }, "Solo responde la voz.", { xp: 2 }),
              t("Clavar la esquirla en el sello", SAB, 13, "La esquirla se hunde entre las escamas y brilla. La voz grita: le habéis hecho daño desde dentro.", { xp: 6, cmarca: "esquirla_clavada", cquita: "esquirla" }, "La esquirla rebota.", { xp: 2 }, { si: "esquirla" }),
              o("Atacar sin dudar", "No hay tiempo para dudas.", { xp: 2 })] } } },
      { nombre: "La noche sin estrellas",
        relato: "Bajo el oro del dragón, el Abismo. Arriba no quedan estrellas: todas han caído aquí, a la boca de algo que se las come como caramelos. Nhazgul está despierto y tiene hambre.",
        jefe: { nombre: "Nhazgul, el Devorador de Estrellas", texto: "En el centro del vacío flota un ojo del tamaño de una luna, rodeado de estrellas a medio comer. Nhazgul os mira como a dos o tres estrellas más.",
          victoria: "El Ojo revienta en una lluvia de luz. Las estrellas suben al cielo una a una, y Valdren vuelve a tener noche. Noche de verdad." },
        escenas: {
          intro: { titulo: "Estrellas a medio comer",
            texto: "Por el vacío flotan estrellas mordidas, apagándose despacio. Una, todavía caliente, os mira con algo parecido a la esperanza.",
            opciones: [
              t("Llevarse la estrella", FUE, 12, "Pesa poco y calienta mucho. Os ilumina el camino.", { xp: 5, pm: 4, cmarca: "estrella" }, "Os quema y se escapa flotando.", { almaTodos: -2 }),
              o("Dejarla descansar", "Se apaga en paz.", { xp: 3, moral: 1 })] },
          medio: { titulo: "El invocador",
            texto: "Al borde del Ojo, alguien sigue llamando estrellas con un telescopio de cristal negro. No se gira al oíros. «Llegáis tarde. Ya casi no quedan.»",
            opciones: [
              t("Romper el telescopio", FUE, 13, "Mil esquirlas de cristal negro. Las estrellas dejan de caer.", { xp: 7, cmarca: "telescopio" }, "El invocador os empuja hacia el Ojo.", { almaTodos: -4 }),
              t("Hacerle hablar", CAR, 13, "«Me prometió que yo sería la última estrella. La más brillante.» Y llora.", { xp: 6 }, "No os escucha.", { xp: 2 })],
            variantes: [
              { si: "acierto", texto: "Al borde del Ojo, un telescopio de cristal negro, abandonado. Su dueño ya no está: lo atrapasteis arriba. Sin nadie que lo maneje, apunta solo al vacío.",
                opciones: [t("Romper el telescopio", FUE, 11, "Mil esquirlas de cristal negro. Las estrellas dejan de caer.", { xp: 7, cmarca: "telescopio" }, "El cristal os corta las manos.", { almaTodos: -2 })] },
              { si: ["corvo", "t0"], titulo: "La traición de Corvo",
                texto: "El invocador se gira: es Corvo, con lentes de cristal negro. «Lo siento. Me prometió que yo sería la estrella más brillante.»",
                opciones: [
                  t("Convencerle de parar", CAR, 13, "Corvo rompe su telescopio llorando. «Contadlas por mí.» Y se queda atrás.", { xp: 8, cmarca: "telescopio", cadios: "corvo" }, "No os escucha. Huye con el telescopio.", { xp: 2, cadios: "corvo", cmarca: "corvo_traidor" }),
                  t("Arrebatarle el telescopio", FUE, 13, "Se lo quitáis y lo estrelláis contra el suelo.", { xp: 7, cmarca: "telescopio", cadios: "corvo" }, "Os esquiva y apunta el telescopio hacia vosotros.", { almaTodos: -4, cadios: "corvo", cmarca: "corvo_traidor" })] }] },
          antesJefe: vigilia("Quedan siete estrellas en el cielo de Valdren. Desde aquí abajo las veis temblar. El Ojo también las ve. Y se relame.", [
            o("Hacer brillar la estrella rescatada", "La estrella brilla tanto que el Ojo parpadea.", { xp: 5, cmarca: "brillo" }, { si: "estrella" })]) } }
    ],
    ayudas: [
      { si: "sin_coro", acto: 0, efecto: "debilita", valor: 3, texto: "Sin su coro de diablillos, el trol pelea sin fe." },
      { si: "punto_debil", acto: 0, efecto: "dano", valor: 8, texto: "Golpeáis justo donde brilla la estrella." },
      { si: "canto_estrella", acto: 0, efecto: "aturde", valor: 1, texto: "La estrella del trol responde a la esquirla: se retuerce un turno." },
      { si: "puerta", acto: 1, efecto: "debilita", valor: 3, texto: "Malakar sostiene la puerta con una mano y pelea con la otra." },
      { si: "runas", acto: 1, efecto: "maldice", valor: 99, texto: "Las runas de cierre le arrancan magia a cada golpe." },
      { si: "escolta_refugiados", acto: 2, efecto: "dano", valor: 8, texto: "Los refugiados del Grifo Tuerto lanzan antorchas al enemigo." },
      { si: "puertas", acto: 2, efecto: "debilita", valor: 2, texto: "Con las puertas abiertas, el castillo ya no protege a su señor." },
      { si: "luz_esquirla", acto: 2, efecto: "maldice", valor: 99, texto: "La luz de la esquirla quema la carne muerta." },
      { si: "oido", acto: 2, efecto: "aturde", valor: 1, texto: "Le oísteis venir: el primer golpe es vuestro." },
      { si: "bendicion_dragon", acto: 3, efecto: "debilita", valor: 3, texto: "El dragón lucha contra sí mismo: sus garras dudan." },
      { si: "esquirla_clavada", acto: 3, efecto: "dano", valor: 12, texto: "La esquirla clavada estalla en luz dentro del dragón." },
      { si: "telescopio", acto: 4, efecto: "debilita", valor: 3, texto: "Sin telescopio, el Ojo ya no recibe más estrellas." },
      { si: "brillo", acto: 4, efecto: "aturde", valor: 1, texto: "La estrella rescatada deslumbra al Ojo un turno." },
      { si: "corvo_traidor", acto: 4, efecto: "cura", valor: 10, texto: "Corvo apunta su telescopio al Ojo y le da de comer una estrella más." }],
    eventos: [
      { id: "es_crater", actos: [0, 1, 2], titulo: "Un cráter reciente",
        texto: "Un cráter humea en mitad del camino. En el fondo, una estrella pequeña se apaga despacio, con un zumbido triste.",
        opciones: [t("Recoger polvo de estrella", SAB, 12, "Brilla en el frasco y os llena de energía.", { pm: 5, xp: 3 }, "Os quemáis los dedos.", { alma: -2 }),
          t("Intentar reavivarla", CAR, 13, "Le habláis bajito. La estrella parpadea, se eleva un palmo… y sube al cielo.", { xp: 6, moral: 1, bendicion: 1 }, "Se apaga del todo.", { xp: 1 })] },
      { id: "es_corvo", actos: [1, 2, 3], si: "corvo", titulo: "Corvo mira al cielo", pnj: "gnomo",
        texto: "De noche, Corvo apunta el telescopio a un cielo cada vez más vacío y murmura números. Al veros, cambia de dirección muy deprisa.",
        opciones: [t("Mirar por el telescopio", INT, 12, "Una estrella tiembla justo donde apuntaba. Y en su libreta: «{pista}»", { cpista: 1, xp: 4 }, "Solo veis vuestro propio ojo reflejado.", { xp: 1 }),
          o("Preguntarle si está bien", "«Perfectamente.» Le tiemblan las manos.", { xp: 2 })] }],
    final: { titulo: "El cielo de Valdren", fondo: "pico",
      texto: "El cielo de Valdren tiembla con las pocas estrellas que quedan. Bajo el Pico, la grieta respira. Alguien tiene que decidir cómo se guarda una noche.",
      opciones: [
        { txt: "Devolver las estrellas al cielo", final: "estrellas_cielo" },
        { txt: "Sellar la grieta con vuestra luz", final: "estrellas_sello", si: "esquirla|estrella|esquirla_clavada" },
        { txt: "Heredar la corte de la noche", final: "estrellas_noche", si: "alianza_varkhul" },
        { txt: "Vender los meteoritos al mejor postor", final: "estrellas_venta" }] },
    finales: {
      estrellas_cielo: { titulo: "Siete y contando", texto: [
        "Subís las estrellas caídas al cielo una a una, con escaleras, catapultas y la ayuda de toda Villabruma. Es el trabajo más raro que habéis hecho nunca.",
        "Cada noche se enciende alguna más. Los niños las cuentan antes de dormir y siempre les sale una de más."] },
      estrellas_sello: { titulo: "Los guardianes de la noche", texto: [
        "Os quedáis junto a la grieta con vuestra luz robada al cielo, para que nada vuelva a subir.",
        "En Villabruma os llaman las Nuevas Estrellas. Bajáis a la taberna los viernes, brillando un poco, y nunca pagáis."] },
      estrellas_noche: { titulo: "La corte de la noche", texto: [
        "Heredáis el castillo de Varkhul y su corte de nobles pálidos. La noche ya no termina nunca en vuestras tierras, y a nadie se le ven las arrugas.",
        "Las cosechas se mueren, pero las fiestas son legendarias."] },
      estrellas_venta: { titulo: "El mercado de las estrellas", texto: [
        "Vendéis los meteoritos a nobles, magos y coleccionistas. Os hacéis inmensamente ricos.",
        "El cielo de Valdren se queda con siete estrellas para siempre. Los marineros se pierden, los poetas se deprimen y vosotros dormís estupendamente."] } },
    codas: [
      { texto: "En Valdren, a las peleas de taberna ahora las llaman «lluvias de estrellas». Las paga siempre el que empieza." },
      { si: ["corvo", "!t0"], texto: "Corvo Miraestrellas publicó un catálogo de las estrellas que volvieron. A una le puso vuestro nombre. Es pequeña y parpadea mucho." },
      { si: "corvo_enemigo", texto: "Corvo se compró otro telescopio. Cada vez que os ve pasar, os apunta con él y toma notas." },
      { si: "dibujo", texto: "El dibujo de la niña de la cripta cuelga en el Grifo Tuerto. Tiene exactamente las estrellas que hay ahora en el cielo. Nadie sabe cómo." },
      { si: "refugiados", texto: "El Grifo Tuerto tiene un techo nuevo con una ventana redonda justo donde cayó la estrella. Por si acaso, nadie se sienta debajo." },
      { si: ["acierto", "t0"], texto: "Corvo confesó que llamaba a las estrellas para verlas de cerca. Le condenaron a contarlas todas, cada noche. Dice que es el mejor castigo del mundo." },
      { si: ["acierto", "t1"], texto: "Lady Selene Aubrac perdió su colección de meteoritos. La devolvieron al cielo, piedra a piedra." },
      { si: ["acierto", "t2"], texto: "El viejo Mateo juró que solo quería que la taberna no cerrara tan pronto. Le prohibieron la entrada al Grifo Tuerto. Fue peor que la horca." },
      { si: "error|huido|sinacusar", texto: "Quien llamaba a las estrellas nunca fue descubierto. Algunas noches, una estrella tiembla más de la cuenta." }]
  });

  /* =====================================================================================
     Motor
     ===================================================================================== */
  const campDe = S => LISTA[(S && S.campana && S.campana.clave) || "ignarax"] || LISTA.ignarax;
  /* Partidas guardadas antes de las campañas: se juegan como la trama de Ignárax, sin escena de elección. */
  function estado(S) {
    if (!S.campana) S.campana = { clave: "ignarax", flags: {}, semillas: {}, elegida: true, vistos: [] };
    const c = S.campana;
    c.flags = c.flags || {}; c.semillas = c.semillas || {}; c.vistos = c.vistos || [];
    c.trama = c.trama || []; c.orden = c.orden || []; c.saltos = c.saltos || [];
    return c;
  }
  const tiene = (S, k) => (k.startsWith("m:") ? !!(S.memoria && S.memoria[k.slice(2)]) : !!(S.campana && S.campana.flags && S.campana.flags[k]));
  function cumple(S, cond) {
    if (!cond) return true;
    return (Array.isArray(cond) ? cond : [cond]).every(c => c.split("|").some(x => (x[0] === "!" ? !tiene(S, x.slice(1)) : tiene(S, x))));
  }
  /* Las marcas de campaña se reflejan en S.memoria como «clave.marca» para las codas del final. */
  function marcar(S, k, on) {
    const c = estado(S), m = `${c.clave}.${k}`;
    S.memoria = S.memoria || {};
    if (on) { c.flags[k] = true; S.memoria[m] = true; if (!c.orden.some(x => x[0] === k)) c.orden.push([k, Math.max(0, S.acto || 0)]); }
    else { delete c.flags[k]; delete S.memoria[m]; }
  }

  function pistaSiguiente(S, C) {
    const sem = estado(S).semillas, sos = C.sospechosos;
    if (!sos || !sos[sem.traidor]) return "";
    const n = sem.pistas || 0, s = sos[sem.traidor];
    if (n >= 3) return `Todo encaja: tiene que ser ${s.desc}.`;
    return s.pistas[(sem.orden || [0, 1, 2])[n]];
  }
  function rellenar(S, C, s) {
    if (!s || typeof s !== "string") return s || "";
    const sem = estado(S).semillas, sos = C.sospechosos || [];
    return s.replace(/\{(\w+)\}/g, (m, k) => {
      if (k === "rival") return C.rival ? C.rival.nombre : "";
      if (k === "traidor") return sos[sem.traidor] ? sos[sem.traidor].nombre : "alguien";
      if (k === "crimen") return C.crimen || "todo esto";
      if (k === "pista") return pistaSiguiente(S, C) || "Nada que no supierais ya.";
      return m;
    });
  }
  /* Convierte una escena de campaña en una escena del juego (JSON plano), eligiendo variante y opciones. */
  function construir(S, C, base, extra = {}) {
    if (!base) return null;
    const v = (base.variantes || []).find(x => cumple(S, x.si));
    const b = v ? Object.assign({}, base, v) : base;
    const ops = copia(b.opciones || []).filter(x => cumple(S, x.si)).map(x => {
      delete x.si;
      x.txt = rellenar(S, C, x.txt);
      if (x.etiqueta) x.etiqueta = rellenar(S, C, x.etiqueta);
      ["ok", "ko"].forEach(r => { if (x[r]) { x[r].t = rellenar(S, C, x[r].t); x[r].fx = x[r].fx || {}; } });
      if (x.stat && !x.ko) x.ko = { t: "No sale bien.", fx: {} };
      return x;
    });
    if (!ops.length) ops.push(o("Seguir adelante", "", {}));
    const e = { tipo: "prueba", historia: true, trama: C.titulo, titulo: rellenar(S, C, b.titulo), texto: rellenar(S, C, b.texto), opciones: ops };
    if (b.pnj) e.pnj = b.pnj;
    if (b.fondo) e.fondo = b.fondo;
    return Object.assign(e, extra);
  }

  /* Elige la campaña (clave o null = al azar) y siembra sus semillas: traidor, orden de las pistas y presagio. */
  function elegirCampana(S, clave) {
    const k = LISTA[clave] ? clave : azar(ORDEN), C = LISTA[k];
    S.memoria = S.memoria || {};
    const previa = S.campana && S.campana.clave;
    if (previa) Object.keys(S.memoria).forEach(m => { if (m === `camp:${previa}` || m.startsWith(previa + ".")) delete S.memoria[m]; });
    const semillas = { presagio: azar(PRESAGIOS).id };
    if (C.sospechosos) Object.assign(semillas, { traidor: Math.floor(Math.random() * C.sospechosos.length), orden: barajar([0, 1, 2]), pistas: 0, vistas: [] });
    S.campana = { clave: k, flags: {}, semillas, elegida: true, vistos: [] };
    S.memoria[`camp:${k}`] = true;
    if (C.sospechosos) marcar(S, `t${semillas.traidor}`, true);
    return k;
  }
  const presagioDe = S => PRESAGIOS.find(p => p.id === estado(S).semillas.presagio) || null;

  /* La primera escena de la partida: elegir trama con la maquinaria de escenas de siempre. */
  function escenaEleccion() {
    const forzada = typeof window !== "undefined" && window.__dym && window.__dym.campana;
    let claves = barajar(ORDEN);
    if (LISTA[forzada]) claves = [forzada].concat(claves.filter(k => k !== forzada));
    const ofrecidas = claves.slice(0, 3), resto = claves.filter(k => !ofrecidas.includes(k)), alAzar = azar(resto.length ? resto : claves);
    const opciones = ofrecidas.map(k => ({ txt: LISTA[k].opcion, etiqueta: LISTA[k].titulo, campana: k, stat: null, ok: { t: LISTA[k].gancho, fx: { campana: k } } }));
    opciones.push({ txt: "Lo que digan los dados", etiqueta: "Trama al azar", campana: alAzar, stat: null,
      ok: { t: `Los dados ruedan y deciden: «${LISTA[alAzar].titulo}». ${LISTA[alAzar].gancho}`, fx: { campana: alAzar } } });
    return { tipo: "prueba", historia: true, eleccionTrama: true, fondo: "taberna", pnj: "tabernero", titulo: "¿Qué os trae al camino?",
      texto: "En el Grifo Tuerto todo el mundo tiene una historia, y casi todas empiezan con una mala idea. La vuestra fue…", opciones };
  }
  /* Si legado.js recuerda una partida anterior, el acto I la menciona (una línea, sin azar). */
  function lineaLegado(C) {
    try {
      if (typeof LEGADO === "undefined" || !LEGADO) return "";
      const L = typeof LEGADO.ultimo === "function" ? LEGADO.ultimo() : LEGADO.ultimo || (typeof LEGADO.leyendas === "function" ? LEGADO.leyendas()[0] : null);
      if (!L || !L.grupo || !L.grupo.length) return "";
      const h = L.grupo[0].n, jefe = L.jefe || "el dragón", otra = L.campana === C.clave;
      if (L.fin === "derrota") return `En el Grifo Tuerto aún se brinda por ${h}, que cayó camino de ${jefe}.${otra ? " Empezó igual que vosotros." : ""}`;
      return `Aún se habla de ${h}${L.grupo.length > 1 ? " y los suyos" : ""}, que acabaron con ${jefe}.${otra ? " Esta historia ya la contaron otros: ojalá la terminéis mejor." : " Vosotros aún no sois nadie."}`;
    } catch (e) { return ""; }
  }
  function relatoActo(S) {
    const C = campDe(S), A = C.actos && C.actos[S.acto], base = D.ACTOS[S.acto];
    let texto = rellenar(S, C, A ? A.relato : base.intro);
    if (S.acto === 0) {
      texto = `<b>${C.titulo}.</b> ${texto}`;
      const P = presagioDe(S);
      if (P) texto += ` <b>Presagio · ${P.nombre}:</b> ${P.texto}`;
      const L = lineaLegado(C);
      if (L) texto += ` ${L}`;
    }
    return { tipo: "relato", trama: C.titulo, fondo: typeof MUNDO !== "undefined" ? "mundo" : base.fondos[0], titulo: `Acto ${D.ROMANOS[S.acto]}: ${A ? A.nombre : base.nombre}`, texto, boton: "Continuar" };
  }
  /* Lo que se encadena tras el relato de cada acto. */
  function colaActo(S) {
    const C = campDe(S), H = D.HISTORIA && D.HISTORIA[S.acto], cola = [];
    if (S.acto === 0) { if (C.origen) cola.push({ campana: "origen" }); if (C.clave === "ignarax" && H && H.intro) cola.push({ historia: "intro" }); }
    else if (H && H.intro) cola.push({ historia: "intro" });
    const R = C.rumbos && C.rumbos[S.acto];
    if (R && !(R.marcas || []).some(k => tiene(S, k))) cola.unshift({ campana: "rumbo" });
    if (tramaDe(C, S.acto).length) cola.push({ campana: "slot:intro" });
    if (C.sospechosos && S.acto === (C.acusarEn === undefined ? 3 : C.acusarEn) && !tiene(S, "acusado")) cola.push({ campana: "acusacion" });
    return cola;
  }
  function escenaAcusacion(S) {
    const C = campDe(S), A = C.acusacion, sem = estado(S).semillas, sos = C.sospechosos;
    const vistas = sem.vistas || [];
    const texto = A.texto + (vistas.length ? ` <b>Lo que sabéis:</b> ${vistas.map(v => `«${v}»`).join(" ")}` : " No habéis reunido ni una pista: tocará fiarse del instinto.");
    const opciones = sos.map((s, i) => {
      const bien = i === sem.traidor;
      return { txt: `Acusar a ${s.nombre}`, etiqueta: s.desc, stat: null,
        ok: bien ? { t: A.acierto.replace("{acusado}", s.nombre), fx: { cmarca: ["acusado", "acierto"], oro: 15, xp: 8, botin: true } }
          : { t: A.error.replace("{acusado}", s.nombre), fx: { cmarca: ["acusado", "error"], xp: 2, moral: -1 } } };
    });
    opciones.push(t("Tender una trampa al culpable", INT, 15, rellenar(S, C, A.trampa), { cmarca: ["acusado", "acierto"], xp: 10 },
      "La trampa salta en vacío. Quien fuera, ya sabe que lo buscáis.", { cmarca: ["acusado", "huido"], xp: 2 }));
    opciones.push(o("No acusar a nadie", A.nadie, { cmarca: ["acusado", "sinacusar"], xp: 1 }));
    return { tipo: "prueba", historia: true, acusacion: true, trama: C.titulo, titulo: A.titulo, texto, opciones };
  }
  /* Escenas de recambio si una campaña no trae alguna (nunca se usa la historia de Ascua fuera de su trama). */
  const GENERICAS = {
    intro: { titulo: "El camino sigue", texto: "El camino se abre ante vosotros. Nadie dijo que fuera a ser fácil; de hecho, os dijeron justo lo contrario.",
      opciones: [t("Explorar con cuidado", SAB, 12, "Encontráis un atajo y provisiones olvidadas.", { comida: 2, xp: 3 }, "El atajo era más largo.", { xp: 1 }), o("Avanzar sin pausa", "Paso firme.", { xp: 2 })] },
    medio: { titulo: "Un alto en el camino", texto: "A mitad de camino os detenéis a recuperar el aliento. Por delante, lo peor. Por detrás, lo que ya no se puede cambiar.",
      opciones: [o("Descansar", "El descanso os sienta bien.", { curaPct: 0.2, xp: 2 }), t("Entrenar", CAR, 11, "Os animáis unos a otros.", { xp: 4 }, "Acabáis discutiendo.", { xp: 1 })] },
    antesJefe: vigilia("El enemigo os espera al final del camino. Respirad hondo.")
  };
  function escena(S, tipo) {
    const C = campDe(S);
    if (tipo === "eleccion") return escenaEleccion();
    if (tipo === "relato") return relatoActo(S);
    if (tipo === "origen") return construir(S, C, C.origen, { origen: true });
    if (tipo === "acusacion") return C.sospechosos && C.acusacion ? escenaAcusacion(S) : null;
    if (tipo === "rumbo") { const R = C.rumbos && C.rumbos[S.acto]; return R ? construir(S, C, R, { rumbo: true }) : null; }
    if (tipo === "slot:intro") { encolar(S, "intro"); return null; }
    if (tipo === "saltos") return escenaSaltos(S);
    if (typeof tipo === "string" && tipo.startsWith("t:")) return escenaTrama(S, tipo.slice(2));
    return null;
  }
  function escenaHistoria(S, parte) {
    const C = campDe(S), c = estado(S);
    /* Antes del jefe: primero lo que quedó pendiente de la trama del acto (y lo que costó saltárselo). */
    if (parte === "antesJefe" && C.trama && c.colaJefe !== S.acto) {
      c.colaJefe = S.acto;
      const lista = encolar(S, "jefe");
      if (lista.length || c.saltos.length) {
        S.siguiente = lista.map(b => ({ campana: "t:" + b.id })).concat([{ historia: "antesJefe" }], S.siguiente || []);
        if (c.saltos.length) return escenaSaltos(S);
        while (S.siguiente.length && S.siguiente[0].campana) { const e = escenaTrama(S, S.siguiente.shift().campana.slice(2)); if (e) return e; }
        if (S.siguiente[0] && S.siguiente[0].historia === "antesJefe") S.siguiente.shift();
      }
    }
    if (parte === "medio") encolar(S, "medio");
    if (C.clave === "ignarax" && !(C.actos && C.actos[S.acto])) return null;
    const A = C.actos && C.actos[S.acto], base = (A && A.escenas && A.escenas[parte]) || GENERICAS[parte];
    return construir(S, C, base);
  }
  /* Sucesos de campaña (y pistas) mezclados con los de siempre en el camino y en las casillas de suceso. */
  function escenaSuelta(S, prob, extra) {
    if (!S || S.acto < 0) return null;
    const fila = (S.mapa && S.mapa.fila) || 0, pos = colocados(S);
    const camino = S.campana ? pendientes(S).find(b => b.en === "camino" && !pos.has(b.id) && (b.fila || 2) <= fila) : null;
    if (camino) { const e = escenaTrama(S, camino.id); if (e) return Object.assign(e, extra.viaje ? { viaje: true } : {}); }
    if (Math.random() >= prob) return null;
    const C = campDe(S), c = estado(S);
    const propios = (C.eventos || []).filter(e => (!e.actos || e.actos.includes(S.acto)) && cumple(S, e.si) && !c.vistos.includes(e.id));
    const pistas = C.sospechosos && S.acto <= 2 && (c.semillas.pistas || 0) < 3 ? PISTAS_EV.filter(e => !c.vistos.includes(e.id)) : [];
    const pool = propios.concat(pistas);
    if (!pool.length) return null;
    const ev = azar(pool);
    c.vistos.push(ev.id);
    return construir(S, C, ev, Object.assign({ historia: false }, extra));
  }


  /* =====================================================================================
     Trama por pasos: escenas principales y misiones secundarias repartidas por el acto.
     C.trama[acto] = [{ id, en, fila, sec, obligatorio, si, titulo, pista, texto, opciones, variantes, salta }]
     · en: "intro" (tras el relato del acto), "medio" (con la escena de mitad de acto), "camino" (por el camino,
       en cuanto se llegue a la fila indicada) o "jefe" (justo antes del jefe).
     · sec: clave de la misión secundaria (si no, es trama principal). salta: { texto, cmarca } si se deja atrás.
     Con el mapa nuevo (nodosTrama / escenaTrama) los pasos «medio» y «camino» se ofrecen como casillas;
     si el mapa no los coloca, llegan igual por los ganchos de siempre (medio, viaje/suceso o antes del jefe).
     ===================================================================================== */
  const tramaDe = (C, acto) => (C && C.trama && C.trama[acto]) || [];
  const hecho = (S, id) => !!(S.campana && S.campana.trama && S.campana.trama.includes(id));
  const pendientes = (S, acto = S.acto) => tramaDe(campDe(S), acto).filter(b => !hecho(S, b.id) && cumple(S, b.si));
  const deMapa = b => b.en === "camino" || b.en === "medio";
  const buscarPaso = (C, id) => { for (const a of Object.keys(C.trama || {})) { const b = C.trama[a].find(x => x.id === id); if (b) return b; } return null; };
  /* Pasos de trama que el mapa ya ha colocado en alguna casilla (nodo.trama = id). */
  function colocados(S) {
    const out = new Set();
    ((S && S.mapa && S.mapa.filas) || []).forEach(f => (f || []).forEach(n => { if (n && n.trama) out.add(n.trama); }));
    return out;
  }
  /* Mete en S.siguiente los pasos pendientes de un hueco. Para «jefe» devuelve la lista sin meterla. */
  function encolar(S, hueco) {
    const C = campDe(S), pos = colocados(S);
    estado(S);
    if (!C.trama) return [];
    const pend = pendientes(S);
    if (hueco === "jefe") {
      const lista = [];
      pend.filter(b => b.en !== "jefe").forEach(b => {
        if (pos.has(b.id) && (b.sec || b.salta)) saltar(S, C, b);
        else lista.push(b);
      });
      return lista.concat(pend.filter(b => b.en === "jefe"));
    }
    const lista = hueco === "intro" ? pend.filter(b => b.en === "intro")
      : pend.filter(b => !pos.has(b.id) && (b.en === "medio" || (b.en === "camino" && (b.fila || 2) <= 3)));
    if (lista.length) S.siguiente = lista.map(b => ({ campana: "t:" + b.id })).concat(S.siguiente || []);
    return lista;
  }
  function saltar(S, C, b) {
    const c = estado(S);
    if (!c.trama.includes(b.id)) c.trama.push(b.id);
    const sl = b.salta || {};
    if (sl.cmarca) [].concat(sl.cmarca).forEach(k => marcar(S, k, true));
    if (sl.texto) c.saltos.push(rellenar(S, C, sl.texto));
  }
  function escenaSaltos(S) {
    const C = campDe(S), c = estado(S);
    if (!c.saltos.length) return null;
    const texto = c.saltos.join(" ");
    c.saltos = [];
    return { tipo: "prueba", historia: true, trama: C.titulo, titulo: "Lo que dejasteis atrás", texto, opciones: [o("Seguir adelante", "Lo hecho, hecho está. Y lo no hecho, también.", {})] };
  }
  /* Contrato con el mapa: pasos de trama que se pueden ofrecer como casillas en el acto (no toca S). */
  function nodosTrama(S, acto) {
    if (!S || !S.campana) return [];
    const a = acto === undefined || acto === null ? S.acto : acto, C = campDe(S);
    return pendientes(S, a).filter(deMapa).map(b => ({
      id: b.id, titulo: rellenar(S, C, b.titulo), pista: rellenar(S, C, b.pista || b.titulo),
      ruta: b.sec || "trama", fila: Math.max(1, Math.min(6, b.fila || (b.en === "medio" ? 3 : 2))),
      obligatorio: !b.sec && b.obligatorio !== false }));
  }
  /* La escena de un paso de trama (nodo = { trama | id } o el id). Lo marca como hecho. null si ya pasó o no toca. */
  function escenaTrama(S, nodo) {
    if (!S || !nodo) return null;
    const id = typeof nodo === "string" ? nodo : nodo.trama || nodo.id, C = campDe(S), b = buscarPaso(C, id);
    if (!b || hecho(S, id) || !cumple(S, b.si)) return null;
    estado(S).trama.push(id);
    return construir(S, C, b, { pasoTrama: id, secundaria: b.sec || null });
  }

  /* ---------- Crónica: las decisiones que marcaron la partida, por actos ---------- */
  function cronicaLista(S) {
    if (!S || !S.campana) return [];
    const C = campDe(S), c = estado(S), T = C.cronica || {}, out = [];
    const orden = c.orden.length ? c.orden : Object.keys(c.flags).map(k => [k, null]);
    orden.forEach(([k, a]) => {
      if (!c.flags[k] || !T[k]) return;
      const e = [].concat(T[k]).map(x => (typeof x === "string" ? { t: x } : x)).find(x => cumple(S, x.si));
      if (e) out.push({ acto: a, marca: k, texto: rellenar(S, C, e.t) });
    });
    const sos = C.sospechosos && C.sospechosos[c.semillas.traidor];
    if (sos) out.push({ acto: null, marca: "traidor", texto: tiene(S, "acierto") ? `Desenmascarasteis a ${sos.nombre}, ${sos.desc}.`
      : `El traidor era ${sos.nombre}, ${sos.desc}. ${tiene(S, "error") ? "Señalasteis a otra persona en su lugar." : "Nunca lo supisteis del todo."}` });
    return out;
  }
  function cronica(S) {
    const l = cronicaLista(S);
    if (!l.length) return "";
    return `<h3>Crónica de la partida</h3><ol class="cronica">${l.map(x => `<li>${x.acto !== null && x.acto !== undefined ? `<b>Acto ${D.ROMANOS[x.acto]}</b> ` : ""}${x.texto}</li>`).join("")}</ol>`;
  }
  /* Para el diario: pistas, decisiones (con su consecuencia) y personajes que recuerdan al grupo. */
  function diario(S) {
    const out = { pistas: [], decisiones: [], personajes: [] };
    if (!S || !S.campana) return out;
    const C = campDe(S), c = estado(S), T = C.cronica || {};
    out.pistas = (c.semillas.vistas || []).slice();
    c.orden.forEach(([k, a]) => {
      if (!c.flags[k] || !T[k]) return;
      const e = [].concat(T[k]).map(x => (typeof x === "string" ? { t: x } : x)).find(x => cumple(S, x.si));
      if (e) out.decisiones.push({ txt: rellenar(S, C, e.t), consecuencia: e.c ? rellenar(S, C, e.c) : "", acto: a });
    });
    (C.personajes || []).forEach(p => { if (cumple(S, p.si)) out.personajes.push({ nombre: rellenar(S, C, p.nombre), nota: rellenar(S, C, p.nota) }); });
    const N = C.nemesis, n = c.nemesis;
    if (N && n) out.personajes.push({ nombre: N.nombre[0].toUpperCase() + N.nombre.slice(1), nota: (N.notas || {})[n.estado] || N.desc || "" });
    if (S.companero && S.companero.clave && COMPANEROS[S.companero.clave]) out.personajes.push({ nombre: COMPANEROS[S.companero.clave].nombre, nota: "Viaja con vosotros." });
    return out;
  }
  /* Precios de las tiendas según lo que hicisteis (C.precios = [{ si, mult }]). */
  function multPrecio(S) {
    if (!S || !S.campana) return 1;
    return (campDe(S).precios || []).filter(p => cumple(S, p.si)).reduce((m, p) => m * p.mult, 1);
  }

  /* ---------- Ganchos que llama juego.js ---------- */
  function alEmpezarActo(S) {
    if (!S.campana) { if (S.acto === 0) { elegirCampana(S, null); S.campana.elegida = false; } else estado(S); }
    if (S.acto === 0 && !S.campana.elegida) { S.esc = escenaEleccion(); S.siguiente = []; return; }
    const C = campDe(S);
    if (S.acto === 0 || (C.actos && C.actos[S.acto])) { const r = relatoActo(S); S.esc.titulo = r.titulo; S.esc.texto = r.texto; S.esc.trama = r.trama; }
    S.siguiente = colaActo(S);
    S.esc.boton = S.siguiente.length ? "Continuar" : "Ver el mapa";
  }
  function aplicarFxCampana(S, f, out, actor) {
    if (!f || !S) return;
    if (f.campana) {
      const k = elegirCampana(S, f.campana), C = LISTA[k], P = presagioDe(S);
      out.push(`Trama: ${C.titulo}`);
      if (P && P.fx && typeof aplicarFx === "function") out.push(...aplicarFx(P.fx, actor));
      S.siguiente = [{ campana: "relato" }].concat(colaActo(S), S.siguiente || []);
    }
    if (f.cnemesis) { estado(S).nemesis = { estado: f.cnemesis, acto: Math.max(0, S.acto || 0) }; marcar(S, `nem_${f.cnemesis}`, true); }
    if (f.companero && COMPANEROS[f.companero] && typeof COMPANEROS_X !== "undefined" && COMPANEROS_X && typeof COMPANEROS_X.reclutar === "function") {
      try { COMPANEROS_X.reclutar(S, f.companero, COMPANEROS[f.companero]); } catch (e) {}
    }
    if (f.cmarca) [].concat(f.cmarca).forEach(k => marcar(S, k, true));
    if (f.cquita) [].concat(f.cquita).forEach(k => marcar(S, k, false));
    if (f.cpista) {
      const C = campDe(S), sem = estado(S).semillas;
      if (C.sospechosos) {
        const txt = pistaSiguiente(S, C);
        sem.pistas = Math.min(3, (sem.pistas || 0) + 1);
        sem.vistas = sem.vistas || [];
        if (txt && !sem.vistas.includes(txt)) sem.vistas.push(txt);
        out.push("Pista anotada");
      }
    }
    if (f.cadios && S.companero && S.companero.clave === f.cadios) {
      out.push(`${(COMPANEROS[f.cadios] || { nombre: f.cadios }).nombre} se separa del grupo`);
      S.companero = null;
    }
  }
  /* La némesis de la campaña vuelve en el acto C.nemesis.vuelve: { N, n, frase } o null. */
  function nemesisVuelve(S) {
    const C = campDe(S), N = C.nemesis, n = S && S.campana && S.campana.nemesis;
    if (!N || !n || n.estado === "muerto" || S.acto !== (N.vuelve === undefined ? 3 : N.vuelve)) return null;
    return { N, n, frase: rellenar(S, C, (N.frases || {})[n.estado] || "") };
  }
  function ajustarJefe(S, esc) {
    const r = ajustarJefeBase(S, esc), V = r && nemesisVuelve(S);
    if (V && V.frase) r.texto = `${r.texto || ""} <b>${V.N.nombre[0].toUpperCase() + V.N.nombre.slice(1)}</b> está a su lado: «${V.frase}»`.trim();
    return r;
  }
  function ajustarJefeBase(S, esc) {
    const C = campDe(S), A = C.actos && C.actos[S.acto], J = (A && A.jefe) || (C.jefesExtra && C.jefesExtra[S.acto]);
    if (!J || !esc) return esc;
    const v = (J.variantes || []).find(x => cumple(S, x.si)), j = Object.assign({}, J, v || {});
    if (!j.nombre) return esc;
    if (j.clave && D.ENEMIGOS[j.clave]) esc.enemigo = j.clave;
    esc.titulo = rellenar(S, C, j.nombre);
    if (j.texto) esc.texto = rellenar(S, C, j.texto);
    if (j.victoria && esc.victoria) esc.victoria.t = rellenar(S, C, j.victoria);
    esc.trama = C.titulo;
    estado(S).jefe = { acto: S.acto, nombre: esc.titulo, clave: esc.enemigo };
    return esc;
  }
  /* Solo lectura, para la interfaz (mapa, barra de título): qué jefe y qué nombre de acto tocan según la trama. */
  function jefeDelActo(S, i = S && S.acto) {
    const C = campDe(S), A = C.actos && C.actos[i], J = (A && A.jefe) || (C.jefesExtra && C.jefesExtra[i]), base = D.ACTOS[Math.max(0, i || 0)];
    const v = J && (J.variantes || []).find(x => cumple(S, x.si)), j = J && Object.assign({}, J, v || {});
    if (!j || !j.nombre) return { nombre: D.ENEMIGOS[base.jefe].nombre, clave: base.jefe };
    return { nombre: rellenar(S, C, j.nombre), clave: j.clave && D.ENEMIGOS[j.clave] ? j.clave : base.jefe };
  }
  const nombreActo = (S, i = S && S.acto) => { const C = campDe(S), A = C.actos && C.actos[i]; return A ? A.nombre : D.ACTOS[Math.max(0, i || 0)].nombre; };
  const nombreJefe = (S, clave) => { const j = S && S.campana && S.campana.jefe; return j && j.acto === S.acto && j.clave === clave ? j.nombre : null; };
  /* h = { danar(v), estado(nombre, turnos), log(t, clase), fx(efecto) }: utilidades del combate de juego.js. */
  function alEmpezarJefe(S, r, h) {
    if (!S || !r || r.hp <= 0) return;
    const C = campDe(S), lista = (C.ayudas || []).filter(a => a.acto === S.acto && cumple(S, a.si));
    const P = presagioDe(S);
    if (P && P.ayuda && P.ayuda.acto === S.acto) lista.push(P.ayuda);
    const acusarEn = C.acusarEn === undefined ? 3 : C.acusarEn;
    const V = nemesisVuelve(S);
    if (V) {
      const ef = (V.N.efectos || {})[V.n.estado] || { efecto: "fuerte", valor: 2, texto: `${V.N.nombre} vuelve con ganas de revancha` };
      lista.push(tiene(S, "nm_preparados") ? { efecto: "debilita", valor: 2, texto: V.N.preparados || `Os esperabais a ${V.N.nombre}: su trampa se vuelve contra el enemigo` } : ef);
    }
    if (C.acusacion && S.acto === acusarEn && tiene(S, "acusado"))
      lista.push(tiene(S, "acierto") ? { efecto: "debilita", valor: 3, texto: C.acusacion.ayudaOk } : { efecto: "fuerte", valor: 2, texto: C.acusacion.ayudaKo });
    lista.forEach(A => {
      if (r.hp <= 0) return;
      const txt = rellenar(S, C, A.texto), malo = A.efecto === "cura" || A.efecto === "fuerte";
      h.fx({ tipo: "anuncio", texto: txt, sub: "Vuestras decisiones", tono: malo ? "ko" : "turno" });
      if (A.efecto === "dano") h.log(`${txt} → ${h.danar(A.valor || 8)}`, "esc");
      else if (A.efecto === "debilita") { h.estado("debil", A.valor || 3); h.log(txt, "esc"); }
      else if (A.efecto === "aturde") { h.estado("paralisis", A.valor || 1); h.log(txt, "esc"); }
      else if (A.efecto === "maldice") { h.estado("maldito", A.valor || 99); h.log(txt, "esc"); }
      else if (A.efecto === "cura") { r.hpMax += A.valor || 10; r.hp += A.valor || 10; h.log(txt, "ko"); }
      else if (A.efecto === "fuerte") { r.atk += A.valor || 2; h.log(txt, "ko"); }
    });
  }
  function escenaFinal(S) {
    const C = campDe(S);
    if (!C.final) return null;
    const abismo = S.acto >= 4;
    const opciones = C.final.opciones.filter(x => cumple(S, x.si)).map(x => ({ txt: x.txt, final: x.final }));
    if (opciones.length < 2) opciones.push(...C.final.opciones.filter(x => !x.si && !opciones.some(y => y.final === x.final)).map(x => ({ txt: x.txt, final: x.final })));
    return { tipo: "final", trama: C.titulo, fondo: abismo ? "ruinas" : C.final.fondo || "guarida", titulo: C.final.titulo,
      texto: (abismo ? "Subís del Abismo con las manos vacías y los ojos llenos de estrellas. " : "") + rellenar(S, C, C.final.texto), opciones };
  }

  /* ---------- Registro: finales y codas de cada campaña en DATOS ---------- */
  function registrarFin(k, finales, listaCodas) {
    Object.keys(finales || {}).forEach(f => { D.FINALES[f] = finales[f]; });
    const codas = (listaCodas || []).map(cd => {
      const conds = cd.si ? [].concat(cd.si) : [];
      const req = [`camp:${k}`], falta = [];
      conds.forEach(x => { if (x[0] === "!") falta.push(`${k}.${x.slice(1)}`); else if (!x.includes("|")) req.push(`${k}.${x}`); });
      /* «a|b»: una coda por alternativa con el mismo texto. Úsese solo con marcas que se excluyen entre sí
         (acierto / error / huido / sinacusar), para que no salga dos veces. */
      const alternativas = conds.filter(x => x.includes("|"));
      const base = { requiere: req, falta: falta[0], final: cd.final || null, texto: cd.texto, campana: k };
      if (!alternativas.length) return [base];
      return alternativas[0].split("|").map(a => Object.assign({}, base, { requiere: req.concat(`${k}.${a}`) }));
    });
    /* Primero las de campaña: solo casan en su propia trama, y así no las corta el límite de seis. */
    if (Array.isArray(D.CODAS)) D.CODAS.unshift(...[].concat(...codas));
  }
  ORDEN.forEach(k => registrarFin(k, LISTA[k].finales, LISTA[k].codas));

  /* Amplía una campaña con más trama (campanas_2.js…): pasos, rumbos, ayudas, sucesos, finales, codas, crónica. */
  function ampliar(clave, X) {
    const C = LISTA[clave];
    if (!C || !X) return;
    C.trama = C.trama || {};
    Object.keys(X.trama || {}).forEach(a => { C.trama[a] = (C.trama[a] || []).concat(X.trama[a]); });
    C.rumbos = Object.assign(C.rumbos || {}, X.rumbos || {});
    C.ayudas = (C.ayudas || []).concat(X.ayudas || []);
    C.eventos = (C.eventos || []).concat(X.eventos || []);
    C.precios = (C.precios || []).concat(X.precios || []);
    C.cronica = Object.assign(C.cronica || {}, X.cronica || {});
    if (X.finalOpciones && C.final) C.final.opciones = X.finalOpciones.concat(C.final.opciones);
    if (X.finalTexto && C.final) C.final.texto = X.finalTexto;
    Object.keys(X.jefes || {}).forEach(a => {
      const A = C.actos && C.actos[a];
      if (A && A.jefe) A.jefe.variantes = X.jefes[a].concat(A.jefe.variantes || []);
      else { C.jefesExtra = C.jefesExtra || {}; C.jefesExtra[a] = { variantes: X.jefes[a].concat((C.jefesExtra[a] || {}).variantes || []) }; }
    });
    Object.keys(X.escenas || {}).forEach(a => {
      const A = C.actos && C.actos[a];
      if (!A || !A.escenas) return;
      Object.keys(X.escenas[a]).forEach(p => { const e = A.escenas[p]; if (e) e.variantes = X.escenas[a][p].concat(e.variantes || []); });
    });
    Object.assign(COMPANEROS, X.companeros || {});
    if (X.nemesis) C.nemesis = X.nemesis;
    C.personajes = (C.personajes || []).concat(X.personajes || []);
    registrarFin(clave, X.finales, X.codas);
  }

  return {
    CAMPANAS: LISTA, ORDEN, COMPANEROS, PRESAGIOS,
    elegirCampana, campana: campDe, cumple, escena, escenaHistoria, alEmpezarActo, escenaFinal,
    escenaViaje: S => escenaSuelta(S, 0.5, { viaje: true }),
    escenaEvento: S => escenaSuelta(S, 0.35, {}),
    aplicarFx: aplicarFxCampana, ajustarJefe, nombreJefe, alEmpezarJefe, jefeDelActo, nombreActo,
    nodosTrama, escenaTrama, cronica, cronicaLista, multPrecio, ampliar, diario,
    ayudantes: { o, t, vigilia, INT, FUE, CAR, SAB }
  };
})();
