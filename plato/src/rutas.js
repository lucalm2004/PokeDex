/* Dados y Mazmorras · rutas del mapa: cada acto es una región con rutas con nombre que se cruzan.
   Se carga después de lugares.js y antes de juego.js; amplía el objeto global DATOS.

   RUTAS[acto] = [{ id, nombre, lema, gentes, peligro 1-3, botin 1-3, largo 0-2 (raciones que cuesta recorrerla),
     lugares: [tres ids de LUGARES, en orden de marcha], fauna: [enemigos], esbirros: [esbirros],
     tipos: { tipoDeCasilla: peso }, rasgos: [rasgos posibles], faccion: id hostil que vive allí,
     guarida: { lugar, enemigo, nombreRival, titulo, texto, pista, despejado } (élite que, si cae, despeja la ruta) }]
   En cada mapa salen tres: siempre la segura (peligro 1), la peligrosa (peligro 3) y otra.

   FACCIONES: reputación por acto (S.mundo.rep). Las hostiles (enemigos) se pueden enfadar o tolerar;
   las amigas (tienda) cambian los precios de la tienda del acto.
   AUXILIOS[acto]: alguien pide ayuda en una casilla del mapa. Acudir lo salva (aliado); pasar de largo tiene
   consecuencias más adelante (la pista del lugar cambia, la reputación cae y aparecen los supervivientes).
   ALIADOS: lo que hace por vosotros quien salvasteis (descuento, ayuda contra el jefe, información, regalo, eco).
   ENCUADRES / PISTAS_ENEMIGO / PARLEY: textos de los encuentros; las pistas describen lo que de verdad hay. */
