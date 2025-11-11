(function(){
  const STORAGE_KEYS = { KEYWORDS: 'keywords', ENABLED: 'enabled' };
  const enabledCheckbox = document.getElementById('enabled');
  const kwCount = document.getElementById('kw-count');
  const openOptionsBtn = document.getElementById('open-options');

  enabledCheckbox.addEventListener('change', () => {
    chrome.storage.local.set({ [STORAGE_KEYS.ENABLED]: enabledCheckbox.checked });
    chrome.runtime.sendMessage({ type: 'RUN_FILTER' }, () => {});
  });

  openOptionsBtn.addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
    else window.open(chrome.runtime.getURL('src/options.html'));
  });

  chrome.storage.local.get([STORAGE_KEYS.KEYWORDS, STORAGE_KEYS.ENABLED], result => {
    const arr = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
    const en = typeof result[STORAGE_KEYS.ENABLED] === 'boolean' ? result[STORAGE_KEYS.ENABLED] : true;
    kwCount.textContent = `${arr.length} kws`;
    enabledCheckbox.checked = en;
  });

  // reflect changes made in options page while popup is open
  chrome.storage.onChanged.addListener(changes => {
    if (STORAGE_KEYS.KEYWORDS in changes) {
      const arr = Array.isArray(changes[STORAGE_KEYS.KEYWORDS].newValue) ? changes[STORAGE_KEYS.KEYWORDS].newValue : [];
      kwCount.textContent = `${arr.length} kws`;
    }
    if (STORAGE_KEYS.ENABLED in changes) {
      enabledCheckbox.checked = !!changes[STORAGE_KEYS.ENABLED].newValue;
    }
  });
})();
