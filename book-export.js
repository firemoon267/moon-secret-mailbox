/* Private PDF exporter. All manuscript data comes from an admin-only RPC.
   Raster typesetting uses the browser's native Arabic font shaping and bidi
   layout, with direct PDF download and no external PDF service. */
(()=>{
'use strict';
const db=()=>supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true}});
let client,permission,arabicFontPromise;
async function loadArabicFont(){
 if(!arabicFontPromise)arabicFontPromise=(async()=>{
  for(const [family,weight,file] of [['Moon Arabic','400','NotoNaskhArabic-Regular.ttf'],['Moon Arabic','700','NotoNaskhArabic-Bold.ttf'],['Moon Latin','400','NotoSerif-Regular.ttf'],['Moon Latin','700','NotoSerif-Bold.ttf']]){
   const url=new URL('book-fonts/'+file,document.baseURI).href;
   const font=new FontFace(family,'url("'+url+'")',{weight});await font.load();document.fonts.add(font);
  }
 })().catch(e=>{arabicFontPromise=null;throw e});
 return arabicFontPromise;
}
const langNames={en:'English',ar:'العربية',both:'English + العربية'};
const W=1240,H=1754,M=120,MAX=H-125;
const ink='#243f35',gold='#a67a36',paper='#fff9ea';
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s);
function groupBook(pages){
 const groups=[];let group;
 const appendix=/^\s*(?:official academy appendix|academy appendix|appendix)(?:\s*[:—–-].*)?\s*$/im;
 for(const d of pages){
  let en=d.body_en||'',ar=d.body_ar||'',match=appendix.exec(en),stop=false;
  // Match the on-site reader's manuscript boundaries (exclude academy-only appendices).
  if(match){if(!en.slice(0,match.index).trim())break;const am=/^\s*(?:الملحق(?: الرسمي)?(?: للأكاديمية)?|ملحق الأكاديمية)(?:\s*[:—–-].*)?\s*$/m.exec(ar);if(am){en=en.slice(0,match.index);ar=ar.slice(0,am.index);stop=true}}
  if(!group||group.chapter!==d.chapter){group={chapter:d.chapter,title_en:d.title_en||'',title_ar:d.title_ar||'',en:[],ar:[]};groups.push(group)}
  if(en.trim())group.en.push(en);if(ar.trim())group.ar.push(ar);if(stop)break;
 }
 return groups;
}
function makePdf(images){
 const chunks=[],offsets=[0];let cursor=0;
 const add=v=>{const b=typeof v==='string'?bytes(v):v;chunks.push(b);cursor+=b.length};
 const object=(id,parts)=>{offsets[id]=cursor;add(id+' 0 obj\n');for(const p of parts)add(p);add('\nendobj\n')};
 add('%PDF-1.4\n%');add(new Uint8Array([226,227,207,211]));add('\n');
 object(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 object(2,['<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>']);
 images.forEach((im,i)=>{const page=3+i*3,stream=bytes('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q\n');
  object(page,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+(page+1)+' 0 R >> >> /Contents '+(page+2)+' 0 R >>']);
  object(page+1,['<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+im.length+' >>\nstream\n',im,'\nendstream']);
  object(page+2,['<< /Length '+stream.length+' >>\nstream\n',stream,'endstream']);
 });
 const xref=cursor;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(let i=1;i<offsets.length;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
function font(ctx,size,lang,bold=false){ctx.font=(bold?'bold ':'')+size+'px '+(lang==='ar'?'Moon Arabic, Moon Latin, Noto Naskh Arabic, Tahoma, Arial, sans-serif':'Moon Latin, Georgia, Times New Roman, serif');ctx.direction=lang==='ar'?'rtl':'ltr';ctx.textAlign=lang==='ar'?'right':'left';ctx.textBaseline='top'}
function wrap(ctx,text,width){
 const result=[];
 for(const p of String(text).split(/\r?\n/)){
  if(!p.trim()){result.push('');continue}
  let line='';
  for(const word of p.trim().split(/\s+/)){
   if(ctx.measureText(line?line+' '+word:word).width<=width){line=line?line+' '+word:word;continue}
   if(line){result.push(line);line=''}
   if(ctx.measureText(word).width<=width){line=word;continue}
   let part='';for(const letter of Array.from(word)){if(part&&ctx.measureText(part+letter).width>width){result.push(part);part=''}part+=letter}line=part;
  }
  result.push(line);
 }
 return result;
}
async function exportBook(data,number,titles,language){
 const groups=groupBook(data);if(!groups.length)throw Error('No readable pages / لا توجد صفحات للقراءة');
 const langs=language==='both'?['en','ar']:[language],canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d',{alpha:false});const images=[];let y=0,chapterLabel='',pageLang=langs[0],pageNo=0;
 async function savePage(){const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('PDF image failed')),'image/jpeg',.91));images.push(new Uint8Array(await blob.arrayBuffer()))}
 function border(bg=paper){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);ctx.lineWidth=3;ctx.strokeStyle=gold;ctx.strokeRect(43,43,W-86,H-86);ctx.lineWidth=1;ctx.strokeRect(54,54,W-108,H-108)}
 function center(text,size,lang,yy,bold=false,color=ink){font(ctx,size,lang,bold);ctx.fillStyle=color;ctx.textAlign='center';let lines=wrap(ctx,text,W-2*M);for(const l of lines){ctx.fillText(l,W/2,yy);yy+=size*1.42}return yy}
 border('#183a31');ctx.fillStyle='#f7e5bd';ctx.beginPath();ctx.arc(W/2,285,72,0,Math.PI*2);ctx.fill();ctx.fillStyle='#183a31';ctx.beginPath();ctx.arc(W/2+31,260,68,0,Math.PI*2);ctx.fill();
 let cy=460;
 for(const l of langs){cy=center(l==='ar'?'الكتاب '+number:'BOOK '+number,37,l,cy,true,'#ddbf7d')+26;cy=center(titles[l],67,l,cy,true,'#fff3d6')+70}
 ctx.strokeStyle='#ccad6f';ctx.beginPath();ctx.moveTo(M+130,cy);ctx.lineTo(W-M-130,cy);ctx.stroke();
 cy+=45;for(const l of langs)cy=center(l==='ar'?'الفصول المكتوبة':'THE WRITTEN CHAPTERS',35,l,cy,false,'#ddbf7d')+15;
 for(const l of langs)center(l==='ar'?'من فايرمون إلى M11':'From Firemoon to M11',33,l,cy+=68,false,'#fff3d6');
 await savePage();
 function start(lang,label){pageLang=lang;chapterLabel=label;pageNo++;border();font(ctx,25,lang);ctx.fillStyle=gold;ctx.fillText(label,lang==='ar'?W-M:M,82);ctx.strokeStyle='#d7bd89';ctx.beginPath();ctx.moveTo(M,124);ctx.lineTo(W-M,124);ctx.stroke();ctx.textAlign='center';ctx.fillText(String(pageNo),W/2,H-92);y=160}
 async function newPage(lang,label){if(pageNo)await savePage();start(lang,label)}
 async function textBlock(value,size,lang,bold=false,color=ink){
  font(ctx,size,lang,bold);let lines=wrap(ctx,value,W-2*M);const spacing=size*(lang==='ar'?1.8:1.55);
  for(const line of lines){
   if(y+spacing>MAX){await newPage(pageLang,chapterLabel);font(ctx,size,lang,bold)}
   ctx.fillStyle=color;ctx.fillText(line,lang==='ar'?W-M:M,y);y+=line?spacing:spacing*.6;
  }
 }
 for(const group of groups){
  for(const l of langs){
   const label=(l==='ar'?'الفصل ':'Chapter ')+group.chapter;
   await newPage(l,label);
   const title=group['title_'+l].replace(l==='ar'?/^الفصل\s+[^—–:-]+[—–:-]\s*/:/^Chapter\s+(?:\w+|\d+)\s*[—–:-]\s*/i,'');
   if(title){await textBlock(title,54,l,true,gold);y+=35}
   for(const body of group[l]){await textBlock(body,33,l);y+=26}
  }
 }
 if(pageNo)await savePage();
 canvas.width=canvas.height=1;
 return makePdf(images);
}
function attach(parent,i,titles){
 if(!client)client=db();
 if(!permission)permission=client.rpc('moon_can_publish').then(r=>!r.error&&r.data===true).catch(()=>false);
 permission.then(allowed=>{
  if(!allowed||!parent.isConnected)return;
  const section=document.createElement('div');section.className='moon-book-export';section.style.cssText='display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;width:100%;margin:6px 0';
  const select=document.createElement('select');select.setAttribute('aria-label','Export language / لغة التصدير');select.style.cssText='max-width:100%;min-height:40px;padding:6px;border:1px solid #bba16d;border-radius:8px;background:#fff6e0;color:#254137;font-size:16px';
  for(const [value,label] of Object.entries(langNames)){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option)}
  const button=document.createElement('button');button.type='button';button.textContent='↓ Export PDF';const ar=document.createElement('small');ar.lang='ar';ar.dir='rtl';ar.textContent='تصدير PDF';button.append(ar);
  const status=document.createElement('p');status.setAttribute('role','status');status.style.cssText='flex-basis:100%;margin:0;text-align:center;font-size:13px';section.append(select,button,status);parent.append(section);
  button.onclick=async()=>{button.disabled=select.disabled=true;status.textContent='Preparing your book… / جارٍ تجهيز الكتاب…';try{
   const selected=select.value;
   const {data,error}=await client.rpc('moon_admin_book_export',{p_book_id:i});if(error)throw error;if(!Array.isArray(data))throw Error('Book unavailable');
   await loadArabicFont();await document.fonts.ready;
   const pdf=await exportBook(data,i+1,titles,selected);
   const url=URL.createObjectURL(pdf),a=document.createElement('a');a.href=url;a.download='Moon-Book-'+String(i+1).padStart(2,'0')+'-'+selected+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='PDF prepared. Check downloads. / تم تجهيز الملف، تحقق من التنزيلات.';
  }catch(e){status.textContent='Export unavailable. / التصدير غير متاح. '+(e.message||'')}finally{button.disabled=select.disabled=false}};
 });
}
/* Admin question-bank export: the RPC is read-only, never calls exam start/submit,
   and returns source-bank questions in canonical order (not a practice attempt). */
