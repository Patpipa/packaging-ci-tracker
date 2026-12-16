// v205.113: trainee tapped on a Machine Setup stop before the run (idle line) and on a mid-run changeover.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false); Router.go('live');
    // 8:00 V2 idle: Machine Setup stop with Mandy + Sandeep, Sandeep trainee
    H.at('08:00'); openDowntimeSetup('Variovac 2'); const s = liveDowntimeSetup; s.status='CHANGEOVER'; s.changeReason='Machine Setup'; s.crewEdit = true; H.pick('dt',['Mandy','Sandeep']); render();
    o.ui = /In training\? Tap the trainee/i.test(document.body.innerText); ok('uiStop', o.ui);
    toggleLineTrn('dt','Sandeep'); await confirmDowntime(); await H.sync();
    ok('openStop', lineTraineesNow('Variovac 2').join()==='Sandeep', lineTrainOf(T));
    // 8:30 run starts — trainee carried (prefilled), then ends at 9:00
    H.at('08:30'); startLiveRunSetup('Variovac 2'); liveSetup.names=['Mandy','Sandeep']; liveSetup.employees=2; await confirmStartRun(); await H.sync();
    o.afterStart = JSON.stringify({st:Store.liveRuns['Variovac 2'].status, seg:Store.liveRuns['Variovac 2'].segments, dt:Store.liveRuns['Variovac 2'].downtimeSegments, ls:!!liveSetup}); ok('stillOpen', lineTraineesNow('Variovac 2').join()==='Sandeep', lineTrainOf(T));
    H.at('09:00'); liveStaffSetup = {machine:'Variovac 2', employees:2, names:['Mandy','Sandeep']}; lineTrnHTML('staff'); toggleLineTrn('staff','Sandeep'); await confirmStaffChange(); await H.sync();
    // 9:30 mid-run changeover, Sandeep trainee again
    H.at('09:30'); openDowntimeSetup('Variovac 2'); liveDowntimeSetup.status='CHANGEOVER'; liveDowntimeSetup.changeReason='Product Changeover'; lineTrnHTML('dt'); toggleLineTrn('dt','Sandeep'); await confirmDowntime(); await H.sync();
    H.at('09:50');
    const p = personDay(T).people.find(q=>q.name==='Sandeep'); o.segs = p.segs.map(x=>[x.a,x.b,x.k,x.det]);
    const tr = p.segs.filter(x=>/trainee/.test(x.det||'')).map(x=>[x.a,x.b]);
    ok('setupTagged', tr.some(x=>x[0]===480) && tr.some(x=>x[1]===540), tr);
    ok('ran', JSON.parse(o.afterStart).st==='RUNNING', o.afterStart); ok('gap', !tr.some(x=>x[0]<570 && x[1]>540), tr);
    ok('changeoverTagged', tr.some(x=>x[0]===570 && x[1]===590), tr);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
