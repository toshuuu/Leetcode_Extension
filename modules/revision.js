(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  const STATUS_OPTIONS = [
    { value: 'not_attempted', label: 'Not attempted' },
    { value: 'solved_confidently', label: 'Solved confidently' },
    { value: 'needed_help', label: 'Needed help' },
    { value: 'revisit', label: 'Revisit' },
    { value: 'could_not_solve', label: 'Could not solve' }
  ];

  const VALID_VALUES = new Set(STATUS_OPTIONS.map((o) => o.value));

  function getStatusLabel(value) {
    const found = STATUS_OPTIONS.find((o) => o.value === value);
    return found ? found.label : 'Not attempted';
  }

  async function getStatus(slug) {
    if (!slug || !LCFP.Storage) return { status: 'not_attempted', title: slug || '', updatedAt: null };
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.REVISION, {});
    return all[slug] || { status: 'not_attempted', title: slug, updatedAt: null };
  }

  async function setStatus(slug, status, meta = {}) {
    if (!slug || !LCFP.Storage) return null;
    const normalized = VALID_VALUES.has(status) ? status : 'not_attempted';
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.REVISION, {});

    if (normalized === 'not_attempted') {
      delete all[slug];
      await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.REVISION, all);
      return { status: 'not_attempted', title: meta.title || slug, updatedAt: null };
    }

    const entry = {
      status: normalized,
      title: meta.title || (all[slug] && all[slug].title) || slug,
      difficulty: meta.difficulty || (all[slug] && all[slug].difficulty) || null,
      rating: typeof meta.rating === 'number' ? meta.rating : all[slug] ? all[slug].rating : null,
      updatedAt: new Date().toISOString()
    };
    all[slug] = entry;
    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.REVISION, all);
    return entry;
  }

  async function getAllRevisions() {
    if (!LCFP.Storage) return {};
    return LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.REVISION, {});
  }

  async function getReviewQueue() {
    const all = await getAllRevisions();
    return Object.entries(all)
      .filter(([, entry]) => entry && (entry.status === 'revisit' || entry.status === 'needed_help'))
      .map(([slug, entry]) => ({
        slug,
        title: entry.title || slug,
        status: entry.status,
        difficulty: entry.difficulty || null,
        rating: typeof entry.rating === 'number' ? entry.rating : null,
        updatedAt: entry.updatedAt || null,
        url: `https://leetcode.com/problems/${slug}/`
      }))
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  LCFP.Revision = {
    STATUS_OPTIONS,
    getStatusLabel,
    getStatus,
    setStatus,
    getAllRevisions,
    getReviewQueue
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Revision;
  }
})(typeof window !== 'undefined' ? window : globalThis);
