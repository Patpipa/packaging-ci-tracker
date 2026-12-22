// v205.143: audit fixes — leftover after-Finish panel doesn't move someone who started a new run; side labour skips break minutes; no-crew side warning; 0-minute markers not overlaps.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false); H.at('08:00'); await H.start('Manual Pack',['Sandeep']);
    H.at('12:41'); Router.go('live'); openFinishSetup('Manual Pack'); liveFinishSetup.weight='100'; liveFinishSetup.cases='5'; await confirmFinishProduct();
    const keep = JSON.parse(JSON.stringify(liveAfterFinish));
    H.at('12:49'); startLiveRunSetup('Manual Pack'); liveSetup.names=['Sandeep']; liveSetup.employees=1; await confirmStartRun(); await H.sync();
    ok('panelClosed', !liveAfterFinish);
    liveAfterFinish = keep; liveAfterFinish.dest='Runner / Floater'; await afterFinishSend(); await H.sync();
    ok('stayed', whereOf('Sandeep')==='Manual Pack' && liveNames(Store.liveRuns['Manual Pack']).includes('Sandeep'), whereOf('Sandeep'));
    // side machine with no crew → Watch + report check
    openSideSetup('Fajita'); sideSetup.names=['Mandy']; syncPickCounts('side', sideSetup); sideSetup.product='x'; await confirmSide(); await H.sync();
    H.at('13:00'); { const sd = dayLogFor(T).side.find(x=>x.machine==='Fajita' && !x.end); sd.end='13:00'; dayLogFor(T).side.push({...sd, id: uid(), start:'13:00', end:null, names:[]}); await Store.saveDayLog(); } // like Dec 16: Fajita left running with nobody
    H.at('13:30'); Router.go('crew'); crewSec='list'; render(); const t = document.getElementById('main').innerText; o.t = t.slice(0,400);
    ok('watchNoCrew', /Fajita running with no crew/i.test(t), o.t);
    const rc = reportCheck(T); const items = rc.items || rc; ok('checkNoCrew', items.some(i=>/Fajita ran with no crew/.test(i.name||'')), items.map(i=>i.name));
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
