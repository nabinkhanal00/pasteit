let typing = false;
let shiftHeld = false;

const MAX_TEXT_LENGTH = 50000;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'type') {
    if (typing) {
      sendResponse({ success: false, error: 'Already typing' });
      return true;
    }
    if (typeof msg.text !== 'string' || msg.text.length === 0) {
      sendResponse({ success: false, error: 'No text provided' });
      return true;
    }
    if (msg.text.length > MAX_TEXT_LENGTH) {
      sendResponse({ success: false, error: 'Text exceeds maximum length' });
      return true;
    }
    handleType(msg, true);
    sendResponse({ success: true });
  } else if (msg.action === 'ping') {
    sendResponse({ pong: true });
  }
  return true;
});

function handleType(msg, skipFocus) {
  if (!skipFocus && !document.hasFocus()) return;
  typing = true;

  const element = findTarget();
  if (!element) { typing = false; return; }

  element.focus();
  const opts = { delay: msg.delay || 15, lineByLine: msg.lineByLine || false, lineDelay: msg.lineDelay || 500 };
  const text = msg.text;
  const promise = msg.lineByLine ? typeLines(element, text, opts) : typeChars(element, [...text], opts.delay);
  promise.finally(() => { releaseModifiers(element); typing = false; });
}

function findTarget() {
  const active = document.activeElement;
  if (active && active !== document.body && active !== document.documentElement) {
    return active;
  }
  const selectors = [
    '#noVNC_keyboardinput', '#noVNC_fake_keyboard', '.noVNC_keyboard_input',
    'canvas', 'textarea', 'input:not([type="hidden"])', '[contenteditable]',
    'screen', '#console-container', '.console-panel', '#display-area',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return document.documentElement;
}

async function typeLines(element, text, opts) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    await typeChars(element, [...lines[i]], opts.delay);
    if (i < lines.length - 1) {
      releaseModifiers(element);
      dispatchKey(element, '\n');
      await sleep(opts.lineDelay);
    }
  }
}

async function typeChars(element, chars, delay) {
  for (const char of chars) {
    const info = keyInfo(char);

    if (char === '\n' || char === '\t') {
      releaseModifiers(element);
    } else if (info.shift && !shiftHeld) {
      pressModifier(element, 'Shift', 'ShiftRight');
      shiftHeld = true;
    } else if (!info.shift && shiftHeld) {
      releaseModifiers(element);
    }

    dispatchKey(element, char);
    insertText(element, char);
    await sleep(delay);
  }
}

function dispatchKey(element, char) {
  if (char === '\n') {
    fire(element, 'Enter', 'Enter', 13, 13, 0, false);
  } else if (char === '\t') {
    fire(element, 'Tab', 'Tab', 9, 9, 0, false);
  } else {
    const info = keyInfo(char);
    fire(element, info.key, info.code, info.kdCode, info.kpCode, info.kpCode, info.shift);
  }
}

function pressModifier(element, key, code) {
  const c = { key, code, shiftKey: key === 'Shift', ctrlKey: key === 'Control', altKey: false, metaKey: false, repeat: false, isComposing: false, bubbles: true, cancelable: true, composed: true };
  element.dispatchEvent(new KeyboardEvent('keydown', { ...c, keyCode: 16, which: 16 }));
}

function releaseModifiers(element) {
  if (shiftHeld) {
    const c = { key: 'Shift', code: 'ShiftRight', shiftKey: true, ctrlKey: false, altKey: false, metaKey: false, repeat: false, isComposing: false, bubbles: true, cancelable: true, composed: true };
    element.dispatchEvent(new KeyboardEvent('keyup', { ...c, keyCode: 16, which: 16 }));
    shiftHeld = false;
  }
}

function fire(element, key, code, kdCode, kpCode, charCode, shift) {
  const common = { key, code, shiftKey: shift, ctrlKey: false, altKey: false, metaKey: false, repeat: false, isComposing: false, bubbles: true, cancelable: true, composed: true };

  element.dispatchEvent(new KeyboardEvent('keydown', { ...common, keyCode: kdCode, which: kdCode }));

  if (key.length === 1) {
    element.dispatchEvent(new KeyboardEvent('keypress', { ...common, keyCode: kpCode, which: kpCode, charCode }));
  }

  element.dispatchEvent(new KeyboardEvent('keyup', { ...common, keyCode: kdCode, which: kdCode }));
}

