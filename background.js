async function ensureContentScript(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { action: 'ping' });
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ['content.js'],
    });
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'retype-last') return;

  const data = await chrome.storage.local.get('lastText');
  if (!data.lastText) return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;

  try {
    await ensureContentScript(tab.id);
    await chrome.tabs.sendMessage(tab.id, {
      action: 'type',
      text: data.lastText,
      delay: 15,
      lineByLine: false,
      lineDelay: 500,
    });
  } catch (e) {
    // Page not ready, no valid tab, or content script cannot be injected
  }
});


