/* global chrome */

(function(){
  const STORAGE_KEYS = { KEYWORDS: 'keywords', ENABLED: 'enabled' };
  const enabledCheckbox = document.getElementById('enabled');
  const kwCount = document.getElementById('kw-count');
  const openOptionsBtn = document.getElementById('open-options');
  const kwInput = document.getElementById('kw-input');
  const addBtn = document.getElementById('add-kw');
  const kwList = document.getElementById('kw-list');
  const blurCountEl = document.getElementById('blur-count');
  const tabStatus = document.getElementById('tab-status');
  const modeBlurRadio = document.getElementById('mode-blur');
  const modeRemoveRadio = document.getElementById('mode-remove');

  function notifyRunFilter() {
    try {
      if (chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs && tabs[0] && tabs[0].id) {
            chrome.tabs.sendMessage(tabs[0].id, { type: 'RUN_FILTER' }, () => {
              if (chrome.runtime && chrome.runtime.lastError) {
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

  enabledCheckbox.addEventListener('change', () => {
    chrome.storage.local.set({ [STORAGE_KEYS.ENABLED]: enabledCheckbox.checked });
    notifyRunFilter();
  });

  openOptionsBtn.addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
    else window.open(chrome.runtime.getURL('src/options.html'));
  });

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
        chrome.storage.local.set({ [STORAGE_KEYS.KEYWORDS]: keywords });
        notifyRunFilter();
        renderKeywords(keywords);
        kwCount.textContent = `${keywords.length} kws`;
      });
      li.appendChild(txt);
      li.appendChild(rm);
      kwList.appendChild(li);
    });
  }

  addBtn.addEventListener('click', () => {
    const v = kwInput.value && kwInput.value.trim();
    if (!v) return;
    chrome.storage.local.get([STORAGE_KEYS.KEYWORDS], result => {
      const arr = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
      arr.push(v);
      chrome.storage.local.set({ [STORAGE_KEYS.KEYWORDS]: arr });
      notifyRunFilter();
      renderKeywords(arr);
      kwCount.textContent = `${arr.length} kws`;
      kwInput.value = '';
    });
  });

  chrome.storage.local.get([STORAGE_KEYS.KEYWORDS, STORAGE_KEYS.ENABLED], result => {
    const arr = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
    const en = typeof result[STORAGE_KEYS.ENABLED] === 'boolean' ? result[STORAGE_KEYS.ENABLED] : true;
    kwCount.textContent = `${arr.length} kws`;
    enabledCheckbox.checked = en;
    // show blurred count if present
    const bc = typeof result.blurredCount === 'number' ? result.blurredCount : 0;
    if (blurCountEl) blurCountEl.textContent = `${bc} blurred`;
    const mode = result.mode || 'blur';
    if (modeBlurRadio) modeBlurRadio.checked = mode === 'blur';
    if (modeRemoveRadio) modeRemoveRadio.checked = mode === 'remove';
  });

  // indicate whether active tab is LinkedIn
  function updateTabStatus() {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs || !tabs[0] || !tabs[0].url) {
          if (tabStatus) tabStatus.textContent = 'No active tab';
          return;
        }
        const url = tabs[0].url;
        if (/linkedin\.com/.test(url)) {
          if (tabStatus) tabStatus.textContent = 'Active tab: LinkedIn';
        } else {
          if (tabStatus) tabStatus.textContent = 'Active tab: not LinkedIn';
        }
      });
    } catch (e) {
      if (tabStatus) tabStatus.textContent = 'Tab status unknown';
    }
  }
  updateTabStatus();
  // update when active tab changes or is updated while popup is open
  if (chrome.tabs && chrome.tabs.onActivated) chrome.tabs.onActivated.addListener(updateTabStatus);
  if (chrome.tabs && chrome.tabs.onUpdated) chrome.tabs.onUpdated.addListener(updateTabStatus);

  // mode change handlers (popup)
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

  // reflect changes made in options page while popup is open
  chrome.storage.onChanged.addListener(changes => {
    if (STORAGE_KEYS.KEYWORDS in changes) {
      const arr = Array.isArray(changes[STORAGE_KEYS.KEYWORDS].newValue) ? changes[STORAGE_KEYS.KEYWORDS].newValue : [];
      kwCount.textContent = `${arr.length} kws`;
    }
    if (STORAGE_KEYS.ENABLED in changes) {
      enabledCheckbox.checked = !!changes[STORAGE_KEYS.ENABLED].newValue;
    }
    if ('blurredCount' in changes && blurCountEl) {
      const val = typeof changes.blurredCount.newValue === 'number' ? changes.blurredCount.newValue : 0;
      blurCountEl.textContent = `${val} blurred`;
    }
  });
})();
