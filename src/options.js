/* global chrome */

(function(){
  const STORAGE_KEYS = { KEYWORDS: 'keywords', ENABLED: 'enabled' };

  const kwInput = document.getElementById('kw-input');
  const addBtn = document.getElementById('add-kw');
  const kwList = document.getElementById('kw-list');
  const enabledCheckbox = document.getElementById('enabled');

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
    chrome.runtime.sendMessage({ type: 'RUN_FILTER' }, () => {});
  }

  function saveEnabled(enabled){
    chrome.storage.local.set({ [STORAGE_KEYS.ENABLED]: enabled });
    chrome.runtime.sendMessage({ type: 'RUN_FILTER' }, () => {});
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

  // init
  chrome.storage.local.get([STORAGE_KEYS.KEYWORDS, STORAGE_KEYS.ENABLED], result => {
    const arr = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
    renderKeywords(arr);
    enabledCheckbox.checked = typeof result[STORAGE_KEYS.ENABLED] === 'boolean' ? result[STORAGE_KEYS.ENABLED] : true;
  });
})();
