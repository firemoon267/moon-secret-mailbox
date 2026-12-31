(()=>{
'use strict';
const $=id=>document.getElementById(id);
const levels=[
 ['Beginner','المبتدئ',20],['Intermediate','المتوسط',25],['Advanced','المتقدم',30],
 ['Expert','الخبير',40],['Master','المتمرس',50],['Grand Final','الاختبار النهائي',60]
];
// Original bank boundaries recorded before the dedicated-bank expansion.
const originalSizes=[20,25,30,20,15,20];
const prefixes=['B','I','A','E','M','G'];
const world=new URL(location.href).searchParams.get('world');
$('back').href=world==='aurora'?'aurora/editor.html':world==='bloom'?'editor.html?world=bloom':'editor.html';
const client=supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{
 auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}
});
const group=Array.from({length:6},()=>[]);
const slotIds=new WeakMap();
const revisedSlots=new Set();
const selectedSlots=new Set();
const slotId=q=>q?slotIds.get(q):null;
const sortedSlots=level=>group[level].slice().sort((a,b)=>slotId(a).localeCompare(slotId(b),'en',{numeric:true}));
const bySlot=(level,id)=>group[level].find(q=>slotId(q)===id);
function isAdded(q){
 const id=slotId(q),level=q.level;
 return typeof id==='string'&&id.startsWith(prefixes[level])&&/^\d+$/.test(id.slice(1))&&Number(id.slice(1))>originalSizes[level];
}
function bankProgress(level, labelId, progressId){
 const count=group[level].length,goal=levels[level][2],missing=Math.max(0,goal-count);
 const detail=missing?missing+' more needed · '+(level>=3?'earlier questions may still fill the exam':'own bank incomplete'):'Dedicated bank ready';
 const ar=missing?'متبقي '+missing+' سؤال · '+(level>=3?'قد يُستكمل الاختبار بأسئلة سابقة':'بنك المستوى غير مكتمل'):'بنك المستوى المستقل جاهز';
 bilingual($(labelId),count+' / '+goal+' bank questions · '+detail,count+' / '+goal+' سؤال في البنك · '+ar);
 const bar=$(progressId);bar.max=goal;bar.value=Math.min(count,goal);
}
let replacementPending=null;
let current=null,dirty=false,busy=false,authorized=false,pending=null,signedOut=false,bulkPending=[];
const labels='ABCD';
const bilingual=(el,en,ar)=>{el.textContent=en;const small=document.createElement('small');small.lang='ar';small.dir='rtl';small.textContent=ar;el.append(small)};
const status=(en,ar,error=false)=>{bilingual($('examStatus'),en,ar);$('examStatus').dataset.error=String(error)};
const node=(tag,root,text='')=>{const el=document.createElement(tag);el.textContent=text;root.append(el);return el};
const option=(root,value,text)=>{const el=node('option',root,text);el.value=String(value);return el};
for(const [i,l] of levels.entries()){
 for(const id of ['bankLevel','questionLevel','importLevel'])option($(id),i,l[0]+' · '+l[1]);
}
// A single box per bilingual value. A line containing --- is an optional
// explicit language separator when either language contains paragraph breaks.
function splitPair(text){
 const t=String(text||'').replace(/\r\n?/g,'\n').trim();
 const explicit=t.split(/^\s*---[ \t]*$/m);
 if(explicit.length===2)return explicit.map(v=>v.trim());
 if(explicit.length>2)return ['', ''];
 const blank=t.match(/\n[ \t]*\n/);
 if(blank)return [t.slice(0,blank.index).trim(),t.slice(blank.index+blank[0].length).trim()];
 const lines=t.split('\n');
 if(lines.length===2)return lines.map(v=>v.trim());
 // A single language or ambiguous multiline text is not valid.
 return [t,''];
}
function formatPair(p){
 const a=Array.isArray(p)?String(p[0]??''):'', b=Array.isArray(p)?String(p[1]??''):'';
 if(!a&&!b)return '';
 return a+((/\n[ \t]*\n/.test(a)||/\n[ \t]*\n/.test(b))?'\n---\n':'\n\n')+b;
}
function pair(root,key,en,ar,multiline=true){
 const wrap=node('div',root);wrap.className='exam-field-pair';
 const labelEl=node('label',wrap);
 bilingual(labelEl,en,ar);
 const input=node('textarea',labelEl);input.id=key;input.required=true;
 input.rows=multiline?4:2;input.className=multiline?'bilingual-long':'bilingual-short';
 input.dir='auto';input.placeholder='English text\n\nالنص العربي';
}
pair($('questionFields'),'question','Question','السؤال');
for(let i=0;i<4;i++){
 const wrap=node('div',$('optionsFields'));wrap.className='option-pair';
 pair(wrap,'option_'+i,'Answer '+labels[i],'الإجابة '+labels[i],false);
}
pair($('referenceFields'),'explanation','Explanation','الشرح');
pair($('referenceFields'),'reference','Book reference','مرجع الكتاب',false);
function setPair(key,value){$(key).value=formatPair(value)}
function getPair(key){return splitPair($(key).value)}
function bankLevel(){return Number($('bankLevel').value)}
function canLeave(){return !busy&&(!dirty||confirm('Discard unsaved changes? / تجاهل التغييرات غير المحفوظة؟'))}
function renderPicker(){
 const level=bankLevel(),questions=group[level],query=$('questionSearch').value.trim().toLowerCase();
 bankProgress(level,'bankCount','bankProgress');
 const pick=$('questionPick');pick.replaceChildren();
 option(pick,'','Choose an existing question… / اختر سؤالاً موجوداً…');
 questions.forEach((q,i)=>{
  if(query&&!([slotId(q),q.q,q.ar,...(q.ref||[])].join(' ').toLowerCase().includes(query)))return;
  option(pick,slotId(q),slotId(q)+' · '+String(q.q||q.ar||'Untitled').replace(/\s+/g,' ').slice(0,125));
 });
 pick.value=slotId(current)||'';
 if(pick.selectedIndex<0)pick.value='';
}
function show(q=null){
 current=q;dirty=false;pending=null;
 $('questionLevel').value=q?String(q.level):String(bankLevel());
 $('questionLevel').disabled=Boolean(q);
 $('currentSlot').hidden=!q;
 if(q)bilingual($('currentSlot'),'Replacing slot '+slotId(q),'استبدال الخانة '+slotId(q));
 setPair('question',q?[q.q,q.ar]:[]);
 for(let i=0;i<4;i++)setPair('option_'+i,q?.options?.[i]);
 $('correctAnswer').value=Number.isInteger(q?.answer)&&q.answer>=0&&q.answer<4?String(q.answer):'';
 setPair('explanation',q?.explanation);
 setPair('reference',q?.ref);
 bilingual($('formTitle'),q?'Replace question':'New question',q?'استبدال السؤال':'سؤال جديد');
 bilingual($('reviewQuestion'),q?'Review & replace':'Review & publish',q?'مراجعة واستبدال':'مراجعة ونشر');
 $('deleteQuestion').hidden=!q;renderPicker();
}
function setBusy(value){
 busy=value;
 for(const el of $('examStudio').querySelectorAll('input,select,textarea,button'))el.disabled=value;
 $('closePreview').disabled=value;
 $('publishQuestion').disabled=value;
 $('closeBulk').disabled=value;
 $('publishBulk').disabled=value;
 if(!value)$('questionLevel').disabled=Boolean(current);
}
async function fetchBank(){
 const {data,error}=await client.rpc('moon_admin_exam_slots_v1');
 if(error)throw error;
 if(signedOut)throw Error('Administrator access required.');
 if(!Array.isArray(data)||data.length!==6)throw Error('Question bank not available.');
 const next=Array.from({length:6},()=>null);
 const revisedNext=new Set();
 for(const item of data){
  if(!Number.isInteger(item.level)||item.level<0||item.level>5||!Array.isArray(item.questions)||next[item.level])throw Error('Invalid question bank response.');
  const seen=new Set();
  next[item.level]=item.questions.map(entry=>{
   if(typeof entry.id!=='string'||!entry.id||seen.has(entry.id)||!entry.question||entry.question.level!==item.level)throw Error('Invalid slot response.');
   if(typeof entry.replaced!=='boolean')throw Error('Revision colours are not installed yet. Run the new SQL first.');
   if(entry.replaced)revisedNext.add(entry.id);
   seen.add(entry.id);slotIds.set(entry.question,entry.id);return entry.question;
  }).sort((a,b)=>slotId(a).localeCompare(slotId(b),'en',{numeric:true}));
 }
 if(next.some(x=>!x))throw Error('Incomplete question bank.');
 for(let i=0;i<6;i++)group[i]=next[i];
 revisedSlots.clear();for(const id of revisedNext)revisedSlots.add(id);
 renderSlots();
}
function values(){
 const [q,ar]=getPair('question');
 const options=Array.from({length:4},(_,i)=>getPair('option_'+i));
 const answer=$('correctAnswer').value===''?-1:Number($('correctAnswer').value);
 const explanation=getPair('explanation'),ref=getPair('reference'),level=Number($('questionLevel').value);
 if(!q||!ar||options.some(p=>p.some(v=>!v))||explanation.some(v=>!v)||ref.some(v=>!v)||answer<0||answer>3||!Number.isInteger(answer))
  throw Error('Complete both languages and choose the correct answer.');
 return {level,q,ar,options,answer,explanation,ref};
}
function renderQuestion(root,q){
 const heading=node('h3',root,levels[q.level][0]);
 node('small',heading,levels[q.level][1]).dir='rtl';
 function lines(en,ar,cls=''){
  const block=node('div',root);block.className=cls;
  node('p',block,en).className='preview-line';
  const a=node('p',block,ar);a.className='preview-line';a.dir='rtl';a.lang='ar';
 }
 lines(q.q,q.ar);
 q.options.forEach((p,i)=>lines(labels[i]+'. '+p[0],labels[i]+'. '+p[1],i===q.answer?'preview-correct':''));
 lines('Correct answer: '+labels[q.answer],'الإجابة الصحيحة: '+labels[q.answer]);
 lines('Explanation: '+q.explanation[0],'الشرح: '+q.explanation[1]);
 lines('Source: '+q.ref[0],'المصدر: '+q.ref[1]);
 }
