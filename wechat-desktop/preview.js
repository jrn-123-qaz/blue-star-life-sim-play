/* 电脑端承载壳：页面状态与 WXML 都没改，只是把微信的运行环境换成浏览器。 */
(function () {
  'use strict';

  var pageDef = window.__miniPageDef;
  var ast = window.__MINI_WXML_AST;
  var gameData = window.__miniGameData || {};
  var root = document.getElementById('app-root');
  var frame = document.getElementById('preview-frame');
  var slot = document.getElementById('preview-slot');
  var toast = document.getElementById('desktop-toast');
  var versionEl = document.getElementById('preview-version');

  if (!pageDef || !ast) {
    document.body.innerHTML = '<pre style="padding:24px;color:#ffb29a">电脑端预览资源没有载入完整。请用 node tools/build-wechat-desktop-preview.mjs 重新生成。</pre>';
    throw new Error('desktop preview assets missing');
  }

  /* 这两套尺寸都取自已验证过的官方面板读数；K70 是用户真机的 835×360。 */
  var DEVICES = {
    k70: {
      label: 'K70 835×360',
      width: 835,
      height: 360,
      windowInfo: {
        windowWidth: 835, windowHeight: 360, screenWidth: 835, screenHeight: 360, statusBarHeight: 37,
        safeArea: { left: 37, right: 823, top: 37, bottom: 352 }
      },
      menu: { width: 87, height: 32, top: 43, left: 736, right: 823, bottom: 75 }
    },
    dev: {
      label: '844×390',
      width: 844,
      height: 390,
      windowInfo: {
        windowWidth: 844, windowHeight: 390, screenWidth: 844, screenHeight: 390, statusBarHeight: 0,
        safeArea: { left: 47, right: 797, top: 0, bottom: 382 }
      },
      menu: { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }
    }
  };

  var currentKey = 'k70';
  var resizeHandlers = [];
  var toastTimer = null;
  var renderScheduled = false;
  var afterRender = [];

  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function currentDevice() { return DEVICES[currentKey]; }

  window.wx = {
    getWindowInfo: function () { return copy(currentDevice().windowInfo); },
    getSystemInfoSync: function () { return copy(currentDevice().windowInfo); },
    getMenuButtonBoundingClientRect: function () { return copy(currentDevice().menu); },
    onWindowResize: function (fn) { if (typeof fn === 'function' && resizeHandlers.indexOf(fn) === -1) resizeHandlers.push(fn); },
    offWindowResize: function (fn) {
      var index = resizeHandlers.indexOf(fn);
      if (index >= 0) resizeHandlers.splice(index, 1);
    },
    showToast: function (options) {
      var text = options && options.title ? String(options.title) : '';
      var duration = options && options.duration ? options.duration : 1600;
      if (!text) return;
      toast.textContent = text;
      toast.classList.add('is-show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('is-show'); }, duration);
    },
    createInnerAudioContext: function () {
      var audio = new Audio();
      audio.preload = 'auto';
      var startAt = 0;
      var errorHandlers = [];
      return {
        obeyMuteSwitch: true,
        get src() { return audio.src; },
        set src(value) {
          var next = String(value || '');
          if (next.charAt(0) === '/') next = next.slice(1);
          audio.src = next;
          try { audio.load(); } catch (error) { /* 旧浏览器不需要显式 load */ }
        },
        get startTime() { return startAt; },
        set startTime(value) { startAt = Math.max(0, Number(value) || 0); },
        get duration() { return isFinite(audio.duration) ? audio.duration : 0; },
        get volume() { return audio.volume; },
        set volume(value) { audio.volume = Math.max(0, Math.min(1, Number(value) || 0)); },
        play: function () {
          try {
            audio.currentTime = startAt;
            var promise = audio.play();
            if (promise && promise.catch) {
              promise.catch(function () {
                errorHandlers.forEach(function (fn) { try { fn(); } catch (error) {} });
              });
            }
          } catch (error) { /* autoplay can be blocked until the first click */ }
        },
        pause: function () { try { audio.pause(); } catch (error) {} },
        stop: function () { try { audio.pause(); audio.currentTime = 0; } catch (error) {} },
        destroy: function () {
          try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (error) {}
        },
        onPlay: function (fn) { if (typeof fn === 'function') audio.addEventListener('play', fn); },
        onError: function (fn) {
          if (typeof fn !== 'function') return;
          errorHandlers.push(fn);
          audio.addEventListener('error', fn);
        },
        onEnded: function (fn) { if (typeof fn === 'function') audio.addEventListener('ended', fn); },
        /* QA / 调试用：不参与页面逻辑。 */
        __audio: audio
      };
    }
  };

  /* ---------- WXML → HTML：只支持这页实际用到的指令 ---------- */
  var exprCache = Object.create(null);
  var warned = Object.create(null);

  function evalExpr(expr, scope) {
    if (!expr) return undefined;
    var fn = exprCache[expr];
    if (!fn) {
      fn = new Function('__scope', 'with (__scope) { return (' + expr + '); }');
      exprCache[expr] = fn;
    }
    try {
      return fn(scope);
    } catch (error) {
      if (!warned[expr]) {
        warned[expr] = true;
        console.warn('WXML 表达式求值失败：' + expr, error);
      }
      return undefined;
    }
  }

  function toText(value) {
    if (value === undefined || value === null) return '';
    return String(value);
  }

  function escapeHtml(value) {
    return toText(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function interpolate(text, scope) {
    if (typeof text !== 'string') return text;
    return text.replace(/\{\{([\s\S]*?)\}\}/g, function (whole, expr) {
      return toText(evalExpr(expr, scope));
    });
  }

  function condition(value, scope) {
    if (typeof value === 'boolean') return value;
    var match = /^\s*\{\{([\s\S]*)\}\}\s*$/.exec(value);
    return Boolean(evalExpr(match ? match[1] : value, scope));
  }

  function forList(value, scope) {
    var match = /^\s*\{\{([\s\S]*)\}\}\s*$/.exec(value);
    var list = evalExpr(match ? match[1] : value, scope);
    return Array.isArray(list) ? list : [];
  }

  function renderChildren(children, scope) {
    var out = '';
    for (var i = 0; i < children.length; i += 1) {
      var child = children[i];
      if (child.type === 'text') {
        out += escapeHtml(interpolate(child.value, scope));
        continue;
      }
      var attrs = child.attrs || {};
      if (attrs['wx:if'] !== undefined) {
        var j = i;
        var matched = false;
        while (j < children.length) {
          var branch = children[j];
          if (branch.type !== 'element') break;
          var branchAttrs = branch.attrs || {};
          if (j !== i && branchAttrs['wx:elif'] === undefined && branchAttrs['wx:else'] === undefined) break;
          var ok = false;
          if (j === i) ok = condition(branchAttrs['wx:if'], scope);
          else if (branchAttrs['wx:elif'] !== undefined) ok = condition(branchAttrs['wx:elif'], scope);
          else ok = true;
          if (ok && !matched) {
            out += renderElement(branch, scope);
            matched = true;
          }
          var wasElse = branchAttrs['wx:else'] !== undefined;
          j += 1;
          if (wasElse) break;
        }
        i = j - 1;
        continue;
      }
      if (attrs['wx:elif'] !== undefined || attrs['wx:else'] !== undefined) continue;
      out += renderElement(child, scope);
    }
    return out;
  }

  function renderElement(el, scope) {
    var attrs = el.attrs || {};
    if (attrs['wx:for'] !== undefined) {
      var list = forList(attrs['wx:for'], scope);
      var out = '';
      for (var i = 0; i < list.length; i += 1) {
        var childScope = Object.assign({}, scope, { item: list[i], index: i });
        out += renderSingleElement(el, childScope);
      }
      return out;
    }
    return renderSingleElement(el, scope);
  }

  function renderSingleElement(el, scope) {
    var attrs = el.attrs || {};
    var parts = '';
    for (var name in attrs) {
      var raw = attrs[name];
      if (name === 'wx:for' || name === 'wx:if' || name === 'wx:elif' || name === 'wx:else' || name === 'wx:key') continue;
      if (name === 'bindtap' || name === 'catchtap') {
        parts += ' data-tap-handler="' + escapeHtml(raw) + '"';
        continue;
      }
      if (name === 'bindinput') {
        parts += ' data-input-handler="' + escapeHtml(raw) + '"';
        continue;
      }
      if (name.indexOf('wx:') === 0 || name.indexOf('bind') === 0 || name.indexOf('catch') === 0) continue;
      if (name === 'hover-class' || name === 'enhanced' || name === 'show-scrollbar' || name === 'scroll-y'
        || name === 'confirm-type' || name === 'placeholder-class') continue;
      if (name === 'aria-role') {
        parts += ' role="' + escapeHtml(interpolate(raw, scope)) + '"';
        continue;
      }
      /* WXML <image> 是浏览器里的 <img>；mode 由 WXSS 的 object-fit 模拟。 */
      if (el.tag === 'image' && name === 'mode') continue;
      if (raw === true) {
        parts += ' ' + name;
        continue;
      }
      var value = interpolate(raw, scope);
      if (el.tag === 'image' && name === 'src' && typeof value === 'string' && value.charAt(0) === '/') {
        value = value.slice(1);
      }
      parts += ' ' + name + '="' + escapeHtml(value) + '"';
    }
    if (el.tag === 'input') {
      parts += ' autocomplete="off" spellcheck="false"';
      return '<input' + parts + ' />';
    }
    if (el.tag === 'image') {
      parts += ' draggable="false"';
      return '<img' + parts + ' />';
    }
    return '<' + el.tag + parts + '>' + renderChildren(el.children || [], scope) + '</' + el.tag + '>';
  }

  function renderApp() {
    var active = document.activeElement;
    var focus = null;
    if (active && root.contains(active) && active.tagName === 'INPUT') {
      focus = {
        handler: active.getAttribute('data-input-handler'),
        start: active.selectionStart,
        end: active.selectionEnd
      };
    }
    root.innerHTML = renderChildren(ast.children || [], Object.assign({}, page.data));
    if (focus && focus.handler) {
      var replacement = root.querySelector('input[data-input-handler="' + focus.handler + '"]');
      if (replacement) {
        replacement.focus();
        if (focus.start !== null && focus.end !== null) {
          try { replacement.setSelectionRange(focus.start, focus.end); } catch (error) { /* 非文本输入忽略 */ }
        }
      }
    }
    var callbacks = afterRender.splice(0);
    callbacks.forEach(function (callback) { callback(); });
  }

  function queueRender() {
    if (renderScheduled) return;
    renderScheduled = true;
    Promise.resolve().then(function () {
      renderScheduled = false;
      renderApp();
    });
  }

  /* ---------- Page 实例：setData、事件代理 ---------- */
  var page = Object.assign({}, pageDef);
  page.data = copy(pageDef.data || {});
  page.setData = function (patch, callback) {
    Object.assign(page.data, patch || {});
    queueRender();
    if (typeof callback === 'function') afterRender.push(callback);
  };

  function datasetOf(el) {
    var dataset = {};
    for (var i = 0; i < el.attributes.length; i += 1) {
      var attr = el.attributes[i];
      if (attr.name.indexOf('data-') !== 0) continue;
      var key = attr.name.slice(5).replace(/-([a-z])/g, function (whole, letter) { return letter.toUpperCase(); });
      dataset[key] = attr.value;
    }
    return dataset;
  }

  function reportError(error) {
    console.error(error);
    wx.showToast({ title: '电脑端预览出错：' + (error && error.message ? error.message : error), duration: 3000 });
  }

  function callHandler(name, event) {
    var handler = page[name];
    if (typeof handler !== 'function') return;
    try {
      handler.call(page, event);
    } catch (error) {
      reportError(error);
    }
  }

  root.addEventListener('click', function (event) {
    var target = event.target;
    while (target && target !== root) {
      if (target.getAttribute && target.getAttribute('data-tap-handler')) break;
      target = target.parentElement;
    }
    if (!target || target === root) return;
    var dataset = datasetOf(target);
    callHandler(target.getAttribute('data-tap-handler'), {
      currentTarget: { dataset: dataset },
      target: { dataset: dataset },
      detail: {}
    });
  });

  root.addEventListener('input', function (event) {
    var input = event.target;
    if (!input || !input.getAttribute || !input.getAttribute('data-input-handler')) return;
    var dataset = datasetOf(input);
    callHandler(input.getAttribute('data-input-handler'), {
      currentTarget: { dataset: dataset },
      target: { dataset: dataset },
      detail: { value: input.value }
    });
  });

  /* ---------- 外框：尺寸切换 + 缩放适配 + 重开 ---------- */
  function fitFrame() {
    var stage = document.querySelector('.preview-stage');
    var availableWidth = Math.max(280, stage.clientWidth - 36);
    var availableHeight = Math.max(260, stage.clientHeight - 36);
    var device = currentDevice();
    var scale = Math.min(1, availableWidth / device.width, availableHeight / device.height);
    frame.style.width = device.width + 'px';
    frame.style.height = device.height + 'px';
    frame.style.transform = 'scale(' + scale + ')';
    slot.style.width = Math.round(device.width * scale) + 'px';
    slot.style.height = Math.round(device.height * scale) + 'px';
  }

  function applyDevice(key, skipResizeHandlers) {
    if (!DEVICES[key]) key = 'k70';
    currentKey = key;
    fitFrame();
    var buttons = document.querySelectorAll('[data-device]');
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].classList.toggle('is-active', buttons[i].getAttribute('data-device') === key);
    }
    if (!skipResizeHandlers) {
      resizeHandlers.slice().forEach(function (handler) {
        try { handler(); } catch (error) { reportError(error); }
      });
    }
  }

  function initChrome() {
    versionEl.textContent = '微信版 ' + (gameData.version || '');
    var buttons = document.querySelectorAll('[data-device]');
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener('click', function (event) {
        applyDevice(event.currentTarget.getAttribute('data-device'));
      });
    }
    document.getElementById('preview-reset').addEventListener('click', function () { window.location.reload(); });
    window.addEventListener('resize', fitFrame);
    if (window.ResizeObserver) new ResizeObserver(fitFrame).observe(document.querySelector('.preview-stage'));
    applyDevice('k70', true);
  }

  initChrome();
  window.__miniPreview = {
    page: page,
    render: renderApp,
    setDevice: applyDevice,
    getDevice: function () { return currentKey; }
  };

  try {
    if (typeof page.onLoad === 'function') page.onLoad();
    if (typeof page.onReady === 'function') page.onReady();
    if (typeof page.onShow === 'function') page.onShow();
  } catch (error) {
    reportError(error);
  }
  queueRender();
})();
