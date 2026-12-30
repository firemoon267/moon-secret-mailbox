/* Optional approximate time totals. Names are fixed UI feature identifiers,
   never typed text, a mailbox category, a conversation or a private mood choice.
   The backend rechecks M11's own preferences for every write. */
(()=>{
 'use strict';
 const script=document.currentScript;
 let room=script?.dataset.room||location.pathname.split('/').pop().replace('.html','')||'index';
 if(['index','login','classic-login'].includes(room))room='entrance';
 if(room==='chapter')room='academy';
 const knownRooms=['entrance','welcome','reception','mailbox','mood','hug','surprise','nonsense','private','academy','delivery'];
 const db=supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true}});
 let enabled=false,detailed=false,recipient=false,uid=null,busy=false,refresher=false;
 let pending=new Map(),lastInput=performance.now(),lastTick=performance.now();
 const $=id=>document.getElementById(id);
 const open=id=>{const n=$(id);return n?.open?n:null};
 // Existing game and login calls remain harmless, but the dashboard now uses time only.
 window.MoonObserve={event:async()=>{}};
 function detail(){
  if(!detailed)return ['',''];
  if(room==='academy'){
   const panel=open('panel');if(!panel)return ['',''];
   if(panel.classList.contains('readingActive')&&/^[0-9]$/.test(panel.dataset.moonBook||''))return ['book',panel.dataset.moonBook];
   if(panel.classList.contains('libraryActive')||panel.classList.contains('coverActive'))return ['activity','book_library'];
   if(['examinations','academic_journey','golden_keepsakes'].includes(panel.dataset.moonActivity))return ['activity',panel.dataset.moonActivity];
  }
  if(room==='delivery'){
   const contents=open('contents');const k=contents?.dataset.kind;
   const item=['daily_mission','moon_weather','daily_nonsense','mission_archive'][Number(k)];
   if(contents&&k!==undefined&&item)return ['activity',item];
  }
  if(room==='nonsense'){
   const game=open('game'),item=game?.dataset.game;
   if(['memory','puzzle','catch','dice','sense','recall','moon','quiz'].includes(item))return ['game',item];
  }
  if(room==='private'){
   const game=$('game');
   if(game&&!game.hidden)return ['game','moonstream'];
   if(open('secretTerminal'))return ['activity','secret_terminal'];
  }
  if(room==='mailbox'&&open('letter')?.classList.contains('reading-letter'))return ['activity','letter_reading'];
  return ['',''];
 }
 function visibleRoom(){
  if(document.visibilityState!=='visible'||!document.hasFocus()||document.body.classList.contains('bloom-locked'))return false;
  const main=$('room');
  if(main?.hidden){
   const game=$('game');if(!(room==='private'&&game&&!game.hidden))return false;
  }
  const notice=$('bloomLoading');if(notice&&!notice.hidden&&getComputedStyle(notice).display!=='none')return false;
  return true;
 }
 function onInput(){if(document.visibilityState==='visible')lastInput=performance.now()}
 for(const name of ['pointerdown','keydown','touchstart','scroll','wheel'])window.addEventListener(name,onInput,{capture:true,passive:true});
 function tick(){
  const now=performance.now(),elapsed=Math.min(1.5,Math.max(0,(now-lastTick)/1000));lastTick=now;
  if(!enabled||!recipient||!knownRooms.includes(room)||!visibleRoom())return;
  const [scope,item]=detail(),key=scope+'|'+item;
  // Reading can involve a longer stretch without a touch; neither mode counts background time.
  if(now-lastInput>(scope==='book'?300000:120000))return;
  const old=pending.get(key)||{scope,item,seconds:0};
  old.seconds+=elapsed;pending.set(key,old);
 }
 async function flush(){
  if(busy||!enabled||!recipient||!uid||!pending.size)return;
  busy=true;
  try{
   // Split by feature, up to 30 seconds each; never retry uncertain deliveries.
   for(const [key,value] of [...pending.entries()]){
    if(!enabled||!recipient)break;
    const whole=Math.floor(value.seconds);if(whole<=0)continue;
    value.seconds-=whole;
    if(value.seconds<0.0001)pending.delete(key);
    for(let left=whole;left>0;left-=30){
     if(!enabled||!recipient)break;
     const scope=detailed?value.scope:null,item=detailed?value.item:null;
     const {data,error}=await db.rpc('moon_observe_duration',{p_room:room,p_scope:scope||null,p_item:item||null,p_seconds:Math.min(left,30)});
     if(error||data!==true){enabled=false;detailed=false;pending.clear();break}
    }
   }
  }catch{pending.clear()}finally{busy=false}
 }
 async function refresh(first=false){
  if(refresher)return;refresher=true;
  try{
   const {data,error}=await db.auth.getUser(),nextUid=data?.user?.id;
   if(error||!nextUid){enabled=detailed=recipient=false;pending.clear();return}
   if(uid!==nextUid||first){
    uid=nextUid;window.BloomAtmosphere?.setAccount(uid);
    const role=await db.rpc('moon_mailbox_recipient_status');
    recipient=!role.error&&role.data?.is_recipient===true;
    pending.clear();
   }
   if(!recipient){enabled=detailed=false;return}
   const r=await db.from('moon_observatory_preferences').select('enabled,detailed_enabled').eq('user_id',uid).maybeSingle();
   enabled=!r.error&&r.data?.enabled===true;
   detailed=enabled&&r.data?.detailed_enabled===true;
   if(!enabled)pending.clear();
  }catch{enabled=detailed=false;pending.clear()}finally{refresher=false}
 }
 document.addEventListener('visibilitychange',()=>{lastTick=performance.now();if(document.visibilityState==='visible'){onInput();refresh()}else flush()});
 window.addEventListener('focus',()=>{lastTick=performance.now();onInput();refresh()});
 window.addEventListener('pagehide',()=>flush());
 db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){enabled=detailed=recipient=false;pending.clear();uid=null}});
 (async()=>{
  await refresh(true);
  // Preserve the original world's Privacy settings shortcut and clear login flag.
  if(uid&&room==='reception'&&!location.pathname.includes('/aurora/')&&!location.pathname.includes('/bloom/')){
   const a=document.createElement('a');a.href='privacy.html';a.textContent='Privacy settings · إعدادات الخصوصية';a.style.cssText='position:fixed;bottom:4px;right:4px;z-index:1000;background:#123d2e;color:#ffe3a0;padding:5px;font:12px Arial';document.body.append(a)
  }
  try{sessionStorage.removeItem('moon-login-pending')}catch{}
  lastTick=performance.now();setInterval(tick,1000);setInterval(flush,10000);setInterval(()=>refresh(),30000);
 })().catch(()=>{});
})();
