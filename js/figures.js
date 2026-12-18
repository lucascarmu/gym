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

// Ejercicios que se pueden agregar a un día con su dibujo, agrupados por zona.
export const CATALOG = [
  { group: 'Pecho', items: [
    { figure: 'press-plano', name: 'Press plano' },
    { figure: 'press-inclinado-smith', name: 'Press inclinado Smith' },
    { figure: 'aperturas-polea-arrodillado', name: 'Polea aperturas' },
  ] },
  { group: 'Hombros', items: [
    { figure: 'hombro-polea', name: 'Hombro polea' },
    { figure: 'press-militar-uni', name: 'Press militar uni' },
    { figure: 'posterior-mancuernas', name: 'Hombro posterior con mancuernas' },
  ] },
  { group: 'Brazos', items: [
    { figure: 'triceps-uni', name: 'Tríceps uni' },
    { figure: 'triceps-polea', name: 'Tríceps polea' },
    { figure: 'biceps-scott', name: 'Bíceps Scott' },
    { figure: 'curl-biceps', name: 'Curl bíceps' },
  ] },
  { group: 'Espalda', items: [
    { figure: 'dorsalera', name: 'Dorsalera' },
    { figure: 'remo-uni-polea', name: 'Remo uni' },
  ] },
  { group: 'Piernas', items: [
    { figure: 'sillon-cuadriceps', name: 'Sillón cuádriceps' },
    { figure: 'sillon-isquios', name: 'Sillón isquios' },
    { figure: 'prensa', name: 'Prensa' },
    { figure: 'squat-guiado', name: 'Squat guiado' },
    { figure: 'deadlift', name: 'Deadlift' },
  ] },
  { group: 'Abdomen', items: [
    { figure: 'elevacion-piernas-colgado', name: 'Elevación de piernas colgado', bodyweight: true },
  ] },
];

export const normalize = (name) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const CATALOG_BY_NAME = Object.fromEntries(CATALOG.flatMap((g) => g.items).map((x) => [normalize(x.name), x.figure]));

export function figureKeyFor(name) {
  const key = normalize(name);
  return BY_NAME[key] ?? CATALOG_BY_NAME[key] ?? null;
}

export const FIGURE_KEYS = Object.keys(DIBUJOS);

export function figureSvg(key, label = '') {
  if (!key || !Object.hasOwn(DIBUJOS, key)) return '';
  const paths = ['e', 'w', 'b'].filter((t) => DIBUJOS[key][t]).map((t) => `<path class="f${t}" d="${DIBUJOS[key][t]}"/>`).join('');
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="fig" viewBox="${MARCO}" ${a11y}>${paths}</svg>`;
}
