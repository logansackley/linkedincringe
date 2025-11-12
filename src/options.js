/* global chrome */

(function(){
  const STORAGE_KEYS = { KEYWORDS: 'keywords', ENABLED: 'enabled' };

  function notifyRunFilter() {
    // try to message the active tab first (so content script receives it),
    // fall back to runtime message and always swallow runtime.lastError.
    try {
      if (chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs && tabs[0] && tabs[0].id) {
            chrome.tabs.sendMessage(tabs[0].id, { type: 'RUN_FILTER' }, () => {
              if (chrome.runtime && chrome.runtime.lastError) {
                // no content script in tab, notify runtime listeners (best-effort)
                try {
                  chrome.runtime.sendMessage({ type: 'RUN_FILTER' }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) { /* ignore */ }
                  });
                } catch (_) { /* ignore */ }
              }
            });
            return;
          }
          try {
            chrome.runtime.sendMessage({ type: 'RUN_FILTER' }, () => {
              if (chrome.runtime && chrome.runtime.lastError) { /* ignore */ }
            });
          } catch (_) { /* ignore */ }
        });
        return;
      }
    } catch (_) { /* ignore */ }
    try {
      chrome.runtime.sendMessage({ type: 'RUN_FILTER' }, () => {
        if (chrome.runtime && chrome.runtime.lastError) { /* ignore */ }
      });
    } catch (_) { /* ignore */ }
  }

  const kwInput = document.getElementById('kw-input');
  const addBtn = document.getElementById('add-kw');
  const kwList = document.getElementById('kw-list');
  const enabledCheckbox = document.getElementById('enabled');
  const modeBlurRadio = document.getElementById('mode-blur');
  const modeRemoveRadio = document.getElementById('mode-remove');

  function renderKeywords(keywords) {
    kwList.innerHTML = '';
    keywords.forEach((kw, idx) => {
      const li = document.createElement('li');
      const txt = document.createElement('span');
      txt.textContent = kw;
      const rm = document.createElement('button');
      rm.textContent = 'Remove';
      rm.style.marginLeft = '8px';
      rm.addEventListener('click', () => {
        keywords.splice(idx, 1);
        saveKeywords(keywords);
        renderKeywords(keywords);
      });
      li.appendChild(txt);
      li.appendChild(rm);
      kwList.appendChild(li);
    });
  }

  function saveKeywords(keywords){
    chrome.storage.local.set({ [STORAGE_KEYS.KEYWORDS]: keywords });
    // notify content script to re-run immediately
    notifyRunFilter();
  }

  function saveEnabled(enabled){
    chrome.storage.local.set({ [STORAGE_KEYS.ENABLED]: enabled });
    notifyRunFilter();
  }

  addBtn.addEventListener('click', () => {
    const v = kwInput.value && kwInput.value.trim();
    if (!v) return;
    chrome.storage.local.get([STORAGE_KEYS.KEYWORDS], result => {
      const arr = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
      arr.push(v);
      saveKeywords(arr);
      renderKeywords(arr);
      kwInput.value = '';
    });
  });

  enabledCheckbox.addEventListener('change', () => {
    saveEnabled(enabledCheckbox.checked);
  });

  if (modeBlurRadio) modeBlurRadio.addEventListener('change', () => {
    if (modeBlurRadio.checked) {
      chrome.storage.local.set({ mode: 'blur' });
      notifyRunFilter();
    }
  });
  if (modeRemoveRadio) modeRemoveRadio.addEventListener('change', () => {
    if (modeRemoveRadio.checked) {
      chrome.storage.local.set({ mode: 'remove' });
      notifyRunFilter();
    }
  });

  // init
  chrome.storage.local.get([STORAGE_KEYS.KEYWORDS, STORAGE_KEYS.ENABLED, 'mode'], result => {
    const arr = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
    renderKeywords(arr);
    enabledCheckbox.checked = typeof result[STORAGE_KEYS.ENABLED] === 'boolean' ? result[STORAGE_KEYS.ENABLED] : true;
    const mode = result.mode || 'blur';
    if (modeBlurRadio) modeBlurRadio.checked = mode === 'blur';
    if (modeRemoveRadio) modeRemoveRadio.checked = mode === 'remove';
  });
})();
