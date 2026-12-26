// All seven clickable objects correspond to original features.
$('hotspots').replaceChildren();
const bloomHugSpots=[
 [3,60,38,19,'Hug menu|قائمة الأحضان',()=>hugMenu()],
 [16,37,35,14,'Pillow talk|حديث الوسادة',()=>dailyTalk()],
 [35,51,32,11,'Cuddle corner|ركن الأحضان',()=>bloomCuddle(false)],
 [47,28,31,24,'Until tomorrow|إلى الغد',()=>goodnight()],
 [76,28,23,27,'Hug machine|آلة الأحضان',()=>machine()],
 [65,59,32,13,'Passport|جواز الحنان',()=>passport()],
 [1,49,19,9,'Return hug|حضن بالمقابل',()=>returnHug()]
];
for(const [x,y,w,h,label,fn] of bloomHugSpots){let b=document.createElement('button');b.className='bloom-spot';b.setAttribute('aria-label',label.replace('|',' · '));b.title=label.split('|')[0];Object.assign(b.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});b.onclick=fn;$('hotspots').append(b)}
$('panel-close').onclick=menu;
const bloomPage=page;
page=function(s){bloomPage(s);$('panel').scrollTop=0;};
