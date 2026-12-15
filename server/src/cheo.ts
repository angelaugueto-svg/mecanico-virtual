/**
 * Cheo — respuestas programadas (gratis para siempre, sin gasto).
 *
 * Decisión de Angela (15-dic-2026): el Mecánico Virtual queda gratis para
 * todo el mundo y no debe generar ningún gasto. Por eso Cheo ya NO usa
 * ningún servicio de pago: responde solo con esta base de causas reales
 * programadas. No inventa: si el síntoma no está en la base, lo dice y
 * recomienda WhatsApp o un mecánico presencial.
 *
 * Reglas de Cheo (28-nov-2026): solo responde las causas; no menciona
 * repuestos, compras, precios ni taller. Corto y directo. Diagnóstico
 * guiado, una causa por vez, la más probable primero.
 */

const WHATSAPP = '0422-720-1274';
export const GREETING = '¡Hola! Soy Cheo, el mecánico. ¿En qué te puedo ayudar?';

/** Ya no hay modo de ejemplo: las respuestas programadas son las respuestas. */
export const STUB_MODE = false;

export interface CheoResult {
  answer: string;
  causes: string[];
  parts: never[];
  stub: boolean;
}

export type AskMode = 'question' | 'not-that' | 'solved' | 'explain-easier' | 'how-to';

interface Cause {
  title: string;
  /** Explicación simple de por qué pasa y qué se revisa. */
  easy: string;
  /** Paso a paso corto para revisarla ("¿Cómo lo hago?"). */
  steps: string[];
}

