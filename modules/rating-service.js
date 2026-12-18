(function (root) {
  'use strict';

  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});
  const REMOTE_RATING_URL = 'https://raw.githubusercontent.com/zerotrac/leetcode_problem_rating/main/data.json';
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
    if (!raw || !raw.TitleSlug) return null;
    const slug = String(raw.TitleSlug).trim().toLowerCase();
    const numericRating = typeof raw.Rating === 'number' && Number.isFinite(raw.Rating)
      ? Math.round(raw.Rating)
      : null;
    const contestId = raw.ContestID_en || raw.ContestSlug || null;
    const { contestName, contestNumber } = formatContestInfo(contestId);
    const position = raw.ProblemIndex ? String(raw.ProblemIndex).trim().toUpperCase() : null;

    return {
      id: raw.ID || null,
      title: raw.Title || slug,
      slug,
      rating: numericRating,
      contestId,
      contestName,
      contestNumber,
      position,
      difficulty: raw.Difficulty || null,
      topicTags: Array.isArray(raw.TopicTags) ? raw.TopicTags : []
    };
  }

  function buildIndex(records) {
    const map = {};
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

  async function fetchRemoteDataset() {
    const resp = await fetch(REMOTE_RATING_URL, { cache: 'no-cache' });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const json = await resp.json();
    if (!Array.isArray(json)) {
      throw new Error('Unexpected remote rating payload');
    }
    return json;
  }

  async function requestRemoteViaBackground() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      return new Promise((resolve) => {
        try {
          chrome.runtime.sendMessage({ type: 'LCFP_FETCH_RATINGS' }, (response) => {
            if (chrome.runtime.lastError || !response || !response.ok) {
              resolve(null);
              return;
            }
            resolve(response.records || null);
          });
        } catch (_) {
          resolve(null);
        }
      });
    }
    return null;
  }

  async function ensureLoaded(forceRefresh = false) {
    if (memoryIndex && !forceRefresh) {
      return memoryIndex;
    }

    const Storage = LCFP.Storage;
    const cacheKey = Storage ? Storage.STORAGE_KEYS.RATING_CACHE : 'lcfp_rating_cache';
    let cached = Storage ? await Storage.getBucket(cacheKey, null) : null;

    const now = Date.now();
    const isFresh = cached && cached.updatedAt && (now - cached.updatedAt < CACHE_TTL_MS) && Array.isArray(cached.records) && cached.records.length > 0;

    if (isFresh && !forceRefresh) {
      buildIndex(cached.records);
      return memoryIndex;
    }

    // Try remote refresh (via background service worker if in content/popup, or directly)
    let records = null;
    try {
      const viaBg = await requestRemoteViaBackground();
      if (Array.isArray(viaBg) && viaBg.length > 0) {
        records = viaBg;
      } else if (typeof window === 'undefined') {
        records = await fetchRemoteDataset();
      }
    } catch (_) {
      records = null;
    }

    if (records && records.length > 0) {
      // Merge with bundled fallback tags/difficulty if missing in remote dataset
      const bundled = await loadBundledFallback().catch(() => []);
      const bundledBySlug = {};
      for (const b of bundled) {
        if (b && b.TitleSlug) bundledBySlug[String(b.TitleSlug).toLowerCase()] = b;
      }
      const compactRecords = records.map((r) => {
        const slug = r.TitleSlug ? String(r.TitleSlug).toLowerCase() : '';
        const extra = bundledBySlug[slug];
        return {
          ID: r.ID,
          Title: r.Title,
          TitleSlug: slug,
          Rating: r.Rating,
          ContestID_en: r.ContestID_en || r.ContestSlug || null,
          ProblemIndex: r.ProblemIndex || null,
          Difficulty: r.Difficulty || (extra ? extra.Difficulty : null),
          TopicTags: Array.isArray(r.TopicTags) ? r.TopicTags : (extra && Array.isArray(extra.TopicTags) ? extra.TopicTags : [])
        };
      });

      if (Storage) {
        await Storage.setBucket(cacheKey, {
          updatedAt: now,
          source: 'zerotrac',
          records: compactRecords
        });
      }
      buildIndex(compactRecords);
      return memoryIndex;
    }

    // Use stale cache if available
    if (cached && Array.isArray(cached.records) && cached.records.length > 0) {
      buildIndex(cached.records);
      return memoryIndex;
    }

    // Final fallback: bundled dataset
    const bundled = await loadBundledFallback().catch(() => []);
    if (Storage && bundled.length > 0) {
      await Storage.setBucket(cacheKey, {
        updatedAt: now - CACHE_TTL_MS + 60 * 60 * 1000, // retry remote in 1h
        source: 'bundled',
        records: bundled
      });
    }
    buildIndex(bundled);
    return memoryIndex;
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
    const prefs = ratingPrefs || (LCFP.Storage ? LCFP.Storage.DEFAULT_RATING_PREFS : {
      targetRating: 1600,
      comfortableDelta: -150,
      suitableDelta: 100,
      challengingDelta: 300
    });
    const target = Number(prefs.targetRating) || 1600;
    const diff = rating - target;

    if (diff <= (Number(prefs.comfortableDelta) || -150)) {
      return { key: 'comfortable', label: 'Comfortable' };
    }
    if (diff <= (Number(prefs.suitableDelta) || 100)) {
      return { key: 'suitable', label: 'Suitable' };
    }
    if (diff <= (Number(prefs.challengingDelta) || 300)) {
      return { key: 'challenging', label: 'Challenging' };
    }
    return { key: 'far-above', label: 'Far above current level' };
  }

  LCFP.RatingService = {
    REMOTE_RATING_URL,
    formatContestInfo,
    normalizeRecord,
    ensureLoaded,
    fetchRemoteDataset,
    getProblemRating,
    getAllProblems,
    getCacheInfo,
    classifyRating
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.RatingService;
  }
})(typeof window !== 'undefined' ? window : globalThis);
