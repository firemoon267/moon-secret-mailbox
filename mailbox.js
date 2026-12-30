const $=id=>document.getElementById(id);
const categories=[['Open when you’re in a bad mood','افتح عندما تكون في مزاج سيئ',2,15],['Open when you’re feeling lonely','افتح عندما تشعر بالوحدة',19,15],['Open when you’re feeling sad','افتح عندما تشعر بالحزن',2,50],['Open when you’re happy','افتح عندما تكون سعيدًا',19,50],['Open when you can’t sleep','افتح عندما لا تستطيع النوم',67,15],['Open when you miss me','افتح عندما تشتاق إليّ',82,15],['Open when you’re mad at me','افتح عندما تكون غاضبًا مني',67,50],['Open when you need to feel loved','افتح عندما تحتاج إلى الشعور بالحب',82,50]];
const greetings=[['Eight letters. Zero permission for me to read them.','ثماني رسائل، ولا يُسمح لي بقراءة أي منها.'],['Choose the mailbox that feels right today.','اختر صندوق الرسائل الذي يناسب شعورك اليوم.'],['Welcome to the garden of letters. I guard every word.','أهلًا بك في حديقة الرسائل. أحرس كل كلمة.']];
let selected=0,db,user,letters=[],reads=new Set(),epoch=0;
let isRecipient=false,recipientRefresh=null,readRevision=0,isAdmin=false;
let receiptTimes=new Map(),receiptReady=false;
async function refreshReceipts(){
 if(!isAdmin||isRecipient)return;
 const {data,error}=await db.rpc('moon_admin_letter_receipts');
 if(error||!Array.isArray(data)){receiptReady=false;updateReceiptLabels();return}
 receiptTimes=new Map(data.map(r=>[String(r.letter_id),r.opened_at]));receiptReady=true;updateReceiptLabels();
}
function updateReceiptLabels(){
 if(!isAdmin||isRecipient)return;
 let zone='Asia/Riyadh';try{if(localStorage.getItem('moon-observatory-zone')==='Asia/Kuala_Lumpur')zone='Asia/Kuala_Lumpur'}catch{}
 const timezone=zone==='Asia/Riyadh'?'KSA':'MYT';
 document.querySelectorAll('[data-admin-receipt]').forEach(el=>{
  const id=el.dataset.adminReceipt,opened=reads.has(id),stamp=receiptTimes.get(id);
  let en,ar;
  if(el.dataset.receiptDetail==='true'){
   en=opened?'✓✓ Opened by M11':'○ Not opened yet';ar=opened?'فتحها M11':'لم تُفتح بعد';
   if(opened){if(stamp&&Number.isFinite(Date.parse(stamp))){en+=' · '+new Intl.DateTimeFormat('en-GB',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(new Date(stamp))+' '+timezone;ar+=' · وقت الفتح الأول'}else{en+=' · '+(receiptReady?'Opening time unavailable':'Date unavailable — refresh to retry');ar+=' · وقت الفتح غير متاح'}}
  }else{en=opened?'✓✓ Opened':'○ Unopened';ar=opened?'مفتوحة':'غير مفتوحة'}
  el.replaceChildren(document.createTextNode(en));const small=document.createElement('span');small.lang='ar';small.dir='rtl';small.textContent=ar;el.append(small);
 });
}
function addReceipt(parent,id,detail=false){
 if(!isAdmin||isRecipient)return;
 const n=node(detail?'p':'small','',parent);n.className=detail?'moon-admin-receipt':'moon-admin-receipt-badge';n.dataset.adminReceipt=String(id);n.dataset.receiptDetail=String(detail);updateReceiptLabels();
}

const folder=()=>`mailbox_assets/${String(selected+1).padStart(2,'0')}/`;
function node(tag,text,parent){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
function counts(){document.querySelectorAll('.door').forEach((b,i)=>{const all=letters.filter(r=>r.category===i+1),unread=all.filter(r=>!reads.has(String(r.id))).length;b.classList.toggle('unread',!!unread);b.textContent='';b.title=categories[i][0];b.setAttribute('aria-label',b.title+' / '+categories[i][1])})}

function unreadCount(i){const all=letters.filter(r=>r.category===i+1);return {total:all.length,unread:all.filter(r=>!reads.has(String(r.id))).length}}
function countText(i){const {total,unread}=unreadCount(i);return isRecipient?`${total} letters · ${unread} unread / ${total} رسائل · ${unread} غير مفتوحة`:`${total} letters · ${unread} unread by M11 / ${total} رسائل · ${unread} لم يفتحها M11`}
function updateGreeting(){
 const pending=letters.some(r=>!reads.has(String(r.id)));
 const g=pending?(isRecipient?['New mail awaits you.','رسائل جديدة بانتظارك.']:['New mail awaits M11.','رسائل جديدة بانتظار M11.']):greetings[1];
 $('greeting').textContent=g[0];node('span',g[1],$('greeting')).dir='rtl';
}
function updateReadState(){
 counts();updateGreeting();
 const summary=document.getElementById('mailbox-list-count');
 if(summary)summary.textContent=countText(selected);
 document.querySelectorAll('[data-recipient-letter]').forEach(n=>{n.hidden=reads.has(n.dataset.recipientLetter)});updateReceiptLabels();
}
async function refreshRecipientStatus(){
 if(recipientRefresh)return recipientRefresh;
 const rev=readRevision;
 recipientRefresh=(async()=>{
  const {data,error}=await db.rpc('moon_mailbox_recipient_status');
  if(error||!data||typeof data.is_recipient!=='boolean'||!Array.isArray(data.letter_ids))throw Error('Recipient status unavailable');
  isRecipient=data.is_recipient;
  if(rev===readRevision)reads=new Set(data.letter_ids.map(String));
 })();
 try{await recipientRefresh}finally{recipientRefresh=null}
}
function quietlyRefresh(){
 if(!db||!user||$('room').hidden||document.visibilityState==='hidden')return;
 refreshRecipientStatus().then(()=>{updateReadState();return refreshReceipts()}).catch(()=>{});
}
async function openForPlayer(r){
 if(isRecipient)return db.rpc('moon_mailbox_open',{target:r.id});
 // Firemoon is the author: preview through the existing editor's access policy.
 // No call to the recipient's opening/limit RPC and no fabricated read receipt.
 return db.from('moon_editor_content').select('title,payload').eq('id',r.id).eq('kind','letter').eq('state','published').maybeSingle();
}

function openLetter(i){$('letter').classList.remove('reading-letter');epoch++;$('close').disabled=false;selected=i;$('title').textContent=categories[i][0];$('arabic').textContent=categories[i][1];const stage=$('stage');stage.replaceChildren();const all=letters.filter(r=>r.category===i+1);const summary=node('p',countText(i),stage);summary.id='mailbox-list-count';const grid=node('div','',stage);grid.className='envelopes';all.forEach((r,j)=>{const b=node('button','',grid);b.className='envelope';const img=node('img','',b);img.src=folder()+'closed.png';img.alt='Envelope';node('span',r.title||`Letter ${j+1} · الرسالة ${j+1}`,b);if(isAdmin&&!isRecipient)addReceipt(b,r.id);else{const badge=node('small','✦ New · جديدة',b);badge.dataset.recipientLetter=String(r.id);badge.hidden=reads.has(String(r.id))}b.onclick=()=>reveal(r)});if(!all.length)node('p','No letters yet. / لا توجد رسائل بعد.',stage);$('next').hidden=true;if(!$('letter').open)$('letter').showModal();quietlyRefresh()}
async function reveal(r){const token=++epoch,stage=$('stage');stage.replaceChildren();const b=node('button','',stage);b.className='seal';const img=node('img','',b);img.src=folder()+'closed.png';img.alt='Open envelope / افتح الرسالة';node('p','Touch the seal · المس الختم',stage);const wait=ms=>new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?0:ms));const opened=new Image();opened.src=folder()+'open.png';b.onclick=async()=>{b.disabled=true;const {data:openedLetter,error}=await openForPlayer(r);if(token!==epoch)return;if(error||!openedLetter){b.disabled=false;node('p','Unable to open. Please try again. / تعذر فتح الرسالة، حاول مجددًا.',stage);return}if(openedLetter.limited){stage.replaceChildren();const ghost=node('img','',stage);ghost.src='mailbox_assets/ghost-sitting.png';ghost.alt='Ghost';ghost.style.cssText='display:block;width:auto;height:clamp(54px,18dvh,120px);max-width:100%;object-fit:contain;margin:0 auto 6px';node('p','Sir?! You’ve already opened five new letters today! That’s our daily limit. Moon says you can come back tomorrow for more. The mailbox resets at midnight, Saudi Arabia time.\n\nYou can still reread your opened letters as often as you like. Apparently, affection is unlimited, but postal deliveries are not. I don’t make the rules, sir. I just work here! 🐾',stage);node('p','سيدي؟! لقد فتحت خمس رسائل جديدة اليوم بالفعل! وهذا هو الحد اليومي. تقول مون إن بإمكانك العودة غدًا لقراءة المزيد. يتجدد الحد اليومي عند منتصف الليل بتوقيت السعودية.\n\nيمكنك إعادة قراءة رسائلك المفتوحة بقدر ما تشاء. يبدو أن الحب بلا حدود، لكن خدمات البريد ليست كذلك. أنا لا أضع القوانين يا سيدي، أنا مجرد موظف هنا! 🐾',stage).dir='rtl';const limitBack=node('button','‹ Letters · الرسائل',stage);limitBack.className='backletters';limitBack.onclick=()=>openLetter(selected);return}if(isRecipient){readRevision++;reads.add(String(r.id));updateReadState();}else quietlyRefresh();stage.querySelector('p')?.remove();img.className='fadeout';await wait(400);if(token!==epoch)return;img.src=folder()+'open.png';img.className='unseal';await wait(850);if(token!==epoch)return;stage.replaceChildren();$('letter').classList.add('reading-letter');const paper=MoonLetterView.render(stage,selected+1,openedLetter.title,openedLetter.payload);paper.classList.add('letter-arrival');addReceipt(stage,r.id,true);const back=node('button','‹ Letters · الرسائل',stage);back.className='backletters';back.onclick=()=>returnToLandscape(()=>openLetter(selected));$('close').disabled=false;}}
const mobilePortrait=matchMedia('(max-width: 900px) and (pointer: coarse) and (orientation: portrait)');
const rotation=document.createElement('div');rotation.className='mail-return';rotation.hidden=true;rotation.innerHTML='<strong>Back to our little world!</strong><p>Turn your phone sideways to continue exploring.</p><p dir="rtl">أدر هاتفك أفقيًا لمواصلة الاستكشاف.</p>';document.body.append(rotation);let pendingReturn=null;
function returnToLandscape(fn){if(mobilePortrait.matches){$('letter').close();pendingReturn=fn;rotation.hidden=false;}else fn()}
mobilePortrait.addEventListener('change',()=>{if(!mobilePortrait.matches&&pendingReturn){const fn=pendingReturn;pendingReturn=null;rotation.hidden=true;fn()}});
$('close').onclick=()=>returnToLandscape(()=>$('letter').close());$('letter').addEventListener('cancel',e=>{if($('letter').classList.contains('reading-letter')){e.preventDefault();returnToLandscape(()=>$('letter').close())}});$('letter').addEventListener('close',()=>{epoch++;$('letter').classList.remove('reading-letter')});
(async()=>{try{db=supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}});const {data,error}=await db.auth.getUser();if(error||!data.user){location.replace('index.html');return}user=data.user;const [a]=await Promise.all([db.rpc('moon_mailbox_list'),refreshRecipientStatus()]);if(a.error)throw Error('database');letters=a.data.letters;const role=await db.rpc('moon_can_publish');isAdmin=!role.error&&role.data===true;if(isAdmin&&!isRecipient)await refreshReceipts();const pos=[[3,16,15,34],[19,16,14,34],[3,51,16,36],[19,51,14,36],[67,16,15,34],[82,16,16,34],[67,51,15,36],[82,51,16,36]];categories.forEach((c,i)=>{const [x,y,w,h]=pos[i],b=node('button','',$('doors'));b.className='door';b.style.cssText=`left:${x}%;top:${y}%;width:${w}%;height:${h}%`;b.onclick=()=>openLetter(i)});counts();updateGreeting();$('status').hidden=true;$('room').hidden=false;window.addEventListener('focus',quietlyRefresh);document.addEventListener('visibilitychange',quietlyRefresh);setInterval(quietlyRefresh,30000);db.auth.onAuthStateChange((e,s)=>{if(e==='SIGNED_OUT')location.replace('index.html')})}catch{$('status').textContent='Mailbox unavailable. Please refresh. / صندوق الرسائل غير متاح.'}})();
