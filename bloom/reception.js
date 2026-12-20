/* The existing auth/session and original room routes are retained. Only navigation presentation changes. */
const rooms=[
  {en:'The Secret Mailbox',ar:'صندوق الرسائل السرية',href:'mailbox.html',art:'portal-3.webp'},
  {en:'Emergency Mood Rescue',ar:'قسم إنقاذ المزاج',href:'mood.html',art:'portal-4.webp'},
  {en:'The Hug Station',ar:'محطة الأحضان',href:'hug.html',art:'portal-5.webp'},
  {en:'The Surprise Room',ar:'غرفة المفاجآت',href:'bloom/surprise.html',art:'bloom/assets/drawers.webp'},
  {en:'The Nonsense Department',ar:'قسم السخافة',href:'nonsense.html',art:'portal-7.webp'},
  {en:'Moon’s Private Room',ar:'غرفة القمر الخاصة',href:'private.html',art:'portal-8.webp'},
  {en:'Daily Delivery Station',ar:'محطة البريد اليومي',href:'delivery.html',art:'portal-9.webp'}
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
let current=3,last=-1,timer,client,swipeX=null,suppressClick=false;
function speak(g){$('english').textContent=g[0];$('arabic').textContent=g[1];$('cat').src=root('bloom/assets/ghost-'+g[2]+'.webp');}
function greet(){const choices=greetings.map((_,i)=>i).filter(i=>i!==last);last=choices[Math.floor(Math.random()*choices.length)];try{localStorage.setItem('moon-last-greeting',last)}catch{}speak(greetings[last]);}
function idle(){clearTimeout(timer);timer=setTimeout(()=>speak(['Still deciding? I charge by the nap.','ما زلت تفكر؟ أحتسب أجري بالقيلولة.',3]),35000);}
function selectRoom(i){
  current=(i+rooms.length)%rooms.length;
  const r=rooms[current];
  try{sessionStorage.setItem('bloom-destination',String(current))}catch{}
  $('mirror').href=root(r.href);
  $('mirror').setAttribute('aria-label','Enter '+r.en+' · ادخل '+r.ar);
  $('destination-art').src=root(r.art);
  $('destination-en').textContent=r.en;
  $('destination-ar').textContent=r.ar;
  $('portal-announcement').textContent=r.en+' · '+r.ar;
  $('room-dots').querySelectorAll('i').forEach((dot,n)=>dot.classList.toggle('active',n===current));
  $('directory-rooms').querySelectorAll('button').forEach((b,n)=>b.setAttribute('aria-current',n===current?'true':'false'));
}
function buildDirectory(){
  rooms.forEach((r,i)=>{
    const b=document.createElement('button'),en=document.createElement('span'),ar=document.createElement('span');
    b.type='button';en.textContent=r.en;ar.textContent=r.ar;ar.lang='ar';ar.dir='rtl';en.append(ar);b.append(en);
    const caret=document.createElement('span');caret.className='dir-caret';caret.textContent='›';caret.setAttribute('aria-hidden','true');b.append(caret);
    b.addEventListener('click',()=>{selectRoom(i);$('directory').close();$('mirror').focus({preventScroll:true});});
    $('directory-rooms').append(b);
    $('room-dots').append(document.createElement('i'));
  });
}
function lock(){location.replace(root('index.html'));}
async function init(){
  try{
    client=window.supabase.createClient(window.MOON_CONFIG.url,window.MOON_CONFIG.key,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}});
    const {data,error}=await client.auth.getUser();
    if(error||!data.user){lock();return;}
    client.auth.onAuthStateChange((event,session)=>{if(!session&&event==='SIGNED_OUT')lock();});
    try{
      sessionStorage.setItem('moon-world','bloom');
      const saved=sessionStorage.getItem('bloom-destination');
      if(saved!==null&&/^\d+$/.test(saved)&&Number(saved)<rooms.length)current=Number(saved);
      last=Number(localStorage.getItem('moon-last-greeting')??-1);
    }catch{}
    buildDirectory();selectRoom(current);greet();idle();
    $('loading').hidden=true;$('room').hidden=false;
    $('prev').addEventListener('click',()=>selectRoom(current-1));
    $('next').addEventListener('click',()=>selectRoom(current+1));
    $('directory-button').addEventListener('click',()=>$('directory').showModal());
    $('directory-close').addEventListener('click',()=>$('directory').close());
    $('directory').addEventListener('click',e=>{if(e.target===$('directory'))$('directory').close();});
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
