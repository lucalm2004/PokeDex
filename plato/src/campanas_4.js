/* Dados y Mazmorras · campañas (4): la némesis que os recuerda y las tres grandes facciones.
   Se carga después de campanas_3.js y amplía las seis campañas con CAMPANAS.ampliar.

   · Némesis (una por campaña): os cruzáis con ella en el Acto II y decidís qué hacer (fx cnemesis:
     perdonado | humillado | huido | muerto → S.campana.nemesis = { estado, acto } y marca nem_<estado>).
     En el Acto III os deja su rastro según cómo la tratasteis, y en el Acto IV vuelve junto al jefe con
     una frase propia y un efecto en el combate (salvo que la matarais, o que la esperaseis: nm_preparados).
   · Facciones (Gremio de Ladrones, Orden del Alba, Círculo Druida): ofrecen trato en el Acto I, piden un
     encargo en el II y, en el III, que traicionéis a otra (ayudar a una cierra la otra). En el IV pagan… o
     cobran. Usa el efecto rep: { faccion: delta } (lo aplica juego.js si existe S.reputacion) y marcas
     fac_<f>, fac_<f>_2, fac_<f>_3, fac_<f>_rota, cambio_<f>, enemigo_<f>, fac_libre. */
(() => {
  "use strict";
  if (typeof CAMPANAS === "undefined" || !CAMPANAS.ampliar) return;
  const { o, t, INT, FUE, CAR, SAB } = CAMPANAS.ayudantes;

  /* =====================================================================================
     Némesis
     ===================================================================================== */
  const NEMESIS = {
    ignarax: { nombre: "el hermano Brasa", corto: "Brasa", pnj: "forastero", enemigo: "diablillo", lugar: "el vado del Tizón", prenda: "capuchón de sectario",
      titulo: "El vado del Tizón", pista: "Antorchas junto al vado",
      texto: "En el vado del Tizón, el hermano Brasa, de los Hijos de la Ceniza, prende fuego a un puente «en nombre del dragón». Lleva la cara pintada de hollín y una sonrisa que da asco. «¿Venís a por Ignárax? Qué tiernos.»",
      frases: { perdonado: "En el vado me dejasteis vivir. Error.", humillado: "Aún huelo a río por vuestra culpa. Hoy oleréis a ceniza.", huido: "En el vado corrí yo. Aquí arriba no hay vado." } },
    reliquia: { nombre: "Cuervo Malasombra", corto: "Cuervo", pnj: "forastero", enemigo: "sombra", lugar: "el cruce de los ahorcados", prenda: "sombrero de plumas",
      titulo: "El cazarrecompensas", pista: "Un cartel con vuestras caras, recién clavado",
      texto: "En el cruce de los ahorcados, Cuervo Malasombra, cazarrecompensas, clava vuestro cartel y lo compara con vuestras caras. «Salís favorecidos. Vivos valéis el doble, pero me conformo con la mitad.»",
      frases: { perdonado: "En el cruce me dejasteis vivir. Ahora cobro yo.", humillado: "Mi sombrero sigue en el río. Vuestras cabezas irán con él.", huido: "Me fui sin cobrar. Hoy cobro con intereses." } },
    peste: { nombre: "Fray Tos", corto: "Fray Tos", pnj: "forastero", enemigo: "sombra", lugar: "la ermita del Velo", prenda: "velo gris",
      titulo: "El fraile que tose", pista: "Incienso dulce en una ermita",
      texto: "En la ermita del Velo, Fray Tos reparte «aire bendito» en frascos a una cola de enfermos. Cobra por adelantado y tose al dar el cambio. «La Hermandad cuida de los suyos. Vosotros no sois de los suyos.»",
      frases: { perdonado: "Me dejasteis respirar en la ermita. Hoy respiro por él.", humillado: "Me arrancasteis el velo delante de todos. Hoy os quito el aire.", huido: "Me escabullí entre la niebla. La niebla es mía." } },
    corona: { nombre: "el capitán Garrote", corto: "Garrote", pnj: "forastero", enemigo: "armadura", lugar: "el puente del Rey", prenda: "penacho violeta",
      titulo: "El puente del Rey", pista: "Soldados de violeta en el puente",
      texto: "En el puente del Rey, el capitán Garrote, de la escolta violeta de la regente, cobra peaje a los campesinos «por el luto real». A quien no paga, al río. «Vosotros pagáis doble: tenéis cara de traidores.»",
      frases: { perdonado: "En el puente me perdonasteis. La regente no perdona.", humillado: "Me tirasteis el penacho al río. Hoy os sigue el resto de vosotros.", huido: "Me dejasteis marchar. Mala costumbre la vuestra." } },
    caravana: { nombre: "Mostacho, contramaestre de los Tuertos", corto: "Mostacho", pnj: "forastero", enemigo: "trol", lugar: "la cala de los Ahogados", prenda: "mostacho postizo",
      titulo: "La cala de los Ahogados", pista: "Una linterna tuerta en la cala",
      texto: "En la cala de los Ahogados, Mostacho, contramaestre de los Tuertos, reparte el botín de un naufragio con su trol de cubierta. Tiene un bigote enorme, y sospechosamente torcido. «Esta cala es nuestra. Y lo que flota, también.»",
      frases: { perdonado: "En la cala me dejasteis vivir. El mar devuelve todo.", humillado: "Me arrancasteis el bigote. Me ha crecido otro, y peor.", huido: "Me fui nadando. He vuelto con barco." } },
    estrellas: { nombre: "el Maestro Chirrío", corto: "Chirrío", pnj: "gnomo", enemigo: "golem", lugar: "el viejo reloj de sol", prenda: "monóculo de latón",
      titulo: "El viejo reloj de sol", pista: "Engranajes que giran solos",
      texto: "Junto al viejo reloj de sol, el Maestro Chirrío, autómata astrónomo, desmonta el cielo en piezas: estrellas caídas en cajas numeradas. «Están mal colocadas. Yo las colocaré mejor. Apartaos, piezas sobrantes.»",
      frases: { perdonado: "Me dejasteis funcionar. He calculado vuestro final.", humillado: "Me quitasteis el monóculo. He visto peor desde entonces: a vosotros.", huido: "Me retiré para recalibrar. Ya estoy calibrado." } }
  };

  function nemesis(clave, N) {
    const C = N.corto, A = N.nombre.startsWith("el ") ? "al " + N.nombre.slice(3) : "a " + N.nombre;
    return {
      nemesis: { nombre: N.nombre, vuelve: 3, frases: N.frases, desc: `Os la tiene jurada desde ${N.lugar}.`,
        preparados: `Os esperabais a ${C}: su emboscada se vuelve contra el enemigo.`,
        efectos: {
          perdonado: { efecto: "fuerte", valor: 2, texto: `${C} vuelve: le perdonasteis la vida y ha enseñado al enemigo vuestros golpes.` },
          humillado: { efecto: "cura", valor: 12, texto: `${C} vuelve con rabia: venda y anima al enemigo mientras os insulta.` },
          huido: { efecto: "fuerte", valor: 1, texto: `${C}, el que dejasteis escapar, vuelve y le susurra al enemigo vuestros puntos débiles.` } },
        notas: { perdonado: "Le perdonasteis la vida. No os lo agradece.", humillado: "Le humillasteis delante de los suyos. Os odia.",
          huido: "Se os escapó. Sigue por ahí.", muerto: "Está muerto. Alguien lo llora." } },
      trama: {
        1: [{ id: `nm_${clave}_1`, en: "camino", fila: 3, pnj: N.pnj, titulo: N.titulo, pista: N.pista, texto: N.texto,
          opciones: [
            t("Derribarle y perdonarle", FUE, 12, `${C} acaba en el barro con vuestra bota en el pecho. Le dejáis ir. «Os acordaréis de esto», escupe.`, { xp: 4, moral: 1, cnemesis: "perdonado" },
              `${C} se zafa, os deja un corte de recuerdo y huye riendo.`, { almaTodos: -2, cnemesis: "huido" }),
            t("Humillarle delante de los suyos", CAR, 12, `Le quitáis el ${N.prenda} y lo tiráis al agua. Sus propios hombres se ríen. Él no.`, { xp: 4, oro: 8, cnemesis: "humillado" },
              `La burla os sale floja. ${C} se ríe el último y se marcha.`, { xp: 1, cnemesis: "huido" }),
            o("Acabar con él aquí", `${C} pelea como quien no tiene nada que perder. Al final, no le queda nada.`, { combate: N.enemigo, xp: 3, moral: -1, cnemesis: "muerto" }),
            o("Dejarle marchar sin pelear", `${C} se aleja silbando. Os ha mirado bien las caras.`, { xp: 1, cnemesis: "huido" })] }],
        2: [{ id: `nm_${clave}_2`, en: "camino", fila: 3, si: "nem_perdonado|nem_humillado|nem_huido|nem_muerto", pnj: N.pnj, titulo: `La sombra de ${C}`, pista: `Alguien os sigue desde ${N.lugar}`,
          texto: `Clavada en un árbol, una nota con un cuchillo: «Gracias por la vida. La usaré contra vosotros. —${C}»`,
          opciones: [
            t("Seguir el rastro del cuchillo", SAB, 12, "Sabéis dónde os esperará: junto al enemigo del próximo acto. Esta vez el emboscado será él.", { xp: 4, cmarca: "nm_preparados" },
              "El rastro se pierde. Él sabe dónde estáis; vosotros no.", { xp: 1 }),
            o("Quedarse el cuchillo", "Buen acero. Que venga a pedirlo.", { mejora: 1 })],
          variantes: [
            { si: "nem_humillado", texto: `${C} os embosca al anochecer con media docena de matones. «¿Os reís ahora?»`,
              opciones: [
                o("Pelear", `Los matones caen. ${C} huye otra vez, más furioso que antes.`, { combate: N.enemigo, xp: 4 }),
                t("Pedirle disculpas, de verdad", CAR, 13, `${C} se queda descolocado. «Tarde… pero lo apunto.» Y os dice, sin querer, dónde os esperará.`, { xp: 5, cmarca: "nm_preparados" },
                  "«Tarde.» Salir de allí os cuesta sangre.", { almaTodos: -3 })] },
            { si: "nem_huido", texto: `Alguien ha rajado vuestros sacos de comida y ha dejado su marca: la de ${C}. Ha vuelto, y no viene solo.`,
              opciones: [
                t("Leer sus huellas", INT, 12, "Sabéis con quién se ha aliado y dónde os esperará.", { xp: 4, cmarca: "nm_preparados" }, "Las huellas dan vueltas en círculo. Las vuestras también.", { comida: -2 }),
                o("Recoger lo que queda", "Media cena salvada. Y un mal presentimiento entero.", { comida: -2, xp: 1 })] },
            { si: "nem_muerto", titulo: "Sangre de su sangre", texto: `Una mujer con el mismo ceño que ${C} os corta el paso. «Era mi hermano. Decidme que murió de pie.»`,
              opciones: [
                t("Contarle la verdad", CAR, 13, "Llora, escupe y se marcha. No volveréis a verla.", { xp: 4, cmarca: "nm_paz" }, "La verdad no le basta. Desenvaina.", { combate: N.enemigo }),
                o("Pagarle el entierro (−15 po c/u)", "Acepta el oro sin miraros. «No os perdono. Pero lo entierro.»", { oro: -15, moral: 1, cmarca: "nm_paz" }),
                o("Pelear", "Pelea como él. Cae como él.", { combate: N.enemigo, xp: 3, moral: -1 })] }] }]
      },
      personajes: [{ si: "nm_paz", nombre: `La hermana de ${C}`, nota: "Enterró a su hermano. No os perdona." }],
      cronica: {
        nem_perdonado: [{ si: "nm_preparados", t: `Perdonasteis la vida ${A} en ${N.lugar}.`, c: "Volvió junto al enemigo final, pero lo esperabais." },
          { t: `Perdonasteis la vida ${A} en ${N.lugar}.`, c: "Volvió junto al enemigo final, más fuerte." }],
        nem_humillado: [{ t: `Humillasteis ${A} en ${N.lugar}.`, c: "No lo olvidó: volvió a por vosotros." }],
        nem_huido: [{ t: `Dejasteis escapar ${A} en ${N.lugar}.`, c: "Os siguió de lejos hasta el final." }],
        nem_muerto: [{ si: "nm_paz", t: `Matasteis ${A} en ${N.lugar}, y pagasteis su entierro.`, c: "Su hermana no os perdona, pero no os persigue." },
          { t: `Matasteis ${A} en ${N.lugar}.`, c: "No volvió. Alguien lo llora." }],
        nm_preparados: `Adivinasteis dónde os esperaría ${C}.`
      },
      codas: [
        { si: ["nem_perdonado", "!nm_preparados"], texto: `${N.nombre[0].toUpperCase() + N.nombre.slice(1)} sobrevivió a la batalla final, cojo y rencoroso. Dicen que aún pregunta por vosotros en las posadas.` },
        { si: ["nem_perdonado", "nm_preparados"], texto: `${N.nombre[0].toUpperCase() + N.nombre.slice(1)} cayó en su propia emboscada. Desde entonces vive lejos y os escribe cartas que nunca envía.` },
        { si: "nem_humillado", texto: `En las tabernas aún se cantan coplas sobre ${C} y su ${N.prenda} en el agua. Él las odia todas.` },
        { si: "nem_huido", texto: `Nadie sabe dónde acabó ${C}. Vosotros, por si acaso, os sentáis siempre de cara a la puerta.` },
        { si: "nem_muerto", texto: `Nadie lloró a ${C}. Bueno, su hermana. Cada año deja flores donde cayó.` }]
    };
  }

  /* =====================================================================================
     Facciones: la misma línea en todas las campañas (Uña, sor Clarisa y Musgo)
     ===================================================================================== */
  const FAC = {
    trama: {
      0: [{ id: "fa_1", sec: "faccion", en: "camino", fila: 4, pnj: "forastero", titulo: "Tres emisarios", pista: "Tres figuras esperan en el cruce",
        texto: "En el cruce os esperan tres: Uña, del Gremio de Ladrones; sor Clarisa, de la Orden del Alba; y Musgo, del Círculo Druida. Los tres quieren lo mismo: a vosotros. Y los tres se odian.",
        opciones: [
          o("Estrechar la mano de Uña", "«Buena elección. Contad las monedas al despediros… y los dedos.»", { oro: 6, cmarca: "fac_gremio", rep: { gremio: 1 } }),
          o("Arrodillarse ante sor Clarisa", "Os unge la frente con aceite. Escuece un poco: es la fe.", { bendicion: 1, cmarca: "fac_alba", rep: { alba: 1 } }),
          o("Seguir a Musgo", "Musgo os da un zurrón de bayas y una mirada larga. «El bosque os vigila. Para bien, de momento.»", { comida: 3, cmarca: "fac_circulo", rep: { circulo: 1 } }),
          o("No servir a nadie", "Los tres os miran como a un mueble caro que nadie compra.", { xp: 2, cmarca: "fac_libre" })],
        salta: { texto: "Tres emisarios os esperaron en el cruce. Se cansaron de esperar.", cmarca: "fac_libre" } }],
      1: [{ id: "fa_2", sec: "faccion", en: "camino", fila: 4, si: "fac_gremio|fac_alba|fac_circulo", pnj: "forastero", titulo: "El primer encargo", pista: "Un emisario os busca",
        texto: "Vuestra facción os pide un favor.",
        variantes: [
          { si: "fac_gremio", titulo: "El libro de Uña", texto: "Uña quiere el libro de cuentas de un recaudador. «No hace falta matarlo. Hace falta que no se entere.»",
            opciones: [
              t("Robarlo de noche", SAB, 12, "El recaudador ronca. El libro cambia de manos. Uña os paga y os guiña el ojo.", { oro: 12, xp: 3, cmarca: "fac_gremio_2", rep: { gremio: 1 } },
                "El perro del recaudador os muerde, pero el libro sale con vosotros.", { almaTodos: -2, cmarca: "fac_gremio_2", rep: { gremio: 1 } }),
              o("Devolverle el libro al recaudador", "El recaudador os da las gracias. Uña os da la espalda.", { xp: 3, moral: 1, cmarca: "fac_gremio_rota", cquita: "fac_gremio", rep: { gremio: -2 } })] },
          { si: "fac_alba", titulo: "La procesión de sor Clarisa", texto: "Sor Clarisa lleva una reliquia por el cementerio de noche. Los muertos de allí no respetan las procesiones.",
            opciones: [
              t("Defender la procesión", FUE, 12, "Los huesos vuelven a su sitio a golpes. Sor Clarisa os bendice dos veces.", { xp: 4, bendicion: 1, cmarca: "fac_alba_2", rep: { alba: 1 } },
                "Los muertos atacan en tromba.", { combate: "esqueleto", cmarca: "fac_alba_2", rep: { alba: 1 } }),
              o("Quedaros la reliquia", "Es de oro. La fe, no. Sor Clarisa reza por vuestras almas, y no con cariño.", { oro: 15, moral: -1, cmarca: "fac_alba_rota", cquita: "fac_alba", rep: { alba: -2 } })] },
          { si: "fac_circulo", titulo: "La semilla de Musgo", texto: "Musgo os da una bellota que late. «Plantadla en el claro quemado. Los osos que lo guardan no saben que es por su bien.»",
            opciones: [
              t("Plantarla sin despertar a los osos", SAB, 12, "La bellota echa raíces al instante. Musgo sonríe por primera vez en años.", { xp: 4, curaPct: 0.2, cmarca: "fac_circulo_2", rep: { circulo: 1 } },
                "Los osos despiertan. Uno tiene plumas.", { combate: "osolechuza", cmarca: "fac_circulo_2", rep: { circulo: 1 } }),
              o("Vender la bellota a un alquimista", "El alquimista paga bien. Musgo se entera. Los árboles también.", { oro: 15, moral: -1, cmarca: "fac_circulo_rota", cquita: "fac_circulo", rep: { circulo: -2 } })] }],
        opciones: [o("Seguir", "", {})] }],
      2: [{ id: "fa_3", sec: "faccion", en: "camino", fila: 4, si: "fac_gremio_2|fac_alba_2|fac_circulo_2", pnj: "forastero", titulo: "Lealtades cruzadas", pista: "Vuestra facción pide algo feo",
        texto: "Vuestra facción os pide algo que no tiene vuelta atrás.",
        variantes: [
          { si: "fac_gremio_2", texto: "Uña quiere el cepillo de la capilla del Alba. «Están forrados de limosnas. Dios no echa en falta lo que no cuenta.»",
            opciones: [
              o("Robar el cepillo del Alba", "Pesa mucho. La conciencia, poco. Uña os nombra «socios de honor».", { oro: 20, cmarca: ["fac_gremio_3", "enemigo_alba"], rep: { gremio: 2, alba: -3 } }),
              o("Avisar a sor Clarisa", "Sor Clarisa os abraza. Uña os borra de su libreta. Con tinta roja.", { xp: 4, moral: 1, cmarca: ["fac_gremio_rota", "cambio_alba"], cquita: "fac_gremio", rep: { gremio: -3, alba: 2 } }),
              o("Negarse", "«Qué decepción.» Uña se va sin pagar la cerveza.", { xp: 2, cmarca: "fac_gremio_rota", rep: { gremio: -2 } })] },
          { si: "fac_alba_2", texto: "Sor Clarisa quiere que queméis el roble sagrado del Círculo. «Allí rezan a los árboles. Es herejía, y arde bien.»",
            opciones: [
              o("Quemar el roble", "El roble tarda una noche entera en caer. Musgo llora a lo lejos. Sor Clarisa os nombra paladines honorarios.", { xp: 4, bendicion: 1, cmarca: ["fac_alba_3", "enemigo_circulo"], rep: { alba: 2, circulo: -3 } }),
              o("Avisar a Musgo", "Musgo os da las gracias con un nudo en la voz. Sor Clarisa os excomulga por carta.", { xp: 4, moral: 1, cmarca: ["fac_alba_rota", "cambio_circulo"], cquita: "fac_alba", rep: { alba: -3, circulo: 2 } }),
              o("Negarse", "«Rezaré por vosotros.» Suena a amenaza.", { xp: 2, cmarca: "fac_alba_rota", rep: { alba: -2 } })] },
          { si: "fac_circulo_2", texto: "Musgo quiere que hundáis la barcaza del Gremio: lleva osos enjaulados para las peleas de la capital.",
            opciones: [
              o("Hundir la barcaza", "Los osos nadan hasta la orilla y se pierden en el bosque. Uña pierde una fortuna, y sabe quién fue.", { xp: 5, moral: 1, cmarca: ["fac_circulo_3", "enemigo_gremio"], rep: { circulo: 2, gremio: -3 } }),
              o("Avisar a Uña", "Uña cambia la ruta y os paga el chivatazo. Los osos llegarán a la capital. Musgo no os mira más.", { oro: 15, moral: -1, cmarca: ["fac_circulo_rota", "cambio_gremio"], cquita: "fac_circulo", rep: { circulo: -3, gremio: 2 } }),
              o("Negarse", "Musgo se marcha sin una palabra. Las ardillas os tiran piñas.", { xp: 2, cmarca: "fac_circulo_rota", rep: { circulo: -2 } })] }],
        opciones: [o("Seguir", "", {})] }],
      3: [{ id: "fa_4", sec: "faccion", en: "intro", si: "fac_gremio_3|fac_alba_3|fac_circulo_3|cambio_alba|cambio_circulo|cambio_gremio|fac_gremio_rota|fac_alba_rota|fac_circulo_rota",
        pnj: "forastero", titulo: "Las deudas se pagan", texto: "Alguien os esperaba al pie del último camino.",
        variantes: [
          { si: "fac_gremio_3", titulo: "Uña paga sus deudas", texto: "Uña os espera con una bolsa y una sonrisa de dientes de oro. «El Gremio cumple. Mis cuchillos estarán en la guarida, por si acaso.»",
            opciones: [o("Aceptar la bolsa", "Pesa justo lo prometido. Y una ganzúa de regalo.", { oro: 25, xp: 3 })] },
          { si: "fac_alba_3", titulo: "La bendición del Alba", texto: "Sor Clarisa os espera con seis paladines. «La Orden del Alba no olvida a quien quema por ella.»",
            opciones: [o("Recibir la bendición", "La luz del alba os entra hasta los huesos.", { bendicion: 1, pocion: 1, xp: 3 })] },
          { si: "fac_circulo_3", titulo: "El bosque devuelve", texto: "Musgo os espera bajo un árbol que antes no estaba. «El bosque devuelve lo que le dais. Con intereses de savia.»",
            opciones: [o("Comer y descansar", "Las bayas del Círculo curan heridas que ni sabíais que teníais.", { comida: 4, curaPct: 0.5, xp: 3 })] },
          { si: "cambio_alba|cambio_circulo|cambio_gremio", titulo: "Amigos de última hora", texto: "La facción a la que avisasteis no olvida el favor. Os espera un mensajero con un regalo pequeño y una promesa grande.",
            opciones: [o("Aceptar el regalo", "No es mucho. Pero llegará ayuda cuando más falte.", { pocion: 1, xp: 3 })] },
          { si: "fac_gremio_rota", titulo: "Uña cobra", texto: "Uña os corta el paso con tres matones. «Me dejasteis tirado. Eso cuesta dinero. O dedos.»",
            opciones: [o("Pagar (−20 po c/u)", "Uña cuenta el oro dos veces. «Ahora estamos en paz. Casi.»", { oro: -20 }),
              o("Pelear", "Los matones de Uña cobran a golpes.", { combate: "goblin", xp: 3 }),
              t("Convencerla", CAR, 14, "«Me caéis bien. No sé por qué.» Se va sin cobrar.", { xp: 5, rep: { gremio: 1 } }, "«Precioso discurso. Ahora, el oro.»", { oro: -20 })] },
          { si: "fac_alba_rota", titulo: "La penitencia", texto: "Sor Clarisa os espera con una lista de vuestros pecados. Es larga. «Penitencia, o anatema.»",
            opciones: [o("Hacer penitencia (−1 de moral)", "Ayunáis un día entero. Sor Clarisa os perdona a medias.", { moral: -1, comida: -2, rep: { alba: 1 } }),
              o("Aceptar el anatema", "Las campanas del Alba ya no tocan por vosotros.", { xp: 2, cmarca: "anatema" })] },
          { si: "fac_circulo_rota", titulo: "El bosque recuerda", texto: "Las raíces os enredan los tobillos y las ardillas os miran con odio. Musgo no está. El bosque, sí.",
            opciones: [t("Abrirse paso", FUE, 12, "Las raíces ceden. El bosque, no.", { xp: 3 }, "Las zarzas os despellejan.", { almaTodos: -3 }),
              o("Pedir perdón al bosque", "Un árbol cruje. Podría ser un sí.", { xp: 2, rep: { circulo: 1 } })] }],
        opciones: [o("Seguir", "", {})] }]
    },
    ayudas: [
      { si: "fac_gremio_3", acto: 3, efecto: "dano", valor: 14, texto: "Los cuchillos del Gremio salen de las sombras: Uña cumple su palabra." },
      { si: "fac_alba_3", acto: 3, efecto: "debilita", valor: 3, texto: "Los paladines del Alba rezan a la vez y la luz quema al enemigo." },
      { si: "fac_circulo_3", acto: 3, efecto: "aturde", valor: 1, texto: "Las raíces del Círculo atrapan al enemigo un turno." },
      { si: "cambio_alba|cambio_circulo|cambio_gremio", acto: 3, efecto: "dano", valor: 8, texto: "Llega la ayuda prometida por la facción a la que avisasteis." },
      { si: "enemigo_gremio", acto: 3, efecto: "fuerte", valor: 1, texto: "El Gremio vendió vuestra ruta al enemigo: Uña no olvida su barcaza." },
      { si: "enemigo_alba", acto: 3, efecto: "fuerte", valor: 1, texto: "Ninguna campana del Alba toca por vosotros: el enemigo nota que estáis solos." },
      { si: "enemigo_circulo", acto: 3, efecto: "cura", valor: 10, texto: "El bosque no os perdona el roble: sus raíces curan al enemigo." }],
    precios: [
      { si: "fac_gremio_3", mult: 0.85 }, { si: "cambio_gremio", mult: 0.9 }, { si: "enemigo_gremio", mult: 1.15 }, { si: "fac_gremio_rota", mult: 1.1 }],
    personajes: [
      { si: "fac_gremio_3", nombre: "Uña, del Gremio de Ladrones", nota: "Os llama socios. Os cobra menos en las tiendas." },
      { si: "fac_gremio_rota", nombre: "Uña, del Gremio de Ladrones", nota: "Le fallasteis. Os cobrará." },
      { si: "fac_alba_3", nombre: "Sor Clarisa, de la Orden del Alba", nota: "Os considera paladines honorarios." },
      { si: "fac_alba_rota", nombre: "Sor Clarisa, de la Orden del Alba", nota: "Reza por vosotros. Mal." },
      { si: "fac_circulo_3", nombre: "Musgo, del Círculo Druida", nota: "El bosque está de vuestra parte." },
      { si: "fac_circulo_rota", nombre: "Musgo, del Círculo Druida", nota: "No os mira. Los árboles tampoco." }],
    cronica: {
      fac_gremio: "Estrechasteis la mano de Uña, del Gremio de Ladrones.",
      fac_alba: "Os arrodillasteis ante sor Clarisa, de la Orden del Alba.",
      fac_circulo: "Seguisteis a Musgo, del Círculo Druida.",
      fac_libre: "No servisteis a ninguna facción.",
      fac_gremio_3: { t: "Robasteis el cepillo del Alba para el Gremio.", c: "Los cuchillos de Uña os ayudaron al final." },
      fac_alba_3: { t: "Quemasteis el roble sagrado del Círculo por la Orden del Alba.", c: "Los paladines rezaron por vosotros en la última batalla." },
      fac_circulo_3: { t: "Hundisteis la barcaza del Gremio y liberasteis a sus osos.", c: "El bosque luchó a vuestro lado." },
      cambio_alba: { t: "Traicionasteis al Gremio para salvar la capilla del Alba.", c: "Uña os la tiene jurada; el Alba os ayudó." },
      cambio_circulo: { t: "Avisasteis a Musgo y salvasteis el roble del Círculo.", c: "Sor Clarisa os excomulgó; el Círculo os ayudó." },
      cambio_gremio: { t: "Vendisteis a Musgo y avisasteis al Gremio de su emboscada.", c: "Los osos llegaron a la capital; Uña os pagó." },
      anatema: "Aceptasteis el anatema de la Orden del Alba."
    },
    codas: [
      { si: "fac_gremio_3", texto: "El Gremio de Ladrones os guarda una silla en su mesa. Nadie sabe dónde está la mesa." },
      { si: "fac_alba_3", texto: "La Orden del Alba pintó vuestras caras en una vidriera. Sale mejor parado el caballo." },
      { si: "fac_circulo_3", texto: "En el claro donde plantasteis la bellota crece un bosque joven. Los osos liberados viven en él, gordos y felices." },
      { si: "enemigo_circulo", texto: "Donde estaba el roble sagrado solo queda un tocón. Musgo se sienta en él cada tarde y no habla con nadie." },
      { si: "enemigo_alba", texto: "La capilla del Alba puso rejas en el cepillo. Por vosotros." },
      { si: "fac_libre", texto: "Ninguna facción os reclama. Ninguna os persigue. Es una libertad muy tranquila, y algo aburrida." }]
  };

  /* Cada campaña recibe su némesis y la línea de facciones. */
  Object.keys(NEMESIS).forEach(k => {
    if (!CAMPANAS.CAMPANAS[k]) return;
    CAMPANAS.ampliar(k, nemesis(k, NEMESIS[k]));
    CAMPANAS.ampliar(k, FAC);
  });
})();
