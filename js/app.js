import { load, save } from './store.js';
import { renderHome } from './views/home.js';
import { renderProgress } from './views/progress.js';
import { renderFood, showToday } from './views/food.js';
import { renderSettings } from './views/settings.js';

const view = document.getElementById('view');
const screens = { train: renderHome, food: renderFood, progress: renderProgress, settings: renderSettings };
let tab = 'train';

const ctx = {
  state: load(),
  save() { save(ctx.state); },
  replace(next) { ctx.state = next; save(next); render(); },
  go(next) { if (next === 'food') showToday(); tab = next; render(); window.scrollTo(0, 0); },
  render,
};

function render() {
  document.querySelectorAll('.tabs button').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  screens[tab](view, ctx);
}

document.querySelector('.tabs').addEventListener('click', (e) => {
  const button = e.target.closest('[data-tab]');
  if (button) ctx.go(button.dataset.tab);
});

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

render();
