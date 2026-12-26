// Observatory display is selectable; game/mail daily resets are not affected.
const observatoryZones={
 'Asia/Riyadh':{offset:3,label:'Saudi Arabia (KSA) · توقيت السعودية'},
 'Asia/Kuala_Lumpur':{offset:8,label:'Malaysia (MYT) · توقيت ماليزيا'}
};
function observatoryStart(days,zone,now=new Date()){
 if(!days)return -Infinity;
 const offset=observatoryZones[zone].offset*3600000;
 const local=new Date(now.getTime()+offset);
 return Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate()-days+1)-offset;
}
function observatoryFormat(t,zone){
 return t?new Intl.DateTimeFormat('en-GB',{timeZone:zone,dateStyle:'medium',timeStyle:'medium'}).format(new Date(t)):'—';
}
(async()=>{
 const db=supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{auth:{storage:window.sessionStorage,persistSession:true,autoRefreshToken:true}});
 const $=id=>document.getElementById(id);
 let rows=[],loaded=false,loading=false;
 const {data,error}=await db.rpc('moon_can_publish');
 if(error||!data){$('status').textContent='Administrator access required';return}
 try{
   const saved=localStorage.getItem('moon-observatory-zone');
   if(Object.hasOwn(observatoryZones,saved))$('timezone').value=saved;
 }catch{}
 $('report').hidden=false;
 function line(root,text){const p=document.createElement('p');p.textContent=text;root.append(p)}
 function render(){
   if(!loaded)return;
   const zone=$('timezone').value;
   const days=Number($('period').value);
   const start=observatoryStart(days,zone);
   const filtered=rows.filter(r=>Date.parse(r.created_at)>=start);
   const fmt=t=>observatoryFormat(t,zone);
   for(const id of ['summary','rooms','games','history'])$(id).replaceChildren();
   line($('summary'),'Last recorded login: '+fmt(rows.find(r=>r.event==='login')?.created_at));
   line($('summary'),'Last recorded activity: '+fmt(rows[0]?.created_at));
   line($('summary'),'Recorded logins: '+filtered.filter(r=>r.event==='login').length);
   const counts={};
   for(const r of filtered){const c=counts[r.room]??={visits:0,minutes:0};if(r.event==='visit')c.visits++;if(r.event==='active')c.minutes++}
   for(const [k,v] of Object.entries(counts).sort((a,b)=>b[1].visits-a[1].visits))line($('rooms'),`${k}: ${v.visits} visits · ~${v.minutes} active min`);
   const games={};
   for(const r of filtered.filter(r=>r.event==='game'))games[r.activity]=(games[r.activity]||0)+1;
   for(const [k,v] of Object.entries(games).sort((a,b)=>b[1]-a[1]))line($('games'),`${k}: ${v}`);
   for(const r of filtered.slice(0,100))line($('history'),`${fmt(r.created_at)} · ${r.event} · ${r.room} ${r.activity}`);
   $('status').textContent=observatoryZones[zone].label+(rows.length?'':' — No opted-in activity yet · لا يوجد نشاط مسجّل بعد');
 }
 async function load(){
   if(loading)return;
   loading=true;$('refresh').disabled=true;
   try{
     $('status').textContent='Loading…';
     const fresh=[];
     for(let i=0;;i+=500){
       const r=await db.from('moon_observatory_events').select('*').order('created_at',{ascending:false}).order('id',{ascending:false}).range(i,i+499);
       if(r.error)throw r.error;
       fresh.push(...r.data);if(r.data.length<500)break;
     }
     rows=fresh;loaded=true;render();
   }catch(e){$('status').textContent=e.message}
   finally{loading=false;$('refresh').disabled=false}
 }
 $('period').onchange=render;
 $('timezone').onchange=()=>{try{localStorage.setItem('moon-observatory-zone',$('timezone').value)}catch{}render()};
 $('refresh').onclick=load;
 await load();
})();