function preview(q){
 const root=$('previewQuestion');root.replaceChildren();
 if(current)node('p',root,'Slot: '+slotId(current)+' · permanent replacement / استبدال دائم');
 renderQuestion(root,q);
 bilingual($('publishQuestion'),current?'Replace '+slotId(current):'Publish question',current?'استبدال '+slotId(current):'نشر السؤال');
 $('questionPreview').showModal();
}
async function mutate(action,q=null){
 if(!authorized||busy)return;
 const original=current;
 setBusy(true);
 status('Saving question bank…','جارٍ حفظ بنك الأسئلة…');
 let changed=false;
 try{
  const {data,error}=action==='update'
   ?await client.rpc('moon_admin_exam_replace_slots_v1',{p_level:original.level,p_replacements:[{id:slotId(original),original,question:q}],p_entire:false})
   :await client.rpc('moon_admin_exam_edit',{p_action:action,p_original:original,p_question:q});
  if(error)throw error;
  changed=true;dirty=false;
  if($('questionPreview').open)$('questionPreview').close();
  await fetchBank();
  if(action==='delete'){
   show();status('Question deleted.','تم حذف السؤال.');
  }else{
   const saved=action==='update'?q:data?.question;
   if(!saved||!Number.isInteger(saved.level))throw Error('Saved, but the response could not be read.');
   $('bankLevel').value=String(saved.level);$('questionSearch').value='';
   const found=action==='update'?bySlot(saved.level,slotId(original)):group[saved.level].find(v=>questionKey(v)===questionKey(saved));
   show(found||null);
   status(action==='create'?'Question published.':'Question replaced.',action==='create'?'تم نشر السؤال.':'تم استبدال السؤال.');
  }
 }catch(e){
  if(changed){
   authorized=false;current=null;pending=null;for(const list of group)list.length=0;
   $('examStudio').hidden=true;
   status('Change saved. Reload this page to refresh the question bank.','تم حفظ التغيير. أعد تحميل الصفحة لتحديث بنك الأسئلة.',true);
  }else{
   if($('questionPreview').open)$('questionPreview').close();
   status(e.message||'Unable to save question.','تعذر حفظ السؤال. تحقق من الرسالة وحاول مرة أخرى.',true);
   $('examStatus').scrollIntoView({block:'start',behavior:'smooth'});
  }
 }finally{setBusy(false)}
}

