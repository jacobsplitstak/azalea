// Logic tests for fertility-tracker.html. Needs only Node: node tests/app.test.js
// Runs the page's real script against a stub page, in timezones whose clocks
// change at different times of year.
if (!process.env.AZALEA_CHILD) {
  // One process per timezone, side by side.
  const { spawn } = require('child_process');
  for (const TZ of ['America/New_York', 'Europe/London', 'Australia/Sydney', 'Asia/Kolkata'])
    spawn(process.execPath, [__filename], { env: { ...process.env, TZ, AZALEA_CHILD: '1' }, stdio: 'inherit' })
      .on('exit', code => { if (code !== 0) process.exitCode = 1; });
  return;
}
const fs=require('fs'),vm=require('vm');
function load(f,store={}){const src=fs.readFileSync(f,'utf8').split('<script>').pop().split('</script>')[0];const els={};
const mk=()=>{let c='';return{value:'',textContent:'',style:{},dataset:{},className:'',innerHTML:'',isConnected:false,validity:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},setAttribute(){},removeAttribute(){},appendChild(){},addEventListener(){},contains(){return false},focus(){},querySelector:()=>mk(),querySelectorAll:()=>[]}};
const document={getElementById:i=>els[i]??=mk(),querySelectorAll:()=>[],querySelector:()=>null,createElement:mk,body:mk(),addEventListener(){},visibilityState:'visible'};
const window={addEventListener(){},matchMedia:()=>({matches:false}),navigator:{}};
['lastPeriod','cycleLen','periodLen','lutealLen'].forEach(i=>document.getElementById(i));els.cycleLen.value='28';els.periodLen.value='5';els.lutealLen.value='14';
const x=vm.createContext({document,window,navigator:{},location:{protocol:'file:'},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},getComputedStyle:()=>({getPropertyValue:()=>''}),console,alert(){},confirm:()=>true,setTimeout,setInterval(){},clearTimeout,CSS:{escape:x=>x}});
vm.runInContext(src,x);return{els,store,run:c=>vm.runInContext(c,x)}}
const sorted=j=>{const s=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,s(x[k])])):x;return JSON.parse(j).map(s)};
console.warn=()=>{};
const F=require('path').join(__dirname,'../fertility-tracker.html');
let p=0,f=0;const eq=(n,g,w)=>{const ok=w instanceof RegExp?w.test(g):JSON.stringify(g)===JSON.stringify(w);ok?p++:f++;if(!ok)console.log('FAIL',n,'got',JSON.stringify(g),'want',String(w))};
const mk=(today,lp,o={})=>{const a=load(F,o.store);a.today=t=>a.run(`getToday=()=>new Date('${t}T10:00')`);a.today(today);a.els.lastPeriod.value=lp||'';a.els.lutealLen.value=o.ll||14;a.els.cycleLen.value=o.cl||28;if(o.log)a.run(`Object.assign(loggedDays,${JSON.stringify(o.log)})`);if(!o.auto)a.run('appPrefs.overrides.cycleLen=appPrefs.overrides.lutealLen=true');a.run('hasCalculated=true;refreshAll()');return a};
const T=a=>a.els['b-title'].textContent,Su=a=>a.els['b-sub'].textContent;
const P=(...d)=>Object.fromEntries(d.map(x=>[x,'period']));const rng=(s,n)=>Array.from({length:n},(_,i)=>new Date(Date.parse(s)+i*864e5).toISOString().slice(0,10));
eq('due day',T(mk('2026-06-29','2026-06-01')),/expected around today/);eq('due sub',Su(mk('2026-06-29','2026-06-01')),/test now/);
eq('late 3',T(mk('2026-07-02','2026-06-01')),/expected 3 days ago/);
eq('ll12 due: test later',Su(mk('2026-06-29','2026-06-01',{ll:12})),/earliest reliable day to test is Jul 1/);
eq('results agree w/ banner',(a=>a.els['r-test'].textContent)(mk('2026-06-29','2026-06-01')),'Jun 29');
eq('9+ days late stays late',T(mk('2026-07-09','2026-06-01')),/expected 10 days ago/);eq('late advice',Su(mk('2026-07-09','2026-06-01')),/pregnancy test.*doctor or nurse/);
eq('stale',T(mk('2026-07-28','2026-06-01')),/out of date/);
eq('day1',T(mk('2026-06-01','2026-06-01')),/currently on your period/);
eq('short cycle',Su(mk('2026-06-03','2026-06-01',{cl:21,ll:20})),/^(?!.*-\d+ day)/);
let a=mk('2026-06-30','2026-06-01',{log:P('2026-06-29','2026-06-30')});eq('pending',a.run('pendingCycleStart()'),'2026-06-29');a.run("acceptCycleStart('2026-06-29')");eq('accepted',a.els.lastPeriod.value,'2026-06-29');eq('accepted banner',T(a),/currently on your period/);eq('no more prompt',a.run('pendingCycleStart()'),null);
a.run('delete loggedDays["x"];loggedDays["2026-06-28"]="period";refreshAll()');eq('earlier start offered',a.run('pendingCycleStart()'),'2026-06-28');
a=mk('2026-06-30','2026-06-01');a.run('periodStartedToday()');eq('started today',a.els.lastPeriod.value,'2026-06-30');a.run('toastUndo()');eq('undo',[a.els.lastPeriod.value,a.run('Object.keys(loggedDays).length')],['2026-06-01',0]);
a=mk('2026-06-20','2026-06-01',{log:{'2026-06-18':'ovulation'}});eq('ov logged',a.run('(()=>{const c=getCycleData();return [c.ov,c.testDate,c.nextPeriod].map(dKey)})()'),['2026-06-18','2026-07-02','2026-07-02']);
a=mk('2026-12-20','2026-11-30',{log:P(...rng('2026-10-05',5),'2026-11-02','2026-11-03','2026-11-05','2026-11-06',...rng('2026-11-30',5))});eq('gap day',a.run('(()=>{const s=deriveStats();return [getPeriodRuns().length,s.cycleLen,s.periodLen]})()'),[3,28,5]);
a=mk('2026-12-20','2026-11-30',{log:P('2026-10-05','2026-11-02','2026-11-30')});eq('start-only logs',a.run('deriveStats().periodLen+deriveStats().src.period'),'5default');
a=mk('2026-12-20','2026-12-05',{log:P(...['2026-10-01','2026-10-23','2026-11-13','2026-12-05'].flatMap(x=>rng(x,4)))});eq('avg',a.run('deriveStats().cycleLen'),24);a.run("skipTarget='2026-10-23';currentSkipReason='illness';confirmSkip()");eq('skip avg',a.run('deriveStats().cycleLen'),24);a.run("clearSkip('2026-10-23')");eq('unskip',a.run('Object.keys(skippedCycles).length'),0);
eq('feb30',a.run("parseInputDate('2026-02-30')"),null);eq('leap',a.run("dKey(parseInputDate('2028-02-29'))"),'2028-02-29');
a=mk('2026-06-10','2026-06-01');a.run('notifPrefs.enabled=true;notifPrefs.dailyLog=notifPrefs.bbt=true');eq('schedules<=100',a.run('computeSchedules().length<=100'),true);eq('two cycles',a.run('Date.now=()=>getToday().getTime();computeSchedules().filter(s=>/^ov/.test(s.tag)).length'),2);
// clock changes: every start date for two years
{const d=n=>new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10);let bad=0;for(let i=0;i<730;i++){a.els.lastPeriod.value=d(i);if(a.run('(()=>{const c=cycleFrom(getLastPeriodDate());return [c.ov,c.testDate,c.nextPeriod].map(dKey).join()})()')!==[d(i+14),d(i+28),d(i+28)].join())bad++}eq('clock changes',bad,0)}
// bbt
const temps=(arr)=>arr.map((v,i)=>v==null?null:({day:i+1,v,k:''})).filter(Boolean);const fs_=t=>a.run(`(findShift(${JSON.stringify(temps(t))})||{first:{day:0}}).first.day`);
eq('shift',fs_([97.2,97.3,97.1,97.3,97.2,97.4,97.7,97.8,97.9]),7);eq('flat',fs_([97.2,97.3,97.1,97.3,97.2,97.4,97.3,97.4,97.2,97.3]),0);eq('small',fs_([97.2,97.3,97.1,97.3,97.2,97.4,97.5,97.6,97.6]),0);eq('gap',fs_([97.2,97.3,97.1,null,97.2,97.4,97.7,97.8,97.9]),0);
// csv round trip
a=mk('2026-06-10','2026-06-01',{log:P(...rng('2026-06-01',4))});a.run(`dailyLogs['2026-06-02']={mucus:'dry',opk:'positive',bbt:'97.55',energy:'low',notes:'=1+1, "q"\\nline2 <b>'};dailyLogs['2026-06-03']={notes:"- cramps"};skippedCycles['2026-06-01']='travel';appPrefs.overrides.cycleLen=true;appPrefs.theme='sage'`);
let csv;a.run('Blob=function(x){globalThis.__c=x[0]};URL={createObjectURL(){return ""},revokeObjectURL(){}}');try{a.run('document.body.appendChild=()=>{};document.createElement=()=>({click(){},remove(){}});exportCSV()')}catch(e){console.log(e.message)}csv=a.run('__c');
const im=(c,today='2026-06-10')=>{const b=load(F);b.today=0;b.run(`getToday=()=>new Date('${today}T10:00');globalThis.__a=[];alert=m=>__a.push(m)`);b.run(`importCSV(${JSON.stringify(c)})`);return b};
let b=im(csv);const snap=x=>x.run('JSON.stringify([loggedDays,dailyLogs,skippedCycles,appPrefs.overrides,appPrefs.theme,hasCalculated])');eq('round trip',sorted(snap(b)),sorted(snap(a)));
b=im(csv.replace(/,/g,';').replace('"=1','"=1'));eq('semicolon',b.run('Object.keys(loggedDays).length'),4);
b=im('[CYCLE_DAYS]\ndate,type\n12/1/2026,period\n12/28/2026,period\n');eq('excel dates',b.run('Object.keys(loggedDays)'),['2026-12-01','2026-12-28']);
b=im('hello');eq('junk',b.run('__a[0]'),/Nothing was imported/);
b=im('[SKIPPED_CYCLES]\ncycle_start,reason\n2026-06-01,<img src=x onerror=alert(1)>\n[CYCLE_DAYS]\ndate,type\n2026-06-01,period\n');eq('xss',b.run("skippedCycles['2026-06-01']+/<img/.test(document.getElementById('history-content').innerHTML)"),'otherfalse');
for(const s of ['null','[]','{bad','{"loggedDays":5,"appPrefs":null,"inputs":7}','{"skippedCycles":{"2026-06-01":{}},"loggedDays":{"2026-06-01":"period"},"appPrefs":{"landingTab":"zzz"}}']){try{const c=load(F,{'azalea-fertility-v1':s});p++;}catch(e){f++;console.log('FAIL corrupt',s,e.message)}}
eq('summary excludes notes',/cramps/.test(a.run('buildSummary()')),false);
// ── round 1 fixes ──
const set=(a,c)=>a.run(c);const lpOf=a=>a.els.lastPeriod.value,tap=(a,k)=>{const[y,m,d]=k.split('-').map(Number);set(a,`toggleDay(${y},${m-1},${d})`)};
const day=(a,k)=>JSON.parse(set(a,`JSON.stringify(getDayInfo(parseKey('${k}'),cyclesUntil(parseKey('${k}'))))`));
a=mk('2026-03-10','2026-03-01');eq('due day shows period and test',[day(a,'2026-03-29').predicted,day(a,'2026-03-29').alsoTest],['period',true]);eq('future cycles still shown',day(a,'2026-04-12').predicted,'ovulation');
a=mk('2026-04-07','2026-03-01');eq('late: no invented fertile days',[day(a,'2026-04-07').predicted,day(a,'2026-04-12').predicted,day(a,'2026-03-29').predicted],[null,null,'period']);
// the calendar leads
a=mk('2026-04-07','2026-03-01');tap(a,'2026-04-07');eq('follow',lpOf(a),'2026-04-07');eq('previous start kept',set(a,"loggedDays['2026-03-01']"),'period');
tap(a,'2026-04-07');eq('erased start goes back',lpOf(a),'2026-03-01');tap(a,'2026-04-05');eq('moved start',lpOf(a),'2026-04-05');tap(a,'2026-04-04');eq('earlier day joins',lpOf(a),'2026-04-04');
a=mk('2026-04-07','2026-03-01');tap(a,'2026-04-06');set(a,'toastUndo()');eq('follow undo',[lpOf(a),set(a,'Object.keys(loggedDays)')],['2026-03-01',['2026-04-06']]);eq('undone start offered in banner',Su(a),/starting Apr 6, but your dates still start from Mar 1/);
a=mk('2026-03-10','2026-03-01');tap(a,'2026-03-20');eq('no future logging',set(a,'Object.keys(loggedDays).length'),0);tap(a,'2026-02-01');eq('backfilling keeps start',lpOf(a),'2026-03-01');
a=mk('2026-03-10','');set(a,'hasCalculated=false');tap(a,'2026-03-08');eq('first log starts predictions',[lpOf(a),set(a,'hasCalculated')],['2026-03-08',true]);
// half-typed and future dates
a=mk('2026-03-10','2026-03-01');for(const v of ['0002-03-02','','2026-03-25']){a.els.lastPeriod.value=v;set(a,"onInputChange('lastPeriod')");eq('typed '+v+' changes nothing',[set(a,'hasCalculated'),JSON.parse(a.store['azalea-fertility-v1']||'{"inputs":{"lastPeriod":"2026-03-01"}}').inputs.lastPeriod],[true,'2026-03-01'])}
// ovulation tests
a=mk('2026-03-12','2026-03-01');set(a,"dailyLogs['2026-03-12']={opk:'positive'};refreshAll()");eq('opk today',T(a)+Su(a),/positive today.*today and tomorrow/);a.today('2026-03-13');set(a,'refreshAll()');eq('opk yesterday',T(a),/positive yesterday/);a.today('2026-03-14');set(a,'refreshAll()');eq('opk old',T(a),/fertile window/);
// reminders
const sch=(today,lp,o)=>{const x=mk(today,lp,o);set(x,"Date.now=()=>getToday().getTime()");return JSON.parse(set(x,'JSON.stringify(computeSchedules())'))};
const when=(l,t)=>l.filter(i=>i.tag.startsWith(t)).map(i=>{const d=new Date(i.t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+d.getHours()});
let l=sch('2026-03-02','2026-03-01');eq('reminder days',[when(l,'fertile'),when(l,'ovulation'),when(l,'test'),when(l,'period')],[['2026-03-10 8','2026-04-07 8'],['2026-03-15 8','2026-04-12 8'],['2026-03-29 7','2026-04-26 7'],['2026-03-28 8','2026-04-25 8']]);
eq('no dates in cycle tags',l.filter(i=>/\d{4}/.test(i.tag)).length,0);eq('late: no fertile reminders',sch('2026-04-07','2026-03-01').length,0);
l=sch('2026-10-20','2026-10-18');eq('reminders across clock change',when(l,'ovulation'),['2026-11-01 8','2026-11-29 8']);
l=sch('2026-03-20','2026-03-01',{log:{'2026-03-18':'ovulation'}});eq('logged ovulation moves test',when(l,'test')[0],'2026-04-01 7');
// backups
b=im('[DAILY_LOGS]\ndate;mucus;bbt;energy;notes\n2026-06-02;;97,8;;\n2026-06-03;;36,6;;');eq('decimal comma',[b.run("dailyLogs['2026-06-02'].bbt"),b.run("dailyLogs['2026-06-03'].bbt")],['97.8','97.88']);
b=im('[DAILY_LOGS]\ndate,mucus,bbt,energy,notes\n2026-06-02,dry,,,"Booked\ndate; next Tuesday"\n');eq('note with date;',b.run("dailyLogs['2026-06-02'].notes"),'Booked\ndate; next Tuesday');
b=im('[NOTIFICATIONS]\nkey,value\nenabled,true\nbbt,true\n[INPUTS]\nkey,value\nlastPeriod,2027-05-05\n');eq('import leaves reminders and future date alone',[b.run('notifPrefs.enabled'),b.run('notifPrefs.bbt'),lpOf(b)],[false,true,'']);
// two tabs editing the same day
a=mk('2026-06-10','2026-06-01');set(a,"loadLogForm('2026-06-10');dailyLogs['2026-06-10']={opk:'negative',bbt:'97.5'}");a.els['notes-input'].value='hi';set(a,'saveDailyLog()');eq('other tab kept',sorted('['+set(a,"JSON.stringify(dailyLogs['2026-06-10'])")+']'),sorted('[{"opk":"negative","bbt":"97.5","notes":"hi"}]'));
set(a,"loadLogForm('2026-06-10')");a.els['notes-input'].value='';set(a,'saveDailyLog()');eq('field can be cleared',set(a,"dailyLogs['2026-06-10'].notes===undefined"),true);
// insights
const ins=(...st)=>{const x=mk('2026-12-20',st[st.length-1],{log:P(...st)});return x.els['insights-content'].innerHTML};
eq('missed period asked',ins('2026-08-01','2026-08-29','2026-11-06','2026-12-04'),/^(?!.*High variation).*69 days between periods/s);eq('two cycles',ins('2026-10-09','2026-11-06','2026-12-04'),/Two cycles so far: 28 and 28/);eq('three regular',ins('2026-09-11','2026-10-09','2026-11-06','2026-12-04'),/Regular so far/);
// ── round 2 fixes ──
a=mk('2026-12-20','');set(a,'hasCalculated=false');tap(a,'2026-12-05');tap(a,'2026-12-05');tap(a,'2026-12-03');eq('only start corrected',lpOf(a),'2026-12-03');
a=mk('2026-12-20','');tap(a,'2026-12-05');tap(a,'2026-12-05');a=mk('2026-12-20','2026-12-05',{store:a.store});tap(a,'2026-12-08');eq('correction survives reload',lpOf(a),'2026-12-08');
a=mk('2026-12-20','2026-12-01',{log:P('2026-12-01','2026-12-02','2026-12-03','2026-12-12')});tap(a,'2026-12-01');eq('not to spotting',lpOf(a),'2026-12-02');
a=mk('2026-12-30','2026-12-01',{log:P('2026-12-01','2026-12-02','2026-12-10','2026-12-29')});eq('spotting is not a cycle',set(a,'getPeriodRuns().map(r=>r[0]).join()+deriveStats().cycleLen'),'2026-12-01,2026-12-2929');eq('spotting explained',a.els['history-content'].innerHTML,/one spell of spotting/);
const opkOn=(today,...d)=>{const x=mk(today,'2026-03-01');set(x,d.map(k=>`dailyLogs['${k}']={opk:'positive'}`).join(';')+';refreshAll()');return Su(x)};
eq('late opk: luteal',opkOn('2026-03-26','2026-03-24'),/Mar 24 suggests.*before about Apr 9/);eq('late opk: late',opkOn('2026-03-31','2026-03-24'),/before about Apr 9/);eq('late opk: same day when late',opkOn('2026-04-01','2026-04-01'),/still be good days/);
eq('late opk: note ends',/suggests/.test(opkOn('2026-04-09','2026-03-24')),false);eq('normal opk: no note',/suggests/.test(opkOn('2026-03-20','2026-03-14')),false);
eq('two periods, long gap asks',mk('2026-05-10','2026-05-02',{log:P('2026-03-01','2026-05-02')}).els['insights-content'].innerHTML,/^(?!.*(variation|NaN|Infinity)).*Did you miss/is);
eq('summary says how late',mk('2026-04-12','2026-03-01').run('buildSummary()'),/14 days ago, none logged since/);
// ── prediction method (CLAUDE.md 6f) ──
const c3=a=>JSON.parse(set(a,"(()=>{const c=getCycleData();return JSON.stringify([c.fwStart,c.ov,c.fwEnd,c.testDate,c.nextPeriod].map(dKey).concat(c.ovFrom))})()"));const st=a=>JSON.parse(set(a,'JSON.stringify(deriveStats())'));
const opks=(...d)=>d.map(k=>`dailyLogs['${k}']={opk:'positive'}`).join(';')+';refreshAll()';
a=mk('2026-03-02','2026-03-01',{auto:1});eq('typical values',c3(a),['2026-03-12','2026-03-17','2026-03-20','2026-03-31','2026-03-30','calendar']);eq('luteal by length',set(a,'[21,25,26,31,32,40].map(typicalLuteal).join()'),'12,12,13,13,14,14');
set(a,"document.getElementById('cycleLen').value='33';onInputChange('cycleLen')");eq('typed length picks luteal',a.els.lutealLen.value,14);
a=mk('2026-06-10','2026-06-01',{auto:1,log:P('2026-03-01','2026-03-27','2026-05-05','2026-06-01')});eq('odd cycle is limited',st(a).cycleLen,29);   // 26, 39, 27: 39 counts as 34
a=mk('2026-03-30','2026-03-29',{auto:1,log:{...P('2026-03-01','2026-03-29'),'2026-03-18':'ovulation'}});eq('own luteal is blended',[st(a).lutealLen,st(a).src.luteal],[12,'logged (from 1 cycle)']);
a=mk('2026-03-30','2026-03-29',{auto:1,log:P('2026-03-01','2026-03-29')});set(a,opks('2026-03-18','2026-03-19'));eq('tests teach luteal too',[st(a).lutealLen,st(a).src.luteal],[12,'logged (from 1 cycle)']);
const withOpk=(today,...d)=>{const x=mk(today,'2026-03-01',{auto:1});set(x,opks(...d));return x};
eq('positive test moves dates',c3(withOpk('2026-03-21','2026-03-20')),['2026-03-16','2026-03-21','2026-03-22','2026-04-04','2026-04-03','test']);
eq('first of a run counts',c3(withOpk('2026-03-21','2026-03-14','2026-03-18','2026-03-19','2026-03-20'))[1],'2026-03-19');
eq('too early or too late does not',[c3(withOpk('2026-03-26','2026-03-08'))[5],c3(withOpk('2026-03-26','2026-03-25'))[5]],['calendar','calendar']);
eq('positive near the due day keeps it late',set(withOpk('2026-03-31','2026-03-29'),'getCurrentCycle().late'),true);
a=withOpk('2026-03-22','2026-03-20');set(a,"loggedDays['2026-03-19']='ovulation';refreshAll()");eq('logged ovulation beats a test',c3(a).slice(1,3).concat(c3(a)[5]),['2026-03-19','2026-03-19','logged']);
a=mk('2026-03-19','2026-03-01',{auto:1});eq('after the estimate',T(a)+Su(a),/may still be open.*until Mar 20/);eq('calendar stays green',[day(a,'2026-03-20').predicted,day(a,'2026-03-21').predicted],['fertile',null]);
eq('late test warns at once',opkOn('2026-03-24','2026-03-24'),/before about Apr 9 may be too early/);eq('on-time test: no warning',/too early/.test(opkOn('2026-03-14','2026-03-14')),false);
const old=i=>load(F,{'azalea-fertility-v1':JSON.stringify({hasCalculated:true,inputs:{lastPeriod:'2026-03-01',periodLen:'5',...i},appPrefs:{}})});
a=old({cycleLen:'28',lutealLen:'14'});set(a,'refreshAll()');eq('old defaults move on',[a.els.cycleLen.value,a.els.lutealLen.value],[29,13]);a=old({cycleLen:'31',lutealLen:'11'});set(a,'refreshAll()');eq('old typed values stay',[+a.els.cycleLen.value,+a.els.lutealLen.value,set(a,'appPrefs.overrides.cycleLen')],[31,11,true]);
eq('a week either side counts',['2026-03-09','2026-03-10','2026-03-24','2026-03-25'].map(k=>c3(withOpk('2026-03-26',k))[5]),['calendar','test','test','calendar']);
// saving a log through the form updates everything, and removing it puts it back
a=mk('2026-03-14','2026-03-01',{auto:1});const saveOpk=(a,k,v)=>{set(a,`loadLogForm('${k}');opkSel=${v?"'"+v+"'":null}`);set(a,'saveDailyLog()')};
saveOpk(a,'2026-03-14','positive');eq('saved test moves the cards',[a.els['r-ov'].textContent,a.els['r-test'].textContent],['Mar 15','Mar 29']);saveOpk(a,'2026-03-14',null);eq('removed test moves them back',a.els['r-ov'].textContent,'Mar 17');
saveOpk(a,'2026-03-14','positive');set(a,"Date.now=()=>getToday().getTime()");eq('reminder follows the test',JSON.parse(set(a,'JSON.stringify(computeSchedules())')).filter(i=>/^ov/.test(i.tag)).map(i=>i.title),['Ovulation is likely today','Estimated ovulation day']);
// every day of a cycle, for every start of a run of positives
{let bad='';for(const len of [1,2,5])for(let s0=4;s0<=40&&!bad;s0+=len===1?1:3){const D=n=>new Date(Date.UTC(2026,1,28+n)).toISOString().slice(0,10),x=mk(D(1),'2026-03-01',{auto:1});
for(let n=1;n<=48&&!bad;n++){x.today(D(n));if(n>=s0&&n<s0+len)saveOpk(x,D(n),'positive');else set(x,'refreshAll()');const c=c3(x),t=T(x)+Su(x),late=set(x,'getCurrentCycle().late');
const why=/NaN|undefined|Invalid/.test(t)?'bad text':late!==(D(n)>=c[4])?'late flag':c[5]==='test'&&D(n)>c[2]&&/best days/.test(t)?'best days after window':c[5]==='calendar'&&n>=30&&!late?'late period hidden':x.els['r-ov'].textContent!==set(x,'fmtDate(getCycleData().ov)')?'cards differ':D(n)<c[4]&&D(n)>=c[3]&&!/test/.test(t)?'no test advice':'';
if(why)bad=why+' run from day '+s0+' x'+len+', today day '+n+': '+t+' '+c}}eq('day by day',bad,'')}
// ── Low / High / Peak tests, mucus, temperature ──
const withLogs=(today,logs,o={})=>{const x=mk(today,'2026-03-01',{auto:1,...o});set(x,`Object.assign(dailyLogs,${JSON.stringify(logs)});refreshAll()`);return x};
a=withLogs('2026-03-21',{'2026-03-18':{opk:'low'},'2026-03-19':{opk:'high'},'2026-03-20':{opk:'peak'},'2026-03-21':{opk:'peak'}});eq('peak acts like positive',c3(a),['2026-03-16','2026-03-21','2026-03-22','2026-04-04','2026-04-03','test']);eq('peak banner',T(a),/read Peak today/);
a=withLogs('2026-03-08',{'2026-03-07':{opk:'high'},'2026-03-08':{opk:'high'}});eq('High opens the window early, ovulation stays',c3(a).slice(0,3),['2026-03-07','2026-03-17','2026-03-20']);eq('High banner',T(a)+Su(a),/read High today.*until you see Peak/);
a=withLogs('2026-03-22',{'2026-03-22':{opk:'high'}});eq('High keeps the window open',c3(a).slice(1,3),['2026-03-17','2026-03-24']);eq('High after the estimate',Su(a),/may come later than the Mar 17/);
a=withLogs('2026-03-29',{'2026-03-29':{opk:'high'}});eq('High never covers the due day',c3(a)[2],'2026-03-29');eq('no backwards luteal bar',/Luteal/.test(a.els['phase-timeline'].innerHTML),false);
a=withLogs('2026-03-31',{'2026-03-31':{opk:'high'}});eq('High does not hide a late period',T(a),/was expected 1 day ago/);
a=withLogs('2026-03-12',{'2026-03-12':{opk:'low'}});eq('Low changes nothing',c3(a),c3(withLogs('2026-03-12',{})));a=withLogs('2026-03-19',{'2026-03-19':{opk:'low'}});eq('Low after the estimate',Su(a),/keep testing daily/);
a=withLogs('2026-03-10',{'2026-03-10':{mucus:'eggwhite'}});eq('egg-white opens the window',[c3(a)[0],T(a)],['2026-03-10','You logged egg-white mucus today.']);
a=withLogs('2026-03-24',{'2026-03-21':{mucus:'eggwhite'},'2026-03-22':{mucus:'sticky'}});eq('mucus peak moves dates most of the way',c3(a).slice(1),['2026-03-20','2026-03-22','2026-04-03','2026-04-02','mucus']);
const temp=(s0,lows,highs)=>Object.fromEntries(rng(s0,lows+highs).map((k,i)=>[k,{bbt:i<lows?'97.3':'97.9'}]));
a=withLogs('2026-03-26',temp('2026-03-14',8,4));eq('temperature rise moves dates',c3(a).slice(1),['2026-03-20','2026-03-22','2026-04-03','2026-04-02','temp']);
a=withLogs('2026-03-26',{...temp('2026-03-14',8,4),'2026-03-18':{opk:'peak'}});eq('a test beats temperature',c3(a)[5],'test');
{const t=temp('2026-03-14',8,4);delete t['2026-03-17'];eq('one missed reading is fine',c3(withLogs('2026-03-26',t))[5],'temp');delete t['2026-03-15'];delete t['2026-03-16'];eq('too few are not',c3(withLogs('2026-03-26',t))[5],'calendar')}
{const t=temp('2026-03-02',16,8);for(const d of['10','11','12'])t['2026-03-'+d]={bbt:'99.5'};eq('a fever does not hide the rise',c3(withLogs('2026-03-25',t))[5],'temp')}
a=withLogs('2026-03-25',{'2026-03-10':{mucus:'eggwhite'},'2026-03-11':{mucus:'creamy'}});eq('early mucus never makes dates earlier',c3(a).slice(1),['2026-03-17','2026-03-20','2026-03-31','2026-03-30','calendar']);
a=withLogs('2026-03-09',{'2026-03-07':{opk:'peak'},'2026-03-09':{opk:'high'}});eq('High after Peak is not a new rise',/until you see Peak/.test(Su(a)),false);
a=withLogs('2026-03-22',Object.fromEntries(rng('2026-03-11',12).map(k=>[k,{opk:'high'}])));eq('many High days with no Peak',Su(a),/12 High days with no Peak.*ask a doctor/);
// spotting against a real period, tapped one day at a time
{let bad=[],s=7;const D=n=>new Date(n*864e5).toISOString().slice(0,10),R=n=>{s=(s*48271)%2147483647;return s%n};
for(let h=0;h<150&&!bad.length;h++){const x=mk('2026-01-05','',{auto:1}),log=[];let n=20458,real=[];
for(let c=0;c<7&&!bad.length;c++){const len=h%3?1:3+R(3),cyc=26+R(8),start=D(n);real.push(start);
const taps=Array.from({length:len},(_,i)=>n+i);if(R(2))taps.push(n+11+R(7));
for(const q of taps){x.today(D(q));tap(x,D(q));log.push(D(q));const got=set(x,'getPeriodRuns().map(r=>r[0]).join()');if(lpOf(x)!==start||got!==real.join())bad=[log.join(),lpOf(x),got]}n+=cyc}}
eq('spotting never replaces a period',bad,[])}
const walk=(lp,...days)=>{const x=mk(days[0],lp,{auto:1});for(const d of days){x.today(d);tap(x,d)}return x.els.lastPeriod.value};
a=walk('',...'2026-01-05 2026-01-29 2026-03-04 2026-03-19 2026-04-06 2026-04-20 2026-05-07'.split(' '));eq('start-only with spotting',a,'2026-05-07');
eq('spotting, then the real period',walk('2026-03-01','2026-03-14','2026-03-29'),'2026-03-29');eq('and its later days',walk('2026-03-01','2026-03-14','2026-03-29','2026-03-30','2026-03-31'),'2026-03-29');
eq('first ever tap was spotting',walk('','2026-03-01','2026-03-13','2026-03-14','2026-03-15'),'2026-03-13');
eq('spotting does not erase a short cycle',walk('','2026-01-01','2026-01-22','2026-02-04'),'2026-01-22');
eq('spotting in a long cycle',walk('',...rng('2026-01-09',5),...rng('2026-03-02',5),...rng('2026-04-22',5),'2026-05-31',...rng('2026-06-13',5)),'2026-06-13');
// periods, long and varied cycles
const starts=(...x)=>mk('2026-12-31',x[x.length-1],{auto:1,log:P(...x)});
a=starts('2026-09-01','2026-09-29','2026-10-17','2026-10-27','2026-11-24');eq('bleed near ovulation is not a period',[set(a,'getPeriodRuns().map(r=>r[0]).join()'),st(a).cycleLen],['2026-09-01,2026-09-29,2026-10-27,2026-11-24',28]);
a=starts('2026-07-01','2026-08-20','2026-10-10','2026-11-29');eq('usual long cycles are used',[st(a).cycleLen,/Did you miss/.test(a.els['insights-content'].innerHTML)],[49,false]);
a=starts('2026-09-01','2026-09-25','2026-10-29','2026-12-20');eq('varied cycles widen the window',(c=>[c[0],c[1],c[2]])(c3(a)),['2026-12-29','2027-01-05','2027-01-10']);
b=im('[DAILY_LOGS]\ndate,mucus,bbt,energy,notes,opk\n2026-06-02,,,,,peak\n2026-06-03,,,,,high\n2026-06-04,,,,,low\n2026-06-05,,,,,constructor');eq('Low High Peak survive a backup',b.run("['02','03','04','05'].map(d=>(dailyLogs['2026-06-'+d]||{}).opk||'-').join()"),'peak,high,low,-');
a=mk('2026-03-12','2026-02-12');tap(a,'2026-02-10');eq('earlier start moves the typed one',lpOf(a),'2026-02-10');
// random taps: whatever is pressed, these must always hold
{let seed=7;const rnd=n=>(seed=(seed*1103515245+12345)%2147483648)%n,D=n=>new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10);let broke='';
for(let run=0;run<25&&!broke;run++){let n=60+rnd(300);const x=mk(D(n),rnd(3)?D(n-rnd(50)):'');const did=[];
for(let i=0;i<40&&!broke;i++){const c=['tap','tap','tap','erase','ov','next','started','undo','type','accept'][rnd(10)],k=D(n-rnd(45)+2);did.push(c+' '+k);
if(c==='tap'||c==='erase'||c==='ov'){set(x,`editMode='${{tap:'period',erase:'erase',ov:'ovulation'}[c]}'`);tap(x,k);set(x,"editMode='period'")}
else if(c==='next'){n+=1+rnd(20);x.today(D(n));set(x,'refreshAll()')}else if(c==='started')set(x,'periodStartedToday()');else if(c==='undo')set(x,'typeof toastUndo==="function"&&toastUndo()');
else if(c==='type'){x.els.lastPeriod.value=k;set(x,"onInputChange('lastPeriod')");if(k>D(n))x.els.lastPeriod.value=set(x,'lastGoodLp')}else if(set(x,'pendingCycleStart()'))set(x,'acceptCycleStart(pendingCycleStart())');
const today=D(n),cur=JSON.parse(set(x,'JSON.stringify((c=>c&&{late:c.late,ld:c.lateDays,lp:dKey(c.view.lp),ov:dKey(c.view.ov),np:dKey(c.view.nextPeriod),td:dKey(c.view.testDate)})(hasCalculated?getCurrentCycle():null))')),txt=T(x)+Su(x);
if(/NaN|undefined|Invalid/.test(txt+x.els['history-content'].innerHTML))broke='bad text';
else if(cur){if(cur.late!==(today>=cur.np))broke='late flag';else if(cur.lp>today)broke='future start';else if(cur.late&&/fertile window\.|luteal|on your period/.test(txt))broke='claims after late';else if(day(x,cur.ov).predicted!=='ovulation'&&day(x,cur.ov).predicted!=='period')broke='calendar ovulation';else if(!cur.late&&day(x,cur.np).predicted!=='period')broke='calendar next period'}
if(Object.keys(JSON.parse(set(x,'JSON.stringify(loggedDays)'))).some(q=>q>today))broke='future log';
{const lk=lpOf(x),from=set(x,'appPrefs.startFromLog'),any=Object.values(JSON.parse(set(x,'JSON.stringify(loggedDays)'))).includes('period');if(!broke&&lk&&from===lk&&set(x,`loggedDays['${lk}']`)!=='period'&&any&&(c==='tap'||c==='erase'||c==='ov'))broke='start left on an erased day'}
if(!broke&&k<=today&&(c==='tap'||c==='erase'||c==='ov')&&set(x,'pendingCycleStart()'))broke='calendar start not followed';
if(broke)broke+=' run '+run+' today '+today+': '+did.slice(-6).join(', ')+' '+JSON.stringify(cur)+' '+txt}}
eq('random taps',broke,'')}
const zone=process.env.TZ||'system timezone';console.log(zone+':',p,'passed',f,'failed');process.exit(f);
