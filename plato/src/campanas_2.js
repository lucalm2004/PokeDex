/* Dados y Mazmorras · campañas (2): más trama, misiones secundarias, rumbos y finales para
   «La sombra de Ignárax», «El Corazón de Valdren» y «La Peste Gris».
   Se carga justo después de campanas.js y usa CAMPANAS.ampliar (ver el motor de trama por pasos allí).

   Cada ampliación trae:
   · trama[acto]: pasos de la trama principal y de las secundarias (sec). en: intro | medio | camino | jefe.
   · rumbos[acto]: al empezar ese acto el grupo elige un camino (marca ruta_*) que cambia sus escenas y su jefe.
   · jefes[acto]: variantes del jefe según lo decidido. ayudas: quién os echa una mano (o no) en el combate.
   · finalOpciones / finales / codas: finales nuevos según combinaciones de marcas.
   · cronica: qué cuenta la Crónica del final por cada marca (texto o [{ si, t }]).
   · precios: [{ si, mult }] multiplicador de las tiendas según lo que hicisteis. */
(() => {
  "use strict";
  if (typeof CAMPANAS === "undefined" || !CAMPANAS.ampliar) return;
  const { o, t, INT, FUE, CAR, SAB } = CAMPANAS.ayudantes;

  /* =====================================================================================
     1 · LA SOMBRA DE IGNÁRAX
     Secundarias: Greta Tizón y su hijo Nilo (espía o rescatado) · Chispa, el kobold cartero del dragón.
     Rumbo en el Acto III: colarse por las bodegas de Varkhul o levantar a la aldea de Ruecas.
     ===================================================================================== */
  CAMPANAS.ampliar("ignarax", {
    companeros: {
      chispa: { nombre: "Chispa", sprite: "gnomo", desc: "Kobold cartero del dragón. Muerde si se le asusta.", ataque: "Mordisco de kobold", tipo: "fisica", dado: [1, 6], aplica: ["sangrado", 1, 0.5], combates: 3, coste: 0,
        texto: "Chispa se cuelga el zurrón: «Chispa reparte cartas. Y mordiscos, si hace falta.»" }
    },
    trama: {
      0: [
        { id: "ig_greta1", sec: "greta", en: "camino", fila: 1, pnj: "herrero", titulo: "La herrera sin fragua", pista: "Un yunque tirado en la cuneta",
          texto: "Greta Tizón, la herrera de Villabruma, arrastra un yunque por el camino. Su fragua ardió y su hijo Nilo se ha ido con los Hijos de la Ceniza. «Traédmelo. Vivo y con las orejas en su sitio.»",
          opciones: [
            o("Prometer traer a Nilo", "Greta os afila las armas gratis, «como anticipo». Afila con rabia: cortan que da gusto.", { mejora: 1, cmarca: "greta_encargo" }),
            t("Preguntar por qué se fue", CAR, 11, "«Le dijeron que el dragón quemó a su padre. Yo sé que no fue el dragón.» Os promete pagaros si lo traéis.", { xp: 3, cmarca: ["greta_encargo", "greta_sabe"] },
              "No quiere hablar de eso. Os da un pan y una advertencia.", { comida: 1 }),
            o("No es asunto vuestro", "«Ya. Como el dragón tampoco era asunto de nadie.» Escupe y sigue arrastrando el yunque.", { xp: 1 })],
          salta: { texto: "Greta Tizón esperó en el camino a que pasarais. No pasasteis. Su hijo sigue con los sectarios." } },
        { id: "ig_quema", en: "camino", fila: 2, titulo: "La granja de los Ollero", pista: "Humo reciente al este del camino",
          texto: "La granja de los Ollero aún humea. Dicen que fue Ignárax, pero el tejado de paja está intacto y el granero ardió desde dentro. Huele a brea, no a dragón.",
          opciones: [
            t("Examinar las cenizas", INT, 12, "Restos de antorchas y una sandalia de sectario. Esto no lo hizo un dragón.", { xp: 4, cmarca: "antorchas" }, "Ceniza es ceniza. Os tiznáis hasta las cejas.", { xp: 1 }),
            o("Salvar el ganado de los Ollero", "Sacáis dos vacas y un gato muy ofendido. La abuela Ollero os bendice con la zapatilla.", { xp: 3, comida: 2, moral: 1, cmarca: "ollero" }),
            t("Seguir a los incendiarios", SAB, 13, "Los alcanzáis en el río: tres encapuchados huyen y dejan una antorcha con un ojo cerrado grabado.", { xp: 4, cmarca: "antorchas" },
              "Os esperaban detrás del molino.", { combate: "goblin" })],
          salta: { texto: "Nadie investigó la granja de los Ollero. En Villabruma ya cantan que fue el dragón, y nadie lo duda." } },
        { id: "ig_lista", en: "medio", titulo: "La lista de Odila", pista: "Un correo del concejo os busca",
          texto: "Un correo os trae una lista sellada: doce vecinos de Villabruma que «comerciaron con kobolds». El concejo quiere vuestra firma como testigos. Firmar os haría héroes. A ellos, ahorcados.",
          opciones: [
            o("Firmar la lista", "El concejo os manda una bolsa gorda. En Villabruma, doce familias cierran las ventanas al oír vuestro nombre.", { oro: 15, moral: -1, cmarca: "lista_firmada" }),
            o("Quemar la lista", "El papel arde. El concejo tardará en perdonaros; los doce no os olvidarán nunca.", { xp: 4, moral: 1, cmarca: "lista_quemada" }),
            t("Leerla con lupa", INT, 12, "La escribió alguien del concejo, con prisa y con miedo. Y deja ver algo: «{pista}»", { cpista: 1, xp: 4 }, "Doce nombres y ninguna prueba.", { xp: 1 })] }],
      1: [
        { id: "ig_tumbas", en: "intro", titulo: "Saqueadores de Villabruma",
          texto: "A la puerta de la cripta, tres vecinos de Villabruma cavan tumbas reales a escondidas. «El concejo no paga la reconstrucción. Los reyes muertos, sí.»",
          variantes: [{ si: "lista_quemada", texto: "A la puerta de la cripta cavan tres de los doce de la lista que quemasteis. Os reconocen. «Nos salvasteis el cuello. Ahora hay que comer, y los reyes no protestan.»" },
            { si: "lista_firmada", texto: "A la puerta de la cripta cavan tres vecinos de Villabruma. Al veros, uno escupe: «Los de la lista. Mi hermano cuelga por vuestra firma.» Y sigue cavando." }],
          opciones: [
            o("Dejarles cavar", "Os dan un anillo de rey por las molestias. Los reyes no protestan. Todavía.", { oro: 10, moral: -1, cmarca: "saqueo" }),
            t("Convencerles de irse", CAR, 12, "Se marchan avergonzados y os dejan sus faroles.", { xp: 4, moral: 1 }, "«¿Vosotros nos dais lecciones?»", { xp: 1 }),
            o("Contratarlos de porteadores", "Conocen la cripta: cargan, alumbran y os ahorran un par de trampas.", { xp: 3, curaPct: 0.2, cmarca: "porteadores" }, { si: "lista_quemada" })] },
        { id: "ig_heraldo", en: "medio", titulo: "El heraldo de hueso",
          texto: "Un esqueleto con librea os cierra el paso con una reverencia. «Mi señor Malakar os ofrece paso franco hasta el castillo. Solo pide una cosa: el nombre de quien más queráis.»",
          opciones: [
            o("Darle un nombre falso", "Lo apunta con mucho cuidado. Malakar tardará en darse cuenta. Cuando lo haga, se enfadará muchísimo.", { xp: 3, cmarca: "nombre_falso" }),
            t("Romperle el cráneo", FUE, 11, "El cráneo rueda. Dentro hay una nota: «Malakar teme el fuego de Ignárax». Interesante.", { xp: 4, cmarca: "miedo_liche" },
              "Se recompone, ofendido, y llama a sus amigos.", { combate: "esqueleto" }),
            o("Darle vuestro propio nombre", "El esqueleto duda: nadie se había ofrecido nunca. Se va a consultarlo. Os sentís más ligeros… y más fríos.", { maxTodos: -1, xp: 6, cmarca: "nombre_propio" })] },
        { id: "ig_greta2", sec: "greta", si: "greta_encargo", en: "camino", fila: 3, titulo: "Nilo entre los sectarios", pista: "Cánticos de los Hijos de la Ceniza",
          texto: "Entre los Hijos de la Ceniza que rezan en la cripta hay un chico con manos de herrero: Nilo Tizón. Os mira con miedo y con orgullo. «Mi madre os manda, ¿verdad?»",
          variantes: [{ si: "greta_sabe", texto: "Entre los sectarios de la cripta está Nilo Tizón. Sabéis lo que él no: el dragón no mató a su padre. Los sectarios le mintieron para tenerlo." }],
          opciones: [
            t("Sacarlo a rastras", FUE, 12, "Lo arrastráis fuera pataleando. Está a salvo y os odia con todo su corazón.", { xp: 3, cmarca: ["nilo_salvado", "nilo_rencor"] },
              "Los sectarios dan la alarma, pero lo sacáis igual.", { combate: "esqueleto", cmarca: ["nilo_salvado", "nilo_rencor"] }),
            t("Contarle la verdad", CAR, 13, "Nilo se queda blanco. Se arranca el medallón de la secta y os sigue sin decir nada.", { xp: 5, cmarca: "nilo_salvado" }, "«¡Mentís como mi madre!» No se mueve.", { xp: 1 }),
            o("Pedirle que siga dentro, de espía", "Duda, traga saliva y asiente. «Si muero, decídselo a mi madre con flores.» Es un buen plan. Para vosotros.", { xp: 4, moral: -1, cmarca: "nilo_espia" })],
          salta: { texto: "No buscasteis a Nilo en la cripta. Los Hijos de la Ceniza le dieron una antorcha y un nombre nuevo.", cmarca: "nilo_perdido" } },
        { id: "ig_chispa1", sec: "chispa", en: "camino", fila: 4, titulo: "Un kobold en el cepo", pista: "Chillidos agudos entre las tumbas",
          texto: "Un kobold con zurrón de cartero chilla atrapado en un cepo. Lleva cartas del dragón. «¡Chispa no muerde! ¡Chispa solo reparte!»",
          opciones: [
            o("Liberarlo", "Chispa se frota la pata y os hace una reverencia que casi le parte la espalda. «Chispa no olvida.»", { xp: 3, moral: 1, cmarca: "chispa_libre" }),
            o("Venderlo a la Compañía del Colmillo", "Ulrika paga bien por un cartero del dragón. Chispa os mira mientras se lo llevan.", { oro: 14, moral: -1, cmarca: "chispa_vendido" }),
            t("Leer sus cartas", INT, 12, "Van dirigidas a siervos muertos hace un siglo. Ignárax escribe a gente que ya no existe. Está solo.", { xp: 4, cmarca: ["cartas_dragon", "chispa_libre"] },
              "Letra de dragón: os da jaqueca. Chispa aprovecha para escapar.", { xp: 1 })] }],
      2: [
        { id: "ig_bodega1", si: "ruta_bodega", en: "camino", fila: 2, titulo: "Las barricas de Tío Mosto", pista: "Carros de vino hacia el castillo",
          texto: "Tío Mosto os mete en barricas por tres monedas. A mitad de cuesta para el carro. «El vampiro paga el doble por intrusos. Convencedme de que no os venda.»",
          opciones: [
            o("Pagarle el doble (−8 po c/u)", "«Así da gusto.» El carro vuelve a rodar y él, a silbar.", { oro: -8, xp: 2 }),
            t("Amenazarle desde la barrica", CAR, 13, "Una voz que sale de un tonel da mucho miedo. Tío Mosto jura por su madre y por la vuestra.", { xp: 4 },
              "Os sella la barrica y os vende. Despertáis en la bodega, rodeados.", { combate: "armadura", cmarca: "vendidos" }),
            t("Atarle y conducir vosotros", FUE, 12, "Llegáis antes y sin testigos. El mulo os respeta.", { xp: 4 }, "El mulo no reconoce vuestra autoridad.", { almaTodos: -2 })] },
        { id: "ig_bodega2", si: "ruta_bodega", en: "medio", titulo: "La bodega de sangre",
          texto: "Bajo el castillo, toneles de vino… y toneles de otra cosa, con etiquetas: «Ruecas, cosecha de 1312». Un sumiller cadáver os ofrece una cata.",
          opciones: [
            o("Abrir todos los grifos", "Tres siglos de sangre se van por el desagüe. Arriba, Varkhul siente un vacío en el estómago.", { xp: 5, cmarca: "bodega_vacia" }),
            t("Catar sin tragar", SAB, 12, "En una cosecha reconocéis la sangre del propio sumiller. Le rompéis el hechizo y os enseña la escalera secreta.", { xp: 5, cmarca: "escalera" }, "Tragáis. Os mareáis.", { maxTodos: -1, pm: 3 }),
            o("Llenar odres para vender", "Hay coleccionistas para todo. No preguntéis.", { oro: 15, moral: -1 })] },
        { id: "ig_ruecas1", si: "ruta_ruecas", en: "camino", fila: 2, titulo: "El concejo de Ruecas", pista: "Hogueras en la plaza de Ruecas",
          texto: "En la plaza de Ruecas, cien campesinos con horcas y ningún plan. La anciana Brígida pregunta lo que todos piensan: «Si perdemos, nos desangrará a todos. ¿Qué nos dais por arriesgarlo?»",
          opciones: [
            o("Repartir vuestro oro (−10 po c/u)", "El oro compra horcas nuevas y lealtad vieja. Ruecas os seguirá.", { oro: -10, xp: 4, cmarca: "ruecas_armada" }),
            t("Prometerles las tierras del vampiro", CAR, 12, "«¿La tierra? ¿Para nosotros?» Gritan vuestros nombres. Ahora habrá que cumplirlo.", { xp: 5, cmarca: ["ruecas_armada", "promesa_tierra"] },
              "No os creen. Solo os siguen los más jóvenes.", { xp: 2 }),
            o("Pedirles que esperen en casa", "Mejor que no muera nadie más. Brígida os mira con pena: «Siempre esperando».", { xp: 2, moral: 1 })] },
        { id: "ig_ruecas2", si: "ruta_ruecas", en: "medio", titulo: "El diezmo de sangre",
          texto: "Pasa la carreta del diezmo: seis jóvenes de Ruecas, atados, camino del castillo. Hay pocos guardias. Si atacáis ahora, Varkhul sabrá que venís.",
          opciones: [
            t("Liberarlos ya", FUE, 12, "Los guardias huyen. Los seis se suman a la revuelta con rabia de sobra.", { xp: 5, moral: 1, cmarca: ["diezmo_libre", "avisado_varkhul"] },
              "Liberáis a cuatro. Dos se pierden camino del castillo.", { xp: 2, cmarca: "avisado_varkhul" }),
            o("Dejarlos pasar y atacar después", "Duele. Os prometéis llegar a tiempo. Ruecas no os lo perdonará si no.", { xp: 3, moral: -1, cmarca: "diezmo_entregado" }),
            t("Ocupar su lugar en la carreta", CAR, 14, "Os atan vosotros mismos. Entraréis al castillo como la cena. Mala cena, eso sí.", { xp: 6, cmarca: ["diezmo_libre", "cena"] },
              "Los guardias no son tan tontos. Pelea.", { combate: "armadura" })] },
        { id: "ig_chispa2", sec: "chispa", si: "chispa_libre|chispa_vendido", en: "camino", fila: 4, titulo: "Chispa vuelve", pista: "Un zurrón remendado colgado de una rama",
          texto: "Chispa os espera sentado en un barril. «Chispa sabe dónde duerme el dragón y puede llevaros. Pero pide algo: si el dragón se rinde, no lo matéis.»",
          variantes: [{ si: "chispa_vendido", texto: "Chispa se escapó de la Compañía del Colmillo con una oreja menos. Os encuentra junto al fuego. «Chispa podría morderos. Prefiere un trato: guía hasta el dragón si le perdonáis la vida cuando se rinda.»" }],
          opciones: [
            o("Prometérselo", "Chispa os da la pata. Es pegajosa. Un pacto es un pacto.", { xp: 4, cmarca: "pacto_chispa", companero: "chispa" }),
            o("Prometerlo sin intención de cumplir", "Chispa sonríe. Los kobolds huelen las mentiras, pero saben esperar.", { xp: 2, cmarca: ["pacto_chispa", "mentira_chispa"] }),
            o("Rechazar el trato", "«Entonces Chispa avisará al dragón.» Y se va dando saltitos.", { xp: 1, cmarca: "chispa_avisa" })] }],
      3: [
        { id: "ig_enanos", en: "intro", titulo: "Los enanos de Barak-Thur",
          texto: "Al pie del Pico os esperan veinte enanos con picos y cascos abollados. «Cien años sin hogar. Si os ayudamos con el dragón, queremos la forja de nuestros padres. Palabra contra palabra.»",
          opciones: [
            o("Dar vuestra palabra", "El viejo Durgin os estrecha la mano hasta que cruje. Los enanos subirán con vosotros.", { xp: 4, cmarca: "enanos" }),
            t("La forja, a cambio de la mitad del oro", CAR, 13, "Refunfuñan en enano y aceptan. Habéis ganado oro y perdido cariño.", { xp: 4, oro: 10, cmarca: ["enanos", "enanos_mitad"] }, "Os llaman humanos, con asco, y se marchan.", { xp: 1 }),
            o("Ir solos", "«Los dragones no se reparten», decís. Durgin se encoge de hombros: «Ya lo veremos».", { xp: 2, cmarca: "sin_enanos" })] },
        { id: "ig_cartas", si: "antorchas|cartas_dragon", en: "camino", fila: 3, titulo: "Cartas sin destinatario", pista: "Un nido de kobolds abandonado",
          texto: "En un nido de kobolds vacío, montones de cartas de Ignárax a siervos muertos. La última dice: «Alguien quema aldeas con mi nombre. No fui yo. ¿Quién me cree?»",
          variantes: [{ si: ["antorchas", "cartas_dragon"], texto: "Porque visteis las antorchas de la granja de los Ollero y leísteis las cartas de Chispa, lo sabéis antes de abrir la última: «Alguien quema aldeas con mi nombre. No fui yo.»" }],
          opciones: [
            o("Dejarle una respuesta", "«Te creemos. Pero subimos igual.» La dejáis en el nido. Por la mañana ya no está.", { xp: 5, cmarca: "dragon_escucha" }),
            o("Guardarlas como prueba", "Si el dragón no quemó Villabruma, alguien del concejo mintió. Estas cartas valen una horca.", { xp: 4, cpista: 1, cmarca: "cartas_prueba" }),
            o("Quemarlas", "Un dragón es un dragón. Las cartas arden como cualquier otra cosa.", { xp: 2, moral: -1 })] },
        { id: "ig_greta3", sec: "greta", si: "nilo_salvado|nilo_espia", en: "camino", fila: 4, titulo: "Noticias de Nilo", pista: "Una caja muy pesada con el sello de Greta",
          texto: "Una caja de Greta os alcanza en el Pico. Dentro, una hoja forjada por madre e hijo y una nota: «Nilo está en casa. Os debo una fragua».",
          opciones: [o("Abrir la caja", "La hoja brilla como recién templada. Porque le devolvisteis a su hijo, Greta os ha forjado lo mejor que sabe hacer.", { botin: true, mejora: 1, cmarca: "greta_regalo" })],
          variantes: [
            { si: "nilo_espia", titulo: "El espía de la ceniza",
              texto: "Nilo os espera en un recodo, con el medallón de la secta al cuello y la cara llena de golpes. «Madre Hollín sospecha. Pero sé dónde guardan los frascos de ceniza.»",
              opciones: [
                o("Sacarlo de allí ahora", "Se le doblan las piernas de alivio. Mañana estará en casa, con Greta.", { xp: 4, cquita: "nilo_espia", cmarca: "nilo_salvado" }),
                t("Una noche más dentro", SAB, 13, "Al alba vuelve con los frascos de ceniza de la secta. Y vivo. Por poco.", { xp: 6, cmarca: "frascos_secta" },
                  "Al alba encontráis su medallón en la nieve. Nada más.", { xp: 2, moral: -1, cmarca: "nilo_muerto" })] },
            { si: ["nilo_salvado", "nilo_rencor"], titulo: "El martillo de Nilo",
              texto: "Nilo os alcanza con un martillo nuevo al hombro. «Mi madre me lo contó todo. Os odié tres semanas. Ahora vengo a ayudar.»",
              opciones: [o("Aceptar su martillo", "Porque lo sacasteis a rastras de la cripta, hoy está aquí para pegar al dragón.", { mejora: 1, xp: 3, cmarca: "nilo_ayuda" })] }] },
        { id: "ig_chispa3", sec: "chispa", si: "pacto_chispa", en: "jefe", titulo: "Los túneles de Chispa",
          texto: "Chispa os lleva por túneles de kobold hasta detrás del tesoro. «Por aquí nadie entra. Por aquí sale Chispa.» Os mira fijamente: recuerda vuestra promesa.",
          opciones: [o("Entrar por la espalda del dragón", "Silencio, oro y una cola enorme a dos palmos. La iniciativa es vuestra.", { xp: 4, cmarca: "tuneles" })] }],
      4: [
        { id: "ig_abismo", en: "intro", titulo: "Cartas desde abajo",
          texto: "Al borde de la grieta, un fajo de cartas con cinta roja: lo que se escribían el traidor de Villabruma y Madre Hollín. Promesas de un «nuevo orden». Precio: la villa entera.",
          opciones: [
            o("Guardarlas para el juicio", "Si volvéis, Villabruma sabrá a quién vendió su traidor.", { xp: 4, cpista: 1, cmarca: "cartas_traidor" }),
            t("Leerlas en voz alta al vacío", SAB, 12, "El Abismo se ríe… y se atraganta: no le gusta que le lean sus contratos en público.", { xp: 6, cmarca: "contrato_leido" }, "El vacío se traga vuestra voz.", { almaTodos: -2 }),
            o("Tirarlas a la grieta", "Lo pasado, pasado. Y lo que cae, cae.", { xp: 2 })] }]
    },
    rumbos: {
      2: { titulo: "Dos caminos al castillo", marcas: ["ruta_bodega", "ruta_ruecas"],
        texto: "El castillo de Varkhul cierra el paso al Pico. Los contrabandistas de vino entran cada noche por sus bodegas. Y la aldea de Ruecas, a sus pies, lleva trescientos años pagando diezmos de sangre. Está harta.",
        opciones: [
          o("Colarse por las bodegas", "Os metéis en barricas vacías. Huele a vino y a mala idea.", { xp: 2, cmarca: "ruta_bodega" }),
          o("Levantar a la aldea de Ruecas", "Bajáis a Ruecas con antorchas y discursos. Por primera vez en tres siglos, alguien les pregunta qué quieren.", { xp: 2, cmarca: "ruta_ruecas" })] } },
    jefes: {
      2: [
        { si: "ruta_ruecas", nombre: "Varkhul, sitiado en su castillo", texto: "Las antorchas de Ruecas rodean el castillo. Varkhul baja al salón, furioso y sediento. «Trescientos años de buena vecindad, y me lo pagáis con horcas.»",
          victoria: "Varkhul cae. Desde las almenas, Ruecas canta. Por primera vez en tres siglos, nadie pagará el diezmo." },
        { si: "ruta_bodega", nombre: "Varkhul, sorprendido en camisón", texto: "Subís de la bodega al dormitorio. Varkhul está en camisón, con gorro de dormir y un libro de poemas. «¡¿Es que en esta casa nadie llama a la puerta?!»",
          victoria: "Varkhul cae sobre su libro de poemas. Estaba subrayado. Os da un poco de pena. Poco." }],
      3: [
        { si: "dragon_escucha", nombre: "Ignárax, el calumniado", texto: "Ignárax os espera sin fuego en la boca. «Me escribisteis. Aun así subís con espadas. Lo entiendo: yo también necesito saber si sois dignos de la verdad.»",
          victoria: "Ignárax se rinde sobre su oro. «Basta. Ya sabéis quién quemó Villabruma. Ahora decidid qué hacéis conmigo.»" }]
    },
    ayudas: [
      { si: "nombre_falso", acto: 1, efecto: "aturde", valor: 1, texto: "Malakar invoca el nombre que le disteis… y no responde nadie. Se queda pasmado un turno." },
      { si: "miedo_liche", acto: 1, efecto: "maldice", valor: 99, texto: "Lleváis una antorcha encendida a la vista: Malakar recuerda el fuego del dragón y se encoge." },
      { si: "porteadores", acto: 1, efecto: "dano", valor: 6, texto: "Los porteadores de Villabruma lanzan los faroles al liche." },
      { si: "ruecas_armada", acto: 2, efecto: "dano", valor: 10, texto: "¡Ruecas entra por el portón con horcas y antorchas!" },
      { si: "avisado_varkhul", acto: 2, efecto: "fuerte", valor: 2, texto: "Varkhul sabía que veníais: os esperaba bien cenado." },
      { si: "diezmo_entregado", acto: 2, efecto: "cura", valor: 8, texto: "Varkhul se ha bebido el diezmo de Ruecas. Está lleno de fuerzas. Las suyas no." },
      { si: "bodega_vacia", acto: 2, efecto: "debilita", valor: 3, texto: "Sin bodega, Varkhul pelea en ayunas." },
      { si: "escalera", acto: 2, efecto: "aturde", valor: 1, texto: "Salís por la escalera secreta, a su espalda." },
      { si: "vendidos", acto: 2, efecto: "fuerte", valor: 2, texto: "Tío Mosto os vendió: Varkhul ya sabe cómo peleáis." },
      { si: "cena", acto: 2, efecto: "aturde", valor: 1, texto: "La «cena» se desata en mitad del salón. Varkhul no se lo esperaba." },
      { si: "enanos", acto: 3, efecto: "dano", valor: 10, texto: "Los enanos de Barak-Thur cargan con los picos por delante." },
      { si: "nilo_ayuda", acto: 3, efecto: "dano", valor: 8, texto: "Nilo Tizón golpea al dragón con el martillo de su padre." },
      { si: "tuneles", acto: 3, efecto: "aturde", valor: 1, texto: "Salís de los túneles de Chispa a espaldas del dragón." },
      { si: "chispa_avisa", acto: 3, efecto: "fuerte", valor: 2, texto: "Chispa avisó a su señor: el dragón os esperaba." },
      { si: "frascos_secta", acto: 4, efecto: "debilita", valor: 3, texto: "Sin los frascos de ceniza de la secta, el Ojo llega con menos fuerza." },
      { si: "contrato_leido", acto: 4, efecto: "debilita", valor: 2, texto: "El Ojo aún tose las cláusulas de su contrato." }],
    precios: [
      { si: "lista_firmada", mult: 0.9 },
      { si: "lista_quemada", mult: 1.1 },
      { si: "ruecas_armada", mult: 0.9 }],
    finalOpciones: [
      { txt: "Perdonar al dragón y juzgar a quien lo calumnió", final: "ignarax_tregua", si: "dragon_escucha" },
      { txt: "Reconstruir la forja de Barak-Thur", final: "ignarax_forja", si: "enanos" },
      { txt: "Cumplir la promesa: las tierras y el oro, para Ruecas", final: "ignarax_ruecas", si: "promesa_tierra" }],
    finales: {
      ignarax_tregua: { titulo: "Tregua con el dragón", texto: [
        "Bajáis del Pico con un dragón vivo detrás y unas cartas en la mano. En Villabruma, el concejo palidece: el monstruo no quemó la villa. Lo hizo alguien que firmaba con guantes.",
        "Ignárax vigila ahora el valle desde su montaña. No pide diezmos: pide que le escriban. Los niños de Villabruma le mandan cartas cada semana. Él contesta todas."] },
      ignarax_forja: { titulo: "Oro para el yunque", texto: [
        "Fundís parte del tesoro y lo convertís en una forja. Barak-Thur vuelve a sonar a martillo después de cien años, y los enanos lloran sin vergüenza.",
        "Greta Tizón llega con su yunque a cuestas. Dice que no ha venido a llorar. Llora la primera."] },
      ignarax_ruecas: { titulo: "Las tierras de Ruecas", texto: [
        "Cumplís vuestra palabra: las tierras del vampiro, para quien las trabaja, y una parte del oro para sembrarlas.",
        "Ruecas ya no paga diezmos. Paga impuestos, que es casi lo mismo pero con recibo. Os han hecho una estatua en la plaza. Tiene una horca en la mano."] } },
    codas: [
      { si: "nilo_muerto", texto: "Greta Tizón no volvió a encender la fragua. Cada año, el día que murió Nilo, alguien deja flores en vuestra puerta. No son de agradecimiento." },
      { si: ["nilo_salvado", "!nilo_muerto"], texto: "Nilo Tizón heredó la fragua de su madre. Forja espadas excelentes y se niega a hacer antorchas." },
      { si: "chispa_libre", texto: "Chispa, el kobold cartero, sigue repartiendo cartas por el valle. Cobra en queso y jamás se equivoca de puerta." },
      { si: "mentira_chispa", texto: "Los kobolds del Pico guardan una lista de mentirosos. Vuestros nombres están arriba, con faltas de ortografía." },
      { si: "lista_firmada", texto: "Los doce de la lista de Odila nunca volvieron a Villabruma. Los que quedan vivos, al menos." },
      { si: "diezmo_entregado", texto: "En Ruecas aún cuentan que unos héroes dejaron pasar la carreta del diezmo «para atacar después». Lo cuentan con mucha rabia." },
      { si: "ollero", texto: "La abuela Ollero os teje una bufanda cada invierno. Pica muchísimo. La lleváis igual." }],
    cronica: {
      contrato: "Aceptasteis la bolsa del concejo de Villabruma.", juramento: "Jurasteis por Valdur matar al dragón sin cobrar.", parte: "Exigisteis un tercio del tesoro antes de partir.",
      greta_encargo: [{ si: "nilo_muerto", t: "Prometisteis a Greta traerle a su hijo. No lo cumplisteis." }, { si: "nilo_salvado", t: "Prometisteis a Greta traerle a su hijo, y lo cumplisteis." }, { t: "Prometisteis a Greta Tizón traerle a su hijo Nilo." }],
      antorchas: "Descubristeis que la granja de los Ollero no la quemó un dragón, sino antorchas sectarias.",
      ollero: "Salvasteis el ganado de los Ollero mientras ardía la granja.",
      lista_firmada: "Firmasteis la lista de Odila: doce vecinos acusados de traición. Os pagaron bien.",
      lista_quemada: [{ si: "porteadores", t: "Quemasteis la lista de Odila; los vecinos que salvasteis os sirvieron de porteadores en la cripta." }, { t: "Quemasteis la lista de Odila y salvasteis a doce vecinos de la horca." }],
      saqueo: "Dejasteis que saquearan las tumbas reales a cambio de un anillo.",
      nombre_falso: "Engañasteis al heraldo de Malakar con un nombre falso, y en el combate le costó caro.",
      nombre_propio: "Le disteis vuestro propio nombre al heraldo de Malakar. Algo se quedó en la cripta.",
      miedo_liche: "Descubristeis que Malakar teme el fuego del dragón.",
      nilo_espia: [{ si: "frascos_secta", t: "Dejasteis a Nilo de espía entre los sectarios: os trajo sus frascos de ceniza." }, { t: "Dejasteis a Nilo de espía entre los Hijos de la Ceniza." }],
      nilo_rencor: "Sacasteis a Nilo de la secta a rastras; tardó en perdonároslo.",
      nilo_muerto: "Nilo murió por una noche de más entre los sectarios.",
      nilo_perdido: "Nunca fuisteis a buscar a Nilo a la cripta.",
      chispa_libre: "Liberasteis a Chispa, el kobold cartero del dragón.", chispa_vendido: "Vendisteis a Chispa a la Compañía del Colmillo.",
      pacto_chispa: [{ si: "mentira_chispa", t: "Le prometisteis a Chispa perdonar al dragón… con los dedos cruzados." }, { t: "Le prometisteis a Chispa perdonar al dragón si se rendía. Os guió por sus túneles." }],
      chispa_avisa: "Rechazasteis el trato de Chispa, y avisó al dragón de vuestra llegada.",
      ruta_bodega: "Entrasteis al castillo de Varkhul por las bodegas, escondidos en barricas.", ruta_ruecas: "Levantasteis a la aldea de Ruecas contra su vampiro.",
      promesa_tierra: "Prometisteis a Ruecas las tierras del vampiro.",
      diezmo_entregado: "Dejasteis pasar la carreta del diezmo: Varkhul llegó al combate bien alimentado.",
      diezmo_libre: "Liberasteis a los jóvenes del diezmo de sangre.",
      bodega_vacia: "Vaciasteis la bodega de sangre de Varkhul: peleó en ayunas.",
      enanos: [{ si: "enanos_mitad", t: "Los enanos de Barak-Thur cargaron con vosotros, por la mitad del oro." }, { t: "Disteis vuestra palabra a los enanos de Barak-Thur y cargaron a vuestro lado." }],
      sin_enanos: "Rechazasteis la ayuda de los enanos de Barak-Thur.",
      dragon_escucha: "Creísteis al dragón: Ignárax se dejó vencer y se rindió.",
      cartas_prueba: "Guardasteis las cartas del dragón como prueba contra el concejo.",
      contrato_leido: "Leísteis al Abismo su propio contrato en voz alta."
    }
  });

  /* =====================================================================================
     2 · EL CORAZÓN DE VALDREN
     Secundarias: la viuda Remedios y su difunto Anselmo · Lucía, la novicia de la Inquisición.
     Rumbo en el Acto III: entrar a la subasta con máscaras de Dama Lirio o por los tejados del Gremio de los Gatos.
     ===================================================================================== */
  CAMPANAS.ampliar("reliquia", {
    companeros: {
      lucia: { nombre: "Lucía", sprite: "forastero", desc: "Novicia de la Inquisición con un cuaderno de mentiras.", ataque: "Agua bendita a la cara", tipo: "sagrada", dado: [1, 8], combates: 4, coste: 0,
        texto: "Lucía se ajusta el hábito: «Rezaré por vosotros. Y apuntaré quién os miente.»" }
    },
    trama: {
      0: [
        { id: "re_remedios1", sec: "remedios", en: "camino", fila: 1, pnj: "forastero", titulo: "La viuda Remedios", pista: "Olor a sopa en una casa junto al cementerio",
          texto: "Remedios, viuda de sepulturero, os da sopa a cambio de escucharla. «Desde que robaron el Corazón, mi Anselmo sale cada noche de la tumba a cenar. Muy educado, pero huele. ¿Me lo llevaríais a la cripta?»",
          opciones: [
            o("Aceptar el encargo", "Anselmo es un esqueleto con boina que os saluda con la mano. Ahora viaja con vosotros, en un saco.", { xp: 3, cmarca: "anselmo" }),
            t("Pedirle a Anselmo que hable", SAB, 12, "Le castañetean los dientes: los muertos sienten que el Corazón se aleja hacia el norte. Remedios os da el saco y su bendición.", { xp: 4, bendicion: 1, cmarca: "anselmo" },
              "Anselmo solo quiere sopa.", { xp: 1 }),
            o("Comer la sopa y largarse", "Estaba buena. Remedios os mira irse como se mira a los que se van.", { comida: 2 })],
          salta: { texto: "Remedios esperó con la sopa caliente. Anselmo, sentado a la mesa, también." } },
        { id: "re_catedral", en: "camino", fila: 2, titulo: "La catedral vigilada", pista: "Campanas de la catedral a lo lejos",
          texto: "La catedral está cerrada y llena de guardias. Dentro, el altar vacío y las pruebas del robo. En la puerta, un cartel con vuestras caras. Muy valiente, todo.",
          opciones: [
            t("Entrar disfrazados de peregrinos", SAB, 12, "Rezáis fatal, pero de rodillas. Junto al altar, algo que nadie ha visto: «{pista}»", { cpista: 1, xp: 4, cmarca: "altar_visto" },
              "Un sacristán os reconoce. Salís por una vidriera.", { almaTodos: -2 }),
            o("Sobornar a un monaguillo (−5 po c/u)", "Os cuenta lo que vio y lo que se inventa. De lo primero: «{pista}»", { oro: -5, cpista: 1, xp: 2 }),
            o("Dejar un exvoto pidiendo inocencia", "Una vela y una figurita de cera. Algún santo lo verá.", { bendicion: 1, xp: 2 })],
          salta: { texto: "No pisasteis la catedral. Cuando quisisteis volver, alguien había fregado el altar. A conciencia.", cmarca: "pruebas_limpias" } }],
      1: [
        { id: "re_muertos", en: "camino", fila: 2, titulo: "Los abuelos de Valdeoscuro", pista: "Un pueblo con las puertas atrancadas por fuera",
          texto: "En Valdeoscuro, los muertos han salido del cementerio y se han sentado a la mesa con sus nietos. No hacen daño: solo miran. El cura quiere quemarlos; los nietos, que se queden.",
          opciones: [
            o("Quemarlos con el cura", "Las llamas son rápidas. Los nietos no os vuelven a mirar a la cara.", { xp: 4, moral: -1, cmarca: "muertos_quemados" }),
            t("Guiarlos de vuelta a sus tumbas", CAR, 13, "Uno a uno, de la mano, vuelven al cementerio. Os lleva toda la noche. Os despiden con la mano.", { xp: 6, moral: 1, almaTodos: -2, cmarca: "muertos_guiados" },
              "Algunos vuelven. Otros os siguen. Ahora tenéis séquito.", { xp: 2, cmarca: "sequito" }),
            o("No meterse", "Vivos y muertos sabrán arreglarse. O no.", { xp: 1 })] },
        { id: "re_remedios2", sec: "remedios", si: "anselmo", en: "camino", fila: 3, titulo: "Anselmo en la cripta", pista: "Un nicho vacío con una boina tallada",
          texto: "En la cripta, Anselmo sale del saco y se orienta como en casa: fue sepulturero de reyes cuarenta años. «Aquí descansaré, si me dejáis. O puedo enseñaros los atajos. Los muertos los conocen todos.»",
          opciones: [
            o("Dejarle descansar", "Se tumba en un nicho, se coloca la boina y suspira. Algo en la cripta se calma.", { xp: 4, bendicion: 1, cmarca: "anselmo_descansa" }),
            o("Que os guíe un poco más", "«Un último trabajo», dice, contento. Remedios no se enterará. O sí.", { xp: 3, curaPct: 0.2, cmarca: "anselmo_guia" })] },
        { id: "re_lucia1", sec: "lucia", en: "camino", fila: 4, pnj: "forastero", titulo: "La novicia que os sigue", pista: "Alguien os sigue, fatal escondido",
          texto: "Una novicia de la Inquisición os sigue desde el bosque, fatal escondida. Se llama Lucía y tiembla. «El inquisidor dice que sois culpables. Yo he visto los papeles y… no sé.»",
          opciones: [
            t("Ganársela como informante", CAR, 12, "«Os contaré lo que oiga.» Y lo primero que ha oído es esto: «{pista}»", { cpista: 1, xp: 4, cmarca: "lucia" }, "Se asusta y huye. Al rato vuelve: os sigue igual.", { xp: 1, cmarca: "lucia" }),
            o("Mandarla a casa", "«Esto no es para ti.» Se va. Quizá le salvéis la vida.", { xp: 2, moral: 1 }),
            o("Atarla a un árbol", "Por si acaso. Lucía no llora: apunta vuestras caras en un cuadernito.", { xp: 2, moral: -1, cmarca: "lucia_atada" })] }],
      2: [
        { id: "re_lirio", si: "ruta_mascaras", en: "camino", fila: 2, titulo: "Dama Lirio, sastra de máscaras", pista: "Un escaparate lleno de caras vacías",
          texto: "La sastra os toma medidas con un alfiler entre los dientes. «Mis máscaras no se pagan con oro. Se pagan con un secreto. Uno de verdad, que me sirva.»",
          opciones: [
            o("Contarle el trato con Severo", "Lirio sonríe: ese secreto vale mucho. Vuestras máscaras son perfectas. Severo lo sabrá mañana.", { xp: 3, cmarca: ["mascaras_buenas", "severo_sabe"] }, { si: "trato" }),
            t("Inventarse un secreto", CAR, 13, "Le juráis que el Marqués usa peluquín. Se lo cree: máscaras de primera.", { xp: 5, cmarca: "mascaras_buenas" }, "Lirio huele la mentira. Máscaras de cartón.", { xp: 1, cmarca: "mascaras_malas" }),
            o("Contarle un secreto vuestro, de verdad", "Lirio escucha y no dice nada. Las máscaras son preciosas. Os sentís desnudos.", { xp: 4, almaTodos: -1, cmarca: "mascaras_buenas" })] },
        { id: "re_baile", si: "ruta_mascaras", en: "medio", titulo: "El baile de las máscaras",
          texto: "En el salón, Dama Rosalind Vey os saca a bailar. Habla del Corazón como de una joya que «merece mejores manos». Las vuestras, por ejemplo. Os propone una alianza.",
          variantes: [{ si: "mascaras_malas", texto: "Vuestras máscaras de cartón llaman la atención. Dama Rosalind Vey os saca a bailar, divertida: «Qué valientes, venir así». Y os propone una alianza." }],
          opciones: [
            o("Aceptar su alianza", "Os da un pase para el palco. A cambio, el Corazón pasará por sus manos antes que por las de la catedral.", { xp: 3, cmarca: "rosalind" }),
            t("Bailar y sonsacarle", CAR, 12, "Entre vuelta y vuelta: «{pista}»", { cpista: 1, xp: 4 }, "Le pisáis. Mucho.", { xp: 1 }),
            o("Rechazarla con una reverencia", "«Qué antiguos.» Se aleja a buscar pareja con menos escrúpulos.", { xp: 2 })] },
        { id: "re_gatos", si: "ruta_tejados", en: "camino", fila: 2, titulo: "El Gremio de los Gatos", pista: "Siluetas con orejas en los tejados",
          texto: "En los tejados manda el Gremio de los Gatos: ladrones con orejas cosidas al gorro. Su jefa, Micifuz, os corta el paso. «Peaje: un favor. O una pierna.»",
          opciones: [
            o("Deberle un favor al gremio", "«Ya os lo cobraremos.» Os enseñan el camino más rápido.", { xp: 3, cmarca: "favor_gatos" }),
            t("Echarle una carrera", SAB, 13, "Saltáis de tejado en tejado y llegáis antes que ella. Micifuz aplaude: «Pasad, artistas».", { xp: 5, cmarca: "gatos_amigos" }, "Caéis a un patio. Un perro muy grande os recibe.", { combate: "lobo" }),
            o("Que Nieve hable con ellos", "Nieve y Micifuz se abrazan, se insultan y se vuelven a abrazar. Pasáis gratis.", { xp: 4, cmarca: "gatos_amigos" }, { si: "socia" })] },
        { id: "re_claraboya", si: "ruta_tejados", en: "medio", titulo: "La claraboya",
          texto: "Desde la claraboya veis la urna del Corazón y, en un rincón, una figura enmascarada que no puja: vigila. La cuerda está lista. La lámpara del techo, también.",
          opciones: [
            t("Descolgarse en plena puja", FUE, 13, "Bajáis como arañas elegantes. El Corazón queda a un palmo… y luego en vuestra bolsa.", { xp: 6, cmarca: "descolgados" }, "La cuerda cede a medias. Caéis sobre el bufé.", { almaTodos: -2, cmarca: "descubiertos" }),
            o("Esperar y observar", "La figura que vigila tiene un detalle que la delata: «{pista}»", { cpista: 1, xp: 3 }),
            o("Cortar la cuerda de la lámpara", "La lámpara cae, se apagan las velas y empieza el caos. Un caos precioso.", { xp: 4, cmarca: "lampara" })] },
        { id: "re_lucia2", sec: "lucia", si: "lucia", en: "camino", fila: 4, titulo: "Lucía, descubierta", pista: "Un hábito roto enganchado en una verja",
          texto: "Lucía llega corriendo con el hábito roto. «El inquisidor sabe que os ayudo. Me quiere en la hoguera mañana.» Severo Caldén aparece detrás, sin prisa. «Entregadla y seguiremos siendo amigos.»",
          opciones: [
            o("Entregarla", "Severo se la lleva sin una palabra. Lucía no grita. Os habéis ganado un amigo poderoso.", { xp: 3, moral: -1, cmarca: "severo_favor", cquita: "lucia" }),
            t("Plantar cara a Severo", CAR, 14, "Severo se va sin ella. Lucía os da un papel: la orden contra vosotros, firmada antes del robo. La robó para vosotros.", { xp: 6, cmarca: ["lucia_prueba", "lucia_libre"] },
              "Severo sonríe y se la lleva igualmente. Ahora os vigila a vosotros.", { cmarca: "severo_enemigo", cquita: "lucia" }),
            o("Esconderla y llevarla con vosotros", "Lucía se une. No sabe pelear, pero apunta en su cuaderno cada mentira que oye.", { companero: "lucia", cmarca: "lucia_libre", xp: 3 })] }],
      3: [
        { id: "re_hilda", en: "intro", titulo: "La cerrajera de Barak-Thur",
          texto: "Ante la Cámara, el fantasma de una enana de barba trenzada os cierra el paso. «Soy Hilda, la última cerrajera de Barak-Thur. Lo que aquí entra, aquí se queda. ¿Por qué debería dejaros pasar?»",
          opciones: [
            t("Jurar que el Corazón volverá a su sitio", SAB, 12, "«Mi permiso no abre puertas, pero cierra bocas: los muertos de aquí no os molestarán.»", { xp: 5, cmarca: "permiso_enano" }, "«Juráis como humanos: deprisa.» Se aparta, desconfiada.", { xp: 1 }),
            t("Hablar de cerraduras con ella", INT, 13, "Una hora de muelles, guardas y pestillos. Hilda ya os quiere como a nietos.", { xp: 5, cmarca: ["permiso_enano", "hilda_amiga"] }, "Confundís un pestillo con un cerrojo. Imperdonable.", { xp: 1 }),
            o("Atravesarla sin más", "Un escalofrío os sube hasta la nuca. Hilda no dice nada. Los fantasmas tienen buena memoria.", { xp: 2, cmarca: "hilda_ofendida" })] },
        { id: "re_severo", en: "camino", fila: 3, titulo: "La última oferta de Severo", pista: "Una hoguera solitaria en la ladera",
          texto: "Severo Caldén os espera junto a una hoguera, solo. «Os ofrezco algo mejor que el perdón: un puesto. Inquisidores de Valdren. Solo tenéis que jurarme el Corazón.»",
          opciones: [
            o("Jurar", "Severo os da un anillo con el sello de la Inquisición. Pesa más de lo que debería.", { xp: 3, cmarca: ["trato", "juramento_severo"] }),
            t("Fingir que juráis", CAR, 14, "Juráis con los dedos cruzados a la espalda. Severo os cree. O hace como que os cree.", { xp: 5, cmarca: "falso_juramento" }, "Severo ve los dedos cruzados. «Niños.» Se marcha.", { xp: 1, cmarca: "severo_rechazado" }),
            o("Rechazarlo", "«Lástima. Habríais sido magníficos quemando gente.»", { xp: 3, cmarca: "severo_rechazado" })],
          variantes: [
            { si: "lucia_prueba", texto: "Severo os espera junto a una hoguera. Sabe que tenéis su orden, la firmada antes del robo. «Hablemos como gente razonable. ¿Cuánto vale ese papel?»",
              opciones: [
                o("Vendérsela (+30 po c/u)", "Severo paga sin pestañear y quema la orden en la hoguera. Lucía, si se entera, no os lo perdonará.", { oro: 30, moral: -1, cquita: "lucia_prueba", cmarca: "orden_vendida" }),
                o("Quedárosla para el juicio", "«Entonces nos veremos en el tribunal», dice. Y por primera vez le tiembla la voz.", { xp: 5, cmarca: "severo_rechazado" })] },
            { si: "severo_enemigo", texto: "Severo os espera junto a una hoguera, con la mano en la espada. «Me quitasteis la paz con aquella novicia. Una última oferta: el Corazón por vuestras vidas.»" }] },
        { id: "re_remedios3", sec: "remedios", si: "anselmo_guia|anselmo_descansa", en: "jefe", titulo: "Carta de Remedios",
          texto: "Un cuervo trae carta de Remedios: «Anselmo ya no viene a cenar. Os mando sopa y la llave del panteón real, que él guardaba. Dice el cura que abre cualquier cosa de muertos».",
          opciones: [o("Comer la sopa y guardar la llave", "Porque dejasteis descansar a Anselmo, su viuda os cuida desde lejos.", { curaPct: 0.4, xp: 3, cmarca: "llave_panteon" })],
          variantes: [{ si: "anselmo_guia", titulo: "Anselmo conoce un atajo",
            texto: "Anselmo os espera en la Cámara, que ya es esperar para un esqueleto. «Por el conducto de ventilación. Los enanos me debían una.» Porque le dejasteis seguir guiándoos, conocéis un camino que nadie conoce.",
            opciones: [o("Seguir a Anselmo por el conducto", "Arrastrándoos entre telarañas enanas, salís justo detrás del guardián.", { xp: 4, cmarca: "conducto" })] }] }],
      4: [
        { id: "re_abismo", en: "intro", titulo: "Los muertos que conocéis",
          texto: "Por el vacío baja una procesión de muertos con farolillos. Uno lleva boina y os saluda: educados hasta el final.",
          opciones: [o("Devolver el saludo", "La boina se aleja hacia abajo. Os sentís extrañamente acompañados.", { xp: 3 })],
          variantes: [
            { si: "muertos_guiados", texto: "En la procesión de muertos, una abuela de Valdeoscuro se sale de la fila. «Me llevasteis a mi tumba de la mano. Os lo devuelvo: por aquí.»",
              opciones: [o("Seguirla", "Porque guiasteis a los muertos de Valdeoscuro, uno de ellos os guía ahora a vosotros.", { xp: 6, curaPct: 0.3, cmarca: "abuela" })] },
            { si: "muertos_quemados", texto: "En la procesión hay figuras quemadas, sin cara: los abuelos de Valdeoscuro. Al pasar a vuestro lado se detienen. No dicen nada. No hace falta.",
              opciones: [
                t("Pedirles perdón", CAR, 13, "Una mano chamuscada os toca el hombro y sigue bajando. Basta.", { xp: 5, cmarca: "perdon_muertos" }, "Siguen bajando, sin perdón.", { almaTodos: -3 }),
                o("Apartar la mirada", "La procesión pasa. Tarda muchísimo.", { xp: 1 })] }] }]
    },
    rumbos: {
      2: { titulo: "Cómo entrar en la subasta", marcas: ["ruta_mascaras", "ruta_tejados"],
        texto: "La subasta es esta noche. Se puede entrar como invitados, con máscaras de Dama Lirio, que cobra en secretos. O como ladrones, por los tejados, donde manda un gremio que no hace preguntas pero sí cobra.",
        opciones: [
          o("Por la puerta, con máscaras", "Si vais a mentir, que sea con buena ropa.", { xp: 2, cmarca: "ruta_mascaras" }),
          o("Por los tejados", "Tejas, gatos y una caída de seis pisos. Lo normal.", { xp: 2, cmarca: "ruta_tejados" })] } },
    jefes: {
      2: [{ si: "ruta_tejados", nombre: "Varkhul, Marqués de los tejados", texto: "Varkhul os persigue hasta el tejado, con la capa al viento y las máscaras cayendo como tejas. «Ladrones en mi tejado. Qué poético. Qué irritante.»",
        victoria: "El Marqués resbala entre tejas y máscaras rotas. Abajo, la urna está vacía: alguien aprovechó el jaleo para llevarse el Corazón al Pico." }]
    },
    ayudas: [
      { si: "pruebas_limpias", acto: 0, efecto: "fuerte", valor: 1, texto: "Sin pruebas de vuestra inocencia, hasta Gorgo os mira como a ladrones baratos." },
      { si: "anselmo_guia", acto: 1, efecto: "dano", valor: 6, texto: "Anselmo empuja una estantería de huesos sobre el Archivero." },
      { si: "sequito", acto: 1, efecto: "debilita", valor: 2, texto: "Los muertos de Valdeoscuro que os siguen se niegan a obedecer al Archivero." },
      { si: "lampara", acto: 2, efecto: "aturde", valor: 1, texto: "El Marqués aún busca la luz entre el caos de la lámpara." },
      { si: "descolgados", acto: 2, efecto: "dano", valor: 8, texto: "Le caéis encima desde la claraboya." },
      { si: "rosalind", acto: 2, efecto: "debilita", valor: 2, texto: "Dama Rosalind le arroja vino a los ojos al Marqués. Negocios son negocios." },
      { si: "mascaras_malas", acto: 2, efecto: "fuerte", valor: 1, texto: "Con máscaras de cartón, el Marqués os vio venir de lejos." },
      { si: "hilda_amiga", acto: 3, efecto: "dano", valor: 10, texto: "Hilda bloquea las juntas del gólem desde dentro." },
      { si: "hilda_ofendida", acto: 3, efecto: "fuerte", valor: 2, texto: "Hilda no os ayuda. Los muertos de la Cámara, tampoco." },
      { si: "conducto", acto: 3, efecto: "aturde", valor: 1, texto: "Salís del conducto a espaldas del guardián." },
      { si: "llave_panteon", acto: 3, efecto: "debilita", valor: 3, texto: "La llave del panteón abre las placas del gólem." },
      { si: "lucia_libre", acto: 3, efecto: "debilita", valor: 2, texto: "Lucía reza en voz alta. Al guardián, hecho por enanos devotos, le tiemblan las piernas." },
      { si: "abuela", acto: 4, efecto: "debilita", valor: 3, texto: "Los muertos de Valdeoscuro le dan la espalda al Ojo." }],
    precios: [
      { si: "fugitivos", mult: 1.15 },
      { si: "favor_gatos|gatos_amigos", mult: 0.9 },
      { si: "severo_favor", mult: 0.9 }],
    finalOpciones: [
      { txt: "Dejarlo en la Cámara, bajo la guardia de Hilda", final: "reliquia_enanos", si: "permiso_enano" },
      { txt: "Llevar a Severo a juicio con su propia orden", final: "reliquia_juicio", si: "lucia_prueba" },
      { txt: "Devolver una copia y quedaros el verdadero", final: "reliquia_falso", si: "cambiazo|descolgados" }],
    finales: {
      reliquia_enanos: { titulo: "Lo que aquí se guarda", texto: [
        "Dejáis el Corazón en la Cámara, donde nadie volverá a robarlo. Hilda cierra las siete cerraduras con una sonrisa de enana satisfecha.",
        "Los muertos de Valdren duermen tranquilos, vigilados por la mejor cerrajera que ha existido. La catedral pone una copia en el altar. Nadie nota la diferencia, salvo los muertos."] },
      reliquia_juicio: { titulo: "El inquisidor en el banquillo", texto: [
        "Devolvéis el Corazón y, con él, la orden firmada antes del robo. El tribunal lee la fecha dos veces. Severo Caldén, por primera vez, no tiene nada que decir.",
        "Lucía declara la primera, con su cuaderno en la mano. Os nombran inocentes en la misma sesión. Es la sesión más larga de la historia de Valdren, y la más aplaudida."] },
      reliquia_falso: { titulo: "El cambiazo perfecto", texto: [
        "A la catedral vuelve un Corazón de cristal tallado, precioso, que no late. Los muertos lo notan; los obispos, no.",
        "El de verdad late en vuestra casa, en una caja de galletas. A veces os despierta de madrugada con un susurro: «¿Y ahora qué?». Buena pregunta."] } },
    codas: [
      { si: "muertos_guiados", texto: "En Valdeoscuro dejan una silla libre en cada mesa el día de difuntos. Por si acaso. Y otra para vosotros." },
      { si: "muertos_quemados", texto: "El cura de Valdeoscuro perdió a todos sus feligreses: los vivos se mudaron. No soportaban el olor." },
      { si: "anselmo_descansa", texto: "Remedios dejó de hacer sopa para dos. Ahora la hace para vosotros, cada vez que pasáis." },
      { si: "lucia_libre", texto: "Lucía colgó el hábito y abrió un despacho de abogada en la capital. Su primer cliente fue un ladrón inocente. El segundo, uno culpable: también lo sacó." },
      { si: "severo_favor", texto: "Severo Caldén os manda felicitaciones por Navidad. Lucía no os manda nada. Nadie sabe dónde está." },
      { si: "gatos_amigos|favor_gatos", texto: "El Gremio de los Gatos os cobró el favor un año después: había que robar una tarta. Fue el golpe más difícil de vuestra vida." }],
    cronica: {
      trato: "Aceptasteis el trato del inquisidor Severo Caldén.", fugitivos: "Rompisteis los grilletes y huisteis como fugitivos.",
      nieve: "Liberasteis a Nieve Saltaluz en la carreta de presos.", nieve_suelta: "Nieve Saltaluz os robó la bolsa y se escapó sola.",
      socia: "Hicisteis socia a Nieve Saltaluz.", nieve_entregada: "Entregasteis a Nieve a la Inquisición.",
      anselmo: "Aceptasteis llevar a Anselmo, el difunto de la viuda Remedios, hasta la cripta.",
      anselmo_descansa: "Dejasteis descansar a Anselmo en la cripta; Remedios os lo agradeció con sopa y una llave.",
      anselmo_guia: "Anselmo siguió guiándoos hasta la Cámara por caminos de muertos.",
      altar_visto: "Os colasteis en la catedral y visteis las pruebas del altar.", pruebas_limpias: "No fuisteis a la catedral, y alguien limpió las pruebas.",
      muertos_guiados: "Guiasteis de vuelta a sus tumbas a los muertos de Valdeoscuro.", muertos_quemados: "Quemasteis a los muertos de Valdeoscuro con el cura.",
      lucia: "Ganasteis a Lucía, novicia de la Inquisición, como informante.", lucia_atada: "Atasteis a la novicia Lucía a un árbol.",
      lucia_prueba: "Protegisteis a Lucía de Severo y os dio la orden firmada antes del robo.", severo_favor: "Entregasteis a Lucía a Severo a cambio de su favor.",
      severo_enemigo: "Plantasteis cara a Severo por Lucía, y perdisteis.", orden_vendida: "Vendisteis a Severo la orden que lo condenaba.",
      ruta_mascaras: "Entrasteis en la subasta por la puerta, con máscaras de Dama Lirio.", ruta_tejados: "Entrasteis en la subasta por los tejados.",
      rosalind: "Os aliasteis con Dama Rosalind Vey en el baile.", cambiazo: "Cambiasteis la urna del Corazón por una falsa.", descolgados: "Robasteis el Corazón descolgándoos desde la claraboya.",
      permiso_enano: "Hilda, la cerrajera de Barak-Thur, os dio su permiso.", hilda_ofendida: "Atravesasteis el fantasma de Hilda sin pedir permiso.",
      juramento_severo: "Jurasteis entregar el Corazón a Severo.", falso_juramento: "Jurasteis en falso ante Severo, con los dedos cruzados.",
      despertar: "Volasteis la puerta de la Cámara y despertasteis al dragón.",
      abuela: "Una abuela de Valdeoscuro os guió por el Abismo, en pago por llevarla a su tumba.", perdon_muertos: "Los muertos que quemasteis os perdonaron en el Abismo."
    }
  });

  /* =====================================================================================
     3 · LA PESTE GRIS
     Secundarias: Jimena y la cuarentena de Pozohondo · Pipo, el niño descalzo, y su madre.
     Rumbo en el Acto III: destapar el fraude del Barón ante los nobles o encabezar el motín de los grises.
     ===================================================================================== */
  CAMPANAS.ampliar("peste", {
    trama: {
      0: [
        { id: "pe_pozo", en: "camino", fila: 2, titulo: "El pozo bendito de Pozohondo", pista: "Un pueblo con un pozo cubierto de flores",
          texto: "En Pozohondo todos beben del pozo que el abad Ansgar bendijo en primavera. Y todos tosen gris. La alcaldesa Jimena quiere cegarlo: sin pozo no hay agua, y el río queda a dos leguas.",
          opciones: [
            t("Analizar el agua", INT, 12, "Polvo gris en el fondo del cubo. Y algo más: «{pista}»", { cpista: 1, xp: 4, cmarca: "agua_analizada" }, "Sabe a agua. A agua con algo.", { xp: 1 }),
            o("Cegar el pozo", "Lo tapáis con piedras. Pozohondo os maldice hoy; quizá os bendiga mañana.", { xp: 3, cmarca: "pozo_cegado" }),
            o("Dejarlo abierto", "Sin agua morirían de sed antes que de peste. Eso os decís.", { xp: 2, cmarca: "pozo_abierto" })],
          salta: { texto: "Nadie revisó el pozo de Pozohondo. El pueblo siguió bebiendo. Ahora camina en la fila del norte.", cmarca: "pozohondo_perdido" } },
        { id: "pe_jimena1", sec: "jimena", si: "pozo_cegado|pozo_abierto|agua_analizada", en: "camino", fila: 3, titulo: "La cuarentena de Pozohondo", pista: "Una cruz gris pintada en el portón",
          texto: "Jimena ha cerrado Pozohondo. Los sanos quieren huir al sur; los enfermos, que no los abandonen. «Decidid vosotros», os dice. «A mí ya me odian todos.»",
          opciones: [
            o("Abrir las puertas a los sanos", "Doscientos sanos huyen al sur. Ojalá sigan sanos.", { xp: 3, cmarca: "pozohondo_abierto" }),
            o("Mantener la cuarentena", "Nadie sale, nadie entra. La peste no se mueve de aquí. La gente tampoco.", { xp: 3, moral: -1, cmarca: "pozohondo_cerrado" }),
            t("Quedaros una noche a cuidar", SAB, 13, "Cuidáis, laváis, consoláis. Al alba, Jimena os da la mano: «Pozohondo paga sus deudas».", { xp: 6, moral: 1, almaTodos: -2, cmarca: "pozohondo_cuidado" },
              "La peste os roza. Pero os quedasteis, y eso no se olvida.", { maxTodos: -1, xp: 3, cmarca: "pozohondo_cuidado" })] }],
      1: [
        { id: "pe_pipo1", sec: "pipo", si: "nino", en: "camino", fila: 2, titulo: "Pipo busca a su madre", pista: "Huellas de pies descalzos",
          texto: "El niño descalzo os ha seguido hasta la cripta. Se llama Pipo. «Mi madre se fue andando al norte. Si vais a buscarla, voy con vosotros.» Tiene seis años y una piedra en cada bolsillo.",
          opciones: [
            o("Llevarlo con vosotros", "Pipo os da una piedra a cada uno. «Para los malos.»", { xp: 3, cmarca: "pipo" }),
            o("Dejarlo en el convento de Santa Brígida", "Las monjas le dan sopa y zapatos. Pipo os mira irse sin llorar. Es peor que si llorara.", { xp: 2, cmarca: "pipo_convento" })] },
        { id: "pe_diarios", en: "camino", fila: 3, titulo: "Los diarios del Primer Enfermo", pista: "Una celda con olor a tinta vieja",
          texto: "En una celda, los diarios de Malakar cuando aún era médico. Trajo la peste del norte en un frasco, para estudiarla. El último diario termina: «Ahora me estudia ella a mí».",
          opciones: [
            t("Copiar sus fórmulas", INT, 13, "Entre páginas podridas, una fórmula para frenar la ceniza. Ysolde daría un brazo por ella.", { xp: 5, cmarca: "formula" }, "La tinta se deshace al tocarla.", { xp: 1 }),
            o("Quemar los diarios", "Mil años de saber. Mil años de peste. Arde todo igual.", { xp: 3, cmarca: "diarios_quemados" }),
            o("Llevároslos enteros", "Pesan como un muerto. Uno de ellos, de noche, susurra.", { xp: 3, maxTodos: -1, cmarca: ["formula", "diarios_susurran"] })] },
        { id: "pe_jimena2", sec: "jimena", si: "pozohondo_abierto|pozohondo_cerrado|pozohondo_cuidado", en: "camino", fila: 4, titulo: "Noticias de Pozohondo", pista: "Gente de Pozohondo en el camino",
          texto: "Jimena os alcanza con diez vecinos de Pozohondo armados con horcas y escobas. «Pozohondo paga sus deudas. ¿A quién hay que pegar?»",
          opciones: [
            o("Aceptar su milicia", "Porque os quedasteis a cuidarlos, ahora ellos os cuidan las espaldas.", { xp: 4, cmarca: "milicia_pozohondo" }),
            o("Mandarlos a casa a curarse", "«Ya pagasteis.» Jimena asiente y os deja una cesta de pan.", { xp: 3, moral: 1, comida: 2, cmarca: "jimena_amiga" })],
          variantes: [
            { si: "pozohondo_abierto", titulo: "Los sanos de Pozohondo",
              texto: "En el camino os cruzáis con los sanos de Pozohondo. Ya no están sanos: tosen gris y caminan al norte. Jimena va con ellos, pálida. «Hicimos lo que dijisteis.»",
              opciones: [
                t("Cuidarlos esta noche", SAB, 13, "Despertáis a una docena y los mandáis al convento. Jimena no os perdona, pero os da las gracias.", { xp: 5, moral: 1, cmarca: "jimena_perdona" }, "Solo despertáis a dos. Los demás siguen andando.", { xp: 2, cmarca: "jimena_rencor" }),
                o("Seguir vuestro camino", "No podéis salvar a todos. Jimena os mira hasta que dobláis la curva.", { moral: -1, cmarca: "jimena_rencor" })] },
            { si: "pozohondo_cerrado", titulo: "Carta de Pozohondo",
              texto: "Carta de Jimena: «La cuarentena aguanta. Hemos enterrado a treinta. Ni uno salió. Supongo que debo daros las gracias». Dentro, un mapa de los pozos que bendijo el abad.",
              opciones: [o("Estudiar el mapa", "Los pozos enfermos forman una línea recta hacia el norte. Y algo más: «{pista}»", { cpista: 1, xp: 4 })] }] }],
      2: [
        { id: "pe_gaceta", si: "ruta_escandalo", en: "camino", fila: 2, titulo: "La gaceta del Barón", pista: "El traqueteo de una imprenta",
          texto: "El Barón paga a Florindo, un gacetillero, para que publique milagros de su cura. Florindo tiene ojos de quien escribe por dinero y sueña con escribir por gloria.",
          opciones: [
            o("Pagarle más que el Barón (−10 po c/u)", "«La verdad sale cara, señores.» Publicará lo que digáis la noche de la fiesta.", { oro: -10, xp: 3, cmarca: "gaceta" }),
            t("Ofrecerle la exclusiva de su vida", CAR, 12, "«¡El fraude del siglo!» Se le iluminan los ojos. Escribirá gratis.", { xp: 5, cmarca: "gaceta" }, "«La gloria no paga el alquiler.» Se va.", { xp: 1 }),
            o("Robarle la imprenta", "Una imprenta no es discreta, pero convence mucho.", { xp: 3, moral: -1, cmarca: "gaceta" })] },
        { id: "pe_brindis", si: "ruta_escandalo", en: "medio", titulo: "El brindis",
          texto: "En la fiesta, el Barón alza una copa de su cura ante cien nobles. «¡Por la salud!» Un frasco roto a tiempo y se acabó el negocio. O se acabó vuestra vida.",
          opciones: [
            t("Romper un frasco ante todos", FUE, 12, "La «cura» se derrama roja y espesa sobre el mármol. Huele a sangre. Cien nobles dejan de sonreír.", { xp: 6, cmarca: "fraude_destapado" }, "El frasco no se rompe: rebota. Qué vergüenza.", { xp: 1 }),
            o("Repartir la gaceta", "Las hojas vuelan por el salón: «¡LA CURA ES SANGRE DE VAMPIRO!». Gritos, desmayos, algún vómito elegante.", { xp: 5, cmarca: "fraude_destapado" }, { si: "gaceta" }),
            o("Brindar y esperar", "Mejor no precipitarse. El Barón os guiña un ojo. Sabe quiénes sois.", { xp: 2, cmarca: "alarma" })] },
        { id: "pe_matias", si: "ruta_motin", en: "camino", fila: 2, titulo: "La puerta de atrás", pista: "Cientos de grises tras la muralla",
          texto: "Tras el castillo duermen cientos de grises entre los frascos vacíos que tiran los ricos. El Cojo Matías organiza a los que aún andan. «Dadnos un plan y os damos quinientas manos. Grises, pero manos.»",
          opciones: [
            t("Darles un plan", INT, 12, "Almacén, cocinas, sala de sangrías. Matías lo repite en voz alta y los grises asienten.", { xp: 5, cmarca: "motin_plan" }, "El plan es «entrar y ya». Matías suspira. Bastará.", { xp: 2, cmarca: "motin_caos" }),
            o("Pagarles pan (−6 po c/u)", "Comen por primera vez en días. Os seguirán a donde sea.", { oro: -6, xp: 3, moral: 1, cmarca: "motin_plan" }),
            o("Que la milicia de Pozohondo los guíe", "Jimena y los suyos se ponen al frente. Ya han hecho esto antes. Bueno, casi.", { xp: 4, cmarca: ["motin_plan", "motin_pozohondo"] }, { si: "milicia_pozohondo" })] },
        { id: "pe_almacen", si: "ruta_motin", en: "medio", titulo: "El almacén de la cura",
          texto: "Los grises toman el almacén: miles de frascos rojos. Matías quiere repartirlos: «Si cura a los ricos, nos curará a nosotros». Vosotros sabéis lo que hay dentro.",
          opciones: [
            o("Romperlos todos", "Los grises lloran de rabia viendo el remedio por el suelo. Luego, poco a poco, entienden.", { xp: 5, cmarca: "almacen_roto" }),
            t("Explicárselo a la gente", CAR, 13, "«Es sangre del Barón. Os haría suyos.» Matías escupe y rompe el primer frasco.", { xp: 6, moral: 1, cmarca: "almacen_roto" }, "No os creen. Algunos beben.", { xp: 2, cmarca: "grises_mordidos" }),
            o("Dejar que lo repartan", "Mañana tendrán menos tos y más sed. No es vuestro problema. ¿O sí?", { xp: 2, moral: -1, cmarca: "grises_mordidos" })] },
        { id: "pe_pipo2", sec: "pipo", si: "pipo|pipo_convento", en: "camino", fila: 4, titulo: "La madre de Pipo", pista: "Un grito de niño en la sala de sangrías",
          texto: "En la sala de sangrías, Pipo se os suelta de la mano: «¡Mamá!». Una mujer gris, atada a una silla, dona sangre. Si la soltáis ahora, el Barón sabrá que estáis aquí.",
          opciones: [
            t("Soltarla ahora", FUE, 12, "La sacáis por una ventana. Pipo abraza a su madre, gris y viva. Todo el castillo oye la alarma.", { xp: 5, moral: 1, cmarca: ["madre_libre", "alarma"] },
              "La soltáis, pero os ven.", { almaTodos: -2, cmarca: ["madre_libre", "alarma"] }),
            o("Prometerle a Pipo volver luego", "Pipo no lo entiende. Luego sí lo entiende, y es peor.", { xp: 2, cmarca: "pipo_espera" })],
          variantes: [{ si: "pipo_convento", texto: "Una monja de Santa Brígida os alcanza: Pipo se escapó del convento para buscar a su madre y lo han visto entrar en el castillo del Barón.",
            opciones: [
              t("Buscarlo", SAB, 13, "Lo encontráis bajo una mesa de la sala de sangrías, junto a su madre. Sacáis a los dos.", { xp: 5, cmarca: "madre_libre" }, "Lo encontráis a él. A ella, no.", { xp: 2, cmarca: ["pipo", "pipo_espera"] }),
              o("No hay tiempo", "No lo hay. Nunca lo hay.", { moral: -1, cmarca: "pipo_perdido" })] }] }],
      3: [
        { id: "pe_velo", en: "intro", titulo: "El campamento de la Hermandad",
          texto: "Al pie del Pico, la Hermandad del Último Aliento lleva sonámbulos en angarillas hasta la cueva del dragón. «Les damos paz», dice una novicia. Al veros, se tapa la cara con el velo.",
          variantes: [{ si: "novicios", texto: "Las novicias de la Hermandad os reconocen de la cripta: «¡Hermanos!». Os ofrecen velo, angarilla y sitio junto al fuego. Llevan sonámbulos hasta la cueva del dragón." }],
          opciones: [
            t("Liberar a los de las angarillas", FUE, 12, "Volcáis angarillas y las novicias huyen. Treinta sonámbulos duermen en la hierba, lejos del dragón.", { xp: 5, moral: 1, cmarca: "angarillas" }, "Os soplan ceniza. Tosiendo, liberáis a unos pocos.", { almaTodos: -2, xp: 2 }),
            t("Infiltrarse con velos", CAR, 13, "Cargáis una angarilla hasta la cueva. Ahora sabéis por dónde se entra sin despertar al dragón.", { xp: 5, cmarca: "entrada_velo" }, "Os delatan los zapatos.", { combate: "esqueleto" }),
            o("Dejarles hacer", "Quizá sí sea paz. Quizá. Seguís subiendo.", { xp: 1, cmarca: "velo_libre" })] },
        { id: "pe_aliento", si: "ysolde|formula|muestras", en: "camino", fila: 3, titulo: "Un frasco de aliento", pista: "Un frasco vacío con tapón de plata",
          texto: "Ysolde os tiende un frasco vacío. «Si consigo el aliento del dragón, haré una cura de verdad. Una que dure. Pero alguien tiene que meterse en la cueva con esto abierto.»",
          variantes: [{ si: "!ysolde", texto: "La fórmula de los diarios de Malakar lo dice claro: la peste se cura con el mismo aliento que la causa. Hace falta un frasco del aliento del dragón. Y valor. O inconsciencia." }],
          opciones: [
            t("Meterse con el frasco", SAB, 14, "Respiráis cuando él espira, os quedáis quietos cuando inspira. Frasco lleno. Pulmones, casi.", { xp: 6, cmarca: "aliento_muestra" }, "Llenáis el frasco. Y los pulmones también.", { maxTodos: -2, xp: 3, cmarca: "aliento_muestra" }),
            o("Negarse: demasiado peligroso", "Habrá otra cura. O no la habrá. Pero estaréis vivos para verlo.", { xp: 2 })] },
        { id: "pe_pipo3", sec: "pipo", si: "madre_libre|pipo_espera|pipo_perdido", en: "jefe", titulo: "La madre de Pipo",
          texto: "La madre de Pipo, aún gris, ha subido al Pico con su hijo. «Caminé hasta aquí dormida. Conozco la cueva por dentro. Seguidme.»",
          opciones: [o("Seguirla", "Porque la liberasteis en el castillo, sabéis por dónde atacar.", { xp: 5, cmarca: "atajo_madre" })],
          variantes: [
            { si: "pipo_espera", titulo: "Pipo, solo",
              texto: "Pipo os espera ante la cueva, solo. Su madre no salió del castillo. «Dijisteis luego.» No llora. Os da una piedra. «Para los malos.»",
              opciones: [o("Coger la piedra", "Pesa muchísimo para ser tan pequeña.", { xp: 2, cmarca: "piedra_pipo" })] },
            { si: "pipo_perdido", titulo: "Un niño entre los dormidos",
              texto: "Entre los sonámbulos del Pico, un niño descalzo camina dormido hacia la cueva. Es Pipo. Os mira sin veros.",
              opciones: [t("Despertarlo", CAR, 14, "Abre los ojos. «Os conozco.» Lo sacáis de allí en brazos.", { xp: 6, cmarca: "pipo_rescatado" }, "Sigue andando hacia la cueva.", { xp: 1, moral: -1 })] }] }],
      4: [
        { id: "pe_abismo", en: "intro", titulo: "Los pulmones del vacío",
          texto: "El aire del Abismo os entra por la nariz y sale con el nombre de alguien. A veces el vuestro. A veces, el de alguien que dejasteis atrás.",
          variantes: [{ si: "pozohondo_cerrado", texto: "El aire del Abismo os entra por la nariz y sale con nombres: Jimena, y los treinta de Pozohondo que murieron tras la cuarentena. Uno a uno." }],
          opciones: [
            t("Respirar por ellos", SAB, 13, "Respiráis hondo por los que ya no pueden. El vacío se atraganta.", { xp: 6, cmarca: "respiro" }, "Os mareáis de nombres.", { almaTodos: -3 }),
            o("Taparse la nariz", "Funciona a medias. Como casi todo aquí abajo.", { xp: 2 })] }]
    },
    rumbos: {
      2: { titulo: "Cómo tumbar al Barón", marcas: ["ruta_escandalo", "ruta_motin"],
        texto: "El castillo del Barón tiene dos puertas: la de los ricos, con lacayos y cola, y la de los pobres, donde se tiran los frascos vacíos. Podéis destapar el fraude ante los nobles… o abrir los almacenes a los apestados.",
        opciones: [
          o("Destapar el fraude en la fiesta", "Os conseguís ropa elegante y cara de pocos escrúpulos.", { xp: 2, cmarca: "ruta_escandalo" }),
          o("Encabezar el motín de los grises", "Bajáis a la puerta de atrás. Huele a ceniza y a rabia.", { xp: 2, cmarca: "ruta_motin" })] } },
    jefes: {
      2: [
        { si: "ruta_motin", nombre: "Varkhul, asediado por los grises", texto: "Los grises golpean las puertas del salón con quinientas manos. Varkhul se limpia los labios: «Mis clientes… qué ingratos».",
          victoria: "El Barón cae. Los grises entran al salón, se sientan en sus sillas doradas y, por primera vez en meses, descansan." },
        { si: ["ruta_escandalo", "fraude_destapado"], nombre: "Varkhul, el Barón arruinado", texto: "Sin clientes, sin crédito y sin dignidad, el Barón os espera solo en su salón vacío. «Me habéis arruinado. Os cobraré la deuda en sangre.»",
          victoria: "El Barón cae entre sillas vacías. Mañana, la gaceta de Florindo contará la historia. Con alguna exageración." }]
    },
    ayudas: [
      { si: "pozohondo_perdido", acto: 0, efecto: "cura", valor: 6, texto: "Los de Pozohondo caminan dormidos hacia el trol y le dan su aliento." },
      { si: "formula", acto: 1, efecto: "debilita", valor: 2, texto: "Con su propia fórmula, frenáis la ceniza que cubre al liche." },
      { si: "milicia_pozohondo", acto: 1, efecto: "dano", valor: 8, texto: "¡La milicia de Pozohondo carga con horcas y escobas!" },
      { si: "motin_plan", acto: 2, efecto: "dano", valor: 10, texto: "Los grises de Matías entran por todas las puertas a la vez." },
      { si: "motin_caos", acto: 2, efecto: "dano", valor: 5, texto: "Los grises entran a lo loco. Algo de daño hacen." },
      { si: "almacen_roto", acto: 2, efecto: "debilita", valor: 3, texto: "Sin su almacén, el Barón no tiene a quién morder." },
      { si: "grises_mordidos", acto: 2, efecto: "fuerte", valor: 2, texto: "Los que bebieron la cura defienden a su nuevo amo." },
      { si: "fraude_destapado", acto: 2, efecto: "debilita", valor: 3, texto: "Sin aplausos ni clientes, el Barón pelea sin ganas." },
      { si: "alarma", acto: 2, efecto: "fuerte", valor: 1, texto: "La alarma despertó a la guardia del Barón." },
      { si: "angarillas", acto: 3, efecto: "debilita", valor: 2, texto: "Sin los sonámbulos que le traía la Hermandad, el dragón respira peor." },
      { si: "entrada_velo", acto: 3, efecto: "aturde", valor: 1, texto: "Entráis por donde entran las novicias: el dragón no os oye llegar." },
      { si: "atajo_madre", acto: 3, efecto: "aturde", valor: 1, texto: "La madre de Pipo os guía por dentro de la cueva." },
      { si: "piedra_pipo", acto: 3, efecto: "dano", valor: 5, texto: "La piedra de Pipo da al dragón en un ojo. Era para los malos." },
      { si: "jimena_amiga|milicia_pozohondo", acto: 3, efecto: "dano", valor: 6, texto: "Pozohondo os manda refuerzos con antorchas." },
      { si: "respiro", acto: 4, efecto: "debilita", valor: 3, texto: "El Ojo se atraganta con los nombres que respirasteis." }],
    precios: [
      { si: "pozohondo_cuidado", mult: 0.85 },
      { si: "pozohondo_cerrado", mult: 1.1 },
      { si: "fraude_destapado", mult: 0.9 }],
    finalOpciones: [
      { txt: "La cura del aliento del dragón", final: "peste_aliento", si: ["aliento_muestra", "!t0|acierto"] },
      { txt: "Que los grises repartan la cura entre los suyos", final: "peste_pueblo", si: ["ruta_motin", "almacen_roto"] },
      { txt: "Entregar Valdren al sueño de la Hermandad", final: "peste_velo", si: "velo_libre|novicios" }],
    finales: {
      peste_aliento: { titulo: "El aliento que cura", texto: [
        "Con el aliento del dragón, la cura funciona: los grises recuperan el color y, además, nunca más vuelven a enfermar de peste. Ni de catarro, curiosamente.",
        "Ysolde, o quien firmara la fórmula, gana todos los premios del reino. Vosotros os quedáis con la tos. Merece la pena. Casi."] },
      peste_pueblo: { titulo: "La cura del pueblo", texto: [
        "Los grises del motín reparten la cura casa por casa, gratis, empezando por los pobres. Los ricos hacen cola al final. Les sienta fatal y les viene muy bien.",
        "El Cojo Matías preside ahora el Hospital de Valdren. Cojea más que nunca. Dice que es de tanto correr."] },
      peste_velo: { titulo: "El último aliento", texto: [
        "Dejáis que la Hermandad cante su nana sobre Valdren. Los enfermos dejan de toser. Los sanos, de despertar.",
        "Es un reino muy tranquilo. Nadie sufre, nadie discute, nadie respira demasiado. Madre Velo os da las gracias cada noche, en sueños."] } },
    codas: [
      { si: "pozohondo_cuidado", texto: "En Pozohondo hay una placa en la fuente nueva: «Aquí se quedaron cuando no tenían por qué». Debajo, vuestros nombres, algo torcidos." },
      { si: "pozohondo_cerrado", texto: "Jimena sigue siendo alcaldesa de Pozohondo. No sonríe nunca. Dice que la cuarentena salvó a la comarca, y probablemente tenga razón." },
      { si: "jimena_rencor", texto: "Jimena no volvió a Pozohondo. Dicen que cuida enfermos en el sur y que nunca pronuncia vuestros nombres." },
      { si: "madre_libre", texto: "Pipo y su madre abrieron una panadería en Villabruma. El pan sale un poco gris. Está buenísimo." },
      { si: "pipo_espera", texto: "Pipo creció sin su madre. Se hizo soldado. Lleva siempre una piedra en el bolsillo, «para los malos», y os saluda con frialdad." },
      { si: "fraude_destapado", texto: "Florindo, el gacetillero, ganó fama y fortuna con el escándalo del Barón. Ahora escribe por gloria. Y por dinero. Y por gloria." }],
    cronica: {
      senal: "Abristeis el ataúd de Berta, que señaló al norte.", vacio: "Encontrasteis vacío el ataúd de Berta.", fuego: "Quemasteis el ataúd de Berta sin abrirlo.",
      ysolde: "Ysolde Picocuervo, la médica de la máscara, viajó con vosotros.",
      agua_analizada: "Analizasteis el agua envenenada de Pozohondo.", pozo_cegado: "Cegasteis el pozo de Pozohondo.", pozo_abierto: "Dejasteis abierto el pozo de Pozohondo.",
      pozohondo_perdido: "Pasasteis de largo por Pozohondo, y el pueblo entero acabó en la fila del norte.",
      pozohondo_abierto: "Abristeis la cuarentena de Pozohondo para que huyeran los sanos.",
      pozohondo_cerrado: "Mantuvisteis la cuarentena de Pozohondo: murieron treinta, pero no salió la peste.",
      pozohondo_cuidado: "Os quedasteis una noche a cuidar a los enfermos de Pozohondo.",
      milicia_pozohondo: "La milicia de Pozohondo luchó a vuestro lado, en pago por aquella noche.",
      jimena_rencor: "Jimena nunca os perdonó lo de Pozohondo.",
      nino: "Despertasteis al niño descalzo de la fila del norte.", pipo: "Llevasteis a Pipo con vosotros a buscar a su madre.", pipo_convento: "Dejasteis a Pipo en el convento de Santa Brígida.",
      madre_libre: "Liberasteis a la madre de Pipo en la sala de sangrías, aunque saltó la alarma.",
      pipo_espera: "Le prometisteis a Pipo volver a por su madre «luego». No volvisteis.", pipo_perdido: "No hubo tiempo de buscar a Pipo en el castillo.",
      formula: "Os llevasteis las fórmulas del Primer Enfermo.", diarios_quemados: "Quemasteis los diarios del Primer Enfermo.",
      muestras: "Ayudasteis a Ysolde a reunir muestras de ceniza.", remedio: "El remedio de Ysolde convirtió en barro el lecho de Malakar.",
      ruta_escandalo: "Fuisteis a destapar el fraude del Barón ante los nobles.", ruta_motin: "Encabezasteis el motín de los grises contra el Barón.",
      fraude_destapado: "Destapasteis ante cien nobles que la cura del Barón era sangre de vampiro.",
      almacen_roto: "Rompisteis los frascos de la falsa cura antes de que los bebieran los pobres.", grises_mordidos: "Dejasteis que los grises bebieran la sangre del Barón.",
      mordidos: "Probasteis la cura del Barón, y os supo a sed.",
      angarillas: "Volcasteis las angarillas de la Hermandad y salvasteis a treinta sonámbulos.", velo_libre: "Dejasteis que la Hermandad llevara a los sonámbulos hasta el dragón.",
      aliento_muestra: "Os metisteis en la cueva del dragón a llenar un frasco con su aliento.",
      salvados: "Sacasteis a los dormidos de la cueva del dragón antes de pelear.", curado: "El remedio de Ysolde dejó al dragón tosiendo.",
      respiro: "En el Abismo, respirasteis por los que ya no podían."
    }
  });
})();