function insertText(element, char) {
  if (char.length !== 1 || char === '\n' || char === '\t') return;

  try {
    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
      const start = element.selectionStart !== undefined ? element.selectionStart : element.value.length;
      const end = element.selectionEnd !== undefined ? element.selectionEnd : element.value.length;
      const val = element.value;
      element.value = val.substring(0, start) + char + val.substring(end);
      try { element.selectionStart = element.selectionEnd = start + 1; } catch (e) {}
      const ie = { data: char, inputType: 'insertText', bubbles: true, cancelable: true, composed: true };
      try { element.dispatchEvent(new InputEvent('beforeinput', ie)); } catch (e) {}
      try { element.dispatchEvent(new InputEvent('input', ie)); } catch (e) { element.dispatchEvent(new Event('input', { bubbles: true, cancelable: true })); }
    } else if (element.isContentEditable) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        range.insertNode(document.createTextNode(char));
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
        const ie = { data: char, inputType: 'insertText', bubbles: true, cancelable: true, composed: true };
        try { element.dispatchEvent(new InputEvent('beforeinput', ie)); } catch (e) {}
        try { element.dispatchEvent(new InputEvent('input', ie)); } catch (e) { element.dispatchEvent(new Event('input', { bubbles: true, cancelable: true })); }
      }
    }
  } catch (e) {}
}

const SYMBOL_MAP = {
  '!': { code: 'Digit1', shift: true }, '@': { code: 'Digit2', shift: true },
  '#': { code: 'Digit3', shift: true }, '$': { code: 'Digit4', shift: true },
  '%': { code: 'Digit5', shift: true }, '^': { code: 'Digit6', shift: true },
  '&': { code: 'Digit7', shift: true }, '*': { code: 'Digit8', shift: true },
  '(': { code: 'Digit9', shift: true }, ')': { code: 'Digit0', shift: true },
  '-': { code: 'Minus', shift: false }, '_': { code: 'Minus', shift: true },
  '=': { code: 'Equal', shift: false }, '+': { code: 'Equal', shift: true },
  '[': { code: 'BracketLeft', shift: false }, '{': { code: 'BracketLeft', shift: true },
  ']': { code: 'BracketRight', shift: false }, '}': { code: 'BracketRight', shift: true },
  '\\': { code: 'Backslash', shift: false }, '|': { code: 'Backslash', shift: true },
  ';': { code: 'Semicolon', shift: false }, ':': { code: 'Semicolon', shift: true },
  '\'': { code: 'Quote', shift: false }, '"': { code: 'Quote', shift: true },
  ',': { code: 'Comma', shift: false }, '<': { code: 'Comma', shift: true },
  '.': { code: 'Period', shift: false }, '>': { code: 'Period', shift: true },
  '/': { code: 'Slash', shift: false }, '?': { code: 'Slash', shift: true },
  '`': { code: 'Backquote', shift: false }, '~': { code: 'Backquote', shift: true },
  ' ': { code: 'Space', shift: false },
};

function keyInfo(char) {
  if (char >= 'a' && char <= 'z') {
    const u = char.toUpperCase();
    return { key: char, code: 'Key' + u, kdCode: u.charCodeAt(0), kpCode: char.charCodeAt(0), shift: false };
  }
  if (char >= 'A' && char <= 'Z') {
    return { key: char, code: 'Key' + char, kdCode: char.charCodeAt(0), kpCode: char.charCodeAt(0), shift: true };
  }
  if (char >= '0' && char <= '9') {
    return { key: char, code: 'Digit' + char, kdCode: 48 + parseInt(char), kpCode: char.charCodeAt(0), shift: false };
  }
  const sym = SYMBOL_MAP[char];
  if (sym) {
    return { key: char, code: sym.code, kdCode: char.charCodeAt(0), kpCode: char.charCodeAt(0), shift: sym.shift };
  }
  return { key: char, code: '', kdCode: 0, kpCode: char.charCodeAt(0), shift: false };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
