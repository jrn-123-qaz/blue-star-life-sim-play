/* Desktop-preview only: keep the shared battle scene/actors outside #app-root.

   preview.js deliberately replaces #app-root.innerHTML on every state sync. Real
   WXML diffing does not, but this simple browser harness does, so animating the
   WXML scene directly would restart every CSS animation on each beat. This
   helper renders the same scene from the official view model in a persistent
   sibling layer and mirrors battle.art / hitSide / foeCharging into classes.
   The official mini-program source keeps its own WXML scene; this script is not
   part of the WeChat app. */
(function () {
  'use strict';

  var frame = document.getElementById('preview-frame');
  if (!frame) return;

  /* Warm every battle-art file: download, decode, then reuse the decoded bitmap. */
  var ART_FILES = [
    'assets/n01/n01_battle_bg.jpg',
    'assets/n01/n01_hero.png', 'assets/n01/n01_hero_attack.png',
    'assets/n01/n01_hero_basic.png', 'assets/n01/n01_hero_ult_charge.png',
    'assets/n01/n01_enemy.png', 'assets/n01/n01_enemy_attack.png', 'assets/n01/n01_enemy_attack_heavy.png',
    'assets/n01/n01_enemy_workshop.png', 'assets/n01/n01_enemy_workshop_attack.png',
    'assets/n01/n01_enemy_heavy.png', 'assets/n01/n01_enemy_heavy_attack.png',
    'assets/n01/n01_enemy_boss.png', 'assets/n01/n01_enemy_boss_attack.png'
  ];
  var preloaded = ART_FILES.map(function (src) {
    var img = new Image();
    img.decoding = 'sync';
    img.loading = 'eager';
    img.src = src;
    return img;
  });

  var stage = frame.querySelector('.n01-preview-scene');
  if (!stage) {
    stage = document.createElement('div');
    stage.className = 'n01-scene n01-preview-scene';
    stage.setAttribute('aria-hidden', 'true');
    /* Keep it in the paint tree while hidden so the first battle frame has no
       progressive top-to-bottom image decode. The opaque app covers it until
       battle starts and makes the app background transparent. */
    stage.style.display = 'block';
    stage.style.opacity = '0';

    function makeImage(className, src) {
      var img = document.createElement('img');
      img.className = className;
      img.src = src;
      img.alt = '';
      img.draggable = false;
      img.decoding = 'sync';
      img.loading = 'eager';
      return img;
    }

    stage.appendChild(makeImage('n01-scene-art n01-scene-bg', 'assets/n01/n01_battle_bg.jpg'));
    stage.appendChild(makeImage('n01-scene-art n01-actor is-hero', 'assets/n01/n01_hero.png'));
    var chargeImage = makeImage('n01-scene-art n01-actor-charge', 'assets/n01/n01_hero_ult_charge.png');
    chargeImage.style.display = 'none';
    stage.appendChild(chargeImage);
    stage.appendChild(makeImage('n01-scene-art n01-actor is-foe', 'assets/n01/n01_enemy.png'));
    var impact = document.createElement('div');
    impact.className = 'n01-impact';
    stage.appendChild(impact);
    var speed = document.createElement('div');
    speed.className = 'n01-speed';
    stage.appendChild(speed);
    frame.insertBefore(stage, frame.firstChild);
  }

  var heroEl = stage.querySelector('.n01-actor.is-hero');
  var chargeEl = stage.querySelector('.n01-actor-charge');
  var foeEl = stage.querySelector('.n01-actor.is-foe');
  var impactEl = stage.querySelector('.n01-impact');
  var speedEl = stage.querySelector('.n01-speed');
  var sceneImages = Array.prototype.slice.call(stage.querySelectorAll('img'));
  var artReady = false;
  var last = { shown: false, scene: '', hero: '', foe: '', heroSrc: '', foeSrc: '', chargeSrc: '', heroCharge: false, impact: '', speed: '' };

  function decodeImage(img) {
    if (!img || typeof img.decode !== 'function') return Promise.resolve();
    return img.decode().catch(function () { /* a failed extra decode must not hide the scene */ });
  }

  if (window.__miniPreview) window.__miniPreview.battleArtReady = false;
  Promise.all(sceneImages.concat(preloaded).map(decodeImage)).then(function () {
    artReady = true;
    if (window.__miniPreview) window.__miniPreview.battleArtReady = true;
    apply();
  });

  function apply() {
    var page = window.__miniPreview && window.__miniPreview.page;
    var battle = page && page.data && page.data.battle;
    var visible = Boolean(battle);
    var show = visible && artReady;
    if (show !== last.shown) {
      last.shown = show;
      stage.style.opacity = show ? '1' : '0';
    }
    if (!visible) return;

    var art = battle.art || {};
    var scene = 'n01-scene n01-preview-scene is-art-' + (art.foeVariant || 'sentry') + (art.shakeClass ? ' ' + art.shakeClass : '');
    var hero = 'n01-scene-art n01-actor is-hero' +
      (art.heroAttack ? ' ' + art.heroAttack : '') +
      (battle.hitSide === 'player' ? ' is-hit' : '') +
      (art.heroDown ? ' is-down' : '');
    var foe = 'n01-scene-art n01-actor is-foe' +
      (art.foeAttack ? ' ' + art.foeAttack : '') +
      (battle.hitSide === 'foe' ? ' is-hit' : '') +
      (battle.foeCharging ? ' is-charging' : '') +
      (art.foeDown ? ' is-down' : '');
    var impact = 'n01-impact' + (art.impact ? ' ' + art.impact : '');
    var speed = 'n01-speed' + (art.speed ? ' ' + art.speed : '');
    var heroSrc = art.heroAttack
      ? (art.heroAttackSrc || 'assets/n01/n01_hero_attack.png')
      : (art.heroIdleSrc || 'assets/n01/n01_hero.png');
    var foeSrc = art.foeAttack ? art.foeAttackSrc : art.foeIdleSrc;
    if (!foeSrc) foeSrc = art.foeAttack ? 'assets/n01/n01_enemy_attack.png' : 'assets/n01/n01_enemy.png';
    if (heroSrc.charAt(0) === '/') heroSrc = heroSrc.slice(1);
    if (foeSrc.charAt(0) === '/') foeSrc = foeSrc.slice(1);
    var heroCharge = Boolean(art.heroCharge);
    var chargeSrc = art.heroChargeSrc || '';
    if (chargeSrc.charAt(0) === '/') chargeSrc = chargeSrc.slice(1);

    if (scene !== last.scene) { last.scene = scene; stage.className = scene; }
    if (hero !== last.hero) { last.hero = hero; heroEl.className = hero; }
    if (foe !== last.foe) { last.foe = foe; foeEl.className = foe; }
    if (heroSrc !== last.heroSrc) { last.heroSrc = heroSrc; heroEl.src = heroSrc; }
    if (foeSrc !== last.foeSrc) { last.foeSrc = foeSrc; foeEl.src = foeSrc; }
    if (heroCharge !== last.heroCharge) { last.heroCharge = heroCharge; chargeEl.style.display = heroCharge ? 'block' : 'none'; }
    if (chargeSrc && chargeSrc !== last.chargeSrc) { last.chargeSrc = chargeSrc; chargeEl.src = chargeSrc; }
    if (impact !== last.impact) { last.impact = impact; impactEl.className = impact; }
    if (speed !== last.speed) { last.speed = speed; speedEl.className = speed; }
  }

  function tick() {
    try { apply(); } catch (error) { /* preview decoration must not break the page */ }
    window.requestAnimationFrame(tick);
  }
  apply();
  window.requestAnimationFrame(tick);
})();
