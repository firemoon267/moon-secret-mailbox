const form=document.querySelector('#login'), statusBox=document.querySelector('#status'), logout=document.querySelector('#logout');
function message(en,ar){statusBox.replaceChildren(document.createTextNode(en));const s=document.createElement('span');s.lang='ar';s.dir='rtl';s.textContent=ar;statusBox.append(s)}
for(let i=0;i<45;i++){const s=document.createElement('i');s.className='star';s.style.left=Math.random()*100+'%';s.style.top=Math.random()*100+'%';s.style.animationDelay=-Math.random()*4+'s';document.querySelector('#stars').append(s)}
const cfg=window.MOON_CONFIG;let client;
try{if(cfg.url.startsWith('https://')&&cfg.key.startsWith('sb_publishable_'))client=window.supabase.createClient(cfg.url,cfg.key)}catch(e){}
function show(session){form.hidden=!!session;logout.hidden=!session;if(session)message('The entrance is unlocked.','تم فتح المدخل.');else statusBox.textContent=''}
if(client){client.auth.onAuthStateChange((_event,session)=>show(session))}
form.addEventListener('submit',async e=>{e.preventDefault();if(!client){message('Connection not configured yet.','لم يتم إعداد الاتصال بعد.');return}const b=form.querySelector('button');b.disabled=true;try{const {error}=await client.auth.signInWithPassword({email:document.querySelector('#email').value,password:document.querySelector('#password').value});if(error)message('The key did not work. Please try again.','لم يعمل المفتاح. حاول مرة أخرى.');else form.reset()}catch(e){message('Connection failed. Please try again.','تعذر الاتصال. حاول مرة أخرى.')}finally{b.disabled=false}});
logout.addEventListener('click',async()=>{if(client){const {error}=await client.auth.signOut();if(error)message('Could not sign out. Try again.','تعذر تسجيل الخروج. حاول مرة أخرى.')}});
