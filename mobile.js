/* Landscape presentation preserves the 3D camera's real viewport aspect ratio. */
(() => {
  'use strict';
  const touch = matchMedia('(any-pointer: coarse)');
  const portrait = matchMedia('(orientation: portrait)');
  const gate = document.createElement('dialog');
  gate.id = 'rotate-device';
  gate.setAttribute('aria-labelledby', 'rotate-title');
  gate.innerHTML = '<div class="rotate-symbol" aria-hidden="true">↻</div><h2 id="rotate-title">请横屏体验</h2><p>将手机横过来，展开你的观测台。</p><p lang="en">Rotate your phone to landscape to play.</p><small>请开启手机的自动旋转。<br>Enable auto-rotate on your device.</small>';
  document.body.append(gate);
  gate.addEventListener('cancel', e => e.preventDefault());
  let previousFocus;
  function sync() {
    const blocked = touch.matches && portrait.matches;
    document.documentElement.classList.toggle('touch-device', touch.matches);
    if (blocked && !gate.open) {
      previousFocus = document.activeElement;
      window.dispatchEvent(new Event('blur')); // Release held movement when rotating.
      gate.showModal();
    } else if (!blocked && gate.open) {
      gate.close();
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll: true});
      window.dispatchEvent(new Event('resize'));
    }
  }
  touch.addEventListener('change', sync);
  portrait.addEventListener('change', sync);
  // A newly opened game dialog must never cover the rotation guidance.
  new MutationObserver(() => {
    if (touch.matches && portrait.matches && gate.open && document.querySelector('dialog[open]:not(#rotate-device)')) {
      gate.close(); gate.showModal();
    }
  }).observe(document.getElementById('world'), {subtree: true, attributes: true, attributeFilter: ['open']});
  const menu = document.createElement('button');
  menu.id = 'touch-menu'; menu.textContent = '菜单';
  menu.setAttribute('aria-label', '打开菜单 / Open menu');
  menu.addEventListener('click', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', code:'Escape', bubbles:true}));
    document.dispatchEvent(new KeyboardEvent('keyup', {key:'Escape', code:'Escape', bubbles:true}));
  });
  document.querySelector('#world > header nav').append(menu);
  if (touch.matches) {
    document.querySelector('.cover-foot span').textContent = '拖动屏幕环顾 · 方向键行走';
    document.querySelector('#world-action .control-hint').textContent = '拖动画面转向 · 左侧方向键移动';
  }
  sync();
})();
