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
let current=null,dirty=false,busy=false,authorized=false,pending=null,signedOut=false;
const labels='ABCD';
const bilingual=(el,en,ar)=>{el.textContent=en;const small=document.createElement('small');small.lang='ar';small.dir='rtl';small.textContent=ar;el.append(small)};
const status=(en,ar,error=false)=>{bilingual($('examStatus'),en,ar);$('examStatus').dataset.error=String(error)};
const node=(tag,root,text='')=>{const el=document.createElement(tag);el.textContent=text;root.append(el);return el};
const option=(root,value,text)=>{const el=node('option',root,text);el.value=String(value);return el};
for(const [i,l] of levels.entries()){
 for(const id of ['bankLevel','questionLevel'])option($(id),i,l[0]+' · '+l[1]);
}
function pair(root,key,en,ar,multiline=true){
 const wrap=node('div',root);wrap.className='exam-field-pair';
 for(const [lang,label] of [['en',en+' — English'],['ar',ar+' — العربية']]){
  const labelEl=node('label',wrap,label);
  const input=node(multiline?'textarea':'input',labelEl);input.id=key+'_'+lang;input.required=true;
  if(!multiline)input.type='text';
  if(lang==='ar'){input.dir='rtl';input.lang='ar'}
 }
}
pair($('questionFields'),'question','Question','السؤال');
for(let i=0;i<4;i++){
 const wrap=node('div',$('optionsFields'));wrap.className='option-pair';
 node('strong',wrap,labels[i]);
 pair(wrap,'option_'+i,'Answer '+labels[i],'الإجابة '+labels[i],false);
}
pair($('referenceFields'),'explanation','Explanation','الشرح');
pair($('referenceFields'),'reference','Book reference','مرجع الكتاب',false);
function setPair(key,value){for(const [i,lang] of ['en','ar'].entries())$(key+'_'+lang).value=Array.isArray(value)?value[i]??'':''}
function getPair(key){return ['en','ar'].map(l=>$(key+'_'+l).value.trim())}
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
function preview(q){
 const root=$('previewQuestion');root.replaceChildren();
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
let previousLevel=bankLevel();
$('bankLevel').onchange=()=>{
 if(!canLeave()){$('bankLevel').value=String(previousLevel);return}
 previousLevel=bankLevel();$('questionSearch').value='';show();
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
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
client.auth.onAuthStateChange(event=>{
 if(event==='SIGNED_OUT'){
  signedOut=true;authorized=false;current=null;pending=null;dirty=false;for(const list of group)list.length=0;
  $('examStudio').hidden=true;if($('questionPreview').open)$('questionPreview').close();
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
