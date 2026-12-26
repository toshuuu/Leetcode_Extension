'use strict';

if (typeof importScripts === 'function') {
  importScripts('../modules/storage.js', '../modules/rating-service.js', '../modules/notes.js');
}
const { RatingService, Storage: store, Notes } = globalThis.LCFocusPlus;
let pendingRefresh;
let retryAt = 0;
let writes = Promise.resolve();

async function fetchRatings() {
  const response = await fetch(RatingService.REMOTE_RATING_URL, {
    cache: 'no-cache',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok || !response.body) throw new Error('Network error');
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 5 * 1024 * 1024) {
      await reader.cancel();
      throw new Error('Dataset too large');
    }
    chunks.push(value);
  }
  const rows = JSON.parse(await new Blob(chunks).text());
  if (!Array.isArray(rows) || !rows.length || rows.length > 20000) throw new Error('Invalid dataset');
  const records = rows.map((raw) => {
    const row = RatingService.normalizeRecord(raw);
    if (!row) throw new Error('Invalid rating');
    return {
      ID: row.id,
      Title: row.title,
      TitleSlug: row.slug,
      Rating: row.rating,
      ContestID_en: row.contestId,
      ProblemIndex: row.position,
      Difficulty: row.difficulty,
      TopicTags: row.topicTags
    };
  });
  await store.setBucket(store.STORAGE_KEYS.RATING_CACHE, {
    source: 'zerotrac',
    updatedAt: Date.now(),
    records
  });
  return { ok: true, records };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !message || typeof message !== 'object') return false;
  const popup = sender.url === chrome.runtime.getURL('popup/popup.html');
  const page =
    sender.frameId === 0 &&
    /^https:\/\/leetcode\.(cn|com)\/(?:(?:virtual-)?contest\/[^/]+\/(?:virtual\/)?)?problems\//.test(
      sender.url || ''
    );
  if (!popup && !page) return false;
  let task;
  if (message.type === 'LCFP_FETCH_RATINGS') {
    if (!pendingRefresh && Date.now() < retryAt && !popup) {
      reply({ ok: false });
      return false;
    }
    pendingRefresh ??= fetchRatings()
      .catch((error) => {
        retryAt = Date.now() + 60000;
        throw error;
      })
      .finally(() => {
        pendingRefresh = null;
      });
    task = pendingRefresh;
  } else if (message.type === 'LCFP_OPEN_POPUP' && page && chrome.action.openPopup) {
    task = chrome.action.openPopup().then(() => ({ ok: true }));
  } else if (message.type === 'LCFP_SAVE_NOTE') {
    const { slug, content, title } = message;
    if (
      typeof slug !== 'string' ||
      !/^[a-z0-9-]{1,256}$/.test(slug) ||
      slug === 'constructor' ||
      typeof content !== 'string' ||
      typeof title !== 'string'
    )
      return false;
    const slugMatch = page
      ? new URL(sender.url).pathname.match(
          /^\/(?:(?:virtual-)?contest\/[^/]+\/(?:virtual\/)?)?problems\/([^/]+)/i
        )
      : null;
    if (page && (!slugMatch || slugMatch[1].toLowerCase() !== slug)) return false;
    // Serialize writes from different tabs even if the popup closes immediately.
    task = writes.then(async () => ({
      ok: true,
      note: await Notes.saveNote(slug, content, title.slice(0, 256))
    }));
    writes = task.catch(() => undefined);
  } else return false;
  task.then(reply, () => reply({ ok: false }));
  return true;
});