interface Category {
  id: string;
  match: RegExp;
  resumen: string;
  causes: Cause[];
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

const CATEGORIES: Category[] = [
  {
    id: 'humo',
    match: /humo|humareda/,
    resumen: 'El color del humo dice mucho: azul es aceite quemándose, negro es exceso de gasolina y blanco espeso puede ser humedad o aceite.',
    causes: [
      {
        title: 'Anillos del pistón gastados (humo azul)',
        easy: 'Si el humo es azul, el motor está quemando aceite porque los anillos ya no sellan bien. Se nota más al acelerar y el nivel de aceite baja rápido.',
        steps: [
          'Revisa el nivel de aceite y anota cuánto baja en una semana.',
          'Acelera en neutro y mira si sale humo azul.',
          'Saca la bujía: si está aceitosa, confirma que pasa aceite.',
          'Esto lo tiene que abrir un mecánico presencial: no se arregla por fuera.',
        ],
      },
      {
        title: 'Carburador con exceso de gasolina (humo negro)',
        easy: 'Si el humo es negro, entra más gasolina de la que el motor quema. Casi siempre es el carburador desajustado o el ahogador (cebador) quedado puesto.',
        steps: [
          'Verifica que el ahogador esté totalmente quitado.',
          'Revisa el filtro de aire: si está tapado, la mezcla se enriquece.',
          'Saca la bujía: negra y con hollín confirma exceso de gasolina.',
          'Si sigue, hay que ajustar o limpiar el carburador.',
        ],
      },
      {
        title: 'Sellos de válvulas resecos (humo al encender)',
        easy: 'Si bota humo azul solo al encender en la mañana y luego se le quita, suelen ser los sellos de las válvulas, que dejan pasar aceite mientras la moto está parada.',
        steps: [
          'Observa si el humo sale solo en el primer encendido del día.',
          'Revisa que el nivel de aceite baje poco a poco.',
          'Es un trabajo de taller presencial, pero no es urgente si el consumo de aceite es bajo.',
        ],
      },
      {
        title: 'Aceite de más en el motor',
        easy: 'Si le echaron aceite por encima del nivel, el motor lo quema y bota humo. Pasa mucho después de un cambio de aceite mal medido.',
        steps: [
          'Con la moto derecha y el motor frío, revisa el nivel en la mirilla o la varilla.',
          'Si está por encima del máximo, hay que sacarle el exceso.',
          'Vuelve a probar: el humo debe bajar.',
        ],
      },
    ],
  },
  {
    id: 'frenos',
    match: /freno|frena|pastilla|disco de freno|liga de freno|manilla|se pega la rueda/,
    resumen: 'Con los frenos no se juega: si no frena bien, no ruedes hasta revisarlo.',
    causes: [
      {
        title: 'Pastillas de freno gastadas',
        easy: 'Cuando las pastillas se acaban, frena menos y puede chillar o sonar a metal contra metal. Es la causa más común.',
        steps: [
          'Mira la pastilla por el lado de la pinza: debe quedarle material, no solo la lámina.',
          'Si suena a metal al frenar, ya están acabadas.',
          'Cámbialas antes de que rayen el disco.',
        ],
      },
      {
        title: 'Falta de liga de freno o aire en el sistema',
        easy: 'Si la manilla se siente esponjosa o se va hasta el fondo, puede faltar liga o tener aire adentro. Así el freno pierde fuerza.',
        steps: [
          'Revisa el nivel de liga en el depósito de la manilla.',
          'Busca fugas en la manguera y en la pinza.',
          'Si el nivel está bien pero sigue esponjoso, hay que purgar el sistema.',
          'No ruedes si la manilla llega al manubrio sin frenar.',
        ],
      },
      {
        title: 'Disco de freno rayado o torcido',
        easy: 'Si al frenar vibra la manilla o la moto cabecea, el disco puede estar rayado o torcido, casi siempre por rodar con las pastillas acabadas.',
        steps: [
          'Pasa el dedo (con la moto fría) por el disco: no debe tener surcos profundos.',
          'Gira la rueda y mira si el disco se mueve de lado a lado.',
          'Un disco torcido se cambia; no se endereza a golpes.',
        ],
      },
      {
        title: 'Pinza de freno pegada',
        easy: 'Si la rueda queda frenada o se calienta el disco sin frenar, la pinza puede estar pegada por sucio o por los pistones oxidados.',
        steps: [
          'Levanta la rueda y gírala: debe girar libre, sin arrastrar.',
          'Si arrastra, la pinza necesita limpieza y revisión.',
          'No ruedes con la rueda frenada: se recalienta y puede bloquearse.',
        ],
      },
      {
        title: 'Guaya o varilla del freno trasero desajustada',
        easy: 'En el freno trasero de tambor, si el pedal baja mucho y frena poco, suele ser la guaya estirada o las bandas gastadas.',
        steps: [
          'Revisa el ajuste de la tuerca de la varilla o guaya trasera.',
          'El pedal debe frenar sin bajar hasta el fondo.',
          'Si ya no da más ajuste, las bandas están gastadas.',
        ],
      },
    ],
  },
  {
    id: 'no-enciende',
    match: /no enciende|no prende|no arranca|no da arranque|no quiere encender|no quiere prender|no enciende nada|muerta|no hace nada|patada/,
    resumen: 'Cuando no enciende, casi siempre es gasolina, bujía o batería. Se revisa en ese orden, de lo más simple a lo más serio.',
    causes: [
      {
        title: 'Sin gasolina o llave de paso cerrada',
        easy: 'Parece obvio, pero es lo primero: tanque vacío, llave de paso cerrada o en reserva sin gasolina suficiente.',
        steps: [
          'Abre el tanque y mira si de verdad hay gasolina.',
          'Pon la llave de paso en abierto (ON) o en reserva (RES).',
          'Intenta encender con el ahogador (cebador) puesto si el motor está frío.',
        ],
      },
      {
        title: 'Bujía sucia, mojada o quemada',
        easy: 'La bujía es la que da la chispa. Si está negra, mojada de gasolina o con el electrodo gastado, la moto no enciende o enciende fallando.',
        steps: [
          'Saca la bujía con la llave de bujías y mírala: debe estar seca y de color café claro.',
          'Si está mojada, sécala; si está negra, límpiala o cámbiala.',
          'Revisa que el capuchón (cable) esté bien puesto y apretado.',
        ],
      },
      {
        title: 'Batería descargada o bornes sulfatados',
        easy: 'Si al dar arranque suena débil, hace "clic" o las luces se caen, la batería está descargada o los bornes están sulfatados o flojos.',
        steps: [
          'Revisa los bornes: deben estar limpios y apretados, sin polvo blanco o verde.',
          'Prueba encender con la patada: si enciende, el problema es eléctrico.',
          'Si la batería no aguanta carga, puede estar dañada.',
        ],
      },
      {
        title: 'Carburador sucio o con gasolina vieja',
        easy: 'Si la moto estuvo parada semanas, la gasolina se daña y tapa el carburador. Enciende con ahogador pero se apaga, o no enciende.',
        steps: [
          'Drena un poco de gasolina del carburador por el tornillo de abajo.',
          'Si sale sucia o con agua, hay que limpiar el carburador.',
          'Pon gasolina fresca y vuelve a intentar.',
        ],
      },
      {
        title: 'Interruptor de apagado o sensor de la pata',
        easy: 'El botón rojo de apagado (kill switch) en OFF, o el sensor de la pata lateral, impiden que encienda aunque todo lo demás esté bien.',
        steps: [
          'Verifica que el botón rojo del manubrio esté en ON.',
          'Sube la pata lateral y pon la moto en neutro.',
          'Vuelve a intentar el encendido.',
        ],
      },
      {
        title: 'Sin chispa: bobina o CDI',
        easy: 'Si hay gasolina y la bujía está buena pero no hay chispa, el problema es eléctrico: bobina, CDI o un cable partido. Esto ya es de revisión presencial.',
        steps: [
          'Con la bujía fuera y pegada al motor, da arranque y mira si salta chispa azul.',
          'Si no hay chispa, revisa que los cables de la bobina estén conectados.',
          'Si sigue sin chispa, lo tiene que revisar un mecánico presencial con probador.',
        ],
      },
    ],
  },
  {
    id: 'se-apaga-fuerza',
    match: /se apaga|pierde fuerza|sin fuerza|no acelera|se ahoga|jalonea|no sube|se queda|falla|minimo|ralenti|se muere/,
    resumen: 'Cuando se apaga o pierde fuerza, casi siempre es aire, gasolina o bujía: el motor no está recibiendo bien la mezcla.',
    causes: [
      {
        title: 'Filtro de aire tapado',
        easy: 'Si el filtro está tapado de polvo, el motor no respira: pierde fuerza, se ahoga al acelerar y gasta más gasolina.',
        steps: [
          'Saca el filtro de aire y míralo a contraluz.',
          'Si es de espuma, lávalo, sécalo y ponle un poco de aceite.',
          'Si es de papel y está negro, se cambia.',
        ],
      },
      {
        title: 'Carburador sucio o desajustado',
        easy: 'Un carburador sucio hace que se apague en mínimo, jalonee o se ahogue al acelerar. Es de las causas más comunes.',
        steps: [
          'Revisa que el ahogador (cebador) esté totalmente quitado.',
          'Verifica que la manguera de gasolina no esté doblada ni tapada.',
          'Si sigue fallando, hay que limpiar el carburador por dentro.',
        ],
      },
      {
        title: 'Bujía en mal estado',
        easy: 'Una bujía gastada o sucia da chispa débil: la moto falla al acelerar, pierde fuerza y a veces se apaga.',
        steps: [
          'Saca la bujía y revisa su color: café claro es lo normal.',
          'Negra es exceso de gasolina; blanca es mezcla pobre o recalentamiento.',
          'Si el electrodo está gastado o redondeado, cámbiala.',
        ],
      },
      {
        title: 'Gasolina con agua o sucia',
        easy: 'Gasolina con agua o con sucio hace que la moto jalonee y se apague, sobre todo después de echar gasolina en un sitio malo o de lluvia.',
        steps: [
          'Drena un poco de gasolina en un envase transparente y mírala.',
          'Si se ven gotas de agua o sucio abajo, hay que vaciar y limpiar el tanque.',
          'Revisa también el filtro de gasolina si tiene.',
        ],
      },
      {
        title: 'Válvulas desajustadas',
        easy: 'Si las válvulas están muy cerradas, la moto se apaga en mínimo cuando calienta y cuesta encenderla en caliente. Si están muy abiertas, suena un cascabeleo.',
        steps: [
          'Nota si la falla aparece solo cuando el motor ya calentó.',
          'El ajuste de válvulas se hace con galgas, en frío.',
          'Es un trabajo corto para un mecánico presencial.',
        ],
      },
      {
        title: 'Escape tapado',
        easy: 'Un escape tapado de carbón ahoga el motor: no acelera, pierde fuerza en subida y suena apagado.',
        steps: [
          'Con el motor encendido, siente la salida de gases: debe salir con fuerza.',
          'Si sale débil y la moto no revoluciona, el escape puede estar tapado.',
          'Se revisa y se limpia o se cambia el silenciador.',
        ],
      },
    ],
  },
  {
    id: 'bateria-luces',
    match: /bateria|luces|luz debil|no carga|bombillo|fusible|corneta|claxon|tablero|arranque electrico/,
    resumen: 'Lo eléctrico se revisa por partes: batería, conexiones y fusibles primero, que es lo más común y lo más barato.',
    causes: [
      {
        title: 'Bornes de la batería sulfatados o flojos',
        easy: 'El polvo blanco o verde en los bornes corta la corriente: luces débiles, arranque flojo o que a veces no hace nada.',
        steps: [
          'Desconecta los bornes y límpialos con un cepillo hasta que brillen.',
          'Apriétalos bien al volver a ponerlos.',
          'Un poco de grasa o vaselina ayuda a que no se sulfaten tan rápido.',
        ],
      },
      {
        title: 'Batería descargada o dañada',
        easy: 'Si las luces se caen al dar arranque o la batería no aguanta de un día para otro, puede estar descargada o ya dañada.',
        steps: [
          'Carga la batería o enciende la moto y ruédala un rato para que cargue.',
          'Si al día siguiente amanece muerta otra vez, la batería está dañada.',
          'Revisa que no quede ninguna luz encendida con la moto apagada.',
        ],
      },
      {
        title: 'Fusible quemado',
        easy: 'Si de repente se quedó sin luces, sin corneta o sin tablero, casi siempre es un fusible quemado.',
        steps: [
          'Busca la cajita de fusibles, cerca de la batería.',
          'Saca el fusible y mira si el filamento está partido.',
          'Cámbialo por uno del mismo número (amperaje), nunca uno más grande.',
        ],
      },
      {
        title: 'Bombillo quemado',
        easy: 'Si solo falla una luz (faro, stop o cruce), lo más probable es el bombillo quemado, no un problema grande.',
        steps: [
          'Saca el bombillo y mira si el filamento está partido o negro.',
          'Cámbialo por uno igual, sin tocar el vidrio con los dedos si es halógeno.',
          'Si se quema seguido, puede haber un problema de voltaje.',
        ],
      },
      {
        title: 'No está cargando: regulador o bobina de carga',
        easy: 'Si la batería se descarga rodando y las luces bajan de intensidad, la moto no está cargando. Suele ser el regulador o la bobina de carga.',
        steps: [
          'Con la moto encendida, las luces deben alumbrar más fuerte al acelerar.',
          'Si no cambia nada, hay que medir la carga con un probador.',
          'Esto lo revisa un mecánico presencial; rodar así te deja a pie.',
        ],
      },
    ],
  },
  {
    id: 'se-calienta',
    match: /calienta|recalienta|caliente|huele a quemado|temperatura/,
    resumen: 'Un motor que se recalienta se puede dañar serio. Si huele a quemado o pierde fuerza en caliente, para y déjalo enfriar.',
    causes: [
      {
        title: 'Nivel de aceite bajo',
        easy: 'El aceite también enfría el motor. Si el nivel está bajo, el motor se recalienta y se desgasta rápido.',
        steps: [
          'Con la moto derecha y el motor frío, revisa el nivel de aceite.',
          'Completa hasta el nivel correcto, sin pasarte.',
          'Si el nivel baja seguido, hay una fuga o está quemando aceite.',
        ],
      },
      {
        title: 'Aceite viejo o de mala calidad',
        easy: 'El aceite vencido pierde su capacidad de lubricar y enfriar. El motor se calienta más y suena más áspero.',
        steps: [
          'Revisa cuándo fue el último cambio de aceite.',
          'Si el aceite está negro y aguado, cámbialo.',
          'Usa el aceite que recomienda el manual de tu moto.',
        ],
      },
      {
        title: 'Mezcla pobre (carburador desajustado)',
        easy: 'Si entra poca gasolina para el aire que entra, el motor trabaja más caliente de lo normal y la bujía sale blanca.',
        steps: [
          'Saca la bujía: blanca o gris clara indica mezcla pobre.',
          'Revisa que no haya entradas de aire falsas en la admisión.',
          'El ajuste del carburador lo hace un mecánico presencial.',
        ],
      },
      {
        title: 'Radiador o ventilador (si tu moto tiene)',
        easy: 'En motos con radiador, poco refrigerante o un ventilador que no enciende recalienta el motor rápido, sobre todo en tráfico.',
        steps: [
          'Con el motor frío, revisa el nivel de refrigerante.',
          'Observa si el ventilador enciende cuando calienta.',
          'Nunca abras la tapa del radiador con el motor caliente.',
        ],
      },
    ],
  },
  {
    id: 'gasolina-fuga',
    match: /bota gasolina|olor a gasolina|huele a gasolina|gotea|fuga|charco|derrama/,
    resumen: 'Una fuga de gasolina es peligrosa: no enciendas la moto cerca de la fuga y revisa de dónde sale antes de rodar.',
    causes: [
      {
        title: 'Manguera de gasolina rota o reseca',
        easy: 'Las mangueras se resecan con el tiempo y se rajan. Gotea gasolina sobre el motor, con riesgo de incendio.',
        steps: [
          'Con la moto apagada y fría, sigue la manguera desde el tanque al carburador.',
          'Busca rajaduras, partes mojadas o abrazaderas flojas.',
          'Cambia la manguera completa si está reseca; no la remiendes.',
        ],
      },
      {
        title: 'Carburador rebosando (flotante pegado)',
        easy: 'Si bota gasolina por la manguerita de abajo del carburador, el flotante está pegado o la aguja no cierra, y el carburador se rebosa.',
        steps: [
          'Cierra la llave de paso de gasolina.',
          'Golpea suave el carburador con el mango de un destornillador: a veces despega el flotante.',
          'Si sigue botando, hay que abrir y limpiar el carburador.',
        ],
      },
      {
        title: 'Llave de paso o tanque con fuga',
        easy: 'La llave de paso puede botar por su empaque, y el tanque puede tener un huequito por óxido, sobre todo abajo.',
        steps: [
          'Seca la zona y observa de dónde sale la primera gota.',
          'Revisa la unión de la llave de paso con el tanque.',
          'Un tanque oxidado por dentro contamina la gasolina: hay que tratarlo.',
        ],
      },
      {
        title: 'Tapa del tanque o respiro tapado',
        easy: 'Si huele a gasolina pero no ves goteo, puede ser la tapa que no sella o el respiro tapado que presiona el tanque.',
        steps: [
          'Revisa el empaque de la tapa del tanque.',
          'No llenes el tanque hasta el borde: con el calor rebosa.',
          'Si el olor es fuerte en sitio cerrado, ventila antes de encender.',
        ],
      },
    ],
  },
  {
    id: 'aceite',
    match: /bota aceite|mancha de aceite|nivel de aceite|aceite|gotea aceite/,
    resumen: 'El aceite es la vida del motor: si bota o baja el nivel, hay que encontrar por dónde antes de que se dañe.',
    causes: [
      {
        title: 'Tapón de drenaje o empaque flojo',
        easy: 'Después de un cambio de aceite, el tapón de abajo puede quedar flojo o con la arandela dañada, y gotea poco a poco.',
        steps: [
          'Limpia la zona de abajo del motor y observa de dónde sale la gota.',
          'Aprieta el tapón sin exagerar: si te pasas, dañas la rosca.',
          'Si sigue, cambia la arandela del tapón en el próximo cambio.',
        ],
      },
      {
        title: 'Empaques y retenes resecos',
        easy: 'Con los años, los empaques de las tapas del motor se resecan y empiezan a sudar aceite. Se ve la mancha y el sucio pegado.',
        steps: [
          'Limpia el motor y ruédala un día para ver de dónde sale.',
          'Las zonas típicas: tapa de válvulas, tapa del magneto y tapa del croche.',
          'Cambiar empaques es trabajo de mecánico presencial.',
        ],
      },
      {
        title: 'Retén del piñón o de la palanca de cambios',
        easy: 'Si la mancha está del lado de la cadena o la palanca de cambios, suele ser un retén (sello) gastado.',
        steps: [
          'Revisa detrás del piñón delantero y alrededor de la palanca de cambios.',
          'Si hay aceite fresco ahí, el retén está botando.',
          'Se cambia el retén; es un trabajo corto.',
        ],
      },
      {
        title: 'Está quemando aceite (sin mancha)',
        easy: 'Si el nivel baja pero no hay manchas en el piso, el motor está quemando el aceite: humo azul y bujía aceitosa lo confirman.',
        steps: [
          'Controla cuánto aceite baja en una semana de uso.',
          'Revisa si bota humo azul al acelerar.',
          'Eso apunta a anillos o sellos de válvulas: revisión presencial.',
        ],
      },
    ],
  },
  {
    id: 'croche-cambios',
    match: /croche|embrague|patina|cambio|primera|neutro|caja|velocidad/,
    resumen: 'Problemas de croche y cambios casi siempre empiezan por el ajuste de la guaya, que es lo más simple de revisar.',
    causes: [
      {
        title: 'Guaya del croche desajustada',
        easy: 'Si la guaya está muy tensa, el croche patina; si está muy floja, no desembraga bien y los cambios entran duros o la moto se mueve con el croche apretado.',
        steps: [
          'La manilla debe tener un juego libre pequeño, como el grueso de una moneda.',
          'Ajusta con la tuerca de la manilla o la del motor.',
          'Prueba que en primera, con el croche apretado, la moto no empuje.',
        ],
      },
      {
        title: 'Discos de croche gastados',
        easy: 'Si al acelerar el motor revoluciona pero la moto no avanza igual, como si resbalara, los discos del croche están gastados.',
        steps: [
          'Prueba en una subida: si revoluciona y no empuja, patina.',
          'Revisa primero el ajuste de la guaya antes de abrir.',
          'Cambiar discos es trabajo de mecánico presencial.',
        ],
      },
      {
        title: 'Aceite inadecuado o vencido',
        easy: 'El croche trabaja bañado en el aceite del motor. Aceite de carro o muy viejo hace que patine o que los cambios entren duros.',
        steps: [
          'Revisa cuándo fue el último cambio de aceite.',
          'Usa aceite para moto, el que indica el manual.',
          'Con aceite nuevo muchas veces el croche mejora solo.',
        ],
      },
      {
        title: 'Palanca de cambios floja o doblada',
        easy: 'Si la palanca está floja en su eje o doblada por una caída, los cambios no entran completos y se puede salir el cambio rodando.',
        steps: [
          'Mueve la palanca con la mano: no debe tener juego en el eje.',
          'Aprieta el tornillo de la palanca si está flojo.',
          'Si está doblada y pega de la tapa, hay que enderezarla o cambiarla.',
        ],
      },
    ],
  },
  {
    id: 'direccion',
    match: /direccion|manubrio|se va de lado|inestable|tambalea|horquilla|tiembla el frente|juego en el frente/,
    resumen: 'Si la dirección se siente rara, revísala antes de rodar rápido: es de las cosas que más afectan la seguridad.',
    causes: [
      {
        title: 'Caucho delantero con poca presión o gastado',
        easy: 'Un caucho delantero bajo de aire o gastado de forma irregular hace que la moto se sienta pesada, inestable o que tire de lado.',
        steps: [
          'Revisa la presión del caucho delantero con la moto fría.',
          'Mira si el desgaste es parejo o solo de un lado.',
          'Un caucho deformado se cambia, no se corrige con aire.',
        ],
      },
      {
        title: 'Rodamientos de dirección flojos o marcados',
        easy: 'Si al frenar se siente un golpe en el frente, o el manubrio se mueve por puntos, los rodamientos de la dirección están flojos o dañados.',
        steps: [
          'Con la rueda delantera levantada, mueve el frente adelante y atrás: no debe tener juego.',
          'Gira el manubrio despacio: debe girar suave, sin trancarse en el centro.',
          'El ajuste o cambio lo hace un mecánico presencial.',
        ],
      },
      {
        title: 'Barras de la horquilla dobladas o con fuga',
        easy: 'Después de una caída, las barras pueden doblarse un poco o botar aceite, y la moto queda torcida o inestable.',
        steps: [
          'Busca aceite en las barras, cerca de los retenes.',
          'Mira si la rueda delantera queda alineada con el manubrio.',
          'Una barra doblada no se endereza a golpes: revisión presencial.',
        ],
      },
      {
        title: 'Rueda trasera desalineada',
        easy: 'Si la rueda trasera quedó torcida al tensar la cadena, la moto tiende a irse de lado y el caucho se gasta disparejo.',
        steps: [
          'Revisa que las marcas de ajuste de ambos lados estén iguales.',
          'La cadena debe quedar alineada con el piñón.',
          'Corrige la alineación al tensar la cadena.',
        ],
      },
    ],
  },
  {
    id: 'vibracion',
    match: /vibra|vibracion|tiembla|temblor/,
    resumen: 'Toda moto vibra algo, pero si la vibración cambió de repente, algo se aflojó o se gastó.',
    causes: [
      {
        title: 'Tornillería floja (escape, tapas, soportes)',
        easy: 'La vibración del motor afloja tornillos con el tiempo. El escape y las tapas son los que más suenan y vibran.',
        steps: [
          'Con la moto fría, revisa y aprieta los tornillos del escape.',
          'Revisa soportes del motor y tornillos de las tapas.',
          'Si un tornillo se afloja seguido, puede necesitar arandela de presión.',
        ],
      },
      {
        title: 'Cadena floja o con eslabones duros',
        easy: 'Una cadena muy floja o con eslabones pegados vibra y golpea al rodar, sobre todo a baja velocidad.',
        steps: [
          'Revisa la tensión de la cadena en el punto medio.',
          'Gira la rueda y busca eslabones que no doblen.',
          'Lubrica la cadena; si está estirada dispareja, se cambia con los piñones.',
        ],
      },
      {
        title: 'Cauchos con poca presión o deformados',
        easy: 'Un caucho bajo de aire o con un chichón vibra y hace la moto inestable, más a velocidad.',
        steps: [
          'Revisa la presión de ambos cauchos en frío.',
          'Gira las ruedas y mira si el caucho salta o está deformado.',
          'Un caucho deformado se cambia.',
        ],
      },
      {
        title: 'Soportes del motor o bujes gastados',
        easy: 'Si la vibración se siente en los pies y el asiento y aumenta con las revoluciones, pueden ser los bujes o soportes del motor.',
        steps: [
          'Revisa los tornillos que agarran el motor al cuadro.',
          'Busca bujes de goma partidos o resecos.',
          'Es revisión de mecánico presencial.',
        ],
      },
    ],
  },
  {
    id: 'se-acelera',
    match: /se acelera sola|acelerador pegado|queda acelerada|minimo alto|revoluciona sola/,
    resumen: 'Si se acelera sola o el mínimo queda alto, casi siempre es la guaya del acelerador o una entrada de aire falsa.',
    causes: [
      {
        title: 'Guaya del acelerador pegada o mal pasada',
        easy: 'Si la guaya está reseca, doblada o mal pasada, el acelerador no regresa completo y la moto queda acelerada.',
        steps: [
          'Gira el acelerador y suéltalo: debe regresar solo, con un golpe seco.',
          'Revisa que la guaya no esté doblada ni aplastada.',
          'Lubrica la guaya o cámbiala si está deshilachada.',
        ],
      },
      {
        title: 'Tornillo de mínimo muy abierto',
        easy: 'Si alguien movió el tornillo de mínimo del carburador, la moto queda acelerada en neutro aunque todo lo demás esté bien.',
        steps: [
          'Con el motor caliente, ajusta el tornillo de mínimo poco a poco.',
          'El mínimo debe sonar parejo, sin que la moto empuje en primera con el croche apretado.',
          'Si no se estabiliza, el problema es otro.',
        ],
      },
      {
        title: 'Entrada de aire falsa en la admisión',
        easy: 'Una manguera o empaque de admisión roto deja entrar aire extra y el mínimo se sube y se pone inestable.',
        steps: [
          'Revisa la manguera entre el carburador y el motor: rajaduras o abrazaderas flojas.',
          'Escucha si hay un silbido con el motor encendido.',
          'Cambia la manguera o el empaque dañado.',
        ],
      },
      {
        title: 'Ahogador (cebador) quedado puesto',
        easy: 'Si el ahogador quedó a medio poner, la moto queda acelerada y gasta mucha gasolina.',
        steps: [
          'Verifica que la palanca del ahogador esté totalmente quitada.',
          'Revisa que la guaya del ahogador no esté pegada.',
          'Prueba de nuevo el mínimo con el motor caliente.',
        ],
      },
    ],
  },
  {
    id: 'consumo',
    match: /gasta mucha gasolina|consume|consumo|rinde poco|gasolina no rinde/,
    resumen: 'Si gasta más gasolina que antes, casi siempre es filtro de aire, bujía o carburador. También infla mucho la presión de los cauchos.',
    causes: [
      {
        title: 'Filtro de aire tapado',
        easy: 'Con el filtro tapado, el motor quema más gasolina para compensar el aire que no entra.',
        steps: [
          'Saca el filtro y revísalo a contraluz.',
          'Límpialo si es de espuma; cámbialo si es de papel y está negro.',
          'Vuelve a medir el consumo en el próximo tanque.',
        ],
      },
      {
        title: 'Bujía gastada o sucia',
        easy: 'Una bujía en mal estado quema mal la gasolina y sube el consumo, además de fallar al acelerar.',
        steps: [
          'Saca la bujía y revisa su color y el electrodo.',
          'Si está negra o gastada, cámbiala.',
          'Verifica que sea la bujía correcta para tu moto.',
        ],
      },
      {
        title: 'Carburador desajustado o rebosando',
        easy: 'Un carburador que manda gasolina de más, o que rebosa y gotea, dispara el consumo sin que te des cuenta.',
        steps: [
          'Busca olor a gasolina o goteo debajo del carburador.',
          'Revisa que el ahogador esté totalmente quitado.',
          'El ajuste fino lo hace un mecánico presencial.',
        ],
      },
      {
        title: 'Cauchos bajos de aire y cadena seca',
        easy: 'Rodar con los cauchos bajos y la cadena seca obliga al motor a trabajar más y gasta más gasolina.',
        steps: [
          'Pon la presión correcta en ambos cauchos.',
          'Lubrica y tensa la cadena como corresponde.',
          'Son dos cosas simples que se notan en el consumo.',
        ],
      },
    ],
  },
  {
    id: 'caucho',
    match: /caucho|desinfla|pinchazo|llanta|rueda pinchada|se vacia/,
    resumen: 'Un caucho que se desinfla seguido casi siempre tiene un pinchazo lento o la válvula mala. No ruedes con el caucho vacío: dañas el rin.',
    causes: [
      {
        title: 'Pinchazo lento (clavo o tornillo)',
        easy: 'Un clavo metido en el caucho deja escapar el aire poco a poco. A veces se ve la cabeza del clavo en la banda de rodamiento.',
        steps: [
          'Gira la rueda despacio y busca clavos, tornillos o cortes.',
          'Pasa agua con jabón por el caucho: donde haga burbujas, ahí fuga.',
          'Si es sin tripa (tubeless), se repara con mecha; con tripa, se parcha o se cambia.',
        ],
      },
      {
        title: 'Válvula mala o floja',
        easy: 'La válvula (el gusanillo) puede quedar floja o reseca y dejar escapar aire sin que el caucho tenga nada.',
        steps: [
          'Pon agua con jabón en la válvula y mira si burbujea.',
          'Aprieta el gusanillo con su llavecita o cámbialo, es barato.',
          'Ponle siempre la tapita a la válvula.',
        ],
      },
      {
        title: 'Rin golpeado o con fuga en el borde',
        easy: 'En cauchos sin tripa, un rin golpeado deja escapar aire por el borde, sobre todo después de un hueco fuerte.',
        steps: [
          'Busca golpes o dobleces en el borde del rin.',
          'Agua con jabón en todo el borde para ver dónde burbujea.',
          'Un rin muy golpeado lo revisa un especialista; no lo golpees tú.',
        ],
      },
      {
        title: 'Caucho vencido o cuarteado',
        easy: 'Un caucho viejo y cuarteado pierde aire por las grietas y es peligroso aunque todavía tenga dibujo.',
        steps: [
          'Busca grietas en los lados del caucho.',
          'Si está cuarteado o muy liso, se cambia aunque no esté pinchado.',
          'Revisa también la fecha de fabricación en el costado.',
        ],
      },
    ],
  },
  {
    id: 'cadena',
    match: /cadena|pinon|corona/,
    resumen: 'La cadena avisa antes de partirse: ruido, tirones y eslabones duros son las señales.',
    causes: [
      {
        title: 'Cadena floja o sin lubricar',
        easy: 'Una cadena floja golpea, suena y puede salirse. Sin lubricación se gasta rápido y se pone dura.',
        steps: [
          'Revisa la tensión en el punto medio: debe tener un juego pequeño, ni tensa como cuerda ni colgando.',
          'Lubrícala después de limpiarla, mejor con la cadena tibia.',
          'Ajusta ambos lados por igual para que la rueda quede alineada.',
        ],
      },
      {
        title: 'Cadena estirada o con eslabones duros',
        easy: 'Si al girar la rueda la cadena se tensa y se afloja por partes, está estirada dispareja o tiene eslabones pegados. Ya cumplió su vida.',
        steps: [
          'Gira la rueda y observa si la tensión cambia.',
          'Busca eslabones que no doblen al pasar por el piñón.',
          'Se cambia la cadena junto con piñón y corona, como conjunto.',
        ],
      },
      {
        title: 'Piñón o corona gastados',
        easy: 'Dientes puntiagudos o doblados como aleta de tiburón indican desgaste. Con piñones gastados, cadena nueva también se daña rápido.',
        steps: [
          'Mira los dientes de la corona: deben ser parejos, no puntiagudos.',
          'Revisa también el piñón delantero, que se gasta más rápido.',
          'Cambia el conjunto completo: cadena, piñón y corona.',
        ],
      },
      {
        title: 'Rueda trasera desalineada',
        easy: 'Si la rueda quedó torcida al tensar, la cadena trabaja de lado, suena y se gasta de un solo lado.',
        steps: [
          'Compara las marcas de ajuste de ambos lados: deben coincidir.',
          'Mira la cadena desde atrás: debe ir recta hacia el piñón.',
          'Corrige la alineación antes de rodar.',
        ],
      },
    ],
  },
  {
    id: 'ruido',
    match: /ruido|suena|golpe|cascabeleo|traqueteo|chillido|silbido|toc toc/,
    resumen: 'Para un ruido, lo primero es ubicarlo: si viene del motor, de la cadena o de los frenos. Cada uno apunta a causas distintas.',
    causes: [
      {
        title: 'Cadena floja o seca',
        easy: 'Es el ruido más común al rodar: un traqueteo que cambia con la velocidad y al soltar el acelerador.',
        steps: [
          'Revisa la tensión y lubricación de la cadena.',
          'Busca eslabones duros girando la rueda.',
          'Si el ruido se quita al lubricar y tensar, era eso.',
        ],
      },
      {
        title: 'Pastillas de freno gastadas',
        easy: 'Un chillido o roce metálico al frenar casi siempre son las pastillas acabadas avisando.',
        steps: [
          'Mira el grosor de las pastillas en la pinza.',
          'Si suena a metal, no sigas frenando así: rayas el disco.',
          'Cambia las pastillas.',
        ],
      },
      {
        title: 'Válvulas desajustadas (cascabeleo)',
        easy: 'Un tic-tic rápido arriba del motor, que sigue las revoluciones, suele ser válvulas con mucho juego. Se escucha más en frío.',
        steps: [
          'Escucha si el ruido viene de la parte alta del motor.',
          'El ajuste se hace en frío, con galgas.',
          'Es un trabajo corto de mecánico presencial.',
        ],
      },
      {
        title: 'Escape flojo o con fuga',
        easy: 'Un escape flojo suena a golpe de lata y puede soplar por la unión con el motor, con un ruido como de motor grande.',
        steps: [
          'Con la moto fría, mueve el escape con la mano: no debe tener juego.',
          'Aprieta los tornillos de la unión y del soporte.',
          'Si sopla por la junta, se cambia el empaque.',
        ],
      },
      {
        title: 'Golpe dentro del motor',
        easy: 'Un golpe seco y profundo dentro del motor, que aumenta al acelerar, es serio: puede ser biela o rodamientos. No sigas rodando así.',
        steps: [
          'No fuerces el motor ni ruedes lejos con ese golpe.',
          'Revisa el nivel de aceite de inmediato.',
          'Lo tiene que escuchar un mecánico presencial antes de que se dañe más.',
        ],
      },
    ],
  },
];

const UNKNOWN_ANSWER =
  'Con eso que me dices no puedo asegurarte la causa sin inventar, y no quiero darte un dato falso. ' +
  'Cuéntame un poco más: ¿no enciende, hace un ruido raro, o se apaga y pierde fuerza? ' +
  `Si prefieres, escríbenos por WhatsApp al ${WHATSAPP} o que lo revise un mecánico presencial.`;

function findCategory(message: string): Category | null {
  const text = normalize(message);
  return CATEGORIES.find((c) => c.match.test(text)) ?? null;
}

function clampIndex(index: number | undefined, length: number): number {
  if (index === undefined || !Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), Math.max(length - 1, 0));
}

