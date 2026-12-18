// Selector deslizante horizontal: una regla (peso) o una tira de números (reps).
// Usa el scroll nativo con "snap", así se siente como en cualquier app de iPhone.

// `isMajor(valor, índice)` elige qué rayas llevan número; por defecto, una cada 2, 4 o 5 según el paso.
export function createPicker({ values, value, variant = 'ruler', step = 1, format = String, label = '', isMajor = null, onChange }) {
  const width = variant === 'numbers' ? 56 : step >= 5 ? 20 : 14;
  const majorEvery = step >= 5 ? 2 : step >= 2.5 ? 4 : 5;
  const markMajor = isMajor ?? ((v, i) => i % majorEvery === 0);

  const el = document.createElement('div');
  el.className = `picker ${variant}`;
  el.style.setProperty('--w', `${width}px`);

  const items = values.map((v, i) => {
    if (variant === 'numbers') return `<span class="num" data-i="${i}">${format(v)}</span>`;
    const major = markMajor(v, i);
    return `<span class="tick${major ? ' major' : ''}">${major ? `<b>${format(v)}</b>` : ''}</span>`;
  }).join('');
  el.innerHTML = `<div class="track" tabindex="0" role="slider" aria-label="${label}"><i class="pad"></i>${items}<i class="pad"></i></div>`;
  const track = el.firstElementChild;

  let index = Math.max(0, values.indexOf(value));
  let frame = 0;

  const mark = () => {
    track.setAttribute('aria-valuenow', values[index]);
    track.setAttribute('aria-valuetext', format(values[index]));
    if (variant === 'numbers') {
      track.querySelector('.num.on')?.classList.remove('on');
      track.querySelector(`.num[data-i="${index}"]`)?.classList.add('on');
    }
  };

  track.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const i = Math.min(values.length - 1, Math.max(0, Math.round(track.scrollLeft / width)));
      if (i === index) return;
      index = i;
      mark();
      onChange?.(values[i]);
    });
  }, { passive: true });

  const goTo = (i, smooth) => {
    index = Math.min(values.length - 1, Math.max(0, i));
    mark();
    track.scrollTo({ left: index * width, behavior: smooth ? 'smooth' : 'auto' });
  };

  track.addEventListener('click', (e) => {
    const num = e.target.closest('.num');
    if (num) { goTo(Number(num.dataset.i), true); onChange?.(values[index]); }
  });
  track.addEventListener('keydown', (e) => {
    const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!delta) return;
    e.preventDefault();
    goTo(index + delta, true);
    onChange?.(values[index]);
  });

  mark();
  return {
    el,
    setValue(v, smooth = false) {
      let i = values.indexOf(v);
      if (i < 0) i = values.reduce((best, x, j) => (Math.abs(x - v) < Math.abs(values[best] - v) ? j : best), 0);
      goTo(i, smooth);
    },
  };
}