const importTemplate=`Question: English question
السؤال بالعربية

A: English choice A
الخيار أ

B: English choice B
الخيار ب

C: English choice C
الخيار ج

D: English choice D
الخيار د

Correct answer: B

Explanation: English explanation
الشرح بالعربية

Reference: English book and page
الكتاب والصفحة بالعربية`;
$('importTemplate').textContent=importTemplate;
function importStatus(en,ar,error=false){
 const el=$('importStatus');el.hidden=false;el.dataset.error=String(error);bilingual(el,en,ar);
}
function parseImport(raw,level){
 const clean=String(raw).replace(/\r\n?/g,'\n').trim();
 if(!clean)throw Error('Paste a question first.');
 const blocks=clean.split(/^\s*={3,}[ \t]*$/m).map(x=>x.trim());
 if(blocks.some(b=>!b))throw Error('Remove empty question blocks.');
 if(blocks.length>100)throw Error('Import up to 100 questions at a time.');
 const keys=['question','a','b','c','d','correct answer','explanation','reference'];
 return blocks.map((block,index)=>{
  const f={};let active=null;
  for(const line of block.split('\n')){
   const m=line.match(/^\s*(?:\*\*)?(question|[abcd]|correct answer|explanation|(?:book )?reference)\s*:\s*(?:\*\*)?\s*(.*)$/i);
   if(m){
    active=m[1].toLowerCase().replace(/^book /,'');
    if(Object.hasOwn(f,active))throw Error('Question '+(index+1)+': repeated '+active+'.');
    f[active]=m[2];
   }else if(active){f[active]+='\n'+line;}
   else if(line.trim())throw Error('Question '+(index+1)+': start with Question:.');
  }
  for(const key of keys)if(!Object.hasOwn(f,key))throw Error('Question '+(index+1)+': missing '+key+'.');
  const pair=key=>{
   const p=splitPair(f[key]);
   if(p.some(v=>!v))throw Error('Question '+(index+1)+': '+key+' needs English and Arabic on separate lines.');
   return p;
  };
  const answer=labels.indexOf(f['correct answer'].trim().toUpperCase());
  if(answer<0||f['correct answer'].trim().length!==1)throw Error('Question '+(index+1)+': correct answer must be A, B, C or D.');
  const [q,ar]=pair('question');
  return {level,q,ar,options:['a','b','c','d'].map(pair),answer,explanation:pair('explanation'),ref:pair('reference')};
 });
}
function asImport(q){
 const fmt=(label,p)=>label+': '+formatPair(p);
 return [fmt('Question',[q.q,q.ar]),...q.options.map((p,i)=>fmt(labels[i],p)),
 'Correct answer: '+labels[q.answer],fmt('Explanation',q.explanation),fmt('Reference',q.ref)].join('\n\n');
}
function exactQuestion(q){
 const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
 return JSON.stringify(stable(q));
}
function questionKey(q){
 return JSON.stringify([q.level,q.q,q.ar,q.options,q.answer,q.explanation,q.ref]);
}
function validateNew(questions){
 const seen=new Set(group.flat().map(questionKey));
 questions.forEach((q,i)=>{
  const key=questionKey(q);
  if(seen.has(key))throw Error('Question '+(i+1)+' duplicates an existing question or another question in this batch.');
  seen.add(key);
 });
}
function importLevel(){return Number($('importLevel').value)}
function targets(){
 const mode=$('importMode').value;
 return sortedSlots(importLevel()).filter(q=>mode==='entire'||selectedSlots.has(slotId(q)));
}
function updateGridCount(){
 const total=sortedSlots(importLevel()).length;
 const picked=targets().length;
 bilingual($('slotCount'),picked+' of '+total+' selected',picked+' من '+total+' محددة');
}
function renderSlots(){
 const mode=$('importMode').value||'add';
 $('slotPanel').hidden=mode==='add';
 $('quickFill').hidden=mode!=='add';
 $('slotControls').hidden=mode!=='selected';
 bilingual($('bulkReview'),mode==='add'?'Review new questions':'Review replacement',mode==='add'?'مراجعة الأسئلة الجديدة':'مراجعة الاستبدال');
 const level=importLevel(),all=sortedSlots(level);
 bankProgress(level,'importBankCount','importBankProgress');
 const valid=new Set(all.map(slotId));
 for(const id of selectedSlots)if(!valid.has(id))selectedSlots.delete(id);
 const list=$('slotList');list.replaceChildren();
 if(mode==='add')return;
 const original=all.filter(q=>!isAdded(q)),added=all.length-original.length;
 const revised=original.filter(q=>revisedSlots.has(slotId(q))).length;
 bilingual($('revisionCount'),revised+' / '+original.length+' originals replaced · '+added+' added',revised+' / '+original.length+' من الأصلية مستبدلة · '+added+' مضافة');
 $('revisionProgress').max=Math.max(1,original.length);$('revisionProgress').value=revised;
 updateGridCount();
 for(const q of all){
  const id=slotId(q),added=isAdded(q),replaced=revisedSlots.has(id);
  const tile=node('button',list,id);tile.type='button';tile.className='slot-tile';
  tile.dataset.replaced=String(replaced);tile.dataset.added=String(added);
  tile.title=q.q||id;
  const refresh=()=>{
   const selected=mode==='entire'||selectedSlots.has(id);
   tile.dataset.selected=String(selected);
   tile.setAttribute('aria-pressed',String(selected));
   tile.setAttribute('aria-label',id+' · '+(added?'Added · مضاف':replaced?'Replaced · مستبدل':'Not replaced · غير مستبدل')+(selected?' · Selected · محدد':''));
   if(mode==='entire')tile.setAttribute('aria-disabled','true');
  };
  refresh();
  tile.onclick=()=>{
   if(busy||!authorized||mode!=='selected')return;
   if(selectedSlots.has(id))selectedSlots.delete(id);else selectedSlots.add(id);
   refresh();updateGridCount();
  };
 }
}
$('importMode').onchange=()=>{selectedSlots.clear();renderSlots()};
$('importLevel').onchange=()=>{selectedSlots.clear();renderSlots()};
$('selectSlots').onclick=()=>{for(const q of sortedSlots(importLevel()))selectedSlots.add(slotId(q));renderSlots()};
$('selectRemaining').onclick=()=>{selectedSlots.clear();for(const q of sortedSlots(importLevel()))if(!isAdded(q)&&!revisedSlots.has(slotId(q)))selectedSlots.add(slotId(q));renderSlots()};
$('clearSlots').onclick=()=>{selectedSlots.clear();renderSlots()};
$('resetRevision').onclick=async()=>{
 if(!authorized||busy)return;
 const level=importLevel();
 if(!confirm('Reset revision colours for '+levels[level][0]+' only? No questions or exam results will change. / إعادة ضبط ألوان هذا المستوى فقط؟ لن تتغير الأسئلة أو النتائج.'))return;
 setBusy(true);
 let saved=false;
 try{
  const {error}=await client.rpc('moon_admin_exam_reset_revision_v1',{p_level:level});
  if(error)throw error;saved=true;
  await fetchBank();
  if(signedOut)return;
  selectedSlots.clear();renderSlots();
  if(current&&!dirty){const fresh=bySlot(current.level,slotId(current));show(fresh||null);}
  importStatus('Revision colours reset for '+levels[level][0]+'. Questions unchanged.','تمت إعادة ضبط ألوان المستوى دون تغيير الأسئلة.');
 }catch(e){
  if(!signedOut){
   if(saved){authorized=false;$('examStudio').hidden=true;status('Colours reset. Reload to refresh the editor.','تمت إعادة ضبط الألوان. أعد تحميل المحرر.',true);}
   else importStatus('Reset not confirmed. Reload to check colours. '+(e.message||''),'لم يتم تأكيد إعادة الضبط. أعد تحميل الصفحة للتحقق.',true);
  }
 }finally{setBusy(false)}
};
function validateReplacement(qs,old){
 if(!old.length)throw Error('Select at least one question slot.');
 if(qs.length!==old.length)throw Error('Selected '+old.length+' slots but pasted '+qs.length+' questions. Counts must match.');
 const ids=new Set(old.map(slotId));
 const seen=new Set(group.flat().filter(q=>!ids.has(slotId(q))).map(questionKey));
 for(const [i,q] of qs.entries()){
  const key=questionKey(q);
  if(seen.has(key))throw Error('Replacement '+(i+1)+' duplicates another question in the final bank.');
  seen.add(key);
 }
}
function fillForm(q){
 $('questionLevel').value=String(q.level);
 setPair('question',[q.q,q.ar]);
 for(let i=0;i<4;i++)setPair('option_'+i,q.options[i]);
 $('correctAnswer').value=String(q.answer);
 setPair('explanation',q.explanation);setPair('reference',q.ref);
 dirty=true;pending=null;
}
$('copyFormat').onclick=async()=>{
 try{await navigator.clipboard.writeText(importTemplate);importStatus('Format copied.','تم نسخ التنسيق.')}
 catch{importStatus('Select and copy the format shown above.','حدد التنسيق أعلاه وانسخه.',true)}
};
$('quickFill').onclick=()=>{
 if(!authorized||busy)return;
 try{
  const qs=parseImport($('importText').value,current?Number($('questionLevel').value):Number($('importLevel').value));
  if(qs.length!==1)throw Error('Use Review new questions for a batch.');
  if((dirty||current)&&!confirm('Replace the current form contents? Nothing is saved until you review and publish. / استبدال محتوى النموذج الحالي؟ لن يتم الحفظ حتى المراجعة والنشر.'))return;
  fillForm(qs[0]);$('importText').value='';importStatus('Filled the editor. Review before saving.','تم ملء المحرر. راجع قبل الحفظ.');
  $('questionForm').scrollIntoView({block:'start',behavior:'smooth'});
 }catch(e){importStatus(e.message,'تحقق من تنسيق السؤال.',true)}
};
$('bulkReview').onclick=()=>{
 if(!authorized||busy)return;
 try{
  const mode=$('importMode').value||'add', qs=parseImport($('importText').value,importLevel());
  const old=mode==='add'?[]:targets();
  if(mode==='add')validateNew(qs);else {
   validateReplacement(qs,old);
   if(dirty&&!confirm('Discard unsaved manual edits if this replacement succeeds? / تجاهل التعديلات اليدوية غير المحفوظة عند نجاح الاستبدال؟'))return;
  }
  bulkPending=qs;
  replacementPending=mode==='add'?null:{level:importLevel(),entire:mode==='entire',entries:old.map((q,i)=>({id:slotId(q),original:q,question:qs[i]}))};
  bilingual($('bulkTitle'),mode==='add'?'Review new questions':'Review permanent replacement',mode==='add'?'مراجعة الأسئلة الجديدة':'مراجعة الاستبدال الدائم');
  bilingual($('bulkSummary'),mode==='add'?qs.length+' new question(s) · '+levels[qs[0].level][0]:qs.length+' replacement(s) · '+levels[qs[0].level][0]+' · no slots added or removed',mode==='add'?qs.length+' سؤال جديد · '+levels[qs[0].level][1]:qs.length+' استبدال · '+levels[qs[0].level][1]+' · دون إضافة أو حذف خانات');
  const root=$('bulkQuestions');root.replaceChildren();
  qs.forEach((q,i)=>{
   const detail=node('details',root);detail.className='bulk-item';detail.open=i===0;
   const summary=node('summary',detail,(mode==='add'?(i+1)+'. ':slotId(old[i])+' · ')+q.q);
   node('small',summary,q.ar).dir='rtl';
   if(mode!=='add'){
    const prior=node('div',detail);prior.className='slot-old';
    bilingual(prior,'Current question: '+old[i].q,'السؤال الحالي: '+old[i].ar);
    const label=node('p',detail);bilingual(label,'Replacement question','السؤال البديل');
   }
   renderQuestion(detail,q);
  });
  $('bulkProgress').textContent='';
  bilingual($('publishBulk'),mode==='add'?'Publish '+qs.length+' new question(s)':'Permanently replace '+qs.length+' slots',mode==='add'?'نشر '+qs.length+' سؤال جديد':'استبدال '+qs.length+' خانة نهائياً');
  $('bulkPreview').showModal();
 }catch(e){importStatus(e.message,'تحقق من الأسئلة والخانات قبل المتابعة.',true)}
};
$('closeBulk').onclick=()=>{if(!busy)$('bulkPreview').close()};
$('bulkPreview').addEventListener('cancel',e=>{if(busy)e.preventDefault()});
async function publishReplacement(plan){
 if(!confirm('Permanently replace '+plan.entries.length+' active question(s)? IDs and previous examination results will stay unchanged. / استبدال '+plan.entries.length+' سؤال نهائياً؟ ستبقى المعرفات والنتائج السابقة دون تغيير.'))return;
 setBusy(true);
 bilingual($('bulkProgress'),'Replacing all selected slots together…','جارٍ استبدال جميع الخانات المحددة معاً…');
 const activeId=slotId(current),activeLevel=current?.level;
 let succeeded=false,requestError=null;
 try{
  const {data,error}=await client.rpc('moon_admin_exam_replace_slots_v1',{p_level:plan.level,p_replacements:plan.entries,p_entire:plan.entire});
  if(error)throw error;
  succeeded=data?.replaced===plan.entries.length;
  if(!succeeded)throw Error('Unexpected replacement response. Verify the bank before retrying.');
 }catch(e){requestError=e}
 try{
  if(!signedOut){
   await fetchBank();
   // If the response was lost, verify all selected slots against the latest bank.
   const matches=plan.entries.filter(e=>{const q=bySlot(plan.level,e.id);return q&&exactQuestion(q)===exactQuestion(e.question)}).length;
   if(succeeded||matches===plan.entries.length){
    $('importText').value='';selectedSlots.clear();
    show(activeId?bySlot(activeLevel,activeId)||null:null);renderSlots();
    importStatus(plan.entries.length+' slots replaced. No questions added or removed.','تم استبدال '+plan.entries.length+' خانة دون إضافة أو حذف أسئلة.');
   }else{
    // The preview is stale after any failed request. Keep pasted text and reload
    // the latest IDs; a new explicit preview is required before retrying.
    const previous=activeId?bySlot(activeLevel,activeId):null;
    if(!dirty)show(previous||null);else renderPicker();
    importStatus('Replacement not confirmed. Review the refreshed bank before retrying. '+(requestError?.message||''),'لم يتم تأكيد الاستبدال. راجع البنك المحدّث قبل المحاولة مجدداً.',true);
   }
  }
 }catch(e){
  if(!signedOut){authorized=false;$('examStudio').hidden=true;status(succeeded?'Replacement saved. Reload to refresh the bank.':'Replacement not confirmed. Reload and inspect the selected slots before retrying.','أعد تحميل الصفحة وتحقق من الخانات قبل المتابعة.',true);}
 }
 if($('bulkPreview').open)$('bulkPreview').close();
 bulkPending=[];replacementPending=null;$('bulkQuestions').replaceChildren();setBusy(false);
 if(!signedOut&&authorized)$('importStatus').scrollIntoView({block:'center',behavior:'smooth'});
}
$('publishBulk').onclick=async()=>{
 if(!authorized||busy||!bulkPending.length)return;
 if(replacementPending)return publishReplacement(replacementPending);
 const batch=bulkPending.slice();let saved=0, failure=null;
 setBusy(true);
 try{
  for(const q of batch){
   if(signedOut||!authorized)throw Error('Administrator access required.');
   bilingual($('bulkProgress'),'Saving '+(saved+1)+' of '+batch.length+'…','جارٍ الحفظ '+(saved+1)+' من '+batch.length+'…');
   const {error}=await client.rpc('moon_admin_exam_edit',{p_action:'create',p_original:null,p_question:q});
   if(error)throw error;
   saved++;
  }
 }catch(e){failure=e}
 try{
  if(!signedOut){
   await fetchBank();
   if(current&&!dirty){const found=bySlot(current.level,slotId(current));if(found)current=found;}
  }
 }catch(e){
  if(!signedOut){
   authorized=false;$('examStudio').hidden=true;
   status('Confirmed '+saved+' of '+batch.length+' saved. Reload before retrying; the last request may have reached the server.','تم تأكيد حفظ '+saved+' من '+batch.length+' سؤال. أعد تحميل الصفحة قبل المحاولة مجدداً.',true);
  }
  failure=failure||e;
 }
 if(!signedOut&&authorized){
  if(failure){
   // Reconcile against the refreshed bank, including a save whose response was lost.
   const existing=new Set(group.flat().map(questionKey));
   const remaining=batch.filter(q=>!existing.has(questionKey(q)));
   $('importText').value=remaining.map(asImport).join('\n\n===\n\n');
   importStatus((batch.length-remaining.length)+' of '+batch.length+' found in bank. '+remaining.length+' remain. '+(failure.message||'Import interrupted.')+' Review remaining questions before retrying.','تم العثور على '+(batch.length-remaining.length)+' من '+batch.length+' في البنك. المتبقي '+remaining.length+'. راجع الأسئلة المتبقية قبل المحاولة مجدداً.',true);
  }else{
   $('importText').value='';
   importStatus('Published '+saved+' new question(s).','تم نشر '+saved+' سؤال جديد.');
  }
  renderPicker();
  $('importStatus').scrollIntoView({block:'center',behavior:'smooth'});
 }
 if($('bulkPreview').open)$('bulkPreview').close();
 bulkPending=[];replacementPending=null;$('bulkQuestions').replaceChildren();setBusy(false);
};

