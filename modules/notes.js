(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  async function getNote(slug) {
    if (!slug || !LCFP.Storage) return null;
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.NOTES, {});
    return all[slug] || null;
  }

  async function saveNote(slug, content, title) {
    if (!slug || !LCFP.Storage) return null;
    if (typeof window !== 'undefined' && window.document) {
      const result = await chrome.runtime.sendMessage({
        type: 'LCFP_SAVE_NOTE',
        slug,
        content,
        title: title || slug
      });
      if (!result?.ok) throw new Error('Note not saved');
      return result.note;
    }
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.NOTES, {});
    const trimmed = String(content || '');
    if (!trimmed.trim()) {
      delete all[slug];
      await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.NOTES, all);
      return null;
    }
    const entry = {
      content: trimmed,
      title: title || (all[slug] && all[slug].title) || slug,
      updatedAt: new Date().toISOString()
    };
    all[slug] = entry;
    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.NOTES, all);
    return entry;
  }

  function deleteNote(slug) {
    return saveNote(slug, '', slug);
  }

  async function getAllNotes() {
    if (!LCFP.Storage) return {};
    return LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.NOTES, {});
  }

  function formatLastEdited(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  LCFP.Notes = {
    getNote,
    saveNote,
    deleteNote,
    getAllNotes,
    formatLastEdited
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Notes;
  }
})(typeof window !== 'undefined' ? window : globalThis);
