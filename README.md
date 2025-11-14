# LinkedIn Cringe Blocker (unpacked extension)

Small Chrome extension (Manifest V3) that filters LinkedIn feed posts based on user-provided keywords.

You can choose whether matching posts are blurred (default) or removed entirely using the "Mode" setting in the popup or options page. The extension also shows a badge with the number of hidden posts.

Load as unpacked extension:

1. Open Chrome and go to `chrome://extensions`
2. Enable "Developer mode" (top right)
3. Click "Load unpacked" and select the `linkedin-filter-extension` folder

How it works

- Add keywords in the Options page (open from the extension popup).
- The content script scans feed items (role="article") and either blurs or removes those containing any keyword depending on the selected mode.
- Keywords and enabled flag are stored only in `chrome.storage.local` in your browser.

Notes & troubleshooting

- LinkedIn's DOM changes frequently. If the extension doesn't hide posts, edit `src/content_script.js` and tweak the selector in `findFeedItems()` (it currently prefers `[role="article"]` and falls back to common container classes).
 - In "Blur" mode posts are visually blurred and show a "See post" button to reveal them.
 - In "Remove" mode posts are hidden (display:none). Both modes store state locally and can be reverted by changing the mode or removing keywords.

Privacy

All keywords are stored locally in your browser via Chrome's storage API. No data is sent to external servers.

For full privacy details and a policy suitable for the Chrome Web Store listing, see `PRIVACY.md`.

License

MIT — see `LICENSE` file.


# linkedincringe
# linkedincringe
# linkedincringe
# linkedincringe
