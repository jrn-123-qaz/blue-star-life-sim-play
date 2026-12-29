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

  /* The battle scene lives in a sibling layer inside the preview frame, behind
     the real WXML app. #app-root is re-rendered by preview.js; this layer is
     not, so the two painted characters remain separate and can be animated. */
  function ensureStage() {
    var frame = document.getElementById('preview-frame');
    if (!frame) return null;
    var stage = frame.querySelector('.trial-stage');
    if (!stage) {
      stage = document.createElement('div');
      stage.className = 'trial-stage';
      stage.setAttribute('aria-hidden', 'true');
      stage.innerHTML = '<div class="trial-actor trial-hero"></div>' +
        '<div class="trial-actor trial-foe"></div>' +
        '<div class="trial-impact"></div>' +
        '<div class="trial-speed"></div>';
      frame.insertBefore(stage, frame.firstChild);
    }
    return {
      root: stage,
      hero: stage.querySelector('.trial-hero'),
      foe: stage.querySelector('.trial-foe'),
      impact: stage.querySelector('.trial-impact'),
      speed: stage.querySelector('.trial-speed')
    };
  }

  /* Visual-only animation bridge. It mirrors the real battle event fields
     (strikeFx / hitBurst / foeCharging) onto classes on the two visual actors;
     it never writes to battle state, changes timings, or makes combat decisions. */
  function startBattleFxDriver() {
    if (window.__trialFxDriver) return window.__trialFxDriver;
    var state = { lastStrikeKey: null, lastHitKey: null, charge: false, down: null };
    var ui = ensureStage();
    if (!ui) return state;

    function clearClassTimer(el, name) {
      if (!el.__trialTimers || !el.__trialTimers[name]) return;
      clearTimeout(el.__trialTimers[name]);
      el.__trialTimers[name] = null;
    }

    function addTimedClass(el, name, lifetime) {
      if (!el) return;
      if (!el.__trialTimers) el.__trialTimers = {};
      clearClassTimer(el, name);
      el.classList.remove(name);
      void el.offsetWidth;
      el.classList.add(name);
      el.__trialTimers[name] = setTimeout(function () {
        el.classList.remove(name);
        el.__trialTimers[name] = null;
      }, lifetime);
    }

    function actorAction(actor, cls, lifetime) {
      var oneShots = ['is-striking', 'is-ult', 'is-hit'];
      for (var i = 0; i < oneShots.length; i += 1) {
        if (oneShots[i] === cls) continue;
        clearClassTimer(actor, oneShots[i]);
        actor.classList.remove(oneShots[i]);
      }
      addTimedClass(actor, cls, lifetime);
    }

    function triggerImpact(cls, lifetime) {
      var classes = ['is-hit-foe', 'is-hit-player', 'is-ult-hero', 'is-ult-foe'];
      var isHit = cls.indexOf('is-hit-') === 0;
      var ultActive = ui.impact.classList.contains('is-ult-hero') || ui.impact.classList.contains('is-ult-foe');
      if (isHit && ultActive) return;
      for (var i = 0; i < classes.length; i += 1) {
        if (classes[i] === cls) continue;
        clearClassTimer(ui.impact, classes[i]);
        ui.impact.classList.remove(classes[i]);
      }
      addTimedClass(ui.impact, cls, lifetime);
    }

    function triggerSpeed(cls) {
      var classes = ['is-ult-hero', 'is-ult-foe'];
      for (var i = 0; i < classes.length; i += 1) {
        if (classes[i] === cls) continue;
        clearClassTimer(ui.speed, classes[i]);
        ui.speed.classList.remove(classes[i]);
      }
      addTimedClass(ui.speed, cls, 700);
    }

    function clearTimedClasses(el, names) {
      for (var i = 0; i < names.length; i += 1) {
        clearClassTimer(el, names[i]);
        el.classList.remove(names[i]);
      }
    }

    function resetVisuals() {
      clearTimedClasses(ui.hero, ['is-striking', 'is-ult', 'is-hit', 'is-down']);
      clearTimedClasses(ui.foe, ['is-striking', 'is-ult', 'is-hit', 'is-down', 'is-charging']);
      clearTimedClasses(ui.impact, ['is-hit-foe', 'is-hit-player', 'is-ult-hero', 'is-ult-foe']);
      clearTimedClasses(ui.speed, ['is-ult-hero', 'is-ult-foe']);
    }

    function tick() {
      try {
        var preview = window.__miniPreview;
        var battle = preview && preview.page && preview.page.data && preview.page.data.battle;
        if (battle) {
          var charge = Boolean(battle.foeCharging);
          if (charge !== state.charge) {
            state.charge = charge;
            ui.foe.classList.toggle('is-charging', charge);
          }

          var strike = battle.strikeFx && battle.strikeFx[0];
          if (strike) {
            var strikeKey = battle.step + ':' + strike.side + ':' + (strike.heavy ? 'ult' : 'normal');
            if (strikeKey !== state.lastStrikeKey) {
              state.lastStrikeKey = strikeKey;
              if (strike.side === 'player') {
                if (strike.heavy) {
                  actorAction(ui.hero, 'is-ult', 1400);
                  triggerImpact('is-ult-hero', 1200);
                  triggerSpeed('is-ult-hero');
                } else {
                  actorAction(ui.hero, 'is-striking', 1100);
                }
              } else {
                if (strike.heavy) {
                  actorAction(ui.foe, 'is-ult', 1400);
                  triggerImpact('is-ult-foe', 1200);
                  triggerSpeed('is-ult-foe');
                } else {
                  actorAction(ui.foe, 'is-striking', 1100);
                }
              }
            }
          }

          var hit = battle.hitBurst && battle.hitBurst[0];
          if (hit) {
            var hitKey = battle.step + ':' + hit.side + ':' + hit.damage;
            if (hitKey !== state.lastHitKey) {
              state.lastHitKey = hitKey;
              if (hit.side === 'foe') {
                actorAction(ui.foe, 'is-hit', 650);
                triggerImpact('is-hit-foe', 520);
              } else {
                actorAction(ui.hero, 'is-hit', 650);
                triggerImpact('is-hit-player', 520);
              }
            }
          }

          if (!state.down && battle.playbackDone && battle.outcome) {
            state.down = battle.outcome;
            var loser = battle.outcome === 'victory' ? ui.foe : ui.hero;
            var outcome = battle.outcome;
            setTimeout(function () {
              if (state.down === outcome) loser.classList.add('is-down');
            }, 260);
          }
        } else if (state.lastStrikeKey !== null || state.lastHitKey !== null || state.charge || state.down) {
          state.lastStrikeKey = null;
          state.lastHitKey = null;
          state.charge = false;
          state.down = null;
          resetVisuals();
        }
      } catch (error) {
        /* The visual bridge must never interrupt the real preview. */
      }
      window.requestAnimationFrame(tick);
    }

    window.__trialFxDriver = state;
    window.requestAnimationFrame(tick);
    return state;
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
    startBattleFxDriver();
    window.__trialBattle = { ready: true, page: window.__miniPreview.page, fx: window.__trialFxDriver };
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
