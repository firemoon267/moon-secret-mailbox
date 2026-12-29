// The enchanted music box: original activities, one interchangeable charm.
(() => {
 const host=$('hotspots');
 const charms=[
  ['Choose a Hug','اختر حضنك',()=>hugMenu()],
  ['Pillow Talk','حديث الوسادة',()=>dailyTalk()],
  ['Cuddle Corner','ركن الأحضان',()=>bloomCuddle(false)],
  ['Until Tomorrow','إلى الغد',()=>goodnight()],
  ['Affection Passport','جواز الحنان',()=>passport()]
 ];
 let current=0, startX=null, suppressClick=false;
 function makeButton(className,label,fn){
  const b=document.createElement('button');b.type='button';b.className=className;
  b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;return b;
 }
 function bilingualLabel(className,en,ar){
  const label=document.createElement('span');label.className=className;
  const english=document.createElement('span');english.textContent=en;
  const arabic=document.createElement('small');arabic.lang='ar';arabic.dir='rtl';arabic.textContent=ar;
  label.append(english,arabic);return label;
 }
 const active=makeButton('box-charm','',()=>{if(suppressClick){suppressClick=false;return;}charms[current][2]()});
 const art=document.createElement('span');art.className='box-charm-art';art.setAttribute('aria-hidden','true');
 const name=bilingualLabel('box-charm-name','','');
 active.append(art,name);
 const indicator=document.createElement('div');indicator.className='box-dots';indicator.setAttribute('aria-hidden','true');
 charms.forEach(()=>indicator.append(document.createElement('i')));
 const dialect=makeButton('box-dial','Turn the golden dial to select the next charm · أدر القرص الذهبي لاختيار التعويذة التالية',()=>select(current+1,true));
 const turn=document.createElement('span');turn.className='box-turn';turn.textContent='↻';turn.setAttribute('aria-hidden','true');dialect.append(turn);
 const customStation=makeButton('hug-station custom-station','Custom Hug for Firemoon · حضن مخصص لفايرمون',()=>returnHug());
 customStation.append(bilingualLabel('station-plaque','Custom Hug','حضن مخصص'));
 const randomStation=makeButton('hug-station random-station','Random Hug for Firemoon · حضن عشوائي لفايرمون',()=>machine());
 randomStation.append(bilingualLabel('station-plaque','Random Hug','حضن عشوائي'));
 const live=document.createElement('span');live.className='box-sr';live.setAttribute('aria-live','polite');
 let steps=0;
 function select(n,animate=false){
  current=(n+charms.length)%charms.length;
  const [en,ar]=charms[current];
  art.style.setProperty('--sprite-x',(current*25)+'%');
  name.children[0].textContent=en;name.children[1].textContent=ar;
  active.setAttribute('aria-label','Open '+en+' · '+ar);active.title=en+' · '+ar;
  live.textContent=en+' · '+ar;
  [...indicator.children].forEach((dot,i)=>dot.classList.toggle('active',i===current));
  if(animate){steps++;turn.style.setProperty('--dial-turn',(steps*90)+'deg');}
 }
 host.replaceChildren(active,dialect,indicator,customStation,randomStation,live);select(0);
 for(const button of [active,dialect])button.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();select(current+(e.key==='ArrowRight'?1:-1),true);}
 });
 active.addEventListener('touchstart',e=>{startX=e.changedTouches[0].clientX;},{passive:true});
 active.addEventListener('touchend',e=>{
  if(startX===null)return;const dx=e.changedTouches[0].clientX-startX;startX=null;
  if(Math.abs(dx)>35){e.preventDefault();suppressClick=true;select(current+(dx<0?1:-1),true);setTimeout(()=>suppressClick=false,450)}
 },{passive:false});
 active.addEventListener('touchcancel',()=>startX=null);
})();
$('panel-close').onclick=menu;
const auroraHugPage=page;
page=function(s){auroraHugPage(s);$('panel').scrollTop=0;};
