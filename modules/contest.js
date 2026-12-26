(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  const DEFAULT_POSITION_MINUTES = {
    Q1: 10,
    Q2: 20,
    Q3: 25,
    Q4: 35
  };

  function emptyStats() {
    return {
      shifts: 0,
      tabShifts: 0,
      windowBlurs: 0,
      awayMs: 0,
      lastLeftAt: null,
      updatedAt: 0
    };
  }

  let pending = Promise.resolve();
  function serialize(fn) {
    const op = pending.then(fn);
    pending = op.catch(() => undefined);
    return op;
  }

  async function getStats(slug) {
    if (!slug) return emptyStats();
    const bucket = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.CONTEST_STATS, {});
    const entry = bucket[slug];
    if (!entry || typeof entry !== 'object') return emptyStats();
    return {
      shifts: Number.isInteger(entry.shifts) && entry.shifts >= 0 ? entry.shifts : 0,
      tabShifts: Number.isInteger(entry.tabShifts) && entry.tabShifts >= 0 ? entry.tabShifts : 0,
      windowBlurs: Number.isInteger(entry.windowBlurs) && entry.windowBlurs >= 0 ? entry.windowBlurs : 0,
      awayMs: Number.isFinite(entry.awayMs) && entry.awayMs >= 0 ? entry.awayMs : 0,
      lastLeftAt: Number.isFinite(entry.lastLeftAt) ? entry.lastLeftAt : null,
      updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt : 0
    };
  }

  function recordShift(slug, kind = 'tab', now = Date.now()) {
    if (!slug) return Promise.resolve(emptyStats());
    return serialize(async () => {
      const bucket = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.CONTEST_STATS, {});
      const cur = await getStats(slug);
      const next = {
        shifts: cur.shifts + 1,
        tabShifts: cur.tabShifts + (kind === 'tab' ? 1 : 0),
        windowBlurs: cur.windowBlurs + (kind === 'window' ? 1 : 0),
        awayMs: cur.awayMs,
        lastLeftAt: cur.lastLeftAt ?? now,
        updatedAt: now
      };
      bucket[slug] = next;
      await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.CONTEST_STATS, bucket);
      return next;
    });
  }

  function recordReturn(slug, now = Date.now()) {
    if (!slug) return Promise.resolve(emptyStats());
    return serialize(async () => {
      const bucket = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.CONTEST_STATS, {});
      const cur = await getStats(slug);
      if (!cur.lastLeftAt) return cur;
      const delta = Math.max(0, now - cur.lastLeftAt);
      const next = {
        ...cur,
        awayMs: cur.awayMs + delta,
        lastLeftAt: null,
        updatedAt: now
      };
      bucket[slug] = next;
      await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.CONTEST_STATS, bucket);
      return next;
    });
  }

  function resetStats(slug) {
    if (!slug) return Promise.resolve(emptyStats());
    return serialize(async () => {
      const bucket = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.CONTEST_STATS, {});
      delete bucket[slug];
      await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.CONTEST_STATS, bucket);
      return emptyStats();
    });
  }

  function isContestActive(settings, pathname, search) {
    const cfg = (settings && settings.contestMode) || {};
    if (cfg.enabled) return true;
    if (cfg.autoOnContestRoutes !== false && LCFP.Navigation && LCFP.Navigation.isContestRoute) {
      return LCFP.Navigation.isContestRoute(pathname, search);
    }
    return false;
  }

  function getSuggestedMinutes(settings, ratingInfo) {
    const pos = ratingInfo && typeof ratingInfo.position === 'string' ? ratingInfo.position.toUpperCase() : '';
    if (DEFAULT_POSITION_MINUTES[pos]) {
      return DEFAULT_POSITION_MINUTES[pos];
    }
    const configured = settings && settings.contestMode && Number(settings.contestMode.suggestedMinutes);
    return Number.isFinite(configured) && configured >= 1 && configured <= 180 ? Math.round(configured) : 20;
  }

  function formatAwayDuration(ms) {
    const totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return min > 0 ? `${min}m ${sec}s` : `${sec}s`;
  }

  LCFP.Contest = {
    DEFAULT_POSITION_MINUTES,
    emptyStats,
    getStats,
    recordShift,
    recordReturn,
    resetStats,
    isContestActive,
    getSuggestedMinutes,
    formatAwayDuration
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Contest;
  }
})(typeof window !== 'undefined' ? window : globalThis);
