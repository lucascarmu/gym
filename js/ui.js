// Ayudas de interfaz compartidas por todas las pantallas.

const PLATES = ['var(--red)', 'var(--blue)', 'var(--yellow)', 'var(--green)', 'var(--chalk)'];
export const dayColor = (index) => PLATES[index % PLATES.length];

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const icon = {
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
};

let toastTimer;
export function toast(message, kind = '') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = `show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = kind; }, kind === 'record' ? 3200 : 2200);
}

// En iOS 18+ tocar el label de un interruptor nativo produce una vibración corta.
let hapticLabel;
export function haptic() {
  try {
    if (!hapticLabel) {
      hapticLabel = document.createElement('label');
      hapticLabel.className = 'haptic';
      hapticLabel.setAttribute('aria-hidden', 'true');
      hapticLabel.innerHTML = '<input type="checkbox" switch tabindex="-1">';
      document.body.append(hapticLabel);
    }
    hapticLabel.click();
    navigator.vibrate?.(12);
  } catch { /* sin vibración, no pasa nada */ }
}

// Hoja inferior con una acción y "Cancelar". Devuelve true si se confirmó.
export function confirmSheet({ title, message = '', action, tone = 'danger' }) {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'sheet-back';
    back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
      <p>${esc(title)}</p>${message ? `<p class="msg">${esc(message)}</p>` : ''}
      <button class="${tone}" data-ok>${esc(action)}</button>
      <button data-cancel>Cancelar</button></div>`;
    const done = (value) => { back.remove(); resolve(value); };
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-ok]')) done(true);
      else if (e.target.closest('[data-cancel]') || e.target === back) done(false);
    });
    document.body.append(back);
    back.querySelector('[data-ok]').focus();
  });
}

// Hoja con un campo de texto. Devuelve el texto o null.
export function promptSheet({ title, value = '', action = 'Guardar', placeholder = '' }) {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'sheet-back';
    back.innerHTML = `<form class="sheet" role="dialog" aria-modal="true">
      <p>${esc(title)}</p>
      <input class="field" name="v" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" enterkeyhint="done">
      <button class="primary" type="submit">${esc(action)}</button>
      <button type="button" data-cancel>Cancelar</button></form>`;
    const form = back.querySelector('form');
    const done = (v) => { back.remove(); resolve(v); };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = form.v.value.trim();
      done(v || null);
    });
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-cancel]') || e.target === back) done(null);
    });
    document.body.append(back);
    form.v.focus();
  });
}

export function longDate(date = new Date()) {
  const text = date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function shortDate(iso) {
  return new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
}

// Hoja con varias acciones. Devuelve la clave elegida o null.
export function actionSheet({ title, actions }) {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'sheet-back';
    back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
      <p>${esc(title)}</p>
      ${actions.map((a) => `<button class="${a.tone ?? ''}" data-key="${a.key}">${esc(a.label)}</button>`).join('')}
      <button data-cancel>Cancelar</button></div>`;
    const done = (v) => { back.remove(); resolve(v); };
    back.addEventListener('click', (e) => {
      const b = e.target.closest('[data-key]');
      if (b) done(b.dataset.key);
      else if (e.target.closest('[data-cancel]') || e.target === back) done(null);
    });
    document.body.append(back);
  });
}
