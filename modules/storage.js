(function (root) {
  'use strict';

  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  const DEFAULT_VISIBILITY = {
    difficulty: true,
    rating: true,
    contestInfo: true,
    topicTags: true,
    acceptanceRate: true,
    hints: true,
    editorial: true,
    discussion: true,
    similarQuestions: true,
    description: true,
    examples: true,
    constraints: true,
    premiumCompanies: false
  };

  const DEFAULT_FOCUS_CONFIG = {
    enabled: false,
    hideDifficulty: true,
    hideRating: true,
    hideContestInfo: true,
    hideTopicTags: true,
    hideAcceptanceRate: true,
    hideHints: true,
    hideEditorial: true,
    hideDiscussion: true,
    hideSimilarQuestions: true,
    hideExamples: false,
    hideConstraints: false,
    hideNavbarExtras: true,
    hidePremiumCompanies: true
  };

  const DEFAULT_SPOILER_CONFIG = {
    enabled: false,
    difficulty: true,
    rating: true,
    topicTags: true,
    acceptanceRate: true,
    hints: true,
    editorial: true,
    similarQuestions: true
  };

  const DEFAULT_RATING_PREFS = {
    targetRating: 1600,
    minRange: 1400,
    maxRange: 1800,
    comfortableDelta: -150,
    suitableDelta: 100,
    challengingDelta: 300
  };

  const DEFAULT_TIMER_SETTINGS = {
    autoStart: false
  };

  const DEFAULT_GOALS = {
    dailyTarget: 2,
    completedByDate: {},
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null
  };

  const DEFAULT_SHORTCUTS = {
    toggleFocus: 'Alt+Shift+F',
    toggleSpoiler: 'Alt+Shift+S',
    toggleRating: 'Alt+Shift+R',
    openNotes: 'Alt+Shift+N',
    toggleTimer: 'Alt+Shift+T',
    openPopup: 'Alt+Shift+P'
  };

  const DEFAULT_CUSTOM_LABELS = ['Important', 'Interview', 'Tricky', 'Favorite', 'Must Do', 'Edge Cases'];

  const DEFAULT_SETTINGS = {
    visibility: { ...DEFAULT_VISIBILITY },
    focusMode: { ...DEFAULT_FOCUS_CONFIG },
    spoilerMode: { ...DEFAULT_SPOILER_CONFIG },
    ratingPrefs: { ...DEFAULT_RATING_PREFS },
    timerSettings: { ...DEFAULT_TIMER_SETTINGS },
    shortcuts: { ...DEFAULT_SHORTCUTS }
  };

  const STORAGE_KEYS = {
    SETTINGS: 'lcfp_settings',
    NOTES: 'lcfp_notes',
    REVISION: 'lcfp_revision',
    LABELS: 'lcfp_labels',
    CUSTOM_LABELS: 'lcfp_custom_labels',
    TIMERS: 'lcfp_timers',
    GOALS: 'lcfp_goals',
    PROBLEM_META: 'lcfp_problem_meta',
    RATING_CACHE: 'lcfp_rating_cache',
    PERSONAL_COMPANIES: 'lcfp_personal_companies'
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDefaults(defaults, current) {
    if (!current || typeof current !== 'object' || Array.isArray(current)) {
      return deepClone(defaults);
    }
    const result = deepClone(defaults);
    for (const key of Object.keys(defaults)) {
      if (Object.prototype.hasOwnProperty.call(current, key)) {
        const defVal = defaults[key];
        const curVal = current[key];
        if (defVal && typeof defVal === 'object' && !Array.isArray(defVal)) {
          result[key] = mergeDefaults(defVal, curVal);
        } else if (typeof curVal === typeof defVal || defVal === null) {
          result[key] = curVal;
        }
      }
    }
    return result;
  }

  function getStorageArea() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return chrome.storage.local;
    }
    return null;
  }

  function storageGet(keys) {
    const area = getStorageArea();
    if (!area) {
      return Promise.resolve({});
    }
    return new Promise((resolve, reject) => {
      area.get(keys, (items) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(items || {});
      });
    });
  }

  function storageSet(items) {
    const area = getStorageArea();
    if (!area) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      area.set(items, () => {
        if (chrome.runtime && chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve();
      });
    });
  }

  function storageClear() {
    const area = getStorageArea();
    if (!area) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      area.clear(() => {
        if (chrome.runtime && chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve();
      });
    });
  }

  async function getSettings() {
    const res = await storageGet([STORAGE_KEYS.SETTINGS]);
    return mergeDefaults(DEFAULT_SETTINGS, res[STORAGE_KEYS.SETTINGS]);
  }

  async function saveSettings(partialOrFull) {
    const current = await getSettings();
    const updated = mergeDefaults(DEFAULT_SETTINGS, {
      ...current,
      ...partialOrFull,
      visibility: { ...current.visibility, ...(partialOrFull.visibility || {}) },
      focusMode: { ...current.focusMode, ...(partialOrFull.focusMode || {}) },
      spoilerMode: { ...current.spoilerMode, ...(partialOrFull.spoilerMode || {}) },
      ratingPrefs: { ...current.ratingPrefs, ...(partialOrFull.ratingPrefs || {}) },
      timerSettings: { ...current.timerSettings, ...(partialOrFull.timerSettings || {}) },
      shortcuts: { ...current.shortcuts, ...(partialOrFull.shortcuts || {}) }
    });
    await storageSet({ [STORAGE_KEYS.SETTINGS]: updated });
    return updated;
  }

  async function resetSettings() {
    const fresh = deepClone(DEFAULT_SETTINGS);
    await storageSet({ [STORAGE_KEYS.SETTINGS]: fresh });
    return fresh;
  }

  async function getBucket(key, fallback = {}) {
    const res = await storageGet([key]);
    const val = res[key];
    if (val === undefined || val === null) {
      return deepClone(fallback);
    }
    return val;
  }

  async function setBucket(key, value) {
    await storageSet({ [key]: value });
    return value;
  }

  async function deleteAllData() {
    await storageClear();
    await storageSet({
      [STORAGE_KEYS.SETTINGS]: deepClone(DEFAULT_SETTINGS),
      [STORAGE_KEYS.CUSTOM_LABELS]: deepClone(DEFAULT_CUSTOM_LABELS),
      [STORAGE_KEYS.GOALS]: deepClone(DEFAULT_GOALS)
    });
  }

  async function exportAllData() {
    const keys = [
      STORAGE_KEYS.SETTINGS,
      STORAGE_KEYS.NOTES,
      STORAGE_KEYS.REVISION,
      STORAGE_KEYS.LABELS,
      STORAGE_KEYS.CUSTOM_LABELS,
      STORAGE_KEYS.TIMERS,
      STORAGE_KEYS.GOALS,
      STORAGE_KEYS.PROBLEM_META,
      STORAGE_KEYS.PERSONAL_COMPANIES
    ];
    const data = await storageGet(keys);
    return {
      app: 'LeetCode Focus+',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data: {
        settings: mergeDefaults(DEFAULT_SETTINGS, data[STORAGE_KEYS.SETTINGS]),
        notes: data[STORAGE_KEYS.NOTES] || {},
        revision: data[STORAGE_KEYS.REVISION] || {},
        labels: data[STORAGE_KEYS.LABELS] || {},
        customLabels: Array.isArray(data[STORAGE_KEYS.CUSTOM_LABELS])
          ? data[STORAGE_KEYS.CUSTOM_LABELS]
          : deepClone(DEFAULT_CUSTOM_LABELS),
        timers: data[STORAGE_KEYS.TIMERS] || {},
        goals: mergeDefaults(DEFAULT_GOALS, data[STORAGE_KEYS.GOALS]),
        problemMeta: data[STORAGE_KEYS.PROBLEM_META] || {},
        personalCompanies: data[STORAGE_KEYS.PERSONAL_COMPANIES] || {}
      }
    };
  }

  function validateImportPayload(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { valid: false, error: 'Root JSON must be an object.' };
    }
    if (payload.app !== 'LeetCode Focus+' || typeof payload.schemaVersion !== 'number') {
      return { valid: false, error: 'Missing or invalid LeetCode Focus+ export header.' };
    }
    if (!payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
      return { valid: false, error: 'Missing "data" object in import file.' };
    }

    const d = payload.data;
    const objectFields = ['settings', 'notes', 'revision', 'labels', 'timers', 'goals', 'problemMeta'];
    for (const field of objectFields) {
      if (d[field] !== undefined && (typeof d[field] !== 'object' || d[field] === null || Array.isArray(d[field]))) {
        return { valid: false, error: `Invalid "${field}" format: expected an object.` };
      }
    }
    if (d.customLabels !== undefined && (!Array.isArray(d.customLabels) || !d.customLabels.every((x) => typeof x === 'string'))) {
      return { valid: false, error: 'Invalid "customLabels" format: expected an array of strings.' };
    }

    return { valid: true };
  }

  async function importAllData(jsonText) {
    let parsed;
    try {
      parsed = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
    } catch (err) {
      return { ok: false, error: 'Invalid JSON syntax: ' + err.message };
    }

    const check = validateImportPayload(parsed);
    if (!check.valid) {
      return { ok: false, error: check.error };
    }

    const d = parsed.data;
    const toWrite = {
      [STORAGE_KEYS.SETTINGS]: mergeDefaults(DEFAULT_SETTINGS, d.settings),
      [STORAGE_KEYS.NOTES]: d.notes || {},
      [STORAGE_KEYS.REVISION]: d.revision || {},
      [STORAGE_KEYS.LABELS]: d.labels || {},
      [STORAGE_KEYS.CUSTOM_LABELS]: d.customLabels && d.customLabels.length
        ? Array.from(new Set(d.customLabels.map((s) => s.trim()).filter(Boolean)))
        : deepClone(DEFAULT_CUSTOM_LABELS),
      [STORAGE_KEYS.TIMERS]: d.timers || {},
      [STORAGE_KEYS.GOALS]: mergeDefaults(DEFAULT_GOALS, d.goals),
      [STORAGE_KEYS.PROBLEM_META]: d.problemMeta || {},
      [STORAGE_KEYS.PERSONAL_COMPANIES]: d.personalCompanies || {}
    };

    await storageSet(toWrite);
    return { ok: true };
  }

  LCFP.Storage = {
    STORAGE_KEYS,
    DEFAULT_VISIBILITY,
    DEFAULT_FOCUS_CONFIG,
    DEFAULT_SPOILER_CONFIG,
    DEFAULT_RATING_PREFS,
    DEFAULT_TIMER_SETTINGS,
    DEFAULT_GOALS,
    DEFAULT_SHORTCUTS,
    DEFAULT_CUSTOM_LABELS,
    DEFAULT_SETTINGS,
    deepClone,
    mergeDefaults,
    getSettings,
    saveSettings,
    resetSettings,
    getBucket,
    setBucket,
    deleteAllData,
    exportAllData,
    validateImportPayload,
    importAllData
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Storage;
  }
})(typeof window !== 'undefined' ? window : globalThis);
