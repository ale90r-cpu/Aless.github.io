/**
 * CONFIGURACIÓN CENTRAL EDITABLE — REGALO DE NAVIDAD PARA ALESS
 * Aquí puedes editar fácilmente textos, pistas, música de fondo y la Carta Final.
 */

export const SECRET_CODE = '25';

// Pantalla de carga inicial (~15 segundos) antes de abrir el juego
export const LOADING_CONFIG = {
  durationMs: 15000,
  loadingLabel: 'Cargando...',
  mainMessage:
    'Podría haberte regalado flores, chocolates o una carta bonita (y seguro igual te gustaría), pero quería hacer algo diferente… así que te hice algo que a pocos se les podría ocurrir:',
  lyricLines: [
    'Mi reina yo quisiera dedicarte alguna serenata, una cosa',
    "Pero yo soy burda 'e ingeniero",
    "¿Alguna vez te han dedica'o un juego?",
  ],
  creditText: 'Desarrollado por Ale para Aless',
};

export const AUDIO_CONFIG = {
  bgmEnabled: true,
  bgmSrc: 'assets/audio/Animal%20crossing%20city%20folk%201am%20with%20rain.m4a',
  // Volumen suave de fondo para que la música suene siempre por debajo de los efectos de sonido:
  bgmVolume: 0.20,
  sfxBoost: 1.85,
};

// Lienzo lógico de referencia de los fondos SVG
export const STAGE_VIEWBOX = {
  width: 900,
  height: 1600,
};

// Curva exacta del camino dorado en assets/images/mapa/fondo_mapa.svg
export const MAP_WINDING_PATH_D = `
  M 450,1545
  C 450,1475 450,1455 450,1440
  C 450,1360 240,1350 240,1255
  C 240,1155 655,1180 655,1085
  C 655,990 255,1005 255,910
  C 255,810 645,820 645,720
  C 645,620 290,625 290,525
  C 290,415 450,390 450,270
`.trim();

// Los 7 nodos del recorrido (6 niveles + Carta Final)
export const MAP_NODES = [
  {
    id: 1,
    type: 'level',
    title: 'Lluvia de Favoritos',
    icon: '🍻',
    x: 450,
    y: 1440,
    startText:
      '¡Atrapa todo lo que nos encanta y esquiva lo malo! Desliza tu dedo para moverte. Cada objeto bueno suma 1 punto y cada objeto malo resta 2. Llega a 30 puntos para ganar, pero si bajas de 0… ¡pierdes!',
    winTitle: '¡Puros favoritos!',
    winText: '¡Atrapaste todo lo bueno como una campeona! El siguiente recuerdo del camino se está descongelando…',
    loseTitle: '¡Ups, demasiadas cosas malas!',
    loseText: 'Esas facturas, lechugas y Soleras verdes hicieron de las suyas. ¡Inténtalo otra vez!',
  },
  {
    id: 2,
    type: 'level',
    title: 'El Puente de Nieve',
    icon: '❄️',
    x: 240,
    y: 1255,
    startText:
      '¡Hora de demostrar cuánto nos conocemos! Responde correctamente para cruzar el puente nevado. Tienes 3 vidas: cada error te cuesta un corazón.',
    winTitle: '¡Puente cruzado!',
    winText: '¡Te acuerdas de cada detalle nuestro! Sigamos avanzando por la nieve.',
    loseTitle: '¡Casi cruzamos!',
    loseText: 'Se acabaron los corazones en medio del puente, pero nuestra memoria puede con esto.',
  },
  {
    id: 3,
    type: 'level',
    title: 'Memoria de Momentos',
    icon: '📸',
    x: 655,
    y: 1085,
    startText:
      '¡Encuentra las 6 parejas de nuestros recuerdos antes de que se acaben los 60 segundos!',
    winTitle: '¡Qué lindos recuerdos!',
    winText: '¡Encontraste todas nuestras fotos a tiempo! Vamos por el siguiente reto.',
    loseTitle: '¡Se acabó el tiempo!',
    loseText: 'El reloj llegó a cero antes de juntar todas las fotos. ¡Vamos una vez más!',
  },
  {
    id: 4,
    type: 'level',
    title: '¡Huye del Gallo hasta el Gym!',
    icon: '🐓',
    x: 255,
    y: 910,
    startText:
      '¡Un gallo navideño te persigue! Toca la pantalla para saltar los obstáculos y llegar a salvo al gym. Si chocas 3 veces, ¡te alcanza!',
    winTitle: '¡Llegaste a salvo al Gym!',
    winText: '¡Ni el gallo navideño, ni los huecos ni la señora del tobo pudieron contigo!',
    loseTitle: '¡Te alcanzó el gallo!',
    loseText: 'Esos tropiezos le dieron ventaja al gallo navideño. ¡Toma aire y corre de nuevo!',
  },
  {
    id: 5,
    type: 'level',
    title: 'No derritas al Muñeco de Nieve',
    icon: '⛄',
    x: 645,
    y: 720,
    startText:
      'Adivina la frase secreta tocando las letras antes de que el muñeco de nieve se derrita. ¡Tienes 2 letras de pista y 3 intentos!',
    winTitle: '¡QUÉ RICA EL AGUA!',
    winText: '¡Salvaste al muñeco de nieve y adivinaste nuestra frase inolvidable!',
    loseTitle: '¡Se derritió el muñequito!',
    loseText: 'Quedó hecho un charquito en la nieve… ¡pero podemos volver a armarlo!',
  },
  {
    id: 6,
    type: 'level',
    title: '¿Aless o Ale?',
    icon: '💝',
    x: 290,
    y: 525,
    startText:
      'Desliza cada tarjeta a la izquierda si la respuesta eres tú (Aless) o a la derecha si es Ale. Tienes 3 vidas… ¡demuestra cuánto nos conocemos!',
    winTitle: '¡Nos conocemos al 100%!',
    winText: '¡Superaste todos los niveles! Tu regalo especial de Navidad te espera al final del camino.',
    loseTitle: '¡Se acabaron las vidas!',
    loseText: 'Alguna tarjeta nos hizo dudar… ¡inténtalo de nuevo que ya casi llegas a tu carta!',
  },
  {
    id: 7,
    type: 'final',
    title: 'Carta Final para Aless',
    icon: '💌',
    x: 450,
    y: 270,
  },
];

