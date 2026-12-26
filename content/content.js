(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  if (LCFP._contentInitialized) {
    return;
  }
  LCFP._contentInitialized = true;

  let currentSlug = null;
  let currentSettings = null;
  let currentRatingInfo = null;
  let currentDomMeta = null;
  let currentTimerState = { elapsedMs: 0, running: false, startedAt: null };
  let currentContestStats = null;
  let currentLabels = [];
  let currentNote = null;
  let domObserver = null;
  let applyDebounceTimer = null;
  let timerTickInterval = null;
  let shortcutHandle = null;
  let navigatorHandle = null;
  let generation = 0;
  let lastShiftAt = 0;

  function scheduleApply() {
    if (applyDebounceTimer !== null) {
      clearTimeout(applyDebounceTimer);
    }
    applyDebounceTimer = setTimeout(() => {
      applyDebounceTimer = null;
      refreshPageState();
    }, 200);
  }

  function startDomObserver() {
    stopDomObserver();
    const target = document.querySelector('#__next') || document.querySelector('main') || document.body;
    if (!target) return;

    domObserver = new MutationObserver((mutations) => {
      // Ignore mutations caused solely by our own info bar or quick-notes drawer
      const relevant = mutations.some((m) => {
        const t = m.target;
        if (!(t instanceof Element) || t.closest('.monaco-editor,#editor')) return false;
        if (
          t.closest &&
          (t.closest('#lcfp-info-bar') ||
            t.closest('#lcfp-bottom-bar') ||
            t.closest('#lcfp-quick-notes-drawer') ||
            t.closest('#lcfp-focus-indicator'))
        ) {
          return false;
        }
        return true;
      });
      if (relevant) {
        scheduleApply();
      }
    });

    domObserver.observe(target, { childList: true, subtree: true });
  }

  function stopDomObserver() {
    if (domObserver) {
      domObserver.disconnect();
      domObserver = null;
    }
    if (applyDebounceTimer !== null) {
      clearTimeout(applyDebounceTimer);
      applyDebounceTimer = null;
    }
  }

  function updateTimerTick() {
    if (timerTickInterval !== null) {
      clearInterval(timerTickInterval);
      timerTickInterval = null;
    }
    if (!document.hidden && currentTimerState && currentTimerState.running) {
      timerTickInterval = setInterval(() => {
        const ms = LCFP.Timer.computeElapsedMs(currentTimerState, Date.now());
        LCFP.ProblemInfo.updateTimerPill(
          LCFP.Timer.formatDuration(ms),
          true,
          ms,
          currentSettings,
          currentRatingInfo
        );
      }, 1000);
    }
  }

  async function handleFocusLeave(kind) {
    if (!currentSlug || !currentSettings || !LCFP.Contest) return;
    if (!LCFP.Contest.isContestActive(currentSettings)) return;
    const now = Date.now();
    // Coalesce blur + visibilitychange fired together on a single tab/window switch.
    if (now - lastShiftAt < 400) return;
    lastShiftAt = now;
    currentContestStats = await LCFP.Contest.recordShift(currentSlug, kind, now);
    refreshPageState();
  }

  async function handleFocusReturn() {
    if (!currentSlug || !currentContestStats || !currentContestStats.lastLeftAt || !LCFP.Contest) return;
    currentContestStats = await LCFP.Contest.recordReturn(currentSlug, Date.now());
    refreshPageState();
  }

  document.addEventListener('visibilitychange', () => {
    updateTimerTick();
    if (document.hidden) {
      handleFocusLeave('tab');
    } else {
      handleFocusReturn();
    }
  });

  window.addEventListener('blur', () => {
    if (!document.hidden) {
      handleFocusLeave('window');
    }
  });

  window.addEventListener('focus', () => {
    handleFocusReturn();
  });
  function refreshPageState() {
    if (!currentSlug || !currentSettings) return;
    if (!chrome.runtime?.id) {
      stopDomObserver();
      clearInterval(timerTickInterval);
      return;
    }

    currentDomMeta = LCFP.ProblemInfo.extractDomProblemMetadata(currentSlug);
    const ms = LCFP.Timer.computeElapsedMs(currentTimerState, Date.now());
    const timerDisplay = LCFP.Timer.formatDuration(ms);

    LCFP.ProblemInfo.renderInfoBar(
      {
        slug: currentSlug,
        ratingInfo: currentRatingInfo,
        domMeta: currentDomMeta,
        settings: currentSettings,
        timerDisplay,
        timerRunning: Boolean(currentTimerState && currentTimerState.running),
        contestStats: currentContestStats
      },
      {
        onToggleFocus: toggleFocusMode,
        onToggleSpoiler: toggleSpoilerMode,
        onToggleContest: toggleContestMode,
        onToggleTimer: toggleProblemTimer
      }
    );
    LCFP.ProblemInfo.updateTimerPill(
      timerDisplay,
      Boolean(currentTimerState && currentTimerState.running),
      ms,
      currentSettings,
      currentRatingInfo
    );

    LCFP.ProblemInfo.renderBottomBar({
      slug: currentSlug,
      labels: currentLabels,
      note: currentNote,
      title: currentDomMeta.title
    });
    LCFP.ElementController.applyVisibilityAndModes(currentSettings);
  }

  async function initForSlug(slug) {
    const version = ++generation;
    stopDomObserver();
    clearInterval(timerTickInterval);
    LCFP.ElementController.clearAllClasses();
    LCFP.ProblemInfo.removeInfoBar();
    currentSettings = null;
    currentTimerState = { elapsedMs: 0, running: false, startedAt: null };
    currentContestStats = null;
    currentDomMeta = currentRatingInfo = currentNote = null;
    currentSlug = slug;
    LCFP.ElementController.resetRevealedOnNavigation();
    closeQuickNotesDrawer();

    if (!slug) return;
    const [settings, rating, timer, contestStats, labels, note] = await Promise.all([
      LCFP.Storage.getSettings(),
      LCFP.RatingService.getProblemRating(slug),
      LCFP.Timer.getTimerState(slug),
      LCFP.Contest.getStats(slug),
      LCFP.Labels.getProblemLabels(slug),
      LCFP.Notes.getNote(slug)
    ]);
    if (version !== generation) return;
    const state =
      settings.timerSettings.autoStart && !timer.running ? await LCFP.Timer.startTimer(slug) : timer;
    if (version !== generation) return;
    currentSettings = settings;
    currentRatingInfo = rating;
    currentTimerState = state;
    currentContestStats = contestStats;
    currentLabels = labels;
    currentNote = note;
    currentDomMeta = LCFP.ProblemInfo.extractDomProblemMetadata(slug);

    refreshPageState();
    updateTimerTick();
    startDomObserver();
  }

  async function toggleFocusMode() {
    if (!currentSettings) currentSettings = await LCFP.Storage.getSettings();
    const nextEnabled = !currentSettings.focusMode.enabled;
    currentSettings = await LCFP.Storage.saveSettings({
      focusMode: { enabled: nextEnabled }
    });
    refreshPageState();
  }

  async function toggleSpoilerMode() {
    if (!currentSettings) currentSettings = await LCFP.Storage.getSettings();
    const nextEnabled = !currentSettings.spoilerMode.enabled;
    if (nextEnabled) {
      LCFP.ElementController.hideAllSpoilersAgain();
    }
    currentSettings = await LCFP.Storage.saveSettings({
      spoilerMode: { enabled: nextEnabled }
    });
    refreshPageState();
  }

  async function toggleContestMode() {
    if (!currentSettings) currentSettings = await LCFP.Storage.getSettings();
    const nextEnabled = !currentSettings.contestMode?.enabled;
    currentSettings = await LCFP.Storage.saveSettings({
      contestMode: { enabled: nextEnabled }
    });
    refreshPageState();
  }

  async function toggleRatingVisibility() {
    if (!currentSettings) currentSettings = await LCFP.Storage.getSettings();
    const nextVisible = currentSettings.visibility.rating === false;
    currentSettings = await LCFP.Storage.saveSettings({
      visibility: { rating: nextVisible }
    });
    refreshPageState();
  }

  async function toggleProblemTimer() {
    if (!currentSlug) return;
    const slug = currentSlug;
    const state = await LCFP.Timer.toggleTimer(slug);
    if (slug !== currentSlug) return;
    currentTimerState = state;
    const ms = LCFP.Timer.computeElapsedMs(currentTimerState, Date.now());
    LCFP.ProblemInfo.updateTimerPill(
      LCFP.Timer.formatDuration(ms),
      currentTimerState.running,
      ms,
      currentSettings,
      currentRatingInfo
    );
    updateTimerTick();
  }

  function closeQuickNotesDrawer() {
    const existing = document.getElementById('lcfp-quick-notes-drawer');
    if (existing) existing.remove();
  }

  async function toggleQuickNotesDrawer() {
    if (!currentSlug) return;
    const existing = document.getElementById('lcfp-quick-notes-drawer');
    if (existing) {
      existing.remove();
      return;
    }

    const theme = LCFP.ProblemInfo.detectTheme();
    const slug = currentSlug;
    const note = await LCFP.Notes.getNote(slug);
    if (slug !== currentSlug || document.getElementById('lcfp-quick-notes-drawer')) return;

    const drawer = document.createElement('div');
    drawer.id = 'lcfp-quick-notes-drawer';
    drawer.setAttribute('data-theme', theme);
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'Quick Notes');

    const head = document.createElement('div');
    head.className = 'lcfp-drawer-head';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = 'Quick Notes';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close notes');
    closeBtn.className = 'lcfp-pill-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', closeQuickNotesDrawer);
    head.appendChild(titleSpan);
    head.appendChild(closeBtn);

    const textarea = document.createElement('textarea');
    textarea.placeholder = 'Write your approach, edge cases, or complexity notes...';
    textarea.value = note ? note.content : '';

    const foot = document.createElement('div');
    foot.className = 'lcfp-drawer-foot';
    const statusSpan = document.createElement('span');
    statusSpan.textContent =
      note && note.updatedAt ? `Saved ${LCFP.Notes.formatLastEdited(note.updatedAt)}` : 'Auto-saves locally';
    foot.appendChild(statusSpan);

    LCFP.ProblemInfo.bindEditor(textarea, statusSpan, slug, currentDomMeta?.title);
    drawer.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeQuickNotesDrawer();
    });
    drawer.appendChild(head);
    LCFP.ProblemInfo.mountEditor(drawer, textarea);
    drawer.appendChild(foot);
    document.body.appendChild(drawer);
    textarea.focus();
  }

  // Click-to-reveal individual blurred spoilers on the page
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target.closest('.lcfp-spoiler-blur') : null;
      if (!target || !e.isTrusted) return;
      const key = target.getAttribute('data-lcfp-spoiler-key');
      if (key) {
        e.preventDefault();
        e.stopPropagation();
        LCFP.ElementController.revealSpoiler(key);
        LCFP.ElementController.applyVisibilityAndModes(currentSettings);
      }
    },
    true
  );

  // Keyboard shortcuts
  shortcutHandle = LCFP.Shortcuts.createShortcutListener(() => currentSlug && currentSettings?.shortcuts, {
    toggleFocus: toggleFocusMode,
    toggleSpoiler: toggleSpoilerMode,
    toggleRating: toggleRatingVisibility,
    openNotes: toggleQuickNotesDrawer,
    toggleTimer: toggleProblemTimer,
    openPopup: () => {
      if (chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'LCFP_OPEN_POPUP' }).catch(reportError);
      }
    }
  });

  // Storage sync listener
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      if (changes[LCFP.Storage.STORAGE_KEYS.RATING_CACHE]) {
        LCFP.RatingService.invalidate();
        const slug = currentSlug;
        if (slug && changes[LCFP.Storage.STORAGE_KEYS.RATING_CACHE].newValue) {
          LCFP.RatingService.getProblemRating(slug)
            .then((info) => {
              if (slug === currentSlug) {
                currentRatingInfo = info;
                refreshPageState();
              }
            })
            .catch(reportError);
        } else currentRatingInfo = null;
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.SETTINGS]) {
        currentSettings = LCFP.Storage.mergeDefaults(
          LCFP.Storage.DEFAULT_SETTINGS,
          changes[LCFP.Storage.STORAGE_KEYS.SETTINGS].newValue
        );
        refreshPageState();
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.LABELS] && currentSlug) {
        const all = changes[LCFP.Storage.STORAGE_KEYS.LABELS].newValue || {};
        currentLabels =
          all[currentSlug] && Array.isArray(all[currentSlug].labels) ? all[currentSlug].labels : [];
        refreshPageState();
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.NOTES] && currentSlug) {
        const all = changes[LCFP.Storage.STORAGE_KEYS.NOTES].newValue || {};
        currentNote = all[currentSlug] || null;
        if (!currentNote && !changes[LCFP.Storage.STORAGE_KEYS.NOTES].newValue) closeQuickNotesDrawer();
        if (currentSettings)
          LCFP.ProblemInfo.renderBottomBar({
            slug: currentSlug,
            labels: currentLabels,
            note: currentNote,
            title: currentDomMeta?.title
          });
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.TIMERS] && currentSlug) {
        const timers = changes[LCFP.Storage.STORAGE_KEYS.TIMERS].newValue || {};
        currentTimerState = timers[currentSlug] || { elapsedMs: 0, running: false, startedAt: null };
        const ms = LCFP.Timer.computeElapsedMs(currentTimerState, Date.now());
        LCFP.ProblemInfo.updateTimerPill(
          LCFP.Timer.formatDuration(ms),
          currentTimerState.running,
          ms,
          currentSettings,
          currentRatingInfo
        );
        updateTimerTick();
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.CONTEST_STATS] && currentSlug) {
        const all = changes[LCFP.Storage.STORAGE_KEYS.CONTEST_STATS].newValue || {};
        currentContestStats = all[currentSlug] || LCFP.Contest.emptyStats();
        refreshPageState();
      }
    });
  }

  // Runtime message listener for popup queries and spoiler actions
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (
        _sender.id !== chrome.runtime.id ||
        _sender.url !== chrome.runtime.getURL('popup/popup.html') ||
        !msg ||
        typeof msg !== 'object'
      )
        return false;

      if (msg.type === 'LCFP_GET_PAGE_CONTEXT') {
        const domMeta = currentSlug ? LCFP.ProblemInfo.extractDomProblemMetadata(currentSlug) : null;
        sendResponse({
          ok: true,
          slug: currentSlug,
          domMeta,
          submission: LCFP.SubmissionSummary.extractFromDom(),
          ratingInfo: currentRatingInfo,
          contestStats: currentContestStats,
          isContestRoute: LCFP.Navigation.isContestRoute(window.location.pathname),
          revealedSpoilers: LCFP.ElementController.getRevealedSpoilers(),
          theme: LCFP.ProblemInfo.detectTheme()
        });
        return false;
      }

      if (msg.type === 'LCFP_REVEAL_ALL_SPOILERS') {
        LCFP.ElementController.revealAllSpoilers();
        LCFP.ElementController.applyVisibilityAndModes(currentSettings);
        sendResponse({ ok: true, revealedSpoilers: LCFP.ElementController.getRevealedSpoilers() });
        return false;
      }

      if (msg.type === 'LCFP_HIDE_ALL_SPOILERS') {
        LCFP.ElementController.hideAllSpoilersAgain();
        LCFP.ElementController.applyVisibilityAndModes(currentSettings);
        sendResponse({ ok: true, revealedSpoilers: [] });
        return false;
      }

      if (
        msg.type === 'LCFP_REVEAL_ONE_SPOILER' &&
        Object.hasOwn(LCFP.Storage.DEFAULT_SPOILER_CONFIG, msg.key)
      ) {
        LCFP.ElementController.revealSpoiler(msg.key);
        LCFP.ElementController.applyVisibilityAndModes(currentSettings);
        sendResponse({ ok: true, revealedSpoilers: LCFP.ElementController.getRevealedSpoilers() });
        return false;
      }

      return false;
    });
  }

  function reportError() {
    const bar = document.getElementById('lcfp-info-bar');
    if (bar) bar.textContent = 'Focus+ could not sync. Reload the page and check local storage.';
    else console.warn('Focus+ could not initialize. Reload this page.');
  }

  // SPA Navigation
  navigatorHandle = LCFP.Navigation.createNavigator(({ slug, slugChanged }) => {
    if (slugChanged) {
      initForSlug(slug).catch(reportError);
    }
  });

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    stopDomObserver();
    if (timerTickInterval !== null) clearInterval(timerTickInterval);
    if (shortcutHandle) shortcutHandle.destroy();
    if (navigatorHandle) navigatorHandle.destroy();
  });

  // Initial boot
  const initialSlug = LCFP.Navigation.extractProblemSlug(window.location.pathname);
  initForSlug(initialSlug).catch(reportError);
})(typeof window !== 'undefined' ? window : globalThis);
