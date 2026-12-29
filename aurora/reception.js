/* The existing auth/session and original room routes are retained. Only navigation presentation changes. */
const rooms=[
  {en:'The Secret Mailbox',ar:'صندوق الرسائل السرية',href:'aurora/mailbox.html',art:'bloom/assets/mirror-mailbox.webp'},
  {en:'Emergency Mood Rescue',ar:'قسم إنقاذ المزاج',href:'aurora/mood.html',art:'bloom/assets/mirror-clinic.webp'},
  {en:'The Surprise Room',ar:'غرفة المفاجآت',href:'aurora/surprise.html',art:'bloom/assets/mirror-surprise.webp'},
  {en:'The Hug Station',ar:'محطة الأحضان',href:'aurora/hug.html',art:'bloom/assets/mirror-hug.webp'},
  {en:'Daily Delivery Station',ar:'محطة البريد اليومي',href:'aurora/delivery.html',art:'bloom/assets/mirror-delivery.webp'},
  {en:'The Nonsense Department',ar:'قسم السخافة',href:'aurora/nonsense.html',art:'bloom/assets/mirror-nonsense.webp'},
  {en:'Moon’s Private Room',ar:'غرفة القمر الخاصة',href:'aurora/private.html',art:'aurora/assets/private-symbol.webp'},
];
const greetings=[
 ['Finally! My favourite source of overtime.','أخيرًا! مصدري المفضل للعمل الإضافي.',2],
 ['You’re here! Pretend I was working.','لقد وصلت! تظاهر بأنني كنت أعمل.',2],
 ['Welcome. Yes, I run everything.','أهلًا. نعم، أنا أدير كل شيء.',1],
 ['Are you here to admire me?','هل أتيت لتتأمل جمالي؟',3],
 ['Moon left surprises. I left sarcasm.','تركت مون المفاجآت، وتركت أنا السخرية.',3]
];
const $=id=>document.getElementById(id);
const root=path=>new URL(path,document.baseURI).href;
let current=0,last=-1,timer,client,swipeX=null,suppressClick=false;
function speak(g){$('english').textContent=g[0];$('arabic').textContent=g[1];$('cat').src=root('ghost-'+g[2]+'.webp');}
function greet(){const choices=greetings.map((_,i)=>i).filter(i=>i!==last);last=choices[Math.floor(Math.random()*choices.length)];try{localStorage.setItem('moon-last-greeting',last)}catch{}speak(greetings[last]);}
function idle(){clearTimeout(timer);timer=setTimeout(()=>speak(['Still deciding? I charge by the nap.','ما زلت تفكر؟ أحتسب أجري بالقيلولة.',3]),35000);}
const sceneArt=['mailbox-room.webp','clinic-room.webp','drawers.webp','hug-room.webp','delivery-room.webp','nonsense-room.webp','private-room.webp'];
let roomWarmTimer;
const warmedRooms=new Set();
function warmSelectedScene(){
  clearTimeout(roomWarmTimer);
  const selected=current;
  // Avoid speculative downloads in reduced-data mode or on very slow connections.
  const network=navigator.connection;
  if(network?.saveData || ['slow-2g','2g'].includes(network?.effectiveType))return;
  if(warmedRooms.has(selected))return;
  roomWarmTimer=setTimeout(()=>{
    if(current!==selected || document.visibilityState!=='visible')return;
    const art=new Image();
    art.fetchPriority='low';
    art.onload=()=>warmedRooms.add(selected);
    art.src=root('aurora/assets/'+sceneArt[selected]);
  },700);
}
function selectRoom(i){
  current=(i+rooms.length)%rooms.length;
  const r=rooms[current];
  try{sessionStorage.setItem('aurora-destination',String(current))}catch{}
  $('mirror').href=root(r.href);
  $('mirror').setAttribute('aria-label','Enter '+r.en+' · ادخل '+r.ar);
  $('destination-art').src=root(r.art);
  $('destination-en').textContent=r.en;
  $('destination-ar').textContent=r.ar;
  $('portal-announcement').textContent=r.en+' · '+r.ar;
  $('room-dots').querySelectorAll('i').forEach((dot,n)=>dot.classList.toggle('active',n===current));
  warmSelectedScene();
}
function buildDots(){
  rooms.forEach(()=>$('room-dots').append(document.createElement('i')));
}
function lock(){try{sessionStorage.removeItem('aurora-destination')}catch{}location.replace(root('index.html'));}
async function init(){
  try{
    client=window.supabase.createClient(window.MOON_CONFIG.url,window.MOON_CONFIG.key,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}});
    const {data,error}=await client.auth.getUser();
    if(error||!data.user){lock();return;}
    
    client.auth.onAuthStateChange((event,session)=>{if(!session&&event==='SIGNED_OUT'){lock();}});
    try{
      sessionStorage.setItem('moon-world','aurora');
      const saved=sessionStorage.getItem('aurora-destination');
      if(saved!==null&&/^\d+$/.test(saved)&&Number(saved)<rooms.length)current=Number(saved);
      last=Number(localStorage.getItem('moon-last-greeting')??-1);
    }catch{}
    buildDots();selectRoom(current);greet();idle();
    // Warm the seven small sprites so the mirror changes without a loading pause.
    rooms.forEach(r=>{if(r!==rooms[current]){const preview=new Image();preview.src=root(r.art);}});
    $('loading').hidden=true;$('room').hidden=false;
    $('prev').addEventListener('click',()=>selectRoom(current-1));
    $('next').addEventListener('click',()=>selectRoom(current+1));
    $('ghost-button').addEventListener('click',()=>{greet();idle();});
    $('mirror').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();selectRoom(current+(e.key==='ArrowRight'?1:-1));}});
    $('mirror').addEventListener('touchstart',e=>{swipeX=e.changedTouches[0].clientX;},{passive:true});
    $('mirror').addEventListener('touchend',e=>{
      if(swipeX===null)return;const dx=e.changedTouches[0].clientX-swipeX;swipeX=null;
      if(Math.abs(dx)>38){e.preventDefault();suppressClick=true;selectRoom(current+(dx<0?1:-1));setTimeout(()=>suppressClick=false,450);}
    },{passive:false});
    $('mirror').addEventListener('touchcancel',()=>{swipeX=null;});
    $('mirror').addEventListener('click',e=>{if(suppressClick){e.preventDefault();suppressClick=false;}});
    $('exit').addEventListener('click',async()=>{try{const {error}=await client.auth.signOut();if(error)throw error;lock();}catch{$('notice').textContent='Could not sign out. Try again. — تعذر تسجيل الخروج. حاول مرة أخرى.';}});
  }catch{
    $('loading').textContent='Connection unavailable. · الاتصال غير متاح.';
    const a=document.createElement('a');a.href=root('index.html');a.textContent='Return · العودة';$('loading').append(a);
  }
}
init();
