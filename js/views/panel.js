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

  // Termina de subir con el fin de la transición (o a los 400 ms si no hay transición).
  let ready = false;
  const opened = new Promise((resolve) => {
    const done = () => { ready = true; overlay.removeEventListener('transitionend', onEnd); resolve(); };
    const onEnd = (e) => { if (e.target === overlay && e.propertyName === 'transform') done(); };
    overlay.addEventListener('transitionend', onEnd);
    setTimeout(done, 400);
  });

  // En el iPhone, enfocar un campo mientras la pantalla todavía está subiendo hace que el teclado corra
  // la página hacia abajo (para él el campo está al fondo) y queda corrida. Mientras sube, el teclado se
  // abre con un campo invisible arriba de todo y, cuando la pantalla llegó, el foco pasa al campo real.
  function focus(input) {
    if (ready) { input.focus(); return; }
    const proxy = document.createElement('input');
    proxy.className = 'focus-proxy';
    proxy.type = input.type || 'text';
    proxy.tabIndex = -1;
    proxy.setAttribute('aria-hidden', 'true');
    proxy.setAttribute('autocomplete', 'off');
    document.body.append(proxy);
    proxy.focus({ preventScroll: true });
    opened.then(() => {
      if (input.isConnected && document.activeElement === proxy) {
        if (proxy.value) { input.value += proxy.value; input.dispatchEvent(new Event('input')); }
        input.focus({ preventScroll: true });
      }
      proxy.remove();
    });
  }

  return { root, close, focus };
}
