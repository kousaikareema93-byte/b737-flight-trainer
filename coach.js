// Re-evaluate the current phase on each render. A locator changes only view state.
function nextTask(f){
 const i=f.missionStep||0,steps=missionSteps(f);
 if(i>=steps.length)return null;
 const recovery=taxiRecovery(f);if(recovery)return recovery;
 if(i===8&&!f.motion?.air){
  const reasons=departureIssues(f);
  if(reasons.some(x=>x.startsWith('CDU • TAKEOFF REF 2')))return {screen:'cdu',page:'TAKEOFF REF 2',selector:`[onclick="cduLsk('3L')"]`,label:'TAKEOFF REF 2 · FT AFE',why:'راجع ارتفاع خفض الدفع 3L والتسارع 3R والتسارع بمحرك واحد 4L بالقدم فوق المطار وفق بيانات التمرين ثم EXEC. لا تغيّر الرفارف آلياً.'};
  if(f.motion&&groundFlaps(f))return {screen:'sim',selector:'#flapStep',label:'FLAPS ACT '+f.motion.flapActual.toFixed(1)+' → '+f.tq.flaps,why:'الرفارف تتحرك بضغط النظام B. اضغط SYSTEMS +1 أثناء الوقوف حتى يطابق ACT الاختيار SEL، ثم قارن ببطاقة EFB.'};
  if(f.motion&&holdIssues(f).some(x=>x.startsWith('HDG Δ')))return {screen:'sim',selector:'[data-lineup]',label:'RWY ALIGN · ≤ 3°',why:'راجع فرق الاتجاه واتجاه التصحيح في خريطة المدرج. بعد تصريح البرج استخدم TILLER للتوجيه البطيء ثم أوقف الطائرة وراجع باقي الشروط.'};
  if(reasons[0]?.startsWith('CDU • CG'))return {screen:'cdu',page:'TAKEOFF REF',selector:`[onclick="cduLsk('3L')"]`,label:'TAKEOFF REF · 3L',why:'راجع CG من LOAD ثم أدخله عبر 3L وراجع التعديلات قبل EXEC.'};
  if(reasons[0]?.startsWith('STAB TRIM'))return {screen:'cockpit',selector:'#labTrim',label:'STAB TRIM · SIM',why:'راجع CG وTRIM في Loadsheet وطابقهما مع TAKEOFF REF. اضبط مؤشر التمرين على القيمة نفسها ثم راجع قائمة الجاهزية.'};
  if(reasons.length)return {screen:'mission',selector:'#departure',label:'BEFORE TAKEOFF • HOLD',why:reasons.join(' · ')};
 }
 if(i===13&&f.motion?.touch&&f.motion.gs<1&&f.tq?.flaps===0&&f.motion.flapActual>0){
  const supply=hydPressure(f.sys,'B');
  return {screen:supply?'mission':'cockpit',selector:supply?'[onclick="pulse(4)"]':"[onclick^=\"ovAction('hydElecB'\"]",
   label:'FLAPS ACT '+f.motion.flapActual.toFixed(1)+' → 0',
   why:supply?'مقبض الرفارف عند الصفر لكن الأسطح ما زالت تتحرك. استخدم +4 في ساعة الأنظمة حتى يبلغ ACT صفراً قبل إيقاف المحركات.':'راجع ضغط HYD B ومصدر الكهرباء للمضخة الكهربائية قبل متابعة سحب الرفارف.'};
 }
 const live=Sim.task(f);
 const s=f.sys||sysDefault(),m=fmc(f),q=f.tq||{parkingBrake:true,flaps:0},d=f.disp||{},inputs=efbInputs(f);
 const task=(screen,selector,label,why,page)=>({screen,selector,label,why,page});
 const button=code=>`[onclick="${code}"]`;
 const ov=(k,text)=>task('cockpit',`[onclick^="ovAction('${k}'"]`,'Overhead • '+(switchNames[k]||k),text+' '+(ovHelp[k]||''));
 const field=(k,text)=>task('cockpit',`[onchange*="'${k}'"]`,k==='xpdr'?'Pedestal • ATC':k==='altitude'?'MCP • ALTITUDE':'Throttle • '+k,text+' '+controls[k]);
 const lever=n=>task('cockpit',button('startLever('+n+')'),'Throttle · START LEVER '+n,'يتحكم الذراع بإدخال الوقود. راقب FF وEGT وحالة المحرك بعد تقدم ساعة التمرين. عند الإطفاء راقب OFF وزوال مصدر المولد. NP.20.26–27');
 const brake=()=>task('cockpit',button("tqSet('parkingBrake')"),'PARKING BRAKE',steps[i][1]);
 const dispatch=(tab,action,msg)=>task('dispatch',button(action),'Dispatch • '+tab,msg,tab);
 const cdu=(page,msg)=>{
  if(page==='N1 LIMIT'&&!UI.cduError){
   const pending=+m.p.n1to===f.efb.external.n1;
   return task('cdu',button(pending?"cduKey('EXEC')":"cduLsk('1L')"),'CDU • N1 LIMIT',pending?'راجع MOD N1 مع EFB ثم اضغط EXEC في هذا التمرين.':UI.sp?'طابق السطر مع N1 في EFB ثم اضغط 1L أو امسح القيمة الخاطئة.':'انسخ هدف N1 من بطاقة EFB المقبولة بالضغط على 1L ثم طابقه مع البطاقة.',page);
  }
  if(UI.cduError)return task('cdu',button("cduKey('CLR')"),'CDU • CLR','اقرأ خطأ الإدخال ثم امسح الرسالة وراجع القيمة مع مصدرها.',page);
  const valid={
   posRef:v=>!v||v===f.dep,irsPos:v=>validIRS(f,v),rteO:v=>v===f.dep,rteD:v=>v===f.arr,fltNo:v=>f.trainingVersion!==18||v===f.no,
   zfw:v=>f.trainingVersion!==18||+v===f.loadsheet.zfw,reserves:v=>f.trainingVersion!==18||+v===reservePlan(f),ci:v=>f.trainingVersion!==18||+v===planCI(f),
   ...Object.fromEntries(['v1','vr','v2'].map(k=>[k,v=>!efbAccepted(f)||+v===f.efb.external[k]])),
   rwy:v=>runwaysFor(f.dep,f).includes(v),towGW:v=>Math.abs(+v-f.loadsheet.tow)<=weightTolerance(f),
   crzFL:v=>Number.isInteger(+v)&&+v>=100&&+v<=410&&(f.plan?.version!==3||+v===f.ofp.fl),n1to:v=>efbAccepted(f)&&+v===f.efb.external.n1,
   toCG:v=>!labCard(f)||!efbAccepted(f)||cgMatches(f,v),flaps:v=>+v===+inputs.flaps
  };
  const fields=Object.entries(FIELD[page]).filter(([,k])=>!officePerf(f)||k!=='towGW');
  const entry=fields.find(([,k])=>!valid[k](fmcVal(m,k)))||(!cduPending(f)&&fields[0]);
  const activate=page==='RTE'&&!m.rte&&UI.routeActivate!==f.id;
  const key=entry?entry[0]:activate?'6R':'EXEC';
  return task('cdu',button(key==='EXEC'?"cduKey('EXEC')":`cduLsk('${key}')`),'CDU • '+page+' • '+key,msg+' '+(entry?'اكتب القيمة ثم انقلها بمفتاح السطر.':activate?'فعّل المسار قبل التنفيذ.':'راجع المدخلات ثم نفّذ التعديل.'),page);
 };
 const confirm=task('mission',button('missionAdvance()'),'مراجعة المرحلة','تحققت شروط المحاكي. راجع القائمة ثم أكّد الإتمام بنفسك.');
 if(steps[i][2]()){
  if(!crewReady(f,i))return task('mission','.review[aria-pressed=false]','PM · Checklist','طابق الحالة المرصودة ثم أجب بنفسك. الإقرار لا ينفذ الإجراء.');
  return confirm;
 }
 if(i===0||i===8&&d.status!=='accepted'){
  if(f.packet)return Bag.task(f);
  const tab=DT.slice(0,5).find(t=>!d.seen?.[t]);
  if(tab)return dispatch(tab,'confirmReviewed()',({
   ASSIGN:'طابق رقم الرحلة والطائرة والمطارين مع التكليف لتجنب اختيار رحلة أخرى.',
   OFP:'راجع المسار والارتفاع ونقاط الرحلة في خطة التشغيل قبل إدخالها إلى FMC.',
   FUEL:'قارن وقود الرحلة والاحتياطي ووقود التاكسي بخطة التشغيل.',
   LOAD:'راجع الأوزان والحدود. قيمة TOW هنا هي مرجع إدخال الوزن.',
   WX:'راجع نشرة الطقس لتحديد الرياح والحرارة والضغط قبل حساب EFB.'
  })[tab]);
  return dispatch('RELEASE',"dispAct('accept')",f.loadsheet.ok?'اعتمد مستندات الرحلة بعد مراجعة حدود الوزن.':'توجد مخالفة في ورقة الوزن. لا تعتمد الرحلة قبل حلها.');
 }
 if(i>=1&&i<=8&&!busPower(s)){
  if(s.tie===false)return task('mission',button("scenario('tie')"),'BUS TIE · SIM OFF','المصدر المشترك معزول. راجع مخطط الكهرباء وأعد ربط الحافلات في التمرين ثم تحقق من مصدر كل BUS.');
  if(s.apuRun)return ov('apuGen','وصّل مولد APU وتحقق من مصدر AC للحافلتين.');
  for(const n of [1,2])if(s['eng'+n]==='run'&&!s.loss?.['idg'+n])return ov('gen'+n,'تحقق من تغذية AC من مولد المحرك.');
  return grid(s).available?ov('gpu','وصّل مصدر الطاقة الأرضي المتاح.'):ov('apuSelector','المصدر الأرضي غير متاح. راجع BAT وبدء APU لتغذية AC.');
 }
 if(i>=2&&i<=8&&(!s.irsAligned||!m.pos||!validIRS(f,m.v.irsPos))){
  for(const k of ['L','R']){
   if(s.units?.[k]?.fault)return task('mission',button("unitFault('"+k+"')"),'IRS '+k+' · SIM FAULT','عطل تدريبي يمنع قبول الموقع. أزله يدوياً من Training indications ثم تحقق من الجانبين. تبديل NAV لا يلغي العطل.');
   if(s.loss?.['irs'+k])return task('mission','[data-irs]','IRS '+k+' · LOSS','راجع عطل السيناريو في FAILURES قبل المحاذاة.');
  }
  for(const k of ['irsL','irsR'])if(s[k]!=='NAV')return ov(k,'اختر NAV لمحاذاة المرجع وفق تمرين البداية.');
  if(['L','R'].every(k=>s.units?.[k]?.position))return task('mission','[onclick="pulse(1)"]','IRS · ALIGN',(f.pauseSys?'الساعة متوقفة. ':'')+'ثبّت الطائرة وتقدم بساعة الأنظمة حتى NAV للجانبين. الزمن تدريبي.');
  const ref=UI.cduPage==='POS REF',copy=validIRS(f,UI.sp);
  const cmd=UI.cduError||UI.sp&&!copy?"cduKey('CLR')":ref?copy?"cduKey('PREV')":"cduLsk('4L')":copy?"cduLsk('4R')":"cduKey('NEXT')";
  return task('cdu',button(cmd),'IRS · '+cmd.split("'")[1],'NO NAV · وجود الإحداثيات في CDU لا يثبت قبولها. NEXT ثم GPS L 4L، PREV ثم SET IRS POS 4R دون EXEC. راقب POS ACCEPTED وNAV. 11.40.9–12 · مصدر تدريبي',ref?'POS REF':'POS INIT');
 }
 if(i>=6&&i<=8)for(const k of ['A','B'])if(s.hyd?.[k]?.hot)return task('mission',button("hydScenario('"+k+"','hot')"),'HYD '+k+' OVERHEAT','عطل تدريبي يعطل المضخة الكهربائية ولا يزول بالانتظار. أزل العطل ثم افحص الضغط. لا يوجد نموذج حرارة أو تبريد.');
 if((i===7||i===8)&&(!fuelFeed(s,'1')||!fuelFeed(s,'2')))return ov(!fuelFeed(s,'1')?'LF':'RF','انقطعت التغذية في النموذج. تحقق من المصدر ومؤشر FEED في اللوحة الوسطى.');
 if(TaxiIn.active(f)&&live)return live;
 if(i===14&&!q.parkingBrake&&f.motion?.touch&&f.motion.gs<1)return brake();
 if(s.cart&&i>=6&&s.eng1==='run'&&s.eng2==='run')return task('mission','[onclick="groundAirCart()"]','GROUND AIR','افتح AIR وافصل العربة الأرضية قبل تحريك الطائرة. راقب تغير مصدر الهواء.');
 if(live&&i===9&&f.motion?.longitudinal){
  const l=f.motion.longitudinal;
  live.why+=' راقب PITCH و ELEV. قيمة M REL هي الفرق النسبي بين أمر المصعد وأثر الاتزان في النموذج. تغيّر السرعة والرفارف يغيّر الاستجابة. راجع ACT على الموازن قبل تصحيح الاتجاه الطولي. لا تستخدم هذا المؤشر كقيمة تشغيلية.';
 }
 if(live&&f.motion?.useImport&&i>=9&&i<=11){
  const cue=routeCue(f);
  live.why+=cue?' طابق '+cue.b.name+' في ND مع المقطع التالي في LEGS. تأكد من ظهور LNAV على FMA وانخفاض الانحراف، فوجود المسار لا يشغّل التوجيه.':'المسار المسقط غير متاح. راجع استمرارية بيانات RTE REF.';
 }
 if(live&&f.motion?.ap&&f.motion.vert==='VNAV'){
  const t=Motion.target(f);
  live.why+=' '+t.mode+' · '+(t.mode==='VNAV ALT'?'توقف التوجيه عند ارتفاع MCP. راجع التصريح، ثم اضبط الارتفاع الجديد واستخدم ALT INTV لاستئناف التوجيه. تغيير القرص وحده لا يحرر التثبيت.':t.mode==='VNAV SPD'?'يتغير الميل لضبط السرعة. راقب IAS ومعدل الحركة الرأسية.':'يرشد الميل المسار الرأسي ويتولى A/T السرعة إذا كان متصلاً.');
  live.why+=f.motion.speedInt?' مصدر السرعة الآن MCP. اضغط SPD INTV مجدداً لإعادة السرعة إلى FMC.':' راجع هدف السرعة قبل استخدام SPD INTV. 11.31.20–22';
  if(t.path?.issue)live.why+=' '+t.path.issue+' · '+(t.path.issue.includes('MCP LIMIT')?'قارن ارتفاع MCP بقيد LEGS والتصريح قبل تعديل الارتفاع.':t.path.issue.includes('RATE')?'المعدل المطلوب خارج نموذج التمرين. راجع المسافة والارتفاع بين القيود في LEGS.':'تحقق من اتجاه الحركة نحو النقطة واستمرارية LEGS.');
  else if(t.path?.speed&&t.path.speedFix!==t.path.name&&!f.motion.speedInt)
   live.why+=' قيد LEGS التالي عند '+t.path.speedFix+' بحد '+t.path.speed+' kt. يسبق هدف السرعة عبور '+t.path.name+' لإتاحة التباطؤ. قارن IAS بالهدف '+Math.round(t.ias)+' kt وراقب A/T. هذا تقدير تدريبي.';
 }
 if(i===7&&gpuBlocked(s))return task('cockpit',s.gpu?ov('gpu','').selector:button("rampAct('"+(s.gpuPending?'clear':'remove')+"')"),'GPU CABLE','تحقق من تغذية الحافلتين ثم افصل GRD POWER واطلب سحب الكابل وتأكيد الإخلاء قبل الحركة.');
 if([5,6].includes(i)&&!s.bat)return ov('bat','راجع تغذية البطارية قبل البدء.');
 if(i===5&&!q.parkingBrake)return brake();
 if([5,6].includes(i)&&grid(s).any){
  const k=!s.closed?'doors':!lit(s,'position')?'position':!lit(s,'beacon')?'beacon':!s.clearCrew?'crew':!f.motion&&!s.startOK?'permit':null;
  if(k)return task('cockpit',button("rampAct('"+k+"')"),exterior[k]?.[0]||'SIM GROUND · '+k,exterior[k]?'Forward Overhead · '+exterior[k][1]+' تحقق من LIT مع وجود AC.':'راجع فريق الأرض مع تثبيت الفرامل وتأكد من إغلاق الأبواب وخلو منطقة البدء والتصريح. إجراء تدريبي.');
 }
 if(live)return live;
 if(i===3)return !m.rte?cdu('RTE','انقل ORIGIN وDEST وFLT NO من التكليف. المسار محور تدريب دون AIRAC.'):cdu('DEP/ARR','اختر مدرج المغادرة من بيانات سيناريو المطار.');
 if(i===4||i===8&&(!m.to||!configReady(f))){
  if(!m.perf)return cdu('PERF INIT',officePerf(f)?'أدخل ZFW بالكيلوغرام من LOAD في 3L، ثم راجع GW في 1L مع الوقود الحالي. اقرأ FL وCI من OFP وRSV من FUEL. TOW للتدقيق مع EFB.':'انقل TOW وZFW بالكيلوغرام من LOAD، وFL وCI من OFP، واقرأ من FUEL قيمة FMC reserves لخانة RSV أو Final reserve لخانة FINAL حسب نسخة التكليف. تحقق من GW بجمع ZFW والوقود المتبقي. لا تنقل GW إلى خانة TOW.');
  if(!configReady(f)){
   const sources={rwyDes:'مدرج المغادرة في OFP وDEP/ARR',rwyLen:'طول المدرج في OFP',cond:'حالة السطح في التمرين',tow:'TOW من LOAD بالكيلوغرام',wdir:'اتجاه الرياح من WX',wspd:'سرعة الرياح من WX',oat:'درجة الحرارة من WX',qnh:'الضغط من WX',flaps:'Training Scenario للتمرين',packs:'Training Scenario للتكييف',aice:'Training Scenario لمكافحة الجليد',thrust:'تصنيف الدفع في Training Scenario'};
   const k=Object.keys(sources).find(k=>inputs[k]==='');
   if(k)return task('efb',`[onchange^="efbSet('${k}'"]`,'EFB • '+({rwyDes:'Runway',rwyLen:'Runway length',cond:'Surface',tow:'Takeoff weight',wdir:'Wind direction',wspd:'Wind speed',oat:'OAT',qnh:'QNH',flaps:'Flaps',packs:'Packs',aice:'Anti-ice',thrust:'Thrust rating'})[k],'مرجع هذا المدخل هو '+sources[k]+' لمراجعة تهيئة الإقلاع.');
   const ok=!!f.efb?.result;
   if(ok&&classroomIssue(f,inputs)&&(!f.efb.external||departureReferenceIssue(f,f.efb.external)))
    return task('efb','[data-classroom-conflict]','CHECK DECLARED','راجع صلاحية المرجع وإتاحة التقاطع ثم استورد تقرير أداء مطابقاً للمسافات المعلنة.');
   if(ok&&!f.efb.external&&classroomReport(f))return task('efb',button('requestClassroom()'),'Dispatch • CLASSROOM 2','اطلب بطاقة التمرين. طابق CG وTrim مع LOAD والوزن والمدرج مع OFP قبل الاعتماد. أدخل السرعات يدوياً في TAKEOFF REF.');
   return task('efb',button(ok?(f.efb.external?'efbAcceptPerf()':'reviewSetup()'):'efbCalculate()'),'EFB • '+(ok?'ACCEPT':'CALCULATE'),ok?'راجع النتيجة التدريبية قبل الاعتماد.':'تحقق من القيم والحدود وصحح أي خطأ قبل الحساب.');
  }
  if(m.v.rwy!==inputs.rwyDes)return cdu('DEP/ARR','راجع اختلاف المدرج بين EFB وFMC قبل متابعة الإقلاع.');
  if(!efbMatchFmc(f,inputs.flaps,m.v.towGW))return cdu('PERF INIT','طابق الوزن مع EFB وورقة الحمولة.');

  if(!efbAccepted(f))return cdu('TAKEOFF REF','مراجعة أرضية فقط. انقل وضع الرفارف من تهيئة EFB التي راجعتها. لا تدخل سرعات أو N1 دون تقرير معتمد. الإقلاع محظور.');
  return cdu('TAKEOFF REF','طابق الرفارف وV1 وVR وV2 مع بطاقة الأداء المقبولة في EFB. انقل Takeoff CG من LOAD كنسبة MAC إلى 3L في نموذج CLASSROOM ثم راجع Trim واضبط العجلة.');
 }
 if((i===5||i===15)&&!q.parkingBrake)return brake();
 if(i===15&&(s.eng1==='run'||s.eng2==='run'))return lever(s.eng1==='run'?1:2);
 // Monitor an actual attempt before suggesting another engine or generator.
 if([6,7,8].includes(i)){
  for(const n of [2,1]){
   const u=startUnit(s,n);
   if(u.error)return task('cockpit',button('startLever('+n+')'),'ENG '+n+' · '+u.error,'أوقف التمرين وراجع الحالة. استخدم CUTOFF لإعادة ضبط سيناريو المحاكي. لا يحاكي التمرين قائمة الأعطال الحقيقية.');
   if(u.starter){
    const e=engineData(f,n),reason=fuelGate(f,n);
    if(!u.lever&&!reason)return {...lever(n),why:'دوران N1 ظاهر ('+e.n1+'%) وN2 بلغ '+e.n2+'%'+(e.n2<25?' واستقر عند أقصى دوران متاح':'')+'. في هذا التمرين حرّك ذراع المحرك '+n+' إلى IDLE وراقب تدفق الوقود ثم ارتفاع EGT وضغط الزيت.'};
    const status='ENG '+n+' · '+e.phase+' · N1 '+e.n1+'% · N2 '+e.n2+'% · EGT '+e.egt+'°C';
    return task('mission',button('runClock()'),status,(f.pauseSys?'ساعة الأنظمة متوقفة. استأنفها لمتابعة الدوران. ':'')+
     (!u.lever?reason+' · أبق الذراع على CUTOFF حتى يكتمل دوران المحرك بالهواء.':e.valve==='CUTOUT'?'انفصل البادئ فعاد مفتاح البدء تلقائياً إلى OFF وانقطع هواء البادئ في النموذج. انتظر استقرار الخمول قبل توصيل المولد.':'راقب تدفق الوقود وارتفاع حرارة العادم وضغط الزيت حتى فصل البادئ.'));
   }
  }
 }
 if(i===5||i===6&&!(s.eng1==='run'&&s.eng2==='run')){
  if(!s.bat)return ov('bat','راجع مصدر بدء التشغيل في النموذج.');
  if(s.apuTicks)return task('mission','[onclick="pulse(1)"]','APU · '+s.apuPhase,'راقب تسارع APU وانتظر AVAILABLE قبل طلب المولد أو هواء البدء.');
  if(!s.apuRun&&!s.cart&&i===5)return ov('apuSelector','اختر ON ثم START لتوفير مصدر الهواء في التمرين.');
  if(!fuelFeed(s,'1')||!fuelFeed(s,'2'))return ov(!fuelFeed(s,'1')?'LF':'RF','في FUEL باللوحة العلوية اختر مضخة الخزان الرئيسي للجانب المطلوب. FWD مثال لترتيب الفحص، ويمكن اختيار AFT أولاً. راقب FEED بعد وصول AC.');
  if(s.packL||s.packR)return ov(s.packL?'packL':'packR','تدفق الحزمة يستهلك هواء من المجرى. في تمرين البدء اختر OFF لتوفير الهواء للبادئ وراقب زوال PACK FLOW. هذا ترتيب سيناريو وليس شرطاً لكل مشغّل.');
  if(!bleedSupply(s,'L')||!bleedSupply(s,'R')){
   if(s.cart)return ov('isolation','العربة تغذي المجرى الأيمن. راقب DUCT L قبل طلب البادئ الأيسر. إذا انقطع المسار أو بقي العزل مغلقاً فلن تصل التغذية إلى الجهة الأخرى.');
   if(!s.apuRun)return ov('apuSelector','راجع توافر مصدر هواء البدء.');
   return !s.apuBleed?ov('apuBleed','وفّر هواء البدء من المصدر المتاح.'):ov('isolation','راجع اتصال جانبي شبكة الهواء.');
  }
 }
 if([6,7,8].includes(i)){
  for(const n of [2,1]){
   if(s['eng'+n]!=='run')return ov('eng'+n,'بدء المحرك الثاني أولًا اختيار للتمرين وقد يختلف حسب المشغل. تحقق من الطاقة والوقود والهواء وراقب حالة ENG.');
   if(i===6&&s.loss?.['idg'+n])return task('mission',button("FaultLab.set('idg"+n+"')"),'SIM IDG '+n,'عطل تدريبي فعّال. اختيار المفتاح لا يعيد المصدر. قارن الحافلتين ثم أعد المورد من تمرين الأعطال.');
   if(i===6&&!s['gen'+n])return ov('gen'+n,'راجع تغذية AC بعد بدء المحرك.');
  }
  if(q.parkingBrake)return brake();
  if(i===7)return field('xpdr','راجع وضع المراقبة المطلوب للحركة الأرضية.');
  if(q.flaps!==Number(inputs.flaps))return field('flaps','طابق اختيار الإقلاع مع EFB المعتمد.');
  return field(!q.thrust1?'thrust1':'thrust2','حرّك الذراع في التمرين بعد مراجعة بيانات الإقلاع.');
 }
 if(i===9||i===10&&(f.mcp?.altitude||0)<10000&&!Motion.cruisePreselect(f)||i===11){
  if(i===9&&f.mcp?.altitude>=10000)return field('flaps','راجع وضع الرفارف بعد الصعود الافتراضي.');
  return field('altitude',steps[i][1]+' راجع تصريح ATC التدريبي قبل ضبط MCP يدوياً. مستوى OFP للتخطيط ولا يمثّل تصريحاً.');
 }
 if(i===10)return task('mission','[onchange^="missionFuelSet"]','OFP • Arrival fuel','قارن المتبقي عند الوصول بخطة الوقود. اطرح Taxi وTrip من Block وأدخل الناتج بالكيلوغرام.');
 if(i===12||i===13){
  if(i===13&&(q.thrust1||q.thrust2))return field(q.thrust1?'thrust1':'thrust2',steps[i][1]);
  return field((i===12?![30,40].includes(q.flaps):q.flaps!==0)?'flaps':'speedBrake',steps[i][1]);
 }
 if(i>=14){const n=[1,2].find(k=>startUnit(s,k).starter&&!startUnit(s,k).lever);if(n)return ov('eng'+n,'أوقف محاولة البدء المتبقية في النموذج.')}
 if(i===14)return !q.parkingBrake?brake():lever(s.eng1==='run'?1:2);
 if(i===15){
  const a=f.motion?.inbound;
  if(a){
   const ground=(k,label)=>task('cockpit',button("rampAct('"+k+"')"),label,'SIM GROUND · راجع الأوتاد والأبواب والخدمات قبل التأمين.');
   if(!a.chocks)return ground('chocks','WHEEL CHOCKS');
   if(s.lights?.beacon)return ground('beacon','BEACON OFF');
   if(!s.closed)return ground('doors','CLOSE DOORS');
   if(a.requestGPU)return ground('attachGPU','GPU REQUEST');
   const light=Object.keys(exterior).find(k=>s.lights?.[k]);
   if(light)return ground(['position','strobe'].includes(light)?'positionOff':light,'LIGHTS OFF');
   for(const k of ['irsL','irsR','apuBleed','packL','packR'])
    if(k.startsWith('irs')?(s[k]||s.irsMode||'OFF')!=='OFF':s[k])return ov(k,'SECURE · OFF');
   if(!s.gpu&&gpuBlocked(s))return ground(s.gpuPending?'clear':'remove','GPU CLEAR');
   if(s.apuTicks)return task('cockpit',button('pulse(4)'),'APU · WAIT','انتظر اكتمال عداد الوحدة.');
   if(!s.apuRun&&s.apuSelector==='ON')return ov('apuSelector','SECURE · OFF');
  }
  const pump=Object.keys(s.fuelSwitches||{}).find(k=>s.fuelSwitches[k]&&Object.hasOwn(ovHelp,k));
  const k=pump||['hydElecA','hydElecB','gen1','gen2','apuRun','gpu','bat'].find(k=>s[k]);
  if(k)return ov(k==='apuRun'?'apuSelector':k,'راجع فصل المصادر في قائمة التأمين.');
 }
 return task('mission','.review','قائمة المرحلة',steps[i][1]);
}
function confirmation(t){
 const key=t.selector;
 if(/parkingBrake/.test(key))return 'في مجموعة الدفع راقب BRAKE SET أو RELEASED. فرامل الوقوف مستقلة عن فرامل العجلات، وتثبيتها يمنع بدء التدحرج.';
 if(/irs[LR]/.test(key))return 'في اللوحة العلوية الخلفية تحقق من وضع NAV للجانبين ومن اكتمال المحاذاة. غيابها يمنع الملاحة الآلية.';
 if(/ovAction/.test(key)){
  if(/gpu|apuGen/.test(key))return 'راقب مصدر كل حافلة في المخطط. توفر الطاقة لا يعني توصيلها. 6.20.1–5';
  if(/gen[12]/.test(key))return 'في قسم الكهرباء باللوحة العلوية الأمامية راقب GEN وAC BUS معًا. قد يغذّي مصدر آخر الشبكة رغم عدم اتصال المولد المطلوب.';
  if(/hydElec/.test(key))return 'راقب حالة المضخة الكهربائية في لوحة HYD. قد يظل ضغط النظام متاحًا عبر مضخة المحرك.';
  if(/eng[12]/.test(key)&&f0().missionStep>=14)return 'راجع OFF في ملخص الأنظمة وتوقف تدفق الوقود. بقاء محرك يعمل يمنع التأمين.';
  if(/apuSelector/.test(key))return 'تحقق من حالة APU قبل طلب الهواء أو توصيل المولد. اختيار ON وحده لا يبدأ التشغيل.';
  if(/eng[12]/.test(key))return 'على شاشة المحركات تحقق من RUN للمحرك المختار. عند غياب التشغيل راجع الهواء وتغذية الوقود قبل توصيل المولد.';
  if(/LF|RF|LA|RA|pump/.test(key))return 'راقب تغذية الجانب المطلوب في لوحة الوقود. نقص التغذية يوقف تدفق الوقود للمحرك في النموذج.';
  if(/bleed|isolation|Bleed/.test(key))return 'راجع ضغط الهواء للجانبين. انقطاع مسار الهواء يمنع بدء المحرك.';
  return 'راقب حالة المصدر على اللوحة العلوية وتغذية الشاشات. انقطاع الكهرباء يفصل التوجيه الآلي.';
 }
 if(t.screen==='cdu')return 'تحقق من ثبات القيمة بعد EXEC. عند ظهور خطأ يبقى الإدخال السابق فعالاً، راجع المصدر وصحح القيمة.';
 if(t.screen==='efb')return 'تحقق من تطابق المدرج والرياح والوزن مع التكليف. أي تعديل يتطلب إعادة الحساب والاعتماد قبل الإقلاع.';
 if(t.screen==='dispatch')return 'راجع حالة المستند في Dispatch. أي تجاوز للوزن أو نقص مراجعة يمنع قبول التكليف.';
 return '';
}
function coachView(f){
 const t=nextTask(f),i=f.missionStep||0;
 if(!t)return '<div class="coach">اكتملت المراحل التدريبية.</div>';
 return Crew.coach(f,t,`<aside class="coach"><b><bdi dir="ltr">${i+1} / ${missionSteps(f).length} · ${missionSteps(f)[i][0]}</bdi> — <bdi>${escCdu(t.label)}</bdi></b>
 <button class="btn" onclick="locateTask()">أظهر المكان</button>
 <div>${escCdu(t.why)} ${confirmation(t)}</div>
 <details><summary>قراءة مؤشرات هذه المرحلة</summary>${t.page==='PERF INIT'?'راجع الوزن المخطط في LOAD والوقود في FUEL. اجمع ZFW ووقود الإقلاع للتحقق من TOW بالكيلوغرام. لا تستخدم وزن الوقود وحده. طابق ارتفاع الرحلة ومؤشر التكلفة مع OFP قبل EXEC.':t.page==='TAKEOFF REF'&&efbAccepted(f)?'CG مركز الثقل، يقرأ كنسبة من متوسط الوتر الديناميكي للجناح MAC. انقل النسبة من LOAD إلى 3L في TAKEOFF REF. راجع Trim وهو ضبط الموازن، ثم طابق ACT مع FMC. V1 سرعة القرار وVR سرعة بدء رفع المقدمة وV2 سرعة أمان الإقلاع. مصدرها البطاقة المقبولة. N1 سرعة دوران الجزء منخفض الضغط كنسبة مئوية. لا تستنتجها من موضع ذراع الدفع.':i===5||i===6?'APU وحدة الطاقة المساعدة. BLEED هواء مضغوط، وPACKS وحدات تكييف تستهلك منه. راقب هامش DUCT قبل دوران البادئ ثم N2 لدوران الجزء عالي الضغط وEGT لحرارة العادم وFF لتدفق الوقود. فقد المصدر يقطع البدء.':escCdu(t.why)}</details></aside>`);
}
function locateTask(){
 const f=f0();if(!f||exam(f))return;
 const t=nextTask(f);if(!t)return;f.helpCount=(f.helpCount||0)+1;save(true);
 if(f.packet&&t.screen==='efb'){t.screen='dispatch';t.page='TO'}
 if(t.screen==='dispatch'){UI.dispTab=t.page;UI.bagTarget=true;UI.sheet=0;UI.mag=1}
 if(t.screen==='cdu')UI.cduPage=t.page;
 if(['cockpit','cdu'].includes(t.screen))FlightDeck.open(FlightDeck.forTask(t));
 else if(t.selector==='#controls'){
  const q=tqState(f),d=f.motion,i=f.missionStep;
  let key='mcp',selector="[onchange*=\"'altitude'\"]";
  if(i===7||i===8&&!d.air&&d.speed<100){
   key='throttle';
   selector=q.parkingBrake?"[onclick*=parkingBrake]":"[onchange*=thrust1]";
  }else if(i===8||i===13&&!d.air){
   key='flight';
   selector=i===8?'[data-yoke]':'[onclick*=brake]';
  }else if(i===10){
   key='captain';selector='#nd';
  }else if(i===12){
   selector="[onchange*=\"'ias'\"]";
  }else if(i===13&&(!d.ap||d.vert==='PITCH')){
   key='flight';selector='[data-yoke]';
  }
  t.selector=selector;
  FlightDeck.open(key);
 }
 else go(t.screen);
 const el=document.querySelector('#app '+t.selector);
 if(!el)return;
 for(let parent=el.parentElement;parent;parent=parent.parentElement)if(parent.tagName==="DETAILS")parent.open=true;
 if(el.closest('[data-page=cdu]'))FlightDeck.zoom(0);
 else if(el.closest('#stationPort')){
  const size=el.getBoundingClientRect();
  if(size.width<32||size.height<26)FlightDeck.zoom(2);
 }
 el.setAttribute('data-spot','');
 if(!el.closest('[data-page=cdu]'))el.scrollIntoView({block:'center',inline:'center'});
}
