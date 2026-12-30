(async()=>{
 const db=supabase.createClient(MOON_CONFIG.url,MOON_CONFIG.key,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true}}),box=document.querySelector('#enabled'),details=document.querySelector('#detailed'),status=document.querySelector('#status');
 const world=new URLSearchParams(location.search).get('world');
 if(['aurora','bloom'].includes(world))document.getElementById('privacyBack').href=world+'/reception.html';
 const {data}=await db.auth.getUser();if(!data?.user){location.replace('index.html');return}
 const uid=data.user.id,r=await db.from('moon_observatory_preferences').select('enabled,detailed_enabled').eq('user_id',uid).maybeSingle();
 if(r.error){status.textContent=r.error.message;return}
 box.checked=r.data?.enabled===true;details.checked=box.checked&&r.data?.detailed_enabled===true;
 box.disabled=false;details.disabled=!box.checked;
 let saved={enabled:box.checked,detailed_enabled:details.checked};
 async function save(){
  box.disabled=details.disabled=true;
  const next={enabled:box.checked,detailed_enabled:box.checked&&details.checked};
  const {error}=await db.from('moon_observatory_preferences').upsert({user_id:uid,...next});
  if(error){box.checked=saved.enabled;details.checked=saved.detailed_enabled;status.textContent=error.message}
  else{saved=next;details.checked=next.detailed_enabled;status.textContent='Saved · تم الحفظ'}
  box.disabled=false;details.disabled=!box.checked;
 }
 box.onchange=()=>{if(!box.checked)details.checked=false;save()};details.onchange=save;
})();
