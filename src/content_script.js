// Content script: blurs LinkedIn feed items containing any user-provided keyword.
// It reads `keywords` (array) and `enabled` (boolean) from chrome.storage.local

/* global chrome */

(function () {
  const STORAGE_KEYS = { KEYWORDS: 'keywords', ENABLED: 'enabled' };
  const DEBOUNCE_MS = 300;
  let lastKeywords = [];
  let enabled = true;
  let debounceTimer = null;

  // Use helper functions from utils.js (attached to window._lf_utils)
  const { matchesKeywords } = window._lf_utils || {};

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

  // Instead of removing nodes, blur them so structure remains intact
  function blurItem(item) {
    if (!item) return;
    // don't re-add overlay if user manually unblurred this post
    if (item.dataset.lfManualUnblur === '1') return;
    item.dataset.lfHidden = '1';
    // save previous styles to restore later
    item._lf_originalFilter = item.style.filter || '';
    item._lf_originalOpacity = item.style.opacity || '';
    // ensure the item can contain absolutely positioned overlay
    const prevPosition = getComputedStyle(item).position;
    if (!prevPosition || prevPosition === 'static') {
      item.style.position = 'relative';
      item._lf_forceRelative = true;
    }
    item.style.filter = 'blur(6px)';
    item.style.opacity = '0.85';

    // overlay button to allow user to reveal this post
    if (!item._lf_overlay) {
      const overlay = document.createElement('div');
      overlay.className = 'lf-overlay';
      overlay.style.position = 'absolute';
      overlay.style.left = '50%';
      overlay.style.top = '50%';
      overlay.style.transform = 'translate(-50%, -50%)';
      overlay.style.background = 'rgba(0,0,0,0.6)';
      overlay.style.color = 'white';
      overlay.style.padding = '6px 10px';
      overlay.style.borderRadius = '6px';
      overlay.style.cursor = 'pointer';
      overlay.style.zIndex = '9999';
      overlay.textContent = 'See post';
      overlay.addEventListener('click', (ev) => {
        ev.stopPropagation();
        // mark this post as manually unblurred until next storage change clears it
        item.dataset.lfManualUnblur = '1';
        unblurItem(item);
        // remove overlay
        if (item._lf_overlay && item._lf_overlay.parentNode) item._lf_overlay.parentNode.removeChild(item._lf_overlay);
        item._lf_overlay = null;
      });
      item._lf_overlay = overlay;
    try { item.appendChild(overlay); } catch { /* best-effort */ }
    }
  }

  function unblurItem(item) {
    if (!item) return;
    item.dataset.lfHidden = '0';
    if (item._lf_originalFilter !== undefined) item.style.filter = item._lf_originalFilter;
    else item.style.removeProperty('filter');
    if (item._lf_originalOpacity !== undefined) item.style.opacity = item._lf_originalOpacity;
    else item.style.removeProperty('opacity');
    // remove overlay if present
    if (item._lf_overlay && item._lf_overlay.parentNode) {
      item._lf_overlay.parentNode.removeChild(item._lf_overlay);
      item._lf_overlay = null;
    }
    // if we forced position earlier, remove it
    if (item._lf_forceRelative) {
      item.style.removeProperty('position');
      item._lf_forceRelative = false;
    }
    // clear manual unblur flag when unblurring due to re-render
    if (item.dataset.lfManualUnblur) delete item.dataset.lfManualUnblur;
  }

  function applyFiltering(keywords, en) {
    try {
      const items = findFeedItems();
      if (!items.length) return;
      items.forEach(item => {
        // Skip items we have hidden via another reason
        const text = item.innerText || item.textContent || '';
        const shouldHide = en && matchesKeywords && matchesKeywords(text, keywords);
        if (shouldHide) blurItem(item);
        else if (item.dataset.lfHidden === '1') unblurItem(item);
      });
      // Update blurred count in storage so popup can show it
      try {
        const blurredCount = findFeedItems().filter(i => i.dataset && i.dataset.lfHidden === '1').length;
        chrome.storage.local.set({ blurredCount });
      } catch { /* best-effort */ }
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
    const observer = new MutationObserver(() => {
      // If many mutations happen quickly, debounce the filtering
      scheduleFiltering(lastKeywords, enabled);
    });

    // Try observing feed container; fallback to body
    const feed = document.querySelector('[data-id="feed"]') || document.querySelector('main') || document.body;
    try {
      observer.observe(feed, { childList: true, subtree: true });
    } catch {
      // older browsers may throw when observing certain nodes; fallback to body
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
