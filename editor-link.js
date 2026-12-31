(() => {
  // A shared editor has no room of its own. Carry the originating world in
  // every navigation link, rather than relying on stale browser-wide state.
  const current = new URL(location.href);
  const bloomRoom = new URL('bloom/private.html', document.baseURI);
  const terminalTabs = document.querySelector('.terminalTabs');

  if (terminalTabs) {
    // Both private rooms load this script. Bloom's <base> points to the
    // website root, so compare the real page URL, not document.baseURI.
    const inBloom = current.pathname === bloomRoom.pathname;
    const desk = new URL('editor.html', document.baseURI);
    if (inBloom) desk.searchParams.set('world', 'bloom');

    (async () => {
      try {
        const db = supabase.createClient(MOON_CONFIG.url, MOON_CONFIG.key, {
          auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true }
        });
        const { data, error } = await db.rpc('moon_can_publish');
        if (error || !data) return;
        const button = document.createElement('button');
        button.textContent = 'Private Writing Desk · مكتب القمر الخاص';
        button.onclick = () => { location.href = desk.href; };
        terminalTabs.append(button);
        if(inBloom){
          const pillow=document.getElementById('observatoryPillow');
          if(pillow){
            pillow.hidden=false;
            pillow.onclick=()=>{location.href=new URL('observatory.html?world=bloom&from=pillow',document.baseURI).href};
            db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')pillow.hidden=true});
          }
        }
      } catch {}
    })();
    return;
  }

  // Shared admin pages: keep the existing original-world default. Only a
  // known Bloom entry can opt into the Bloom return route.
  const inBloom = current.searchParams.get('world') === 'bloom';
  if (!inBloom) return;
  const deskObservatory=document.getElementById('deskObservatoryLink');if(deskObservatory)deskObservatory.hidden=true;

  const sharedPages = new Set(['editor.html', 'welcome-editor.html', 'observatory.html', 'exam-editor.html']);
  for (const link of document.querySelectorAll('a[href]')) {
    const target = link.getAttribute('href');
    if (target === 'private.html') {
      link.setAttribute('href', 'bloom/private.html');
    } else if (sharedPages.has(target)) {
      const destination = new URL(target, document.baseURI);
      destination.searchParams.set('world', 'bloom');
      link.setAttribute('href', destination.href);
    }
  }
})();