async function exportExam(groups,levels,language){
 if(!Array.isArray(groups)||!groups.length)throw Error('Question bank unavailable / بنك الأسئلة غير متاح');
 const langs=language==='both'?['en','ar']:[language],canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d',{alpha:false});const images=[];let y=0,page=0,levelTitle='',headerLang=langs[0];
 const left=94,right=W-left,limit=H-115;
 const missing=l=>l==='ar'?'غير متوفر':'Not provided';
 const txt=(v,l)=>typeof v==='string'&&v.trim()?v:missing(l);
 const pair=(v,l)=>txt(Array.isArray(v)?v[l==='ar'?1:0]:null,l);
 const mark=(i)=>String.fromCharCode(65+i);
 const accent='#a67a36';
 function frame(){
  ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
  ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.strokeRect(35,35,W-70,H-70);
  font(ctx,23,headerLang,true);ctx.fillStyle=gold;
  ctx.fillText(levelTitle,headerLang==='ar'?right:left,67);
  ctx.strokeStyle='#d7bd89';ctx.beginPath();ctx.moveTo(left,113);ctx.lineTo(right,113);ctx.stroke();
  ctx.textAlign='center';font(ctx,22,'en');ctx.textAlign='center';ctx.fillText(String(page),W/2,H-83);
  y=140;
 }
 async function save(){
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('PDF image failed')),'image/jpeg',.9));
  images.push(new Uint8Array(await blob.arrayBuffer()));
 }
 async function next(){if(page)await save();page++;frame()}
 function block(text,language,size=30,bold=false,color=ink){font(ctx,size,language,bold);return {lines:wrap(ctx,text,right-left),language,size,bold,color,spacing:size*(language==='ar'?1.68:1.42)}}
 const height=b=>b.lines.length*b.spacing;
 async function draw(b){
  for(const line of b.lines){
   if(y+b.spacing>limit)await next();
   font(ctx,b.size,b.language,b.bold);ctx.fillStyle=b.color;ctx.fillText(line,b.language==='ar'?right:left,y);y+=b.spacing;
  }
 }
 for(const group of groups){
  const level=Number(group.level);
  if(!Number.isInteger(level)||level<0||level>=levels.length||!Array.isArray(group.questions))throw Error('Invalid examination bank / بنك اختبارات غير صالح');
  // Save the previous populated page before changing its running heading.
  if(page)await save();
  const [en,ar,count,passing]=levels[level];
  headerLang=langs[0];
  levelTitle=headerLang==='ar'?'بنك أسئلة الاختبار · '+ar:'Examination question bank · '+en;
  page++;frame();
  for(const l of langs){
   const isAr=l==='ar';
   await draw(block(isAr?ar:en,l,47,true,gold));
   await draw(block(isAr?'عدد أسئلة البنك: '+group.questions.length+' · عدد الأسئلة في الاختبار: '+count+' · نسبة النجاح: '+passing+'٪':'Bank questions: '+group.questions.length+' · Questions per attempt: '+count+' · Passing: '+passing+'%',l,26,false));
  }
  if(level>=3&&group.questions.length<count){
   for(const l of langs)await draw(block(l==='ar'?'قد يتضمن الاختبار أسئلة من المستويات السابقة. صدّر جميع المستويات لمراجعة البنك الكامل.':'This examination also draws from earlier levels. Export all levels to review the entire bank.',l,24,false,'#876222'));
  }
  y+=22;
  if(!group.questions.length){await draw(block(langs[0]==='ar'?'لا توجد أسئلة في هذا المستوى.':'No questions in this level.',langs[0],30));continue}
  for(let i=0;i<group.questions.length;i++){
   const q=group.questions[i]||{},blocks=[];
   const validAnswer=Number.isInteger(q.answer)&&Array.isArray(q.options)&&q.answer>=0&&q.answer<q.options.length;
   for(const l of langs){
    const isAr=l==='ar';
    blocks.push(block((isAr?'السؤال ':'Question ')+(i+1)+' · '+txt(isAr?q.ar:q.q,l),l,33,true));
    if(Array.isArray(q.options)&&q.options.length){
     q.options.forEach((option,j)=>blocks.push(block(mark(j)+'. '+pair(option,l),l,29,false)));
    }else blocks.push(block(isAr?'خيارات الإجابة غير متوفرة.':'Answer options unavailable.',l,28,true,'#952f39'));
    const correct=validAnswer?mark(q.answer)+'. '+pair(q.options[q.answer],l):(isAr?'مفتاح الإجابة غير صالح أو غير متوفر':'Invalid or missing answer key');
    blocks.push(block((isAr?'الإجابة الصحيحة: ':'Correct answer: ')+correct,l,29,true,validAnswer?'#276843':'#952f39'));
    blocks.push(block((isAr?'الشرح: ':'Explanation: ')+pair(q.explanation,l),l,26,false,'#3b5144'));
    blocks.push(block((isAr?'المصدر: ':'Source: ')+pair(q.ref,l),l,26,false,'#876222'));
   }
   const total=blocks.reduce((n,b)=>n+height(b),0)+36;
   if(y+total>limit&&total<=limit-140)await next();
   for(const b of blocks)await draw(b);
   y+=14;
   if(y+22<limit){ctx.strokeStyle='#e0cba1';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();y+=23}
  }
 }
 if(page)await save();
 canvas.width=canvas.height=1;
 return makePdf(images);
}
function attachExam(parent,levels){
 if(!client)client=db();
 // A fresh publisher check controls UI visibility; the RPC independently enforces it.
 client.rpc('moon_can_publish').then(result=>{
  if(result.error||result.data!==true||!parent.isConnected||parent.querySelector('.moon-exam-export'))return;
  const box=document.createElement('section');box.className='moon-exam-export';box.style.cssText='box-sizing:border-box;width:100%;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;padding:10px;margin:8px auto;border:1px solid #ad8858;border-radius:10px;background:#23483a;color:#fff0cb;overflow-wrap:anywhere';
  const heading=document.createElement('strong');heading.textContent='Private Exam Bank';heading.style.cssText='flex-basis:100%;font-size:15px;text-align:center;color:#ffe2a8';
  const titleAr=document.createElement('small');titleAr.lang='ar';titleAr.dir='rtl';titleAr.textContent='بنك الاختبارات الخاص';titleAr.style.cssText='display:block;font-size:12px;color:#f0d9ae';heading.append(titleAr);box.append(heading);
  function select(label,options){
   const s=document.createElement('select');s.setAttribute('aria-label',label);s.style.cssText='flex:1 1 135px;min-width:0;max-width:100%;min-height:42px;padding:6px;border:1px solid #bba16d;border-radius:8px;background:#fff6e0;color:#254137;font-size:16px';
   for(const [value,text] of options){const o=document.createElement('option');o.value=String(value);o.textContent=text;s.append(o)}box.append(s);return s;
  }
  const level=select('Question-bank level / مستوى بنك الأسئلة',[['all','All six levels · كل المستويات'],...levels.map((l,i)=>[i,l[0]+' · '+l[1]])]);
  const language=select('Export language / لغة التصدير',Object.entries(langNames));
  const button=document.createElement('button');button.type='button';button.textContent='↓ Export Exam PDF';button.style.cssText='flex:1 1 100%;min-height:44px;padding:8px;background:#dfc18a;color:#17382b;border:1px solid #b89b60;border-radius:8px;font-weight:600';
  const ar=document.createElement('small');ar.lang='ar';ar.dir='rtl';ar.textContent='تصدير الاختبارات PDF';ar.style.cssText='display:block;font-size:12px';button.append(ar);
  const status=document.createElement('p');status.setAttribute('role','status');status.style.cssText='flex-basis:100%;margin:0;text-align:center;font-size:12px;color:#f0d9ae';
  box.append(button,status);parent.prepend(box);
  button.onclick=async()=>{
   button.disabled=level.disabled=language.disabled=true;
   status.textContent='Preparing the private question bank… / جارٍ تجهيز بنك الأسئلة الخاص…';
   try{
    const selectedLevel=level.value,selectedLanguage=language.value;
    const {data,error}=await client.rpc('moon_admin_exam_export',{p_level:selectedLevel==='all'?null:Number(selectedLevel)});
    if(error)throw error;
    if(!Array.isArray(data)||!data.length)throw Error('Question bank not available');
    await loadArabicFont();await document.fonts.ready;
    const pdf=await exportExam(data,levels,selectedLanguage);
    const url=URL.createObjectURL(pdf),a=document.createElement('a');a.href=url;a.download='Moon-Exam-Bank-'+(selectedLevel==='all'?'All-Levels':levels[Number(selectedLevel)][0])+'-'+selectedLanguage+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    status.textContent='PDF ready. Check downloads. / تم تجهيز ملف PDF، تحقق من التنزيلات.';
   }catch(e){status.textContent='Exam export unavailable / تعذر تصدير الاختبارات. '+(e.message||'')}finally{button.disabled=level.disabled=language.disabled=false}
  };
 }).catch(()=>{});
}

window.MoonBookExport={attach,attachExam};
})();
