/* Bloom navigation gate and viewport handling; no writes to Supabase. */
(() => {
  const loading = document.getElementById('bloomLoading');
  async function authorize() {
    try {
      const db = window.supabase.createClient(window.MOON_CONFIG.url,window.MOON_CONFIG.key,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}});
      const {data,error}=await db.auth.getUser();
      if(error||!data?.user){location.replace(new URL('index.html',document.baseURI));return}
      window.MoonGameRecords?.bind(db,data.user.id);
      document.body.classList.remove('bloom-locked');loading.hidden=true;
      db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.replace(new URL('index.html',document.baseURI))});
    } catch {
      loading.textContent='Connection unavailable. ';
      const link=document.createElement('a');link.href='index.html';link.textContent='Return to entrance / العودة إلى المدخل';loading.append(link);
    }
  }
  const terminal=document.getElementById('secretTerminal');
  if(terminal && window.visualViewport){
    const adapt=()=>{
      terminal.style.setProperty('--terminal-height', Math.max(100,visualViewport.height-16)+'px');
      if(terminal.open && terminal.contains(document.activeElement) && document.activeElement.tagName==='INPUT')document.activeElement.scrollIntoView({block:'nearest'});
    };
    visualViewport.addEventListener('resize',adapt);adapt();
  }
  authorize();
})();
