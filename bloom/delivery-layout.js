/* Presentation only. Daily content, authentication, reset, editor preview,
   uploads and all database operations are handled by the shared delivery.js. */
(() => {
  const byId = id => document.getElementById(id);
  const dialog = byId('contents');
  const viewport = window.visualViewport;
  function updateViewport() {
    if (!viewport) return;
    dialog.style.setProperty('--vv-height', viewport.height + 'px');
    dialog.style.setProperty('--vv-top', viewport.offsetTop + 'px');
  }
  if (viewport) {
    viewport.addEventListener('resize', updateViewport);
    viewport.addEventListener('scroll', updateViewport);
    updateViewport();
  }
  // Keep the illustrated time plaque compact; the shared clock remains in KSA.
  function shortDate() {
    byId('short-date').textContent = new Intl.DateTimeFormat('en-GB', {
      day: '2-digit', month: 'short', timeZone: 'Asia/Riyadh'
    }).format(new Date()) + ' · السعودية';
  }
  new MutationObserver(shortDate).observe(byId('date'), {childList:true,characterData:true,subtree:true});
  shortDate();

  function bilingual(el) {
    if (!el || el.childElementCount) return;
    const parts = el.textContent.split(' / ');
    if (parts.length !== 2) return;
    const arabic = document.createElement('small');
    arabic.lang = 'ar'; arabic.dir = 'rtl'; arabic.textContent = parts[1];
    el.replaceChildren(document.createTextNode(parts[0]), arabic);
  }
  for (const id of ['mission-count','mission-status']) {
    const el = byId(id);
    new MutationObserver(() => bilingual(el)).observe(el,{childList:true,subtree:true,characterData:true});
    bilingual(el);
  }
  const stamps = byId('mission-stamps');
  function decorateStamps() {
    if (stamps.childElementCount || !stamps.textContent.trim()) return;
    const values = stamps.textContent.split(' · ');
    stamps.replaceChildren(...values.map(value => {
      const s = document.createElement('span');
      s.className = 'stamp'; s.textContent = value; return s;
    }));
  }
  new MutationObserver(decorateStamps).observe(stamps,{childList:true});
  decorateStamps();
  const history = byId('mission-history');
  function decorateHistory() {
    for (const detail of history.querySelectorAll('details')) {
      const prompt = detail.querySelector('p');
      // Shared code writes the Arabic prompt first, if present, then the user's own response.
      if (prompt && !prompt.hasAttribute('dir')) {
        prompt.dir = 'auto'; prompt.classList.add('archive-prompt');
        if (/[\u0600-\u06ff]/.test(prompt.textContent)) prompt.lang = 'ar';
      }
      detail.querySelectorAll('button').forEach(bilingual);
      detail.querySelectorAll('img').forEach(img => {img.alt = 'Submitted picture · الصورة المرسلة';});
      detail.querySelectorAll('p:not(.archive-prompt)').forEach(p => {p.dir = 'auto';});
    }
  }
  new MutationObserver(decorateHistory).observe(history,{childList:true,subtree:true});
  decorateHistory();
  function decoratePreview() {
    const buttons = dialog.querySelectorAll('.admin-preview button');
    const translations = ['السابق','اليوم','التالي'];
    buttons.forEach((b,i) => {
      if (b.childElementCount || !translations[i]) return;
      const ar = document.createElement('small'); ar.lang='ar'; ar.dir='rtl'; ar.textContent=translations[i];
      b.append(ar);
    });
    const label = dialog.querySelector('.admin-preview > small');
    bilingual(label);
  }
  new MutationObserver(decoratePreview).observe(dialog,{childList:true,subtree:true});
  decoratePreview();
  // The original handler resets scroll position when opening a new activity.
  // Focus the close button to avoid Safari automatically opening the keyboard.
  document.querySelectorAll('.hotspot').forEach(button => button.addEventListener('click', () => {
    if (dialog.open) byId('close').focus({preventScroll:true});
  }));
})();
