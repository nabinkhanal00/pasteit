const $ = id => document.getElementById(id);
const textInput = $('text-input');
const delaySlider = $('delay');
const delayValue = $('delay-value');
const lineByLine = $('line-by-line');
const lineDelayRow = $('line-delay-row');
const lineDelaySlider = $('line-delay');
const lineDelayValue = $('line-delay-value');
const typeBtn = $('type-btn');
const statusEl = $('status');
const snippetName = $('snippet-name');
const snippetText = $('snippet-text');
const snippetSave = $('snippet-save');
const snippetCancel = $('snippet-cancel');
const snippetNewBtn = $('snippet-new-btn');
const snippetForm = $('snippet-form');
const snippetList = $('snippet-list');
const historyList = $('history-list');
const historyClear = $('history-clear');
const historySearch = $('history-search');
const snippetSearch = $('snippet-search');
const optionsHeader = $('options-header');
const optionsBody = $('options-body');
const optionsArrow = $('options-arrow');

let historyData = [];
let snippetsData = [];

delaySlider.addEventListener('input', () => { delayValue.textContent = delaySlider.value + 'ms'; });
lineByLine.addEventListener('change', () => { lineDelayRow.style.display = lineByLine.checked ? 'flex' : 'none'; });
lineDelaySlider.addEventListener('input', () => { lineDelayValue.textContent = lineDelaySlider.value + 'ms'; });
optionsHeader.addEventListener('click', () => {
  const isOpen = optionsBody.style.display !== 'none';
  optionsBody.style.display = isOpen ? 'none' : 'flex';
  optionsArrow.classList.toggle('open', !isOpen);
  lockHeight();
});

typeBtn.addEventListener('click', typeText);
textInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); typeText(); }
});

historyClear.addEventListener('click', () => {
  chrome.storage.local.set({ history: [] }, () => { historyData = []; renderHistory(historyData); });
});

snippetSave.addEventListener('click', saveSnippet);
snippetCancel.addEventListener('click', cancelSnippetEdit);
snippetNewBtn.addEventListener('click', () => { showSnippetForm(); });
historySearch.addEventListener('input', () => renderHistory(historyData));
snippetSearch.addEventListener('input', () => renderSnippets(snippetsData));

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    status('');
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.pane').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    $(`pane-${tab.dataset.tab}`).classList.add('active');
    lockHeight();
  });
});

loadAll();
lockHeight();

function lockHeight() {
  const typePane = document.getElementById('pane-type');
  const panesEl = document.querySelector('.panes');
  if (!typePane.classList.contains('active')) return;
  panesEl.style.height = '';
  panesEl.style.height = typePane.offsetHeight + 'px';
}

function relockHeight() {
  const active = document.querySelector('.pane.active');
  if (!active) return;
  const panesEl = document.querySelector('.panes');
  panesEl.style.height = '';
  if (active.id === 'pane-type') {
    panesEl.style.height = active.offsetHeight + 'px';
  } else {
    panesEl.style.height = Math.max(
      document.getElementById('pane-type').offsetHeight,
      active.offsetHeight
    ) + 'px';
  }
}

document.querySelectorAll('textarea').forEach(el => {
  let prevH = el.offsetHeight;
  const obs = new MutationObserver(() => {
    const h = el.offsetHeight;
    if (h !== prevH) { prevH = h; relockHeight(); }
  });
  obs.observe(el, { attributes: true, attributeFilter: ['style'] });
});

function status(msg) { statusEl.textContent = msg; }

const MAX_TEXT_LENGTH = 50000;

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

async function typeText() {
  const text = textInput.value;
  if (!text) { status('Enter some text first.'); return; }

  if (text.length > MAX_TEXT_LENGTH) {
    status(`Text exceeds ${MAX_TEXT_LENGTH.toLocaleString()} character limit.`);
    return;
  }

  typeBtn.disabled = true;
  status('Typing...');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) { status('No active tab found.'); return; }

    await ensureContentScript(tab.id);

    await chrome.tabs.sendMessage(tab.id, {
      action: 'type',
      text,
      delay: parseInt(delaySlider.value),
      lineByLine: lineByLine.checked,
      lineDelay: parseInt(lineDelaySlider.value),
    });

    addHistory(text);
    status(`✓ Sent ${text.length} chars`);
  } catch (err) {
    if (err.message && err.message.includes('Could not establish connection')) {
      status('Reload the page and try again.');
    } else {
      status('Failed to send text. Try reloading the page.');
      console.error('PasteIt typeText error:', err);
    }
  } finally {
    typeBtn.disabled = false;
    textInput.focus();
  }
}

