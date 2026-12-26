(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function detectTheme() {
    const html = document.documentElement;
    if (html.classList.contains('dark') || html.getAttribute('data-theme') === 'dark') {
      return 'dark';
    }
    const bg = window.getComputedStyle(document.body).backgroundColor;
    const match = bg && bg.match(/\d+/g);
    if (match && match.length >= 3) {
      const lum = (0.299 * Number(match[0]) + 0.587 * Number(match[1]) + 0.114 * Number(match[2])) / 255;
      return lum < 0.5 ? 'dark' : 'light';
    }
    return 'light';
  }

  function extractDomProblemMetadata(slug) {
    let title = '';
    const titleCandidates = [
      document.querySelector('[data-cy="question-title"]'),
      document.querySelector('div.text-title-large a'),
      document.querySelector('div.text-title-large'),
      document.querySelector(`a[href="/problems/${slug}/"]`),
      document.querySelector(`a[href^="/problems/${slug}/description"]`)
    ];

    for (const el of titleCandidates) {
      if (!el) continue;
      const txt = (el.textContent || '').trim();
      if (txt && !/^\d+$/.test(txt) && txt.length > 2) {
        title = txt;
        break;
      }
    }
    if (!title && document.title) {
      title = document.title.replace(/\s*-\s*LeetCode.*$/i, '').trim();
    }

    let difficulty = null;
    const diffCandidates = document.querySelectorAll(
      '[diff], [data-difficulty], div.text-difficulty-easy, div.text-difficulty-medium, div.text-difficulty-hard, span.text-difficulty-easy, span.text-difficulty-medium, span.text-difficulty-hard'
    );
    for (const el of diffCandidates) {
      if (el.closest('#lcfp-info-bar')) continue;
      const t = (el.textContent || '').trim();
      if (t === 'Easy' || t === 'Medium' || t === 'Hard') {
        difficulty = t;
        break;
      }
    }
    if (!difficulty) {
      const leaves = document.querySelectorAll('div, span');
      for (const el of leaves) {
        if (el.closest('#lcfp-info-bar') || el.children.length > 0) continue;
        const t = (el.textContent || '').trim();
        if (t === 'Easy' || t === 'Medium' || t === 'Hard') {
          difficulty = t;
          break;
        }
      }
    }

    const topicTags = [];
    document.querySelectorAll('a[href^="/tag/"]').forEach((a) => {
      const t = (a.textContent || '').trim();
      if (t && !topicTags.includes(t)) topicTags.push(t);
    });

    return {
      title: (title || slug).slice(0, 256),
      difficulty,
      topicTags: topicTags.filter((t) => t.length <= 128).slice(0, 32)
    };
  }

  function findLeetCodeCapsuleRow() {
    const candidates = document.querySelectorAll('div, span, button');
    for (const el of candidates) {
      if (el.closest('#lcfp-info-bar') || el.closest('[data-track-load="description_content"]')) continue;
      if (el.children.length > 2) continue;
      const txt = (el.textContent || '').trim();
      if (txt === 'Topics' || txt === 'Hint' || txt === 'Companies') {
        const pill = el.closest('[class*="rounded-full"]') || el;
        const row = pill.parentElement;
        if (row && row.children.length >= 2) {
          return row;
        }
      }
    }
    return null;
  }

  function findInsertionAnchor() {
    const capsuleRow = findLeetCodeCapsuleRow();
    if (capsuleRow) {
      return { parent: capsuleRow, before: null, inlineRow: true };
    }

    const desc = document.querySelector('[data-track-load="description_content"]');
    if (desc && desc.parentElement) {
      return { parent: desc.parentElement, before: desc, inlineRow: false };
    }
    return null;
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  let lastBar, lastKey;
  function renderInfoBar(state, handlers) {
    const { slug, ratingInfo, settings, timerDisplay, timerRunning, contestStats } = state;

    const theme = detectTheme();
    let bar = document.getElementById('lcfp-info-bar');

    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'lcfp-info-bar';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'LeetCode Focus+ Problem Information');
    }

    const contestActive = Boolean(LCFP.Contest && LCFP.Contest.isContestActive(settings));
    const key = JSON.stringify([slug, theme, ratingInfo, settings, timerRunning, contestActive, contestStats]);
    if (bar === lastBar && key === lastKey && !bar.classList.contains('lcfp-floating-fallback')) {
      updateTimerPill(timerDisplay, timerRunning);
      return bar;
    }
    lastBar = bar;
    lastKey = key;
    bar.setAttribute('data-theme', theme);
    bar.textContent = '';

    // Left cluster: Rating + Range + Contest + Difficulty
    const left = createEl('div', 'lcfp-bar-cluster');

    // Rating chip
    const ratingWrap = createEl('div', 'lcfp-chip lcfp-chip-rating');
    ratingWrap.setAttribute('data-lcfp-part', 'rating');
    if (ratingInfo && typeof ratingInfo.rating === 'number') {
      ratingWrap.appendChild(createEl('span', 'lcfp-chip-label', 'Rating'));
      ratingWrap.appendChild(createEl('span', 'lcfp-chip-value', String(ratingInfo.rating)));

      if (LCFP.RatingService && settings && settings.ratingPrefs) {
        const cls = LCFP.RatingService.classifyRating(ratingInfo.rating, settings.ratingPrefs);
        if (cls) {
          const badge = createEl('span', `lcfp-range-badge lcfp-range-${cls.key}`, cls.label);
          ratingWrap.appendChild(badge);
        }
      }
    } else {
      ratingWrap.classList.add('lcfp-chip-muted');
      ratingWrap.appendChild(createEl('span', 'lcfp-chip-value', 'Rating unavailable'));
    }
    left.appendChild(ratingWrap);

    // Contest info chip
    const contestWrap = createEl('div', 'lcfp-chip lcfp-chip-contest');
    contestWrap.setAttribute('data-lcfp-part', 'contestInfo');
    if (ratingInfo && (ratingInfo.contestName || ratingInfo.position)) {
      const parts = [];
      if (ratingInfo.contestName) parts.push(ratingInfo.contestName);
      if (
        ratingInfo.contestNumber &&
        (!ratingInfo.contestName || !ratingInfo.contestName.includes(ratingInfo.contestNumber))
      ) {
        parts.push(`#${ratingInfo.contestNumber}`);
      }
      if (ratingInfo.position) parts.push(ratingInfo.position);
      contestWrap.appendChild(createEl('span', 'lcfp-chip-value', parts.join(' • ')));
    } else {
      contestWrap.classList.add('lcfp-chip-muted');
      contestWrap.appendChild(createEl('span', 'lcfp-chip-value', 'Non-contest problem'));
    }
    left.appendChild(contestWrap);

    if (contestActive || (contestStats && contestStats.shifts > 0)) {
      const shifts = contestStats ? contestStats.shifts : 0;
      const shiftChip = createEl(
        'div',
        `lcfp-chip lcfp-chip-shifts ${shifts > 0 ? 'has-shifts' : ''}`
      );
      shiftChip.setAttribute('data-lcfp-part', 'shifts');
      shiftChip.title =
        contestStats && contestStats.awayMs > 0
          ? `Tab/window shifts: ${shifts} (Away ${LCFP.Contest.formatAwayDuration(contestStats.awayMs)})`
          : 'Tab/window shifts on this question';
      shiftChip.appendChild(createEl('span', 'lcfp-chip-label', 'Shifts'));
      shiftChip.appendChild(createEl('span', 'lcfp-chip-value', String(shifts)));
      left.appendChild(shiftChip);
    }

    bar.appendChild(left);

    // Right cluster: Focus indicator/toggle, Spoiler toggle, Timer pill
    const right = createEl('div', 'lcfp-bar-actions');

    const focusActive = Boolean(settings && settings.focusMode && settings.focusMode.enabled);
    const focusBtn = createEl(
      'button',
      `lcfp-pill-btn ${focusActive ? 'is-active-focus' : ''}`,
      focusActive ? '● Focus On' : 'Focus'
    );
    focusBtn.type = 'button';
    focusBtn.title = 'Toggle Focus Mode';
    focusBtn.addEventListener(
      'click',
      (e) => e.isTrusted && handlers && handlers.onToggleFocus && handlers.onToggleFocus()
    );
    right.appendChild(focusBtn);

    const spoilerActive = Boolean(settings && settings.spoilerMode && settings.spoilerMode.enabled);
    const spoilerBtn = createEl(
      'button',
      `lcfp-pill-btn ${spoilerActive ? 'is-active-spoiler' : ''}`,
      spoilerActive ? 'Spoiler On' : 'Spoiler'
    );
    spoilerBtn.type = 'button';
    spoilerBtn.title = 'Toggle Spoiler Mode';
    spoilerBtn.addEventListener(
      'click',
      (e) => e.isTrusted && handlers && handlers.onToggleSpoiler && handlers.onToggleSpoiler()
    );
    right.appendChild(spoilerBtn);

    const contestBtn = createEl(
      'button',
      `lcfp-pill-btn ${contestActive ? 'is-active-contest' : ''}`,
      contestActive ? 'Contest On' : 'Contest'
    );
    contestBtn.type = 'button';
    contestBtn.title = 'Toggle Contest Mode (counts tab/window shifts & shows target time)';
    contestBtn.addEventListener(
      'click',
      (e) => e.isTrusted && handlers && handlers.onToggleContest && handlers.onToggleContest()
    );
    right.appendChild(contestBtn);

    const suggestedMin =
      contestActive && LCFP.Contest ? LCFP.Contest.getSuggestedMinutes(settings, ratingInfo) : null;
    const timerText = `${timerRunning ? '❚❚' : '▶'} ${timerDisplay || '00:00'}${suggestedMin ? ` / ${suggestedMin}m` : ''}`;
    const timerBtn = createEl(
      'button',
      `lcfp-pill-btn lcfp-timer-pill ${timerRunning ? 'is-running' : ''}`,
      timerText
    );
    timerBtn.type = 'button';
    timerBtn.id = 'lcfp-bar-timer-btn';
    timerBtn.title = 'Start / Pause Problem Timer';
    timerBtn.addEventListener(
      'click',
      (e) => e.isTrusted && handlers && handlers.onToggleTimer && handlers.onToggleTimer()
    );
    right.appendChild(timerBtn);

    bar.appendChild(right);

    // Mount into DOM if not yet mounted or detached
    const anchor = findInsertionAnchor();
    if (!bar.isConnected || bar.classList.contains('lcfp-floating-fallback')) {
      bar.classList.remove('lcfp-floating-fallback');
      if (anchor && anchor.parent) {
        if (anchor.before) {
          anchor.parent.insertBefore(bar, anchor.before);
        } else {
          anchor.parent.appendChild(bar);
        }
        bar.classList.toggle('lcfp-inline-row', Boolean(anchor.inlineRow));
        if (anchor.inlineRow) {
          anchor.parent.classList.add('lcfp-capsule-host');
        }
      } else {
        bar.classList.add('lcfp-floating-fallback');
        if (!bar.isConnected) document.body.appendChild(bar);
      }
    } else {
      bar.classList.remove('lcfp-floating-fallback');
      if (anchor && anchor.inlineRow) {
        anchor.parent.classList.add('lcfp-capsule-host');
        if (bar.parentElement !== anchor.parent) {
          anchor.parent.appendChild(bar);
          bar.classList.add('lcfp-inline-row');
        }
      }
    }

    // Also render/update Focus indicator badge if Focus Mode is active
    updateFocusIndicator(focusActive, theme, handlers);

    return bar;
  }

  function updateFocusIndicator(active, theme, handlers) {
    let badge = document.getElementById('lcfp-focus-indicator');
    if (!active) {
      if (badge) badge.remove();
      return;
    }
    if (!badge) {
      badge = document.createElement('button');
      badge.id = 'lcfp-focus-indicator';
      badge.setAttribute('type', 'button');
      badge.textContent = 'Focus Mode Active • Click to Exit';
      badge.title = 'Exit Focus Mode';
      badge.addEventListener(
        'click',
        (e) => e.isTrusted && handlers && handlers.onToggleFocus && handlers.onToggleFocus()
      );
      document.body.appendChild(badge);
    }
    badge.setAttribute('data-theme', theme || 'light');
  }

  function updateTimerPill(timerDisplay, timerRunning, elapsedMs, settings, ratingInfo) {
    const btn = document.getElementById('lcfp-bar-timer-btn');
    if (!btn) return;
    const contestActive = Boolean(LCFP.Contest && LCFP.Contest.isContestActive(settings));
    const suggestedMin =
      contestActive && LCFP.Contest ? LCFP.Contest.getSuggestedMinutes(settings, ratingInfo) : null;
    const text = `${timerRunning ? '❚❚' : '▶'} ${timerDisplay}${suggestedMin ? ` / ${suggestedMin}m` : ''}`;
    if (btn.textContent !== text) btn.textContent = text;
    btn.classList.toggle('is-running', Boolean(timerRunning));
    if (suggestedMin && typeof elapsedMs === 'number') {
      const budgetMs = suggestedMin * 60 * 1000;
      btn.classList.toggle('is-over-budget', elapsedMs >= budgetMs);
      btn.classList.toggle('is-near-budget', elapsedMs >= budgetMs * 0.8 && elapsedMs < budgetMs);
    } else {
      btn.classList.remove('is-over-budget', 'is-near-budget');
    }
  }

  let notesExpanded = false;

  // Keep personal note text out of the page's ordinary DOM.
  function mountEditor(parent, textarea) {
    const host = document.createElement('div');
    host.setAttribute('role', 'textbox');
    host.setAttribute('aria-label', 'Problem notes');
    const shadow = host.attachShadow({ mode: 'closed' });
    textarea.setAttribute('aria-label', 'Problem notes');
    textarea.style.cssText =
      'font:14px/1.5 system-ui;color:inherit;background:transparent;border:1px solid #8888;border-radius:8px;width:100%;min-height:110px;padding:10px;box-sizing:border-box;resize:vertical';
    shadow.append(textarea);
    parent.append(host);
  }
  function bindEditor(input, status, slug, title) {
    let version = 0;
    input.addEventListener('input', async (e) => {
      if (!e.isTrusted) return;
      const id = ++version;
      status.textContent = 'Saving…';
      try {
        const saved = await LCFP.Notes.saveNote(slug, input.value, title);
        if (version === id) status.textContent = saved ? 'Saved locally' : 'Cleared';
      } catch {
        status.textContent = 'Save failed. Copy your note before reloading.';
      }
    });
  }
  let bottomKey;
  let editor;
  function renderBottomBar(state) {
    const { slug, labels = [], note = null } = state;

    const theme = detectTheme();
    const desc = document.querySelector('[data-track-load="description_content"]');
    if (!desc || !desc.parentElement) return null;

    let bottom = document.getElementById('lcfp-bottom-bar');
    const key = JSON.stringify([slug, labels, theme, notesExpanded, !!note]);
    if (bottom && (bottomKey === key || (notesExpanded && editor?.matches(':focus')))) {
      if (editor && !editor.matches(':focus')) editor.value = note?.content || '';
      return bottom;
    }
    bottomKey = key;
    editor = null;
    if (!bottom) {
      bottom = document.createElement('div');
      bottom.id = 'lcfp-bottom-bar';
      bottom.setAttribute('role', 'region');
      bottom.setAttribute('aria-label', 'Problem Notes and Labels');
    }
    bottom.setAttribute('data-theme', theme);
    bottom.textContent = '';

    const row = createEl('div', 'lcfp-bottom-row');

    // Show / Hide Notes button
    const hasNote = Boolean(note && note.content && note.content.trim());
    const notesBtn = createEl(
      'button',
      `lcfp-pill-btn ${notesExpanded ? 'is-active-focus' : ''}`,
      notesExpanded ? 'Hide Notes' : hasNote ? 'Show Notes ●' : 'Show Notes'
    );
    notesBtn.type = 'button';
    notesBtn.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      state.note = await LCFP.Notes.getNote(slug);
      if (!bottom.isConnected) return;
      notesExpanded = !notesExpanded;
      renderBottomBar(state);
      if (editor) editor.focus();
    });
    row.appendChild(notesBtn);

    // Assigned labels
    if (Array.isArray(labels) && labels.length > 0) {
      for (const lbl of labels) {
        const tag = createEl('span', 'lcfp-chip lcfp-label-pill', lbl);
        row.appendChild(tag);
      }
    }

    bottom.appendChild(row);

    // Expanded Notes Panel
    if (notesExpanded) {
      const panel = createEl('div', 'lcfp-bottom-notes-panel');
      const ta = document.createElement('textarea');
      ta.className = 'lcfp-bottom-notes-textarea';
      ta.placeholder = 'Write your notes for this problem (auto-saves locally)...';
      ta.value = note ? note.content : '';

      const foot = createEl('div', 'lcfp-bottom-notes-foot');
      const status = createEl(
        'span',
        'lcfp-chip-label',
        note && note.updatedAt
          ? `Last edited ${LCFP.Notes ? LCFP.Notes.formatLastEdited(note.updatedAt) : ''}`
          : 'Empty — start typing to save'
      );
      foot.appendChild(status);

      editor = ta;
      bindEditor(ta, status, slug, state.title);
      mountEditor(panel, ta);
      panel.appendChild(foot);
      bottom.appendChild(panel);
    }

    if (!bottom.isConnected || bottom.previousElementSibling !== desc) {
      desc.insertAdjacentElement('afterend', bottom);
    }
    return bottom;
  }

  function removeInfoBar() {
    notesExpanded = false;
    editor = lastBar = null;
    document.querySelectorAll('.lcfp-capsule-host').forEach((el) => el.classList.remove('lcfp-capsule-host'));
    const bar = document.getElementById('lcfp-info-bar');
    if (bar) bar.remove();
    const bottom = document.getElementById('lcfp-bottom-bar');
    if (bottom) bottom.remove();
    const badge = document.getElementById('lcfp-focus-indicator');
    if (badge) badge.remove();
  }

  LCFP.ProblemInfo = {
    mountEditor,
    bindEditor,
    detectTheme,
    extractDomProblemMetadata,
    renderInfoBar,
    renderBottomBar,
    updateTimerPill,
    removeInfoBar
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.ProblemInfo;
  }
})(typeof window !== 'undefined' ? window : globalThis);
