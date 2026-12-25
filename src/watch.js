// The same story commands run in both modes. Viewing has its own save slot.
export const watch = {
  active: false,
  paused: false,
  speed: 2,
};

const controls = document.querySelector('#playback');
const pause = document.querySelector('#pause');
const speed = document.querySelector('#speed');
const panels = [...document.querySelectorAll('#help, #settings, #notebook, #install, #hero-viewer')];

export function showControls(viewing) {
  watch.active = viewing;
  controls.hidden = false;
  pause.hidden = !viewing;
  document.querySelector('#stage').classList.toggle('watching', viewing);
  for (const id of ['choices', 'deduce']) document.getElementById(id).inert = viewing;
  updateSpeed();
}

function updateSpeed() {
  speed.textContent = watch.speed + '×';
  speed.setAttribute('aria-label', '진행 속도 ' + watch.speed + '배속');
  document.documentElement.style.setProperty('--speed', watch.speed);
}
speed.onclick = () => {
  watch.speed = watch.speed === 2 ? 1 : 2;
  updateSpeed();
  speed.blur();
};
pause.onclick = () => {
  watch.paused = !watch.paused;
  pause.textContent = watch.paused ? '▶  재생' : 'Ⅱ  일시정지';
  pause.setAttribute('aria-pressed', String(watch.paused));
  pause.blur();
};

export function blocked() {
  return document.hidden || watch.paused || panels.some(panel => !panel.hidden);
}

// Measure story time, not frames. A background tab must not skip scenes.
export function wait(ms, draw) {
  return new Promise(resolve => {
    let elapsed = 0, last = performance.now();
    function frame(now) {
      if (!blocked()) elapsed += Math.min(100, Math.max(0, now - last)) * watch.speed;
      last = now;
      if (draw) draw(elapsed);
      if (elapsed >= ms) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

// Leave the complete line visible after the typewriter finishes.
export function readingTime(text) {
  return Math.max(2000, 850 + [...text].length * 78);
}

// Ask each one-time interview question first. Skip repeatable wrong answers.
export function nextQuestion(visible) {
  return visible.find(o => o.retry && o.unless) || visible.filter(o => !o.retry).pop();
}

export async function highlight(button, ms) {
  button.classList.add('watch-target');
  await wait(ms);
  button.classList.remove('watch-target');
}
