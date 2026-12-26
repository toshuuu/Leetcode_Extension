(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function getRelatedProblems(currentProblem, allProblems, limit = 5) {
    if (!currentProblem || !currentProblem.slug || !Array.isArray(allProblems) || allProblems.length === 0) {
      return {
        items: [],
        reason: 'Not enough problem metadata is available to suggest related problems.'
      };
    }

    const currentSlug = currentProblem.slug.toLowerCase();
    const currentTags = new Set((currentProblem.topicTags || []).map((t) => String(t).toLowerCase()));
    const currentRating = typeof currentProblem.rating === 'number' ? currentProblem.rating : null;
    const currentDiff = currentProblem.difficulty ? String(currentProblem.difficulty).toLowerCase() : null;

    if (currentTags.size === 0 && currentRating === null && !currentDiff) {
      return {
        items: [],
        reason: 'Topic tags, rating, and difficulty data are unavailable for the current problem.'
      };
    }

    const scored = [];

    for (const candidate of allProblems) {
      if (!candidate || !candidate.slug) continue;
      if (candidate.slug.toLowerCase() === currentSlug) continue;

      const candTags = Array.isArray(candidate.topicTags) ? candidate.topicTags : [];
      const sharedTags = candTags.filter((t) => currentTags.has(String(t).toLowerCase()));

      let score = 0;

      // Shared topic tags (strongest signal)
      if (sharedTags.length > 0) {
        score += sharedTags.length * 30;
      }

      // Similar numerical rating
      if (currentRating !== null && typeof candidate.rating === 'number') {
        const diff = Math.abs(candidate.rating - currentRating);
        if (diff <= 100) score += 25;
        else if (diff <= 250) score += 15;
        else if (diff <= 400) score += 6;
      }

      // Similar LeetCode difficulty
      if (currentDiff && candidate.difficulty && String(candidate.difficulty).toLowerCase() === currentDiff) {
        score += 12;
      }

      // Only include meaningful matches (at least 1 shared tag or close rating + same difficulty)
      if (
        sharedTags.length > 0 ||
        (currentRating !== null &&
          typeof candidate.rating === 'number' &&
          Math.abs(candidate.rating - currentRating) <= 250)
      ) {
        scored.push({
          slug: candidate.slug,
          title: candidate.title || candidate.slug,
          difficulty: candidate.difficulty || null,
          rating: typeof candidate.rating === 'number' ? candidate.rating : null,
          sharedTags,
          url: `https://leetcode.com/problems/${candidate.slug}/`,
          score
        });
      }
    }

    scored.sort((a, b) => b.score - a.score || (a.rating || 9999) - (b.rating || 9999));
    const top = scored.slice(0, limit);

    if (top.length === 0) {
      return {
        items: [],
        reason: 'No sufficiently similar problems found in the local dataset for this problem.'
      };
    }

    return { items: top, reason: null };
  }

  LCFP.Recommendations = {
    getRelatedProblems
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Recommendations;
  }
})(typeof window !== 'undefined' ? window : globalThis);
