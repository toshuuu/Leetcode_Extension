(function (app) {
  'use strict';
  const { CompanyTags } = app;
  const $ = (id) => /** @type {PopupControl} */ (document.getElementById(id));
  let index;
  function search() {
    if (!index) return;
    const box = $('matches');
    box.replaceChildren();
    const results = index.search($('company-query').value, $('difficulty').value);
    if (!results.length) box.textContent = 'No matching reports in this collection.';
    for (const record of results.slice(0, 50)) {
      const link = document.createElement('a');
      link.href = record.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'list-item';
      link.textContent = record.title;
      const meta = document.createElement('small');
      meta.textContent = record.company + ' · ' + record.difficulty;
      link.append(meta);
      box.append(link);
    }
  }

  async function open(slug, meta, enabled) {
    $('source').hidden = $('explorer').hidden = true;
    $('reports').hidden = !enabled;
    $('insight-tags').replaceChildren();
    $('report-detail').hidden = true;
    $('insight-count').textContent = '';
    const personal = $('personal-companies-list').closest('details');
    personal.open = !enabled;
    if (!enabled) return;
    $('insight-problem').textContent = meta.title;
    const diff = $('insight-diff');
    diff.textContent = meta.difficulty || 'Unknown';
    diff.className = 'badge badge-' + diff.textContent.toLowerCase();
    diff.hidden = $('prob-diff').hidden;
    $('insight-count').textContent = 'Loading local reports…';
    try {
      index = await CompanyTags.loadCommunityDataset();
      const reports = index.bySlug(slug);
      $('insight-count').textContent = reports.length
        ? reports.length + (reports.length === 1 ? ' company' : ' companies')
        : 'No company information available for this problem. Other interviews may not be covered.';
      for (const record of reports) {
        const tag = document.createElement('button');
        tag.className = 'label-chip is-selected';
        tag.textContent = record.company;
        tag.title = 'Explore reports from ' + record.company;
        tag.setAttribute('aria-expanded', 'false');
        tag.setAttribute('aria-controls', 'report-detail');
        tag.onclick = () => {
          const open = tag.getAttribute('aria-expanded') !== 'true';
          for (const sibling of $('insight-tags').children) sibling.setAttribute('aria-expanded', 'false');
          tag.setAttribute('aria-expanded', String(open));
          $('report-detail').hidden = !open;
          $('report-detail').textContent =
            record.company + ' · Interview reported ' + record.date + ' · Matched by problem description';
          $('company-query').value = record.company;
          $('difficulty').value = '';
          search();
        };
        $('insight-tags').append(tag);
      }
      $('source').hidden = $('explorer').hidden = false;
      $('company-query').value = reports[0]?.company || '';
      $('difficulty').value = '';
      search();
    } catch {
      $('insight-count').textContent = 'Company insights are temporarily unavailable.';
    }
  }
  $('company-query').oninput = search;
  $('difficulty').onchange = search;
  window.LCFocusPlus.Insights = { open };
})(window.LCFocusPlus);
