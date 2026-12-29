(function(){
const checks=['Before you go, M11, is your heart a little lighter?|قبل أن تذهب يا M11، هل أصبح قلبك أخف قليلًا؟','One last check from your fluffy doctor. How are you feeling now?|فحص أخير من طبيبك المنفوش. كيف تشعر الآن؟','Wait! A tiny check-up before you go. Feeling a little better?|انتظر! فحص صغير قبل المغادرة. هل تشعر بتحسن؟','Before I stamp your imaginary paperwork, how is your mood?|قبل أن أختم أوراقك الخيالية، كيف أصبح مزاجك؟'];
const better=['Wonderful! Now go relax. Your doctor prescribes a peaceful moment.|رائع! اذهب واسترخ الآن. طبيبك يصف لك لحظة هادئة.','That makes my little cat heart happy. Rest well, M11.|هذا يسعد قلبي الصغير. استرح جيدًا يا M11.','Excellent news! Share a smile with Moon if you like, and take care of yourself.|خبر رائع! شارك مون ابتسامة إن أحببت، واعتن بنفسك.'];
const notYet=['That is okay. You can stay with me, rest, or talk to Moon if you wish. No rush.|لا بأس. يمكنك البقاء معي أو الراحة أو الحديث مع مون إن أردت. لا عجلة.','Some days take a little longer. You are welcome here anytime, M11.|بعض الأيام تحتاج وقتًا أطول. أنت مرحب بك هنا دائمًا يا M11.'];
function go(){location.href='aurora/reception.html'}
function finish(pool){say(choose('exitresponse',pool)+'',2);btn('Continue to reception|متابعة إلى الاستقبال',go);btn('Stay with Ghost|ابق مع غوست',home)}
function farewellScreen(pool){say(choose('exitresponse',pool),2);btn('Say goodbye to Ghost|ودّع غوست',()=>finish(goodbye));btn('Stay with Ghost|ابق مع غوست',home);btn('Return to reception now|العودة للاستقبال الآن',go)}
function check(){say(choose('exitcheck',checks),2);btn('Yes, feeling better|نعم، أشعر بتحسن',()=>farewellScreen(better));btn('Not quite yet|ليس بعد',()=>farewellScreen(notYet));btn('I am doing fine|أنا بخير',()=>farewellScreen(better));btn('Just leaving for now|سأغادر الآن فقط',()=>finish(goodbye));btn('Stay in the clinic|ابق في العيادة',home)}
leaveFinal=check;
for(const el of [document.querySelector('header a'),document.getElementById('leave')]){el.onclick=null;el.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();check()},true)}
})();
