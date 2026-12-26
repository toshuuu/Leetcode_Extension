(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});
  const PERSONAL_KEY = LCFP.Storage.STORAGE_KEYS.PERSONAL_COMPANIES;
  let dataset;

  function normalizeCompany(name) {
    if (typeof name !== 'string') return '';
    const clean = name.trim().replace(/\s+/g, ' ');
    return /^[\p{L}\p{N} .&'-]{1,60}$/u.test(clean) ? clean.toLowerCase() : '';
  }

  function problemURL(slug) {
    if (
      typeof slug !== 'string' ||
      !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ||
      slug.length > 256 ||
      ['constructor', 'tag', 'all'].includes(slug)
    )
      return null;
    return 'https://leetcode.com/problems/' + slug + '/';
  }

  function buildIndex(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 10000) throw new Error('Invalid reports');
    const problems = new Map();
    const names = new Map();
    const records = [];
    for (const item of rows) {
      const company = normalizeCompany(item?.company);
      const slug = typeof item?.slug === 'string' ? item.slug.trim().toLowerCase() : '';
      const url = problemURL(slug);
      if (
        !company ||
        !url ||
        !['Easy', 'Medium', 'Hard'].includes(item.difficulty) ||
        typeof item.title !== 'string' ||
        !item.title.trim() ||
        item.title.length > 256 ||
        typeof item.date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
        !Number.isFinite(Date.parse(item.date)) ||
        new Date(item.date).toISOString().slice(0, 10) !== item.date
      )
        throw new Error('Invalid report');
      if (!names.has(company)) names.set(company, item.company.trim().replace(/\s+/g, ' '));
      if (!problems.has(slug)) problems.set(slug, new Map());
      const group = problems.get(slug);
      if (group.has(company)) continue;
      const record = {
        slug,
        url,
        company: names.get(company),
        title: item.title,
        difficulty: item.difficulty,
        date: item.date
      };
      group.set(company, record);
      records.push(record);
    }
    return {
      bySlug: (slug) => Array.from(problems.get(String(slug).trim().toLowerCase())?.values() || []),
      search: (query = '', difficulty = '') => {
        const term = query.trim().replace(/\s+/g, ' ').toLowerCase();
        return records.filter(
          (row) => row.company.toLowerCase().includes(term) && (!difficulty || row.difficulty === difficulty)
        );
      }
    };
  }

  function loadCommunityDataset() {
    dataset ??= fetch(chrome.runtime.getURL('data/community-company-tags.json'))
      .then((response) => {
        if (!response.ok) throw new Error('Unavailable');
        return response.json();
      })
      .then(buildIndex)
      .catch((error) => {
        dataset = null;
        throw error;
      });
    return dataset;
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
    normalizeCompany,
    problemURL,
    buildIndex,
    loadCommunityDataset,
    getPersonalTags,
    addPersonalTag,
    removePersonalTag
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.CompanyTags;
  }
})(typeof window !== 'undefined' ? window : globalThis);
