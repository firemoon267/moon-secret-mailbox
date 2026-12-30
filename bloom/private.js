'use strict';
const $=id=>document.getElementById(id), A='room08-assets/', bi=(e,a)=>`${e}<small lang="ar" dir="rtl">${a}</small>`, pick=a=>a[Math.floor(Math.random()*a.length)];
const greetings=[['Make yourself at home. I have already claimed the bed.','اعتبر نفسك في بيتك. لقد حجزت السرير مسبقاً.'],['The little fountain is suspiciously peaceful.','النافورة الصغيرة هادئة بشكل مريب.'],['Some secrets are behind the door. Others are in the laptop.','بعض الأسرار خلف الباب، وبعضها في الحاسوب.']];let greetingIndex=0;function greet(){ $('greeting').innerHTML=bi(...greetings[greetingIndex++%greetings.length]); }greet();$('ghostTap').onclick=greet;

const N=12,D=[[0,-1],[1,0],[0,1],[-1,0]], E=[[50,0],[100,50],[50,100],[0,50]], opp=d=>(d+2)%4;
const records=window.MoonGameRecords;let roundStarted=0,roundDifficulty=0,roundToken=0;records.connect().then(()=>records.sync('pipe')).catch(()=>{});
const speeds=[4000,3000,2000,1500,1000], types={straight:[1,3],elbow:[0,1],cross:[0,1,2,3],reservoir:[1,3],bonus:[1,3]};
let history=[], accelerated=false;
let board,queue,source,exit,tip,dir,phase='idle',score=0,wet,flow,deadline,raf,drag=null,uid=0;
const adj=(i,d)=>{let x=i%N+D[d][0],y=Math.floor(i/N)+D[d][1];return x>=0&&x<N&&y>=0&&y<N?y*N+x:-1};
const ports=p=>types[p.t].map(d=>(d+p.r)%4);
const say=(e,a)=>$('reaction').innerHTML=bi(e,a), status=(e,a)=>$('status').innerHTML=bi(e,a);
function path(a,b){return `M${E[a].join(' ')} Q50 50 ${E[b].join(' ')}`}
function svg(p,tracks=[]){let ps=ports(p),name=p.t==='elbow'?'elbow':p.t==='cross'?'cross':'straight',angle=(p.r+(p.t==='elbow'?2:0))*90;let art=p.t==='elbow'?'<image href="'+A+name+'.webp" x="0" y="28.6" width="74.6" height="71.4" preserveAspectRatio="none"/>':p.t==='cross'?'<image href="'+A+name+'.webp" width="100" height="100" preserveAspectRatio="none"/>':'<image href="'+A+name+'.webp" x="0" y="32" width="100" height="36" preserveAspectRatio="none"/>';return `<svg viewBox="0 0 100 100"><g transform="rotate(${angle} 50 50)">${art}</g>${p.t==='reservoir'||p.t==='bonus'?`<circle cx="50" cy="50" r="19" fill="#173d50" stroke="#e9b65a" stroke-width="5"/>${p.t==='bonus'?'<text x="50" y="57" text-anchor="middle" fill="gold" font-size="20">★</text>':''}`:''}${false?`<path d="M50 50 L${E[p.out].map(v=>50+(v-50)*.75).join(' ')}" stroke="#b9ffb0" stroke-width="8" stroke-linecap="round"/>`: ''}${tracks.map(t=>`<path d="${path(t.a,t.b)}" fill="none" stroke="#32dfff" stroke-width="12" pathLength="100" stroke-dasharray="${Math.max(0,t.f*100)} 100"/>`).join('')}</svg>`}
function terminal(i){let d=i===source?1:(dir===2?0:3);return `<svg viewBox="0 0 100 100"><path d="M50 50 L${E[d].join(' ')}" stroke="#d5a04c" stroke-width="38"/><path d="M50 50 L${E[d].join(' ')}" stroke="#36cbe8" stroke-width="17"/><circle cx="50" cy="50" r="30" fill="#a96c2e" stroke="#ffdf91" stroke-width="6"/><circle cx="50" cy="50" r="18" fill="${i===source?'#28c9f1':'#f4ce6b'}"/><text x="50" y="55" text-anchor="middle" font-size="13" fill="#23192b">${i===source?'IN':'OUT'}</text></svg>`}
function key(){return 'moonstream-best-v2-'+$('difficulty').value}
function best(){try{return +localStorage.getItem(key())||0}catch{return 0}}
function points(){ $('score').innerHTML=bi('Score: '+score,'النقاط: '+score);$('best').innerHTML=bi('Best: '+best(),'الأفضل: '+best())}
let steps=[], selected=0, replacements=[], cursor=0;
function randomPipe(){return {t:pick(['straight','straight','elbow','elbow','cross','reservoir','bonus']),r:Math.floor(Math.random()*4)}}
function replenish(){while(queue.length<5)queue.push(randomPipe())}
function renderQueue(){replenish();$('queue').innerHTML=queue.map((p,i)=>`<button class="pickpipe ${i===selected?'chosen':''}" data-slot="${i}" aria-label="Pipe ${i+1}" aria-pressed="${i===selected}">${svg(p)}</button>`).join('')}
function active(){return phase==='build'||phase==='flow'}
function used(i){return steps.filter(t=>t.i===i).flatMap(t=>[t.a,t.b])}
function options(p,i,a,existing=false){let choices=[];let blocked=used(i);for(let k=0;k<(existing?1:4);k++){let q={...p,r:(p.r+k)%4};if(!ports(q).includes(a)||blocked.includes(a))continue;for(let b of ports(q)){if(b===a||blocked.includes(b))continue;let n=adj(i,b);if(n<0||n===source||(n===exit&&b!==1&&b!==2))continue;if(board[n]&&(!ports(board[n]).includes(opp(b))||used(n).includes(opp(b))||!ports(board[n]).some(v=>v!==opp(b)&&!used(n).includes(v))))continue;if(!choices.some(c=>c.b===b))choices.push({q,b,n})}}return choices}
function tail(){return steps.at(-1)}
function choices(){let t=tail();if(!t)return [{b:1,n:source+1}];if(wet.get(t.i)?.includes(t.water)||t.locked)return [{b:t.b,n:adj(t.i,t.b)}];let old=steps.pop();let c=options(board[t.i],t.i,t.a,true);steps.push(old);return c}
function drawCell(i){let b=$('grid').children[i];if(!b)return;b.innerHTML=i===source||i===exit?terminal(i):board[i]?svg(board[i],wet.get(i)||[]):'';let valid=active()&&choices().some(c=>c.n===i);b.classList.toggle('valid',valid);b.classList.toggle('route-tip',active()&&i===tip)}
function draw(){let t=tail();$('undo').disabled=!active()||accelerated||!t||t.locked;$('finish').disabled=!active()||accelerated||tip!==exit;for(let i=0;i<N*N;i++)drawCell(i);renderQueue();points()}
function reset(){window.MoonObserve?.event("game","moonstream");roundToken++;roundDifficulty=$('difficulty').selectedIndex;roundStarted=performance.now();$('pipeBoard').hidden=true;$('entrymenu').hidden=true;$('grid').classList.remove('victoryglow');history=[];steps=[];selected=0;replacements=[];cursor=0;accelerated=false;$('result').hidden=true;$('effects').replaceChildren();cancelAnimationFrame(raf);board=Array(N*N).fill(null);wet=new Map();source=0;exit=N*N-1;tip=1;dir=1;score=0;queue=[];flow=null;phase='build';deadline=performance.now()+5000;$('grid').replaceChildren();for(let i=0;i<N*N;i++){let b=document.createElement('button');b.className='cell';b.dataset.i=i;b.setAttribute('aria-label',`Row ${Math.floor(i/N)+1}, column ${i%N+1}`);$('grid').append(b)}draw();say('Five seconds. I hope you have a plan.','خمس ثوانٍ. آمل أن لديك خطة.');status('Build ahead of the water!','ابنِ المسار قبل وصول الماء!');raf=requestAnimationFrame(tick)}
function place(i){if(!active()||accelerated)return;let prev=tail(),c=choices().find(x=>x.n===i);if(!c)return;let a=opp(c.b);if(i===exit){if(prev&&!prev.locked)prev.b=c.b;tip=exit;dir=c.b;draw();return}let existing=!!board[i], opts=options(existing?board[i]:queue[selected],i,a,existing);if(!opts.length){status('Choose another pipe or direction.','اختر أنبوباً أو اتجاهاً آخر.');return}let o=opts[0];history.push({i,existing,prevB:prev?.b,queue:queue.map(q=>({...q})),selected,tip,dir});if(prev&&!prev.locked)prev.b=c.b;if(!existing){board[i]=o.q;if(!replacements[cursor])replacements[cursor]=randomPipe();queue[selected]={...replacements[cursor++]}}steps.push({i,a,b:o.b,locked:false});tip=o.n;dir=o.b;draw()}
function rotatePlaced(i){let t=tail();if(!active()||accelerated||!t||t.i!==i||t.locked)return;let old=steps.pop(),p=board[i],opts=options(p,i,t.a,steps.some(x=>x.i===i));steps.push(old);if(!opts.length)return;let idx=opts.findIndex(c=>c.b===t.b),c=opts[(idx+1)%opts.length];board[i]=c.q;t.b=c.b;tip=c.n;dir=c.b;draw()}
function clearDrag(){}
$('grid').addEventListener('click',e=>{let cell=e.target.closest('.cell');if(!cell||!active())return;let i=+cell.dataset.i;if(choices().some(c=>c.n===i))place(i);else if(i===tail()?.i)rotatePlaced(i)});
$('game').addEventListener('contextmenu',e=>{e.preventDefault();let cell=e.target.closest('.cell');if(cell)rotatePlaced(+cell.dataset.i)});
$('queue').addEventListener('click',e=>{let b=e.target.closest('[data-slot]');if(b&&active()){selected=+b.dataset.slot;renderQueue()}});
function finish(ok,i){if(!active())return;const elapsed=Math.max(1,Math.round(performance.now()-roundStarted));phase='done';clearDrag();cancelAnimationFrame(raf);if(ok){score+=1000;for(let j=0;j<board.length;j++)if(board[j]&&!wet.has(j))score-=100;try{if(score>best())localStorage.setItem(key(),score)}catch{} }else splash(i);points();$('clock').innerHTML=ok?bi('✓ Complete','اكتمل'):bi('Flood!','فيضان!');status(ok?'Outlet reached!':'Flood! The water caught you.',ok?'وصل الماء إلى المخرج!':'فيضان! لحق بك الماء.');showResult(ok,elapsed)}
function begin(i,a,now,index=0){if(i===exit&&(a===3||a===0)){finish(true,i);return}let step=steps[index];if(!step||step.i!==i||step.a!==a||step.locked){finish(false,i);return}step.locked=true;let t={a,b:step.b,f:0};step.water=t;if(!wet.has(i))wet.set(i,[]);wet.get(i).push(t);flow={i,t,index,start:now,duration:(accelerated?100:speeds[$('difficulty').selectedIndex])*(board[i].t==='reservoir'?2.5:1)};draw()}
function tick(now){if(!active())return;if(phase==='build'){let n=Math.max(0,Math.ceil((deadline-now)/1000));$('clock').innerHTML=bi('Water in '+n+'s','الماء خلال '+n+' ث');if(now>=deadline){phase='flow';$('clock').innerHTML=bi('Water flowing','الماء يتدفق');say('HERE IT COMES!','ها هو الماء قادم!');begin(1,3,now)}}else if(flow){let {i,t,start,duration,index}=flow;t.f=Math.min(1,(now-start)/duration);drawCell(i);if(t.f>=1){score+=wet.size>18?100:50;if(['bonus','reservoir'].includes(board[i].t))score+=500;if(wet.get(i).length===2)score+=500;points();begin(adj(i,t.b),opp(t.b),now,index+1)}}if(active())raf=requestAnimationFrame(tick)}
$('enter').onclick=()=>{$('room').hidden=true;$('game').hidden=false;phase='idle';status('Choose difficulty and press Start.','اختر الصعوبة واضغط ابدأ.');say('Ready for a plumbing emergency?','هل أنت مستعد لطوارئ السباكة؟');points();openMenu()};$('back').onclick=()=>{cancelAnimationFrame(raf);clearDrag();phase='idle';$('game').hidden=true;$('room').hidden=false};$('start').onclick=openMenu;$('difficulty').onchange=()=>{if(active())reset();else points()};

