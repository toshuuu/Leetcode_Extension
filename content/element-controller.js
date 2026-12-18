(function (root) {
  'use strict';

  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  const revealedSpoilers = new Set();

  function isProtectedEditorOrAction(el) {
    if (!el || el.nodeType !== 1) return false;
    if (
      el.id === 'lcfp-info-bar' ||
      el.querySelector('#lcfp-info-bar') ||
      el.classList.contains('lcfp-capsule-host') ||
      el.matches('.monaco-editor, #editor, [data-e2e-locator="console-run-button"], [data-e2e-locator="console-submit-button"]') ||
      el.querySelector('.monaco-editor, #editor, [data-e2e-locator="console-run-button"], [data-e2e-locator="console-submit-button"]')
    ) {
      return true;
    }
    return false;
  }

  function findDifficultyElements() {
    const results = new Set();
    const candidates = document.querySelectorAll(
      '[diff], [data-difficulty], div.text-difficulty-easy, div.text-difficulty-medium, div.text-difficulty-hard, span.text-difficulty-easy, span.text-difficulty-medium, span.text-difficulty-hard'
    );
    candidates.forEach((el) => {
      if (!el.closest('#lcfp-info-bar') && !isProtectedEditorOrAction(el)) {
        results.add(el);
      }
    });

    if (results.size === 0) {
      const allLeaves = document.querySelectorAll('div, span');
      for (const el of allLeaves) {
        if (el.closest('#lcfp-info-bar') || el.children.length > 0) continue;
        const txt = (el.textContent || '').trim();
        if (txt === 'Easy' || txt === 'Medium' || txt === 'Hard') {
          if (!el.closest('[data-track-load="description_content"]') && !isProtectedEditorOrAction(el)) {
            results.add(el);
          }
        }
      }
    }
    return Array.from(results);
  }

  function findByTextHeading(keywords, { exact = false, maxContainerDepth = 2 } = {}) {
    const results = new Set();
    const lowerKeys = keywords.map((k) => k.toLowerCase());
    const els = document.querySelectorAll('a, button, div, span, p, h1, h2, h3, h4');

    for (const el of els) {
      if (el.closest('#lcfp-info-bar') || el.closest('#lcfp-toast')) continue;
      if (el.children.length > 3) continue;
      const txt = (el.textContent || '').trim().toLowerCase();
      if (!txt || txt.length > 60) continue;

      const matched = exact
        ? lowerKeys.some((k) => txt === k)
        : lowerKeys.some((k) => txt === k || txt.startsWith(k + ' ') || txt.startsWith(k + ':'));

      if (!matched) continue;

      // Walk up slightly to find the meaningful accordion/tab/pill container
      let target = el;
      for (let i = 0; i < maxContainerDepth; i++) {
        if (!target.parentElement) break;
        const parent = target.parentElement;
        if (isProtectedEditorOrAction(parent)) break;
        if (
          parent.matches('[role="tab"], .flexlayout__tab_button, [data-headlessui-state], .border-b, .rounded-lg') ||
          (parent.children.length <= 2)
        ) {
          target = parent;
        } else {
          break;
        }
      }
      if (!isProtectedEditorOrAction(target)) {
        results.add(target);
      }
    }
    return Array.from(results);
  }

  function findTopicTagsElements() {
    const results = new Set();
    document.querySelectorAll('a[href^="/tag/"], [data-cy="topic-tag"], [class*="topic-tag"]').forEach((el) => {
      if (el.closest('#lcfp-info-bar') || isProtectedEditorOrAction(el)) return;
      results.add(el);
      const container = el.closest('[data-headlessui-state]') || el.parentElement;
      if (container && !container.closest('#lcfp-info-bar') && !isProtectedEditorOrAction(container)) {
        results.add(container);
      }
    });
    // Also catch LeetCode's "Topics" pill button and collapsible "Topics" accordion header/body
    findByTextHeading(['Topics', 'Related Topics'], { exact: true, maxContainerDepth: 3 }).forEach((el) => {
      if (!el.closest('#lcfp-info-bar') && !isProtectedEditorOrAction(el)) {
        results.add(el);
      }
    });
    return Array.from(results);
  }

  function findAcceptanceRateElements() {
    const results = new Set();
    const els = document.querySelectorAll('div, span');
    for (const el of els) {
      if (el.closest('#lcfp-info-bar') || el.children.length > 2) continue;
      const txt = (el.textContent || '').trim();
      if (/^Acceptance Rate$/i.test(txt) || /^\d+(\.\d+)?%$/.test(txt)) {
        const container = el.parentElement;
        if (container && /Acceptance/i.test(container.textContent || '') && !isProtectedEditorOrAction(container)) {
          results.add(container);
        }
      }
    }
    return Array.from(results);
  }

  function findHintsElements() {
    const results = new Set();
    const els = document.querySelectorAll('div, span, button');
    for (const el of els) {
      if (el.closest('#lcfp-info-bar') || el.children.length > 2) continue;
      const txt = (el.textContent || '').trim();
      if (/^Hint(\s+\d+)?$/i.test(txt)) {
        const container = el.closest('[data-headlessui-state]') || el.closest('.border-b') || el.parentElement;
        if (container && !isProtectedEditorOrAction(container)) {
          results.add(container);
        }
      }
    }
    return Array.from(results);
  }

  function findEditorialElements() {
    const results = new Set();
    document.querySelectorAll('#editorial_tab, #solutions_tab, [data-layout-path*="editorial"], [data-layout-path*="solution"]').forEach((el) => {
      if (!isProtectedEditorOrAction(el)) results.add(el);
    });
    findByTextHeading(['Editorial', 'Solutions'], { exact: true, maxContainerDepth: 2 }).forEach((el) => {
      const tab = el.closest('.flexlayout__tab_button') || el.closest('[role="tab"]') || el;
      if (!isProtectedEditorOrAction(tab)) results.add(tab);
    });
    return Array.from(results);
  }

  function findDiscussionElements() {
    const results = new Set();
    document.querySelectorAll('#discuss_tab, [data-layout-path*="discuss"]').forEach((el) => {
      if (!isProtectedEditorOrAction(el)) results.add(el);
    });
    findByTextHeading(['Discussion', 'Discuss'], { exact: false, maxContainerDepth: 2 }).forEach((el) => {
      if (!el.closest('[data-track-load="description_content"]') && !isProtectedEditorOrAction(el)) {
        results.add(el);
      }
    });
    return Array.from(results);
  }

  function findSimilarQuestionsElements() {
    const results = new Set();
    findByTextHeading(['Similar Questions'], { exact: true, maxContainerDepth: 2 }).forEach((el) => results.add(el));
    return Array.from(results);
  }

  function findPremiumCompanyElements() {
    const results = new Set();
    const els = document.querySelectorAll('div, button, a, span');
    for (const el of els) {
      if (el.closest('#lcfp-info-bar') || isProtectedEditorOrAction(el)) continue;
      if (el.children.length > 3) continue;
      const txt = (el.textContent || '').trim();
      if (txt === 'Companies') {
        const pill = el.closest('[class*="rounded-full"], [class*="cursor-pointer"], button, a') || el;
        if (!pill.closest('#lcfp-info-bar') && !isProtectedEditorOrAction(pill)) {
          results.add(pill);
        }
      }
    }

    // Also hide the Premium Debugger button (to the left of the Run button)
    const runBtn = document.querySelector('[data-e2e-locator="console-run-button"]');
    if (runBtn && runBtn.parentElement) {
      const siblings = Array.from(runBtn.parentElement.children);
      for (const sib of siblings) {
        if (sib === runBtn || isProtectedEditorOrAction(sib)) continue;
        const aria = (sib.getAttribute('aria-label') || '').toLowerCase();
        const title = (sib.getAttribute('title') || '').toLowerCase();
        const hasBugSvg = Boolean(sib.querySelector('svg[data-icon="bug"], svg[class*="bug"], path[d*="M19"]'));
        if (aria.includes('debug') || title.includes('debug') || hasBugSvg || sib.matches('[data-e2e-locator*="debug"]')) {
          results.add(sib);
        }
      }
    }
    document.querySelectorAll('[data-e2e-locator*="debug"], button[aria-label*="Debug" i]').forEach((el) => {
      if (!isProtectedEditorOrAction(el)) results.add(el);
    });

    return Array.from(results);
  }

  function findNavbarExtrasElements() {
    const results = new Set();
    const nav = document.querySelector('nav') || document.querySelector('#ide-top-btns')?.closest('div[class*="h-"]');
    if (!nav) return [];

    // Hide Premium upsell, notifications, streak, promo icons, and top-nav distractions
    nav.querySelectorAll(
      'a[href*="/subscribe"], [data-e2e-locator*="notification"], [data-e2e-locator*="streak"], [aria-label*="Notification"], [aria-label*="Streak"], [aria-label*="Premium"], [aria-label*="Daily Question"]'
    ).forEach((el) => {
      if (!isProtectedEditorOrAction(el)) results.add(el);
    });

    // Also hide the right-side utility cluster (promo tree, grid, bell, streak, timer, avatar, Premium) and center AI/Note buttons in the top navbar
    const navChildren = Array.from(nav.children);
    for (const child of navChildren) {
      if (isProtectedEditorOrAction(child)) continue;
      // Keep the very first child only if it's the logo/problem-list link; hide promo/utility clusters
      const txt = (child.textContent || '').trim();
      if (/Premium/i.test(txt) || child.querySelector('a[href*="/subscribe"]')) {
        results.add(child);
      }
    }

    // Center AI / Note shortcut buttons in top bar
    nav.querySelectorAll('button, a').forEach((btn) => {
      if (isProtectedEditorOrAction(btn)) return;
      const txt = (btn.textContent || '').trim();
      const aria = (btn.getAttribute('aria-label') || '').trim();
      if (
        txt === 'Premium' ||
        /^(Note|AI|Ask AI|Assistant|Daily Question|Prev|Next|Shuffle|Notifications|Streak)$/i.test(aria) ||
        /^(Daily Question)$/i.test(txt)
      ) {
        const wrapper = btn.closest('a, button') || btn;
        if (!isProtectedEditorOrAction(wrapper)) results.add(wrapper);
      }
    });

    return Array.from(results);
  }

  function findDescriptionContainer() {
    return (
      document.querySelector('[data-track-load="description_content"]') ||
      document.querySelector('.elfjS') ||
      null
    );
  }

  function tagExamplesAndConstraints() {
    const desc = findDescriptionContainer();
    if (!desc) return { examples: [], constraints: [] };

    const examples = [];
    const constraints = [];
    const children = Array.from(desc.children);
    let currentSection = null;

    for (const child of children) {
      const text = (child.textContent || '').trim();
      if (/^Example\s*\d*\s*:/i.test(text) || child.querySelector('strong.example')) {
        currentSection = 'examples';
      } else if (/^Constraints\s*:/i.test(text)) {
        currentSection = 'constraints';
      } else if (/^(Follow[- ]up|Note)\s*:/i.test(text)) {
        currentSection = null;
      }

      if (currentSection === 'examples') {
        examples.push(child);
      } else if (currentSection === 'constraints') {
        constraints.push(child);
      }
    }

    return { examples, constraints };
  }

  function clearAllClasses() {
    document.querySelectorAll('.lcfp-hidden').forEach((el) => el.classList.remove('lcfp-hidden'));
    document.querySelectorAll('.lcfp-spoiler-blur').forEach((el) => {
      el.classList.remove('lcfp-spoiler-blur');
      el.removeAttribute('data-lcfp-spoiler-key');
    });
    document.documentElement.classList.remove('lcfp-focus-active');
  }

  function applyVisibilityAndModes(settings) {
    if (!settings) return;
    clearAllClasses();

    const vis = settings.visibility || {};
    const focus = settings.focusMode || {};
    const spoiler = settings.spoilerMode || {};
    const focusEnabled = Boolean(focus.enabled);
    const spoilerEnabled = Boolean(spoiler.enabled);

    if (focusEnabled) {
      document.documentElement.classList.add('lcfp-focus-active');
    }

    const shouldHide = (visKey, focusKey) => {
      if (vis[visKey] === false) return true;
      if (focusEnabled && focusKey && focus[focusKey]) return true;
      return false;
    };

    const shouldBlur = (spoilerKey) => {
      return spoilerEnabled && spoiler[spoilerKey] && !revealedSpoilers.has(spoilerKey);
    };

    const applyToElements = (elements, visKey, focusKey, spoilerKey) => {
      const hide = shouldHide(visKey, focusKey);
      const blur = !hide && spoilerKey && shouldBlur(spoilerKey);

      for (const el of elements) {
        if (!el || isProtectedEditorOrAction(el)) continue;
        if (hide) {
          el.classList.add('lcfp-hidden');
        } else if (blur) {
          el.classList.add('lcfp-spoiler-blur');
          el.setAttribute('data-lcfp-spoiler-key', spoilerKey);
        }
      }
    };

    // 1. Page DOM elements
    applyToElements(findDifficultyElements(), 'difficulty', 'hideDifficulty', 'difficulty');
    applyToElements(findTopicTagsElements(), 'topicTags', 'hideTopicTags', 'topicTags');
    applyToElements(findAcceptanceRateElements(), 'acceptanceRate', 'hideAcceptanceRate', 'acceptanceRate');
    applyToElements(findHintsElements(), 'hints', 'hideHints', 'hints');
    applyToElements(findEditorialElements(), 'editorial', 'hideEditorial', 'editorial');
    applyToElements(findDiscussionElements(), 'discussion', 'hideDiscussion', null);
    applyToElements(findSimilarQuestionsElements(), 'similarQuestions', 'hideSimilarQuestions', 'similarQuestions');
    applyToElements(findPremiumCompanyElements(), 'premiumCompanies', 'hidePremiumCompanies', null);

    if (focusEnabled && focus.hideNavbarExtras) {
      for (const el of findNavbarExtrasElements()) {
        if (el && !isProtectedEditorOrAction(el)) {
          el.classList.add('lcfp-hidden');
        }
      }
    }

    // 2. Description, Examples, Constraints
    const desc = findDescriptionContainer();
    if (desc && !isProtectedEditorOrAction(desc)) {
      if (vis.description === false) {
        desc.classList.add('lcfp-hidden');
      } else {
        const { examples, constraints } = tagExamplesAndConstraints();
        applyToElements(examples, 'examples', 'hideExamples', null);
        applyToElements(constraints, 'constraints', 'hideConstraints', null);
      }
    }

    // 3. Info bar elements (rating, contestInfo, difficulty inside bar)
    const infoBar = document.getElementById('lcfp-info-bar');
    if (infoBar) {
      const ratingChip = infoBar.querySelector('[data-lcfp-part="rating"]');
      const contestChip = infoBar.querySelector('[data-lcfp-part="contestInfo"]');
      const diffChip = infoBar.querySelector('[data-lcfp-part="difficulty"]');

      if (ratingChip) applyToElements([ratingChip], 'rating', 'hideRating', 'rating');
      if (contestChip) applyToElements([contestChip], 'contestInfo', 'hideContestInfo', null);
      if (diffChip) applyToElements([diffChip], 'difficulty', 'hideDifficulty', 'difficulty');
    }
  }

  function revealSpoiler(key) {
    if (!key) return;
    revealedSpoilers.add(key);
  }

  function revealAllSpoilers() {
    ['difficulty', 'rating', 'topicTags', 'acceptanceRate', 'hints', 'editorial', 'similarQuestions'].forEach((k) => {
      revealedSpoilers.add(k);
    });
  }

  function hideAllSpoilersAgain() {
    revealedSpoilers.clear();
  }

  function getRevealedSpoilers() {
    return Array.from(revealedSpoilers);
  }

  function resetRevealedOnNavigation() {
    revealedSpoilers.clear();
  }

  LCFP.ElementController = {
    applyVisibilityAndModes,
    revealSpoiler,
    revealAllSpoilers,
    hideAllSpoilersAgain,
    getRevealedSpoilers,
    resetRevealedOnNavigation,
    isProtectedEditorOrAction
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.ElementController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
