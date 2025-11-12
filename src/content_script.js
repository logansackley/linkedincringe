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

  let mode = 'blur'; // 'blur' or 'remove'

  async function readSettings() {
    return new Promise(resolve => {
      chrome.storage.local.get([STORAGE_KEYS.KEYWORDS, STORAGE_KEYS.ENABLED, 'mode'], result => {
        const keywords = Array.isArray(result[STORAGE_KEYS.KEYWORDS]) ? result[STORAGE_KEYS.KEYWORDS] : [];
        const en = typeof result[STORAGE_KEYS.ENABLED] === 'boolean' ? result[STORAGE_KEYS.ENABLED] : true;
        mode = result.mode || 'blur';
        resolve({ keywords, enabled: en, mode });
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
      // create a wrapper that sits over the item but is not a child (so it isn't blurred)
      const wrapper = document.createElement('div');
      wrapper.className = 'lf-overlay-wrapper';
      wrapper.style.position = 'absolute';
      wrapper.style.pointerEvents = 'auto';
      wrapper.style.zIndex = '2147483647'; // very high to ensure visibility
      wrapper.style.display = 'flex';
      wrapper.style.alignItems = 'center';
      wrapper.style.justifyContent = 'center';
      wrapper.style.background = 'transparent';

      const btn = document.createElement('button');
      btn.className = 'lf-overlay-button';
      btn.textContent = 'See post';
      btn.style.background = 'rgba(0,0,0,0.65)';
      btn.style.color = 'white';
      btn.style.border = 'none';
      btn.style.padding = '6px 10px';
      btn.style.borderRadius = '6px';
      btn.style.cursor = 'pointer';

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        // mark this post as manually unblurred until next storage change clears it
        item.dataset.lfManualUnblur = '1';
        unblurItem(item, { clearManual: false });
      });

      wrapper.appendChild(btn);

      // position function
      const positionOverlay = () => {
        try {
          const rect = item.getBoundingClientRect();
          wrapper.style.width = rect.width + 'px';
          wrapper.style.height = rect.height + 'px';
          wrapper.style.left = (rect.left + window.scrollX) + 'px';
          wrapper.style.top = (rect.top + window.scrollY) + 'px';
        } catch { /* best-effort */ }
      };

      // store references for cleanup
      item._lf_overlay = wrapper;
      item._lf_updateOverlay = positionOverlay;

      // append to body so it is not affected by parent's filter
      try { document.body.appendChild(wrapper); } catch { /* best-effort */ }
      positionOverlay();
      // update position on scroll/resize
      window.addEventListener('scroll', positionOverlay, { passive: true });
      window.addEventListener('resize', positionOverlay);
    }
  }

  function unblurItem(item, options = {}) {
    if (!item) return;
    item.dataset.lfHidden = '0';
    if (item._lf_originalFilter !== undefined) item.style.filter = item._lf_originalFilter;
    else item.style.removeProperty('filter');
    if (item._lf_originalOpacity !== undefined) item.style.opacity = item._lf_originalOpacity;
    else item.style.removeProperty('opacity');
    // remove overlay if present
    if (item._lf_overlay) {
      try {
        if (item._lf_updateOverlay) {
          window.removeEventListener('scroll', item._lf_updateOverlay);
          window.removeEventListener('resize', item._lf_updateOverlay);
        }
      } catch { /* best-effort */ }
      try {
        if (item._lf_overlay.parentNode) item._lf_overlay.parentNode.removeChild(item._lf_overlay);
      } catch { /* best-effort */ }
      item._lf_overlay = null;
      item._lf_updateOverlay = null;
    }
    // if we forced position earlier, remove it
    if (item._lf_forceRelative) {
      item.style.removeProperty('position');
      item._lf_forceRelative = false;
    }
    // clear manual unblur flag when unblurring due to a programmatic re-render
    if (options.clearManual && item.dataset.lfManualUnblur) delete item.dataset.lfManualUnblur;
  }

  // When mode is 'remove', hide items via display:none but remember previous display to restore later
  function removeItem(item) {
    if (!item) return;
    // don't remove if manually unblurred marker exists
    if (item.dataset.lfManualUnblur === '1') return;
    item.dataset.lfRemoved = '1';
    item._lf_originalDisplay = item.style.display || '';
    item.style.display = 'none';
  }

  function restoreRemoved(item) {
    if (!item) return;
    if (item.dataset.lfRemoved) delete item.dataset.lfRemoved;
    if (item._lf_originalDisplay !== undefined) item.style.display = item._lf_originalDisplay;
    else item.style.removeProperty('display');
    item._lf_originalDisplay = null;
  }

  function applyFiltering(keywords, en) {
    try {
      const items = findFeedItems();
      if (!items.length) return;
      items.forEach(item => {
        // Skip items we have hidden via another reason
        const text = item.innerText || item.textContent || '';
        const shouldHide = en && matchesKeywords && matchesKeywords(text, keywords);
        if (shouldHide) {
          if (mode === 'remove') removeItem(item);
          else blurItem(item);
        } else {
          // if item was blurred, unblur; if removed, restore
          if (item.dataset.lfHidden === '1') unblurItem(item, { clearManual: true });
          if (item.dataset.lfRemoved === '1') restoreRemoved(item);
        }
      });
      // Update blurred count in storage so popup can show it
      try {
  const hiddenCount = findFeedItems().filter(i => i.dataset && (i.dataset.lfHidden === '1' || i.dataset.lfRemoved === '1')).length;
  chrome.storage.local.set({ blurredCount: hiddenCount });
      } catch { /* best-effort */ }
      // reposition overlays in case LinkedIn moved items
      try {
        findFeedItems().forEach(i => { if (i && i._lf_updateOverlay) i._lf_updateOverlay(); });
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
    if ('mode' in changes) {
      mode = changes.mode.newValue || 'blur';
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
