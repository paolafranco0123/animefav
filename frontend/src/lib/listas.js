// Las cinco listas de cada cuenta se guardan en inglés; aquí está cómo se muestran y en qué orden.
const NOMBRES = {
  'Watching': 'Viendo',
  'Completed': 'Completado',
  'Plan to Watch': 'Pendiente',
  'On-Hold': 'En pausa',
  'Dropped': 'Abandonado',
};

export const nombreLista = (nombre) => NOMBRES[nombre] || nombre;

const ORDEN = Object.keys(NOMBRES);
export const ordenarListas = (listas) => [
  ...listas.filter((l) => l.tipo === 'predeterminada').sort((a, b) => ORDEN.indexOf(a.nombre) - ORDEN.indexOf(b.nombre)),
  ...listas.filter((l) => l.tipo !== 'predeterminada'),
];

export const COLORES = {
  blue:   { nombre: 'Azul',     valor: '#60a5fa' },
  green:  { nombre: 'Verde',    valor: '#4ade80' },
  purple: { nombre: 'Morado',   valor: '#c084fc' },
  yellow: { nombre: 'Amarillo', valor: '#facc15' },
  rose:   { nombre: 'Rosa',     valor: '#fb7185' },
  orange: { nombre: 'Naranja',  valor: '#fb923c' },
  cyan:   { nombre: 'Cian',     valor: '#22d3ee' },
  gray:   { nombre: 'Gris',     valor: '#9ca3af' },
};

// Solo las listas creadas por el usuario tienen color propio
export const colorLista = (lista) => (lista.tipo === 'personalizada' ? (COLORES[lista.color] || COLORES.gray).valor : null);

export const contarAnimes = (n) => `${n} ${n === 1 ? 'anime' : 'animes'}`;