// Nivel 2 — Preguntas en orden fijo A-B-C (NO mezclar opciones)
export const LEVEL2_QUESTIONS = [
  {
    question: '¿Qué comimos la primera vez que almorzamos o cenamos juntos?',
    options: ['A) Perritos de One Dollar', 'B) Sushi', 'C) Pizza'],
    correctIndex: 2,
  },
  {
    question: '¿Quién dio el primer beso?',
    options: ['A) Tú', 'B) Yo', 'C) Ambos'],
    correctIndex: 0,
  },
  {
    question: '¿Qué bebimos la primera vez que nos emborrachamos juntos cuando te quedaste?',
    options: ['A) Solerita', 'B) Sangría', 'C) Ambas'],
    correctIndex: 2,
  },
  {
    question: '¿Quién dijo "25" primero?',
    options: ['A) Tú', 'B) Yo', 'C) Simultáneo'],
    correctIndex: 0,
  },
  {
    question: '¿Quién le cocinó primero al otro?',
    options: ['A) Tú', 'B) Yo', 'C) Ninguno'],
    correctIndex: 1,
  },
  {
    question: '¿Cuál fue la primera de mis franelas que usaste de pijama?',
    options: ['A) La azul', 'B) La roja', 'C) La morada'],
    correctIndex: 2,
  },
];

// Nivel 5 — Frase secreta y las 2 letras fijas de pista inicial
export const LEVEL5_CONFIG = {
  lines: ['QUE RICA', 'EL AGUA'],
  celebrationText: '¡QUÉ RICA EL AGUA!',
  maxErrors: 3,
  // Siempre las mismas 2 letras reveladas desde el inicio:
  fixedHints: ['Q', 'L'],
};

// Nivel 6 — Tarjetas deslizables en orden exacto ('aless' = izquierda, 'ale' = derecha)
export const LEVEL6_CARDS = [
  { question: '¿Quién invitó primero al cine?', answer: 'aless' },
  { question: '¿Quién pide empanadas?', answer: 'ale' },
  { question: '¿Quién sacó los prohibidos en la playa?', answer: 'aless' },
  { question: '¿Quién da buenos masajes?', answer: 'ale' },
  { question: '¿Quién se enamoró primero?', answer: 'aless' },
  { question: '¿Quién le hizo un amarre al otro?', answer: 'ale' },
  { question: '¿Quién lo dejaría todo por ti?', answer: 'ale' },
];

// Nodo 7 — Contenido de la Carta Final para Aless
export const FINAL_LETTER = {
  dateLabel: '',
  heading: 'Feliz Navidad, Aless.',
  photoSrc: 'assets/images/nivel3/memoria_5.png',
  photoAlt: 'Foto especial de nosotros',
  paragraphs: [
    'Sin darme cuenta, estamos nuevamente aquí. Me parece impresionante lo rápido que pasó el tiempo y cómo en tan poco hemos vivido tanto, pero no suficiente. He disfrutado muchísimo de tu compañía, de las largas llamadas, de cuidarnos estando enfermos, de esas conversaciones que parecen no tener fin, de los días de cine y cervezas, de comer juntos, de poderte cocinar, de estar acostados juntos, de tus besos y de tu cuerpo. Sin duda fueron muchas las experiencias que vivimos este año y todavía hay muchas que se me quedan en el tintero, momentos que me hacen ilusión y que espero podamos vivir.',
    'Gracias por darme cada día un poco de ti, por estar siempre ahí, por regalarme tu tiempo y por dejarme formar parte de tu vida. Si tuviera un deseo de Navidad, pediría que el tiempo me alcance para compartir mucho más contigo, para seguir haciéndote feliz, acompañarte en cada cosa que quieras lograr, celebrar tus alegrías, estar en los días difíciles y ser ese fiel compañero con quien puedas contar, pero también con quien quieras disfrutar todas esas cositas que nos regala la vida.',
    'Y mientras termina este año y comienza uno nuevo, quisiera que miremos hacia adelante; que sin importar lo que haya pasado, lo que venga o el miedo que a veces podamos tenerle al futuro, simplemente nos tengamos. No quiero que hagamos como si nada hubiera pasado, ni que olvidemos todo lo que nos ha tocado vivir; quiero que nos quedemos con lo aprendido y nos permitamos construir algo distinto. Me ilusiona pensar que este nuevo año nos traerá momentos lindos en los que nos elijamos, nos cuidemos y sigamos descubriendo lo bonito que es compartir. No te hablo de que todo sea perfecto, sino de intentarlo, sin dejar que el miedo nos quite las ganas de vivir.',
    'Y es que todavía tengo tantas cosas que quiero hacer contigo, tantos planes, momentos, lugares y hasta días sin hacer absolutamente nada. Ojalá la vida nos regale muchísimas oportunidades de seguir sumando recuerdos y que, cuando llegue otra Navidad, podamos mirar atrás y sentir que todavía nos queda mucho por vivir.',
    'La vida es muy corta para solo decirnos dos palabras y cinco letras... también quiero que las vivamos.',
  ],
  signature: 'Te amo, Alessandra.',
};
