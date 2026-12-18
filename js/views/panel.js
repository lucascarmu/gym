// Pantalla completa que sube desde abajo (la misma del entrenamiento), para el estudio y la carga de comida.

export function openPanel({ accent = 'var(--green)', onClose } = {}) {
  const overlay = document.getElementById('overlay');
  overlay.style.setProperty('--accent', accent);
  overlay.innerHTML = '<div class="pn"></div>';
  const root = overlay.firstElementChild;

  function close() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('locked');
    onClose?.();
    setTimeout(() => { if (!overlay.classList.contains('open')) overlay.innerHTML = ''; }, 400);
  }

  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');
  return { root, close };
}
