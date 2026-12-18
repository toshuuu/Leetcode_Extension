(function (root) {
  'use strict';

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
  let currentLabels = [];
  let currentNote = null;
  let domObserver = null;
  let applyDebounceTimer = null;
  let timerTickInterval = null;
  let shortcutHandle = null;
  let navigatorHandle = null;
  let noteDrawerSaveTimer = null;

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
        if (!t || t.nodeType !== 1) return false;
        if (t.closest && (t.closest('#lcfp-info-bar') || t.closest('#lcfp-bottom-bar') || t.closest('#lcfp-quick-notes-drawer') || t.closest('#lcfp-focus-indicator'))) {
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
    if (currentTimerState && currentTimerState.running) {
      timerTickInterval = setInterval(() => {
        const ms = LCFP.Timer.computeElapsedMs(currentTimerState, Date.now());
        LCFP.ProblemInfo.updateTimerPill(LCFP.Timer.formatDuration(ms), true);
      }, 1000);
    }
  }

  async function saveProblemMetaSnapshot(slug, domMeta, ratingInfo) {
    if (!slug || !LCFP.Storage) return;
    const all = await LCFP.Storage.getBucket(LCFP.Storage.STORAGE_KEYS.PROBLEM_META, {});
    all[slug] = {
      slug,
      title: (domMeta && domMeta.title) || (ratingInfo && ratingInfo.title) || slug,
      difficulty: (domMeta && domMeta.difficulty) || (ratingInfo && ratingInfo.difficulty) || null,
      rating: ratingInfo && typeof ratingInfo.rating === 'number' ? ratingInfo.rating : null,
      contestName: ratingInfo ? ratingInfo.contestName : null,
      contestNumber: ratingInfo ? ratingInfo.contestNumber : null,
      position: ratingInfo ? ratingInfo.position : null,
      topicTags: (domMeta && domMeta.topicTags && domMeta.topicTags.length)
        ? domMeta.topicTags
        : (ratingInfo && ratingInfo.topicTags ? ratingInfo.topicTags : []),
      updatedAt: new Date().toISOString()
    };
    await LCFP.Storage.setBucket(LCFP.Storage.STORAGE_KEYS.PROBLEM_META, all);
  }

  function refreshPageState() {
    if (!currentSlug || !currentSettings) return;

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
        timerRunning: Boolean(currentTimerState && currentTimerState.running)
      },
      {
        onToggleFocus: toggleFocusMode,
        onToggleSpoiler: toggleSpoilerMode,
        onToggleTimer: toggleProblemTimer
      }
    );

    LCFP.ProblemInfo.renderBottomBar(
      {
        slug: currentSlug,
        labels: currentLabels,
        note: currentNote
      },
      {
        onSaveNote: async (slug, content) => {
          const saved = await LCFP.Notes.saveNote(
            slug,
            content,
            (currentDomMeta && currentDomMeta.title) || slug
          );
          currentNote = saved;
          return saved;
        }
      }
    );

    LCFP.ElementController.applyVisibilityAndModes(currentSettings);
  }

  async function initForSlug(slug) {
    currentSlug = slug;
    LCFP.ElementController.resetRevealedOnNavigation();
    closeQuickNotesDrawer();

    if (!slug) {
      stopDomObserver();
      LCFP.ProblemInfo.removeInfoBar();
      if (timerTickInterval !== null) {
        clearInterval(timerTickInterval);
        timerTickInterval = null;
      }
      return;
    }

    currentSettings = await LCFP.Storage.getSettings();
    currentRatingInfo = await LCFP.RatingService.getProblemRating(slug);
    currentTimerState = await LCFP.Timer.getTimerState(slug);
    currentLabels = await LCFP.Labels.getProblemLabels(slug);
    currentNote = await LCFP.Notes.getNote(slug);

    if (currentSettings.timerSettings && currentSettings.timerSettings.autoStart && !currentTimerState.running) {
      currentTimerState = await LCFP.Timer.startTimer(slug);
    }

    currentDomMeta = LCFP.ProblemInfo.extractDomProblemMetadata(slug);
    await saveProblemMetaSnapshot(slug, currentDomMeta, currentRatingInfo);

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
    currentTimerState = await LCFP.Timer.toggleTimer(currentSlug);
    const ms = LCFP.Timer.computeElapsedMs(currentTimerState, Date.now());
    LCFP.ProblemInfo.updateTimerPill(LCFP.Timer.formatDuration(ms), currentTimerState.running);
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
    const note = await LCFP.Notes.getNote(currentSlug);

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
    statusSpan.textContent = note && note.updatedAt
      ? `Saved ${LCFP.Notes.formatLastEdited(note.updatedAt)}`
      : 'Auto-saves locally';
    foot.appendChild(statusSpan);

    textarea.addEventListener('input', () => {
      statusSpan.textContent = 'Saving...';
      if (noteDrawerSaveTimer) clearTimeout(noteDrawerSaveTimer);
      noteDrawerSaveTimer = setTimeout(async () => {
        const saved = await LCFP.Notes.saveNote(
          currentSlug,
          textarea.value,
          (currentDomMeta && currentDomMeta.title) || currentSlug
        );
        statusSpan.textContent = saved
          ? `Saved ${LCFP.Notes.formatLastEdited(saved.updatedAt)}`
          : 'Cleared';
      }, 300);
    });

    drawer.appendChild(head);
    drawer.appendChild(textarea);
    drawer.appendChild(foot);
    document.body.appendChild(drawer);
    textarea.focus();
  }

  // Click-to-reveal individual blurred spoilers on the page
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target && e.target.closest ? e.target.closest('.lcfp-spoiler-blur') : null;
      if (!target) return;
      const key = target.getAttribute('data-lcfp-spoiler-key');
      if (key) {
        e.preventDefault();
        e.stopPropagation();
        LCFP.ElementController.revealSpoiler(key);
        LCFP.ProblemInfo.renderBottomBar(
      {
        slug: currentSlug,
        labels: currentLabels,
        note: currentNote
      },
      {
        onSaveNote: async (slug, content) => {
          const saved = await LCFP.Notes.saveNote(
            slug,
            content,
            (currentDomMeta && currentDomMeta.title) || slug
          );
          currentNote = saved;
          return saved;
        }
      }
    );

    LCFP.ElementController.applyVisibilityAndModes(currentSettings);
      }
    },
    true
  );

  // Keyboard shortcuts
  shortcutHandle = LCFP.Shortcuts.createShortcutListener(
    () => (currentSettings ? currentSettings.shortcuts : LCFP.Storage.DEFAULT_SHORTCUTS),
    {
      toggleFocus: toggleFocusMode,
      toggleSpoiler: toggleSpoilerMode,
      toggleRating: toggleRatingVisibility,
      openNotes: toggleQuickNotesDrawer,
      toggleTimer: toggleProblemTimer,
      openPopup: () => {
        if (chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ type: 'LCFP_OPEN_POPUP' });
        }
      }
    }
  );

  // Storage sync listener
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      if (changes[LCFP.Storage.STORAGE_KEYS.SETTINGS]) {
        currentSettings = LCFP.Storage.mergeDefaults(
          LCFP.Storage.DEFAULT_SETTINGS,
          changes[LCFP.Storage.STORAGE_KEYS.SETTINGS].newValue
        );
        refreshPageState();
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.LABELS] && currentSlug) {
        const all = changes[LCFP.Storage.STORAGE_KEYS.LABELS].newValue || {};
        currentLabels = all[currentSlug] && Array.isArray(all[currentSlug].labels) ? all[currentSlug].labels : [];
        refreshPageState();
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.NOTES] && currentSlug) {
        const all = changes[LCFP.Storage.STORAGE_KEYS.NOTES].newValue || {};
        currentNote = all[currentSlug] || null;
        refreshPageState();
      }
      if (changes[LCFP.Storage.STORAGE_KEYS.TIMERS] && currentSlug) {
        const timers = changes[LCFP.Storage.STORAGE_KEYS.TIMERS].newValue || {};
        currentTimerState = timers[currentSlug] || { elapsedMs: 0, running: false, startedAt: null };
        const ms = LCFP.Timer.computeElapsedMs(currentTimerState, Date.now());
        LCFP.ProblemInfo.updateTimerPill(LCFP.Timer.formatDuration(ms), currentTimerState.running);
        updateTimerTick();
      }
    });
  }

  // Runtime message listener for popup queries and spoiler actions
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || typeof msg !== 'object') return false;

      if (msg.type === 'LCFP_GET_PAGE_CONTEXT') {
        const domMeta = currentSlug ? LCFP.ProblemInfo.extractDomProblemMetadata(currentSlug) : null;
        sendResponse({
          ok: true,
          slug: currentSlug,
          domMeta,
          ratingInfo: currentRatingInfo,
          revealedSpoilers: LCFP.ElementController.getRevealedSpoilers(),
          theme: LCFP.ProblemInfo.detectTheme()
        });
        return false;
      }

      if (msg.type === 'LCFP_REVEAL_ALL_SPOILERS') {
        LCFP.ElementController.revealAllSpoilers();
        LCFP.ProblemInfo.renderBottomBar(
      {
        slug: currentSlug,
        labels: currentLabels,
        note: currentNote
      },
      {
        onSaveNote: async (slug, content) => {
          const saved = await LCFP.Notes.saveNote(
            slug,
            content,
            (currentDomMeta && currentDomMeta.title) || slug
          );
          currentNote = saved;
          return saved;
        }
      }
    );

    LCFP.ElementController.applyVisibilityAndModes(currentSettings);
        sendResponse({ ok: true, revealedSpoilers: LCFP.ElementController.getRevealedSpoilers() });
        return false;
      }

      if (msg.type === 'LCFP_HIDE_ALL_SPOILERS') {
        LCFP.ElementController.hideAllSpoilersAgain();
        LCFP.ProblemInfo.renderBottomBar(
      {
        slug: currentSlug,
        labels: currentLabels,
        note: currentNote
      },
      {
        onSaveNote: async (slug, content) => {
          const saved = await LCFP.Notes.saveNote(
            slug,
            content,
            (currentDomMeta && currentDomMeta.title) || slug
          );
          currentNote = saved;
          return saved;
        }
      }
    );

    LCFP.ElementController.applyVisibilityAndModes(currentSettings);
        sendResponse({ ok: true, revealedSpoilers: [] });
        return false;
      }

      if (msg.type === 'LCFP_REVEAL_ONE_SPOILER' && msg.key) {
        LCFP.ElementController.revealSpoiler(msg.key);
        LCFP.ProblemInfo.renderBottomBar(
      {
        slug: currentSlug,
        labels: currentLabels,
        note: currentNote
      },
      {
        onSaveNote: async (slug, content) => {
          const saved = await LCFP.Notes.saveNote(
            slug,
            content,
            (currentDomMeta && currentDomMeta.title) || slug
          );
          currentNote = saved;
          return saved;
        }
      }
    );

    LCFP.ElementController.applyVisibilityAndModes(currentSettings);
        sendResponse({ ok: true, revealedSpoilers: LCFP.ElementController.getRevealedSpoilers() });
        return false;
      }

      return false;
    });
  }

  // SPA Navigation
  navigatorHandle = LCFP.Navigation.createNavigator(({ slug, slugChanged }) => {
    if (slugChanged) {
      initForSlug(slug);
    }
  });

  window.addEventListener('beforeunload', () => {
    stopDomObserver();
    if (timerTickInterval !== null) clearInterval(timerTickInterval);
    if (shortcutHandle) shortcutHandle.destroy();
    if (navigatorHandle) navigatorHandle.destroy();
  });

  // Initial boot
  const initialSlug = LCFP.Navigation.extractProblemSlug(window.location.pathname);
  initForSlug(initialSlug);
})(typeof window !== 'undefined' ? window : globalThis);
