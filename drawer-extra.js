let drawerPending=false;
const closedLines=[
'M11. I am a cat, not a 24-hour convenience store. Come back tomorrow.|إم 11، أنا قط ولست متجرًا يعمل طوال اليوم. عد غدًا.',
'The drawers have gone to sleep. I intend to join them.|الأدراج نامت، وأنوي اللحاق بها.',
'Office closed. Employee exceptionally fluffy and unavailable until tomorrow.|المكتب مغلق. الموظف شديد الفرو وغير متاح حتى الغد.',
'Even magical drawers need a break. See you tomorrow!|حتى الأدراج السحرية تحتاج إلى استراحة. أراك غدًا!',
'No more surprises today. My paws have filed a complaint.|لا مزيد من المفاجآت اليوم. كفوفي قدمت شكوى.',
'Come back tomorrow. I have a very important appointment with my pillow.|عد غدًا. لدي موعد مهم جدًا مع وسادتي.',
'The cabinet is off duty. You may admire your treasures instead.|الخزانة خارج الخدمة. يمكنك تأمل كنوزك بدلًا من ذلك.',
'Moon can negotiate with me tomorrow. Today, I am going to nap.|يمكن لمون التفاوض معي غدًا. اليوم سأذهب للقيلولة.' ];
function drawerClosed(){show('Ghost is off duty|انتهى دوام غوست');react(shuffled('closed',closedLines));node('p','New surprises await after midnight, Saudi Arabia time.|مفاجآت جديدة بانتظارك بعد منتصف الليل بتوقيت السعودية.').className='drawer-renewal';finish()}
const hideLines={
entry:['M11?! DOES PRIVACY MEAN NOTHING TO YOU?!|إم 11؟! ألا تعني لك الخصوصية شيئًا؟!','This is a private establishment. With one very handsome employee.|هذا مكان خاص. وفيه موظف وسيم جدًا.','How did you find my secret headquarters AGAIN?|كيف وجدت مقري السري مجددًا؟','Please pretend you saw nothing.|أرجوك تظاهر بأنك لم تر شيئًا.','I demand a tiny knock next time.|أطالب بطرقة صغيرة على الباب في المرة القادمة.','Welcome to my office. No, you cannot have my chair.|أهلًا بك في مكتبي. لا، لا يمكنك أخذ كرسيي.'],
treat:['Hands off my treats!|ابتعد عن مكافآتي!','Those are my retirement savings.|هذه مدخرات تقاعدي.','I counted every single one.|لقد عددتها واحدة واحدة.','Would you like an imaginary snack instead?|هل تريد وجبة خيالية بدلًا منها؟','This jar is protected by extremely dramatic meowing.|هذه الجرة محمية بمواء درامي للغاية.','I accept compliments, not withdrawals.|أقبل المجاملات لا السحب من المخزون.','Please direct all snack requests to Moon.|يرجى توجيه طلبات الوجبات إلى مون.','That is a museum exhibit. Do not touch.|هذه قطعة متحفية. ممنوع اللمس.'],
diary:['That is confidential!|هذا سري!','I can explain. Actually, no.|يمكنني التفسير. في الواقع، لا.','Page one: I am magnificent. The rest is research.|الصفحة الأولى: أنا رائع. والباقي أبحاث.','My handwriting is classified information.|خط يدي معلومات سرية.','No spoilers. I am writing my autobiography.|لا تحرق الأحداث. أكتب سيرتي الذاتية.','That is not gossip. It is professional observation.|هذه ليست نميمة. إنها ملاحظات مهنية.','The password is none of your business.|كلمة المرور ليست من شأنك.','Please stop investigating my literary career.|أرجوك توقف عن التحقيق في مسيرتي الأدبية.'],
bed:['Yes. Employee benefits.|نعم. من مزايا الموظفين.','My bed has a strict no-human policy.|سريري يمنع دخول البشر منعًا باتًا.','I spent all morning arranging that pillow.|قضيت الصباح كله أرتب تلك الوسادة.','Do you see a vacancy sign? Exactly.|هل ترى لافتة شاغر؟ بالضبط.','This is where my best ideas happen. Mostly naps.|هنا تأتيني أفضل أفكاري. معظمها قيلولات.','Please admire the craftsmanship from a distance.|أرجوك تأمل جودة الصنع من بعيد.','Five stars. Reviewed by me.|خمس نجوم. بتقييمي الشخصي.','No bouncing. This is a luxury establishment.|ممنوع القفز. هذا مكان فاخر.'],
red:['EMERGENCY! M11 TOUCHED THE BUTTON!|طوارئ! إم 11 ضغط الزر!','That activates absolutely nothing. Except my dramatic reaction.|هذا لا يشغل شيئًا على الإطلاق سوى ردة فعلي الدرامية.','Congratulations. You have summoned an annoyed cat.|تهانينا. لقد استدعيت قطًا منزعجًا.','I put a red button there and expected restraint. My mistake.|وضعت زرًا أحمر وتوقعت ضبط النفس. خطئي.','Attention: the button is still red.|انتباه: الزر لا يزال أحمر.','Emergency meeting! Agenda: why are you pressing this?|اجتماع طارئ! الموضوع: لماذا تضغط هذا؟','Beep. Beep. That was me, not the machine.|بيب. بيب. هذا صوتي وليس الآلة.','The imaginary alarm is now imaginatively loud.|الإنذار الخيالي الآن مرتفع بشكل خيالي.']};

