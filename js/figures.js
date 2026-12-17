// Dibujos de cada ejercicio: pictogramas sacados de escenas 3D (scenes.js + pictos.js), ya
// pasados a vector en dibujos.js (se regeneran con: npm run dibujos).
import { DIBUJOS, MARCO } from './dibujos.js';

// Nombre del ejercicio (sin tildes ni mayúsculas) → dibujo.
const BY_NAME = {
  'press plano': 'press-plano',
  'press inclinado smith': 'press-inclinado-smith',
  'polea aperturas': 'aperturas-polea-arrodillado',
  'sillon cuadriceps': 'sillon-cuadriceps',
  'prensa': 'prensa',
  'squat guiado': 'squat-guiado',
  'deadlift': 'deadlift',
  'dorsalera': 'dorsalera',
  'hombro posterior manc': 'posterior-mancuernas',
  'biceps scott': 'biceps-scott',
  'curl biceps': 'curl-biceps',
  'plano salida': 'press-plano',
  'hombro polea': 'hombro-polea',
  'triceps uni': 'triceps-uni',
  'tricep uni': 'triceps-uni',
  'triceps polea': 'triceps-polea',
  'tricep polea': 'triceps-polea',
  'press militar uni': 'press-militar-uni',
  'sillon isquios': 'sillon-isquios',
  'elevacion de cadera': 'elevacion-piernas-colgado',
  'remo uni': 'remo-uni-polea',
};

const normalize = (name) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function figureKeyFor(name) {
  return BY_NAME[normalize(name)] ?? null;
}

export const FIGURE_KEYS = Object.keys(DIBUJOS);

export function figureSvg(key, label = '') {
  if (!key || !Object.hasOwn(DIBUJOS, key)) return '';
  const paths = ['e', 'w', 'b'].filter((t) => DIBUJOS[key][t]).map((t) => `<path class="f${t}" d="${DIBUJOS[key][t]}"/>`).join('');
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="fig" viewBox="${MARCO}" ${a11y}>${paths}</svg>`;
}
