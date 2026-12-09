/* Dados y Mazmorras · campañas (3): más trama, misiones secundarias, rumbos y finales para
   «La Corona Rota», «La Caravana Perdida» y «La Noche sin Estrellas». Mismo formato que campanas_2.js. */
(() => {
  "use strict";
  if (typeof CAMPANAS === "undefined" || !CAMPANAS.ampliar) return;
  const { o, t, INT, FUE, CAR, SAB } = CAMPANAS.ayudantes;

  /* =====================================================================================
     4 · LA CORONA ROTA
     Secundarias: Tilda la juglaresa y su balada · Rodrigo de las Encinas, el bastardo del rey.
     Rumbo en el Acto III: colarse en la corte de medianoche o levantar a los campesinos con espejos.
     ===================================================================================== */
  CAMPANAS.ampliar("corona", {
    companeros: {
      rodrigo: { nombre: "Rodrigo de las Encinas", sprite: "forastero", desc: "Bastardo del rey Edmund, con la nariz de su padre.", ataque: "Estocada de bandido", tipo: "fisica", dado: [2, 6], combates: 4, coste: 0,
        texto: "Rodrigo se cala el sombrero: «Hijo de nadie, y del rey. A vuestro servicio, de momento.»" }
    },
    trama: {
      0: [
        { id: "co_tilda1", sec: "tilda", en: "camino", fila: 1, pnj: "tabernero", titulo: "La juglaresa de la venta", pista: "Un laúd suena en una venta del camino",
          texto: "En una venta, Tilda la juglaresa afina el laúd. «La regente me paga por cantar que matasteis al rey. Paga bien. ¿Vosotros pagáis mejor?»",
          opciones: [
            o("Pagarle la verdad (−8 po c/u)", "Tilda compone «La balada del príncipe de piedra». Esa misma noche, media venta llora.", { oro: -8, xp: 3, cmarca: "tilda_verdad" }),
            t("Convencerla con la historia", CAR, 12, "«Esto es mejor que cualquier mentira.» Cantará gratis. Por arte.", { xp: 5, cmarca: "tilda_verdad" },
              "«Bonita historia, pero el arte también come.» Cantará lo de la regente.", { xp: 1, cmarca: "tilda_regente" }),
            o("Que cante lo que quiera", "Canta lo de la regente. Rima «traidores» con «asesinos». Fatal, pero pegadizo.", { xp: 1, cmarca: "tilda_regente" })] },
        { id: "co_cara", si: "principe", en: "medio", titulo: "Dar la cara",
          texto: "Aurel ya no mueve los dedos de la mano izquierda. «Quiero entrar en el mercado de Hontanar y que me vean. Que sepan que estoy vivo. Si me escondo, mi tía gana.»",
          opciones: [
            o("Dejar que se muestre", "Aurel sube a un carro y enseña su mano de piedra. Silencio. Luego, un murmullo: «El rey vive».", { xp: 5, cmarca: "aurel_publico" }),
            o("Esconderlo", "«Un rey vivo vale más que un rey visto.» Aurel obedece, de mala gana.", { xp: 3, cmarca: "aurel_oculto" }),
            t("Disfrazarlo de juglar", CAR, 13, "Canta fatal, pero nadie lo reconoce, y oye lo que el pueblo dice de él. Aprende mucho.", { xp: 5, cmarca: "aurel_escucha" },
              "Lo reconocen por la mano de piedra. Huis entre coles.", { almaTodos: -2, cmarca: "aurel_publico" })] },
        { id: "co_ejemplo", si: "duquesa", en: "medio", titulo: "La paga de la regente",
          texto: "Un mensajero de la regente os trae la paga y un encargo nuevo: quemar la aldea que dio cobijo al príncipe. «Ejemplo», dice la carta. Una palabra muy corta para tanto fuego.",
          opciones: [
            o("Quemarla", "Lo hacéis. La regente os paga el doble. Nadie en el camino vuelve a daros agua.", { oro: 20, moral: -1, cmarca: "aldea_quemada" }),
            o("Quemar solo un pajar", "Humo para que lo vea la regente. Los aldeanos os miran con odio y con alivio.", { xp: 4, cmarca: "humo_falso" }),
            o("Romper la carta", "La regente no tiene por qué enterarse. Todavía.", { xp: 2, moral: 1, cmarca: "duda_duquesa" })] }],
      1: [
        { id: "co_edmund", en: "camino", fila: 3, titulo: "El fantasma del rey Edmund", pista: "Una tumba nueva que huele a tarta",
          texto: "Junto a su tumba se aparece el fantasma del rey Edmund, con nata en la barba. «Una confesión, antes de nada: yo también envenené a mi padre. La corona de Valdren se hereda así.»",
          opciones: [
            o("Contárselo a Aurel", "Aurel escucha en silencio. Luego dice: «Entonces seré el primero que no lo haga».", { xp: 5, cmarca: "aurel_sabe" }, { si: "principe" }),
            o("Guardar el secreto", "Edmund asiente, agradecido. Os deja su anillo de sello: abre puertas que su hijo no conoce.", { xp: 3, cmarca: "sello_edmund" }),
            t("Preguntarle quién le envenenó", SAB, 12, "«No lo vi. Pero recuerdo una cosa.» Y os la dice: «{pista}»", { cpista: 1, xp: 4 }, "El fantasma se echa a llorar por la tarta.", { xp: 1 })] },
        { id: "co_rodrigo1", sec: "rodrigo", en: "camino", fila: 4, pnj: "forastero", titulo: "Rodrigo de las Encinas", pista: "Silbidos de bandidos entre las encinas",
          texto: "Unos bandidos os rodean. Su jefe se quita el sombrero: tiene la nariz del rey Edmund. «Rodrigo, hijo de nadie. Y del rey. Vosotros tenéis un príncipe; yo, cuarenta espadas. Hablemos.»",
          opciones: [
            o("Aliarse con él", "«Hermano del príncipe, aunque él no lo sepa.» Sus cuarenta espadas os cubrirán.", { xp: 4, cmarca: "rodrigo_aliado" }),
            o("Entregarlo a la regencia", "Hay recompensa por él. Rodrigo os escupe mientras lo atáis.", { oro: 18, moral: -1, cmarca: "rodrigo_entregado" }),
            o("Dejarle ir", "«Ya nos veremos.» Rodrigo se pierde entre las encinas.", { xp: 2, cmarca: "rodrigo_libre" })] }],
      2: [
        { id: "co_titulos", si: "ruta_corte", en: "camino", fila: 2, titulo: "Títulos de saldo", pista: "Una bodega con un heraldo borracho",
          texto: "Para entrar en la corte de medianoche hacen falta títulos. El heraldo Bartolomé los vende en una bodega: «Condes, a diez. Duques, a veinte. Príncipes no me quedan: hay uno de piedra y da problemas».",
          opciones: [
            o("Comprar un ducado (−10 po c/u)", "Duques de Pocacosa. Os queda grande, pero suena de maravilla.", { oro: -10, xp: 3, cmarca: "duques" }),
            t("Falsificarlos vosotros", INT, 13, "Sello, lacre y mucha cara: Condes de Ningunaparte.", { xp: 5, cmarca: "duques" }, "El lacre gotea. Os delatará.", { xp: 1, cmarca: "titulos_malos" }),
            o("Usar el sello de Edmund", "Con el anillo del rey muerto, el heraldo os da títulos de verdad. Y una reverencia.", { xp: 5, cmarca: ["duques", "titulos_reales"] }, { si: "sello_edmund" })] },
        { id: "co_baile", si: "ruta_corte", en: "medio", titulo: "El baile de los pálidos",
          texto: "En la corte de medianoche se baila despacio y se habla en susurros. La condesa Ermesinda os confiesa que Varkhul solo lloró una vez: por una mujer que salió a ver el sol.",
          opciones: [
            t("Buscar el retrato de esa mujer", SAB, 12, "Está en la galería, tapado con un paño negro. Varkhul no soporta verlo. Por eso funcionará.", { xp: 5, cmarca: "retrato_amada" }, "Hay cuarenta retratos tapados. Ninguno es el bueno.", { xp: 1 }),
            o("Ganaros a Ermesinda", "La condesa promete que, si cae Varkhul, la corte no moverá un dedo por él.", { xp: 4, cmarca: "ermesinda" }),
            o("Bailar con Ermesinda", "Le pisáis. Os mira con un desprecio de tres siglos. Hay cosas que no se perdonan.", { xp: 1 })] },
        { id: "co_campo", si: "ruta_campesinos", en: "camino", fila: 2, titulo: "Las tierras sin sol", pista: "Campos que se trabajan de noche",
          texto: "Los campesinos de Varkhul trabajan de noche y duermen de día, por orden de su señor. Pálidos, flacos y muy cansados. Su portavoz, la viuda Sancha, os escucha con los brazos cruzados.",
          opciones: [
            t("Prometerles el amanecer", CAR, 12, "«¿Ver el sol? ¿Nosotros?» Sancha descruza los brazos. Mañana, al alba, el castillo arderá de luz.", { xp: 5, cmarca: "campesinos" },
              "«Promesas nocturnas.» Sancha no se fía, pero algunos jóvenes sí.", { xp: 2 }),
            o("Repartir vuestra comida", "Coméis menos. Ellos, por primera vez en semanas, comen. Os seguirán.", { comida: -2, xp: 4, moral: 1, cmarca: "campesinos" }),
            o("Que Aurel les hable", "El príncipe enseña su mano de piedra: «Yo tampoco veo el sol desde hace semanas. Veámoslo juntos».", { xp: 6, cmarca: ["campesinos", "aurel_pueblo"] }, { si: "principe" })] },
        { id: "co_espejos", si: "ruta_campesinos", en: "medio", titulo: "Los espejos del molino",
          texto: "El molinero tiene una idea: cien espejos de feria en la colina, para meter el sol del alba por las ventanas del castillo. Hay que subirlos antes de que amanezca. Y sin que os vean.",
          opciones: [
            t("Subir los espejos de noche", FUE, 13, "A las seis, cien espejos apuntan al castillo. A las siete, sale el sol.", { xp: 6, cmarca: ["espejos_alba", "amanecer"] }, "Se rompen veinte. Ochenta tendrán que bastar.", { xp: 3, cmarca: "amanecer" }),
            o("Que los suban los campesinos", "Los suben cantando bajito. Lo hacen mejor que vosotros.", { xp: 4, cmarca: "amanecer" }, { si: "campesinos" }),
            o("Olvidar lo de los espejos", "Demasiado arriesgado. Ya improvisaréis.", { xp: 1 })] },
        { id: "co_tilda2", sec: "tilda", si: "tilda_verdad|tilda_regente", en: "camino", fila: 4, titulo: "La balada", pista: "Una canción que todo el mundo tararea",
          texto: "En cada aldea cantan la balada de Tilda, «El príncipe de piedra». Os dan pan, vino y cama. Tilda os espera en una posada con mala cara: la regente ha puesto precio a su cabeza.",
          opciones: [
            o("Llevarla con vosotros", "Tilda se viene, laúd incluido. Canta fatal cuando hay que callar.", { xp: 3, cmarca: "tilda_escondida" }),
            o("Pagarle un barco al sur (−10 po c/u)", "«La balada seguirá sin mí.» Se va, triste y viva.", { oro: -10, xp: 3, moral: 1, cmarca: "tilda_a_salvo" }),
            o("Dejarla a su suerte", "«Los artistas siempre acabamos así.» No suena a reproche. Suena peor.", { xp: 1, cmarca: "tilda_presa" })],
          variantes: [{ si: "tilda_regente", texto: "En cada aldea cantan la balada de Tilda: «Los asesinos del rey». Os tiran piedras. Tilda os encuentra en una posada, arrepentida: «Me pagaron. Puedo cambiar la letra».",
            opciones: [
              o("Que cante la verdad (−10 po c/u)", "Nueva letra, mismo estribillo. En una semana, media comarca ha cambiado de opinión.", { oro: -10, xp: 3, cquita: "tilda_regente", cmarca: "tilda_verdad" }),
              t("Convencerla gratis", CAR, 13, "«Un final mejor vale más que el oro.» Rompe la letra vieja.", { xp: 5, cquita: "tilda_regente", cmarca: "tilda_verdad" }, "«No me juego el cuello gratis.»", { xp: 1 }),
              o("Que cante lo que quiera", "Sigue cantando lo de la regente. Las piedras, también.", { xp: 1 })] }] },
        { id: "co_rodrigo2", sec: "rodrigo", si: "rodrigo_aliado|rodrigo_libre|rodrigo_entregado", en: "camino", fila: 5, titulo: "Lo que pide Rodrigo", pista: "Cuarenta caballos atados en un pinar",
          texto: "Rodrigo os alcanza con sus cuarenta espadas. «Mi hermano necesita un ejército y yo, un nombre. Que Aurel me reconozca como hijo de Edmund y tendrá el ejército. Si no, me lo daré yo solo.»",
          opciones: [
            o("Prometerle un ducado en nombre de Aurel", "Rodrigo os estrecha la mano. Aurel aún no sabe que tiene hermano. Ni que le debe un ducado.", { xp: 4, cmarca: "rodrigo_duque" }),
            o("Prometerle la corona", "«¿La corona?» Se ríe. Luego deja de reírse. Sois sus aliados para todo.", { xp: 4, cmarca: "rodrigo_corona" }),
            o("Negarse", "«Entonces seré vuestro rival.» Se va con sus cuarenta espadas a ofrecérselas a otro.", { xp: 2, cquita: "rodrigo_aliado", cmarca: "rodrigo_rival" })],
          variantes: [{ si: "rodrigo_entregado", titulo: "Un preso conocido",
            texto: "En las mazmorras de Varkhul, entre presos de la regencia, está Rodrigo, el bastardo que entregasteis. Tiene la nariz rota y los ojos de su padre. «Qué pequeño es el mundo.»",
            opciones: [
              o("Liberarlo", "Sale cojeando. «No os debo nada.» Pero se queda con vosotros.", { xp: 4, cquita: "rodrigo_entregado", cmarca: ["rodrigo_aliado", "rodrigo_duque"], companero: "rodrigo" }),
              o("Dejarlo ahí", "Le dais la espalda. Él os la da a vosotros, para siempre.", { xp: 1, cmarca: "rodrigo_muerto" })] }] }],
      3: [
        { id: "co_asedio", en: "intro", titulo: "El ejército de la regente",
          texto: "La regente sube al Pico con quinientos soldados, catapultas y un capellán que bendice todo lo que se mueve. Podéis sabotear las catapultas o avisar a las aldeas de la ladera, que quedarán en medio.",
          opciones: [
            t("Sabotear las catapultas", INT, 13, "Cuerdas cortadas y ruedas sueltas. La primera catapulta se dispara a sí misma.", { xp: 5, cmarca: "sabotaje" }, "Os pillan con el cuchillo en la cuerda.", { combate: "armadura" }),
            o("Avisar a las aldeas", "Bajan con sus cabras y sus abuelos. Nadie morirá aplastado. Las catapultas, intactas.", { xp: 4, moral: 1, cmarca: "aldeas_avisadas" }),
            o("Pasar desapercibidos", "No es vuestra guerra. Todavía.", { xp: 1 })] },
        { id: "co_tilda3", sec: "tilda", si: "tilda_presa|tilda_escondida|tilda_a_salvo|tilda_verdad", en: "camino", fila: 4, titulo: "Carta del sur", pista: "Un cuervo con una partitura atada",
          texto: "Llega una carta del sur con letra de juglaresa: «La balada ya la canta medio reino. El otro medio la tararea. Ganad, que me hace falta un final».",
          opciones: [o("Guardar la carta", "Os la leéis en voz alta antes de subir. Da más ánimos que una poción.", { xp: 3, almaTodos: 3 })],
          variantes: [
            { si: "tilda_presa", titulo: "Tilda en la jaula",
              texto: "En una jaula colgada a la entrada del campamento de la regente: Tilda. Le han roto el laúd. Cuando os ve, canta bajito vuestra balada.",
              opciones: [
                t("Liberarla", SAB, 13, "Abrís la jaula en el cambio de guardia. Tilda os besa a todos y promete una balada nueva.", { xp: 5, cquita: "tilda_presa", cmarca: "tilda_libre" },
                  "Os ven. Toca pelear por ella.", { combate: "armadura", cquita: "tilda_presa", cmarca: "tilda_libre" }),
                o("Seguir subiendo", "Su canción os sigue un buen trecho. Luego se apaga.", { moral: -1, cmarca: "tilda_muerta" })] },
            { si: "tilda_escondida", titulo: "Una canción para un dragón",
              texto: "Tilda afina un laúd nuevo ante la cueva del dragón. «Los dragones aman la música, y yo, las historias con final. Dadme uno.»",
              opciones: [o("Que cante al dragón", "Porque la escondisteis de la regente, hoy Tilda canta para vosotros. El dragón, sin querer, escucha.", { xp: 4, cmarca: "tilda_canta" })] }] },
        { id: "co_rodrigo3", sec: "rodrigo", si: "rodrigo_duque|rodrigo_corona|rodrigo_rival|rodrigo_aliado", en: "jefe", titulo: "Cuarenta espadas",
          texto: "Rodrigo llega al Pico con sus cuarenta espadas. «Dije que estaría. Un bastardo cumple su palabra: es lo único que tiene.»",
          opciones: [o("Que cargue a vuestro lado", "Porque os aliasteis con él entre las encinas, hoy suben al Pico cuarenta espadas más.", { xp: 4, cmarca: "rodrigo_carga" })],
          variantes: [{ si: "rodrigo_rival", titulo: "El otro heredero",
            texto: "Rodrigo os espera en la ladera, con sus cuarenta espadas apuntándoos. «Si el dragón muere, la corona queda libre. Y yo estaré más cerca.»",
            opciones: [
              t("Convencerle de esperar", CAR, 14, "«Después del dragón, hablamos.» Baja las espadas.", { xp: 5, cquita: "rodrigo_rival" }, "No. Os retrasa lo justo para que el dragón os huela.", { cmarca: "avisado" }),
              o("Ignorarle y subir", "Os sigue con la mirada. Y con alguna flecha.", { almaTodos: -2 })] }] }],
      4: [
        { id: "co_abismo", en: "intro", titulo: "La estatua de Edmund",
          texto: "Entre los reyes de piedra del vacío hay una estatua nueva: el rey Edmund, con su trozo de tarta. Os guiña un ojo de piedra.",
          variantes: [{ si: "aurel_sabe", texto: "Entre los reyes de piedra está el rey Edmund. «Se lo contasteis a mi hijo. Gracias. Los reyes de esta grieta envenenamos a nuestros padres. Él no lo hará.»" }],
          opciones: [
            o("Inclinarse ante él", "La piedra cruje, satisfecha. Hasta muerto, le gusta una reverencia.", { xp: 4, bendicion: 1 }),
            t("Pedirle ayuda", CAR, 13, "El rey de piedra señala el Ojo: «Ahí es blando. Como yo con las tartas».", { xp: 5, cmarca: "consejo_edmund" }, "La piedra no habla dos veces.", { xp: 2 })] }]
    },
    rumbos: {
      2: { titulo: "Una lágrima de vampiro", marcas: ["ruta_corte", "ruta_campesinos"],
        texto: "Varkhul no llora desde hace trescientos años. Podéis colaros en su corte de medianoche haciéndoos pasar por nobles, o levantar a los campesinos de sus tierras, que tampoco lloran: ya no les quedan lágrimas.",
        opciones: [
          o("Colarse en la corte de medianoche", "Necesitaréis títulos, ropa y mucha cara. Lo último ya lo tenéis.", { xp: 2, cmarca: "ruta_corte" }),
          o("Levantar a los campesinos", "Os vais al campo. Allí la noche dura demasiado.", { xp: 2, cmarca: "ruta_campesinos" })] } },
    jefes: {
      2: [
        { si: "ruta_campesinos", nombre: "Varkhul, sorprendido por el alba", texto: "Cien espejos meten el amanecer por las ventanas. Varkhul se cubre con la capa, humeando. «¿Campesinos con espejos? Trescientos años, y me mata una feria.»",
          victoria: "Varkhul cae de rodillas al sol. Al ver la luz por primera vez en tres siglos, una lágrima le resbala por la mejilla. Los campesinos aplauden." },
        { si: ["ruta_corte", "retrato_amada"], nombre: "Varkhul, ante el retrato", texto: "Al ver destapado el retrato de su amada, a Varkhul se le quiebra la voz. «¿Quién os ha dado permiso?» Llora sangre y pelea como un loco.",
          victoria: "Varkhul cae abrazado al retrato. La lágrima que buscabais cae sobre el lienzo. La recogéis con cuidado: cuesta más de lo que parece." }]
    },
    ayudas: [
      { si: "tilda_regente", acto: 0, efecto: "fuerte", valor: 1, texto: "El trol ha oído la balada: cree que sois asesinos de reyes y pelea con ganas." },
      { si: "aurel_publico", acto: 0, efecto: "dano", valor: 6, texto: "Los que vieron al rey vivo en Hontanar os siguen hasta el puente con piedras." },
      { si: "aldea_quemada", acto: 0, efecto: "fuerte", valor: 1, texto: "Los aldeanos avisaron al trol de vuestra llegada. No os quieren mucho." },
      { si: "sello_edmund", acto: 1, efecto: "aturde", valor: 1, texto: "El sello de Edmund abre la puerta lateral del sitial: llegáis por sorpresa." },
      { si: "rodrigo_aliado", acto: 1, efecto: "dano", valor: 6, texto: "Los bandidos de Rodrigo lanzan antorchas al consejero." },
      { si: "ermesinda", acto: 2, efecto: "debilita", valor: 3, texto: "La corte de medianoche no mueve un dedo por su señor." },
      { si: "titulos_malos", acto: 2, efecto: "fuerte", valor: 1, texto: "El lacre de vuestros títulos falsos os delató ante la corte." },
      { si: "espejos_alba", acto: 2, efecto: "dano", valor: 8, texto: "Cien espejos queman la piel del vampiro." },
      { si: "retrato_amada", acto: 2, efecto: "aturde", valor: 1, texto: "Varkhul no puede apartar los ojos del retrato." },
      { si: "aurel_pueblo", acto: 2, efecto: "debilita", valor: 2, texto: "Los campesinos gritan el nombre de Aurel. Varkhul duda." },
      { si: "sabotaje", acto: 3, efecto: "debilita", valor: 2, texto: "Sin catapultas, la regente no puede ayudar al dragón." },
      { si: "rodrigo_carga", acto: 3, efecto: "dano", valor: 10, texto: "¡Rodrigo y sus cuarenta espadas cargan contra el dragón!" },
      { si: "tilda_canta", acto: 3, efecto: "aturde", valor: 1, texto: "Tilda canta, y el dragón se queda escuchando un turno entero." },
      { si: "consejo_edmund", acto: 4, efecto: "dano", valor: 10, texto: "Golpeáis justo donde dijo Edmund. Blando como una tarta." }],
    precios: [
      { si: "tilda_verdad", mult: 0.85 },
      { si: "tilda_regente", mult: 1.2 },
      { si: "aldea_quemada", mult: 1.15 }],
    finalOpciones: [
      { txt: "Coronar a Rodrigo, el bastardo", final: "corona_rodrigo", si: "rodrigo_corona|rodrigo_carga" },
      { txt: "Que reinen los dos hermanos", final: "corona_hermanos", si: ["principe", "!principe_herido", "rodrigo_duque|rodrigo_carga"] },
      { txt: "Que el pueblo elija rey en la plaza", final: "corona_balada", si: ["tilda_verdad|tilda_libre|tilda_escondida|tilda_a_salvo", "!tilda_muerta"] }],
    finales: {
      corona_rodrigo: { titulo: "El rey de las encinas", texto: [
        "Rodrigo se pone la corona con el sombrero debajo. «Hijo de nadie», dice el heraldo, y se corrige a tiempo: «Hijo del rey».",
        "Gobierna como un bandido honrado: cobra impuestos a los ricos y los reparte mal, pero los reparte. Los nobles le odian; las encinas, dicen, crecen más rectas."] },
      corona_hermanos: { titulo: "Dos coronas, un reino", texto: [
        "Aurel reina de día y Rodrigo, de noche, que es cuando pasan las cosas interesantes. Discuten en cada consejo y se abrazan en cada banquete.",
        "Valdren nunca ha estado tan bien gobernado ni ha tenido tantos dolores de cabeza. Las tartas siguen prohibidas."] },
      corona_balada: { titulo: "La balada del rey elegido", texto: [
        "Dejáis la corona en mitad de la plaza de Altamira y que elija el pueblo. Tilda canta mientras se cuentan los votos, a mano alzada y con mucho grito.",
        "Sale elegido un panadero. Reina bien, no envenena a nadie y hace unos bollos excelentes. La balada termina así. A Tilda le encanta el final."] } },
    codas: [
      { si: "tilda_muerta", texto: "La balada del príncipe de piedra se sigue cantando, pero nadie sabe ya quién la escribió. Vosotros sí." },
      { si: "tilda_libre|tilda_escondida|tilda_a_salvo", texto: "Tilda la juglaresa escribió doce baladas sobre vosotros. En nueve salís muy guapos. En las otras tres, salís como sois." },
      { si: "rodrigo_muerto", texto: "Rodrigo de las Encinas murió en las mazmorras de Varkhul. Sus bandidos dejan una bellota en vuestra puerta cada otoño." },
      { si: "rodrigo_rival", texto: "Rodrigo se proclamó rey de las Encinas, un reino de tres pinares y un molino. Os declara la guerra cada primavera, por tradición." },
      { si: "aurel_sabe", texto: "Aurel abrió los archivos de la corona y contó en voz alta todos los envenenamientos de su familia. Tardó tres días. Nadie le ha vuelto a ofrecer una copa." },
      { si: "aldea_quemada", texto: "La aldea que quemasteis por orden de la regente se reconstruyó con otro nombre: Ceniza. Os mandan una invitación cada año. No vais." }],
    cronica: {
      principe: "Sacasteis al príncipe Aurel del banquete y os convertisteis en sus protectores.", duquesa: "Os pusisteis al servicio de la duquesa Morwen.",
      copa: "Guardasteis la copa envenenada del rey.",
      tilda_verdad: "Pagasteis a Tilda la juglaresa para que cantara la verdad.", tilda_regente: "Dejasteis que Tilda cantara la versión de la regente.",
      aurel_publico: "Aurel dio la cara en el mercado de Hontanar.", aurel_oculto: "Mantuvisteis a Aurel escondido.", aurel_escucha: "Disfrazasteis a Aurel de juglar para que escuchara a su pueblo.",
      aldea_quemada: "Quemasteis una aldea por orden de la regente.", humo_falso: "Fingisteis quemar la aldea con un pajar ardiendo.",
      aurel_sabe: "Le contasteis a Aurel que su padre también envenenó al suyo.", sello_edmund: "Guardasteis el secreto de Edmund a cambio de su sello.",
      rodrigo_aliado: "Os aliasteis con Rodrigo de las Encinas, el bastardo del rey.", rodrigo_entregado: "Entregasteis a Rodrigo a la regencia por una recompensa.",
      rodrigo_duque: "Prometisteis a Rodrigo un ducado en nombre de su hermano.", rodrigo_corona: "Prometisteis a Rodrigo la corona.",
      rodrigo_rival: "Rechazasteis a Rodrigo y se convirtió en vuestro rival.", rodrigo_muerto: "Dejasteis morir a Rodrigo en las mazmorras de Varkhul.",
      rodrigo_carga: "Rodrigo y sus cuarenta espadas subieron al Pico con vosotros.",
      ruta_corte: "Os colasteis en la corte de medianoche con títulos de saldo.", ruta_campesinos: "Levantasteis a los campesinos de Varkhul.",
      retrato_amada: "Encontrasteis el retrato de la amada de Varkhul.", espejos_alba: "Subisteis cien espejos para meter el alba en el castillo.",
      tilda_escondida: "Escondisteis a Tilda de la regente.", tilda_presa: "Dejasteis a Tilda a su suerte.", tilda_libre: "Liberasteis a Tilda de la jaula de la regente.", tilda_muerta: "Pasasteis junto a la jaula de Tilda sin parar.",
      bastian: "Sir Bastian Roble os acompañó.", bastian_carga: "Sir Bastian cargó contra el dragón a vuestro lado.", bastian_traidor: "Sir Bastian hirió al príncipe y huyó.",
      sabotaje: "Saboteasteis las catapultas de la regente.", aldeas_avisadas: "Avisasteis a las aldeas de la ladera antes del asedio.",
      entregado: "Entregasteis al príncipe a la regente.", renegados: "Rompisteis con la regente.",
      cadena_rota: "Rompisteis la cadena de los pactos del dragón.", pacto_dragon: "El dragón, sin cadena, quiso poneros a prueba.",
      consejo_justo: "Aconsejasteis a Aurel que fuera un rey justo.", consejo_temido: "Aconsejasteis a Aurel que fuera un rey temido.",
      morwen_libre: "Liberasteis a la regente de la piedra en el Abismo."
    }
  });

  /* =====================================================================================
     5 · LA CARAVANA PERDIDA
     Secundarias: Bizco, el raquero de quince años · Berenguela y los carreteros de la caravana.
     Rumbo en el Acto III: por mar con los Tuertos o por tierra con los mercenarios de la Casa Pardo.
     ===================================================================================== */
  CAMPANAS.ampliar("caravana", {
    companeros: {
      bizco: { nombre: "Bizco", sprite: "mercader", desc: "Raquero de quince años con el parche mal puesto.", ataque: "Honda de raquero", tipo: "fisica", dado: [1, 8], combates: 4, coste: 0,
        texto: "Bizco se recoloca el parche: «Ya no soy de los Tuertos. Ahora soy de los vuestros. Si me queréis.»" }
    },
    trama: {
      0: [
        { id: "ca_bizco1", sec: "bizco", en: "camino", fila: 1, titulo: "El raquero de la farola", pista: "Una muchedumbre en la playa",
          texto: "Los aldeanos de la costa han atrapado a un raquero de los Tuertos: Bizco, quince años y un parche mal puesto. Lo van a colgar de la farola de la playa. Sois los náufragos: decidís vosotros.",
          opciones: [
            o("Que lo cuelguen", "Justicia de costa: rápida y sin papeles. Bizco no dice nada hasta el final.", { xp: 2, moral: -1, cmarca: "bizco_colgado" }),
            o("Soltarlo", "Bizco huye por la playa sin dar las gracias. Pero mira atrás dos veces.", { xp: 3, moral: 1, cmarca: "bizco_libre" }),
            t("Hacerlo vuestro soplón", CAR, 12, "«Os cuento dónde se esconden. Pero si se enteran, me cuelgan ellos.» Trato hecho.", { xp: 4, cmarca: "bizco_soplon" },
              "Bizco no se fía. Los aldeanos lo sueltan, refunfuñando.", { xp: 1, cmarca: "bizco_libre" })] },
        { id: "ca_cofre", en: "camino", fila: 2, titulo: "El cofre de los Pardo", pista: "Restos del naufragio en una cala",
          texto: "Entre los restos del naufragio, un cofre de la Casa Pardo con cartas selladas. Si las abrís, sabréis qué llevaba de verdad la caravana. Si no, os pagarán más por devolverlo intacto.",
          opciones: [
            t("Abrir las cartas con cuidado", INT, 12, "Facturas de un huevo de dragón comprado a los kobolds. Y una carta que no debería estar ahí: «{pista}»", { cpista: 1, xp: 4, cmarca: "cartas_pardo" },
              "El lacre se rompe. Se nota muchísimo.", { xp: 1, cmarca: "cartas_pardo" }),
            o("Devolverlo intacto a Tobías", "Tobías os da las gracias demasiado rápido y os paga demasiado bien.", { oro: 12, xp: 2, cmarca: "cofre_devuelto" }),
            o("Vendérselo a un trapero", "Os paga poco y sonríe mucho. Alguien le pagará más por esas cartas.", { oro: 8, cmarca: "cofre_vendido" })],
          salta: { texto: "El cofre de la Casa Pardo se quedó en la cala. Un trapero lo vendió a los Tuertos de la Niebla días después.", cmarca: "cofre_vendido" } }],
      1: [
        { id: "ca_kobolds", en: "camino", fila: 3, titulo: "Los vendedores del huevo", pista: "Monedas que tintinean en un nicho",
          texto: "Tres kobolds cuentan monedas de la Casa Pardo en un rincón de la cripta. Ellos robaron el huevo a la dragona y lo vendieron. Tiemblan al veros. «¡La madre nos quemará! ¡Ayudadnos!»",
          opciones: [
            o("Prometer que la dragona sabrá la verdad", "Os besan las botas y os dan un mapa de los túneles del Pico.", { xp: 4, cmarca: "kobolds_testigos" }),
            o("Quitarles el oro", "Pardo pagó con oro robado; ahora es vuestro. Los kobolds lloran en kobold.", { oro: 15, moral: -1, cmarca: "kobolds_robados" }),
            t("Llevarlos en un saco como prueba", FUE, 12, "Chillan todo el camino, pero son la prueba de quién robó el huevo.", { xp: 4, cmarca: ["kobolds_saco", "kobolds_testigos"] }, "Se os escapan entre las piernas.", { xp: 1 })] },
        { id: "ca_berenguela1", sec: "berenguela", si: "carreteros", en: "camino", fila: 4, titulo: "Berenguela cobra", pista: "Látigos de carretero restallando",
          texto: "Berenguela, la jefa de los carreteros que liberasteis, os alcanza con los suyos. «La Casa Pardo nos debe tres meses. Si no pagan los Pardo, que pague alguien. ¿Nos ayudáis a cobrar?»",
          opciones: [
            o("Pagarles de vuestro bolsillo (−8 po c/u)", "Berenguela muerde una moneda y sonríe. «Esto no se olvida.»", { oro: -8, xp: 4, moral: 1, cmarca: "berenguela_socia" }),
            o("Prometer que cobrarán de los Pardo", "«Promesas de náufrago.» Os seguirán. De momento.", { xp: 2, cmarca: "berenguela_promesa" }),
            o("Que se busquen la vida", "Berenguela escupe en el suelo. Los carreteros se van por su cuenta.", { xp: 1, cmarca: "berenguela_ida" })] },
        { id: "ca_bizco2", sec: "bizco", si: "bizco_soplon|bizco_libre|bizco_colgado", en: "camino", fila: 4, titulo: "El escondite de los Tuertos", pista: "Una linterna tuerta en un nicho",
          texto: "Bizco os espera en la cripta, con el parche al revés. «Los Tuertos guardan el botín en el tercer nicho de la izquierda. Si me ven con vosotros, estoy muerto.»",
          opciones: [
            o("Saquear el escondite", "Oro, armas y una linterna tuerta. Bizco se queda temblando, pero orgulloso.", { oro: 15, xp: 3, cmarca: "escondite" }),
            o("Dejarlo e ir a lo vuestro", "Bizco suspira. Hoy no muere nadie por vosotros.", { xp: 3, moral: 1, cmarca: "bizco_protegido" })],
          variantes: [
            { si: "bizco_libre", titulo: "Un regalo en la cripta",
              texto: "Una bolsa aparece a vuestros pies con una nota mal escrita: «Por la farola. B.». Dentro, monedas y una linterna con el ojo tuerto tachado.",
              opciones: [o("Guardarla", "Porque soltasteis a Bizco en la playa, ahora tenéis un amigo entre los Tuertos.", { oro: 10, xp: 2, cmarca: "regalo_bizco" })] },
            { si: "bizco_colgado", titulo: "Una linterna con nombre",
              texto: "En la cripta, los Tuertos han dejado una linterna encendida con un nombre escrito: «Bizco». Y debajo: «Os vamos a cobrar la farola».",
              opciones: [o("Apagarla", "La apagáis. El humo huele a amenaza.", { xp: 1, cmarca: "tuertos_venganza" })] }] }],
      2: [
        { id: "ca_barco1", si: "ruta_tuertos", en: "camino", fila: 2, titulo: "Grumetes del Niebla Negra", pista: "Un barco con velas grises en el muelle",
          texto: "En la bodega del Niebla Negra os contratan de grumetes. El contramaestre, un tuerto con dos parches, os mira con el ojo que no tiene. «¿Os conozco?»",
          opciones: [
            t("Disimular", CAR, 12, "Le contáis que sois primos de un tuerto de Puerto Sal. Se emociona. Ahora sois familia.", { xp: 4, cmarca: "grumetes" }, "No cuela. Pelea en cubierta.", { combate: "goblin" }),
            o("Que Bizco responda por vosotros", "«Son de los míos.» Bizco miente fatal, pero el contramaestre tiene mucha prisa.", { xp: 5, cmarca: "grumetes" }, { si: "bizco_soplon|regalo_bizco|bizco_protegido|escondite" }),
            o("Sabotear el barco", "Un agujero pequeño en el casco. Llegarán al castillo… hundiéndose.", { xp: 4, cmarca: "barco_hundido" })] },
        { id: "ca_barco2", si: "ruta_tuertos", en: "medio", titulo: "El del parche de plata",
          texto: "El jefe de los Tuertos, el del parche de plata, os cita en su camarote. «Sé quiénes sois. Ayudadme a cobrarle a Varkhul el doble y os dejo el huevo cuando acabemos.»",
          opciones: [
            o("Aceptar el trato", "Choca la mano con un guante de plata. Sois socios de los Tuertos. Qué miedo.", { xp: 4, cmarca: "socios_tuertos" }),
            t("Fingir que aceptáis", CAR, 13, "Socios, de boquilla. Él tampoco se fía, pero os deja en paz.", { xp: 5, cmarca: "trato_falso" }, "Os pilla mintiendo y os encierra en la bodega.", { almaTodos: -3 }),
            o("Robarle el parche mientras duerme", "Sin su parche de plata no puede mandar: es la tradición. Mañana, caos.", { xp: 5, cmarca: "parche_robado" })] },
        { id: "ca_merc1", si: "ruta_pardo", en: "camino", fila: 2, titulo: "Los mercenarios de la Casa Pardo", pista: "Libreas pardas junto a una hoguera",
          texto: "Cuarenta mercenarios con la librea de los Pardo y un capitán, Gil Ferrán, que cobra por días. «Me pagan para recuperar telas. Si es otra cosa, cuesta el triple.»",
          opciones: [
            o("Contarle lo del huevo", "Gil Ferrán silba. «Un dragón. El triple, y por adelantado.» Os sigue igual: le puede la curiosidad.", { xp: 3, cmarca: "ferran_sabe" }),
            o("Callar", "Telas. Muchas telas. Todos sonríen. Nadie se lo cree.", { xp: 2 }),
            o("Enseñarle las cartas de los Pardo", "Lee las facturas del huevo y se pone blanco. «Esto vale más que mi sueldo.» Ahora trabaja para vosotros.", { xp: 5, cmarca: "ferran_vuestro" }, { si: "cartas_pardo" })] },
        { id: "ca_merc2", si: "ruta_pardo", en: "medio", titulo: "El asalto a la muralla",
          texto: "Los mercenarios plantan escalas contra la muralla. Gil Ferrán os deja elegir: entrar los primeros, con gloria y flechas, o los últimos, con vida y sin gloria.",
          opciones: [
            t("Entrar los primeros", FUE, 13, "Llegáis arriba antes que nadie. Los guardias de Varkhul huyen.", { xp: 6, cmarca: "muralla" }, "Una flecha, dos, tres. Llegáis, pero agujereados.", { almaTodos: -3, cmarca: "muralla" }),
            o("Entrar los últimos", "Los mercenarios os abren paso. Os miran con desprecio. Vivos, eso sí.", { xp: 2 }),
            o("Colarse por la poterna", "Mientras todos miran las escalas, vosotros entráis por la puerta de servicio.", { xp: 5, cmarca: "poterna" })] },
        { id: "ca_berenguela2", sec: "berenguela", si: "berenguela_socia|berenguela_promesa", en: "camino", fila: 4, titulo: "Sacos de harina", pista: "Carros de harina camino del castillo",
          texto: "Berenguela y los suyos llevan carros al castillo. «Si queréis, os metemos dentro entre sacos de harina. Para eso están las socias.»",
          opciones: [
            o("Entrar entre la harina", "Estornudáis blanco durante horas. Pero estáis dentro, y nadie os ha visto.", { xp: 4, cmarca: "harina" }),
            o("Que se alejen del castillo", "«Como digáis.» Berenguela parece aliviada.", { xp: 2, moral: 1 })],
          variantes: [{ si: "berenguela_promesa", titulo: "La deuda de Berenguela",
            texto: "Berenguela os corta el paso. «Los Pardo no han pagado. Vosotros lo prometisteis. Pagadnos ahora o nos vamos con los Tuertos, que pagan.»",
            opciones: [
              o("Pagar ahora (−10 po c/u)", "Berenguela cuenta las monedas despacio. «Socias, entonces.»", { oro: -10, xp: 3, cquita: "berenguela_promesa", cmarca: "berenguela_socia" }),
              o("No tenéis con qué pagar", "Berenguela se va con los suyos. Los Tuertos tienen ahora cuarenta carreteros más.", { xp: 1, cquita: "berenguela_promesa", cmarca: "berenguela_tuertos" })] }] }],
      3: [
        { id: "ca_juicio", en: "intro", titulo: "El juicio de los kobolds",
          texto: "En la ladera, los kobolds de la dragona juzgan el robo del huevo. Han traído a Tobías Pardo atado. Necesitan un testigo humano. Os miran a vosotros.",
          opciones: [
            o("Acusar a la Casa Pardo", "Tobías llora. Los kobolds aplauden. La dragona, en la cima, lo oye todo.", { xp: 4, cmarca: "pardo_acusada" }),
            o("Defender a Tobías", "«Él no robó el huevo: lo compró su padre.» Los kobolds discuten. Tobías os mira como a dioses.", { xp: 4, moral: 1, cmarca: "tobias_defendido" }),
            o("Sacar a los kobolds del saco", "Los vendedores del huevo confiesan entre chillidos. La dragona sabrá toda la verdad.", { xp: 6, cmarca: "verdad_madre" }, { si: "kobolds_saco" }),
            o("Contar lo de los vendedores", "Os creen a medias. La dragona, quizá del todo.", { xp: 4, cmarca: "verdad_madre" }, { si: ["kobolds_testigos", "!kobolds_saco"] })] },
        { id: "ca_bizco3", sec: "bizco", si: "bizco_soplon|bizco_protegido|escondite|regalo_bizco|tuertos_venganza", en: "jefe", titulo: "La señal de los Tuertos",
          texto: "Bizco aparece en la ladera con una linterna. «Sé la señal de los Tuertos para retirarse. Si la hago, os dejan solos con la dragona. Si me ven, me matan.»",
          opciones: [
            o("Que haga la señal", "La linterna parpadea tres veces y los Tuertos se retiran ladera abajo. Bizco sonríe, blanco como el papel.", { xp: 5, cmarca: "senal_bizco" }),
            o("Que no se arriesgue", "«Gracias.» Se queda a vuestro lado, con la linterna apagada.", { xp: 3, moral: 1, cmarca: "bizco_salvado", companero: "bizco" })],
          variantes: [
            { si: "tuertos_venganza", titulo: "La deuda de la farola",
              texto: "Los Tuertos os esperan ante el nido con las linternas apagadas. «Por la farola de Bizco», dice uno. No hace falta decir más.",
              opciones: [o("Prepararse", "Porque dejasteis colgar a Bizco, los Tuertos pelearán contra vosotros junto a la dragona.", { cmarca: "emboscada_tuertos" })] },
            { si: "regalo_bizco", titulo: "Bizco, sin parche",
              texto: "Bizco os espera en la ladera, ya sin parche. «Me salí de los Tuertos. Por la farola. ¿Puedo ir con vosotros?»",
              opciones: [
                o("Que venga", "Bizco sonríe con los dos ojos por primera vez.", { xp: 3, cmarca: "bizco_salvado", companero: "bizco" }),
                o("Que haga la señal de retirada antes", "Tres parpadeos de linterna. Los Tuertos se van. Bizco se queda.", { xp: 5, cmarca: ["senal_bizco", "bizco_salvado"] })] }] }],
      4: [
        { id: "ca_abismo", en: "intro", titulo: "El libro de clientes",
          texto: "En una cornisa, el libro de clientes del Ojo, con letra de contable: reyes, magos, la Casa Pardo… y una página en blanco con vuestro nombre arriba. Por si acaso.",
          opciones: [
            o("Arrancar vuestra página", "La hacéis una bola y la tiráis al vacío. El vacío la devuelve. La volvéis a tirar.", { xp: 4 }),
            t("Escribir «pagado» en todas", INT, 12, "El Ojo parpadea, confundido. La contabilidad del Abismo es muy estricta.", { xp: 6, cmarca: "pagado" }, "Se os acaba la tinta en la letra P.", { xp: 2 }),
            o("Arrancar la de la Casa Pardo", "Ahora los Pardo deben algo a alguien muy grande. Ya no es asunto vuestro.", { xp: 3, cmarca: "pardo_sin_deuda" })] }]
    },
    rumbos: {
      2: { titulo: "Cómo llegar al comprador", marcas: ["ruta_tuertos", "ruta_pardo"],
        texto: "El huevo está en el castillo de Varkhul. Los Tuertos le llevan otro cargamento por mar mañana: podéis embarcar como grumetes. O ir por tierra con los mercenarios que la Casa Pardo ha contratado para recuperar «sus telas».",
        opciones: [
          o("Por mar, con los Tuertos", "Os ponéis un pañuelo y cara de malos. Os sale natural.", { xp: 2, cmarca: "ruta_tuertos" }),
          o("Por tierra, con los Pardo", "Botas, barro y cuarenta mercenarios que cobran por días.", { xp: 2, cmarca: "ruta_pardo" })] } },
    jefes: {
      2: [
        { si: "ruta_tuertos", nombre: "Varkhul, cliente de los Tuertos", texto: "Varkhul recibe el cargamento en el muelle del castillo y os reconoce entre los grumetes. «Los Tuertos siempre me traen sorpresas. Esta no la había pedido.»",
          victoria: "Varkhul cae al agua del muelle y no vuelve a salir. El huevo rojo, envuelto en una red, late contra la borda." },
        { si: "ruta_pardo", nombre: "Varkhul, sitiado por los Pardo", texto: "Los mercenarios de la Casa Pardo golpean el portón. Varkhul acuna el huevo: «Mercaderes. Siempre reclamando lo que ellos mismos robaron».",
          victoria: "Varkhul cae y Gil Ferrán apunta en su libreta: «Día tres. Vampiro, muerto. Telas, ninguna». El huevo late sobre la alfombra." }],
      3: [{ si: ["verdad_madre", "!devuelto"], nombre: "Ignárax, la madre que sabe", texto: "La dragona baja mirando a los kobolds que robaron su huevo, no a vosotros. «Sé quién me robó. Aun así, habéis entrado en mi nido. Demostrad que merecéis salir.»",
        victoria: "La dragona cae, más cansada que vencida. «Basta», gruñe. Y, por primera vez, no os mira como a ladrones." }]
    },
    ayudas: [
      { si: "bizco_soplon", acto: 0, efecto: "aturde", valor: 1, texto: "Bizco os dijo por dónde pasa Pontazgo a contar monedas: lo pilláis de espaldas." },
      { si: "cofre_vendido", acto: 1, efecto: "fuerte", valor: 1, texto: "El Contable ha leído las cartas del cofre: sabe todo de vosotros." },
      { si: "escondite", acto: 1, efecto: "debilita", valor: 2, texto: "Sin su botín escondido, el Contable no cuadra las cuentas y se desconcentra." },
      { si: "grumetes", acto: 2, efecto: "aturde", valor: 1, texto: "Varkhul no reconoce a sus grumetes hasta el primer golpe." },
      { si: "barco_hundido", acto: 2, efecto: "debilita", valor: 2, texto: "Los refuerzos de los Tuertos llegan nadando. Y tarde." },
      { si: "socios_tuertos", acto: 2, efecto: "dano", valor: 8, texto: "Los Tuertos cobran el doble a Varkhul. A golpes." },
      { si: "parche_robado", acto: 2, efecto: "debilita", valor: 2, texto: "Sin jefe, los Tuertos no defienden a su cliente." },
      { si: "ferran_vuestro", acto: 2, efecto: "dano", valor: 10, texto: "Gil Ferrán y sus mercenarios cargan a vuestro lado." },
      { si: "muralla", acto: 2, efecto: "dano", valor: 6, texto: "Desde la muralla, los mercenarios disparan al salón." },
      { si: "poterna", acto: 2, efecto: "aturde", valor: 1, texto: "Entráis por la poterna, a espaldas del vampiro." },
      { si: "harina", acto: 2, efecto: "aturde", valor: 1, texto: "Salís de los sacos de harina como fantasmas: Varkhul se lleva un susto de muerte." },
      { si: "berenguela_socia", acto: 3, efecto: "dano", valor: 8, texto: "Los carreteros de Berenguela embisten a la dragona con un carro en llamas." },
      { si: "berenguela_tuertos", acto: 3, efecto: "fuerte", valor: 1, texto: "Los carreteros que os dejaron ahora trabajan para los Tuertos." },
      { si: "verdad_madre", acto: 3, efecto: "debilita", valor: 3, texto: "La dragona sabe que no fuisteis vosotros: pelea con la mitad de su rabia." },
      { si: "senal_bizco", acto: 3, efecto: "debilita", valor: 2, texto: "Los Tuertos se han retirado: la dragona pelea sola." },
      { si: "bizco_salvado", acto: 3, efecto: "dano", valor: 5, texto: "Bizco dispara su honda al ojo de la dragona." },
      { si: "emboscada_tuertos", acto: 3, efecto: "fuerte", valor: 2, texto: "Los Tuertos se vengan de lo de la farola." },
      { si: "pagado", acto: 4, efecto: "debilita", valor: 3, texto: "El Ojo revisa su contabilidad en mitad del combate." }],
    precios: [
      { si: "berenguela_socia", mult: 0.85 },
      { si: "cofre_devuelto", mult: 0.9 },
      { si: "pardo_acusada", mult: 1.15 }],
    finalOpciones: [
      { txt: "Regalar los carros a los carreteros", final: "caravana_cooperativa", si: "berenguela_socia" },
      { txt: "Llevar a la Casa Pardo ante la justicia", final: "caravana_juicio", si: ["verdad_madre|pardo_acusada", "cartas_pardo|kobolds_saco"] },
      { txt: "Encender un faro de verdad en la Costa Gris", final: "caravana_faro", si: "bizco_salvado|senal_bizco" }],
    finales: {
      caravana_cooperativa: { titulo: "La Cooperativa del Camino", texto: [
        "Regaláis los cuarenta carros a Berenguela y los suyos. Fundan la Cooperativa del Camino: llevan de todo, cobran justo y nunca, nunca, transportan huevos.",
        "La Casa Pardo os pone pleito. Lo pierde. El juez es primo de Berenguela, pero eso es lo de menos."] },
      caravana_juicio: { titulo: "Justicia de escamas", texto: [
        "La Casa Pardo se sienta en el banquillo por comprar un huevo de dragón robado. El tribunal lo preside, por primera vez, una dragona, con su cría sobre la mesa.",
        "La sentencia es breve: los Pardo pagan en oro lo que costó el huevo, y en vergüenza lo que costó el susto. Desde entonces, en Valdren nadie compra nada con escamas."] },
      caravana_faro: { titulo: "El faro de Bizco", texto: [
        "Con el oro de la caravana levantáis un faro de verdad en los acantilados de las luces falsas. Bizco es su farero: dice que, por fin, encender luces le sale a cuenta.",
        "Los barcos ya no naufragan en la Costa Gris. Los Tuertos se han quedado sin trabajo y se han hecho pescadores. Pescan fatal."] } },
    codas: [
      { si: "bizco_colgado", texto: "En la farola de la playa alguien pintó un ojo tuerto. Cada mañana lo borran. Cada noche vuelve a aparecer." },
      { si: "bizco_salvado", texto: "Bizco se quitó el parche para siempre. Resulta que veía perfectamente con los dos ojos. Era cosa de estilo." },
      { si: "berenguela_tuertos", texto: "Berenguela y sus carreteros hacen ahora contrabando para los Tuertos. Son los mejores. Les enseñasteis vosotros, sin querer." },
      { si: "kobolds_robados", texto: "Los tres kobolds a los que quitasteis el oro abrieron una casa de empeños. Os la tienen jurada, con intereses." },
      { si: "tobias_defendido", texto: "Tobías Pardo no olvidó que lo defendisteis ante los kobolds. Os escribe cada año pidiendo dinero prestado." },
      { si: "cartas_pardo", texto: "Las cartas de la Casa Pardo siguen en vuestro poder. Por si acaso. Los Pardo os mandan jamones por Navidad. Por si acaso." }],
    cronica: {
      tobias: "Sacasteis del mar a Tobías Pardo.", carga: "Rescatasteis la carga de la Casa Pardo.", raqueros: "Seguisteis a los raqueros hasta las luces falsas.",
      bizco_colgado: "Dejasteis que colgaran a Bizco, el raquero de quince años.", bizco_libre: "Soltasteis a Bizco en la playa.", bizco_soplon: "Hicisteis de Bizco vuestro soplón entre los Tuertos.",
      cartas_pardo: "Abristeis las cartas de la Casa Pardo y supisteis lo del huevo.", cofre_devuelto: "Devolvisteis el cofre de los Pardo sin abrirlo.", cofre_vendido: "El cofre de los Pardo acabó en manos de los Tuertos.",
      rasca: "Os asociasteis con Rasca Diezdedos.", rasca_enemiga: "Echasteis del camino a Rasca Diezdedos.", rasca_leal: "Rasca Diezdedos os fue leal hasta el final.", rasca_traidora: "Rasca Diezdedos os traicionó por el oro del vampiro.",
      carreteros: "Liberasteis a los carreteros atados en la cripta.", secreto: "Le sacasteis a Tobías el secreto del huevo.",
      kobolds_testigos: "Prometisteis a los kobolds vendedores que la dragona sabría la verdad.", kobolds_robados: "Les quitasteis el oro a los kobolds que vendieron el huevo.",
      berenguela_socia: "Pagasteis de vuestro bolsillo a Berenguela y sus carreteros.", berenguela_tuertos: "No pagasteis a los carreteros y se fueron con los Tuertos.", berenguela_ida: "Mandasteis a Berenguela a buscarse la vida.",
      escondite: "Saqueasteis el escondite de los Tuertos gracias a Bizco.", regalo_bizco: "Bizco os devolvió el favor de la farola.", tuertos_venganza: "Los Tuertos juraron cobraros la muerte de Bizco.",
      ruta_tuertos: "Os embarcasteis de grumetes en el barco de los Tuertos.", ruta_pardo: "Fuisteis al castillo con los mercenarios de la Casa Pardo.",
      socios_tuertos: "Os hicisteis socios del jefe de los Tuertos.", parche_robado: "Robasteis el parche de plata del jefe de los Tuertos.",
      ferran_vuestro: "Ganasteis para vuestra causa a Gil Ferrán y sus mercenarios.",
      huevo: "Os llevasteis el huevo rojo.", devuelto: "Devolvisteis el huevo a su madre.", escudo_huevo: "Usasteis el huevo de escudo contra su propia madre.",
      pardo_acusada: "Acusasteis a la Casa Pardo ante el tribunal de los kobolds.", tobias_defendido: "Defendisteis a Tobías ante los kobolds.", verdad_madre: "La dragona supo por vosotros quién le robó el huevo.",
      senal_bizco: "Bizco se jugó la vida haciendo la señal de retirada de los Tuertos.", bizco_salvado: "Bizco dejó los Tuertos y se quedó con vosotros.",
      sin_mercancia: "Arrojasteis al vacío la mercancía de los Tuertos.", socios_ojo: "Hicisteis negocios con el Ojo.", pagado: "Escribisteis «pagado» en el libro de clientes del Abismo."
    }
  });

  /* =====================================================================================
     6 · LA NOCHE SIN ESTRELLAS
     Secundarias: Estela, la niña que dibuja las estrellas que faltan · Pizco, el diablillo que quiere pan.
     Rumbo en el Acto IV: subir por el observatorio de Lady Selene o por las minas de los kobolds.
     ===================================================================================== */
  CAMPANAS.ampliar("estrellas", {
    trama: {
      0: [
        { id: "es_estela1", sec: "estela", en: "camino", fila: 1, titulo: "La niña que dibuja estrellas", pista: "Una niña sentada en un campo quemado",
          texto: "En un campo quemado, una niña dibuja con carbón en una tabla. «Pinto las que faltan, para que no se pierdan.» Se llama Estela. Sus dibujos son exactos. Demasiado exactos.",
          opciones: [
            o("Regalarle carboncillo y papel", "Estela os da las gracias con un dibujo: vosotros, con una estrella encima.", { xp: 3, moral: 1, cmarca: "estela" }),
            o("Comprarle un dibujo (−3 po c/u)", "Es un mapa del cielo de hace un mes. Precioso, y útil.", { oro: -3, xp: 3, cmarca: ["estela", "mapa_cielo"] }),
            o("Llevarla con su familia", "Su familia está con los refugiados del Grifo Tuerto. Os lo agradecen con pan.", { comida: 2, xp: 2, cmarca: "estela" })] },
        { id: "es_selene", en: "camino", fila: 2, titulo: "Los recolectores de Lady Selene", pista: "Un carro con librea azul junto a un cráter",
          texto: "Junto a un cráter, hombres de librea azul cargan una estrella caída en un carro. «Propiedad de Lady Selene Aubrac», dice el capataz. La estrella, aún tibia, zumba bajito.",
          opciones: [
            t("Impedírselo", FUE, 12, "Los recolectores huyen. La estrella se queda: os da calor una noche entera y se apaga contenta.", { xp: 4, curaPct: 0.2, cmarca: "selene_enemiga" }, "Son más de los que parecían.", { combate: "goblin" }),
            o("Venderles información (+8 po c/u)", "Les decís dónde cayó otra. El capataz paga y apunta vuestro nombre: «Amigos de la casa».", { oro: 8, moral: -1, cmarca: "selene_amiga" }),
            t("Leer el albarán del carro", INT, 12, "Lady Selene tiene ya treinta y una estrellas. Y algo más: «{pista}»", { cpista: 1, xp: 4 }, "Letra de capataz: ilegible.", { xp: 1 })],
          salta: { texto: "Nadie paró a los recolectores de Lady Selene. Su colección crece. El cielo, no.", cmarca: "selene_crece" } },
        { id: "es_pizco1", sec: "pizco", en: "camino", fila: 3, titulo: "Un diablillo en la olla", pista: "Olor a pan en una cocina abandonada",
          texto: "En una cocina abandonada, un diablillo pequeño devora una hogaza con la cara llena de miga. Al veros se mete en la olla. «¡Pizco no quiere volver! ¡Abajo no hay pan!»",
          opciones: [
            o("Darle más pan", "Pizco sale de la olla y os sigue a distancia, mordisqueando. Ha decidido que sois suyos.", { comida: -1, xp: 3, cmarca: "pizco" }),
            o("Echarlo a escobazos", "Pizco huye por la chimenea llorando ceniza.", { xp: 2 }),
            o("Vendérselo a Lady Selene", "Lady Selene paga bien por diablillos vivos. Pizco os mira desde la jaula.", { oro: 14, moral: -1, cmarca: "pizco_vendido" })] }],
      1: [
        { id: "es_estela2", sec: "estela", si: "estela", en: "camino", fila: 3, titulo: "Los dibujos de Estela", pista: "Dibujos de carbón en la pared de la cripta",
          texto: "Entre los refugiados de la cripta, Estela os enseña su último dibujo: estrellas que aún no han caído, con una cruz al lado. «Estas caerán mañana. Y esta, encima de un castillo.»",
          opciones: [
            o("Avisar a la gente", "Gracias a Estela, nadie está debajo cuando cae la siguiente. Os miran como a profetas.", { xp: 4, moral: 1, cmarca: "profecia_estela" }),
            t("Estudiar el patrón", INT, 13, "Las caídas siguen una línea: alguien las llama desde un sitio concreto. «{pista}»", { cpista: 1, xp: 5, cmarca: "profecia_estela" }, "Puntitos y cruces. Os perdéis.", { xp: 1 })] },
        { id: "es_coro", en: "camino", fila: 3, titulo: "El coro de los diablillos", pista: "Un himno horrible sube de lo hondo",
          texto: "En lo hondo de la cripta, cien diablillos ensayan un himno para el día en que se abra la puerta. Es horrible. Los dirige un diablillo con batuta de hueso: el Maestro Chirrío.",
          opciones: [
            t("Desafinar a propósito", CAR, 12, "Cantáis tan mal que el coro se desmorona. El Maestro Chirrío rompe la batuta, llorando.", { xp: 5, cmarca: "coro_roto" }, "Cantáis tan mal que les encanta. Os nombran solistas.", { xp: 2 }),
            t("Robarle la partitura", SAB, 12, "La partitura es la invocación de la puerta. Sin ella, Malakar tendrá que abrirla a pulso.", { xp: 5, cmarca: "partitura" }, "Chirrío os muerde.", { alma: -2 }),
            o("Escuchar hasta el final", "El himno termina con el nombre de quien les prometió las estrellas. Casi lo entendéis: «{pista}»", { cpista: 1, xp: 3 })] },
        { id: "es_pizco2", sec: "pizco", si: "pizco|pizco_vendido", en: "camino", fila: 4, titulo: "Pizco oye cantar", pista: "Un diablillo que tiembla detrás de una tumba",
          texto: "Pizco tiembla: oye cantar a los suyos. «Me llaman para volver. Si me dais vuestro nombre, me quedo aquí, atado a vosotros. Si no, bajaré con ellos.»",
          opciones: [
            o("Darle vuestro nombre", "Pizco lo repite tres veces y se le aclaran los cuernos. Ahora es vuestro. Y vosotros, un poco suyos.", { maxTodos: -1, xp: 5, cmarca: "pizco_anclado" }),
            o("Dejarle marchar", "Pizco se despide con la mano llena de miga y baja por una grieta. «Pizco no olvida el pan.»", { xp: 2, moral: 1, cmarca: "pizco_abajo" })],
          variantes: [{ si: "pizco_vendido", titulo: "Un diablillo con argolla",
            texto: "Entre los diablillos de la cripta, uno lleva una argolla de plata al cuello: Pizco, escapado de la colección de Lady Selene. «Pizco os vio. Pizco lo cuenta todo, arriba y abajo.»",
            opciones: [
              t("Pedirle perdón con pan", CAR, 13, "Pizco se come el pan, os mira mucho rato y se queda. Por el pan, no por vosotros.", { comida: -1, xp: 4, cquita: "pizco_vendido", cmarca: "pizco" },
                "Coge el pan y se va. Rencoroso y bien alimentado.", { comida: -1, cmarca: "pizco_rencor" }),
              o("Ignorarlo", "Pizco os enseña los dientes y desaparece.", { xp: 1, cmarca: "pizco_rencor" })] }] }],
      2: [
        { id: "es_astronomos", en: "camino", fila: 2, titulo: "Astrónomos en la mazmorra", pista: "Voces que recitan números tras una reja",
          texto: "En las mazmorras de Varkhul hay tres astrónomos de la Academia: los encerró por mirar al cielo sin permiso. «Sabemos devolver las estrellas», jura el más viejo, «pero nos hace falta el telescopio de la torre.»",
          opciones: [
            t("Liberarlos y robar el telescopio", SAB, 13, "Salís con tres viejos y un telescopio de bronce. Os bendicen en latín y en gnomo.", { xp: 5, cmarca: "astronomos" }, "Liberáis a los astrónomos. El telescopio se queda.", { xp: 2, cmarca: "astronomos_libres" }),
            o("Liberarlos sin más", "Se escurren por el foso como pueden. Uno os deja su libreta.", { xp: 3, cpista: 1, cmarca: "astronomos_libres" }),
            o("Dejarlos: no hay tiempo", "Os gritan coordenadas mientras os alejáis.", { xp: 1 })] },
        { id: "es_estela3", sec: "estela", si: "estela", en: "camino", fila: 4, titulo: "Estela y el vampiro", pista: "Una ventana iluminada en la torre",
          texto: "Varkhul se ha fijado en Estela: ve las estrellas incluso a oscuras. «Dejadla en mi corte y abriré las puertas a todos los refugiados. Tendrá libros, velas y la mejor vista del reino.»",
          opciones: [
            o("Aceptar: los refugiados entran", "Cien personas entran al calor. Estela se queda en la torre del vampiro, mirando por la ventana.", { xp: 4, cmarca: ["refugiados_dentro", "estela_torre"] }),
            o("Negarse y llevarla con vosotros", "Estela os coge de la mano. Los refugiados se quedan fuera, al frío. Alguno os mira mal.", { xp: 3, cmarca: "estela_con" }),
            t("Que decida Estela", CAR, 12, "Lo piensa como una adulta. «Me quedo si me dejan dibujar. Y vuelvo cuando vuelvan las estrellas.» Varkhul acepta, divertido.", { xp: 5, cmarca: ["refugiados_dentro", "estela_torre", "estela_decide"] },
              "Estela llora y se esconde detrás de vosotros. Decisión tomada.", { xp: 2, cmarca: "estela_con" })] }],
      3: [
        { id: "es_observatorio", si: "ruta_observatorio", en: "camino", fila: 2, titulo: "El observatorio de Lady Selene", pista: "Una cúpula en la ladera norte",
          texto: "Lady Selene Aubrac os recibe con té y una sonrisa de catálogo. «Mi colección está casi completa. Me falta la estrella más grande: la que duerme dentro del dragón.»",
          variantes: [{ si: "selene_enemiga", texto: "Lady Selene Aubrac os recibe sin té. «Los que me quitaron una estrella en el bosque. ¿Venís a robarme otra?» Detrás de ella, la cúpula zumba." }],
          opciones: [
            t("Registrar el observatorio", SAB, 13, "En el sótano, treinta estrellas en jaulas. Abrís las jaulas: suben zumbando por la cúpula.", { xp: 6, cmarca: "jaulas_abiertas" }, "Los criados os echan a escobazos.", { almaTodos: -2 }),
            o("Aceptar el té y escuchar", "Entre sorbo y sorbo, Lady Selene habla de más: «{pista}»", { cpista: 1, xp: 4 }),
            o("Venderle la estrella del dragón", "Os paga por adelantado. Mucho. Si ganáis, tendréis que entregársela.", { oro: 25, moral: -1, cmarca: "pacto_selene" })] },
        { id: "es_telescopio", si: "ruta_observatorio", en: "medio", titulo: "El gran telescopio",
          texto: "Desde la cúpula se ve el Pico entero: el dragón, la grieta y siete estrellas temblando encima. El gran telescopio apunta al sello. Con él se puede mirar… o disparar luz.",
          opciones: [
            t("Disparar luz al sello", INT, 13, "Un rayo de estrella cruza el cielo y se clava en el dragón. La voz de dentro grita.", { xp: 6, cmarca: "rayo" }, "El rayo sale torcido y quema un pinar.", { xp: 2 }),
            o("Romper el telescopio", "Nadie volverá a calcular una caída desde aquí.", { xp: 4, cmarca: "cartas_quemadas" })] },
        { id: "es_minas", si: "ruta_minas", en: "camino", fila: 2, titulo: "Los kobolds aterrados", pista: "Velas en la boca de una mina",
          texto: "En las minas se esconden cientos de kobolds. «¡El señor tiene ojos que no son suyos!» Su jefa, la vieja Rascarrocas, os ofrece guías a cambio de una promesa: salvar al dragón si se puede.",
          opciones: [
            o("Prometerlo", "Rascarrocas os da un guía con una vela en la cabeza.", { xp: 4, cmarca: "kobolds_guia" }),
            t("Convencerles de luchar", CAR, 13, "Rascarrocas se lo piensa y saca una lanza. Cien kobolds la imitan.", { xp: 5, cmarca: "kobolds_luchan" }, "Se esconden más hondo.", { xp: 1 }),
            o("Pasar sin ellos", "Os perdéis tres veces. A la cuarta, salís.", { almaTodos: -2, xp: 2 })] },
        { id: "es_estrella_mina", si: "ruta_minas", en: "medio", titulo: "La estrella enferma",
          texto: "En la mina más honda, los kobolds guardan una estrella que el dragón escupió, enferma de ojos. «Si se rompe, los ojos se van. Pero también la estrella.»",
          opciones: [
            o("Romperla", "Un fogonazo y un grito lejano en el Pico. Unos cuantos ojos del dragón se cierran.", { xp: 5, moral: -1, cmarca: "ojos_menos" }),
            o("Curarla con la esquirla", "La esquirla y la estrella se reconocen. La estrella sana y los ojos se apagan solos.", { xp: 7, cquita: "esquirla", cmarca: ["ojos_menos", "estrella_curada"] }, { si: "esquirla" }),
            o("Dejarla en paz", "No sabéis qué es. Mejor no tocar lo que no se entiende.", { xp: 2 })] },
        { id: "es_estela4", sec: "estela", si: "estela_torre|estela_con", en: "camino", fila: 4, titulo: "El dibujo del sello", pista: "Un cuervo con un papel en el pico",
          texto: "Un cuervo de Varkhul os trae un dibujo de Estela desde la torre: el sello del dragón, con un ojo pequeño marcado en rojo. Detrás: «Ese es el que manda. Volved a por mí».",
          opciones: [o("Guardar el dibujo", "Porque Estela se quedó a dibujar, sabéis dónde golpear.", { xp: 4, cmarca: "ojo_maestro" })],
          variantes: [{ si: "estela_con", texto: "Estela dibuja el sello del dragón sin haberlo visto: un círculo de ojos y uno más pequeño, abajo a la izquierda. «Ese es el que manda. Si lo cerráis, los demás se duermen.»",
            opciones: [o("Memorizar el dibujo", "Porque os llevasteis a Estela, sabéis dónde golpear.", { xp: 5, cmarca: "ojo_maestro" })] }] },
        { id: "es_pizco3", sec: "pizco", si: "pizco_anclado|pizco_abajo|pizco_rencor|pizco", en: "jefe", titulo: "Pizco chilla",
          texto: "Pizco os sigue hasta la cueva, mordisqueando pan. «Pizco no sabe pelear. Pizco sabe chillar.» Y chilla a los ojos del dragón, muy fuerte.",
          opciones: [o("Taparse los oídos", "Los ojos del dragón parpadean, molestos.", { xp: 3, cmarca: "chillido" })],
          variantes: [
            { si: "pizco_anclado", titulo: "Pizco habla con los ojos",
              texto: "Pizco se os sube al hombro ante la cueva. «Pizco conoce a los ojos: son primos lejanos. Pizco puede pedirles que miren a otro lado. Un ratito.»",
              opciones: [o("Que se lo pida", "Porque le disteis vuestro nombre, Pizco puede hablar con lo de abajo como uno más.", { xp: 5, cmarca: "ojos_distraidos" })] },
            { si: "pizco_abajo", titulo: "Pizco no olvida el pan",
              texto: "Una voz conocida sale de una grieta, con la boca llena: «¡Pizco no olvida el pan!». Un puñado de diablillos sube y se pone de vuestra parte, chillando.",
              opciones: [o("Aceptar la ayuda", "Diablillos aliados. Quién lo iba a decir.", { xp: 4, cmarca: "diablillos_aliados" })] },
            { si: "pizco_rencor", titulo: "Un chivato en el lomo",
              texto: "Pizco aparece en el lomo del dragón chillando a todos los ojos a la vez: «¡Ahí están! ¡Los que venden diablillos!».",
              opciones: [o("Maldecir vuestra suerte", "Porque lo vendisteis a Lady Selene, hoy Pizco os la devuelve.", { cmarca: "pizco_chivato" })] }] }],
      4: [
        { id: "es_abismo", en: "intro", titulo: "Una estrella pequeña",
          texto: "En el vacío flota una estrella diminuta, más joven que las demás, con forma de dibujo infantil.",
          variantes: [{ si: "estela", texto: "En el vacío flota una estrella diminuta: la que Estela dibujó con una cruz y una nota, «Esta no debe caer». Ha caído." }],
          opciones: [
            t("Lanzarla hacia arriba", FUE, 13, "Sube como un corcho. En Villabruma, alguien la señala y aplaude.", { xp: 6, cmarca: "estrella_estela" }, "Vuelve a caer. Paciencia.", { xp: 2 }),
            o("Guardarla en el bolsillo", "Calienta como un gato dormido.", { pm: 4, xp: 3, cmarca: "estrella" })] }]
    },
    rumbos: {
      3: { titulo: "Dos caminos al Pico", marcas: ["ruta_observatorio", "ruta_minas"],
        texto: "Hay dos caminos hasta el dragón: el observatorio de Lady Selene, en la ladera norte, desde donde se calculan las caídas; o las minas enanas, donde los kobolds del dragón se esconden aterrados.",
        opciones: [
          o("Por el observatorio", "Subís hacia la cúpula. Hay luz, té y una mujer que colecciona cielos.", { xp: 2, cmarca: "ruta_observatorio" }),
          o("Por las minas", "Bajáis para subir. Así son las montañas.", { xp: 2, cmarca: "ruta_minas" })] } },
    jefes: {
      3: [
        { si: "ruta_observatorio", nombre: "Ignárax, bajo el telescopio", texto: "Desde el observatorio visteis cada ojo de sus escamas. Al llegar, los ojos también os ven a vosotros. «No puedo… parar…»",
          victoria: "Ignárax cae y os mira con sus propios ojos por última vez. «Bajad. Cerradlo.» Arriba, en la cúpula, el telescopio sigue apuntando." },
        { si: "ruta_minas", nombre: "Ignárax, en su madriguera", texto: "Salís de las minas justo bajo el vientre del dragón. Los ojos de sus escamas parpadean, sorprendidos. Ignárax, con la voz rota: «Rápido… antes de que miren».",
          victoria: "Ignárax cae. Los kobolds salen de las minas y le rodean en silencio. «Bajad. Cerradlo», dice. Bajo él, la grieta se abre." }]
    },
    ayudas: [
      { si: "selene_crece", acto: 0, efecto: "cura", valor: 6, texto: "Lady Selene paga al trol por cada estrella: está bien alimentado." },
      { si: "coro_roto", acto: 1, efecto: "debilita", valor: 2, texto: "Sin su coro, Malakar sostiene la puerta sin ánimo." },
      { si: "partitura", acto: 1, efecto: "maldice", valor: 99, texto: "Sin la partitura del himno, la puerta le pesa el doble." },
      { si: "astronomos", acto: 2, efecto: "dano", valor: 8, texto: "Los astrónomos apuntan el telescopio de bronce a una ventana: un rayo de estrella quema a Varkhul." },
      { si: "refugiados_dentro", acto: 2, efecto: "debilita", valor: 2, texto: "Con los refugiados dentro, el castillo ya no es solo suyo." },
      { si: "jaulas_abiertas", acto: 3, efecto: "dano", valor: 10, texto: "Las treinta estrellas liberadas caen sobre el dragón como una lluvia de luz." },
      { si: "rayo", acto: 3, efecto: "maldice", valor: 99, texto: "El rayo del telescopio dejó una herida de luz en el sello." },
      { si: "kobolds_luchan", acto: 3, efecto: "dano", valor: 8, texto: "¡Cien kobolds con lanzas cargan contra los ojos de su señor!" },
      { si: "kobolds_guia", acto: 3, efecto: "aturde", valor: 1, texto: "El guía kobold os saca justo debajo del dragón." },
      { si: "ojos_menos", acto: 3, efecto: "debilita", valor: 3, texto: "Con menos ojos, la voz del dragón se oye más débil." },
      { si: "ojos_distraidos", acto: 3, efecto: "aturde", valor: 1, texto: "Los ojos miran hacia otro lado. Un ratito, como prometió Pizco." },
      { si: "diablillos_aliados", acto: 3, efecto: "dano", valor: 6, texto: "Los diablillos amigos de Pizco muerden las alas del dragón." },
      { si: "chillido", acto: 3, efecto: "debilita", valor: 1, texto: "El chillido de Pizco aún zumba en las escamas." },
      { si: "pizco_chivato", acto: 3, efecto: "fuerte", valor: 2, texto: "Pizco os delató: los ojos os esperaban." },
      { si: "ojo_maestro", acto: 3, efecto: "dano", valor: 10, texto: "Golpeáis el ojo que dibujó Estela. Los demás parpadean, perdidos." },
      { si: "pacto_selene", acto: 4, efecto: "fuerte", valor: 1, texto: "El Ojo huele el oro de Lady Selene en vuestros bolsillos: sabe que sois de los que venden estrellas." },
      { si: "estrella_estela", acto: 4, efecto: "debilita", valor: 2, texto: "La estrella de Estela brilla arriba y al Ojo le molesta." }],
    precios: [
      { si: "selene_amiga", mult: 0.9 },
      { si: "selene_enemiga", mult: 1.1 },
      { si: "refugiados|refugiados_dentro", mult: 0.9 }],
    finalOpciones: [
      { txt: "Dibujar una constelación nueva con Estela", final: "estrellas_constelacion", si: "estela_con|estela_decide|profecia_estela" },
      { txt: "Cumplir el trato: la estrella del dragón para Lady Selene", final: "estrellas_selene", si: "pacto_selene" },
      { txt: "Dejar que Pizco cuide de la noche", final: "estrellas_pizco", si: "pizco_anclado|diablillos_aliados" }],
    finales: {
      estrellas_constelacion: { titulo: "La constelación de Estela", texto: [
        "Las estrellas vuelven al cielo, pero no donde estaban: Estela las coloca con su dibujo. Sale una figura nueva, con forma de grupo de aventureros discutiendo.",
        "Los astrónomos la llaman «Los Pesados». Estela la llama por vuestros nombres. Los marineros se orientan con ella y, curiosamente, nunca se pierden."] },
      estrellas_selene: { titulo: "La colección completa", texto: [
        "Entregáis la estrella del dragón a Lady Selene. Su colección está completa: treinta y dos estrellas en jaulas de cristal, en un salón sin ventanas.",
        "El cielo de Valdren se queda con lo poco que queda. Vosotros, con el oro. Las visitas al museo de Lady Selene son carísimas y se hacen siempre de noche, para que no se note lo que falta."] },
      estrellas_pizco: { titulo: "El guardián de la noche", texto: [
        "Pizco se queda en el Pico, sentado sobre la grieta, con una hogaza en cada mano. Cuando algo intenta subir, chilla. Funciona de maravilla.",
        "Le subís pan cada semana. A cambio, os ha puesto nombre a una estrella cada uno. Las suyas, todas, se llaman «Pan»."] } },
    codas: [
      { si: "estela_torre", texto: "Estela vivió un año en la torre de Varkhul, dibujando. Cuando volvieron las estrellas, bajó con un cuaderno lleno y no quiso contar nada del vampiro. Solo que leía muy bien en voz alta." },
      { si: "estela_con", texto: "Estela creció en los caminos, con vosotros. Ahora es la mejor cartógrafa de Valdren. Sus mapas tienen estrellas en los márgenes, siempre las que tocan." },
      { si: "pizco_vendido", texto: "Pizco escapó de la colección de Lady Selene comiéndose los barrotes, que eran de pan de jengibre. Fallo de diseño." },
      { si: "pizco_anclado", texto: "Cada vez que alguien dice vuestro nombre en voz alta, en algún sitio, un diablillo estornuda." },
      { si: "jaulas_abiertas", texto: "Lady Selene Aubrac abrió un museo de jaulas vacías. Dice que es arte conceptual. Cobra entrada." },
      { si: "kobolds_luchan", texto: "Los kobolds de Rascarrocas cuentan la batalla de los ojos cada invierno. Cada año, hay más kobolds en la historia y menos dragón." }],
    cronica: {
      bronca: "Peleasteis contra los diablillos en el Grifo Tuerto.", esquirla: "Arrancasteis una esquirla de la estrella caída.", refugiados: "Sacasteis a todo el mundo del Grifo Tuerto en llamas.",
      estela: "Conocisteis a Estela, la niña que dibuja las estrellas que faltan.", mapa_cielo: "Comprasteis a Estela un mapa del cielo de hace un mes.",
      selene_enemiga: "Impedisteis que los recolectores de Lady Selene se llevaran una estrella.", selene_amiga: "Vendisteis a Lady Selene el lugar de otra estrella caída.",
      selene_crece: "Dejasteis que la colección de Lady Selene siguiera creciendo.",
      pizco: "Disteis pan a Pizco, un diablillo que no quería volver abajo.", pizco_vendido: "Vendisteis a Pizco a la colección de Lady Selene.",
      corvo: "Corvo Miraestrellas viajó con vosotros.", corvo_enemigo: "Robasteis el telescopio a Corvo.", corvo_traidor: "Corvo os traicionó en el borde del Ojo.",
      profecia_estela: "Los dibujos de Estela salvaron a los refugiados de la siguiente caída.",
      coro_roto: "Desafinasteis a propósito y deshicisteis el coro de los diablillos.", partitura: "Robasteis la partitura del himno que abría la puerta.",
      pizco_anclado: "Le disteis vuestro nombre a Pizco para atarlo a este mundo.", pizco_abajo: "Dejasteis que Pizco volviera abajo con los suyos.", pizco_rencor: "Pizco no os perdonó que lo vendierais.",
      dibujo: "Una niña de la cripta os regaló un dibujo de las estrellas que faltan.", escolta_refugiados: "Los refugiados del Grifo Tuerto os siguieron hasta el castillo.",
      astronomos: "Liberasteis a los astrónomos de Varkhul con su telescopio de bronce.", astronomos_libres: "Liberasteis a los astrónomos encerrados por Varkhul.",
      refugiados_dentro: "Varkhul abrió sus puertas a los refugiados a cambio de quedarse con Estela.", estela_con: "Os negasteis a dejar a Estela con el vampiro.", estela_decide: "Dejasteis que Estela decidiera su destino.",
      alianza_varkhul: "Pactasteis con Varkhul contra el Abismo.", puertas: "Abristeis a la fuerza las puertas del castillo a los refugiados.",
      ruta_observatorio: "Subisteis al Pico por el observatorio de Lady Selene.", ruta_minas: "Subisteis al Pico por las minas de los kobolds.",
      jaulas_abiertas: "Abristeis las jaulas de las treinta estrellas de Lady Selene.", pacto_selene: "Vendisteis por adelantado la estrella del dragón a Lady Selene.",
      rayo: "Disparasteis luz de estrella al sello con el gran telescopio.", kobolds_luchan: "Convencisteis a los kobolds de luchar contra los ojos de su señor.",
      ojos_menos: "Rompisteis la estrella enferma que alimentaba los ojos del dragón.", estrella_curada: "Curasteis la estrella enferma con vuestra esquirla.",
      ojo_maestro: "El dibujo de Estela os enseñó qué ojo mandaba en el sello.",
      esquirla_clavada: "Clavasteis la esquirla en el sello del dragón.", telescopio: "Rompisteis el telescopio del invocador.", estrella_estela: "Devolvisteis al cielo la estrella de Estela."
    }
  });
})();