let previousLevel=bankLevel();
renderSlots();
$('bankLevel').onchange=()=>{
 if(!canLeave()){$('bankLevel').value=String(previousLevel);return}
 previousLevel=bankLevel();$('importLevel').value=String(previousLevel);selectedSlots.clear();renderSlots();$('questionSearch').value='';show();
};
$('questionSearch').oninput=renderPicker;
$('questionPick').onchange=()=>{
 const value=$('questionPick').value;
 if(value===''||!canLeave()){renderPicker();return}
 const q=bySlot(bankLevel(),value);if(q)show(q);
};
$('newQuestion').onclick=()=>{if(canLeave())show()};
$('questionForm').oninput=()=>{dirty=true};
$('questionForm').onsubmit=e=>{
 e.preventDefault();if(!authorized||busy)return;
 try{pending=values();preview(pending)}catch(err){status(err.message,'أكمل جميع الحقول باللغتين واختر الإجابة الصحيحة.',true)}
};
$('closePreview').onclick=()=>{if(!busy)$('questionPreview').close()};
$('questionPreview').addEventListener('cancel',e=>{if(busy)e.preventDefault()});
$('publishQuestion').onclick=()=>{if(pending&&!busy&&(!current||confirm('Permanently replace '+slotId(current)+'? / استبدال '+slotId(current)+' نهائياً؟')))mutate(current?'update':'create',pending).then(()=>{previousLevel=bankLevel()})};
$('deleteQuestion').onclick=()=>{if(current&&!busy&&confirm('Delete this question from future examinations? Past attempts will remain unchanged. / حذف السؤال من الاختبارات القادمة؟ لن تتغير المحاولات السابقة.'))mutate('delete')};
window.addEventListener('beforeunload',e=>{if(dirty||busy||$('importText').value.trim()){e.preventDefault();e.returnValue=''}});
client.auth.onAuthStateChange(event=>{
 if(event==='SIGNED_OUT'){
  signedOut=true;authorized=false;current=null;pending=null;dirty=false;for(const list of group)list.length=0;
  $('examStudio').hidden=true;if($('questionPreview').open)$('questionPreview').close();
  if($('bulkPreview').open)$('bulkPreview').close();bulkPending=[];replacementPending=null;selectedSlots.clear();revisedSlots.clear();$('slotList').replaceChildren();$('bulkQuestions').replaceChildren();$('importText').value='';
  $('previewQuestion').replaceChildren();$('questionForm').reset();$('questionPick').replaceChildren();
  status('Administrator access required.','يلزم دخول المسؤول.',true);
 }
});
(async()=>{
 try{
  const {data,error}=await client.rpc('moon_can_publish');
  if(error||data!==true)throw Error('Administrator access required.');
  await fetchBank();if(signedOut)return;authorized=true;$('examStudio').hidden=false;show();
  status('Private question bank · Welcome, Firemoon 💚','بنك الأسئلة الخاص · أهلاً فايرمون');
 }catch(e){status(e.message||'Exam editor unavailable.','محرر الاختبارات غير متاح.',true)}
})();
})();
