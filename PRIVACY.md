# PasteIt Privacy Policy

**Effective Date:** August 30, 2026  
**Extension:** PasteIt v1.1.0  
**Developer:** nabinkhanal00 — https://github.com/nabinkhanal00/pasteit

## Summary
PasteIt does **not** collect, transmit, sell, or share any user data. All data stays locally on your device using `chrome.storage.local`. No servers, no analytics, no tracking.

## Single Purpose
Emulates keyboard typing to paste text into VM web consoles (VMware vSphere/ESXi, Proxmox, noVNC, etc.) where clipboard is blocked.

## Data Collection
**No user data collected** as defined by Chrome Web Store (transmission off device). Specifically:

- Personally Identifiable Information: Not collected
- Health Information: Not collected
- Financial Information: Not collected
- Authentication Information: Not collected/transmitted. If you type a password, it may be saved locally only if in history/snippets and never leaves device.
- Personal Communications: Not collected
- Location: Not collected
- Web History: Not collected
- User Activity: Not collected (no logging)
- Website Content: Not collected — content script only reads `document.activeElement` to dispatch keystrokes for text you explicitly submit; no content stored/transmitted.

## Local Storage Only
Uses `chrome.storage.local` only:
- `lastText` — for Ctrl+Shift+V / Command+Shift+V retype (background.js)
- `history` — up to 50 recent entries, deduplicated
- `snippets` — user-saved named snippets

Never transmitted, not synced, not accessible to developer. Clear via UI or uninstall.

## Permissions
- `activeTab`: identify active tab and send text to content script on user click/shortcut.
- `storage`: save history/snippets/lastText locally.
- `host_permissions <all_urls>` + `content_scripts <all_urls> all_frames:true`: VM consoles self-hosted on arbitrary private IPs/domains (192.168.x.x, vcenter.company.local). Cannot enumerate; must inject in any page/iframe to dispatch keyboard events on explicit user action and only if document.hasFocus().

## Remote Code
None. All JS (background.js, content.js, popup.js) bundled locally. No external scripts, eval, Wasm, or fetched code.

## Data Sharing
We do not sell, transfer, or share data. No unrelated purposes. No creditworthiness/lending use.

## Control
Clear history/snippets via popup, or uninstall to wipe storage.

## Contact
- GitHub: https://github.com/nabinkhanal00/pasteit
- Issues: https://github.com/nabinkhanal00/pasteit/issues

Hosted HTML version: https://nabinkhanal00.github.io/pasteit/privacy.html