(() => {
  "use strict";
  const D = DATOS;

  /* ---------- Rutas por acto ---------- */
  D.RUTAS = {
    /* Acto I · El Camino del Bosque */
    0: [
      { id: "camino_real", nombre: "El camino real", lema: "Ancho y concurrido, pero largo", gentes: "Peregrinos, buhoneros y algún lobo",
        peligro: 1, botin: 1, largo: 2, lugares: ["grifo_tuerto", "cruz_peregrinos", "posta_abandonada"],
        fauna: ["lobo", "rata"], esbirros: ["rata", "lobo"], tipos: { evento: 4, tienda: 2, combate: 2, santuario: 2, tesoro: 1, hoguera: 1 },
        rasgos: ["provisiones", "monedas", "bendito"] },
      { id: "senda_krug", nombre: "La senda de Krug", lema: "Atajo por tierra goblin", gentes: "Los goblins de Krug y sus huargos",
        peligro: 3, botin: 3, largo: 0, lugares: ["vado_ahorcado", "campamento_krug", "torre_vigia"], faccion: "krug",
        fauna: ["goblin", "lobo"], esbirros: ["goblin", "lobo"], tipos: { combate: 5, tesoro: 2, evento: 1, ruinas: 1 },
        rasgos: ["trampas", "emboscada", "monedas"],
        guarida: { lugar: "campamento_krug", enemigo: "goblin", nombreRival: "Krug, el jefe goblin", titulo: "El campamento de Krug",
          texto: "Tiendas de pieles robadas, un tambor de calabaza y, en medio, Krug sobre un trono de sillas de taberna. Si cae él, la senda es vuestra.",
          pista: "Humo de muchas hogueras y un tambor de guerra", despejado: "Krug ha caído y sus batidores han huido: la senda está tranquila." } },
      { id: "robledal", nombre: "El Robledal", lema: "Bosque viejo, lleno de secretos", gentes: "Dríadas, sectarios y el oso-lechuza",
        peligro: 2, botin: 2, largo: 1, lugares: ["molino_hollin", "robledal", "torre_vigia"],
        fauna: ["osolechuza", "lobo", "rata"], esbirros: ["lobo", "rata"], tipos: { evento: 3, misterio: 2, combate: 2, santuario: 1, ruinas: 1, altar: 1, tesoro: 1 },
        rasgos: ["hierbas", "bendito", "provisiones"] },
      { id: "sendero_rio", nombre: "El sendero del río", lema: "Siguiendo el agua hasta el vado", gentes: "Granjeros, pescadores y huargos",
        peligro: 2, botin: 2, largo: 1, lugares: ["molino_hollin", "vado_ahorcado", "posta_abandonada"],
        fauna: ["lobo", "goblin", "rata"], esbirros: ["lobo", "rata"], tipos: { combate: 3, evento: 3, tesoro: 2, hoguera: 1 },
        rasgos: ["provisiones", "hierbas", "trampas"] }
    ],
    /* Acto II · La Mazmorra */
    1: [
      { id: "galerias", nombre: "Las galerías mineras", lema: "Túneles con raíles, gente y comercio", gentes: "Mineros, Fizwick y ratas",
        peligro: 1, botin: 1, largo: 2, lugares: ["mina_plata", "carromato_fizwick", "pozo_ecos"],
        fauna: ["rata", "cubo"], esbirros: ["rata"], tipos: { evento: 3, tienda: 2, forja: 2, combate: 2, hoguera: 1, tesoro: 1 },
        rasgos: ["provisiones", "monedas"] },
      { id: "criptas", nombre: "Las criptas reales", lema: "El camino corto, entre tumbas de reyes", gentes: "La guardia esqueleto, que no olvida su juramento",
        peligro: 3, botin: 3, largo: 0, lugares: ["camara_tesorero", "osario", "capilla_hundida"], faccion: "guardia",
        fauna: ["esqueleto", "mimico"], esbirros: ["esqueleto"], tipos: { combate: 5, tesoro: 2, altar: 1, evento: 1 },
        rasgos: ["trampas", "emboscada", "monedas"],
        guarida: { lugar: "osario", enemigo: "esqueleto", nombreRival: "El capitán del osario", titulo: "El capitán del osario",
          texto: "Entre muros de calaveras, el capitán de la guardia sigue en pie, con la espada del rey cruzada sobre el pecho. Mientras él vigile, los muertos de estas criptas no descansarán.",
          pista: "Un tambor de hueso y pasos en formación", despejado: "El capitán ha caído: los muertos de las criptas por fin descansan." } },
      { id: "bodegas", nombre: "Las bodegas", lema: "Toneles, pozos y cosas que gotean", gentes: "Ratas, cubos gelatinosos y algún mímico",
        peligro: 2, botin: 2, largo: 1, lugares: ["bodega_reyes", "galeria_limpia", "pozo_ecos"],
        fauna: ["rata", "cubo", "mimico"], esbirros: ["rata"], tipos: { combate: 3, evento: 2, misterio: 2, tesoro: 2, hoguera: 1 },
        rasgos: ["trampas", "provisiones", "monedas"] },
      { id: "pasadizo_tesorero", nombre: "El pasadizo del tesorero", lema: "Oro escondido… y quien lo guarda", gentes: "Mímicos y guardias del tesoro",
        peligro: 2, botin: 3, largo: 1, lugares: ["bodega_reyes", "camara_tesorero", "capilla_hundida"],
        fauna: ["mimico", "esqueleto"], esbirros: ["esqueleto", "rata"], tipos: { tesoro: 3, combate: 3, misterio: 1, santuario: 1, altar: 1 },
        rasgos: ["trampas", "monedas"] }
    ],
    /* Acto III · El Castillo */
    2: [
      { id: "servicio", nombre: "La entrada de servicio", lema: "Por las cocinas, sin que os vean", gentes: "Criados asustados y mímicos en la despensa",
        peligro: 1, botin: 1, largo: 2, lugares: ["cocinas", "galeria_retratos", "torre_reina"],
        fauna: ["mimico", "lobo"], esbirros: ["lobo"], tipos: { evento: 4, tienda: 2, hoguera: 1, santuario: 1, combate: 2, tesoro: 1 },
        rasgos: ["provisiones", "bendito"] },
      { id: "patio", nombre: "El patio de armas", lema: "Recto hacia el trono, entre acero", gentes: "Las armaduras y los sabuesos del conde",
        peligro: 3, botin: 3, largo: 0, lugares: ["patio_armas", "perrera", "salon_baile"], faccion: "conde",
        fauna: ["armadura", "lobo"], esbirros: ["lobo", "esqueleto"], tipos: { combate: 5, forja: 1, evento: 1, tesoro: 1 },
        rasgos: ["trampas", "emboscada"],
        guarida: { lugar: "perrera", enemigo: "lobo", nombreRival: "Colmillo, el sabueso del conde", titulo: "La perrera del conde",
          texto: "Cadenas tensas y un silbato que nadie sopla. Colmillo, el sabueso favorito de Varkhul, levanta la cabeza: huele a sangre viva.",
          pista: "Gruñidos, cadenas y un silbato que suena solo", despejado: "Sin Colmillo, los sabuesos del conde vagan sin amo: el patio queda despejado." } },
      { id: "capilla", nombre: "La capilla y la tesorería", lema: "Reliquias, oro y muertos inquietos", gentes: "Esqueletos, armaduras y la tesorería de Varkhul",
        peligro: 2, botin: 3, largo: 1, lugares: ["capilla_profanada", "galeria_retratos", "tesoreria"],
        fauna: ["esqueleto", "armadura", "mimico"], esbirros: ["esqueleto"], tipos: { combate: 3, santuario: 1, altar: 1, tesoro: 2, misterio: 1, evento: 1 },
        rasgos: ["bendito", "trampas", "monedas"] },
      { id: "torres", nombre: "Las torres", lema: "Escaleras sin fin y salones encantados", gentes: "Fantasmas de la corte y armaduras",
        peligro: 2, botin: 2, largo: 1, lugares: ["torre_reina", "salon_baile", "tesoreria"],
        fauna: ["esqueleto", "armadura"], esbirros: ["esqueleto"], tipos: { evento: 3, combate: 3, misterio: 2, hoguera: 1, tesoro: 1 },
        rasgos: ["bendito", "trampas"] }
    ],
    /* Acto IV · El Volcán */
    3: [
      { id: "salas_enanas", nombre: "Las salas de Barak-Thur", lema: "Bajo la montaña, con los enanos", gentes: "Enanos mineros y gólems viejos",
        peligro: 1, botin: 1, largo: 2, lugares: ["boca_mina", "salas_ancestros", "gran_forja"],
        fauna: ["golem", "kobold"], esbirros: ["kobold"], tipos: { evento: 3, tienda: 2, forja: 2, santuario: 1, ruinas: 1, combate: 2, hoguera: 1 },
        rasgos: ["provisiones", "monedas", "bendito"] },
      { id: "ladera_kobold", nombre: "La ladera de los kobolds", lema: "Directo a la guarida del dragón", gentes: "Kobolds que adoran a Ignárax",
        peligro: 3, botin: 3, largo: 0, lugares: ["ladera_ceniza", "templo_kobold", "muladar_dragon"], faccion: "kobolds",
        fauna: ["kobold", "elemental"], esbirros: ["kobold"], tipos: { combate: 5, tesoro: 2, altar: 1, evento: 1 },
        rasgos: ["trampas", "emboscada", "monedas"],
        guarida: { lugar: "templo_kobold", enemigo: "kobold", nombreRival: "El sumo sacerdote kobold", titulo: "El templo de los kobolds",
          texto: "A los pies de un dragón de barro de tres metros, el sumo sacerdote kobold dirige los cánticos con un hueso de ternera. Sus fieles os miran. Él os señala.",
          pista: "Cánticos agudos y un gong desafinado", despejado: "Sin su sumo sacerdote, los kobolds se pelean entre ellos: la ladera está libre." } },
      { id: "rio_fuego", nombre: "El río de fuego", lema: "Junto a la lava, entre sectarios", gentes: "Elementales y los Hijos de la Ceniza",
        peligro: 2, botin: 2, largo: 1, lugares: ["rio_lava", "campamento_hollin", "muladar_dragon"],
        fauna: ["elemental", "kobold"], esbirros: ["elemental", "kobold"], tipos: { evento: 3, combate: 3, misterio: 2, altar: 1, tesoro: 1 },
        rasgos: ["trampas", "hierbas"] },
      { id: "senda_culto", nombre: "La senda del culto", lema: "Por donde suben los peregrinos de la Ceniza", gentes: "Sectarios, kobolds y forjas robadas",
        peligro: 2, botin: 2, largo: 1, lugares: ["ladera_ceniza", "campamento_hollin", "gran_forja"],
        fauna: ["kobold", "elemental", "golem"], esbirros: ["kobold"], tipos: { evento: 3, combate: 3, forja: 1, altar: 1, hoguera: 1 },
        rasgos: ["emboscada", "provisiones"] }
    ],
    /* Acto V · El Abismo */
    4: [
      { id: "escalera_peregrinos", nombre: "La vía de los peregrinos", lema: "Un camino de velas que alguien cuida", gentes: "Peregrinos perdidos y sombras",
        peligro: 1, botin: 1, largo: 2, lugares: ["orilla_estrellas", "templo_olvidado", "garito_diablillos"],
        fauna: ["sombra", "diablillo"], esbirros: ["sombra"], tipos: { evento: 3, santuario: 2, hoguera: 1, tienda: 2, combate: 2, ruinas: 1 },
        rasgos: ["bendito", "provisiones"] },
      { id: "bosque_seda", nombre: "El bosque de seda", lema: "El atajo entre telarañas", gentes: "Las arañas de las sombras y su madre",
        peligro: 3, botin: 3, largo: 0, lugares: ["bosque_seda", "nido_arana", "escalera_rota"], faccion: "garito",
        fauna: ["arana", "diablillo"], esbirros: ["arana"], tipos: { combate: 5, tesoro: 2, evento: 1 },
        rasgos: ["trampas", "emboscada"],
        guarida: { lugar: "nido_arana", enemigo: "arana", nombreRival: "La madre araña", titulo: "El nido de la madre araña",
          texto: "Huevos negros pegados a la roca y un olor dulce que marea. La madre araña baja despacio, contándoos las patas que os faltan.",
          pista: "Un chasquido de patas. Muchas", despejado: "La madre araña ha muerto: sus crías se han dispersado y el bosque de seda calla." } },
      { id: "ciudad_devorada", nombre: "La ciudad devorada", lema: "Calles de una ciudad que el vacío se comió", gentes: "Sombras y diablillos carroñeros",
        peligro: 2, botin: 2, largo: 1, lugares: ["ciudad_hundida", "altar_ojo", "escalera_rota"],
        fauna: ["sombra", "diablillo"], esbirros: ["sombra", "diablillo"], tipos: { combate: 3, ruinas: 2, evento: 2, misterio: 2, altar: 1, tesoro: 1 },
        rasgos: ["trampas", "monedas"] },
      { id: "garito", nombre: "La calle del garito", lema: "Dados, tratos y azufre", gentes: "Diablillos tahúres",
        peligro: 2, botin: 2, largo: 1, lugares: ["garito_diablillos", "ciudad_hundida", "templo_olvidado"],
        fauna: ["diablillo", "sombra"], esbirros: ["diablillo"], tipos: { evento: 3, tienda: 1, combate: 3, ruinas: 1, santuario: 1, tesoro: 1 },
        rasgos: ["monedas", "emboscada"] }
    ]
  };

  /* ---------- Facciones (reputación de −3 a +3, en S.reputacion) ----------
     Las tres grandes (global: true) cruzan toda la aventura y piden favores que se excluyen entre sí;
     las locales viven en un acto: las hostiles (enemigos) se enfadan o se dejan convencer, las amigas (tienda)
     cambian los precios de la tienda del acto. */
  D.FACCIONES = {
    gremio: { nombre: "El Gremio de Ladrones", corto: "Gremio", pl: false, global: true, color: "#c8a2ff",
      lema: "Contrabandistas, peristas y atajos que no salen en los mapas", efecto: "Con su favor: peajes pagados, mejores precios y guaridas de contrabandistas." },
    alba: { nombre: "La Orden del Alba", corto: "Alba", pl: false, global: true, color: "#ffd36a",
      lema: "Paladines de Solara: luz contra los muertos", efecto: "Con su favor: un paladín os ayuda contra los no muertos y los santuarios curan más." },
    circulo: { nombre: "El Círculo Druida", corto: "Círculo", pl: false, global: true, color: "#6fdc8c",
      lema: "Guardianes del bosque y de las bestias", efecto: "Con su favor: las bestias os dejan pasar y el camino os da hierbas." },
    krug: { nombre: "Los goblins de Krug", corto: "Krug", acto: 0, enemigos: ["goblin"], parlamento: true },
    villabruma: { nombre: "Villabruma", pl: false, corto: "Villabruma", acto: 0, tienda: "villa" },
    guardia: { nombre: "Los guardias de los reyes", corto: "Guardia", acto: 1, enemigos: ["esqueleto"], parlamento: true },
    mineros: { nombre: "Fizwick y los mineros", corto: "Mineros", acto: 1, tienda: "gnomo" },
    conde: { nombre: "Los sabuesos del conde", corto: "Conde", acto: 2, enemigos: ["lobo", "armadura"] },
    criados: { nombre: "La servidumbre del castillo", pl: false, corto: "Criados", acto: 2, tienda: "planar" },
    kobolds: { nombre: "Los kobolds del templo", corto: "Kobolds", acto: 3, enemigos: ["kobold"], parlamento: true },
    enanos: { nombre: "Los enanos de Barak-Thur", corto: "Enanos", acto: 3, tienda: "forja" },
    garito: { nombre: "Los diablillos del garito", corto: "Diablillos", acto: 4, enemigos: ["diablillo"], parlamento: true },
    peregrinos: { nombre: "Los peregrinos del Abismo", corto: "Peregrinos", acto: 4, tienda: "planar" }
  };
  if (typeof window !== "undefined") window.FACCIONES = D.FACCIONES;
  /* Cómo se nota la reputación en el mapa. */
  D.FAMA = { "-3": "os odian", "-2": "os buscan", "-1": "recelan", 0: "neutrales", 1: "os toleran", 2: "os aprecian", 3: "os adoran" };

  /* ---------- Quienes salvasteis ---------- */
  D.ALIADOS = {
    molineros: { nombre: "Los molineros de Hollín", acto: 0, faccion: "villabruma", descuento: 0.1, regalo: { comida: 4 },
      jefe: { texto: "Los molineros lanzan antorchas al enemigo", dano: 10 },
      eco: { acto: 1, titulo: "Pan del molino", texto: "Porque salvasteis el molino, un mozo de Hollín baja a la mazmorra con un saco: «Mi padre dice que esto os lo debemos».", fx: { comida: 4, pocion: 1 } } },
    mineros: { nombre: "Los mineros de la mina de plata", acto: 1, faccion: "mineros", revela: true,
      jefe: { texto: "Los mineros derrumban una galería sobre el enemigo", dano: 12 },
      eco: { acto: 2, titulo: "Un plano de las cloacas", texto: "Porque sacasteis a los mineros de la galería, uno de ellos os alcanza con un plano de las cloacas del castillo.", fx: { xp: 6, oro: 10 } } },
    cocinera: { nombre: "Berta la cocinera y sus pinches", acto: 2, faccion: "criados", descuento: 0.1, revela: true, regalo: { curaPct: 0.3 },
      jefe: { texto: "Berta vacía un caldero de ajo hirviendo sobre el enemigo", dano: 14 },
      eco: { acto: 3, titulo: "Una cesta de Berta", texto: "Porque salvasteis las cocinas, un pinche os alcanza en la ladera con una cesta: empanada, ajo y una nota que pone «Comed».", fx: { comida: 4, curaPct: 0.25 } } },
    enanos: { nombre: "Los enanos de Barak-Thur", acto: 3, faccion: "enanos", descuento: 0.1, regalo: { mejora: 1 },
      jefe: { texto: "Las ballestas enanas disparan desde las almenas", dano: 16 },
      eco: { acto: 4, titulo: "Una runa enana", texto: "Porque defendisteis Barak-Thur, una runa grabada en vuestras armas se enciende en la oscuridad del Abismo.", fx: { bendicion: 1, xp: 6 } } },
    peregrinos: { nombre: "Los peregrinos de Solara", acto: 4, faccion: "peregrinos", regalo: { bendicion: 1 },
      jefe: { texto: "Los peregrinos rezan y la luz quema al enemigo", dano: 18 } }
  };

  /* ---------- Alguien pide ayuda (uno por acto) ---------- */
  D.AUXILIOS = {
    0: { id: "molino", lugar: "molino_hollin", aliado: "molineros", enemigo: "goblin", nombreRival: "Saqueadores de Krug",
      titulo: "¡Asaltan el molino!", pista: "Gritos y humo: los goblins asaltan el molino",
      texto: "Los saqueadores de Krug han rodeado el molino de Hollín. Los molineros se han atrincherado dentro con sus hijos y una horca de heno. No aguantarán mucho.",
      defender: "Plantar cara a los goblins", sacar: "Sacarlos por el canal del molino", clase: ["clerigo", "bardo"], txtClase: "Curar a los heridos mientras los demás distraen",
      salvado: "Los molineros os abrazan con las manos llenas de harina. «Hollín no olvida.»",
      perdido: { pista: "Columnas de humo negro: el molino ha ardido", aviso: "A vuestra espalda sube una columna de humo negro. El molino arde.",
        titulo: "Los que escaparon del molino", texto: "Porque no acudisteis, el molino de Hollín ardió. Una familia de molineros, tiznada de hollín, os mira pasar desde la cuneta." } },
    1: { id: "galeria", lugar: "mina_plata", aliado: "mineros", enemigo: "cubo", nombreRival: "El cubo de la galería",
      titulo: "Mineros atrapados", pista: "Golpes desesperados al otro lado de la roca",
      texto: "Un cubo gelatinoso ha sellado la galería de la mina de plata. Al otro lado, tres mineros golpean la roca con los picos. Les queda aire para una hora.",
      defender: "Abrirse paso a través del cubo", sacar: "Abrir un túnel lateral", stat: "ani", clase: ["guerrero", "barbaro"], txtClase: "Apuntalar la galería a pulso",
      salvado: "Los mineros salen tosiendo y riendo. «Os debemos el aire. Y la plata, si la encontramos.»",
      perdido: { pista: "Silencio donde antes se oían picos", aviso: "Al alejaros, los golpes al otro lado de la roca se apagan.",
        titulo: "Los picos callados", texto: "Porque no acudisteis, la galería se quedó sin aire. Los compañeros de los mineros os esperan en la boca del pozo, en silencio." } },
    2: { id: "cocinas", lugar: "cocinas", aliado: "cocinera", enemigo: "lobo", nombreRival: "Sabuesos sueltos",
      titulo: "¡Los sabuesos en las cocinas!", pista: "Gritos de mujer y ladridos en las cocinas",
      texto: "Alguien ha soltado a los sabuesos del conde en las cocinas. Berta, la cocinera, defiende a sus pinches con un cucharón y una sartén. Pierde terreno.",
      defender: "Saltar sobre los sabuesos", sacar: "Atraerlos a la despensa con carne", stat: "tem", clase: ["explorador", "picaro"], txtClase: "Encerrar a los sabuesos con un silbido",
      salvado: "Berta se seca el sudor con el delantal. «Aquí siempre habrá un plato para vosotros. Y ajo. Mucho ajo.»",
      perdido: { pista: "Las cocinas están en silencio y huele a quemado", aviso: "Los ladridos de las cocinas se convierten en un silencio peor.",
        titulo: "Las cocinas vacías", texto: "Porque no acudisteis, los sabuesos arrasaron las cocinas. Los criados que quedan ya no se fían de los héroes." } },
    3: { id: "barak", lugar: "boca_mina", aliado: "enanos", enemigo: "kobold", nombreRival: "Asaltantes kobolds",
      titulo: "Barak-Thur, sitiada", pista: "Cuernos enanos que piden ayuda",
      texto: "Una horda de kobolds ataca la puerta de Barak-Thur con un ariete de cobre robado. Los enanos tocan los cuernos: si cae la puerta, caen las salas de los ancestros.",
      defender: "Romper el asedio por la espalda", sacar: "Convencer a los kobolds de que el dragón los llama", stat: "elo", clase: ["guerrero", "clerigo"], txtClase: "Formar muro de escudos con los enanos",
      salvado: "Los enanos golpean los escudos al veros pasar. «Barak-Thur paga sus deudas. Siempre.»",
      perdido: { pista: "Cuernos enanos rotos y humo en la puerta", aviso: "Los cuernos de Barak-Thur dejan de sonar.",
        titulo: "La puerta rota", texto: "Porque no acudisteis, la puerta de Barak-Thur cayó. Los enanos supervivientes os miran como a extranjeros." } },
    4: { id: "peregrinos", lugar: "orilla_estrellas", aliado: "peregrinos", enemigo: "sombra", nombreRival: "Sombras hambrientas",
      titulo: "Peregrinos en la oscuridad", pista: "Un himno de Solara, cada vez más débil",
      texto: "Una procesión de peregrinos se ha perdido en la orilla de las estrellas muertas. Las sombras se les acercan cada vez que una vela se apaga.",
      defender: "Interponerse entre las sombras y las velas", sacar: "Guiarlos de vuelta por la luz", stat: "tem", clase: ["clerigo", "bardo"], txtClase: "Encender sus velas con una plegaria",
      salvado: "Los peregrinos vuelven a cantar. «Solara os ha enviado. Rezaremos por vosotros abajo.»",
      perdido: { pista: "Velas apagadas en la orilla", aviso: "Detrás de vosotros, el himno se apaga vela a vela.",
        titulo: "Las velas apagadas", texto: "Porque no acudisteis, las sombras se llevaron a los peregrinos. Sus velas apagadas marcan el camino." } }
  };

  /* ---------- Encuentros: cómo empieza cada pelea ({lugar} = «el vado del Ahorcado») ---------- */
  D.ENCUADRES = {
    rata: ["Un chillido, luego cien: una plaga de ratas sale de {lugar} y os corta el paso.", "Las ratas de {lugar} han olido vuestras provisiones y vienen a por ellas."],
    goblin: ["Los batidores de Krug vigilan {lugar} con arcos cortos y peor humor.", "Una partida de goblins de Krug ha montado un peaje en {lugar}. Os ven antes de que los veáis."],
    lobo: ["Aullidos en {lugar}: una manada de huargos os ha tomado por la cena.", "Huargos flacos rondan {lugar}. Ha sido un invierno largo para ellos."],
    osolechuza: ["Un ulular grave retumba en {lugar}. El oso-lechuza defiende su territorio.", "En {lugar}, plumas y zarpazos frescos. El oso-lechuza no está lejos. De hecho, está detrás."],
    esqueleto: ["La guardia esqueleto de {lugar} se pone en pie con un crujido: nadie pasa sin permiso del rey.", "En {lugar}, los huesos se recomponen al oír vuestros pasos."],
    mimico: ["En {lugar}, un cofre demasiado bonito os espera. Demasiado.", "La puerta de {lugar} tiene dientes. Y lengua. Y hambre."],
    cubo: ["Un temblor gelatinoso avanza por {lugar}, limpiándolo todo. Incluidos vosotros.", "{Lugar} brilla de limpio. Lo que lo limpia sigue aquí."],
    armadura: ["Las armaduras de {lugar} giran la cabeza a la vez. Sus dueños murieron hace años; ellas no se han enterado.", "Pasos metálicos en {lugar}: una ronda de armaduras sin nadie dentro."],
    kobold: ["Una banda de kobolds bloquea {lugar} con lanzas y cánticos al dragón.", "Trampas de cuerda en {lugar} y, detrás, kobolds muy orgullosos de ellas."],
    elemental: ["El aire de {lugar} arde: un elemental de fuego se levanta de la lava.", "En {lugar}, una llama del tamaño de una casa decide que sois combustible."],
    golem: ["Un gólem de hierro sigue guardando {lugar}. Nadie le dijo que la guerra acabó.", "Las runas de {lugar} se encienden y un gólem da un paso al frente."],
    diablillo: ["Los diablillos de {lugar} os rodean riendo: quieren jugar. Con fuego.", "En {lugar}, una mesa de dados y tres diablillos que acusan a todo el mundo de hacer trampas."],
    arana: ["Hilos que tiemblan en {lugar}: una araña de las sombras baja sin prisa.", "{Lugar} está lleno de bultos envueltos en seda. Algunos aún patalean."],
    sombra: ["Las sombras de {lugar} se despegan del suelo, hambrientas de luz.", "En {lugar}, vuestras propias sombras se alargan hacia algo que no sois vosotros."]
  };
  /* Señales honestas de quién hay en un camino (lo que veis desde el cruce). */
  D.PISTAS_ENEMIGO = {
    rata: ["Chillidos y sacos de grano roídos", "Excrementos de rata por todas partes"],
    goblin: ["Flechas con plumas verdes clavadas en un poste", "Huellas pequeñas de bota, muchas", "Risas agudas y un tambor de calabaza"],
    lobo: ["Aullidos y huellas de garra enormes", "Un ciervo a medio comer"],
    osolechuza: ["Plumas enormes y cortezas arañadas", "Un ulular grave, demasiado grave"],
    esqueleto: ["Un crujido rítmico, como pasos en grava", "Huesos que no están donde los dejaron"],
    mimico: ["Un cofre limpio donde nada está limpio", "Marcas de dientes en el marco de una puerta"],
    cubo: ["Un túnel demasiado limpio que huele a vinagre", "Ni polvo, ni huesos, ni ratas"],
    armadura: ["Pasos metálicos que marcan el compás", "Una armadura en cada esquina, quieta… casi"],
    kobold: ["Cánticos agudos al dragón", "Trampas de cuerda muy mal escondidas"],
    elemental: ["El aire tiembla de calor", "Rocas que se derriten solas"],
    golem: ["Pasos que hacen temblar el suelo", "Runas enanas que se encienden y se apagan"],
    diablillo: ["Risas chillonas y olor a azufre", "Dados de hueso tirados por el suelo"],
    arana: ["Hilos gruesos como maromas", "Bultos envueltos en seda que aún se mueven"],
    sombra: ["La luz de las antorchas se encoge", "Un frío que no viene de ninguna parte"]
  };
  /* Bandas con nombre: Krug solo aparece en persona en su campamento. */
  D.NOMBRES_RIVAL = { goblin: ["Batidores de Krug", "Saqueadores de Krug", "La patrulla de Krug"] };
  /* Enemigos con los que se puede hablar. */
  D.PARLEY = {
    goblin: { txt: "Parlamentar con los goblins", ok: "«Krug dice que pasar cuesta. Pero vosotros caer bien.» Os dejan pasar y os cuentan lo que hay más adelante.",
      ko: "«¡Krug dice que NO!» Una flecha os pasa rozando la oreja.", peaje: "Pagar el peaje de Krug", tPeaje: "Cuentan las monedas tres veces, se equivocan las tres y os dejan pasar." },
    esqueleto: { txt: "Mostrar respeto al rey muerto", ok: "Os arrodilláis ante el escudo real. La guardia baja las lanzas y abre paso, en silencio.",
      ko: "La guardia no reconoce vuestro saludo. Las lanzas bajan, pero hacia vosotros." },
    kobold: { txt: "Jurar que también adoráis al dragón", ok: "Os enseñan su canción al dragón. Desafináis, pero con fe. Os dejan pasar e incluso os indican el camino.",
      ko: "«¡Herejes! ¡El dragón no tiene esa cara!»", peaje: "Dejar una ofrenda brillante", tPeaje: "Se pelean por las monedas. Para cuando terminan, ya estáis lejos." },
    diablillo: { txt: "Apostaros el paso a los dados", ok: "Ganáis la tirada. Los diablillos aplauden, os acusan de trampas y os dejan pasar entre risas.",
      ko: "Perdéis la tirada. Y los diablillos cobran en carne.", peaje: "Pagarles la ronda", tPeaje: "«¡A esta invitan los héroes!» Para cuando se dan cuenta de que os habéis ido, ya es tarde." }
  };
  /* ---------- Favores de las grandes facciones: en cada mapa, dos rutas ofrecen favores de facciones rivales ----------
     {lugar} = «el vado del Ahorcado». Aceptar sube la facción (+2) y baja la rival (−1); la rival se nombra en la escena. */
  D.FAVORES = {
    gremio: [
      { titulo: "Un paquete sin preguntas", texto: "Una mujer con capucha y diez anillos os espera en {lugar}. «Un paquete, un destino y ninguna pregunta. El Gremio paga bien.»",
        aceptar: "Llevar el paquete", tAceptar: "Nadie os para. Al entregarlo, una bolsa de monedas cambia de manos.", premio: { oro: 18 },
        tirada: { txt: "Abrirlo antes de entregarlo", stat: "raz", cd: 13, ok: "Ganzúas maestras. Os quedáis una y cerráis el paquete como nuevo.", fx: { oro: 12, botin: true }, ko: "El sello se rompe. El Gremio cobra el doble por los sellos rotos.", kfx: { oro: -6 } } },
      { titulo: "Una deuda que cobrar", texto: "En {lugar}, un tipo con sonrisa de oro os propone cobrar una deuda a un mercader moroso. «Sin sangre. Bueno, poca.»",
        aceptar: "Cobrar la deuda", tAceptar: "El mercader paga temblando. El Gremio os da vuestra parte.", premio: { oro: 14, xp: 3 },
        tirada: { txt: "Asustarlo sin tocarlo", stat: "elo", cd: 12, ok: "Paga y encima os da las gracias. El Gremio toma nota.", fx: { oro: 20, xp: 4 }, ko: "Grita, llega la guardia y salís corriendo.", kfx: { almaTodos: -2 } } }
    ],
    alba: [
      { titulo: "Una tumba que no descansa", texto: "Un paladín de la Orden del Alba vela una tumba en {lugar}. «Algo la remueve cada noche. Ayudadme a consagrarla.»",
        aceptar: "Velar la tumba con él", tAceptar: "Al alba, la tierra queda quieta. El paladín os bendice.", premio: { bendicion: 1, curaPct: 0.25 },
        tirada: { txt: "Consagrarla con una oración", stat: "tem", cd: 12, ok: "La luz baja a la tierra. Hasta vosotros os sentís más ligeros.", fx: { bendicion: 1, curaPct: 0.4, xp: 4 }, ko: "Algo responde desde abajo. Os toca pelear un rato.", kfx: { almaTodos: -3 } } },
      { titulo: "Las reliquias robadas", texto: "En {lugar}, una hermana del Alba busca un relicario robado por el Gremio. «Si lo veis, devolvedlo a la luz.»",
        aceptar: "Prometer buscarlo", tAceptar: "Lo encontráis en el doble fondo de un carro. La hermana llora de alegría.", premio: { pocion: 1, xp: 4 },
        tirada: { txt: "Seguir el rastro de los ladrones", stat: "tem", cd: 13, ok: "Los pilláis en pleno reparto: relicario y botín.", fx: { botin: true, xp: 5 }, ko: "El rastro se pierde. Volvéis con las manos vacías y los pies llenos de barro.", kfx: { xp: 1 } } }
    ],
    circulo: [
      { titulo: "La piedra del roble", texto: "Una druida del Círculo os detiene en {lugar}. «Han arrancado una piedra de nuestro círculo. Llevadla de vuelta y el bosque os lo agradecerá.»",
        aceptar: "Cargar con la piedra", tAceptar: "Pesa como una promesa. El bosque respira cuando la colocáis.", premio: { pocion: 1, comida: 4 },
        tirada: { txt: "Escuchar lo que dice la piedra", stat: "tem", cd: 13, ok: "La piedra os enseña dónde crecen las hierbas buenas.", fx: { pocion: 2, xp: 4 }, ko: "La piedra solo dice «uf».", kfx: { xp: 1 } } },
      { titulo: "Cachorros en una trampa", texto: "En {lugar}, unos cachorros de huargo gimen en una trampa de cazadores furtivos. Un cuervo del Círculo os mira, esperando.",
        aceptar: "Liberar a los cachorros", tAceptar: "Se alejan cojeando. El cuervo grazna y os deja una pluma que huele a bosque.", premio: { comida: 2, xp: 3, almaTodos: 3 },
        tirada: { txt: "Curarles la pata", stat: "tem", cd: 12, ok: "Os lamen la mano y desaparecen entre los árboles. Las bestias no lo olvidarán.", fx: { xp: 5, pocion: 1 }, ko: "Un mordisco de agradecimiento. Sigue siendo un mordisco.", kfx: { alma: -2 } } }
    ]
  };
  /* ---------- Secretos: casillas ocultas que solo aparecen en el mapa si alguien os habla de ellas ---------- */
  D.SECRETOS = {
    ermitano: { nombre: "La choza del ermitaño", icono: "hoguera", pista: "Un ermitaño que sabe de hierbas y de caminos" },
    contrabandistas: { nombre: "La guarida de los contrabandistas", icono: "tienda", pista: "Un escondrijo donde el Gremio guarda lo que no paga aduana" },
    senda: { nombre: "La senda secreta", icono: "huellas", pista: "Un atajo de cazadores que ahorra un día de marcha" },
    escondite: { nombre: "El escondite olvidado", icono: "tesoro", pista: "Un alijo que alguien enterró y nunca volvió a buscar" }
  };
  /* Quién ronda los caminos de noche en cada acto. */
  D.NOCHE = { 0: ["lobo", "goblin"], 1: ["esqueleto", "cubo"], 2: ["esqueleto", "lobo"], 3: ["elemental", "kobold"], 4: ["sombra", "arana"] };
  /* Pistas de sucesos que no se confunden con un auxilio (las demás salen de DATOS.PISTAS). */
  D.PISTAS_RUTA = {
    evento: ["Alguien dejó una señal en el camino", "Se oye una conversación en voz baja", "Una luz extraña parpadea más adelante",
      "Huellas que van y vienen, indecisas", "Un carro parado en mitad del camino", "Humo de una sola chimenea"]
  };
  /* Fondos al aire libre: solo ahí llueve o hay tormenta. */
  D.AIRE_LIBRE = ["camino", "bosque", "aldea", "puente", "encrucijada", "pico"];
})();
