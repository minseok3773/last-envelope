// Check in parallel with the opening animation. First-time offline storage
// runs in the background. Only a patch for an older game holds the opening.
export function checkUpdates(canResume) {
  const button = document.querySelector('#check-update');
  const status = document.querySelector('#update-status');
  const install = document.querySelector('#inst-offline');
  const boot = document.querySelector('#boot');
  const version = document.querySelector('meta[name="game-version"]').content;
  status.textContent = '버전 ' + version;
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') {
    button.hidden = true;
    return;
  }
  const worker = navigator.serviceWorker;
  let pending = false, opening = true, untouched = true, applying = false;
  let patching = false;
  let ready, sent, deadline, timeout, retry, lastCheck = 0;
  let release;
  const startup = new Promise(resolve => { release = resolve; });
  function report(message) {
    status.textContent = '버전 ' + version + ' · ' + message;
  }
  function showBoot(message, percent) {
    if (!opening || !boot) return;
    boot.querySelector('p').textContent = message;
    boot.classList.toggle('updating', percent != null);
    if (percent != null) boot.style.setProperty('--patch', percent + '%');
  }
  function startPlaying() {
    if (!opening || applying) return;
    clearTimeout(deadline);
    opening = false;
    release();
  }
  function finish() {
    clearTimeout(retry);
    clearTimeout(timeout);
    pending = false;
    button.disabled = false;
  }
  function failed() {
    finish();
    showBoot('게임을 시작합니다…');
    startPlaying();
    report('연결되면 자동으로 다시 확인합니다');
    install.textContent = '오프라인 저장을 마치지 못했어요. 연결되면 다시 시도합니다.';
    if (navigator.onLine) retry = setTimeout(() => { if (!document.hidden) check(); }, 60000);
  }

  // Never restart over an investigation, dialogue or unsaved movement.
  // Ready patches are already committed for the next normal launch.
  function apply() {
    if (!ready || applying || document.hidden || (!opening && (!untouched || !canResume()))) return;
    const key = 'last-envelope:reloading:' + location.pathname;
    try {
      if (sessionStorage.getItem(key) === ready.revision) return;
      sessionStorage.setItem(key, ready.revision);
    } catch {} // Private browsing may disallow storage.
    applying = true;
    showBoot('버전 ' + ready.version + ' 적용 중…', 100);
    location.reload();
  }
  function interacted() { if (!opening) untouched = false; }
  for (const type of ['pointerdown','keydown','touchstart']) {
    addEventListener(type, interacted, {capture:true,passive:true});
  }

  worker.addEventListener('message', event => {
    const data = event.data || {};
    if (data.type !== 'offline-progress' || (worker.controller && event.source !== worker.controller)) return;
    if (data.error) return failed();
    if (data.target) {
      const percent = data.total ? Math.floor(100 * data.done / data.total) : 0;
      if (data.patch || Number(data.target) > Number(version)) {
        if (opening && !patching) {
          patching = true;
          clearTimeout(deadline);
          deadline = setTimeout(startPlaying, 18000);
        }
        showBoot('버전 ' + data.target + ' 업데이트 중 · ' + percent + '%', percent);
        report('자동 업데이트 중 · ' + percent + '%');
      } else {
        startPlaying();
        report('오프라인 저장 중 · ' + percent + '%');
      }
      install.textContent = '오프라인 저장 중 · ' + percent + '%';
      return;
    }
    if (!data.version || data.done !== data.total) return;
    finish();
    install.textContent = '✓ 인터넷 없이도 할 수 있게 저장했어요';
    if (data.patch || Number(data.version) > Number(version)) {
      ready = {version:data.version, revision:data.revision || String(data.version)};
      button.hidden = true;
      report('다음 시작 시 자동 적용');
      apply();
    } else {
      showBoot('봉투를 여는 중…');
      report('최신 버전');
    }
    startPlaying();
  });

  function request(controller) {
    if (!controller || controller === sent) return;
    sent = controller;
    controller.postMessage('check-game-update');
  }
  worker.addEventListener('controllerchange', () => request(worker.controller));
  async function check() {
    if (ready) return apply();
    if (pending || applying) return;
    clearTimeout(retry);
    if (navigator.onLine === false) return failed();
    pending = true;
    lastCheck = Date.now();
    sent = null;
    button.disabled = true;
    report('자동 확인 중…');
    showBoot('업데이트 확인 중…');
    timeout = setTimeout(failed, 90000);
    try {
      // The installed worker can check immediately while its own upgrade runs.
      // Older workers ignore this message until controllerchange.
      request(worker.controller);
      const reg = await worker.register('./sw.js', {updateViaCache:'none'});
      if (reg.active && !reg.installing) reg.update().catch(()=>{});
      const registration = await worker.ready;
      if (pending) request(worker.controller || registration.active);
    } catch { if (!sent) failed(); }
  }
  function resumed() {
    if (document.hidden) return;
    untouched = true;
    if (ready) apply();
    else if (Date.now()-lastCheck > 15000) check();
  }
  button.onclick = check;
  addEventListener('online', check);
  addEventListener('offline', () => { if (pending) failed(); });
  addEventListener('pageshow', event => { if (event.persisted) resumed(); });
  document.addEventListener('visibilitychange', resumed);
  deadline = setTimeout(startPlaying, 3000);
  check();
  if (!worker.controller) startPlaying();
  return startup;
}
