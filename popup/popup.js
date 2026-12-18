(function () {
  'use strict';

  const LCFP = window.LCFocusPlus;

  const VISIBILITY_ITEMS = [
    { key: 'difficulty', label: 'Problem difficulty' },
    { key: 'rating', label: 'Numerical rating' },
    { key: 'contestInfo', label: 'Contest information' },
    { key: 'topicTags', label: 'Topic tags' },
    { key: 'acceptanceRate', label: 'Acceptance rate' },
    { key: 'hints', label: 'Hints' },
    { key: 'editorial', label: 'Editorial / Solutions' },
    { key: 'discussion', label: 'Discussion section' },
    { key: 'similarQuestions', label: 'Similar questions' },
    { key: 'description', label: 'Problem description' },
    { key: 'examples', label: 'Examples' },
    { key: 'constraints', label: 'Constraints' },
    { key: 'premiumCompanies', label: 'Locked Companies upsell' }
  ];

  const FOCUS_CONFIG_ITEMS = [
    { key: 'hideDifficulty', label: 'Hide difficulty' },
    { key: 'hideRating', label: 'Hide numerical rating' },
    { key: 'hideContestInfo', label: 'Hide contest info' },
    { key: 'hideTopicTags', label: 'Hide topic tags' },
    { key: 'hideAcceptanceRate', label: 'Hide acceptance rate' },
    { key: 'hideHints', label: 'Hide hints' },
    { key: 'hideEditorial', label: 'Hide editorial / solutions' },
    { key: 'hideDiscussion', label: 'Hide discussion' },
    { key: 'hideSimilarQuestions', label: 'Hide similar questions' },
    { key: 'hideExamples', label: 'Hide examples' },
    { key: 'hideConstraints', label: 'Hide constraints' },
    { key: 'hideNavbarExtras', label: 'Hide top navbar shortcuts & Premium' },
    { key: 'hidePremiumCompanies', label: 'Hide locked Companies upsell' }
  ];

  const SPOILER_ITEMS = [
    { key: 'difficulty', label: 'Problem difficulty' },
    { key: 'rating', label: 'Numerical rating' },
    { key: 'topicTags', label: 'Topic tags' },
    { key: 'acceptanceRate', label: 'Acceptance rate' },
    { key: 'hints', label: 'Hints' },
    { key: 'editorial', label: 'Editorial' },
    { key: 'similarQuestions', label: 'Similar problems' }
  ];

  const SHORTCUT_ITEMS = [
    { key: 'toggleFocus', label: 'Toggle Focus Mode' },
    { key: 'toggleSpoiler', label: 'Toggle Spoiler Mode' },
    { key: 'toggleRating', label: 'Show/Hide Rating' },
    { key: 'openNotes', label: 'Open Quick Notes' },
    { key: 'toggleTimer', label: 'Start/Pause Timer' },
    { key: 'openPopup', label: 'Open Extension Popup' }
  ];

  let activeTabId = null;
  let currentSlug = null;
  let currentMeta = { title: '', difficulty: null, rating: null, topicTags: [] };
  let currentSettings = null;
  let revealedSpoilers = [];
  let timerTick = null;
  let notesSaveTimeout = null;

  function $(id) {
    return document.getElementById(id);
  }

  function extractSlugFromUrl(url) {
    if (!url) return null;
    try {
      const u = new URL(url);
      if (!/leetcode\.(com|cn)$/i.test(u.hostname)) return null;
      const m = u.pathname.match(/^\/problems\/([a-z0-9-]+)(?:\/|$)/i);
      if (!m) return null;
      const slug = m[1].toLowerCase();
      return slug === 'all' || slug === 'tag' ? null : slug;
    } catch (_) {
      return null;
    }
  }

  function sendToActiveTab(message) {
    if (!activeTabId || !chrome.tabs || !chrome.tabs.sendMessage) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        chrome.tabs.sendMessage(activeTabId, message, (resp) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(resp || null);
        });
      } catch (_) {
        resolve(null);
      }
    });
  }

  function setTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', t);
    try {
      localStorage.setItem('lcfp_popup_theme', t);
    } catch (_) {
      // ignore
    }
  }

  function initTabs() {
    const buttons = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.tab-panel');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        buttons.forEach((b) => {
          const active = b.getAttribute('data-tab') === target;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        panels.forEach((p) => {
          const active = p.id === `panel-${target}`;
          p.classList.toggle('is-active', active);
          p.hidden = !active;
        });
      });
    });
  }

  function createSwitchRow(labelText, checked, onChange, extraBtn) {
    const row = document.createElement('div');
    row.className = 'toggle-row';

    const span = document.createElement('span');
    span.textContent = labelText;
    row.appendChild(span);

    const right = document.createElement('div');
    right.className = 'btn-group';
    if (extraBtn) right.appendChild(extraBtn);

    const lbl = document.createElement('label');
    lbl.className = 'switch';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(checked);
    input.setAttribute('aria-label', labelText);
    input.addEventListener('change', () => onChange(input.checked));
    const slider = document.createElement('span');
    slider.className = 'slider';
    lbl.appendChild(input);
    lbl.appendChild(slider);
    right.appendChild(lbl);

    row.appendChild(right);
    return row;
  }

  function renderDisplayAndModes() {
    if (!currentSettings) return;

    const focusToggle = $('focus-mode-toggle');
    focusToggle.checked = Boolean(currentSettings.focusMode.enabled);
    $('focus-badge').classList.toggle('is-hidden', !currentSettings.focusMode.enabled);

    const spoilerToggle = $('spoiler-mode-toggle');
    spoilerToggle.checked = Boolean(currentSettings.spoilerMode.enabled);

    // Focus config checklist
    const focusList = $('focus-config-list');
    focusList.textContent = '';
    for (const item of FOCUS_CONFIG_ITEMS) {
      focusList.appendChild(
        createSwitchRow(item.label, currentSettings.focusMode[item.key], async (val) => {
          currentSettings = await LCFP.Storage.saveSettings({ focusMode: { [item.key]: val } });
        })
      );
    }

    // Spoiler config checklist + individual reveal buttons
    const spoilerList = $('spoiler-config-list');
    spoilerList.textContent = '';
    for (const item of SPOILER_ITEMS) {
      const isRevealed = revealedSpoilers.includes(item.key);
      const revealBtn = document.createElement('button');
      revealBtn.type = 'button';
      revealBtn.className = 'btn btn-ghost btn-xs';
      revealBtn.textContent = isRevealed ? 'Revealed' : 'Reveal';
      revealBtn.disabled = isRevealed || !currentSlug;
      revealBtn.addEventListener('click', async () => {
        const resp = await sendToActiveTab({ type: 'LCFP_REVEAL_ONE_SPOILER', key: item.key });
        if (resp && Array.isArray(resp.revealedSpoilers)) {
          revealedSpoilers = resp.revealedSpoilers;
          renderDisplayAndModes();
        }
      });

      spoilerList.appendChild(
        createSwitchRow(
          item.label,
          currentSettings.spoilerMode[item.key],
          async (val) => {
            currentSettings = await LCFP.Storage.saveSettings({ spoilerMode: { [item.key]: val } });
          },
          revealBtn
        )
      );
    }

    // Visibility toggles
    const visList = $('visibility-list');
    visList.textContent = '';
    for (const item of VISIBILITY_ITEMS) {
      visList.appendChild(
        createSwitchRow(item.label, currentSettings.visibility[item.key] !== false, async (val) => {
          currentSettings = await LCFP.Storage.saveSettings({ visibility: { [item.key]: val } });
        })
      );
    }
  }

  async function renderTimer() {
    if (!currentSlug) return;
    if (timerTick) {
      clearInterval(timerTick);
      timerTick = null;
    }

    const updateView = async () => {
      const state = await LCFP.Timer.getTimerState(currentSlug);
      const ms = LCFP.Timer.computeElapsedMs(state, Date.now());
      $('timer-display').textContent = LCFP.Timer.formatDuration(ms);
      $('timer-start-btn').classList.toggle('is-hidden', state.running);
      $('timer-pause-btn').classList.toggle('is-hidden', !state.running);
      if (!state.running && state.elapsedMs > 0) {
        $('timer-start-btn').textContent = 'Resume';
      } else {
        $('timer-start-btn').textContent = 'Start';
      }
      return state;
    };

    const st = await updateView();
    if (st.running) {
      timerTick = setInterval(updateView, 1000);
    }
  }

  async function renderProblemTab(pageCtx) {
    if (!currentSlug) {
      $('no-problem-state').classList.remove('is-hidden');
      $('problem-workspace').classList.add('is-hidden');
      $('header-context').textContent = 'Open a LeetCode problem';
      return;
    }

    $('no-problem-state').classList.add('is-hidden');
    $('problem-workspace').classList.remove('is-hidden');

    const ratingInfo = (pageCtx && pageCtx.ratingInfo) || (await LCFP.RatingService.getProblemRating(currentSlug));
    const domMeta = pageCtx && pageCtx.domMeta;

    const title = (domMeta && domMeta.title) || (ratingInfo && ratingInfo.title) || currentSlug;
    const difficulty = (domMeta && domMeta.difficulty) || (ratingInfo && ratingInfo.difficulty) || null;
    const rating = ratingInfo && typeof ratingInfo.rating === 'number' ? ratingInfo.rating : null;
    const topicTags = (domMeta && domMeta.topicTags && domMeta.topicTags.length)
      ? domMeta.topicTags
      : (ratingInfo && ratingInfo.topicTags ? ratingInfo.topicTags : []);

    currentMeta = { title, difficulty, rating, topicTags };

    $('header-context').textContent = title;
    $('prob-title').textContent = title;

    const diffEl = $('prob-diff');
    diffEl.className = 'badge';
    if (difficulty) {
      diffEl.textContent = difficulty;
      diffEl.classList.add(`badge-${difficulty.toLowerCase()}`);
    } else {
      diffEl.textContent = '—';
      diffEl.classList.add('badge-muted');
    }

    if (rating !== null) {
      $('prob-rating').textContent = String(rating);
      const cls = LCFP.RatingService.classifyRating(rating, currentSettings.ratingPrefs);
      const rangeBadge = $('prob-range-badge');
      if (cls) {
        rangeBadge.textContent = cls.label;
        rangeBadge.className = `badge badge-${cls.key}`;
        rangeBadge.classList.remove('is-hidden');
      } else {
        rangeBadge.classList.add('is-hidden');
      }
    } else {
      $('prob-rating').textContent = 'Rating unavailable';
      $('prob-range-badge').classList.add('is-hidden');
    }

    if (ratingInfo && (ratingInfo.contestName || ratingInfo.position)) {
      const parts = [];
      if (ratingInfo.contestName) parts.push(ratingInfo.contestName);
      if (ratingInfo.position) parts.push(ratingInfo.position);
      $('prob-contest').textContent = parts.join(' • ');
    } else {
      $('prob-contest').textContent = 'Non-contest problem';
    }

    // Timer
    $('timer-autostart').checked = Boolean(currentSettings.timerSettings && currentSettings.timerSettings.autoStart);
    await renderTimer();

    // Revision
    const rev = await LCFP.Revision.getStatus(currentSlug);
    $('revision-select').value = rev.status || 'not_attempted';

    // Labels
    await renderProblemLabels();

    // Notes
    const note = await LCFP.Notes.getNote(currentSlug);
    $('notes-textarea').value = note ? note.content : '';
    updateNotesEmptyState(note);

    // Community & Personal Company Tags
    await renderCompanyTags();

    // Related Problems
    await renderRelatedProblems();
  }

  async function renderCompanyTags() {
    if (!currentSlug || !LCFP.CompanyTags) return;
    const info = await LCFP.CompanyTags.getCommunityTags(currentSlug);
    $('company-source-meta').textContent = `Unofficial (${info.license}) • ${info.source} • Updated ${info.lastUpdated}`;

    const commBox = $('community-companies-list');
    commBox.textContent = '';
    if (info.companies.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'muted-small';
      empty.textContent = 'No community-reported company tags for this problem.';
      commBox.appendChild(empty);
    } else {
      for (const company of info.companies) {
        const chip = document.createElement('span');
        chip.className = 'label-chip';
        chip.textContent = company;
        chip.title = info.disclaimer;
        commBox.appendChild(chip);
      }
    }

    const personal = await LCFP.CompanyTags.getPersonalTags(currentSlug);
    const persBox = $('personal-companies-list');
    persBox.textContent = '';
    if (personal.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'muted-small';
      empty.textContent = 'No personal company tags added yet.';
      persBox.appendChild(empty);
    } else {
      for (const company of personal) {
        const chip = document.createElement('span');
        chip.className = 'label-chip is-selected';
        const txt = document.createElement('span');
        txt.textContent = company;
        chip.appendChild(txt);
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'label-chip-del';
        del.textContent = '×';
        del.title = `Remove "${company}"`;
        del.addEventListener('click', async () => {
          await LCFP.CompanyTags.removePersonalTag(currentSlug, company);
          await renderCompanyTags();
        });
        chip.appendChild(del);
        persBox.appendChild(chip);
      }
    }
  }

  function updateNotesEmptyState(note) {
    const hasContent = Boolean(note && note.content && note.content.trim());
    $('notes-empty-hint').classList.toggle('is-hidden', hasContent);
    $('notes-updated').textContent = hasContent && note.updatedAt
      ? `Edited ${LCFP.Notes.formatLastEdited(note.updatedAt)}`
      : 'No notes yet';
  }

  async function renderProblemLabels() {
    if (!currentSlug) return;
    const available = await LCFP.Labels.getAvailableLabels();
    const assigned = await LCFP.Labels.getProblemLabels(currentSlug);

    const container = $('problem-labels-list');
    container.textContent = '';

    for (const label of available) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = assigned.includes(label);
      btn.className = `label-chip ${isSelected ? 'is-selected' : ''}`;
      btn.textContent = isSelected ? `✓ ${label}` : label;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.addEventListener('click', async () => {
        await LCFP.Labels.toggleProblemLabel(currentSlug, label, currentMeta);
        await renderProblemLabels();
        await renderSavedTab();
      });
      container.appendChild(btn);
    }
  }

  async function renderRelatedProblems() {
    const container = $('related-list');
    container.textContent = '';
    const allProblems = await LCFP.RatingService.getAllProblems();
    const { items, reason } = LCFP.Recommendations.getRelatedProblems(
      { slug: currentSlug, ...currentMeta },
      allProblems,
      5
    );

    if (items.length === 0) {
      const p = document.createElement('p');
      p.className = 'muted-small';
      p.textContent = reason || 'No related problems available.';
      container.appendChild(p);
      return;
    }

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'list-item';

      const top = document.createElement('div');
      top.className = 'list-item-top';
      const link = document.createElement('a');
      link.className = 'list-link';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = item.title;
      top.appendChild(link);

      if (item.difficulty) {
        const diff = document.createElement('span');
        diff.className = `badge badge-${item.difficulty.toLowerCase()}`;
        diff.textContent = item.difficulty;
        top.appendChild(diff);
      }
      card.appendChild(top);

      const meta = document.createElement('div');
      meta.className = 'list-meta';
      if (typeof item.rating === 'number') {
        const r = document.createElement('span');
        r.textContent = `Rating: ${item.rating}`;
        meta.appendChild(r);
      }
      if (item.sharedTags && item.sharedTags.length > 0) {
        const t = document.createElement('span');
        t.textContent = `Tags: ${item.sharedTags.slice(0, 3).join(', ')}`;
        meta.appendChild(t);
      }
      card.appendChild(meta);
      container.appendChild(card);
    }
  }

  async function renderSavedTab() {
    // 1. Revision Queue
    const queue = await LCFP.Revision.getReviewQueue();
    const qContainer = $('revision-queue-list');
    qContainer.textContent = '';

    if (queue.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted-small';
      empty.textContent = 'No problems marked "Revisit" or "Needed help" yet.';
      qContainer.appendChild(empty);
    } else {
      for (const item of queue) {
        const row = document.createElement('div');
        row.className = 'list-item';
        const top = document.createElement('div');
        top.className = 'list-item-top';

        const link = document.createElement('a');
        link.className = 'list-link';
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = item.title;
        top.appendChild(link);

        const st = document.createElement('span');
        st.className = `badge ${item.status === 'revisit' ? 'badge-medium' : 'badge-suitable'}`;
        st.textContent = LCFP.Revision.getStatusLabel(item.status);
        top.appendChild(st);
        row.appendChild(top);
        qContainer.appendChild(row);
      }
    }

    // 2. Label Filter Dropdown + Saved Labelled Problems
    const available = await LCFP.Labels.getAvailableLabels();
    const filterSelect = $('saved-label-filter');
    const prevFilter = filterSelect.value || 'ALL';
    filterSelect.textContent = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'ALL';
    allOpt.textContent = 'All Labels';
    filterSelect.appendChild(allOpt);
    for (const lbl of available) {
      const opt = document.createElement('option');
      opt.value = lbl;
      opt.textContent = lbl;
      filterSelect.appendChild(opt);
    }
    filterSelect.value = available.includes(prevFilter) ? prevFilter : 'ALL';

    const labelled = await LCFP.Labels.getAllLabelledProblems(filterSelect.value);
    const lContainer = $('labelled-problems-list');
    lContainer.textContent = '';
    if (labelled.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted-small';
      empty.textContent = 'No labelled problems match this filter.';
      lContainer.appendChild(empty);
    } else {
      for (const item of labelled) {
        const row = document.createElement('div');
        row.className = 'list-item';
        const top = document.createElement('div');
        top.className = 'list-item-top';

        const link = document.createElement('a');
        link.className = 'list-link';
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = item.title;
        top.appendChild(link);
        row.appendChild(top);

        const meta = document.createElement('div');
        meta.className = 'list-meta';
        meta.textContent = item.labels.join(' • ');
        row.appendChild(meta);
        lContainer.appendChild(row);
      }
    }

    // 3. Custom Labels Manager
    const manageBox = $('custom-labels-manage');
    manageBox.textContent = '';
    for (const lbl of available) {
      const isBuiltin = LCFP.Labels.BUILTIN_LABELS.includes(lbl);
      const chip = document.createElement('span');
      chip.className = 'label-chip';
      const txt = document.createElement('span');
      txt.textContent = lbl;
      chip.appendChild(txt);
      if (!isBuiltin) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'label-chip-del';
        del.textContent = '×';
        del.title = `Delete custom label "${lbl}"`;
        del.addEventListener('click', async () => {
          await LCFP.Labels.deleteCustomLabel(lbl);
          await renderProblemLabels();
          await renderSavedTab();
        });
        chip.appendChild(del);
      }
      manageBox.appendChild(chip);
    }
  }

  async function renderGoalsTab() {
    const g = await LCFP.Goals.getGoalsState();
    $('goal-today-count').textContent = String(g.completedTodayCount);
    $('goal-target-display').textContent = String(g.dailyTarget);
    const pct = Math.min(100, Math.round((g.completedTodayCount / g.dailyTarget) * 100));
    $('goal-pct').textContent = `${pct}%`;
    $('goal-progress-bar').style.width = `${pct}%`;

    $('streak-current').textContent = String(g.currentStreak);
    $('streak-longest').textContent = String(g.longestStreak);
    $('streak-last').textContent = g.lastActiveDate || '—';

    const preset = $('goal-target-preset');
    const customInput = $('goal-target-custom');
    if ([1, 2, 3].includes(g.dailyTarget)) {
      preset.value = String(g.dailyTarget);
      customInput.classList.add('is-hidden');
    } else {
      preset.value = 'custom';
      customInput.value = String(g.dailyTarget);
      customInput.classList.remove('is-hidden');
    }

    $('mark-complete-btn').disabled = !currentSlug;
  }

  async function renderSettingsTab() {
    if (!currentSettings) return;
    const rp = currentSettings.ratingPrefs;
    $('pref-target-rating').value = rp.targetRating;
    $('pref-comfort-delta').value = rp.comfortableDelta;
    $('pref-suitable-delta').value = rp.suitableDelta;
    $('pref-challenge-delta').value = rp.challengingDelta;

    const scList = $('shortcuts-list');
    scList.textContent = '';
    for (const item of SHORTCUT_ITEMS) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';
      const lbl = document.createElement('label');
      lbl.textContent = item.label;
      lbl.htmlFor = `sc-${item.key}`;
      const input = document.createElement('input');
      input.type = 'text';
      input.id = `sc-${item.key}`;
      input.className = 'text-input';
      input.value = currentSettings.shortcuts[item.key] || '';
      input.placeholder = 'e.g. Alt+Shift+F';
      row.appendChild(lbl);
      row.appendChild(input);
      scList.appendChild(row);
    }

    const cache = await LCFP.RatingService.getCacheInfo();
    const dateStr = cache.updatedAt ? new Date(cache.updatedAt).toLocaleString() : 'Never';
    $('cache-status-text').textContent = `${cache.count} problems cached (${cache.source}) • Updated: ${dateStr}`;
  }

  function bindEvents() {
    // Theme toggle
    $('theme-toggle-btn').addEventListener('click', () => {
      const cur = document.body.getAttribute('data-theme');
      setTheme(cur === 'dark' ? 'light' : 'dark');
    });

    // Focus Mode toggle
    $('focus-mode-toggle').addEventListener('change', async (e) => {
      currentSettings = await LCFP.Storage.saveSettings({ focusMode: { enabled: e.target.checked } });
      renderDisplayAndModes();
    });

    // Spoiler Mode toggle & actions
    $('spoiler-mode-toggle').addEventListener('change', async (e) => {
      if (e.target.checked) {
        await sendToActiveTab({ type: 'LCFP_HIDE_ALL_SPOILERS' });
        revealedSpoilers = [];
      }
      currentSettings = await LCFP.Storage.saveSettings({ spoilerMode: { enabled: e.target.checked } });
      renderDisplayAndModes();
    });

    $('spoiler-reveal-all').addEventListener('click', async () => {
      const resp = await sendToActiveTab({ type: 'LCFP_REVEAL_ALL_SPOILERS' });
      if (resp && Array.isArray(resp.revealedSpoilers)) {
        revealedSpoilers = resp.revealedSpoilers;
        renderDisplayAndModes();
      }
    });

    $('spoiler-hide-all').addEventListener('click', async () => {
      await sendToActiveTab({ type: 'LCFP_HIDE_ALL_SPOILERS' });
      revealedSpoilers = [];
      renderDisplayAndModes();
    });

    // Restore All Elements
    $('restore-all-btn').addEventListener('click', async () => {
      currentSettings = await LCFP.Storage.saveSettings({
        visibility: { ...LCFP.Storage.DEFAULT_VISIBILITY }
      });
      renderDisplayAndModes();
    });

    // Timer
    $('timer-start-btn').addEventListener('click', async () => {
      if (!currentSlug) return;
      await LCFP.Timer.startTimer(currentSlug);
      await renderTimer();
    });

    $('timer-pause-btn').addEventListener('click', async () => {
      if (!currentSlug) return;
      await LCFP.Timer.pauseTimer(currentSlug);
      await renderTimer();
    });

    $('timer-reset-btn').addEventListener('click', async () => {
      if (!currentSlug) return;
      await LCFP.Timer.resetTimer(currentSlug);
      await renderTimer();
    });

    $('timer-autostart').addEventListener('change', async (e) => {
      currentSettings = await LCFP.Storage.saveSettings({
        timerSettings: { autoStart: e.target.checked }
      });
    });

    // Revision Status
    $('revision-select').addEventListener('change', async (e) => {
      if (!currentSlug) return;
      const val = e.target.value;
      await LCFP.Revision.setStatus(currentSlug, val, currentMeta);
      if (val === 'solved_confidently' || val === 'needed_help') {
        await LCFP.Goals.recordProblemCompletion(currentSlug);
        await renderGoalsTab();
      }
      await renderSavedTab();
    });

    // Labels
    $('add-label-btn').addEventListener('click', async () => {
      const input = $('new-label-input');
      const res = await LCFP.Labels.createCustomLabel(input.value);
      const fb = $('label-feedback');
      if (!res.ok) {
        fb.textContent = res.error;
        return;
      }
      fb.textContent = `Added label "${res.created}".`;
      input.value = '';
      await renderProblemLabels();
      await renderSavedTab();
    });

    // Personal Company Tags
    $('add-company-btn').addEventListener('click', async () => {
      if (!currentSlug || !LCFP.CompanyTags) return;
      const input = $('new-company-input');
      const res = await LCFP.CompanyTags.addPersonalTag(currentSlug, input.value);
      const fb = $('company-feedback');
      if (!res.ok) {
        fb.textContent = res.error;
        return;
      }
      fb.textContent = `Added "${input.value.trim()}".`;
      input.value = '';
      await renderCompanyTags();
    });

    $('saved-label-filter').addEventListener('change', renderSavedTab);

    // Notes
    $('notes-textarea').addEventListener('input', (e) => {
      if (!currentSlug) return;
      $('notes-updated').textContent = 'Saving...';
      if (notesSaveTimeout) clearTimeout(notesSaveTimeout);
      const val = e.target.value;
      notesSaveTimeout = setTimeout(async () => {
        const saved = await LCFP.Notes.saveNote(currentSlug, val, currentMeta.title);
        updateNotesEmptyState(saved);
      }, 250);
    });

    $('notes-copy-btn').addEventListener('click', async () => {
      const txt = $('notes-textarea').value;
      if (!txt.trim()) return;
      try {
        await navigator.clipboard.writeText(txt);
        $('notes-updated').textContent = 'Copied to clipboard';
      } catch (_) {
        $('notes-updated').textContent = 'Copy failed';
      }
    });

    $('notes-delete-btn').addEventListener('click', () => {
      $('notes-delete-confirm').classList.remove('is-hidden');
    });

    $('notes-delete-no').addEventListener('click', () => {
      $('notes-delete-confirm').classList.add('is-hidden');
    });

    $('notes-delete-yes').addEventListener('click', async () => {
      if (!currentSlug) return;
      await LCFP.Notes.deleteNote(currentSlug);
      $('notes-textarea').value = '';
      $('notes-delete-confirm').classList.add('is-hidden');
      updateNotesEmptyState(null);
    });

    // Goals
    $('mark-complete-btn').addEventListener('click', async () => {
      if (!currentSlug) return;
      await LCFP.Goals.recordProblemCompletion(currentSlug);
      await renderGoalsTab();
    });

    $('goal-target-preset').addEventListener('change', async (e) => {
      const custom = $('goal-target-custom');
      if (e.target.value === 'custom') {
        custom.classList.remove('is-hidden');
        await LCFP.Goals.setDailyTarget(custom.value);
      } else {
        custom.classList.add('is-hidden');
        await LCFP.Goals.setDailyTarget(e.target.value);
      }
      await renderGoalsTab();
    });

    $('goal-target-custom').addEventListener('change', async (e) => {
      await LCFP.Goals.setDailyTarget(e.target.value);
      await renderGoalsTab();
    });

    // Settings: Rating Prefs
    $('save-rating-prefs-btn').addEventListener('click', async () => {
      currentSettings = await LCFP.Storage.saveSettings({
        ratingPrefs: {
          targetRating: Number($('pref-target-rating').value) || 1600,
          comfortableDelta: Number($('pref-comfort-delta').value) || -150,
          suitableDelta: Number($('pref-suitable-delta').value) || 100,
          challengingDelta: Number($('pref-challenge-delta').value) || 300
        }
      });
      $('settings-feedback').textContent = 'Rating preferences saved.';
      if (currentSlug) await renderProblemTab(null);
    });

    // Settings: Shortcuts
    $('save-shortcuts-btn').addEventListener('click', async () => {
      const nextShortcuts = {};
      for (const item of SHORTCUT_ITEMS) {
        const raw = $(`sc-${item.key}`).value;
        nextShortcuts[item.key] = LCFP.Shortcuts.normalizeCombo(raw) || LCFP.Storage.DEFAULT_SHORTCUTS[item.key];
      }
      currentSettings = await LCFP.Storage.saveSettings({ shortcuts: nextShortcuts });
      $('settings-feedback').textContent = 'Keyboard shortcuts saved.';
      await renderSettingsTab();
    });

    // Settings: Refresh Dataset
    $('refresh-dataset-btn').addEventListener('click', async () => {
      $('cache-status-text').textContent = 'Refreshing dataset...';
      await LCFP.RatingService.ensureLoaded(true);
      await renderSettingsTab();
      if (currentSlug) await renderProblemTab(null);
    });

    // Settings: Export JSON
    $('export-data-btn').addEventListener('click', async () => {
      const payload = await LCFP.Storage.exportAllData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leetcode-focus-plus-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      $('settings-feedback').textContent = 'Exported JSON backup.';
    });

    // Settings: Import JSON
    $('import-data-input').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = await LCFP.Storage.importAllData(text);
        if (!res.ok) {
          $('settings-feedback').textContent = `Import failed: ${res.error}`;
        } else {
          $('settings-feedback').textContent = 'Data imported successfully.';
          await boot();
        }
      } catch (err) {
        $('settings-feedback').textContent = `Import failed: ${err.message}`;
      } finally {
        e.target.value = '';
      }
    });

    // Settings: Reset Settings
    $('reset-settings-btn').addEventListener('click', async () => {
      currentSettings = await LCFP.Storage.resetSettings();
      $('settings-feedback').textContent = 'Settings reset to defaults.';
      renderDisplayAndModes();
      await renderSettingsTab();
    });

    // Settings: Delete All Data
    $('delete-all-btn').addEventListener('click', () => {
      $('delete-all-confirm').classList.remove('is-hidden');
    });

    $('delete-all-no').addEventListener('click', () => {
      $('delete-all-confirm').classList.add('is-hidden');
    });

    $('delete-all-yes').addEventListener('click', async () => {
      await LCFP.Storage.deleteAllData();
      $('delete-all-confirm').classList.add('is-hidden');
      $('settings-feedback').textContent = 'All local data deleted.';
      await boot();
    });
  }

  async function boot() {
    currentSettings = await LCFP.Storage.getSettings();

    let savedTheme = null;
    try {
      savedTheme = localStorage.getItem('lcfp_popup_theme');
    } catch (_) {
      // ignore
    }

    let pageCtx = null;
    if (chrome.tabs && chrome.tabs.query) {
      const tabs = await new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, resolve));
      const tab = tabs && tabs[0];
      if (tab) {
        activeTabId = tab.id;
        currentSlug = extractSlugFromUrl(tab.url);
        if (currentSlug) {
          pageCtx = await sendToActiveTab({ type: 'LCFP_GET_PAGE_CONTEXT' });
          if (pageCtx && pageCtx.slug) {
            currentSlug = pageCtx.slug;
          }
          if (pageCtx && Array.isArray(pageCtx.revealedSpoilers)) {
            revealedSpoilers = pageCtx.revealedSpoilers;
          }
        }
      }
    }

    if (savedTheme) {
      setTheme(savedTheme);
    } else if (pageCtx && pageCtx.theme) {
      setTheme(pageCtx.theme);
    }

    await renderProblemTab(pageCtx);
    renderDisplayAndModes();
    await renderSavedTab();
    await renderGoalsTab();
    await renderSettingsTab();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    initTabs();
    bindEvents();
    await boot();
  });
})();
