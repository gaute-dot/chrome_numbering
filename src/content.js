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
