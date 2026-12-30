// Logic tests for fertility-tracker.html. Needs only Node: node tests/app.test.js
// Runs the page's real script against a stub page, in timezones whose clocks
// change at different times of year.
if (!process.env.AZALEA_CHILD) {
  const { spawnSync } = require('child_process');
  let failed = 0;
  for (const TZ of ['America/New_York', 'Europe/London', 'Australia/Sydney', 'Asia/Kolkata'])
    failed += spawnSync(process.execPath, [__filename], { env: { ...process.env, TZ, AZALEA_CHILD: '1' }, stdio: 'inherit' }).status;
  process.exit(failed ? 1 : 0);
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
const mk=(today,lp,o={})=>{const a=load(F,o.store);a.today=t=>a.run(`getToday=()=>new Date('${t}T10:00')`);a.today(today);a.els.lastPeriod.value=lp||'';a.els.lutealLen.value=o.ll||14;a.els.cycleLen.value=o.cl||28;if(o.log)a.run(`Object.assign(loggedDays,${JSON.stringify(o.log)})`);if(o.cl)a.run('appPrefs.overrides.cycleLen=true');if(o.ll)a.run('appPrefs.overrides.lutealLen=true');a.run('hasCalculated=true;refreshAll()');return a};
const T=a=>a.els['b-title'].textContent,Su=a=>a.els['b-sub'].textContent;
const P=(...d)=>Object.fromEntries(d.map(x=>[x,'period']));const rng=(s,n)=>Array.from({length:n},(_,i)=>new Date(Date.parse(s)+i*864e5).toISOString().slice(0,10));
eq('due day',T(mk('2026-06-29','2026-06-01')),/expected around today/);eq('due sub',Su(mk('2026-06-29','2026-06-01')),/test now/);
eq('late 3',T(mk('2026-07-02','2026-06-01')),/expected 3 days ago/);
eq('ll12 due: test later',Su(mk('2026-06-29','2026-06-01',{ll:12})),/earliest reliable day to test is Jul 1/);
eq('results agree w/ banner',(a=>a.els['r-test'].textContent)(mk('2026-06-29','2026-06-01')),'Jun 29');
eq('next fertile labelled',Su(mk('2026-07-09','2026-06-01')),/assume your last period/);
eq('stale',T(mk('2026-07-28','2026-06-01')),/out of date/);
eq('day1',T(mk('2026-06-01','2026-06-01')),/currently on your period/);
eq('short cycle',Su(mk('2026-06-03','2026-06-01',{cl:21,ll:20})),/^(?!.*-\d+ day)/);
let a=mk('2026-06-30','2026-06-01',{log:P('2026-06-29','2026-06-30')});eq('pending',a.run('pendingCycleStart()'),'2026-06-29');a.run("acceptCycleStart('2026-06-29')");eq('accepted',a.els.lastPeriod.value,'2026-06-29');eq('accepted banner',T(a),/currently on your period/);eq('no more prompt',a.run('pendingCycleStart()'),null);
a.run('delete loggedDays["x"];loggedDays["2026-06-28"]="period";refreshAll()');eq('earlier start offered',a.run('pendingCycleStart()'),'2026-06-28');
a=mk('2026-06-30','2026-06-01');a.run('periodStartedToday()');eq('started today',a.els.lastPeriod.value,'2026-06-30');a.run('toastUndo()');eq('undo',[a.els.lastPeriod.value,a.run('Object.keys(loggedDays).length')],['2026-06-01',0]);
a=mk('2026-06-20','2026-06-01',{log:{'2026-06-18':'ovulation'}});eq('ov logged',a.run('(()=>{const c=getCycleData();return [c.ov,c.testDate,c.nextPeriod].map(dKey)})()'),['2026-06-18','2026-07-02','2026-07-02']);
a=mk('2026-12-20','2026-11-30',{log:P(...rng('2026-10-05',5),'2026-11-02','2026-11-03','2026-11-05','2026-11-06',...rng('2026-11-30',5))});eq('gap day',a.run('(()=>{const s=deriveStats();return [getPeriodRuns().length,s.cycleLen,s.periodLen]})()'),[3,28,5]);
a=mk('2026-12-20','2026-11-30',{log:P('2026-10-05','2026-11-02','2026-11-30')});eq('start-only logs',a.run('deriveStats().periodLen+deriveStats().src.period'),'5default');
a=mk('2026-12-20','2026-12-05',{log:P(...['2026-10-01','2026-10-23','2026-11-13','2026-12-05'].flatMap(x=>rng(x,4)))});eq('avg',a.run('deriveStats().cycleLen'),22);a.run("skipTarget='2026-10-23';currentSkipReason='illness';confirmSkip()");eq('skip avg',a.run('deriveStats().cycleLen'),22);a.run("clearSkip('2026-10-23')");eq('unskip',a.run('Object.keys(skippedCycles).length'),0);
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
const zone=process.env.TZ||'system timezone';console.log(zone+':',p,'passed',f,'failed');process.exit(f);
