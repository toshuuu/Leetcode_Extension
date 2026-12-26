(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function extractFromDom() {
    // Only read visible DOM elements from the currently loaded page
    const resultSelectors = [
      '[data-e2e-locator="submission-result"]',
      '[data-cy="submission-result"]',
      'span[class*="text-green"]',
      'span[class*="text-red"]'
    ];

    let latestResult = null;
    for (const sel of resultSelectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = (el.textContent || '').trim();
        if (
          /^(Accepted|Wrong Answer|Time Limit Exceeded|Memory Limit Exceeded|Runtime Error|Compile Error|Output Limit Exceeded)$/i.test(
            text
          )
        ) {
          latestResult = text;
          break;
        }
      }
    }

    // Check submission rows if the user is on the Submissions tab or has submission table rendered
    const rows = Array.from(document.querySelectorAll('[data-e2e-locator="submission-row"]')).filter(
      (row) => {
        const txt = row.textContent || '';
        return /(Accepted|Wrong Answer|Time Limit Exceeded|Runtime Error|Compile Error|Memory Limit Exceeded)/i.test(
          txt
        );
      }
    );

    if (!latestResult && rows.length === 0) {
      // Check if problem shows a solved badge on the page
      const solvedBadge = document.querySelector('[data-e2e-locator="solved-icon"]');
      if (!solvedBadge) {
        return { available: false };
      }
      return {
        available: true,
        totalAttempts: null,
        latestResult: 'Accepted',
        lastAttemptedDate: null,
        accepted: true
      };
    }

    let lastAttemptedDate = null;
    if (rows.length > 0) {
      const firstRowText = (rows[0].textContent || '').trim();
      if (!latestResult) {
        const m = firstRowText.match(
          /(Accepted|Wrong Answer|Time Limit Exceeded|Runtime Error|Compile Error|Memory Limit Exceeded)/i
        );
        if (m) latestResult = m[1];
      }
      const dateMatch = firstRowText.match(
        /(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}\b|\b\d+\s+(?:second|minute|hour|day|month|year)s?\s+ago\b|\bJust now\b)/i
      );
      if (dateMatch) {
        lastAttemptedDate = dateMatch[1];
      }
    }

    return {
      available: Boolean(latestResult),
      totalAttempts: rows.length > 0 ? rows.length : null,
      latestResult: latestResult || null,
      lastAttemptedDate,
      accepted: latestResult ? /^Accepted$/i.test(latestResult) : false
    };
  }

  LCFP.SubmissionSummary = { extractFromDom };
})(window);