export async function askCheo(
  message: string,
  mode: AskMode,
  vehicle?: { brand?: string; model?: string; year?: string; cc?: string },
  _history?: { question: string; answer: string }[],
  causeIndex?: number,
): Promise<CheoResult> {
  void vehicle;
  if (mode === 'solved') {
    return { answer: 'Entendido. Quedó anotado.', causes: [], parts: [], stub: false };
  }

  const category = findCategory(message);
  if (!category) {
    return { answer: UNKNOWN_ANSWER, causes: [], parts: [], stub: false };
  }

  const titles = category.causes.map((c) => c.title);
  const idx = clampIndex(causeIndex, category.causes.length);
  const cause = category.causes[idx];

  let answer: string;
  if (mode === 'not-that') {
    answer = `Entonces revisa esta: ${cause.title}. ${cause.easy}`;
  } else if (mode === 'explain-easier') {
    answer = `En palabras simples: ${cause.easy}`;
  } else if (mode === 'how-to') {
    const steps = cause.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    answer = `Para revisar esto (${cause.title}):\n${steps}`;
  } else {
    const top = category.causes.slice(0, 3);
    const list = top.map((c, i) => `${i + 1}. ${c.title}`).join('\n');
    answer =
      `Resumen: ${category.resumen}\n` +
      `Causas más probables:\n${list}\n` +
      `Revisa primero la 1: ${category.causes[0].easy}`;
  }

  return { answer, causes: titles, parts: [], stub: false };
}
