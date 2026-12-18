// Lee lo que copia el atajo «Gym Watch»: `gym-watch activa=N reposo=N dias=N` (kcal de los últimos
// días completos, sumadas). Devuelve el gasto diario promedio o por qué no sirve.

const MIN_DAYS = 7;
const MIN_KCAL = 1200;
const MAX_KCAL = 6000;

// El iPhone en español puede escribir 8.512, 8,512 o 8 512: los separadores de miles se ignoran.
// Un separador al final seguido de 1–2 o de 4 o más dígitos es la coma decimal (25.200,45 o 25200.4512);
// con exactamente 3 es de miles (8.512).
function number(text, key) {
  const match = text.match(new RegExp(`${key}\\s*=\\s*(\\d[\\d.,\\s\\u00a0\\u202f]*)`, 'i'));
  if (!match) return null;
  const raw = match[1].replace(/[\s  ]/g, '');
  const decimal = raw.match(/^(.*\d)[.,](\d{1,2}|\d{4,})$/);
  const whole = (decimal ? decimal[1] : raw).replace(/\D/g, '');
  return Number(decimal ? `${whole}.${decimal[2]}` : whole);
}

export function parseWatch(text) {
  const source = String(text ?? '');
  if (!/gym-watch/i.test(source)) return { error: 'format' };
  const active = number(source, 'activa');
  const resting = number(source, 'reposo');
  const days = number(source, 'd[ií]as');
  if (active === null || resting === null || days === null) return { error: 'format' };
  if (days < MIN_DAYS) return { error: 'days', days };
  const kcal = Math.round((active + resting) / days);
  if (kcal < MIN_KCAL || kcal > MAX_KCAL) return { error: 'range', kcal };
  return { kcal, days };
}
