/* Compact M11 time dashboard, one list at a time. The server returns aggregates only. */
const zones={'Asia/Riyadh':3,'Asia/Kuala_Lumpur':8};
function timeRange(period,zone,now=new Date()){
 const offset=zones[zone]*3600000,d=new Date(now.getTime()+offset),day=86400000;
 const midnight=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-offset;
 if(period==='0')return [null,now.getTime()+1];
 if(period==='yesterday')return [midnight-day,midnight];
 if(period==='month')return [Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)-offset,now.getTime()+1];
 return [midnight-(Number(period)-1)*day,now.getTime()+1];
}
const titles={
 room:{academy:['Unwritten Chapter','الفصل الذي لم يُكتب بعد'],nonsense:['Nonsense Department','قسم السخافة'],delivery:['Daily Delivery Station','محطة البريد اليومي'],private:['Private Room','الغرفة الخاصة'],hug:['Hug Station','محطة الأحضان'],mood:['Emergency Mood Rescue','قسم إنقاذ المزاج'],mailbox:['Secret Mailbox','صندوق الرسائل السرية'],surprise:['Surprise Room','غرفة المفاجآت'],reception:['Reception','الاستقبال'],welcome:['Welcome','الترحيب'],entrance:['Entrance','المدخل']},
 book:{
 '0':['The Moon Encyclopaedia','موسوعة القمر'],'1':['The Psychology of Moon','علم نفس القمر'],'2':['The Arts of Understanding Moon','فن فهم القمر'],'3':['Advance Chaos Study','دراسات الفوضى المتقدمة'],'4':['The Language of Moon','لغة القمر'],'5':['The Chronicles of Moon and M11','سجلات مون وM11'],'6':['The Moon’s Daily Routine','روتين القمر اليومي'],'7':['The Presidential Incident','حادثة الرئاسة'],'8':['The Moon Emergency Manual','دليل طوارئ القمر'],'9':['Forbidden Moonology','علم القمر المحظور']
 },
 game:{memory:['Memory Laboratory','مختبر الذاكرة'],puzzle:['Ghost’s Puzzle Chamber','غرفة ألغاز غوست'],catch:['Catch That Cat','أمسك بذلك القط'],dice:['Ghostdoku','سودوكو غوست'],moonstream:['Moonstream','تيار القمر'],sense:['Mainstream','مين ستريم'],recall:['Recall','التذكر'],moon:['Moon game','لعبة القمر'],quiz:['Quiz','اختبار']},
 activity:{daily_mission:['Daily Mission','مهمة اليوم'],moon_weather:['Moon Weather','طقس القمر'],daily_nonsense:['Daily Nonsense','سخافات اليوم'],mission_archive:['Mission Archives','أرشيف المهام'],book_library:['Written Chapters Library','مكتبة الفصول المكتوبة'],examinations:['Examinations','الاختبارات'],academic_journey:['Academic Journey','الرحلة الأكاديمية'],golden_keepsakes:['Golden Keepsakes','الذكريات الذهبية'],letter_reading:['Reading letters','قراءة الرسائل'],secret_terminal:['Secret Terminal','المحطة السرية']}
};
function timeLabel(seconds){
 if(!Number.isFinite(seconds)||seconds<=0)return '—';
 const n=Math.floor(seconds),hours=Math.floor(n/3600),mins=Math.floor(n%3600/60);
 return hours?hours+'h'+(mins?' '+mins+'m':''):mins?mins+'m'+(n%60?' '+(n%60)+'s':''):n+'s';
}
(async()=>{
 const $=id=>document.getElementById(id),db=supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true}});
 let scope='room',data=null,serial=0;
 const role=await db.rpc('moon_can_publish');
 if(role.error||role.data!==true){$('status').textContent='Administrator access required / يلزم دخول المسؤول';return}
 const q=new URLSearchParams(location.search),aurora=location.pathname.includes('/aurora/');
 if(aurora){$('obsBack').href='aurora/private.html';$('obsBack').textContent='‹ Private Room · الغرفة الخاصة'}
 else if(q.get('world')==='bloom'&&q.get('from')==='pillow'){$('obsBack').href='bloom/private.html';$('obsBack').textContent='‹ Private Room · الغرفة الخاصة'}
 try{const saved=localStorage.getItem('moon-observatory-zone');if(Object.hasOwn(zones,saved))$('timezone').value=saved}catch{}
 $('report').hidden=false;
 function render(){
  const root=$('durationList');root.replaceChildren();root.scrollTop=0;
  if(!data){$('note').textContent='';return}
  const sums=new Map();for(const r of data.totals||[]){if(r.scope===scope&&Object.hasOwn(titles[scope],r.item)){const n=Number(r.seconds);if(Number.isFinite(n)&&n>0)sums.set(r.item,(sums.get(r.item)||0)+n)}}
  const entries=Object.entries(titles[scope]).filter(([k])=>scope!=='game'||['memory','puzzle','catch','dice','moonstream'].includes(k)||sums.has(k)).sort((a,b)=>(sums.get(b[0])||0)-(sums.get(a[0])||0));
  for(const [key,[en,ar]] of entries){
   const row=document.createElement('div');row.className='duration-row';const name=document.createElement('div');name.className='duration-name';name.textContent=en;
   const secondary=document.createElement('small');secondary.lang='ar';secondary.dir='rtl';secondary.textContent=ar;name.append(secondary);
   const n=sums.get(key),value=document.createElement('div');value.className='duration-time'+(n?'':' empty');value.textContent=timeLabel(n);value.setAttribute('aria-label',n?timeLabel(n)+' approximate active time':'No recorded time / لا وقت مسجل');row.append(name,value);root.append(row);
  }
  const note=$('note');note.replaceChildren(document.createTextNode(scope==='room'?'Approximate active time. — means no recorded time.':'Approximate screen time, after M11 opts into detailed analytics. — means no recorded time.'));
  const ar=document.createElement('small');ar.lang='ar';ar.dir='rtl';ar.textContent=scope==='room'?'مدة النشاط التقريبية. الرمز — يعني لا وقت مسجل.':'وقت الشاشة التقريبي بعد موافقة M11 على الإحصائيات التفصيلية. الرمز — يعني لا وقت مسجل.';note.append(ar);
 }
 async function load(){
  const request=++serial;data=null;render();$('status').textContent='Loading time… / جارٍ تحميل الوقت…';$('refresh').disabled=true;
  const [start,end]=timeRange($('period').value,$('timezone').value);
  try{
   const {data:result,error}=await db.rpc('moon_admin_duration_report',{p_start:start===null?null:new Date(start).toISOString(),p_end:new Date(end).toISOString()});
   if(request!==serial)return;if(error||!Array.isArray(result?.totals))throw error||Error('Invalid report');
   data=result;render();$('status').textContent='';
  }catch(e){if(request===serial)$('status').textContent='Could not load time / تعذر تحميل الوقت. '+(e.message||'')}
  finally{if(request===serial)$('refresh').disabled=false}
 }
 const buttons=[...$('durationTabs').querySelectorAll('button')];
 buttons.forEach(button=>button.onclick=()=>{scope=button.dataset.scope;buttons.forEach(b=>b.setAttribute('aria-selected',String(b===button)));render()});
 $('period').onchange=load;$('timezone').onchange=()=>{try{localStorage.setItem('moon-observatory-zone',$('timezone').value)}catch{}load()};$('refresh').onclick=load;
 db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){serial++;data=null;$('report').hidden=true;$('status').textContent='Sign in again / سجل الدخول مجددًا'}});
 await load();
})();
