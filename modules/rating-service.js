(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});
  const REMOTE_RATING_URL =
    'https://raw.githubusercontent.com/zerotrac/leetcode_problem_rating/main/data.json';
  const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

  let memoryIndex = null;
  let memoryList = null;

  function formatContestInfo(contestId) {
    if (!contestId || typeof contestId !== 'string') {
      return { contestName: null, contestNumber: null };
    }
    const trimmed = contestId.trim();
    const match = trimmed.match(/^(biweekly|weekly)-contest-(\d+)$/i);
    if (match) {
      const kind = match[1].toLowerCase() === 'biweekly' ? 'Biweekly Contest' : 'Weekly Contest';
      return {
        contestName: `${kind} ${match[2]}`,
        contestNumber: match[2]
      };
    }
    // Generic fallback: title-case words and extract trailing digits
    const numMatch = trimmed.match(/(\d+)/);
    const title = trimmed
      .split(/[-_\s]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    return {
      contestName: title || trimmed,
      contestNumber: numMatch ? numMatch[1] : null
    };
  }

  function normalizeRecord(raw) {
    if (
      !raw ||
      typeof raw.TitleSlug !== 'string' ||
      !/^[a-z0-9-]{1,256}$/i.test(raw.TitleSlug) ||
      raw.TitleSlug.toLowerCase() === 'constructor' ||
      typeof raw.Title !== 'string' ||
      raw.Title.length > 256 ||
      (raw.Rating !== null && (!Number.isFinite(raw.Rating) || raw.Rating <= 0 || raw.Rating > 10000))
    )
      return null;
    const slug = String(raw.TitleSlug).trim().toLowerCase();
    const numericRating =
      typeof raw.Rating === 'number' && Number.isFinite(raw.Rating) ? Math.round(raw.Rating) : null;
    const contest = raw.ContestID_en || raw.ContestSlug;
    const contestId = typeof contest === 'string' && contest.length < 80 ? contest : null;
    const { contestName, contestNumber } = formatContestInfo(contestId);
    const position =
      typeof raw.ProblemIndex === 'string' && raw.ProblemIndex.length <= 8
        ? String(raw.ProblemIndex).trim().toUpperCase()
        : null;

    return {
      id: Number.isSafeInteger(raw.ID) ? raw.ID : null,
      title: raw.Title || slug,
      slug,
      rating: numericRating,
      contestId,
      contestName,
      contestNumber,
      position,
      difficulty: ['Easy', 'Medium', 'Hard'].includes(raw.Difficulty) ? raw.Difficulty : null,
      topicTags: Array.isArray(raw.TopicTags)
        ? raw.TopicTags.filter((t) => typeof t === 'string' && t.length <= 64 && t.trim()).slice(0, 30)
        : []
    };
  }

  function buildIndex(records) {
    const map = Object.create(null);
    const list = [];
    for (const item of records) {
      const norm = normalizeRecord(item);
      if (norm) {
        map[norm.slug] = norm;
        list.push(norm);
      }
    }
    memoryIndex = map;
    memoryList = list;
    return { map, list };
  }

  async function loadBundledFallback() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
      const url = chrome.runtime.getURL('data/problem-ratings.json');
      const resp = await fetch(url);
      if (resp.ok) {
        const json = await resp.json();
        return Array.isArray(json) ? json : [];
      }
    }
    return [];
  }

  let loading;
  function ensureLoaded(forceRefresh = false) {
    if (loading) return loading;
    if (memoryIndex && !forceRefresh) return Promise.resolve(memoryIndex);
    loading = load(forceRefresh).finally(() => {
      loading = null;
    });
    return loading;
  }

  async function load(forceRefresh) {
    const storage = LCFP.Storage;
    const key = storage.STORAGE_KEYS.RATING_CACHE;
    const cached = await storage.getBucket(key, null);
    const existing = Array.isArray(cached?.records) ? cached.records : [];
    const bundled = await loadBundledFallback().catch(() => []);
    const local = new Map(bundled.map((x) => [x.TitleSlug, x]));
    const merge = (records) => [
      ...new Map(
        [...bundled, ...records]
          .filter((x) => normalizeRecord(x))
          .map((x) => {
            const extra = local.get(x.TitleSlug);
            return [
              x.TitleSlug,
              {
                ...x,
                Difficulty: x.Difficulty || extra?.Difficulty,
                TopicTags: x.TopicTags?.length ? x.TopicTags : extra?.TopicTags
              }
            ];
          })
      ).values()
    ];
    buildIndex(merge(existing));
    if (!forceRefresh && existing.length && Date.now() - cached.updatedAt < CACHE_TTL_MS) return memoryIndex;
    const refresh = async () => {
      const response = await chrome.runtime.sendMessage({ type: 'LCFP_FETCH_RATINGS' });
      if (!response?.ok) throw new Error('Ratings unavailable');
      buildIndex(merge(response.records));
      return memoryIndex;
    };
    // A network failure must never block local tools or discard the last good index.
    if (forceRefresh) return refresh();
    refresh().catch(() => undefined);
    return memoryIndex;
  }

  function invalidate() {
    memoryIndex = null;
    memoryList = null;
  }

  async function getProblemRating(slug) {
    if (!slug) return null;
    const index = await ensureLoaded(false);
    return index[String(slug).toLowerCase()] || null;
  }

  async function getAllProblems() {
    await ensureLoaded(false);
    return memoryList || [];
  }

  async function getCacheInfo() {
    const Storage = LCFP.Storage;
    if (!Storage) return { count: 0, updatedAt: null, source: 'none' };
    const cached = await Storage.getBucket(Storage.STORAGE_KEYS.RATING_CACHE, null);
    if (!cached) return { count: 0, updatedAt: null, source: 'none' };
    return {
      count: Array.isArray(cached.records) ? cached.records.length : 0,
      updatedAt: cached.updatedAt || null,
      source: cached.source || 'unknown'
    };
  }

  function classifyRating(rating, ratingPrefs) {
    if (typeof rating !== 'number' || !Number.isFinite(rating)) {
      return null;
    }
    const prefs =
      ratingPrefs ||
      (LCFP.Storage
        ? LCFP.Storage.DEFAULT_RATING_PREFS
        : {
            targetRating: 1600,
            comfortableDelta: -150,
            suitableDelta: 100,
            challengingDelta: 300
          });
    const target = Number(prefs.targetRating) || 1600;
    const diff = rating - target;

    if (diff <= (prefs.comfortableDelta ?? -150)) {
      return { key: 'comfortable', label: 'Comfortable' };
    }
    if (diff <= (prefs.suitableDelta ?? 100)) {
      return { key: 'suitable', label: 'Suitable' };
    }
    if (diff <= (prefs.challengingDelta ?? 300)) {
      return { key: 'challenging', label: 'Challenging' };
    }
    return { key: 'far-above', label: 'Above target' };
  }

  LCFP.RatingService = {
    REMOTE_RATING_URL,
    formatContestInfo,
    normalizeRecord,
    ensureLoaded,
    invalidate,
    getProblemRating,
    getAllProblems,
    getCacheInfo,
    classifyRating
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.RatingService;
  }
})(typeof window !== 'undefined' ? window : globalThis);
