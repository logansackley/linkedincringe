/* Service worker: listens for RUN_FILTER messages and broadcasts to all LinkedIn tabs.
   Also updates the action badge when the stored blurredCount changes. */

// Broadcast RUN_FILTER to all tabs matching LinkedIn
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'RUN_FILTER') {
    try {
      chrome.tabs.query({ url: ['*://www.linkedin.com/*', '*://linkedin.com/*'] }, (tabs) => {
        if (!tabs || !tabs.length) {
          sendResponse && sendResponse({ ok: false, reason: 'no-tabs' });
          return;
        }
        tabs.forEach(t => {
          try {
            chrome.tabs.sendMessage(t.id, { type: 'RUN_FILTER' }, () => {
              // swallow errors
              if (chrome.runtime && chrome.runtime.lastError) {
                // ignore
              }
            });
          } catch (e) {
            // ignore per-tab send errors
          }
        });
        sendResponse && sendResponse({ ok: true, sent: tabs.length });
      });
    } catch (e) {
      sendResponse && sendResponse({ ok: false, reason: 'exception' });
    }
    // keepAlive
    return true;
  }
});

// Update badge when blurredCount changes in storage
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if ('blurredCount' in changes) {
    const v = changes.blurredCount.newValue;
    const text = (typeof v === 'number' && v > 0) ? String(v) : '';
    try {
      chrome.action.setBadgeText({ text });
      chrome.action.setBadgeBackgroundColor({ color: '#cc0000' });
    } catch (e) {
      // ignore
    }
  }
});

// On install/activate, clear badge
chrome.runtime.onInstalled.addListener(() => {
  try { chrome.action.setBadgeText({ text: '' }); } catch (e) {}
});
chrome.runtime.onStartup.addListener(() => {
  try { chrome.action.setBadgeText({ text: '' }); } catch (e) {}
});
