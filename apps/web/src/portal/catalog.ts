export const DOCUMENT_BASE = '/manuales/';
export const COMPLETE_MANUAL = 'fortunabet-manuales-y-reglamentos.pdf';

export const MANUALS = {
  vlt: {
    title: 'Manual y reglamento de terminales VLT',
    file: 'fortunabet-manual-vlt.pdf',
    description: 'Preparación de la terminal, controles del catálogo, retención visual de rodillos, incidencias y cierre de sesión.',
  },
  general: {
    title: 'Manual y reglamento de lotería virtual y apuestas en línea',
    file: 'fortunabet-manual-loteria-en-linea.pdf',
    description: 'Registro, jugadas, resultados, billetera de prueba y tareas del equipo de operación.',
  },
};

export const GAME_MANUALS = [
  { code: 'MER-01', name: 'Triple Andino', file: 'MER-01-triple-andino.pdf' },
  { code: 'MER-02', name: 'Kino Teleférico', file: 'MER-02-kino-teleferico.pdf' },
  { code: 'MER-03', name: 'Frutas del Páramo', file: 'MER-03-frutas-del-paramo.pdf' },
  { code: 'MER-04', name: 'Terminal Nevado', file: 'MER-04-terminal-nevado.pdf' },
  { code: 'MER-05', name: 'Animalitos de Mérida', file: 'MER-05-animalitos-de-merida.pdf' },
  { code: 'MER-06', name: 'Centena Andina', file: 'MER-06-centena-andina.pdf' },
  { code: 'MER-07', name: 'Dupleta de Montaña', file: 'MER-07-dupleta-de-montana.pdf' },
  { code: 'MER-08', name: 'Cuatrifecta de Cumbres', file: 'MER-08-cuatrifecta-de-cumbres.pdf' },
  { code: 'MER-09', name: 'Cóndor Dorado', file: 'MER-09-condor-dorado.pdf' },
  { code: 'MER-10', name: 'Andes 5 Estrella', file: 'MER-10-andes-5-estrella.pdf' },
];

export type Topic = 'vlt' | 'deportes' | 'virtuales' | 'animalitos' | 'hipica' | 'demo' | 'soporte' | 'documentacion';

export const OPERATOR_TOPICS = ['demo', 'vlt', 'soporte', 'documentacion'] as const;
export type OperatorTopic = (typeof OPERATOR_TOPICS)[number];

export const PORTAL_IMAGES = {
  cabinets: { src: '/marca/portada-maquinitas.webp', width: 900, height: 945 },
  kiosk: { src: '/marca/portada-terminal-roja.webp', width: 396, height: 1134 },
  cloverCabinet: { src: '/marca/portada-terminal-trebol.webp', width: 720, height: 1159 },
  room: { src: '/marca/portada-sala.webp', width: 1440, height: 960 },
};

export const TERMINAL = {
  name: 'Terminales VLT',
  image: PORTAL_IMAGES.kiosk,
  description: 'Modelo de operación para maquinitas de videolotería en salas y puntos de atención.',
  features: [
    { title: 'Sesiones por terminal', text: 'La propuesta identifica cada equipo y organiza la apertura, el uso y el cierre de sesión.' },
    { title: 'Control de sala', text: 'El manual indica cómo registrar incidencias y conciliar los movimientos de prueba.' },
    { title: 'Puesta en marcha', text: 'La guía detalla la revisión de conectividad, catálogo y accesos antes de iniciar una sesión.' },
  ],
  steps: [
    'Revisa el equipo, la conectividad y el catálogo previsto para la sala.',
    'Identifica la terminal, registra la apertura y comprueba los eventos de la sesión de prueba.',
    'Cierra la sesión, concilia los movimientos de prueba y deja constancia de cualquier incidencia.',
  ],
};

export const TOPIC_NAMES: Record<Topic, string> = {
  demo: 'Demostración de la plataforma',
  vlt: 'Terminales VLT',
  deportes: 'Apuestas deportivas',
  virtuales: 'Juegos virtuales',
  animalitos: 'Animalitos de Mérida',
  hipica: 'Hípica virtual',
  soporte: 'Soporte',
  documentacion: 'Manuales y documentación',
};

export const navigation = [
  { label: 'Inicio', to: '/' },
  { label: 'Maquinitas', to: '/productos' },
  { label: 'Nosotros', to: '/nosotros' },
  { label: 'Preguntas frecuentes', to: '/faq' },
  { label: 'Soporte', to: '/soporte' },
  { label: 'Manuales', to: '/documentacion' },
  { label: 'Contacto', to: '/contacto' },
];

