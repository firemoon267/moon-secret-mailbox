(()=>{
'use strict';
const $=id=>document.getElementById(id);
const levels=[
 ['Beginner','المبتدئ',20],['Intermediate','المتوسط',25],['Advanced','المتقدم',30],
 ['Expert','الخبير',40],['Master','المتمرس',50],['Grand Final','الاختبار النهائي',60]
];
const world=new URL(location.href).searchParams.get('world');
$('back').href=world==='aurora'?'aurora/editor.html':world==='bloom'?'editor.html?world=bloom':'editor.html';
const client=supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{
 auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}
});
const group=Array.from({length:6},()=>[]);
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
 const count=questions.length,required=levels[level][2];
 const en=count+' bank questions · '+required+' per examination'+(level>=3?' · earlier levels may fill remaining places':'');
 const ar=count+' سؤال في البنك · '+required+' سؤالًا في الاختبار'+(level>=3?' · قد تُستكمل من المستويات السابقة':'');
 bilingual($('bankCount'),en,ar);
 const pick=$('questionPick');pick.replaceChildren();
 option(pick,'','Choose an existing question… / اختر سؤالاً موجوداً…');
 questions.forEach((q,i)=>{
  if(query&&!([q.q,q.ar,...(q.ref||[])].join(' ').toLowerCase().includes(query)))return;
  option(pick,i,(i+1)+'. '+String(q.q||q.ar||'Untitled').replace(/\s+/g,' ').slice(0,125));
 });
 const i=questions.indexOf(current);
 pick.value=i<0?'':String(i);
 if(pick.selectedIndex<0)pick.value='';
}
function show(q=null){
 current=q;dirty=false;pending=null;
 $('questionLevel').value=q?String(q.level):String(bankLevel());
 setPair('question',q?[q.q,q.ar]:[]);
 for(let i=0;i<4;i++)setPair('option_'+i,q?.options?.[i]);
 $('correctAnswer').value=Number.isInteger(q?.answer)&&q.answer>=0&&q.answer<4?String(q.answer):'';
 setPair('explanation',q?.explanation);
 setPair('reference',q?.ref);
 bilingual($('formTitle'),q?'Edit question':'New question',q?'تعديل السؤال':'سؤال جديد');
 bilingual($('reviewQuestion'),q?'Review & update':'Review & publish',q?'مراجعة وتحديث':'مراجعة ونشر');
 $('deleteQuestion').hidden=!q;renderPicker();
}
function setBusy(value){
 busy=value;
 for(const el of $('examStudio').querySelectorAll('input,select,textarea,button'))el.disabled=value;
 $('closePreview').disabled=value;
 $('publishQuestion').disabled=value;
 $('closeBulk').disabled=value;
 $('publishBulk').disabled=value;
}
async function fetchBank(){
 const {data,error}=await client.rpc('moon_admin_exam_export',{p_level:null});
 if(error)throw error;
 if(signedOut)throw Error('Administrator access required.');
 if(!Array.isArray(data)||data.length!==6)throw Error('Question bank not available.');
 const next=Array.from({length:6},()=>null);
 for(const item of data){
  if(!Number.isInteger(item.level)||item.level<0||item.level>5||!Array.isArray(item.questions)||next[item.level])throw Error('Invalid question bank response.');
  next[item.level]=item.questions;
 }
 if(next.some(x=>!x))throw Error('Incomplete question bank.');
 for(let i=0;i<6;i++)group[i]=next[i];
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
 const root=$('previewQuestion');root.replaceChildren();renderQuestion(root,q);
 bilingual($('publishQuestion'),current?'Update question':'Publish question',current?'تحديث السؤال':'نشر السؤال');
 $('questionPreview').showModal();
}
async function mutate(action,q=null){
 if(!authorized||busy)return;
 const original=current;
 setBusy(true);
 status('Saving question bank…','جارٍ حفظ بنك الأسئلة…');
 let changed=false;
 try{
  const {data,error}=await client.rpc('moon_admin_exam_edit',{p_action:action,p_original:original,p_question:q});
  if(error)throw error;
  changed=true;dirty=false;
  if($('questionPreview').open)$('questionPreview').close();
  await fetchBank();
  if(action==='delete'){
   show();status('Question deleted.','تم حذف السؤال.');
  }else{
   const saved=data?.question;
   if(!saved||!Number.isInteger(saved.level))throw Error('Saved, but the response could not be read.');
   $('bankLevel').value=String(saved.level);$('questionSearch').value='';
   const found=group[saved.level].find(v=>JSON.stringify(v)===JSON.stringify(saved));
   show(found||null);
   status(action==='create'?'Question published.':'Question updated.',action==='create'?'تم نشر السؤال.':'تم تحديث السؤال.');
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
  const qs=parseImport($('importText').value,Number($('importLevel').value));validateNew(qs);
  bulkPending=qs;
  bilingual($('bulkSummary'),qs.length+' new question(s) · '+levels[qs[0].level][0],qs.length+' سؤال جديد · '+levels[qs[0].level][1]);
  const root=$('bulkQuestions');root.replaceChildren();
  qs.forEach((q,i)=>{
   const detail=node('details',root);detail.className='bulk-item';detail.open=i===0;
   const summary=node('summary',detail,(i+1)+'. '+q.q);
   node('small',summary,q.ar).dir='rtl';
   renderQuestion(detail,q);
  });
  $('bulkProgress').textContent='';
  bilingual($('publishBulk'),'Publish '+qs.length+' new question(s)','نشر '+qs.length+' سؤال جديد');
  $('bulkPreview').showModal();
 }catch(e){importStatus(e.message,'تحقق من الأسئلة قبل الاستيراد.',true)}
};
$('closeBulk').onclick=()=>{if(!busy)$('bulkPreview').close()};
$('bulkPreview').addEventListener('cancel',e=>{if(busy)e.preventDefault()});
$('publishBulk').onclick=async()=>{
 if(!authorized||busy||!bulkPending.length)return;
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
   if(current){const found=group[current.level].find(q=>JSON.stringify(q)===JSON.stringify(current));if(found)current=found;}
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
 bulkPending=[];$('bulkQuestions').replaceChildren();setBusy(false);
};

let previousLevel=bankLevel();
$('bankLevel').onchange=()=>{
 if(!canLeave()){$('bankLevel').value=String(previousLevel);return}
 previousLevel=bankLevel();$('importLevel').value=String(previousLevel);$('questionSearch').value='';show();
};
$('questionSearch').oninput=renderPicker;
$('questionPick').onchange=()=>{
 const value=$('questionPick').value;
 if(value===''||!canLeave()){renderPicker();return}
 const q=group[bankLevel()][Number(value)];if(q)show(q);
};
$('newQuestion').onclick=()=>{if(canLeave())show()};
$('questionForm').oninput=()=>{dirty=true};
$('questionForm').onsubmit=e=>{
 e.preventDefault();if(!authorized||busy)return;
 try{pending=values();preview(pending)}catch(err){status(err.message,'أكمل جميع الحقول باللغتين واختر الإجابة الصحيحة.',true)}
};
$('closePreview').onclick=()=>{if(!busy)$('questionPreview').close()};
$('questionPreview').addEventListener('cancel',e=>{if(busy)e.preventDefault()});
$('publishQuestion').onclick=()=>{if(pending&&!busy)mutate(current?'update':'create',pending).then(()=>{previousLevel=bankLevel()})};
$('deleteQuestion').onclick=()=>{if(current&&!busy&&confirm('Delete this question from future examinations? Past attempts will remain unchanged. / حذف السؤال من الاختبارات القادمة؟ لن تتغير المحاولات السابقة.'))mutate('delete')};
window.addEventListener('beforeunload',e=>{if(dirty||busy||$('importText').value.trim()){e.preventDefault();e.returnValue=''}});
client.auth.onAuthStateChange(event=>{
 if(event==='SIGNED_OUT'){
  signedOut=true;authorized=false;current=null;pending=null;dirty=false;for(const list of group)list.length=0;
  $('examStudio').hidden=true;if($('questionPreview').open)$('questionPreview').close();
  if($('bulkPreview').open)$('bulkPreview').close();bulkPending=[];$('bulkQuestions').replaceChildren();$('importText').value='';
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
