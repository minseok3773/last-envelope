// The opening envelope is drawn by index.html before any script has loaded.
// Here it only waits for its short animation, then makes way for the game.
const boot = document.querySelector('#boot');
const opening = 2100; // Milliseconds from the start of the page.

export function envelopeOpened(skip) {
  if (!boot || skip) return;
  boot.dataset.ready = 'true';
  const left = opening - performance.now();
  if (left <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  return new Promise(resolve => {
    const done = () => { clearTimeout(timer); removeEventListener('keydown', done); resolve(); };
    const timer = setTimeout(done, left);
    boot.addEventListener('click', done, {once:true});
    addEventListener('keydown', done);
  });
}

export function leaveEnvelope() {
  if (!boot) return;
  boot.dataset.ready = 'true';
  // Two frames: the scene beneath has been drawn by the time this fades.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    boot.classList.add('gone');
    setTimeout(() => boot.remove(), 600);
  }));
}
