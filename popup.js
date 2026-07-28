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
const snippetList = $('snippet-list');
const historyList = $('history-list');
const historyClear = $('history-clear');

delaySlider.addEventListener('input', () => { delayValue.textContent = delaySlider.value + 'ms'; });
lineByLine.addEventListener('change', () => { lineDelayRow.style.display = lineByLine.checked ? 'flex' : 'none'; });
lineDelaySlider.addEventListener('input', () => { lineDelayValue.textContent = lineDelaySlider.value + 'ms'; });

typeBtn.addEventListener('click', typeText);
textInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); typeText(); }
});

historyClear.addEventListener('click', () => {
  chrome.storage.local.set({ history: [] }, () => renderHistory([]));
});

snippetSave.addEventListener('click', saveSnippet);
snippetCancel.addEventListener('click', cancelSnippetEdit);

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.pane').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    $(`pane-${tab.dataset.tab}`).classList.add('active');
  });
});

loadAll();

function status(msg) { statusEl.textContent = msg; }

async function typeText() {
  const text = textInput.value;
  if (!text) { status('Enter some text first.'); return; }

  typeBtn.disabled = true;
  status('Typing...');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) { status('No active tab found.'); return; }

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
    if (err.message.includes('Could not establish connection')) {
      status('Reload the page and try again.');
    } else {
      status('Error: ' + err.message);
    }
  } finally {
    typeBtn.disabled = false;
    textInput.focus();
  }
}

function addHistory(text) {
  chrome.storage.local.get('history', (data) => {
    let history = data.history || [];
    history = history.filter(e => e.text !== text);
    history.unshift({ text, time: Date.now() });
    if (history.length > 50) history.pop();
    chrome.storage.local.set({ history, lastText: text });
    renderHistory(history);
  });
}

function loadAll() {
  chrome.storage.local.get(['history', 'snippets'], (data) => {
    renderHistory(data.history || []);
    renderSnippets(data.snippets || []);
  });
}

function renderHistory(history) {
  if (!history.length) {
    historyList.innerHTML = '<div class="list-empty">No history yet. Type something!</div>';
    return;
  }
  historyList.innerHTML = '';
  history.forEach((entry) => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `<span class="preview">${escapeHtml(entry.text.replace(/\n/g, '↵ ').substring(0, 80))}</span><span class="time">${fmtTime(entry.time)}</span>`;
    div.title = entry.text;
    div.addEventListener('click', () => { textInput.value = entry.text; switchTab('type'); });
    historyList.appendChild(div);
  });
}

function renderSnippets(snippets) {
  if (!snippets.length) {
    snippetList.innerHTML = '<div class="list-empty">No snippets saved. Create one!</div>';
    return;
  }
  snippetList.innerHTML = '';
  snippets.forEach((s, i) => {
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
      snippetSave.dataset.editIndex = i;
      snippetSave.textContent = 'Update';
      snippetCancel.style.display = 'block';
    });
    div.querySelector('[data-action="delete"]').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSnippet(i);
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
      renderSnippets(snippets);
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
      renderSnippets(snippets);
      resetSnippetForm();
      status('Snippet deleted.');
    });
  });
}

function cancelSnippetEdit() {
  resetSnippetForm();
}

function resetSnippetForm() {
  snippetName.value = '';
  snippetText.value = '';
  delete snippetSave.dataset.editIndex;
  snippetSave.textContent = 'Save Snippet';
  snippetCancel.style.display = 'none';
}

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.pane').forEach(p => p.classList.remove('active'));
  document.querySelector(`.tab[data-tab="${name}"]`).classList.add('active');
  $(`pane-${name}`).classList.add('active');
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