$('undo').onclick=()=>{let t=tail();if(!active()||accelerated||!t||t.locked)return;let h=history.pop();steps.pop();if(!h.existing){board[h.i]=null;cursor--}queue=h.queue;selected=h.selected;let prev=tail();if(prev&&!prev.locked)prev.b=h.prevB;tip=prev?adj(prev.i,prev.b):1;dir=prev?prev.b:1;draw();status('Pipe returned. Try another angle!','أُعيد الأنبوب. جرّب زاوية أخرى!')};
$('finish').onclick=()=>{if(!active()||tip!==exit)return;accelerated=true;$('undo').disabled=true;$('finish').disabled=true;if(phase==='build')deadline=performance.now();if(flow){flow.start=performance.now()-flow.t.f*100;flow.duration=100}status('Here comes the final rush!','ها هو التدفق الأخير!')};
function splash(i){let j=flow?.i??source, b=$('grid').children[j], g=$('grid').getBoundingClientRect(),r=b.getBoundingClientRect(),d=flow?.t.b??1;let x=(r.left-g.left+r.width*(.5+D[d][0]*.5))/g.width*100,y=(r.top-g.top+r.height*(.5+D[d][1]*.5))/g.height*100;for(let k=0;k<65;k++){let el=document.createElement('i');el.className='drop';el.style.cssText=`left:${x}%;top:${y}%;--dx:${D[d][0]*95+(Math.random()-.5)*220}px;--dy:${D[d][1]*95+(Math.random()-.5)*180}px;--delay:${Math.random()*.6}s`; $('effects').append(el)}let flood=document.createElement('div');flood.className='flood';$('effects').append(flood)}
const wins=[['You did it! Take a moment to enjoy your little victory. You deserve it.','لقد نجحت! استمتع بانتصارك الصغير، فأنت تستحقه.'],['Even on a difficult day, you made something wonderful work.','حتى في يوم صعب، نجحت في إنجاز شيء رائع.'],['Moon would be proud of you. I am too!','مون ستفتخر بك، وأنا أيضاً!']];const losses=[['We accidentally invented an indoor swimming pool. Shall we try again?','اخترعنا مسبحاً داخلياً بالخطأ. هل نحاول مجدداً؟'],['Pipes can be fixed. Your brilliance remains intact.','يمكن إصلاح الأنابيب. تألقك لا يزال كما هو.'],['A little flood cannot defeat you. Take your time.','فيضان صغير لن يهزمك. خذ وقتك.']];
function showResult(ok,elapsed){
  const token=roundToken,m=pick(ok?wins:losses),[diff,en,ar]=records.games.pipe.difficulties[roundDifficulty];
  say(...m);$('undo').disabled=$('finish').disabled=true;
  $('resultTitle').innerHTML=bi('Moonstream · '+en,'تيار القمر · '+ar);
  $('resultMessage').innerHTML=bi(...m);
  $('resultTime').textContent=records.format(elapsed);
  $('resultTimeLabel').innerHTML=bi(ok?'Completion time':'Time survived',ok?'وقت الإنجاز':'وقت الصمود');
  $('resultAward').className='competitive-award';
  $('resultAward').innerHTML=bi(ok?'Outlet reached!':'Plumbing emergency!',ok?'وصل الماء إلى المخرج!':'حالة طوارئ في الأنابيب!');
  const showPlayer=records.playerLabel($('resultPlayer'));
  $('result').hidden=false;$('result').className=ok?'victory':'failure';
  if(ok){
    records.connect().then(()=>{
      const isBest=records.record('pipe',diff,elapsed);
      if(isBest&&roundToken===token&&!$('result').hidden){$('resultAward').className='competitive-award new-record';$('resultAward').innerHTML=bi('✦ New personal record! ✦','رقم قياسي شخصي جديد!')}
      return records.sync('pipe')
    }).then(()=>{if(roundToken===token)showPlayer()}).catch(()=>{});
    $('grid').classList.add('victoryglow');
    for(let k=0;k<85;k++){let el=document.createElement('i');el.className='starglint';el.textContent=k%4===0?'✦':k%4===1?'✧':'·';el.style.cssText=`left:${Math.random()*100}%;top:${Math.random()*100}%;--delay:${Math.random()*2}s;--size:${5+Math.random()*20}px;--drift:${(Math.random()-.5)*35}px`; $('effects').append(el)}
  }else records.sync('pipe').then(()=>{if(roundToken===token)showPlayer()}).catch(()=>{});
}
function pipeBoard(fromResult=false){
  $('result').hidden=true;$('entrymenu').hidden=true;$('pipeBoard').hidden=false;
  const host=$('pipeBoardContent');
  records.showBoard(host,'pipe',()=>{
    host.replaceChildren();$('pipeBoard').hidden=true;
    if(fromResult)$('result').hidden=false;else openMenu();
  });
}
$('pipeLeaderboard').onclick=()=>pipeBoard(false);
$('resultBoard').onclick=()=>pipeBoard(true);
$('again').onclick=reset;
$('resultDifficulties').onclick=openMenu;
$('dismiss').onclick=()=>{$('result').hidden=true};

const difficultyArabic=['سهل','متوسط','صعب','خبير','أسطوري'];
function openMenu(){records.sync('pipe').catch(()=>{});$('pipeBoard').hidden=true;$('pipeBoardContent').replaceChildren();cancelAnimationFrame(raf);phase='idle';$('result').hidden=true;$('entrymenu').hidden=false;renderDifficulty();$('difficultyChoices').querySelector('[aria-pressed="true"]')?.focus()}
function renderDifficulty(){let sel=$('difficulty');$('difficultyChoices').innerHTML=Array.from(sel.options).map((o,i)=>`<button data-difficulty="${i}" aria-pressed="${i===sel.selectedIndex}">${bi(o.text,difficultyArabic[i])}</button>`).join('')}
$('difficultyChoices').onclick=e=>{let b=e.target.closest('[data-difficulty]');if(!b)return;$('difficulty').selectedIndex=+b.dataset.difficulty;renderDifficulty();points()};
$('playMoon').onclick=reset;$('menuBack').onclick=()=>{$('entrymenu').hidden=true;$('back').click()};
