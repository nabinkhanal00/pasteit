chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'retype-last') return;

  const data = await chrome.storage.local.get('lastText');
  if (!data.lastText) return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  try {
    await chrome.tabs.sendMessage(tab.id, {
      action: 'type',
      text: data.lastText,
      delay: 15,
      lineByLine: false,
      lineDelay: 500,
    });
  } catch (e) {
    // Page not ready or content script not loaded
  }
});
