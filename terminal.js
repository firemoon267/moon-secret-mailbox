(()=>{
'use strict';
const $=id=>document.getElementById(id),dlg=$('secretTerminal'),content=$('terminalContent'),status=$('terminalStatus'),codeButton=$('terminalCode'),archiveButton=$('terminalArchive');
let db,data,busy=false,epoch=0;
function el(tag,en,ar,parent=content){const n=document.createElement(tag);n.textContent=en;if(ar){const a=document.createElement('small');a.lang='ar';a.dir='rtl';a.textContent=ar;n.append(a)}parent.append(n);return n}
function notice(en,ar){status.replaceChildren();el('span',en,ar,status)}
function button(en,ar,fn,parent=content){const b=el('button',en,ar,parent);b.type='button';b.onclick=fn;return b}
async function rpc(name,args={}){if(!db){if(!window.supabase||!window.MOON_CONFIG)throw Error('configuration');db=window.supabase.createClient(window.MOON_CONFIG.url,window.MOON_CONFIG.key,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}})}const {data:s,error:e}=await db.auth.getSession();if(e||!s.session)throw Error('session');const {data:r,error}=await db.rpc(name,args);if(error)throw error;return r}
function error(e){notice(e.message==='session'?'Please sign in at the entrance first.':'The terminal could not connect. Please try again.','تعذر الاتصال بالمحطة. سجّل الدخول أو حاول مجدداً.')}
function active(token){return dlg.open&&token===epoch}
async function refresh(token){
  const next=await rpc('moon_m11_archive_collection');
  if(!Array.isArray(next?.volumes)||!Array.isArray(next?.collection)||typeof next.is_recipient!=='boolean')throw Error('archive');
  if(!active(token))return false;
  data=next;
  codeButton.disabled=!data.is_recipient;
  codeButton.hidden=!data.is_recipient;
  const v=data.volumes.find(v=>v.volume===data.current_volume);
  $('terminalProgress').replaceChildren();
  if(data.is_recipient){
    el('span',v?`Volume ${v.volume} · ${v.unlocked} / ${v.total_codes} unlocked`:'All available volumes completed',v?`المجلد ${v.volume} · ${v.unlocked} / ${v.total_codes} مفتوحة`:'اكتملت جميع المجلدات المتاحة',$('terminalProgress'));
  }else{
    const unlocked=data.volumes.reduce((n,v)=>n+Number(v.unlocked),0),total=data.volumes.reduce((n,v)=>n+Number(v.total_codes),0);
    el('span',`M11 · ${unlocked} / ${total} unlocked`,`M11 · ${unlocked} / ${total} مفتوحة`,$('terminalProgress'));
  }
  return true;
}
function view(){epoch++;content.replaceChildren();notice('','');return epoch}
function code(){
  if(data?.is_recipient!==true)return archive();
  view();
  el('p','Some secrets are waiting to be found. Enter a code discovered in the Surprise Room.','بعض الأسرار تنتظر اكتشافها. أدخل رمزاً وجدته في غرفة المفاجآت.');
  const form=el('form',''),label=el('label','Secret code','الرمز السري',form),input=document.createElement('input');
  input.placeholder='MOON-0000';input.required=true;input.maxLength=40;input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','Secret code');label.append(input);
  const submit=el('button','✦ Unlock','افتح السر',form);submit.type='submit';
  form.onsubmit=async e=>{
    e.preventDefault();if(busy||data?.is_recipient!==true)return;
    busy=true;submit.disabled=true;const token=epoch;notice('Verifying your code…','جارٍ التحقق من الرمز…');
    try{
      const r=await rpc('unlock_moon_archive_code',{p_code:input.value.trim().toUpperCase()});
      if(!active(token))return;
      if(r?.status==='success'){letter(r,true);try{await refresh(epoch)}catch{}}
      else notice('This code is not available yet. Check your treasures and try again.','هذا الرمز غير متاح بعد. تحقق من كنوزك وحاول مجدداً.');
    }catch(e){if(active(token))error(e)}
    finally{busy=false;submit.disabled=false}
  };
  input.focus();
}
function letter(r,animate){
  view();const card=el('article','','');card.className='secretLetter'+(animate?' reveal':'');
  el('div','☾','',card).className='letterSeal';el('h3',`Volume ${r.volume} · ${r.code}`,`المجلد ${r.volume}`,card);
  el('p',r.message_en||'','',card);const ar=el('p',r.message_ar||'','',card);ar.dir='rtl';ar.lang='ar';
  button('Back to archive','العودة إلى الأرشيف',archive);
  if(data?.is_recipient===true)button('Enter another code','أدخل رمزاً آخر',code);
  if(animate){const layer=el('div','','');layer.className='terminalGlitter';layer.setAttribute('aria-hidden','true');for(let i=0;i<45;i++){const star=el('i','✦','',layer);star.style.cssText=`left:${Math.random()*100}%;top:${Math.random()*100}%;animation-delay:${Math.random()}s`}setTimeout(()=>layer.remove(),2400)}
}
function renderArchive(){
  view();
  if(!data.is_recipient)el('p','M11’s unlocked messages · View only','رسائل M11 المفتوحة · للعرض فقط');
  for(const v of data.volumes){
    const group=el('details','','');group.open=v.volume===data.current_volume||v.unlocked>0;
    el('summary',`Volume ${v.volume} · ${v.unlocked}/${v.total_codes}`,`المجلد ${v.volume}`,group);
    const list=data.collection.filter(c=>c.volume===v.volume&&c.unlocked_at);
    if(!list.length)el('p','No unlocked messages yet.','لا توجد رسائل مفتوحة بعد.',group);
    for(const c of list)button(c.code,'اقرأ الرسالة',()=>letter(c,false),group);
  }
}
async function archive(){
  const token=view();el('p','Opening M11’s archive…','جارٍ فتح أرشيف M11…');
  try{if(await refresh(token))renderArchive()}
  catch(e){if(active(token)){content.replaceChildren();error(e);button('Retry','حاول مجدداً',archive)}}
}
async function openTerminal(){
  dlg.showModal();data=null;codeButton.disabled=true;codeButton.hidden=true;$('terminalProgress').replaceChildren();
  const token=view();el('p','Opening the terminal…','جارٍ فتح المحطة…');
  try{if(await refresh(token)){if(data.is_recipient)code();else renderArchive()}}
  catch(e){if(active(token)){content.replaceChildren();error(e);button('Retry','حاول مجدداً',archive)}}
}
$('terminalOpen').onclick=openTerminal;
$('terminalClose').onclick=()=>dlg.close();
dlg.addEventListener('close',()=>{epoch++;content.replaceChildren();data=null;codeButton.disabled=true;codeButton.hidden=true});
codeButton.onclick=code;archiveButton.onclick=archive;
})();
