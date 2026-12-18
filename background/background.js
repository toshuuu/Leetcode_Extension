'use strict';

const REMOTE_RATING_URL = 'https://raw.githubusercontent.com/zerotrac/leetcode_problem_rating/main/data.json';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') {
    return false;
  }

  if (message.type === 'LCFP_FETCH_RATINGS') {
    fetch(REMOTE_RATING_URL, { cache: 'no-cache' })
      .then((resp) => {
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        return resp.json();
      })
      .then((records) => {
        if (!Array.isArray(records)) {
          throw new Error('Invalid dataset format');
        }
        sendResponse({ ok: true, records });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err.message || 'Fetch failed' });
      });
    return true; // keep channel open for async response
  }

  if (message.type === 'LCFP_OPEN_POPUP') {
    if (chrome.action && typeof chrome.action.openPopup === 'function') {
      chrome.action.openPopup()
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false, unsupported: true }));
      return true;
    }
    sendResponse({ ok: false, unsupported: true });
    return false;
  }

  return false;
});
