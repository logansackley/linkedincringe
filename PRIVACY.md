# Privacy Policy — LinkedIn Cringe Blocker

Last updated: 2025-11-11

This privacy notice explains what data the LinkedIn Cringe Blocker extension stores and why, and how that data is used. This extension runs locally in your browser and does not send your personal data to external servers.

Summary
- Data is stored only in your browser using Chrome's `chrome.storage.local` API.
- No data is uploaded to external servers by the extension.
- The extension requires permissions to run and interact with LinkedIn pages; these are explained below.

What the extension stores
- Keywords: an array of strings you add to filter or block posts. Stored under the key `keywords` in `chrome.storage.local`.
- Enabled flag: whether filtering is enabled (`enabled` key).
- Mode: the selected mode (`mode` = `blur` or `remove`).
- blurredCount: a small numeric count of how many posts are currently hidden; used only for the toolbar badge and the popup UI.

Why these permissions are requested
- `storage`: required to persist your keywords and settings locally so the extension remembers your filters across browser restarts. All stored data remains on your device.
- `activeTab`: used to message the currently active tab so the extension can instruct the content script to re-run filtering when you change settings from the popup or options UI.
- `scripting`: used to support programmatic injection or interaction of the content script when necessary (the extension primarily uses a content script declared in the manifest, but `scripting` enables safe programmatic operations under Manifest V3).
- `host_permissions` for `https://www.linkedin.com/*`: the extension only runs on LinkedIn pages to scan and hide/filter posts; we restrict host access to LinkedIn only. The content script reads DOM text to match against your keywords and applies visual changes (blur/remove) locally.

Data sharing and third parties
- The extension does not send keywords, page content, or any browsing data to third-party servers.
- No analytics, crash reporting, or telemetry is collected by the extension.

Security
- Stored values are held in the browser profile area controlled by Chrome. Protect access to your browser profile to keep stored keywords private.

How to view or delete stored data
- Open the extension options (click the extension icon → Open Options) to remove keywords or disable the extension.
- To manually clear stored data, open Chrome DevTools (Extensions → Inspect views → Service worker or content script), or use Chrome's Extensions page to uninstall the extension — this will remove the extension storage.

Contact
- For questions or security/privacy concerns, contact: <your-email@example.com>

Hosting this policy
- To include a privacy policy URL in the Chrome Web Store listing, host this markdown or an HTML rendering (for example using GitHub Pages) and provide the public URL in the store listing.

Changes to this policy
- Any future changes to how data is handled will be documented in this file and an updated date will be shown at the top.

---
If you want, I can draft a short HTML version suitable for hosting on GitHub Pages and help you upload it.
