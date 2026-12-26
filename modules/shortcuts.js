(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function isEditableTarget(target) {
    if (!target || target.nodeType !== 1) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.closest('.monaco-editor, #editor, [contenteditable="true"], [role="textbox"]')) {
      return true;
    }
    return false;
  }

  function eventToCombo(e) {
    if (!e || !e.key) return '';
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return '';
    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    if (e.metaKey) parts.push('Meta');
    parts.push(key);
    return parts.join('+');
  }

  function normalizeCombo(combo) {
    if (!combo || typeof combo !== 'string') return '';
    const parts = combo
      .split('+')
      .map((p) => p.trim())
      .filter(Boolean);
    const mods = [];
    let main = '';
    for (const p of parts) {
      const lower = p.toLowerCase();
      if (lower === 'ctrl' || lower === 'control') mods.push('Ctrl');
      else if (lower === 'alt' || lower === 'option') mods.push('Alt');
      else if (lower === 'shift') mods.push('Shift');
      else if (lower === 'meta' || lower === 'cmd' || lower === 'command') mods.push('Meta');
      else main = p.length === 1 ? p.toUpperCase() : p;
    }
    if (!main) return '';
    const order = ['Ctrl', 'Alt', 'Shift', 'Meta'];
    const sortedMods = order.filter((m) => mods.includes(m));
    return [...sortedMods, main].join('+');
  }

  function createShortcutListener(getShortcuts, handlers) {
    function onKeyDown(e) {
      if (!e.isTrusted || e.repeat || e.isComposing || isEditableTarget(e.target)) return;
      const combo = eventToCombo(e);
      if (!combo) return;

      const map = getShortcuts ? getShortcuts() : {};
      for (const [action, configured] of Object.entries(map || {})) {
        if (configured && normalizeCombo(configured) === combo) {
          e.preventDefault();
          e.stopPropagation();
          if (handlers && typeof handlers[action] === 'function') {
            handlers[action]();
          }
          return;
        }
      }
    }

    document.addEventListener('keydown', onKeyDown, true);
    return {
      destroy() {
        document.removeEventListener('keydown', onKeyDown, true);
      }
    };
  }

  LCFP.Shortcuts = {
    isEditableTarget,
    eventToCombo,
    normalizeCombo,
    createShortcutListener
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Shortcuts;
  }
})(typeof window !== 'undefined' ? window : globalThis);
