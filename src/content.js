// Runs inside Google Docs pages (including the hidden iframe that receives
// keystrokes). It only reports "the user did something" to the background
// worker, which decides whether auto mode is on and when to renumber.
// No document content is read here.

(() => {
  // Send at most one message per 500 ms, always including the last event,
  // so the background debounce measures from the final keystroke.
  let timer = null;
  const send = () => {
    timer = null;
    try {
      chrome.runtime.sendMessage({ type: 'activity' }).catch(() => {});
    } catch {
      // Extension was reloaded; this page needs a refresh to reconnect.
    }
  };
  const notify = () => {
    if (!timer) timer = setTimeout(send, 500);
  };
  for (const ev of ['keydown', 'paste', 'cut', 'drop', 'mouseup']) {
    document.addEventListener(ev, notify, true);
  }
})();

// "Numbering ▾" button next to the Google Docs menu bar (top frame only).
// Clicking it opens the extension's own panel (the same page as the toolbar
// popup) in an iframe. The panel talks to the background worker directly;
// this script never reads the document.
(() => {
  if (window.top !== window) return;
  if (!/^\/document\/(u\/\d+\/)?d\//.test(location.pathname)) return;

  let tabId = null;
  let host = null;
  let panel = null;
  let floating = false;

  const stop = (e) => e.stopPropagation();

  function makeHost() {
    const el = document.createElement('div');
    el.id = 'dhn-numbering-host';
    const root = el.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host { all: initial; display: inline-block; vertical-align: middle; }
        button {
          font: 500 14px/1 'Google Sans', Roboto, Arial, sans-serif;
          color: #1f1f1f; background: transparent; border: 0; border-radius: 4px;
          padding: 5px 8px; margin: 0 2px; cursor: pointer;
        }
        button:hover, button.open { background: rgba(68, 71, 70, 0.08); }
        :host(.floating) button {
          background: #fff; border: 1px solid #dadce0; border-radius: 18px;
          padding: 9px 14px; box-shadow: 0 1px 3px rgba(60, 64, 67, 0.3);
        }
      </style>
      <button type="button" title="Heading numbering">Numbering ▾</button>`;
    const btn = root.querySelector('button');
    for (const ev of ['mousedown', 'mouseup', 'keydown']) btn.addEventListener(ev, stop);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePanel();
    });
    return el;
  }

  function attach() {
    const menubar = document.getElementById('docs-menubar');
    if (host && host.isConnected && (floating ? !menubar : host.parentElement === menubar)) return;
    if (!host) host = makeHost();
    if (menubar) {
      floating = false;
      host.classList.remove('floating');
      host.style.cssText = '';
      menubar.appendChild(host);
    } else {
      floating = true;
      host.classList.add('floating');
      host.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483646;';
      document.body.appendChild(host);
    }
  }

  function setOpen(open) {
    host?.shadowRoot.querySelector('button').classList.toggle('open', open);
  }

  function closePanel() {
    if (!panel) return;
    panel.remove();
    panel = null;
    setOpen(false);
  }

  function placePanel() {
    if (!panel || !host) return;
    const r = host.getBoundingClientRect();
    const width = 370;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    panel.style.left = `${left}px`;
    if (floating) {
      panel.style.top = '';
      panel.style.bottom = `${window.innerHeight - r.top + 8}px`;
    } else {
      panel.style.bottom = '';
      panel.style.top = `${r.bottom + 4}px`;
    }
  }

  async function togglePanel() {
    if (panel) return closePanel();
    if (tabId === null) {
      try {
        tabId = (await chrome.runtime.sendMessage({ type: 'whoami' }))?.tabId ?? null;
      } catch {
        alert('Docs Heading Numbering was updated. Reload this page to use it.');
        return;
      }
    }
    panel = document.createElement('div');
    panel.id = 'dhn-numbering-panel';
    panel.style.cssText = [
      'position:fixed', 'z-index:2147483647', 'width:370px', 'height:200px',
      'background:#fff', 'border-radius:8px', 'overflow:hidden',
      'box-shadow:0 2px 6px rgba(60,64,67,.3),0 6px 20px rgba(60,64,67,.2)',
    ].join(';');
    const frame = document.createElement('iframe');
    const q = tabId === null ? 'embedded=1' : `tabId=${tabId}&embedded=1`;
    frame.src = `${chrome.runtime.getURL('src/popup.html')}?${q}`;
    frame.style.cssText = 'border:0;width:100%;height:100%;display:block;';
    frame.title = 'Heading numbering';
    panel.appendChild(frame);
    panel.addEventListener('mousedown', stop);
    document.body.appendChild(panel);
    placePanel();
    setOpen(true);
  }

  const extOrigin = new URL(chrome.runtime.getURL('')).origin;
  window.addEventListener('message', (e) => {
    if (e.origin !== extOrigin || !panel || e.data?.dhn !== 'height') return;
    const max = window.innerHeight - 80;
    panel.style.height = `${Math.min(Math.max(80, Number(e.data.h) || 200), max)}px`;
    placePanel();
  });
  document.addEventListener('mousedown', (e) => {
    if (panel && !panel.contains(e.target) && e.target !== host) closePanel();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanel();
  }, true);
  window.addEventListener('resize', placePanel);

  attach();
  setInterval(attach, 2000);
})();
