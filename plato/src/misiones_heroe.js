/* Dados y Mazmorras · misiones personales de cada héroe.
   Cada clase tiene una historia propia en tres pasos (uno por acto: I, II y III). Los pasos salen como escenas
   en el camino (pueblo.js los programa desde elegirNodo de juego.js) y al terminar el tercero el héroe gana un
   poder único: una habilidad nueva (formato de DATOS.HABILIDADES) o una pasiva (formato de los talentos).
   Lo que se elige en el paso II decide qué poder se ofrece; en el paso III se puede aceptar o renunciar a él
   para que lo disfrute todo el grupo (una bendición).

   Estado (JSON plano en S, lo lleva el anfitrión): p.mision = { paso: 0..3, ruta: ["a"|"b", ...], vistos: [acto...], poder: "a"|"b"|"renuncia" }.
   Efecto nuevo en fx: mh = { i, paso, v } (avanza la misión del héroe i). */
const MISIONES_HEROE = (() => {
  "use strict";
  const D = DATOS;
  const INT = "raz", FUE = "ani", CAR = "elo", SAB = "tem";
  const o = (txt, t, fx, x) => Object.assign({ txt, stat: null, ok: { t, fx: fx || {} } }, x || {});
  const t = (txt, stat, cd, okT, okFx, koT, koFx, x) => Object.assign({ txt, stat, cd, ok: { t: okT, fx: okFx || {} }, ko: { t: koT, fx: koFx || {} } }, x || {});
  const copia = x => JSON.parse(JSON.stringify(x));
  const azar = a => a[Math.floor(Math.random() * a.length)];

  /* En qué tramo del mapa sale el paso de cada héroe (evita el 3, donde va la historia del acto, y el 6, la hoguera). */
  const FILAS = [2, 4, 5, 1];

  /* Poderes: «a» es una habilidad nueva y «b» una pasiva. Las habilidades se registran en DATOS.HABILIDADES. */
  const M = {
    guerrero: {
      titulo: "El acero del linaje", pnj: "herrero",
      pasos: [
        { titulo: "Un escudo en el barro", texto: "Junto al camino, medio enterrado, asoma un escudo con un lobo pintado. {nombre} lo reconoce al instante: es el emblema de su familia, el que su madre llevó a la guerra de la que nunca volvió. Unas huellas recientes se alejan hacia la espesura.",
          opciones: [
            t("Seguir las huellas", SAB, 12, "Las huellas llevan a un campamento de saqueadores abandonado. Entre la basura, una nota con el sello de un tal capitán Morn: «La espada del lobo, para mi colección».", { xp: 4, oro: 8 }, "Las huellas se pierden en un arroyo. Al menos el escudo, limpio, vuelve a brillar.", { xp: 2 }),
            o("Limpiar el escudo y cargar con él", "{nombre} frota el barro hasta que el lobo vuelve a enseñar los dientes. Pesa menos de lo que recordaba.", { alma: 6, xp: 2 })] },
        { titulo: "El capitán Morn", texto: "En un cruce de caminos acampa una compañía de mercenarios. Su capitán, Morn, luce al cinto una espada con un lobo en la empuñadura. Dice que la ganó a los dados. Miente, y lo sabe todo el campamento.",
          opciones: [
            o("Retarle a un duelo de honor", "Morn se ríe y silba. De su carro sale algo que no es un mercenario. «Gánatela, si puedes».", { combate: "@", xp: 3 }, { v: "a", etiqueta: "Camino del honor" }),
            t("Llevársela mientras duerme la mona", FUE, 12, "Morn ronca abrazado a una jarra. La espada sale de la vaina sin un ruido.", { xp: 4 }, "Morn abre un ojo… y vuelve a cerrarlo. Sus hombres sí os han visto: os cuesta unos golpes salir de allí, pero con la espada.", { xp: 2, almaTodos: -3 }, { v: "b", etiqueta: "Camino del superviviente" })] },
        { titulo: "La voz del lobo",
          a: { texto: "Esa noche, la espada del lobo pesa como un juramento. En sueños, la madre de {nombre} le habla junto a un fuego que no quema: «El acero no es nada sin la promesa que lo empuña. ¿La harás tuya?».", txt: "Pronunciar el juramento del lobo", stat: FUE },
          b: { texto: "Una espada robada pesa distinto. En el filo, {nombre} ve reflejado el lobo… y una manera de pelear que no busca la gloria, sino volver a casa con todos vivos.", txt: "Aprender a pelear para volver a casa", stat: SAB },
          renuncia: "Clavar la espada ante un altar del camino y pedir por todos" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_juramento", hab: { nombre: "Juramento de acero", efecto: "dano", tipo: "fisica", stat: "ani", dado: [3, 8], tirada: true, aplica: ["paralisis", 1, 0.5], usos: 2, desc: "Un tajo con el peso de todo un linaje. Puede paralizar." } },
        b: { tipo: "pas", nombre: "Escudo del lobo", desc: "+2 CA y recibes 1 de daño menos por golpe.", pas: { ca: 2, reduccion: 1 } } } },

    barbaro: {
      titulo: "El tótem de la tundra", pnj: "forastero",
      pasos: [
        { titulo: "El cuervo blanco", texto: "Un cuervo blanco se posa en el hombro de {nombre} y grazna tres veces. En las tundras del norte eso solo significa una cosa: el espíritu del clan está llamando. Y el clan lleva años sin saber de su hijo pródigo.",
          opciones: [
            t("Seguir al cuervo", SAB, 12, "El cuervo os guía hasta un claro con un tótem tallado. Bajo él, una ofrenda olvidada.", { xp: 4, pocion: 1 }, "El cuervo vuela demasiado rápido. Solo os deja una pluma.", { xp: 2 }),
            o("Gritar el nombre del clan", "El grito retumba en todo el valle. Algo responde, muy lejos. {nombre} sonríe por primera vez en días.", { alma: 6, xp: 2 })] },
        { titulo: "La prueba del oso", texto: "El cuervo vuelve. Esta vez os lleva ante una cueva marcada con las garras del Gran Oso. La costumbre manda entrar sin armas. El sentido común, no.",
          opciones: [
            o("Entrar como manda la costumbre", "Dentro no hay un oso. Hay algo peor, y está despierto.", { combate: "@", xp: 3 }, { v: "a", etiqueta: "Camino de la furia" }),
            t("Hacer salir a la bestia con humo", INT, 12, "La bestia sale tosiendo y huye monte abajo. En la cueva, el colmillo del Gran Oso espera.", { xp: 4 }, "El humo os ciega a vosotros también, pero al final el colmillo es vuestro.", { xp: 2, almaTodos: -2 }, { v: "b", etiqueta: "Camino del aguante" })] },
        { titulo: "El tótem despierta",
          a: { texto: "El colmillo arde en la mano de {nombre}. El espíritu del Gran Oso habla con la voz de todos sus antepasados: «Tu rabia es un fuego. Aprende a soltarlo de golpe y no quedará nada en pie».", txt: "Dejar que la furia del tótem entre", stat: FUE },
          b: { texto: "El colmillo late como un segundo corazón. El espíritu del Gran Oso gruñe: «Los osos no ganan por pegar más fuerte, sino por no caer nunca. Aguanta, cachorro».", txt: "Abrazar la piel del oso", stat: SAB },
          renuncia: "Enterrar el colmillo y pedir al tótem que proteja a todos" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_totem", hab: { nombre: "Furia del tótem", efecto: "dano", tipo: "fisica", stat: "ani", dado: [2, 10], rabia: true, area: true, aplica: ["sangrado", 2, 0.6], usos: 1, desc: "Un zarpazo de espíritu que alcanza a todos. Cuanto más herido estás, más duele." } },
        b: { tipo: "pas", nombre: "Sangre del oso", desc: "+8 PG máximos y te curas 3 PG al abatir a un enemigo.", pas: { alma: 8, vampiro: 3 } } } },

    picaro: {
      titulo: "La deuda con las Sombras", pnj: "forastero",
      pasos: [
        { titulo: "Una moneda marcada", texto: "En el bolsillo de {nombre} aparece una moneda que no estaba ahí: lleva grabado un ojo cerrado. El Gremio de las Sombras nunca olvida una deuda, y {nombre} dejó una pendiente hace años.",
          opciones: [
            t("Averiguar quién la ha puesto ahí", INT, 12, "Un niño de recados lo confiesa por dos cobres: «Os esperan en las ruinas, más adelante».", { xp: 4, oro: 6 }, "Nadie ha visto nada. Típico del Gremio.", { xp: 2 }),
            o("Tirarla al río", "La moneda se hunde. A la mañana siguiente vuelve a estar en el bolsillo. Hay un pastelito al lado.", { alma: 4, xp: 2 })] },
        { titulo: "El encargo del Gremio", texto: "Una figura encapuchada os corta el paso: «La deuda se paga con un trabajo. Hay un cofre que custodia algo muy feo. Lo quiero entero». También deja caer, de pasada, que el Gremio podría olvidarse de todo… si {nombre} desaparece para siempre.",
          opciones: [
            o("Hacer el trabajo, a lo grande", "El cofre está donde dijo. Lo que lo custodia, también.", { combate: "@", xp: 3, oro: 10 }, { v: "a", etiqueta: "Camino del filo" }),
            t("Fingir la propia muerte", CAR, 12, "Una capa ensangrentada, un llanto bien ensayado y una tumba falsa. El Gremio se lo traga.", { xp: 4 }, "El encapuchado no se lo cree del todo, pero se lleva vuestras monedas como pago.", { xp: 2, oro: -5 }, { v: "b", etiqueta: "Camino de la sombra" })] },
        { titulo: "Lo que enseña el Gremio",
          a: { texto: "El encapuchado cumple su palabra: la deuda está saldada. Antes de irse, enseña a {nombre} el truco más viejo del Gremio: «No es una cuchillada. Son mil, y todas a la vez».", txt: "Aprender los Mil Puñales", stat: FUE },
          b: { texto: "Para el mundo, {nombre} está muerto. Y los muertos se mueven sin que nadie los mire. Un viejo maestro de las Sombras le ofrece enseñarle a vivir así para siempre.", txt: "Convertirse en una sombra", stat: CAR },
          renuncia: "Repartir lo ganado con el grupo y cerrar la cuenta" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_punales", hab: { nombre: "Mil puñales", efecto: "dano", tipo: "fisica", stat: "ani", dado: [1, 6], golpes: 4, tirada: true, critico: 18, aplica: ["sangrado", 2, 0.5], usos: 1, desc: "Cuatro cuchilladas con tirada; crítico con 18 o más." } },
        b: { tipo: "pas", nombre: "Sombra del Gremio", desc: "15 % de esquivar, +2 iniciativa y +4 po para todos tras cada victoria.", pas: { esquivar: 0.15, ini: 2, oro: 4 } } } },

    explorador: {
      titulo: "La cierva blanca", pnj: "driada",
      pasos: [
        { titulo: "Un rastro imposible", texto: "{nombre} se agacha junto al sendero: huellas de cierva, pero brillan como escarcha a mediodía. Dicen en las fronteras que la Cierva Blanca solo se deja ver por quien va a cambiar el mundo… o a perderlo.",
          opciones: [
            t("Rastrearla en silencio", SAB, 13, "La veis un instante entre los árboles. Os mira. Luego, nada. Donde estaba crecen hierbas de curar.", { xp: 4, pocion: 1 }, "El rastro se esfuma en una roca. Ha jugado con vosotros.", { xp: 2 }),
            o("Dejarle una ofrenda de sal", "A la mañana siguiente la sal ha desaparecido y hay una flor blanca en su lugar.", { alma: 5, xp: 2 })] },
        { titulo: "Cazadores furtivos", texto: "Unos cazadores furtivos tienen acorralada a la Cierva Blanca en un barranco. Han soltado algo para cansarla. {nombre} tiene una flecha en la cuerda y muy poco tiempo.",
          opciones: [
            o("Disparar a lo que la acosa", "La flecha silba. Lo que perseguía a la cierva se vuelve hacia vosotros.", { combate: "@", xp: 3 }, { v: "a", etiqueta: "Camino del cazador" }),
            t("Abrirle un paso para que escape", FUE, 12, "Movéis un tronco y la cierva salta por el hueco. Al pasar junto a {nombre} se detiene un latido.", { xp: 4, moral: 1 }, "El tronco cede tarde y os lleváis algún arañazo, pero la cierva escapa.", { xp: 2, almaTodos: -2, moral: 1 }, { v: "b", etiqueta: "Camino del guardián" })] },
        { titulo: "El regalo de la cierva",
          a: { texto: "La Cierva Blanca aparece al alba, en lo alto de una peña. A sus pies hay una flecha de madera pálida que nadie ha tallado. «Que no falle nunca quien protege lo salvaje», parece decir.", txt: "Tomar la flecha del alba", stat: FUE },
          b: { texto: "La Cierva Blanca camina hasta {nombre} y le toca la frente con el hocico. De pronto el bosque entero suena distinto: cada rama, cada respiración, cada peligro.", txt: "Aceptar el vínculo salvaje", stat: SAB },
          renuncia: "Pedirle a la cierva que bendiga al grupo entero" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_alba", hab: { nombre: "Flecha del alba", efecto: "dano", tipo: "fisica", stat: "ani", dado: [3, 8], tirada: true, critico: 17, ejecuta: 0.35, usos: 2, desc: "Crítico con 17 o más y doble daño a enemigos por debajo del 35 %." } },
        b: { tipo: "pas", nombre: "Vínculo salvaje", desc: "Recuperas 2 PG cada ronda, +2 iniciativa y +1 al daño físico.", pas: { regen: 2, ini: 2, dano: { fisica: 1 } } } } },

    mago: {
      titulo: "El grimorio perdido", pnj: "gnomo",
      pasos: [
        { titulo: "Una página que arde", texto: "Una página arrancada vuela con el viento y se pega a la cara de {nombre}. La letra es la de su viejo maestro, desaparecido hace diez años junto a su grimorio. La tinta todavía está húmeda.",
          opciones: [
            t("Descifrar la página", INT, 13, "Es un mapa en clave: el grimorio sigue en algún lugar del camino. Y la página enseña de paso un truco útil.", { xp: 4, pm: 4 }, "Las letras se mueven si las miras mucho. Solo sacáis dolor de cabeza.", { xp: 2 }),
            o("Guardarla junto al corazón", "La página está tibia. Por la noche, {nombre} sueña con su maestro riéndose de algo.", { alma: 4, xp: 2 })] },
        { titulo: "El ladrón de libros", texto: "El grimorio aparece en manos de un gnomo nervioso que jura haberlo comprado «muy legalmente». Pero el libro está encadenado, y algo dentro de él quiere salir.",
          opciones: [
            o("Romper el sello y enfrentarse a lo que haya", "El sello estalla. Lo que el maestro encerró en el libro no está contento.", { combate: "@", xp: 3 }, { v: "a", etiqueta: "Camino del poder" }),
            t("Estudiar el sello antes de abrirlo", INT, 13, "Con paciencia, el sello se desata solo. El gnomo, impresionado, os regala una poción.", { xp: 4, pocion: 1 }, "El sello se resiste y os da un buen calambrazo, pero acaba cediendo.", { xp: 2, almaTodos: -2 }, { v: "b", etiqueta: "Camino del saber" })] },
        { titulo: "La última lección",
          a: { texto: "En la última página, el maestro dejó escrita una sola palabra. Pronunciarla cuesta, y no se puede pronunciar dos veces seguidas. «Úsala solo cuando todo lo demás haya fallado», reza la nota.", txt: "Aprender la Palabra de Poder", stat: INT },
          b: { texto: "El grimorio no tiene conjuros: tiene preguntas. Leerlas cambia la forma en que {nombre} piensa la magia. Ya no la gasta: la deja fluir.", txt: "Abrir la mente al grimorio", stat: SAB },
          renuncia: "Leer el grimorio en voz alta para el grupo" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_palabra", hab: { nombre: "Palabra de poder", efecto: "dano", tipo: "arcana", stat: "raz", dado: [3, 10], aplica: ["paralisis", 1, 0.8], usos: 1, desc: "Una palabra que no se puede oír dos veces. Daño seguro y casi siempre paraliza." } },
        b: { tipo: "pas", nombre: "Mente del archimago", desc: "+5 PM máximos, recuperas 1 PM por ronda y +1 al daño mágico.", pas: { pm: 5, meditar: 1, dano: { arcana: 1 } } } } },

    brujo: {
      titulo: "La letra pequeña", pnj: "planar",
      pasos: [
        { titulo: "Una visita en sueños", texto: "Esta noche {nombre} sueña con una sala sin paredes y una voz muy educada: «Te escribo por la cláusula catorce de nuestro acuerdo. Ha vencido. Pásate a hablarlo». Al despertar, tiene tinta negra en los dedos.",
          opciones: [
            t("Releer el pacto de memoria", INT, 13, "La cláusula catorce existe, y tiene un resquicio. Saberlo da cierta tranquilidad.", { xp: 4, pm: 4 }, "La letra pequeña es, de verdad, muy pequeña.", { xp: 2 }),
            o("Contárselo al grupo", "Lo escucháis en silencio junto al fuego. Nadie se va a ningún sitio. Eso también cuenta.", { alma: 5, xp: 2 })] },
        { titulo: "El cobrador", texto: "Un emisario del Príncipe sin Nombre os espera sentado en una piedra, con un libro de cuentas. «La deuda puede renegociarse… con sangre ajena. O puede romperse, si sois capaces de echarme de este mundo».",
          opciones: [
            t("Renegociar el pacto", CAR, 13, "Os pasáis la noche discutiendo cláusulas. El emisario acaba admirado y firma.", { xp: 4 }, "El emisario firma, pero se cobra una comisión en carne.", { xp: 2, almaTodos: -3 }, { v: "a", etiqueta: "Camino del pacto" }),
            o("Romper el pacto a golpes", "El emisario cierra el libro. «Qué poco profesional». Algo sale de entre sus páginas.", { combate: "@", xp: 3, moral: 1 }, { v: "b", etiqueta: "Camino del alma libre" })] },
        { titulo: "La cláusula final",
          a: { texto: "El contrato nuevo arde en las manos de {nombre}. Ahora el Príncipe paga en poder lo que cobre en sangre… siempre que la sangre sea del enemigo.", txt: "Firmar la Cláusula de sangre", stat: CAR },
          b: { texto: "Por primera vez en años, {nombre} no oye una voz en la nuca. Lo que queda dentro es solo suyo, y es más fuerte de lo que pensaba.", txt: "Sentir el alma libre", stat: SAB },
          renuncia: "Ofrecer lo ganado a todo el grupo" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_clausula", hab: { nombre: "Cláusula de sangre", efecto: "dano", tipo: "arcana", stat: "elo", dado: [3, 8], tirada: true, drena: true, maldice: true, usos: 2, desc: "Te curas la mitad del daño y el enemigo queda maldito (+2 daño recibido)." } },
        b: { tipo: "pas", nombre: "Alma libre", desc: "+6 PG máximos, crítico con 19 o 20 y defensas más fáciles.", pas: { alma: 6, critico: 1, defensa: 1.2 } } } },

    clerigo: {
      titulo: "La reliquia de Solara", pnj: "fantasma",
      pasos: [
        { titulo: "Una luz en las ruinas", texto: "Al anochecer, {nombre} ve una luz dorada entre unas ruinas: un santuario de Solara saqueado hace mucho. En el suelo, el hueco donde estuvo la Lágrima del Alba, la reliquia que la orden lleva siglos buscando.",
          opciones: [
            t("Rezar donde estuvo la reliquia", SAB, 12, "Solara contesta con una visión: la Lágrima viaja hacia el este, en manos de alguien que no sabe lo que lleva.", { xp: 4, bendicion: 1 }, "Solo silencio. Pero un silencio cálido.", { xp: 2 }),
            o("Limpiar el santuario", "Cuando acabáis, el sol entra por la ventana rota justo sobre el altar.", { almaTodos: 3, xp: 2 })] },
        { titulo: "La Lágrima del Alba", texto: "La reliquia la lleva colgada al cuello una curandera de aldea que la usa para bajar fiebres. Funciona. Los niños del pueblo ya no se mueren. Pero la orden de {nombre} la reclama, y algo oscuro también la ha olido.",
          opciones: [
            o("Llevarse la reliquia a la orden", "La curandera llora pero no se resiste. Lo que la seguía a ella ahora os sigue a vosotros.", { combate: "@", xp: 3 }, { v: "a", etiqueta: "Camino de la orden" }),
            t("Dejársela y enseñarle a usarla", SAB, 12, "La curandera aprende rápido. Antes de iros, os prepara un ungüento con la luz de la Lágrima.", { xp: 4, pocion: 1, moral: 1 }, "Cuesta, pero lo entiende. Los niños os despiden en la puerta.", { xp: 2, moral: 1 }, { v: "b", etiqueta: "Camino de la gente" })] },
        { titulo: "El alba responde",
          a: { texto: "La Lágrima del Alba brilla en las manos de {nombre}. Solara no habla con palabras: habla con un amanecer que dura un instante y lo cura todo a su paso.", txt: "Invocar el Alba de Solara", stat: SAB },
          b: { texto: "La reliquia se quedó en la aldea, pero algo de su luz se vino con {nombre}. Ahora la siente dentro, como una brasa que no se apaga.", txt: "Avivar la llama interior", stat: SAB },
          renuncia: "Pedir a Solara que bendiga al grupo en lugar de a ti" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_alba_solara", hab: { nombre: "Alba de Solara", efecto: "cura", a: "grupo", stat: "tem", dado: [2, 6], regen: 3, limpia: true, usos: 1, desc: "Cura a todo el grupo, levanta a los caídos y quita venenos, quemaduras y maldiciones." } },
        b: { tipo: "pas", nombre: "Llama interior", desc: "+2 a todas tus curas y +2 al daño sagrado.", pas: { cura: 2, dano: { sagrada: 2 } } } } },

    bardo: {
      titulo: "La canción inacabada", pnj: "tabernero",
      pasos: [
        { titulo: "Una melodía robada", texto: "En una taberna de paso, un juglar canta una canción que {nombre} compuso hace años y nunca terminó. La canta mal. Y encima la cobra.",
          opciones: [
            t("Subirse a la mesa y cantarla bien", CAR, 12, "La taberna entera acaba coreando. El juglar, rojo, os paga la cena.", { xp: 4, oro: 8 }, "Os sale un gallo épico. Al menos os invitan a algo por las risas.", { xp: 2, comida: 2 }),
            o("Preguntarle dónde la aprendió", "«Me la enseñó un fantasma, en un puente», dice el juglar. Lo dice muy en serio.", { alma: 4, xp: 2 })] },
        { titulo: "El último verso", texto: "Al otro lado de un puente viejo, el fantasma de una cantante espera sentada. «La empezaste tú, pero el final es mío», dice. «Gánatelo… o cántalo conmigo».",
          opciones: [
            o("Ganarse el verso a pulso", "El fantasma sonríe y señala detrás de vosotros. «Primero, el público difícil».", { combate: "@", xp: 3 }, { v: "a", etiqueta: "Camino del escenario" }),
            t("Cantar a dúo con el fantasma", CAR, 13, "Las voces se cruzan y el puente entero vibra. El fantasma llora de alegría, si es que los fantasmas lloran.", { xp: 4, pm: 4 }, "Os perdéis a mitad, pero el fantasma os guía de vuelta al tono.", { xp: 2 }, { v: "b", etiqueta: "Camino de la musa" })] },
        { titulo: "La canción terminada",
          a: { texto: "{nombre} ya tiene el último verso. Es tan fuerte que, si se canta a pleno pulmón, hace temblar las piedras… y a quien esté delante.", txt: "Estrenar la Coda final", stat: CAR },
          b: { texto: "Con la canción terminada, {nombre} entiende por fin lo que el fantasma quería enseñarle: la música no se toca, se respira. Y ahora respira mejor que nunca.", txt: "Dejar que la musa se quede", stat: CAR },
          renuncia: "Regalarle la canción al grupo como himno" } ],
      poderes: {
        a: { tipo: "hab", id: "mh_coda", hab: { nombre: "Coda final", efecto: "dano", tipo: "arcana", stat: "elo", dado: [4, 6], area: true, aplica: ["paralisis", 1, 0.5], usos: 1, desc: "El último verso, a pleno pulmón: daño seguro a todos los enemigos y puede paralizarlos." } },
        b: { tipo: "pas", nombre: "Musa propia", desc: "+2 iniciativa, racha máxima +1 y minijuegos más fáciles.", pas: { ini: 2, racha: 1, ataqueMini: 1.2, defensa: 1.2 } } } }
  };

  /* Las habilidades nuevas entran en el catálogo antes de que juego.js lo lea. */
  for (const k of Object.keys(M)) { const P = M[k].poderes.a; if (P && P.tipo === "hab" && D.HABILIDADES && !D.HABILIDADES[P.id]) D.HABILIDADES[P.id] = Object.assign({ unica: true }, P.hab); }

  let A = null;
  function conectar(api) { A = api; }

  const estado = p => { if (!p.mision) p.mision = { paso: 0, ruta: [], vistos: [] }; return p.mision; };
  const rellenar = (s, p) => String(s || "").replace(/\{nombre\}/g, p.nombre);
  /* Un enemigo del acto para los pasos con pelea («@»). */
  function enemigoActo(S) {
    const AC = D.ACTOS[Math.max(0, S.acto)] || D.ACTOS[0];
    const l = (AC.enemigos || []).filter(k => D.ENEMIGOS[k]);
    return azar(l.length ? l : ["goblin"]);
  }

  /* Desde elegirNodo: si toca, mete el paso del héroe antes del nodo. Devuelve true si ha añadido algo. */
  function programar(S, cola, nodo) {
    if (!S || !S.mapa || !nodo || ["jefe", "hoguera", "tienda"].includes(nodo.tipo)) return false;
    const a = S.acto;
    if (a < 0 || a > 2) return false;
    let puesto = false;
    S.players.forEach((p, i) => {
      if (puesto || !M[p.clase]) return;
      const m = estado(p);
      if (m.paso !== a || m.vistos.includes(a) || S.mapa.fila !== FILAS[i % FILAS.length]) return;
      /* Si ya hay un suceso por el camino, la misión lo sustituye (no apilamos escenas). */
      const v = cola.findIndex(x => x && x.viaje);
      if (v >= 0) cola.splice(v, 1);
      cola.push({ extra: "mision", i });
      puesto = true;
    });
    return puesto;
  }

  function escena(S, i) {
    const p = S.players[i];
    if (!p || !M[p.clase]) return null;
    const Q = M[p.clase], m = estado(p), k = m.paso;
    if (k > 2 || m.vistos.includes(S.acto)) return null;
    m.vistos.push(S.acto);
    if (p.alma > 0) S.turno = i;
    const P = Q.pasos[k];
    const base = { tipo: "prueba", historia: true, mision: { i, paso: k + 1 }, sello: `Misión de ${p.nombre} · ${k + 1}/3`, look: A ? A.lookDe(p) : null,
      pnj: Q.pnj, titulo: `${Q.titulo}: ${P.titulo}` };
    const marcar = (op, v) => { [op.ok, op.ko].forEach(r => { if (!r) return; r.t = rellenar(r.t, p); r.fx = Object.assign({}, r.fx, { mh: { i, paso: k + 1, v } }); if (r.fx.combate === "@") r.fx.combate = enemigoActo(S); }); op.txt = rellenar(op.txt, p); return op; };
    if (k < 2) {
      const ops = copia(P.opciones).map(op => { const v = op.v || "a"; delete op.v; return marcar(op, v); });
      return Object.assign(base, { texto: rellenar(P.texto, p), opciones: ops });
    }
    /* Paso III: el poder que toca según la ruta del paso II, con tirada (si sale mal, cuesta caro) o renunciar. */
    const ruta = m.ruta[1] === "b" ? "b" : "a", R = P[ruta], PO = Q.poderes[ruta];
    const nombrePoder = PO.tipo === "hab" ? PO.hab.nombre : PO.nombre;
    const ops = [
      marcar(t(R.txt, R.stat, 13, `{nombre} lo consigue a la primera. Gana ${nombrePoder}.`, { xp: 6 }, `Cuesta sangre y una noche en vela, pero {nombre} lo consigue. Gana ${nombrePoder}.`, { xp: 3, alma: -5 }, { etiqueta: PO.tipo === "hab" ? "Habilidad única" : "Pasiva única" }), ruta),
      marcar(o(R.txt + ", sin prisas", `{nombre} se toma su tiempo. Gana ${nombrePoder}.`, { xp: 2 }, { etiqueta: "Sin tirar · menos PX" }), ruta),
      marcar(o(P.renuncia, "{nombre} renuncia al poder. A cambio, todo el grupo recibe una bendición.", { bendicionB: true, xp: 4, moral: 1 }), "renuncia")
    ];
    return Object.assign(base, { texto: rellenar(R.texto, p) + `<br><small class="mh-poder">${PO.tipo === "hab" ? "Habilidad" : "Pasiva"} · <b>${nombrePoder}</b>: ${PO.tipo === "hab" ? PO.hab.desc : PO.desc}</small>`, opciones: ops });
  }

  /* fx.mh: avanza la misión y, en el paso III, da el poder. */
  function aplicarFx(S, f, actor, out) {
    if (!f || !f.mh || !S) return;
    const { i, paso, v } = f.mh, p = S.players[i];
    if (!p || !M[p.clase]) return;
    const m = estado(p);
    if (m.paso !== paso - 1) return;
    m.paso = paso; m.ruta[paso - 1] = v;
    const Q = M[p.clase];
    if (paso < 3) {
      out.push(`Misión de ${p.nombre}: ${paso}/3`);
      if (A) A.log(`${p.nombre} avanza en su misión «${Q.titulo}» (${paso}/3).`, "nivel");
      return;
    }
    m.poder = v;
    if (v === "renuncia") {
      out.push(`${p.nombre} completa su misión`);
      if (A) { A.log(`${p.nombre} completa «${Q.titulo}» y renuncia a su poder por el grupo.`, "nivel"); A.fx({ tipo: "nivel", texto: "Misión cumplida", sub: `${p.nombre} · ${Q.titulo}` }); }
      return;
    }
    const PO = Q.poderes[v];
    if (PO.tipo === "hab") {
      if (p.habs.includes(PO.id)) return;
      if (p.habs.length < 4) p.habs.push(PO.id);
      else S.aprender.unshift({ i, hab: PO.id });
      out.push(`${p.nombre}: ${PO.hab.nombre}`);
    } else {
      p.poder = { nombre: PO.nombre, desc: PO.desc, pas: copia(PO.pas) };
      if (PO.pas.alma && p.alma > 0) p.alma += PO.pas.alma;
      if (PO.pas.pm) p.pm = (p.pm || 0) + PO.pas.pm;
      out.push(`${p.nombre}: ${PO.nombre}`);
    }
    if (A) {
      A.log(`¡${p.nombre} completa «${Q.titulo}»! Poder único: ${PO.tipo === "hab" ? PO.hab.nombre : PO.nombre}.`, "nivel");
      A.fx({ tipo: "nivel", texto: "¡Poder único!", sub: `${p.nombre} · ${PO.tipo === "hab" ? PO.hab.nombre : PO.nombre}` });
    }
  }

  /* Pasiva única: se suma como un talento más (mismo formato que pasivas() de juego.js). */
  function pasivas(p, tt) {
    const pas = p && p.poder && p.poder.pas;
    if (!pas) return;
    for (const [k, v] of Object.entries(pas)) {
      if (k === "dano") for (const [tp, x] of Object.entries(v)) tt.dano[tp] = (tt.dano[tp] || 0) + x;
      else if (k === "defensa" || k === "ataqueMini") tt[k] *= v;
      else if (k === "remate") tt.remate = Math.max(tt.remate, v);
      else if (k in tt) tt[k] += v;
    }
  }

  /* Para la ficha del héroe. */
  function htmlFicha(p, escH) {
    const Q = p && M[p.clase];
    if (!Q) return "";
    const m = p.mision || { paso: 0, ruta: [] };
    const PO = m.poder && m.poder !== "renuncia" ? Q.poderes[m.poder] : null;
    const pasos = Q.pasos.map((x, k) => `<i class="${k < m.paso ? "ok" : ""}">${k + 1}</i>`).join("");
    return `<h3>Misión personal</h3><div class="mh-ficha"><p><b>${escH(Q.titulo)}</b><span class="mh-pasos">${pasos}</span></p>
      <small>${m.paso >= 3 ? (PO ? `Poder único: <b>${escH(PO.tipo === "hab" ? PO.hab.nombre : PO.nombre)}</b> · ${escH(PO.tipo === "hab" ? PO.hab.desc : PO.desc)}` : "Cumplida: renunció a su poder por el grupo.") : `Paso ${m.paso + 1} en el acto ${D.ROMANOS[m.paso]}. Al terminarla, un poder único.`}</small></div>`;
  }

  /* Hazaña para el legado (legado.js). */
  function hazana(p) {
    const Q = p && M[p.clase], m = p && p.mision;
    if (!Q || !m || m.paso < 3) return null;
    const PO = m.poder && m.poder !== "renuncia" ? Q.poderes[m.poder] : null;
    return { titulo: Q.titulo, poder: PO ? (PO.tipo === "hab" ? PO.hab.nombre : PO.nombre) : null };
  }

  return { M, FILAS, conectar, programar, escena, aplicarFx, pasivas, htmlFicha, hazana, completas: S => (S && S.players ? S.players.filter(p => p.mision && p.mision.paso >= 3).length : 0) };
})();
