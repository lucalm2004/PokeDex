/* Dados y Mazmorras · el género de las tiendas: consumibles con trucos, servicios, equipo nuevo,
   reliquias de partida (pasivas para todo el grupo), frases de cada tendero, premios tras los combates
   y el augurio del día. Solo datos: la lógica que los usa vive en juego.js. */
const TIENDA = (() => {
  "use strict";
  const O = DATOS.OBJETOS;

  /* uso: "combate" (se lanza en lugar de atacar), "mapa" (fuera de combate), "ambos" o "auto" (se gasta solo). */
  const CONSUMIBLES = {
    humo: { nombre: "Bomba de humo", tipo: "consumible", uso: "combate", precio: 18, rareza: "raro", desc: "Huis del combate sin perder nada. No sirve contra jefes." },
    gigante: { nombre: "Poción de gigante", tipo: "consumible", uso: "combate", precio: 22, rareza: "raro", desc: "Quien la bebe hace el doble de daño durante 2 turnos." },
    relampago: { nombre: "Pergamino de relámpago encadenado", tipo: "consumible", uso: "combate", precio: 30, rareza: "raro", desc: "3d8 de rayo a todos los enemigos. Puede paralizarlos." },
    acido: { nombre: "Frasco de ácido", tipo: "consumible", uso: "combate", precio: 14, rareza: "comun", desc: "2d6 de daño y el objetivo pierde 3 de CA hasta el final del combate." },
    escarcha: { nombre: "Bomba de escarcha", tipo: "consumible", uso: "combate", precio: 20, rareza: "raro", desc: "1d8 de frío y congela al objetivo un turno." },
    agua: { nombre: "Agua bendita", tipo: "consumible", uso: "combate", precio: 12, rareza: "comun", desc: "3d6 de daño sagrado. El doble contra no muertos." },
    escudo_perg: { nombre: "Pergamino de escudo", tipo: "consumible", uso: "combate", precio: 16, rareza: "comun", desc: "El próximo enemigo que actúe choca contra un muro de fuerza." },
    campanilla: { nombre: "Campanilla de resurrección", tipo: "consumible", uso: "ambos", precio: 35, rareza: "epico", desc: "Levanta a un caído con la mitad de sus PG. ¡También en combate!" },
    remedio: { nombre: "Remedio de hierbas", tipo: "consumible", uso: "ambos", precio: 10, rareza: "comun", desc: "Quita los estados malos del grupo y cura 5 PG a todos." },
    elixir: { nombre: "Elixir de maná", tipo: "consumible", uso: "ambos", precio: 18, rareza: "raro", desc: "Todo el grupo recupera el maná." },
    trebol: { nombre: "Trébol de cuatro hojas", tipo: "consumible", uso: "auto", precio: 14, rareza: "raro", desc: "Si un héroe saca 5 o menos en el d20, se gasta y repite la tirada." },
    dado: { nombre: "Dado trucado", tipo: "consumible", uso: "mapa", precio: 38, rareza: "epico", desc: "Prepáralo fuera de combate: tu próxima tirada de d20 será un 20 natural." },
    brujula: { nombre: "Brújula de la suerte", tipo: "consumible", uso: "mapa", precio: 20, rareza: "raro", desc: "Revela qué hay en todos los caminos de este acto." },
    mapa_tesoro: { nombre: "Mapa del tesoro", tipo: "consumible", uso: "mapa", precio: 22, rareza: "raro", desc: "Uno de los próximos caminos se convierte en un cofre." },
    cebo: { nombre: "Cebo de mímico", tipo: "consumible", uso: "mapa", precio: 16, rareza: "raro", desc: "Atrae a un mímico gordo: pelea ahora y suelta botín raro o mejor y mucho oro." },
    ganzua: { nombre: "Ganzúa maestra", tipo: "consumible", uso: "auto", precio: 12, rareza: "comun", desc: "El próximo cofre no es un mímico y trae un objeto de más." }
  };
  /* Servicios: se aplican al momento sobre quien paga (o el grupo). */
  const SERVICIOS = {
    afilar: { nombre: "Piedra de afilar", tipo: "servicio", efecto: "afilar", precio: 16, rareza: "comun", desc: "+1 al daño de tus armas (hasta +5)." },
    remaches: { nombre: "Refuerzo de armadura", tipo: "servicio", efecto: "remaches", precio: 18, rareza: "comun", desc: "+3 PG máximos para ti, para siempre." },
    tutor: { nombre: "Lección del maestro de armas", tipo: "servicio", efecto: "tutor", precio: 55, rareza: "epico", unico: true, desc: "Ganas un talento de tu árbol ahora mismo." },
    huevo: { nombre: "Huevo de dragoncito", tipo: "servicio", efecto: "mascota", mascota: "dragoncito", precio: 50, rareza: "epico", unico: true, desc: "Mascota que escupe fuego a todos los enemigos." },
    cesta: { nombre: "Gato negro en una cesta", tipo: "servicio", efecto: "mascota", mascota: "gato", precio: 22, rareza: "raro", unico: true, desc: "Mascota que araña y trae monedas tras cada combate." },
    contrato: { nombre: "Contrato de mercenaria", tipo: "servicio", efecto: "companero", companero: "ulrika", precio: 24, rareza: "raro", unico: true, desc: "Ulrika Mediaoreja lucha a vuestro lado 3 combates." }
  };
  /* Equipo nuevo con trucos propios (se vende en tiendas y aparece en el botín). */
  const EQUIPO = {
    trueno: { nombre: "Martillo del trueno", tipo: "arma", precio: 75, golpe: 1, fis: 3, especial: "trueno", rareza: "epico", desc: "+1 ataque y +3 físico. Cada golpe puede paralizar (25 %)." },
    sangrante: { nombre: "Daga sangrante", tipo: "arma", precio: 38, golpe: 2, fis: 1, especial: "sangre", rareza: "raro", desc: "+2 ataque. Tus golpes hacen sangrar (50 %)." },
    centinela: { nombre: "Cota del centinela", tipo: "armadura", precio: 60, ca: 2, alma: 3, especial: "centinela", rareza: "raro", desc: "+2 CA y +3 PG. En la primera ronda de cada combate, +3 CA más." },
    guantes_ladron: { nombre: "Guantes del ladrón", tipo: "talisman", precio: 42, ini: 1, especial: "ladron", rareza: "raro", desc: "+1 iniciativa. Cada golpe físico que das birla 1-3 po." },
    anillo_vampiro: { nombre: "Anillo vampírico", tipo: "talisman", precio: 85, especial: "anillo_vampiro", rareza: "epico", desc: "Te curas un 20 % de todo el daño que haces, sea del tipo que sea." },
    amuleto_espinas: { nombre: "Amuleto de espinas", tipo: "talisman", precio: 48, ca: 1, especial: "espinas", rareza: "raro", desc: "+1 CA. Quien te golpea recibe 2 de daño." }
  };
  /* Reliquias: una vez cogidas, valen para todo el grupo hasta el final de la partida. */
  const RELIQUIAS = {
    corazon: { nombre: "Corazón de trol", tipo: "reliquia", precio: 115, rareza: "raro", pas: { regen: 2 }, desc: "Todos recuperan 2 PG al empezar cada ronda." },
    caliz: { nombre: "Cáliz carmesí", tipo: "reliquia", precio: 105, rareza: "raro", desc: "Cada crítico cura 4 PG a quien lo hace." },
    alba: { nombre: "Escudo del alba", tipo: "reliquia", precio: 155, rareza: "epico", desc: "Cada combate empieza con un escudo: el primer enemigo que actúa no hace nada." },
    avaro: { nombre: "Moneda del avaro", tipo: "reliquia", precio: 90, rareza: "raro", desc: "+1 al daño por cada 50 po que lleve el héroe (máx. +4). Ahorrar también es pelear." },
    espinas: { nombre: "Corona de zarzas", tipo: "reliquia", precio: 100, rareza: "raro", desc: "Quien golpea a cualquier héroe recibe 2 de daño." },
    leguas: { nombre: "Botas de siete leguas", tipo: "reliquia", precio: 80, rareza: "comun", pas: { ini: 6 }, desc: "+6 a la iniciativa de todo el grupo: casi siempre actuáis primero." },
    colmillo: { nombre: "Colmillo de Varkhul", tipo: "reliquia", precio: 145, rareza: "epico", desc: "Los héroes se curan un 15 % del daño que hacen." },
    saco: { nombre: "Saco de monedas maldito", tipo: "reliquia", precio: 0, rareza: "raro", maldita: true, desc: "Al cogerlo: +60 po cada uno… y −5 PG máximos a todos, para siempre." },
    verdugo: { nombre: "Hacha del verdugo", tipo: "reliquia", precio: 125, rareza: "epico", desc: "Los enemigos (no jefes) con menos del 20 % de vida caen al primer golpe." },
    dado_hueso: { nombre: "Dado de hueso", tipo: "reliquia", precio: 110, rareza: "raro", pas: { critico: 1 }, desc: "Críticos con un número menos: 19 y 20." },
    pluma: { nombre: "Pluma de fénix", tipo: "reliquia", precio: 130, rareza: "epico", desc: "Una vez por acto, el primer héroe que cae se levanta con la mitad de sus PG." },
    tambor: { nombre: "Tambor de guerra", tipo: "reliquia", precio: 85, rareza: "comun", desc: "+3 al daño de todos en las dos primeras rondas de cada combate." },
    tasador: { nombre: "Ojo del tasador", tipo: "reliquia", precio: 70, rareza: "comun", desc: "Las tiendas tienen un artículo más y todo cuesta un 10 % menos." },
    cuerno: { nombre: "Cuerno de la abundancia", tipo: "reliquia", precio: 90, rareza: "raro", desc: "Tras cada combate, 40 % de encontrar un consumible." },
    arena: { nombre: "Arena de reloj", tipo: "reliquia", precio: 80, rareza: "comun", desc: "La energía de equipo empieza cada combate al 40 %." },
    linterna: { nombre: "Linterna del buscador", tipo: "reliquia", precio: 65, rareza: "comun", desc: "Veis qué hay en cada camino antes de elegir." },
    anteojos: { nombre: "Anteojos del erudito", tipo: "reliquia", precio: 80, rareza: "comun", desc: "+25 % de PX." },
    oportunista: { nombre: "Daga del oportunista", tipo: "reliquia", precio: 115, rareza: "raro", desc: "+40 % de daño contra enemigos con algún estado malo." },
    furia: { nombre: "Máscara de la furia", tipo: "reliquia", precio: 90, rareza: "raro", maldita: true, desc: "+3 al daño de todo el grupo, pero recibís 1 más por golpe." },
    raices: { nombre: "Raíces del roble", tipo: "reliquia", precio: 85, rareza: "comun", desc: "Al acabar cada combate, todos recuperan 5 PG." },
    piedra_mana: { nombre: "Piedra de maná", tipo: "reliquia", precio: 100, rareza: "raro", pas: { pm: 3, meditar: 1 }, desc: "+3 PM máximos y +1 PM cada ronda para todos." },
    herradura: { nombre: "Herradura de plata", tipo: "reliquia", precio: 65, rareza: "comun", desc: "+2 a las tiradas de los sucesos y +10 % de oro." },
    estandarte: { nombre: "Estandarte del capitán", tipo: "reliquia", precio: 170, rareza: "legendario", desc: "+2 para atacar y +2 al daño mientras nadie del grupo haya caído en el combate." }
  };
  Object.assign(O, CONSUMIBLES, SERVICIOS, EQUIPO, RELIQUIAS);
  /* El equipo nuevo también sale en el botín de cada acto. */
  const BOTIN = DATOS.BOTIN;
  [["sangrante", "guantes_ladron"], ["sangrante", "amuleto_espinas", "centinela", "guantes_ladron"], ["trueno", "centinela", "amuleto_espinas", "anillo_vampiro"], ["trueno", "anillo_vampiro"], ["trueno", "anillo_vampiro"]]
    .forEach((l, i) => { if (BOTIN[i]) BOTIN[i].push(...l); });

  const USO_COMBATE = ["pocion", "superior", "fuego", "sueno"].concat(Object.keys(CONSUMIBLES).filter(k => CONSUMIBLES[k].uso === "combate" || CONSUMIBLES[k].uso === "ambos"));
  const USO_MAPA = Object.keys(CONSUMIBLES).filter(k => CONSUMIBLES[k].uso === "mapa" || CONSUMIBLES[k].uso === "ambos");
  /* Todo lo que puede llevar el zurrón, en el orden en que se enseña. */
  const ZURRON = ["racion", "pocion", "superior", "bendicion", "fuego", "sueno"].concat(Object.keys(CONSUMIBLES));
  O.racion.rareza = "comun"; O.pocion.rareza = "comun"; O.bendicion.rareza = "comun"; O.superior.rareza = "raro"; O.fuego.rareza = "raro"; O.sueno.rareza = "raro"; O.posada.rareza = "comun";

  /* Género de cada tendero: qué le gusta vender más y cómo habla. */
  const TENDEROS = {
    villa: {
      gusta: ["remedio", "agua", "trebol", "ganzua", "brujula", "afilar", "cesta"],
      compra: ["«¡Buena elección! Mi abuela la usaba para espantar trols.»", "«Vendido. Y no se aceptan devoluciones, que nos conocemos.»", "«Eso os salvará el pellejo. O casi.»"],
      pobre: ["«Con esas monedas no compráis ni el envoltorio, cielo.»", "«Volved cuando os pesen más los bolsillos.»"],
      vende: ["«Hmm… Un poco usado. Os doy la mitad, y es generosidad.»", "«Esto lo revendo mañana al doble. Digo… ¡qué pena me da!»"],
      renovar: ["«Esperad, que tengo más cosas en el carro de atrás.»", "«¡Mozo! Saca lo del sótano.»"],
      oferta: "«Hoy, por ser vosotros, esto va regalado. Bueno, casi.»",
      reliquia: ["«Eso no lo enseño a cualquiera. Viene de muy lejos.»"],
      adios: ["«¡Volved vivos, que me debéis la propina!»"]
    },
    gnomo: {
      gusta: ["humo", "acido", "escarcha", "relampago", "elixir", "gigante", "huevo"],
      compra: ["«¡Ja! Esa no explota. Casi nunca.»", "«Probada en mi primo. Sigue vivo. Más o menos.»", "«¡Ciencia embotellada! No la agitéis.»"],
      pobre: ["«La ciencia es cara, amigos. Muy cara.»", "«¿Me pagáis en entusiasmo? No, gracias.»"],
      vende: ["«¡Piezas! Me encantan las piezas. Lo desmonto esta noche.»", "«Esto hace tic-tac… ah, no, era yo.»"],
      renovar: ["«¡Un momento! Acabo de inventar otra cosa.»", "«Dadme un minuto, que mezclo un par de frascos… ¡listo!»"],
      oferta: "«¡Liquidación! Un experimento fallido… que funciona de maravilla.»",
      reliquia: ["«Encontré esto en una mazmorra. No preguntéis en cuál.»"],
      adios: ["«Si algo explota, no fui yo.»"]
    },
    forja: {
      gusta: ["afilar", "remaches", "escudo_perg", "tutor", "acido", "campanilla"],
      compra: ["«Acero enano. Durará más que vosotros.»", "«Buen ojo. Eso lo forjé con mis propias manos.»", "«¡Ja! Ahora sí parecéis guerreros.»"],
      pobre: ["«El buen acero se paga en oro, no en promesas.»", "«Sin monedas no hay martillo, amigo.»"],
      vende: ["«Esto es chatarra humana. Te doy lo que vale el hierro.»", "«Lo fundiré para algo útil.»"],
      renovar: ["«Avivo la forja y os saco otra hornada.»", "«¡Thrain! ¡Trae lo del yunque grande!»"],
      oferta: "«Esta pieza tiene un defecto que solo veo yo. Os la dejo barata.»",
      reliquia: ["«Esto lo dejó un rey enano. Nadie volvió a por ello.»"],
      adios: ["«Que vuestras hachas no se mellen.»"]
    },
    planar: {
      gusta: ["dado", "campanilla", "relampago", "mapa_tesoro", "cebo", "tutor", "huevo", "contrato"],
      compra: ["«Un placer comerciar en este plano. Los otros cobran en almas.»", "«Excelente. El universo os lo agradecerá. Quizá.»", "«Hecho. Ya he olvidado vuestras caras… es la política de la casa.»"],
      pobre: ["«En el plano del fuego eso valdría algo. Aquí, no.»", "«Vuestra pobreza es casi cósmica.»"],
      vende: ["«Interesante… en otro plano esto es una religión.»", "«Lo acepto. Alguien en el Abismo lo pagará bien.»"],
      renovar: ["«Abro otro bolsillo dimensional… ¡voilà!»", "«Dejadme consultar a mis otros yos.»"],
      oferta: "«Una ganga de un plano en liquidación. Literal.»",
      reliquia: ["«Esta reliquia ha visto morir tres soles. Os sentará bien.»"],
      adios: ["«Nos veremos en este plano… o en otro.»"]
    }
  };

  /* Premios tras cada combate: tres cartas, se elige una. */
  const PREMIOS = {
    oro: { nombre: "Bolsa de oro", desc: n => `+${n} po para cada uno.` },
    consumible: { nombre: "Zurrón", desc: id => O[id].desc },
    objeto: { nombre: "Equipo", desc: id => O[id].desc },
    reliquia: { nombre: "Reliquia", desc: id => O[id].desc },
    respiro: { nombre: "Respiro", desc: n => `Todos curan un ${n} % de sus PG y recuperan 3 PM.` },
    px: { nombre: "Lección aprendida", desc: n => `+${n} PX para todos.` }
  };

  /* Augurio del día: cada día del año, un pequeño giro para todas las partidas. */
  const AUGURIOS = {
    mercaderes: { nombre: "Luna de mercaderes", desc: "Las tiendas cobran un 20 % menos." },
    oro: { nombre: "Lluvia de oro", desc: "+30 % de oro en todas las recompensas." },
    reliquia: { nombre: "Reliquia errante", desc: "El grupo empieza con una reliquia al azar." },
    sangre: { nombre: "Sangre caliente", desc: "+2 al daño de todos… y los enemigos tienen un 10 % más de vida." },
    abanico: { nombre: "Viento a favor", desc: "Los premios tras cada combate ofrecen 4 cartas." },
    cofres: { nombre: "Noche de cofres", desc: "Hay más cofres por los caminos." },
    eruditos: { nombre: "Estrella del erudito", desc: "+25 % de PX." }
  };
  const diaDeHoy = () => { const f = new Date(); return f.getFullYear() * 10000 + (f.getMonth() + 1) * 100 + f.getDate(); };
  const auguriodelDia = (dia = diaDeHoy()) => { const ks = Object.keys(AUGURIOS); let x = dia; x = ((x * 2654435761) >>> 0) % 9973; return ks[x % ks.length]; };

  return { CONSUMIBLES, SERVICIOS, EQUIPO, RELIQUIAS, USO_COMBATE, USO_MAPA, ZURRON, TENDEROS, PREMIOS, AUGURIOS, diaDeHoy, augurioDelDia: auguriodelDia };
})();
