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
  let currentRatingInfo = null;
  let currentSettings = null;
  let revealedSpoilers = [];
  let timerTick = null;
  let context = null;
  let toastTimer;
  function notify(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    toastTimer = setTimeout(() => ($('toast').textContent = ''), 3200);
  }
  window.addEventListener('unhandledrejection', (event) => {
    event.preventDefault();
    notify('Could not complete this action. Check local storage and reopen Focus+.');
  });

  function $(id) {
    return /** @type {PopupControl} */ (document.getElementById(id));
  }

  function extractSlugFromUrl(url) {
    if (!url) return null;
    try {
      const u = new URL(url);
      return ['https://leetcode.com', 'https://leetcode.cn'].includes(u.origin)
        ? LCFP.Navigation.extractProblemSlug(u.pathname)
        : null;
    } catch {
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
      } catch {
        resolve(null);
      }
    });
  }

  function setTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', t);
    $('theme-toggle-btn').setAttribute('aria-label', t === 'dark' ? 'Use light theme' : 'Use dark theme');
    try {
      localStorage.setItem('lcfp_popup_theme', t);
    } catch {
      // Browser storage may be disabled. The in-memory theme still works.
    }
  }

  function showPanel(name) {
    document.querySelectorAll('button.tab-btn').forEach((btn) => {
      const active = btn.getAttribute('data-tab') === name;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelector('nav').hidden = name === 'insights';
    $('settings').classList.toggle('is-active', name === 'settings');
    for (const panel of document.querySelectorAll('section.tab-panel'))
      panel.toggleAttribute('hidden', panel.id !== 'panel-' + name);
    document.querySelector('main').scrollTop = 0;
  }
  function initTabs() {
    const tabs = [...document.querySelectorAll('button.tab-btn')].filter(
      (x) => x instanceof HTMLButtonElement
    );
    tabs.forEach((btn, i) => {
      btn.onclick = () => showPanel(btn.dataset.tab);
      btn.onkeydown = (e) => {
        const index = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (typeof index !== 'number') return;
        e.preventDefault();
        const target = tabs[(index + tabs.length) % tabs.length];
        target.focus();
        target.click();
      };
    });
    $('settings').onclick = () => showPanel($('panel-settings').hidden ? 'settings' : 'problem');
    $('progress').onclick = () => showPanel('goals');
    $('back').onclick = () => {
      showPanel('problem');
      $('insights').focus();
    };
    $('insights').onclick = () => {
      showPanel('insights');
      $('back').focus();
      LCFP.Insights.open(currentSlug, currentMeta, currentSettings.companyInsights);
    };
    $('import-data-input').parentElement.onkeydown = (e) => {
      if (['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        $('import-data-input').click();
      }
    };
    for (const section of document.querySelectorAll('.tools details')) {
      if (!(section instanceof HTMLDetailsElement)) continue;
      section.ontoggle = () => {
        if (section.open) {
          section.scrollIntoView({ block: 'nearest' });
          if (section.contains($('related-list'))) renderRelatedProblems();
        }
      };
    }
  }

  function renderPrivacy() {
    const { focusMode: focus, spoilerMode: spoiler, visibility } = currentSettings;
    for (const [key, id] of Object.entries({
      difficulty: 'prob-diff',
      rating: 'rating-data',
      contestInfo: 'contest-data',
      similarQuestions: 'related-meta'
    })) {
      const hide =
        visibility[key] === false ||
        (focus.enabled && focus['hide' + key[0].toUpperCase() + key.slice(1)]) ||
        (spoiler.enabled && spoiler[key] && !revealedSpoilers.includes(key));
      const el = key === 'similarQuestions' ? $(id).closest('details') : $(id);
      el.hidden = !!hide;
    }
    $('contest-data').style.borderLeftWidth = $('rating-data').hidden ? '0' : '';
    $('contest-data').style.paddingLeft = $('rating-data').hidden ? '0' : '';
    $('show-insights').checked = currentSettings.companyInsights;
    $('insights-title').textContent = $('companies-meta').textContent = currentSettings.companyInsights
      ? 'Company insights'
      : 'Personal company tags';
    $('quick-focus').checked = focus.enabled;
    $('quick-spoiler').checked = spoiler.enabled;
    const { pathname, search } = currentUrlParts();
    $('quick-contest').checked = Boolean(
      LCFP.Contest && LCFP.Contest.isContestActive(currentSettings, pathname, search)
    );
  }

  function currentUrlParts() {
    try {
      if (!context || !context.url) return { pathname: '', search: '' };
      const u = new URL(context.url);
      return { pathname: u.pathname, search: u.search };
    } catch {
      return { pathname: '', search: '' };
    }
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
    lbl.appendChild(input);
    right.appendChild(lbl);

    row.appendChild(right);
    return row;
  }

  function renderDisplayAndModes() {
    if (!currentSettings) return;

    const focusToggle = $('focus-mode-toggle');
    focusToggle.checked = Boolean(currentSettings.focusMode.enabled);
    renderPrivacy();

    const spoilerToggle = $('spoiler-mode-toggle');
    spoilerToggle.checked = Boolean(currentSettings.spoilerMode.enabled);

    const contestToggle = $('contest-mode-toggle');
    contestToggle.checked = Boolean(currentSettings.contestMode?.enabled);
    $('contest-auto-routes-toggle').checked = currentSettings.contestMode?.autoOnContestRoutes !== false;
    $('contest-suggested-min').value = String(currentSettings.contestMode?.suggestedMinutes || 20);

    // Focus config checklist
    const focusList = $('focus-config-list');
    focusList.textContent = '';
    for (const item of FOCUS_CONFIG_ITEMS) {
      focusList.appendChild(
        createSwitchRow(item.label, currentSettings.focusMode[item.key], async (val) => {
          currentSettings = await LCFP.Storage.saveSettings({ focusMode: { [item.key]: val } });
          renderPrivacy();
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
            renderPrivacy();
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
          renderPrivacy();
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

    const state = await LCFP.Timer.getTimerState(currentSlug);
    const updateView = () => {
      const ms = LCFP.Timer.computeElapsedMs(state, Date.now());
      $('timer-display').textContent = LCFP.Timer.formatDuration(ms);
      $('timer-start-btn').classList.toggle('is-hidden', state.running);
      $('timer-pause-btn').classList.toggle('is-hidden', !state.running);
      if (!state.running && state.elapsedMs > 0) {
        $('timer-start-btn').textContent = 'Resume';
      } else {
        $('timer-start-btn').textContent = 'Start';
      }
    };
    updateView();
    if (state.running) {
      timerTick = setInterval(updateView, 1000);
    }
  }

  function renderSummary(pageCtx, ratingInfo) {
    const domMeta = pageCtx && pageCtx.domMeta;

    const title = (domMeta && domMeta.title) || (ratingInfo && ratingInfo.title) || currentSlug;
    const difficulty = (domMeta && domMeta.difficulty) || (ratingInfo && ratingInfo.difficulty) || null;
    const rating = ratingInfo && typeof ratingInfo.rating === 'number' ? ratingInfo.rating : null;
    const topicTags =
      domMeta && domMeta.topicTags && domMeta.topicTags.length
        ? domMeta.topicTags
        : ratingInfo && ratingInfo.topicTags
          ? ratingInfo.topicTags
          : [];

    currentMeta = { title, difficulty, rating, topicTags };
    currentRatingInfo = ratingInfo || null;

    $('prob-title').textContent = title;
    const sub = pageCtx?.submission;
    $('submission').textContent = sub?.available
      ? [
          sub.latestResult,
          sub.totalAttempts && sub.totalAttempts + ' visible attempts',
          sub.lastAttemptedDate
        ]
          .filter(Boolean)
          .join(' · ')
      : '';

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
      $('prob-rating').textContent = 'Unrated';
      $('prob-range-badge').classList.add('is-hidden');
    }

    if (ratingInfo && (ratingInfo.contestName || ratingInfo.position)) {
      const parts = [];
      if (ratingInfo.contestName) parts.push(ratingInfo.contestName);
      if (ratingInfo.position) parts.push(ratingInfo.position);
      $('prob-contest').textContent = parts.join(' • ');
    } else {
      $('prob-contest').textContent = 'No contest data';
    }

    renderContestStats(pageCtx?.contestStats, ratingInfo);
  }

  async function renderContestStats(pageStats, ratingInfo) {
    const row = $('contest-stats-row');
    if (!row || !LCFP.Contest) return;
    const stats = pageStats || (currentSlug ? await LCFP.Contest.getStats(currentSlug) : LCFP.Contest.emptyStats());
    const { pathname, search } = currentUrlParts();
    const contestActive = LCFP.Contest.isContestActive(currentSettings, pathname, search);
    if (!contestActive) {
      row.classList.add('is-hidden');
      return;
    }
    row.classList.remove('is-hidden');
    const awayStr =
      stats.awayMs > 0 ? ` (${LCFP.Contest.formatAwayDuration(stats.awayMs)} away)` : '';
    $('contest-shifts-text').textContent = `Shifts: ${stats.shifts}${awayStr}`;
    const targetMin = LCFP.Contest.getSuggestedMinutes(currentSettings, ratingInfo);
    $('contest-target-text').textContent = `Target: ${targetMin}m`;
  }

  async function renderProblemTab(pageCtx) {
    if (!currentSlug) {
      $('no-problem-state').classList.remove('is-hidden');
      $('problem-workspace').classList.add('is-hidden');

      return;
    }

    $('no-problem-state').classList.add('is-hidden');
    $('problem-workspace').classList.remove('is-hidden');

    const ratingInfo =
      (pageCtx && pageCtx.ratingInfo) || (await LCFP.RatingService.getProblemRating(currentSlug));
    renderSummary(pageCtx, ratingInfo);

    // Timer
    await renderTimer();

    // Revision
    const rev = await LCFP.Revision.getStatus(currentSlug);
    $('revision-select').value = rev.status || 'not_attempted';
    $('tags-meta').textContent = LCFP.Revision.getStatusLabel(rev.status);

    // Labels
    await renderProblemLabels();

    // Notes
    const note = await LCFP.Notes.getNote(currentSlug);
    $('notes-textarea').value = note ? note.content : '';
    updateNotesEmptyState(note);

    // Community & Personal Company Tags
    await renderCompanyTags();

    // Related Problems
    $('related-list').textContent = '';
    if ($('related-list').closest('details').open) await renderRelatedProblems();
  }

  async function renderCompanyTags() {
    if (!currentSlug || !LCFP.CompanyTags) return;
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
        del.setAttribute('aria-label', del.title);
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
    $('notes-meta').textContent = hasContent ? 'Saved' : 'Add note';
    $('notes-copy-btn').disabled = $('notes-delete-btn').disabled = !hasContent;
    $('notes-empty-hint').classList.toggle('is-hidden', hasContent);
    $('notes-updated').textContent =
      hasContent && note.updatedAt ? `Edited ${LCFP.Notes.formatLastEdited(note.updatedAt)}` : 'No notes yet';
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
    if (container.childElementCount) return;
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
      const url = LCFP.CompanyTags.problemURL(item.slug);
      if (!url) continue;
      link.href = url;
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
        const url = LCFP.CompanyTags.problemURL(item.slug);
        if (!url) continue;
        link.href = url;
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
        const url = LCFP.CompanyTags.problemURL(item.slug);
        if (!url) continue;
        link.href = url;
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
        del.setAttribute('aria-label', del.title);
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
    $('today').textContent = g.completedTodayCount + ' / ' + g.dailyTarget + ' today';
    $('fill').style.width = pct + '%';
    $('progress').setAttribute(
      'aria-label',
      g.completedTodayCount + ' of ' + g.dailyTarget + ' today. Open goals'
    );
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

    const done = g.completedToday.includes(currentSlug);
    $('mark-complete-btn').disabled = !currentSlug || done;
    $('mark-complete-btn').textContent = done ? 'Completed today' : 'Mark current done';
  }

  async function renderSettingsTab() {
    if (!currentSettings) return;
    $('timer-autostart').checked = currentSettings.timerSettings.autoStart;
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
      input.maxLength = 60;
      input.id = `sc-${item.key}`;
      input.className = 'text-input';
      input.value = currentSettings.shortcuts[item.key] || '';
      input.placeholder = 'e.g. Alt+Shift+F';
      row.appendChild(lbl);
      row.appendChild(input);
      scList.appendChild(row);
    }

    await renderCache();
  }

  async function renderCache() {
    const cache = await LCFP.RatingService.getCacheInfo();
    const dateStr = cache.updatedAt ? new Date(cache.updatedAt).toLocaleString() : 'Never';
    $('cache-status-text').textContent = !cache.count
      ? 'Using bundled ratings. Refresh to check GitHub.'
      : `${cache.count} problems cached (${cache.source}) • Updated: ${dateStr}`;
  }

  function bindEvents() {
    $('show-insights').onchange = async () => {
      currentSettings = await LCFP.Storage.saveSettings({ companyInsights: $('show-insights').checked });
      renderPrivacy();
    };
    for (const key of ['focus', 'spoiler', 'contest']) {
      $('quick-' + key).onchange = () => $(key + '-mode-toggle').click();
    }
    const dialog = document.querySelector('dialog');
    $('pay').setAttribute('href', 'upi://pay?pa=' + encodeURIComponent($('upi').textContent) + '&cu=INR');
    $('support').onclick = () => dialog.showModal();
    $('close').onclick = () => dialog.close();
    let copied;
    $('copy').onclick = async () => {
      const label = $('copy').querySelector('span');
      try {
        await navigator.clipboard.writeText($('upi').textContent);
        label.textContent = 'Copied!';
        $('copy').classList.add('done');
      } catch {
        label.textContent = 'Select the ID to copy manually';
      }
      clearTimeout(copied);
      copied = setTimeout(() => {
        label.textContent = 'Copy UPI ID';
        $('copy').classList.remove('done');
      }, 2000);
    };
    // Theme toggle
    $('theme-toggle-btn').addEventListener('click', () => {
      const cur = document.body.getAttribute('data-theme');
      setTheme(cur === 'dark' ? 'light' : 'dark');
    });

    // Focus Mode toggle
    $('focus-mode-toggle').addEventListener('change', async () => {
      currentSettings = await LCFP.Storage.saveSettings({
        focusMode: { enabled: $('focus-mode-toggle').checked }
      });
      renderDisplayAndModes();
    });

    // Spoiler Mode toggle & actions
    $('spoiler-mode-toggle').addEventListener('change', async () => {
      if ($('spoiler-mode-toggle').checked) {
        await sendToActiveTab({ type: 'LCFP_HIDE_ALL_SPOILERS' });
        revealedSpoilers = [];
      }
      currentSettings = await LCFP.Storage.saveSettings({
        spoilerMode: { enabled: $('spoiler-mode-toggle').checked }
      });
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

    // Contest Mode toggle & settings
    $('contest-mode-toggle').addEventListener('change', async () => {
      currentSettings = await LCFP.Storage.saveSettings({
        contestMode: { enabled: $('contest-mode-toggle').checked }
      });
      renderDisplayAndModes();
      renderContestStats(null, currentRatingInfo);
    });

    $('contest-auto-routes-toggle').addEventListener('change', async () => {
      currentSettings = await LCFP.Storage.saveSettings({
        contestMode: { autoOnContestRoutes: $('contest-auto-routes-toggle').checked }
      });
      renderPrivacy();
      renderContestStats(null, currentRatingInfo);
    });

    $('contest-suggested-min').addEventListener('change', async () => {
      const val = Number($('contest-suggested-min').value);
      const clamped = Number.isFinite(val) ? Math.min(180, Math.max(1, Math.round(val))) : 20;
      $('contest-suggested-min').value = String(clamped);
      currentSettings = await LCFP.Storage.saveSettings({
        contestMode: { suggestedMinutes: clamped }
      });
      renderContestStats(null, currentRatingInfo);
    });

    async function resetCurrentQuestionShifts() {
      if (!LCFP.Contest) return;
      if (!currentSlug) {
        notify('Open a problem page to reset its shifts.');
        return;
      }
      const reset = await LCFP.Contest.resetStats(currentSlug);
      renderContestStats(reset, currentRatingInfo);
      notify('Shift count reset for this question.');
    }

    $('contest-reset-shifts-btn').addEventListener('click', resetCurrentQuestionShifts);
    $('settings-reset-shifts-btn').addEventListener('click', resetCurrentQuestionShifts);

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

    $('timer-autostart').addEventListener('change', async () => {
      currentSettings = await LCFP.Storage.saveSettings({
        timerSettings: { autoStart: $('timer-autostart').checked }
      });
    });

    // Revision Status
    $('revision-select').addEventListener('change', async () => {
      if (!currentSlug) return;
      const val = $('revision-select').value;
      $('tags-meta').textContent = LCFP.Revision.getStatusLabel(val);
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
    $('notes-textarea').addEventListener('input', async () => {
      const value = $('notes-textarea').value;
      $('notes-updated').textContent = 'Saving…';
      try {
        const saved = await LCFP.Notes.saveNote(currentSlug, value, currentMeta.title);
        if (value === $('notes-textarea').value) updateNotesEmptyState(saved);
      } catch {
        $('notes-updated').textContent = 'Save failed. Copy your note before closing.';
      }
    });

    $('notes-copy-btn').addEventListener('click', async () => {
      const txt = $('notes-textarea').value;
      if (!txt.trim()) return;
      try {
        await navigator.clipboard.writeText(txt);
        $('notes-updated').textContent = 'Copied to clipboard';
      } catch {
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

    $('goal-target-preset').addEventListener('change', async () => {
      const custom = $('goal-target-custom');
      if ($('goal-target-preset').value === 'custom') {
        custom.classList.remove('is-hidden');
        await LCFP.Goals.setDailyTarget(custom.value);
      } else {
        custom.classList.add('is-hidden');
        await LCFP.Goals.setDailyTarget($('goal-target-preset').value);
      }
      await renderGoalsTab();
    });

    $('goal-target-custom').addEventListener('change', async () => {
      await LCFP.Goals.setDailyTarget($('goal-target-custom').value);
      await renderGoalsTab();
    });

    // Settings: Rating Prefs
    $('save-rating-prefs-btn').addEventListener('click', async () => {
      const fields = [...document.querySelectorAll('.form-grid input')].filter(
        (x) => x instanceof HTMLInputElement
      );
      if (
        fields.some((input) => !input.value || !input.reportValidity()) ||
        +fields[1].value > +fields[2].value ||
        +fields[2].value > +fields[3].value
      )
        return notify('Check the rating and use increasing thresholds.');
      currentSettings = await LCFP.Storage.saveSettings({
        ratingPrefs: {
          targetRating: Number($('pref-target-rating').value),
          comfortableDelta: Number($('pref-comfort-delta').value),
          suitableDelta: Number($('pref-suitable-delta').value),
          challengingDelta: Number($('pref-challenge-delta').value)
        }
      });
      notify('Rating preferences saved.');
      if (currentSlug) await renderProblemTab(context);
    });

    // Settings: Shortcuts
    $('save-shortcuts-btn').addEventListener('click', async () => {
      const nextShortcuts = {};
      for (const item of SHORTCUT_ITEMS) {
        const raw = $(`sc-${item.key}`).value;
        nextShortcuts[item.key] =
          LCFP.Shortcuts.normalizeCombo(raw) || LCFP.Storage.DEFAULT_SHORTCUTS[item.key];
      }
      if (new Set(Object.values(nextShortcuts)).size !== SHORTCUT_ITEMS.length)
        return notify('Choose a different combination for each action.');
      currentSettings = await LCFP.Storage.saveSettings({ shortcuts: nextShortcuts });
      notify('Keyboard shortcuts saved.');
      await renderSettingsTab();
    });

    // Settings: Refresh Dataset
    $('refresh-dataset-btn').addEventListener('click', async () => {
      $('refresh-dataset-btn').disabled = true;
      $('cache-status-text').textContent = 'Refreshing dataset...';
      try {
        await LCFP.RatingService.ensureLoaded(true);
      } catch {
        $('cache-status-text').textContent = 'Refresh failed. Local ratings are still available.';
        return;
      } finally {
        $('refresh-dataset-btn').disabled = false;
      }
      if (context) context.ratingInfo = await LCFP.RatingService.getProblemRating(currentSlug);
      notify('Ratings refreshed.');
      await renderCache();
      if (currentSlug) renderSummary(context, await LCFP.RatingService.getProblemRating(currentSlug));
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
      notify('Exported JSON backup.');
    });

    // Settings: Import JSON
    $('import-data-input').addEventListener('change', async () => {
      const file = $('import-data-input').files && $('import-data-input').files[0];
      if (!file) return;
      try {
        if (file.size > 10 * 1024 * 1024) return notify('Backup exceeds 10 MB.');
        if (!confirm('Replace all local practice data and settings with this backup?')) return;
        const text = await file.text();
        const res = await LCFP.Storage.importAllData(text);
        if (!res.ok) {
          notify(`Import failed: ${res.error}`);
        } else {
          notify('Data imported successfully.');
          await boot();
        }
      } catch (err) {
        notify(`Import failed: ${err.message}`);
      } finally {
        $('import-data-input').value = '';
      }
    });

    // Settings: Reset Settings
    $('reset-settings-btn').addEventListener('click', async () => {
      currentSettings = await LCFP.Storage.resetSettings();
      notify('Settings reset to defaults.');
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
      localStorage.removeItem('lcfp_popup_theme');
      LCFP.RatingService.invalidate();
      $('delete-all-confirm').classList.add('is-hidden');
      notify('All local data deleted.');
      await boot();
    });
  }

  async function boot() {
    currentSettings = await LCFP.Storage.getSettings();

    let savedTheme = null;
    try {
      savedTheme = localStorage.getItem('lcfp_popup_theme');
    } catch {
      // Browser storage may be disabled. The in-memory theme still works.
    }

    let pageCtx = null;
    currentSlug = null;
    revealedSpoilers = [];
    if (chrome.tabs && chrome.tabs.query) {
      const tabs = await new Promise((resolve) =>
        chrome.tabs.query({ active: true, currentWindow: true }, resolve)
      );
      const tab = tabs && tabs[0];
      if (tab) {
        activeTabId = tab.id;
        currentSlug = extractSlugFromUrl(tab.url);
        if (currentSlug || !tab.url) {
          pageCtx = await sendToActiveTab({ type: 'LCFP_GET_PAGE_CONTEXT' });
          // Keyboard activation may not grant activeTab. Only accept a validated problem route.
          if (!tab.url && LCFP.CompanyTags.problemURL(pageCtx?.slug)) currentSlug = pageCtx.slug;
          if (currentSlug && pageCtx?.slug !== currentSlug) {
            pageCtx = null;
            notify('Reload this LeetCode tab to reconnect page controls.');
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

    context = pageCtx;
    renderDisplayAndModes();
    await Promise.all([renderProblemTab(pageCtx), renderSavedTab(), renderGoalsTab(), renderSettingsTab()]);
    $('loading').hidden = true;
    document.querySelector('main').hidden = false;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    initTabs();
    bindEvents();
    chrome.storage.onChanged.addListener(async (changes, area) => {
      const update = changes[LCFP.Storage.STORAGE_KEYS.RATING_CACHE];
      if (area !== 'local' || !update?.newValue || !currentSettings) return;
      await renderCache();
      if (!currentSlug) return;
      LCFP.RatingService.invalidate();
      const info = await LCFP.RatingService.getProblemRating(currentSlug);
      if (context) context.ratingInfo = info;
      renderSummary(context, info);
      $('related-list').replaceChildren();
      if ($('related-list').closest('details').open) await renderRelatedProblems();
    });
    try {
      await boot();
    } catch {
      $('loading').hidden = true;
      const retry = document.createElement('button');
      retry.textContent = 'Local data unavailable. Retry';
      retry.onclick = () => location.reload();
      document.querySelector('main').replaceChildren(retry);
      document.querySelector('main').hidden = false;
    }
  });
})();
