// Update the current app in place. The user can finish a dialogue before
// restarting, and opening the installation page never clears a saved game.
export function checkUpdates() {
  const button = document.querySelector('#check-update');
  const status = document.querySelector('#update-status');
  const install = document.querySelector('#inst-offline');
  const version = document.querySelector('meta[name="game-version"]').content;
  status.textContent = '버전 ' + version;
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') {
    button.hidden = true;
    return;
  }
  const worker = navigator.serviceWorker;
  let pending = false, lastCheck = 0, available = false, timeout;
  function report(message) {
    status.textContent = '버전 ' + version + ' · ' + message;
  }
  function finish() {
    clearTimeout(timeout);
    pending = false;
    button.disabled = false;
  }
  function failed() {
    finish();
    report('연결 후 다시 확인하세요');
    install.textContent = '오프라인 저장을 마치지 못했어요. 연결되면 다시 시도합니다.';
  }
  // A registration may still resolve to the legacy worker during takeover.
  worker.addEventListener('controllerchange', () => worker.controller?.postMessage('precache'));
  worker.addEventListener('message', event => {
    const data = event.data || {};
    if (data.type !== 'offline-progress') return;
    if (data.error) return failed();
    if (data.done < data.total) {
      report('저장 중 ' + data.done + '/' + data.total);
      install.textContent = '인터넷 없이 할 수 있게 저장하는 중… ' + data.done + '/' + data.total;
      return;
    }
    if (!data.version) return; // A message from the original worker.
    finish();
    install.textContent = '✓ 인터넷 없이도 할 수 있게 저장했어요';
    available = data.version !== version;
    report(available ? '새 버전 준비 완료' : '최신 버전');
    button.textContent = available ? '새 버전 열기' : '업데이트 확인';
  });
  async function check() {
    if (pending || available) return;
    pending = true;
    lastCheck = Date.now();
    button.disabled = true;
    report('확인 중…');
    timeout = setTimeout(failed, 90000);
    try {
      const reg = await worker.register('./sw.js', {updateViaCache:'none'});
      if (reg.active && !reg.installing) await reg.update();
      const ready = await worker.ready;
      ready.active.postMessage('precache');
    } catch { failed(); }
  }
  button.onclick = () => available ? location.reload() : check();
  addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now()-lastCheck>300000) check();
  });
  check();
}
