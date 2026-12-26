(function (root) {
  'use strict';

  /** @type {FocusModules} */
  const LCFP = (root.LCFocusPlus = root.LCFocusPlus || {});

  function extractProblemSlug(pathname) {
    const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
    const match = path.match(
      /^\/(?:(?:virtual-)?contest\/[^/]+\/(?:virtual\/)?)?problems\/([a-z0-9-]+)(?:\/|$)/i
    );
    if (!match) return null;
    const slug = match[1].toLowerCase();
    if (slug === 'all' || slug === 'tag' || slug === 'constructor' || slug.length > 256) return null;
    return slug;
  }

  function isContestRoute(pathname, search) {
    const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
    const query = search !== undefined ? search : typeof window !== 'undefined' ? window.location.search : '';
    if (
      /^\/(?:virtual-)?contest\/[^/]+\/(?:virtual\/)?problems\/[a-z0-9-]+(?:\/|$)/i.test(path)
    ) {
      return true;
    }
    return /^\/problems\/[a-z0-9-]+(?:\/|$)/i.test(path) && /[?&](?:contest|virtual)=/i.test(query);
  }

  function isVirtualContestRoute(pathname, search) {
    const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
    const query = search !== undefined ? search : typeof window !== 'undefined' ? window.location.search : '';
    return (
      /^\/(?:virtual-contest\/[^/]+\/|contest\/[^/]+\/virtual\/)problems\/[a-z0-9-]+(?:\/|$)/i.test(
        path
      ) || /[?&]virtual=/i.test(query)
    );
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

    // The Navigation API observes page-world history changes from the isolated world.
    if (window.navigation) window.navigation.addEventListener('currententrychange', checkRoute);
    else pollTimer = window.setInterval(checkRoute, 1000);

    window.addEventListener('popstate', checkRoute);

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
        window.navigation?.removeEventListener('currententrychange', checkRoute);
      }
    };
  }

  LCFP.Navigation = {
    extractProblemSlug,
    isContestRoute,
    isVirtualContestRoute,
    createNavigator
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LCFP.Navigation;
  }
})(typeof window !== 'undefined' ? window : globalThis);