function addHistory(text) {
  chrome.storage.local.get('history', (data) => {
    let h = data.history || [];
    h = h.filter(e => e.text !== text);
    h.unshift({ text, time: Date.now() });
    if (h.length > 50) h.pop();
    chrome.storage.local.set({ history: h, lastText: text });
    historyData = h;
    renderHistory(historyData);
  });
}

function loadAll() {
  chrome.storage.local.get(['history', 'snippets', 'lastText'], (data) => {
    historyData = data.history || [];
    snippetsData = data.snippets || [];
    renderHistory(historyData);
    renderSnippets(snippetsData);
    if (data.lastText) textInput.value = data.lastText;
  });
}

function renderHistory(data) {
  const q = historySearch.value.toLowerCase().trim();
  const items = q ? data.filter(e => e.text.toLowerCase().includes(q)) : data;
  if (!items.length) {
    historyList.innerHTML = '<div class="list-empty">' + (q ? 'No matches.' : 'No history yet. Type something!') + '</div>';
    return;
  }
  historyList.innerHTML = '';
  items.forEach((entry) => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `<span class="preview">${escapeHtml(entry.text.replace(/\n/g, '↵ ').substring(0, 80))}</span><span class="time">${fmtTime(entry.time)}</span>`;
    div.title = entry.text;
    div.addEventListener('click', () => { textInput.value = entry.text; switchTab('type'); });
    historyList.appendChild(div);
  });
}

function renderSnippets(data) {
  const q = snippetSearch.value.toLowerCase().trim();
  const items = q ? data.filter(s => s.name.toLowerCase().includes(q) || s.text.toLowerCase().includes(q)) : data;
  if (!items.length) {
    snippetList.innerHTML = '<div class="list-empty">' + (q ? 'No matches.' : 'No snippets saved. Create one!') + '</div>';
    return;
  }
  snippetList.innerHTML = '';
  // Find indices in original data for edit/delete
  items.forEach((s) => {
    const idx = data.indexOf(s);
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
      <span class="name">${escapeHtml(s.name)}</span>
      <span class="preview">${escapeHtml(s.text.replace(/\n/g, '↵ ').substring(0, 60))}</span>
      <div class="actions">
        <button class="btn-sm btn-outline" data-action="use">Use</button>
        <button class="btn-sm btn-outline" data-action="edit">Edit</button>
        <button class="btn-sm btn-danger" data-action="delete">✕</button>
      </div>`;
    div.querySelector('[data-action="use"]').addEventListener('click', (e) => {
      e.stopPropagation();
      textInput.value = s.text;
      switchTab('type');
    });
    div.querySelector('[data-action="edit"]').addEventListener('click', (e) => {
      e.stopPropagation();
      snippetName.value = s.name;
      snippetText.value = s.text;
      snippetSave.dataset.editIndex = idx;
      snippetSave.textContent = 'Update';
      showSnippetForm();
    });
    div.querySelector('[data-action="delete"]').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSnippet(idx);
    });
    snippetList.appendChild(div);
  });
}

function saveSnippet() {
  const name = snippetName.value.trim();
  const text = snippetText.value;
  if (!name || !text) { status('Name and content required.'); return; }

  chrome.storage.local.get('snippets', (data) => {
    let snippets = data.snippets || [];
    const editIndex = snippetSave.dataset.editIndex;

    if (editIndex !== undefined) {
      snippets[editIndex] = { name, text, time: Date.now() };
    } else {
      snippets.push({ name, text, time: Date.now() });
    }

    chrome.storage.local.set({ snippets }, () => {
      snippetsData = snippets;
      renderSnippets(snippetsData);
      resetSnippetForm();
      status('Snippet saved.');
    });
  });
}

function deleteSnippet(index) {
  chrome.storage.local.get('snippets', (data) => {
    let snippets = data.snippets || [];
    snippets.splice(index, 1);
    chrome.storage.local.set({ snippets }, () => {
      snippetsData = snippets;
      renderSnippets(snippetsData);
      resetSnippetForm();
      status('Snippet deleted.');
    });
  });
}

function showSnippetForm() {
  snippetForm.style.display = 'flex';
  snippetNewBtn.style.display = 'none';
  snippetName.focus();
  lockHeight();
}

function cancelSnippetEdit() {
  resetSnippetForm();
}

function resetSnippetForm() {
  snippetName.value = '';
  snippetText.value = '';
  delete snippetSave.dataset.editIndex;
  snippetSave.textContent = 'Save';
  snippetForm.style.display = 'none';
  snippetNewBtn.style.display = '';
  lockHeight();
}

function switchTab(name) {
  status('');
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.pane').forEach(p => p.classList.remove('active'));
  document.querySelector(`.tab[data-tab="${name}"]`).classList.add('active');
  $(`pane-${name}`).classList.add('active');
  lockHeight();
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function fmtTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString();
}
