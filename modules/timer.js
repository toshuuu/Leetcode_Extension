(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function formatDuration(ms) {
    const totalSeconds = Math.max(0, Math.floor((ms || 0) / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  }

  function computeElapsedMs(entry, now = Date.now()) {
    if (!entry) return 0;
    const base = Number(entry.elapsedMs) || 0;
    if (entry.running && typeof entry.startedAt === 'number') {
      return base + Math.max(0, now - entry.startedAt);
    }
    return base;
  }

  async function getTimerState(slug) {
    if (!slug || !LCFP.Storage) {
      return { elapsedMs: 0, running: false, startedAt: null };
    }
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.TIMERS, {});
    return all[slug] || { elapsedMs: 0, running: false, startedAt: null };
  }

  async function saveTimerState(slug, entry) {
    if (!slug || !LCFP.Storage) return entry;
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.TIMERS, {});
    all[slug] = entry;
    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.TIMERS, all);
    return entry;
  }

  async function startTimer(slug) {
    const cur = await getTimerState(slug);
    if (cur.running) return cur;
    return saveTimerState(slug, {
      elapsedMs: Number(cur.elapsedMs) || 0,
      running: true,
      startedAt: Date.now()
    });
  }

  async function pauseTimer(slug) {
    const cur = await getTimerState(slug);
    if (!cur.running) return cur;
    const total = computeElapsedMs(cur, Date.now());
    return saveTimerState(slug, {
      elapsedMs: total,
      running: false,
      startedAt: null
    });
  }

  async function resumeTimer(slug) {
    return startTimer(slug);
  }

  async function resetTimer(slug) {
    return saveTimerState(slug, {
      elapsedMs: 0,
      running: false,
      startedAt: null
    });
  }

  async function toggleTimer(slug) {
    const cur = await getTimerState(slug);
    if (cur.running) {
      return pauseTimer(slug);
    }
    return startTimer(slug);
  }

  LCFP.Timer = {
    formatDuration,
    computeElapsedMs,
    getTimerState,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    toggleTimer
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Timer;
  }
})(typeof window !== 'undefined' ? window : globalThis);
