import type { VltGame } from './VltGames';

export type VltGameInfo = {
  engine: 'lines' | 'ways' | 'anywhere' | 'roulette' | 'race';
  cols?: number;
  rows?: number;
  lines?: number[][] | null;
  ways?: number | null;
  tiers?: number[] | null;
  scatter?: { min: number; spins: number } | null;
  feature?: { type: 'respinLock' | 'wildReels'; maxRespins?: number } | null;
  fullScreenMult?: number | null;
  ladder?: { base: number[]; free: number[] } | null;
  multValues?: { baseEnabled: boolean } | null;
  symbols?: Record<string, { n: string }>;
  roulette?: { wheel: number[]; boost: { count: number; values: number[] } | null };
  zoo?: { animals: { id: number; name: string }[]; payout: number };
  /** Tragamonedas de azar (bingo, keno, cartas, póquer…): reglas propias del bono. */
  chance?: { kind: string; rules: string[] } | null;
  theme?: { cue?: string };
};

type Feature = { title: string; text: string };
type Guide = {
  format?: string;
  payment?: string;
  features: Feature[];
  steps: string[];
};

const number = new Intl.NumberFormat('es-VE', { maximumFractionDigits: 2 });

export function gameGuide(game: VltGame, info?: VltGameInfo): Guide {
  if (game.id === 'recta-final') return {
    format: '8 caballos por carrera',
    payment: 'Ganador y Exacta',
    features: [
      { title: 'Rondas compartidas', text: 'El tablero cierra cada 100 segundos y liquida el boleto de la ronda.' },
      { title: 'Ganador y Exacta', text: 'La diagonal paga al ganador. Fuera de la diagonal, la fila marca el primero y la columna el segundo.' },
      { title: 'Bono de carrera', text: 'En algunas rondas se duplican o triplican los pagos acertados.' },
    ],
    steps: ['Elige una ficha y toca una cuota.', 'Puedes retirar fichas antes de que cierre la ronda.', 'Consulta la llegada y el historial cuando se publique el resultado.'],
  };
  if (game.id === 'club-frutal') return {
    format: '5 × 3 · Rodillos × filas',
    payment: '10 líneas fijas',
    features: [
      { title: 'Pago desde tres símbolos', text: 'Las combinaciones se forman desde el primer rodillo y pagan con tres, cuatro o cinco símbolos consecutivos.' },
      { title: 'Gabinete arcade', text: 'Incluye tabla de pagos, historial y controles de velocidad.' },
    ],
    steps: ['Elige el importe de la jugada.', 'Pulsa Girar para iniciar una ronda.', 'Consulta la tabla de pagos y el historial desde el menú.'],
  };
  if (game.category === 'carreras') return {
    format: game.tag.split(' · ')[0],
    payment: 'Ganador, Place y Show',
    features: [
      { title: 'Ficha de cada caballo', text: 'Consulta sus cualidades y compara su desempeño según la pista y la distancia.' },
      { title: 'Modalidades por posición', text: 'Ganador paga al primero. Place y Show cubren los dos y los tres primeros, respectivamente, cuando están disponibles.' },
      { title: 'Cámaras de carrera', text: 'Cambia entre cámara automática, lateral, frontal y de meta.' },
    ],
    steps: [
      'Elige un caballo y consulta su ficha con el botón de información.',
      'Selecciona la modalidad disponible y ajusta el importe con + o −.',
      'Pulsa Iniciar carrera. Consulta el orden de llegada cuando termine la carrera.',
    ],
  };
  if (game.category === 'zoo') return {
    format: info?.zoo && `${info.zoo.animals.length} animales`,
    payment: 'Cuota fija por animal',
    features: [
      { title: 'Rueda de animales', text: 'Cada animal ocupa una posición y tiene la misma probabilidad de salir.' },
      { title: 'Boletos con varios animales', text: 'Puedes repartir las fichas entre distintos animales en un mismo giro.' },
      ...(info?.zoo ? [{ title: 'Premio del animal ganador', text: `Devuelve ×${number.format(info.zoo.payout)} el importe colocado en ese animal, incluida la ficha.` }] : []),
    ],
    steps: [
      'Selecciona el valor de la ficha y toca uno o varios animales.',
      'Revisa el boleto. Puedes retirar fichas antes de confirmar.',
      'Pulsa Girar y consulta qué animal señala la rueda.',
    ],
  };
  if (game.category === 'ruleta') {
    const boost = info?.roulette?.boost;
    return {
      format: info?.roulette && `Europea · ${info.roulette.wheel.length} casillas`,
      payment: 'Plenos, combinadas y exteriores',
      features: [
        { title: 'Mesa europea', text: 'La rueda tiene un solo cero. La mesa admite fichas sobre números, grupos y apuestas exteriores.' },
        ...(boost ? [{ title: 'Multiplicadores del Eclipse', text: `En cada giro, ${boost.count} números reciben un multiplicador. Solo se aplica a la ficha de pleno del número ganador.` }] : []),
        { title: 'Edición de fichas', text: 'Deshaz la última ficha, dobla la mesa, repite la jugada anterior o limpia el tablero.' },
      ],
      steps: [
        'Elige el valor de la ficha y colócala sobre los números o grupos que quieras jugar.',
        'Revisa el total de la mesa y ajusta las fichas antes de girar.',
        'Pulsa Girar y consulta el resultado de la rueda y el detalle del pago.',
      ],
    };
  }

  const features: Feature[] = [];
  const poker = info?.chance?.kind === 'poker';
  if (info?.chance) features.push({ title: info.theme?.cue || 'Bono de azar', text: info.chance.rules.join(' ') });
  if (info?.symbols?.W && !poker) features.push({
    title: 'Comodín',
    text: `El símbolo «${info.symbols.W.n}» sustituye símbolos de pago para completar combinaciones.`,
  });
  if (info?.feature?.type === 'respinLock') features.push({
    title: 'Respin con bloqueo',
    text: 'En el bonus, los símbolos que aparecen quedan bloqueados y las casillas vacías vuelven a girar sin una apuesta adicional.',
  });
  if (info?.feature?.type === 'wildReels') features.push({
    title: 'Rodillos comodín',
    text: 'Al activarse esta función, algunos rodillos se convierten por completo en comodines antes de evaluar el pago.',
  });
  if (info?.fullScreenMult && info.fullScreenMult > 1) features.push({
    title: `Pantalla llena ×${info.fullScreenMult}`,
    text: 'Completar la pantalla con el mismo símbolo, con o sin comodines, multiplica la ganancia de la ronda.',
  });
  if (info?.engine === 'ways' || info?.engine === 'anywhere') features.push({
    title: 'Caídas',
    text: 'Los símbolos ganadores dejan espacio para que entren símbolos nuevos sin una apuesta adicional.',
  });
  if (info?.scatter) features.push({
    title: 'Giros gratis',
    text: `Con ${info.scatter.min} scatters o más se activan ${info.scatter.spins} giros gratis con el importe de la jugada que los activó.`,
  });
  if (info?.ladder || info?.multValues) features.push({
    title: 'Multiplicadores',
    text: info.ladder
      ? 'La escalera de multiplicadores avanza con cada caída que paga.'
      : 'Durante los giros gratis, los multiplicadores se acumulan en las jugadas con premio.',
  });
  features.push(
    { title: 'Giro automático', text: 'Elige una cantidad de giros desde Auto. Puedes detener la secuencia durante la partida.' },
    { title: 'Modo Turbo', text: 'Acorta las animaciones del juego.' },
    { title: 'Retener rodillos', text: 'Mantiene los símbolos visibles hasta que se revela el resultado del siguiente giro manual. Es un efecto visual.' },
  );

  const payment = poker ? 'Manos de póquer en la fila central'
    : info?.lines?.length ? `${info.lines.length} líneas fijas`
    : info?.ways ? `${number.format(info.ways)} formas de ganar`
      : info?.tiers?.length ? `Desde ${info.tiers[0]} símbolos iguales`
        : undefined;

  return {
    format: info?.cols && info.rows ? `${info.cols} × ${info.rows} · Rodillos × filas` : undefined,
    payment,
    features,
    steps: [
      'Ajusta el valor de la jugada con los controles de apuesta.',
      'Pulsa Girar o la barra espaciadora para iniciar un giro manual.',
      'Abre Menú para consultar la tabla de pagos, las reglas y el historial.',
    ],
  };
}
