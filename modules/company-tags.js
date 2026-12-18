(function (root) {
  'use strict';

  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});
  const PERSONAL_KEY = 'lcfp_personal_companies';

  let cachedDataset = null;

  async function loadCommunityDataset() {
    if (cachedDataset) return cachedDataset;
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
      try {
        const url = chrome.runtime.getURL('data/community-company-tags.json');
        const resp = await fetch(url);
        if (resp.ok) {
          const json = await resp.json();
          if (json && typeof json === 'object' && json.problems) {
            cachedDataset = json;
            return cachedDataset;
          }
        }
      } catch (_) {
        // fallback below
      }
    }
    cachedDataset = {
      source: 'LeetCode Focus+ Community Dataset (CC0)',
      license: 'CC0-1.0',
      lastUpdated: '2026-12-01',
      disclaimer: 'Unofficial community-reported tags. Not affiliated with or sourced from LeetCode Premium.',
      problems: {}
    };
    return cachedDataset;
  }

  async function getCommunityTags(slug) {
    const dataset = await loadCommunityDataset();
    const cleanSlug = slug ? String(slug).toLowerCase() : '';
    const list = (cleanSlug && dataset.problems && Array.isArray(dataset.problems[cleanSlug]))
      ? dataset.problems[cleanSlug]
      : [];
    return {
      companies: list,
      source: dataset.source || 'Community Dataset',
      license: dataset.license || 'CC0-1.0',
      lastUpdated: dataset.lastUpdated || 'Unknown',
      disclaimer: dataset.disclaimer || 'Unofficial community-reported tags.'
    };
  }

  async function getPersonalTags(slug) {
    if (!slug || !LCFP.Storage) return [];
    const all = await LCFP.Storage.getBucket(PERSONAL_KEY, {});
    const arr = all[String(slug).toLowerCase()];
    return Array.isArray(arr) ? arr : [];
  }

  async function addPersonalTag(slug, companyName) {
    if (!slug || !LCFP.Storage) return { ok: false, error: 'Invalid problem.' };
    const clean = String(companyName || '').trim();
    if (!clean) return { ok: false, error: 'Company name cannot be empty.' };
    if (clean.length > 32) return { ok: false, error: 'Company name must be 32 characters or fewer.' };

    const cleanSlug = String(slug).toLowerCase();
    const all = await LCFP.Storage.getBucket(PERSONAL_KEY, {});
    const existing = Array.isArray(all[cleanSlug]) ? all[cleanSlug] : [];
    if (existing.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      return { ok: false, error: 'Company tag already added.' };
    }

    const next = [...existing, clean];
    all[cleanSlug] = next;
    await LCFP.Storage.setBucket(PERSONAL_KEY, all);
    return { ok: true, tags: next };
  }

  async function removePersonalTag(slug, companyName) {
    if (!slug || !LCFP.Storage) return [];
    const cleanSlug = String(slug).toLowerCase();
    const all = await LCFP.Storage.getBucket(PERSONAL_KEY, {});
    const existing = Array.isArray(all[cleanSlug]) ? all[cleanSlug] : [];
    const next = existing.filter((c) => c !== companyName);
    if (next.length === 0) {
      delete all[cleanSlug];
    } else {
      all[cleanSlug] = next;
    }
    await LCFP.Storage.setBucket(PERSONAL_KEY, all);
    return next;
  }

  LCFP.CompanyTags = {
    PERSONAL_KEY,
    getCommunityTags,
    getPersonalTags,
    addPersonalTag,
    removePersonalTag
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.CompanyTags;
  }
})(typeof window !== 'undefined' ? window : globalThis);