let activeRepeat=null;
const repeatLines=[
[
'Back to this drawer? Interesting. 👀|عدت إلى هذا الدرج؟ مثير للاهتمام. 👀',
'This handle looks familiar, does it not?|يبدو هذا المقبض مألوفًا، أليس كذلك؟',
'I see you have a favourite corner.|أرى أن لديك زاوية مفضلة.',
'Well, hello again, little drawer.|حسنًا، أهلًا مجددًا أيها الدرج الصغير.',
'Are we conducting a drawer experiment?|هل نجري تجربة على الأدراج؟',
'You chose this one again. Curious.|اخترت هذا مجددًا. أمر مثير للفضول.',
'The other drawers say hello, by the way.|بالمناسبة، الأدراج الأخرى ترسل تحياتها.',
'A familiar choice, detective.|اختيار مألوف أيها المحقق.',
'Is there a secret within the secret?|هل هناك سر داخل السر؟',
'I admire your consistency.|يعجبني ثباتك على اختيارك.'
],[
'Shall I reserve this drawer for you?|هل أحجز لك هذا الدرج؟',
'This drawer might start expecting you.|قد يبدأ هذا الدرج بانتظارك.',
'Would you like a loyalty card?|هل تريد بطاقة ولاء؟',
'Apparently this drawer has excellent marketing.|يبدو أن لهذا الدرج تسويقًا ممتازًا.',
'The handle deserves a bonus.|يستحق المقبض مكافأة.',
'Is this your favourite piece of furniture?|هل هذه قطعة الأثاث المفضلة لديك؟',
'I should put a welcome mat here.|ينبغي أن أضع سجادة ترحيب هنا.',
'You and this drawer have quite a routine.|لديك أنت وهذا الدرج روتين مميز.',
'Even my treats get fewer visits.|حتى مكافآتي تحظى بزيارات أقل.',
'The drawer fan club has one very dedicated member.|لنادي معجبي الدرج عضو شديد الإخلاص.'
],[
'BREAKING NEWS: The drawer has a regular customer!|خبر عاجل: للدرج زبون دائم!',
'I demand an interview with the handle.|أطالب بإجراء مقابلة مع المقبض.',
'Shall we rename this corner after you?|هل نسمي هذه الزاوية باسمك؟',
'The cabinet is requesting a press conference.|الخزانة تطلب مؤتمرًا صحفيًا.',
'I have prepared an imaginary red carpet.|جهزت سجادة حمراء خيالية.',
'This drawer is becoming a celebrity.|هذا الدرج بدأ يصبح مشهورًا.',
'Quick! Someone bring the drawer a microphone.|بسرعة! ليحضر أحدكم ميكروفونًا للدرج.',
'I suspect the handle has magical charisma.|أشك أن للمقبض جاذبية سحرية.',
'My professional curiosity is now enormous.|فضولي المهني أصبح هائلًا الآن.',
'Even the moon banner looks impressed.|حتى راية القمر تبدو منبهرة.'
],[
'Official investigation: the drawer refuses to comment.|تحقيق رسمي: الدرج يرفض التعليق.',
'I have appointed myself chief drawer detective.|عينت نفسي كبير محققي الأدراج.',
'The evidence is compelling. You like this drawer.|الأدلة مقنعة. أنت تحب هذا الدرج.',
'I interviewed three handles. All were silent.|قابلت ثلاثة مقابض. كلها التزمت الصمت.',
'My imaginary clipboard is full.|لوح ملاحظاتي الخيالي ممتلئ.',
'Case file: the mysterious returning visitor.|ملف القضية: الزائر الغامض العائد.',
'The cabinet committee demands answers.|لجنة الخزانة تطالب بإجابات.',
'I may need a magnifying glass and a snack.|قد أحتاج إلى عدسة مكبرة ووجبة خفيفة.',
'Witness number one is a very unhelpful drawer.|الشاهد الأول درج غير متعاون إطلاقًا.',
'The investigation has been postponed for treats.|تم تأجيل التحقيق من أجل المكافآت.'
],[
'I hereby appoint you ambassador of this drawer.|أعينك رسميًا سفيرًا لهذا الدرج.',
'The drawer requests its own fan merchandise.|الدرج يطلب منتجات خاصة بمعجبيه.',
'I am drafting a national anthem for the handle.|أؤلف نشيدًا وطنيًا للمقبض.',
'Fine. The drawer gets employee of the month.|حسنًا. الدرج يحصل على لقب موظف الشهر.',
'Please welcome our keynote speaker: the drawer.|رحبوا بمتحدثنا الرئيسي: الدرج.',
'I need a tiny crown for this furniture celebrity.|أحتاج إلى تاج صغير لنجم الأثاث هذا.',
'The handle is now accepting imaginary autographs.|المقبض يستقبل الآن توقيعات خيالية.',
'An emergency summit of drawers is underway.|قمة طارئة للأدراج جارية الآن.',
'I surrender. Your dedication is legendary.|أستسلم. إصرارك أسطوري.',
'The drawer and I are negotiating its celebrity fee.|أنا والدرج نتفاوض على أجر شهرته.'
]];
function repeatLine(n){if(n<3)return null;let tier=n<5?0:n<8?1:n<11?2:n<16?3:4;return shuffled('repeat-'+tier,repeatLines[tier])}
function repeatReaction(line){const e=node('div');e.className='drawer-ghost-visit';const cat=img(`surprise-ghost-${1+Math.floor(Math.random()*3)}.webp`,e);cat.alt='Ghost';const bubble=node('div',null,e);bubble.className='drawer-ghost-bubble';node('strong','Ghost|غوست',bubble);node('p',line,bubble);}
