// v205.115: Cancel run keeps stops + crew time; Add a missed move (with trainee). Replays Dec 16 (V3 set-up cancelled).
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false); Router.go('live');
    // 1) stop only (Dec 16): V3 Machine Setup 8:22 with Harpreet + Jeevan (trainee), "cancel" at 9:38
    H.at('08:22'); openDowntimeSetup('Variovac 3'); const s = liveDowntimeSetup; s.status='CHANGEOVER'; s.changeReason='Machine Setup'; s.crewEdit=true; H.pick('dt',['Harpreet','Jeevan']); render(); toggleLineTrn('dt','Jeevan'); await confirmDowntime(); await H.sync();
    render(); o.link = /End this stop \(kept in History\)/i.test(document.body.innerText); ok('linkStop', o.link);
    H.at('09:38'); await cancelLiveRun('Variovac 3'); await H.sync();
    o.v3 = Store.records.filter(r=>r.date===T && r.machine==='Variovac 3').map(r=>[r.status,r.startTime,r.endTime,r.reason]);
    ok('stopKept', o.v3.some(r=>r[0]==='CHANGEOVER' && r[1]==='08:22' && r[2]==='09:38'), o.v3);
    ok('liveGone', !Store.liveRuns['Variovac 3']);
    H.at('09:45');
    const seg = n=>personDay(T).people.find(q=>q.name===n).segs.map(x=>[x.a,x.b,x.k,x.det]);
    o.h = seg('Harpreet'); o.j = seg('Jeevan');
    ok('harpKept', o.h.some(x=>x[0]===502 && x[1]===578 && /V3/.test(x[2])), o.h);
    ok('jeevTrn', o.j.some(x=>x[0]===502 && x[1]===578 && /trainee/.test(x[3])), o.j);
    ok('trnClosed', !lineTraineesNow('Variovac 3').length, lineTrainOf(T));
    // 2) a run that set up, ran 20 min, then cancelled
    H.at('10:00'); openDowntimeSetup('Variovac 1'); liveDowntimeSetup.status='CHANGEOVER'; liveDowntimeSetup.changeReason='Machine Setup'; liveDowntimeSetup.crewEdit=true; H.pick('dt',['Mandy','Stanley']); await confirmDowntime(); await H.sync();
    H.at('10:15'); startLiveRunSetup('Variovac 1'); liveSetup.names=['Mandy','Stanley']; liveSetup.employees=2; await confirmStartRun(); await H.sync();
    H.at('10:35'); await cancelLiveRun('Variovac 1'); await H.sync();
    o.v1 = Store.records.filter(r=>r.date===T && r.machine==='Variovac 1').map(r=>[r.status,r.startTime,r.endTime,r.reason]);
    ok('v1setup', o.v1.some(r=>r[0]==='CHANGEOVER' && r[1]==='10:00' && r[2]==='10:15'), o.v1);
    ok('v1cancel', o.v1.some(r=>r[0]==='NO_WORK' && r[1]==='10:15' && r[2]==='10:35' && r[3]==='Run cancelled'), o.v1);
    ok('v1noRun', !o.v1.some(r=>r[0]==='RUNNING'), o.v1);
    H.at('10:40'); o.m = seg('Mandy'); ok('mandyKept', o.m.some(x=>x[0]<=600 && x[1]>=635 || (x[0]===600)) && !o.m.some(x=>x[0]>=600 && x[1]<=635 && /Not recorded/.test(x[2])), o.m);
    // 3) Add a missed move: Winston was never tapped 8:00–9:00 → Manual Pack, trainee
    Router.go('crew'); crewSec='history'; render(); ok('btn', /Add a missed move/i.test(document.body.innerText));
    missMove = {n:'Winston', w:'Variovac 2', a:'08:00', b:'09:00', trn:true}; render(); await saveMissMove(); await H.sync();
    o.w = seg('Winston'); ok('missAdded', o.w.some(x=>x[0]===480 && x[1]===540 && /V2/.test(x[2]) && /trainee/.test(x[3])), o.w);
    ok('missAfter', !o.w.some(x=>x[0]>=540 && /V2/.test(x[2])), o.w);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
