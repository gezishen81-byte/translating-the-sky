(() => {
  const english = document.documentElement.lang === 'en';
  function switcher(parent) {
    const a = document.createElement('a');
    a.className = 'language-switch';
    a.href = english ? 'index.html' : 'index.en.html';
    a.lang = english ? 'zh-CN' : 'en';
    a.textContent = english ? '中文' : 'English';
    a.setAttribute('aria-label', english ? 'Switch to Chinese' : 'Switch to English');
    parent.append(a);
  }
  switcher(document.querySelector('#cover .cover-panel'));
  switcher(document.querySelector('#entry .pause-links'));
})();
