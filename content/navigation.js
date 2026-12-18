(function (root) {
  'use strict';

  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function extractProblemSlug(pathname) {
    const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
    const match = path.match(/^\/problems\/([a-z0-9-]+)(?:\/|$)/i);
    if (!match) return null;
    const slug = match[1].toLowerCase();
    if (slug === 'all' || slug === 'tag') return null;
    return slug;
  }

  function createNavigator(onRouteChange) {
    let lastUrl = window.location.href;
    let lastSlug = extractProblemSlug(window.location.pathname);
    let pollTimer = null;
    let destroyed = false;

    function checkRoute() {
      if (destroyed) return;
      const currentUrl = window.location.href;
      const currentSlug = extractProblemSlug(window.location.pathname);
      if (currentUrl !== lastUrl || currentSlug !== lastSlug) {
        const prevSlug = lastSlug;
        lastUrl = currentUrl;
        lastSlug = currentSlug;
        onRouteChange({
          url: currentUrl,
          slug: currentSlug,
          prevSlug,
          slugChanged: currentSlug !== prevSlug
        });
      }
    }

    const origPushState = history.pushState;
    const origReplaceState = history.replaceState;

    history.pushState = function (...args) {
      const result = origPushState.apply(this, args);
      setTimeout(checkRoute, 0);
      return result;
    };

    history.replaceState = function (...args) {
      const result = origReplaceState.apply(this, args);
      setTimeout(checkRoute, 0);
      return result;
    };

    window.addEventListener('popstate', checkRoute);
    pollTimer = window.setInterval(checkRoute, 800);

    return {
      getCurrentSlug: () => extractProblemSlug(window.location.pathname),
      checkNow: checkRoute,
      destroy() {
        destroyed = true;
        window.removeEventListener('popstate', checkRoute);
        if (pollTimer !== null) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        if (history.pushState !== origPushState) {
          history.pushState = origPushState;
        }
        if (history.replaceState !== origReplaceState) {
          history.replaceState = origReplaceState;
        }
      }
    };
  }

  LCFP.Navigation = {
    extractProblemSlug,
    createNavigator
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Navigation;
  }
})(typeof window !== 'undefined' ? window : globalThis);
