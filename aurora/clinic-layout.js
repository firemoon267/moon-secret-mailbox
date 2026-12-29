// Keep all original clinic conversations and arcade game logic.
const moodSelection=home;
const priorSay=say;
function roomMode(on){document.body.classList.toggle('clinic-explore',on);$('clinic-room-back').hidden=on;}
say=function(s,p){roomMode(false);priorSay(s,p)};
home=function(){priorSay(entryGreeting(),1);roomMode(true);btn('Talk to Ghost|تحدث مع غوست',moodSelection);};
$('doctor').onclick=moodSelection;
$('clinic-room-back').onclick=home;
const clinicSpots=[
 [33,16,35,18,'Heart collection|جمع القلوب',0],
 [4,36,32,19,'Frustration bubbles|فقاعات الانزعاج',1],
 [75,25.5,20,16,'Magic potion|الجرعة السحرية',3],
 [74,43,22,15,'Catch stars|التقط النجوم',5]
];
for(const [x,y,w,h,label,i] of clinicSpots){
 const b=document.createElement('button');b.className='bloom-spot';b.setAttribute('aria-label',label.replace('|',' · '));b.title=label.split('|')[0];
 Object.assign(b.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});b.onclick=()=>play(i);$('clinic-spots').append(b);
}
init();
