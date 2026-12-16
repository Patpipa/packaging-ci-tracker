// v205.112: Variovac trainees + trainee tag in Crew Hours (lines and side machines).
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false);
    // V1 starts 8:00 with Mandy + Stanley, Stanley tapped as trainee
    H.at('08:00'); startLiveRunSetup('Variovac 1'); H.pick('line',['Mandy','Stanley']); Router.go('live'); render();
    o.ui = /In training\? Tap the trainee/i.test(document.body.innerText); ok('uiStart', o.ui);
    toggleLineTrn('line','Stanley'); await confirmStartRun(); await H.sync();
    ok('open', lineTraineesNow('Variovac 1').join()==='Stanley', dayLogFor(T).lineTrain);
    // 9:00 training ends (same crew, untick)
    H.at('09:00'); liveStaffSetup = {machine:'Variovac 1', employees:2, names: liveNames(Store.liveRuns['Variovac 1'])}; render();
    ok('prefill', lineTrnHTML('staff').includes('🎓 Stanley'));
    toggleLineTrn('staff','Stanley'); await confirmStaffChange(); await H.sync();
    ok('closed', !lineTraineesNow('Variovac 1').length && lineTrainOf(T)[0].end==='09:00', lineTrainOf(T));
    // side machine trainee: Harpreet + Winston on Slicer, Winston trainee
    H.at('09:30'); openSideSetup('Slicer'); sideSetup.names=['Harpreet','Winston']; sideSetup.trainNames=['Winston']; syncPickCounts('side', sideSetup); sideSetup.product = sideSetup.product||'x'; await confirmSide(); await H.sync();
    H.at('10:00'); 
    const seg = n=>personDay(T).people.find(q=>q.name===n).segs.filter(s=>s.det && /trainee/.test(s.det)).map(s=>[s.a,s.b,s.k]);
    o.stanley = seg('Stanley'); o.winston = seg('Winston'); o.mandy = seg('Mandy');
    ok('stanleyTag', o.stanley.length===1 && o.stanley[0][0]===480 && o.stanley[0][1]===540, o.stanley);
    ok('winstonTag', o.winston.length===1 && o.winston[0][0]===570, o.winston);
    ok('mandyNone', !o.mandy.length, o.mandy);
    const d = document.createElement('div'); d.innerHTML = crewReportHTML(T,T,true); o.sec = (d.innerText.match(/Training — [^\n]*/)||[''])[0];
    ok('section', /Training — 1h 30m/i.test(o.sec) && /Stanley → Variovac 1/.test(d.innerText) && /Winston → Slicer/.test(d.innerText), [o.sec]);
    // Stanley leaves and comes back to V1 → not tagged anymore (entry closed anyway); new trainee then finish closes
    H.at('10:10'); liveStaffSetup = {machine:'Variovac 1', employees:2, names:['Mandy','Stanley']}; liveStaffSetup.trainNames=['Stanley']; await confirmStaffChange(); await H.sync();
    ok('reopen', lineTraineesNow('Variovac 1').join()==='Stanley', lineTrainOf(T));
    H.at('10:40'); await H.fin('Variovac 1', 500, 20);
    ok('finishClose', !lineTraineesNow('Variovac 1').length, lineTrainOf(T));
    const r = Store.records.filter(x=>x.date===T && x.machine==='Variovac 1').pop(); o.labour = r && r.plh && r.plh.grossLaborHours;
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
