/* Landscape presentation preserves the 3D camera's real viewport aspect ratio. */
(() => {
  'use strict';
  const touch = matchMedia('(any-pointer: coarse)');
  const portrait = matchMedia('(orientation: portrait)');
  const gate = document.createElement('dialog');
  gate.id = 'rotate-device';
  gate.setAttribute('aria-labelledby', 'rotate-title');
  gate.innerHTML = '<div class="rotate-symbol" aria-hidden="true">↻</div><h2 id="rotate-title">Rotate to landscape</h2><p>Turn your phone sideways to explore the observatory.</p><p lang="en">Rotate your phone to landscape to play.</p><small>Please turn on your phone’s auto-rotation.<br>Enable auto-rotate on your device.</small>';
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
  menu.id = 'touch-menu'; menu.textContent = 'Menu';
  menu.setAttribute('aria-label', 'Open menu / Open menu');
  menu.addEventListener('click', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', code:'Escape', bubbles:true}));
    document.dispatchEvent(new KeyboardEvent('keyup', {key:'Escape', code:'Escape', bubbles:true}));
  });
  document.querySelector('#world > header nav').append(menu);
  if (touch.matches) {
    document.querySelector('.cover-foot span').textContent = 'Drag to look · Use arrows to walk';
    document.querySelector('#world-action .control-hint').textContent = 'Drag to look · Arrows to move';
  }
  sync();
})();
