# LinkedIn Filter (unpacked extension)

Small Chrome extension (Manifest V3) that hides LinkedIn feed posts matching user-provided keywords.

Load as unpacked extension:

1. Open Chrome and go to `chrome://extensions`
2. Enable "Developer mode" (top right)
3. Click "Load unpacked" and select the `linkedin-filter-extension` folder

How it works

- Add keywords in the Options page (open from the extension popup).
- The content script scans feed items (role="article") and hides those containing any keyword.
- Keywords and enabled flag are stored only in `chrome.storage.local` in your browser.

Notes & troubleshooting

- LinkedIn's DOM changes frequently. If the extension doesn't hide posts, edit `src/content_script.js` and tweak the selector in `findFeedItems()` (it currently prefers `[role="article"]` and falls back to common container classes).
- The extension hides items by setting `display: none` (it does not delete nodes).

Privacy

All keywords are stored locally in your browser via Chrome's storage API. No data is sent to external servers.

License

MIT
