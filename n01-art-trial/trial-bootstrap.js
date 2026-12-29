/* Experimental N01 battle art trial wrapper. Reuses the real v0.42 preview bundle;
   only navigates to N01 and skips the already-finalized pre-battle dispatch for quick testing. */
(function () {
  'use strict';
  var tries = 0;
  var readySeen = false;

  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  async function waitFor(fn, label, timeout) {
    var start = Date.now();
    while (Date.now() - start < (timeout || 10000)) {
      try { if (fn()) return true; } catch (e) { /* keep waiting */ }
      await sleep(50);
    }
    throw new Error('trial wait timeout: ' + label);
  }

  async function enter() {
    await waitFor(function () { return window.__miniPreview && window.__miniPreview.page; }, 'preview page', 15000);
    await waitFor(function () { return document.querySelector('.primary-tab[data-view="expedition"]'); }, 'expedition tab', 10000);
    document.querySelector('.primary-tab[data-view="expedition"]').click();
    await waitFor(function () { return document.querySelector('.exp-node[data-node="N01"]'); }, 'N01 node', 5000);
    document.querySelector('.exp-node[data-node="N01"]').click();
    await waitFor(function () {
      var d = window.__miniPreview.page.data;
      return d.expeditionView && d.expeditionView.pane === 'detail' && d.expeditionView.selected && d.expeditionView.selected.id === 'N01';
    }, 'N01 detail', 5000);
    var page = window.__miniPreview.page;
    if (page.data.dialogView) {
      if (typeof page.onDialogClose === 'function') page.onDialogClose();
      else {
        var close = document.querySelector('.dialog-close');
        if (close) close.click();
      }
    }
    await waitFor(function () { return !window.__miniPreview.page.data.dialogView; }, 'dialog closed', 3000);
    var start = document.querySelector('[data-tap-handler="onExpeditionStart"]') || document.querySelector('.primary-action');
    if (!start) throw new Error('N01 start button not found');
    start.click();
    await waitFor(function () { return !!window.__miniPreview.page.data.battle; }, 'battle start', 5000);
    document.body.classList.add('trial-battle');
    var versionEl = document.getElementById('preview-version');
    if (versionEl) versionEl.textContent = 'N01 战斗美术试玩';
    window.__trialBattle = { ready: true, page: window.__miniPreview.page };
  }

  window.__startTrialBattle = enter;
  (async function boot() {
    try { await enter(); }
    catch (error) {
      console.error('[trial] failed to enter N01 battle', error);
      document.body.classList.add('trial-failed');
      var versionEl = document.getElementById('preview-version');
      if (versionEl) versionEl.textContent = 'N01 试玩加载失败';
    }
  })();
})();
