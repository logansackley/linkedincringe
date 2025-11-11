// Content script: hides LinkedIn feed items containing any user-provided keyword.
// It reads `keywords` (array) and `enabled` (boolean) from chrome.storage.local

(function () {
  const STORAGE_KEYS = { KEYWORDS: 'keywords', ENABLED: 'enabled' };
  const DEBOUNCE_MS = 300;
  let lastKeywords = [];
  let enabled = true;
  let debounceTimer = null;

  // Use helper functions from utils.js (attached to window._lf_utils)
  const { matchesKeywords } = window._lf_utils || {}

  function log(...args) {
    // Comment out or remove in production
    // console.debug('[LinkedIn Filter]', ...args);
  }

  async function readSettings() {
    return new Promise(resolve => {
      chrome.storage.local.get([STORAGE_KEYS.KEYWORDS, STORAGE_KEYS.ENABLED], result => {
        const keywords = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
        const en = typeof result[STORAGE_KEYS.ENABLED] === 'boolean' ? result[STORAGE_KEYS.ENABLED] : true;
        resolve({ keywords, enabled: en });
      });
    });
  }

  function findFeedItems() {
    // LinkedIn uses role="article" for feed items; fallback to common container classes.
    let items = Array.from(document.querySelectorAll('[role="article"]'));
    if (!items.length) {
      items = Array.from(document.querySelectorAll('div.feed-shared-update-v2, div.occludable-update, article'));
    }
    return items;
  }

  function hideItem(item) {
    if (!item) return;
    item.dataset.lfHidden = '1';
    item.style.display = 'none';
  }

  function showItem(item) {
    if (!item) return;
    item.dataset.lfHidden = '0';
    item.style.removeProperty('display');
  }

  function applyFiltering(keywords, en) {
    try {
      const items = findFeedItems();
      if (!items.length) return;
      items.forEach(item => {
        // Skip items we have hidden via another reason
        const text = item.innerText || item.textContent || '';
        const shouldHide = en && matchesKeywords && matchesKeywords(text, keywords);
        if (shouldHide) hideItem(item);
        else if (item.dataset.lfHidden === '1') showItem(item);
      });
    } catch (e) {
      console.error('LinkedIn Filter: applyFiltering error', e);
    }
  }

  function scheduleFiltering(keywords, en) {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => applyFiltering(keywords, en), DEBOUNCE_MS);
  }

  function onStorageChanged(changes, area) {
    if (area !== 'local') return;
    let changed = false;
    if (STORAGE_KEYS.KEYWORDS in changes) {
      lastKeywords = Array.isArray(changes[STORAGE_KEYS.KEYWORDS].newValue) ? changes[STORAGE_KEYS.KEYWORDS].newValue : [];
      changed = true;
    }
    if (STORAGE_KEYS.ENABLED in changes) {
      enabled = !!changes[STORAGE_KEYS.ENABLED].newValue;
      changed = true;
    }
    if (changed) scheduleFiltering(lastKeywords, enabled);
  }

  async function init() {
    const settings = await readSettings();
    lastKeywords = settings.keywords || [];
    enabled = settings.enabled;

    // Initial run
    scheduleFiltering(lastKeywords, enabled);

    // Listen for storage changes from options/popup
    chrome.storage.onChanged.addListener(onStorageChanged);

    // Monitor DOM for feed updates (infinite scroll/new posts)
    const observer = new MutationObserver(mutations => {
      // If many mutations happen quickly, debounce the filtering
      scheduleFiltering(lastKeywords, enabled);
    });

    // Try observing feed container; fallback to body
    const feed = document.querySelector('[data-id="feed"]') || document.querySelector('main') || document.body;
    try {
      observer.observe(feed, { childList: true, subtree: true });
    } catch (e) {
      observer.observe(document.body, { childList: true, subtree: true });
    }

    // Also listen for explicit messages (optional)
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg && msg.type === 'RUN_FILTER') {
        scheduleFiltering(lastKeywords, enabled);
        sendResponse({ ok: true });
      }
    });
  }

  // Kick off
  try {
    init();
  } catch (e) {
    console.error('LinkedIn Filter init error', e);
  }
})();
