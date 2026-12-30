// Publisher-only writing desk, with explicit Aurora navigation.
(async () => {
  const tabs = document.querySelector('.terminalTabs');
  if (!tabs) return;
  try {
    const db = supabase.createClient(MOON_CONFIG.url, MOON_CONFIG.key, {
      auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true }
    });
    const { data, error } = await db.rpc('moon_can_publish');
    if (error || !data) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.append('Private Writing Desk');
    const arabic = document.createElement('small');
    arabic.lang = 'ar'; arabic.dir = 'rtl'; arabic.textContent = 'مكتب القمر الخاص';
    button.append(arabic);
    button.onclick = () => { location.href = new URL('aurora/editor.html', document.baseURI).href; };
    tabs.append(button);
    const pillow=document.getElementById('observatoryPillow');
    if(pillow){pillow.hidden=false;pillow.onclick=()=>{location.href=new URL('aurora/observatory.html?from=pillow',document.baseURI).href};db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')pillow.hidden=true})}

  } catch {}
})();
