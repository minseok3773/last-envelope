// Both the playable game and the gallery use this view. It never writes a save.
export function closeNotebook(dialog) {
  dialog.hidden = true;
  document.getElementById('btn-notebook')?.focus({preventScroll:true});
}

export function showNotebook(dialog, clues) {
  const close = dialog.querySelector('.nb-close');
  const list = dialog.querySelector('.nb-list');
  const detail = dialog.querySelector('.nb-detail');
  dialog.querySelector('.nb-count').textContent = '단서 ' + clues.length + '개';
  list.replaceChildren();
  list.hidden = !clues.length;

  let selected;
  function select(button, clue) {
    selected?.setAttribute('aria-pressed', 'false');
    selected = button;
    button.setAttribute('aria-pressed', 'true');
    const heading = document.createElement('h3');
    const body = document.createElement('p');
    heading.textContent = clue.name;
    body.textContent = clue.desc;
    detail.replaceChildren(heading, body);
    detail.scrollTop = 0;
  }
  if (list.hidden) {
    const empty = document.createElement('p');
    empty.className = 'nb-empty';
    empty.textContent = '아직 모은 단서가 없습니다.';
    detail.replaceChildren(empty);
  }
  for (const clue of clues) {
    const button = document.createElement('button');
    button.className = 'nb-item';
    button.textContent = clue.name;
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => select(button, clue);
    list.append(button);
  }
  if (clues.length) select(list.lastElementChild, clues[clues.length - 1]);

  close.onclick = () => closeNotebook(dialog);
  dialog.onclick = (e) => { if (e.target === dialog) closeNotebook(dialog); };
  dialog.onkeydown = (e) => {
    // Keep keyboard focus inside the notebook while the field is paused.
    if (e.key !== 'Tab') return;
    if (e.shiftKey ? e.target === close : e.target === detail) {
      e.preventDefault();
      (e.shiftKey ? detail : close).focus({preventScroll:true});
    }
  };
  dialog.hidden = false;
  // Bring the latest clue into view without scrolling the transformed stage.
  list.scrollTop = list.scrollHeight;
  close.focus({preventScroll:true});
}
