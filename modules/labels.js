(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});
  const BUILTIN_LABELS = ['Important', 'Interview', 'Tricky', 'Favorite', 'Must Do', 'Edge Cases'];

  async function getAvailableLabels() {
    if (!LCFP.Storage) return [...BUILTIN_LABELS];
    const saved = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.CUSTOM_LABELS, BUILTIN_LABELS);
    const list = Array.isArray(saved) ? saved : BUILTIN_LABELS;
    const merged = Array.from(
      new Set([...BUILTIN_LABELS, ...list.map((s) => String(s).trim()).filter(Boolean)])
    );
    return merged;
  }

  async function createCustomLabel(name) {
    const clean = String(name || '').trim();
    if (!clean) return { ok: false, error: 'Label name cannot be empty.' };
    if (clean.length > 24) return { ok: false, error: 'Label name must be 24 characters or fewer.' };

    const available = await getAvailableLabels();
    if (available.some((l) => l.toLowerCase() === clean.toLowerCase())) {
      return { ok: false, error: 'Label already exists.' };
    }

    const next = [...available, clean];
    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.CUSTOM_LABELS, next);
    return { ok: true, labels: next, created: clean };
  }

  async function deleteCustomLabel(name) {
    const clean = String(name || '').trim();
    if (BUILTIN_LABELS.includes(clean)) {
      return { ok: false, error: 'Built-in labels cannot be deleted.' };
    }
    const available = await getAvailableLabels();
    const next = available.filter((l) => l !== clean);
    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.CUSTOM_LABELS, next);

    // Remove this label from all problems
    const allProblemLabels = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.LABELS, {});
    let changed = false;
    for (const slug of Object.keys(allProblemLabels)) {
      const entry = allProblemLabels[slug];
      if (entry && Array.isArray(entry.labels) && entry.labels.includes(clean)) {
        entry.labels = entry.labels.filter((l) => l !== clean);
        if (entry.labels.length === 0) {
          delete allProblemLabels[slug];
        }
        changed = true;
      }
    }
    if (changed) {
      await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.LABELS, allProblemLabels);
    }
    return { ok: true, labels: next };
  }

  async function getProblemLabels(slug) {
    if (!slug || !LCFP.Storage) return [];
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.LABELS, {});
    const entry = all[slug];
    return entry && Array.isArray(entry.labels) ? entry.labels : [];
  }

  async function toggleProblemLabel(slug, label, meta = {}) {
    if (!slug || !label || !LCFP.Storage) return [];
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.LABELS, {});
    const existing = all[slug] || {
      title: meta.title || slug,
      difficulty: meta.difficulty || null,
      rating: typeof meta.rating === 'number' ? meta.rating : null,
      labels: [],
      updatedAt: null
    };

    const has = existing.labels.includes(label);
    const nextLabels = has ? existing.labels.filter((l) => l !== label) : [...existing.labels, label];

    if (nextLabels.length === 0) {
      delete all[slug];
    } else {
      all[slug] = {
        title: meta.title || existing.title || slug,
        difficulty: meta.difficulty || existing.difficulty || null,
        rating: typeof meta.rating === 'number' ? meta.rating : existing.rating,
        labels: nextLabels,
        updatedAt: new Date().toISOString()
      };
    }

    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.LABELS, all);
    return nextLabels;
  }

  async function getAllLabelledProblems(filterLabel = 'ALL') {
    if (!LCFP.Storage) return [];
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.LABELS, {});
    return Object.entries(all)
      .filter(([, entry]) => {
        if (!entry || !Array.isArray(entry.labels) || entry.labels.length === 0) return false;
        if (!filterLabel || filterLabel === 'ALL') return true;
        return entry.labels.includes(filterLabel);
      })
      .map(([slug, entry]) => ({
        slug,
        title: entry.title || slug,
        difficulty: entry.difficulty || null,
        rating: typeof entry.rating === 'number' ? entry.rating : null,
        labels: entry.labels,
        updatedAt: entry.updatedAt || null,
        url: `https://leetcode.com/problems/${slug}/`
      }))
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  LCFP.Labels = {
    BUILTIN_LABELS,
    getAvailableLabels,
    createCustomLabel,
    deleteCustomLabel,
    getProblemLabels,
    toggleProblemLabel,
    getAllLabelledProblems
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Labels;
  }
})(typeof window !== 'undefined' ? window : globalThis);
