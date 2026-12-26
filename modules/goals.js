(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function getLocalDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getPreviousDateKey(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - 1);
    return getLocalDateKey(dt);
  }

  function computeStreaks(completedByDate, dailyTarget, todayKey = getLocalDateKey()) {
    const target = Math.max(1, Number(dailyTarget) || 1);
    const activeDates = Object.keys(completedByDate || {})
      .filter((k) => Array.isArray(completedByDate[k]) && completedByDate[k].length >= target)
      .sort();

    if (activeDates.length === 0) {
      return { currentStreak: 0, longestStreak: 0 };
    }

    // Longest streak across all history
    let longestStreak = 0;
    let run = 0;
    let prev = null;
    for (const dateKey of activeDates) {
      if (prev && getPreviousDateKey(dateKey) === prev) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > longestStreak) longestStreak = run;
      prev = dateKey;
    }

    // Current streak: must end today or yesterday
    const activeSet = new Set(activeDates);
    let currentStreak = 0;
    let cursor = activeSet.has(todayKey) ? todayKey : getPreviousDateKey(todayKey);
    while (activeSet.has(cursor)) {
      currentStreak += 1;
      cursor = getPreviousDateKey(cursor);
    }

    return { currentStreak, longestStreak };
  }

  async function getGoalsState() {
    if (!LCFP.Storage) {
      return {
        dailyTarget: 2,
        completedToday: [],
        completedTodayCount: 0,
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDate: null
      };
    }
    const raw = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.GOALS, LCFP.Storage.DEFAULT_GOALS);
    const todayKey = getLocalDateKey();
    const completedByDate = raw.completedByDate || {};
    const completedToday = Array.isArray(completedByDate[todayKey]) ? completedByDate[todayKey] : [];
    const { currentStreak, longestStreak } = computeStreaks(completedByDate, raw.dailyTarget, todayKey);

    return {
      dailyTarget: Math.max(1, Number(raw.dailyTarget) || 1),
      completedByDate,
      completedToday,
      completedTodayCount: completedToday.length,
      currentStreak,
      longestStreak: Math.max(longestStreak, Number(raw.longestStreak) || 0),
      lastActiveDate: raw.lastActiveDate || null
    };
  }

  async function setDailyTarget(target) {
    const cleanTarget = Math.max(1, Math.min(50, parseInt(target, 10) || 1));
    const raw = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.GOALS, LCFP.Storage.DEFAULT_GOALS);
    raw.dailyTarget = cleanTarget;
    const { currentStreak, longestStreak } = computeStreaks(raw.completedByDate || {}, cleanTarget);
    raw.currentStreak = currentStreak;
    raw.longestStreak = Math.max(longestStreak, Number(raw.longestStreak) || 0);
    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.GOALS, raw);
    return getGoalsState();
  }

  async function recordProblemCompletion(slug) {
    if (!slug || !LCFP.Storage) return getGoalsState();
    const cleanSlug = String(slug).toLowerCase();
    const raw = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.GOALS, LCFP.Storage.DEFAULT_GOALS);
    const todayKey = getLocalDateKey();

    if (!raw.completedByDate || typeof raw.completedByDate !== 'object') {
      raw.completedByDate = {};
    }
    const list = Array.isArray(raw.completedByDate[todayKey]) ? raw.completedByDate[todayKey] : [];

    // Count each problem only once per day
    if (!list.includes(cleanSlug)) {
      list.push(cleanSlug);
      raw.completedByDate[todayKey] = list;
      raw.lastActiveDate = todayKey;
    }

    const { currentStreak, longestStreak } = computeStreaks(raw.completedByDate, raw.dailyTarget, todayKey);
    raw.currentStreak = currentStreak;
    raw.longestStreak = Math.max(longestStreak, Number(raw.longestStreak) || 0);

    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.GOALS, raw);
    return getGoalsState();
  }

  LCFP.Goals = {
    getLocalDateKey,
    computeStreaks,
    getGoalsState,
    setDailyTarget,
    recordProblemCompletion
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Goals;
  }
})(typeof window !== 'undefined' ? window : globalThis);
