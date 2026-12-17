// v205.114: app-review clean-up — delete range from Settings, Downtime by Cause tabs, trimmed pickers.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message));
  page.on('dialog', d=> d.type()==='prompt' ? d.accept('DELETE') : d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; exportJSON = ()=>{};
    Store.records.push({id:'old1', date:'2026-11-01', machine:'Variovac 1', status:'RUNNING', startTime:'08:00', endTime:'09:00', durationMin:60}, {id:'old2', date:'2026-11-05', machine:'Variovac 1', status:'RUNNING', startTime:'08:00', endTime:'09:00', durationMin:60});
    await Store.saveRecords(); weeklyRange = {start:'2026-12-01', end:'2026-12-07', preset:''};
    delRangeOpen=true; Router.go('settings'); render(); document.getElementById('delStart').value='2026-11-01'; document.getElementById('delEnd').value='2026-11-02';
    await deleteRangeFromSettings();
    ok('deleted', !Store.records.some(r=>r.id==='old1') && Store.records.some(r=>r.id==='old2'), Store.records.map(r=>r.id));
    ok('rangeKept', weeklyRange.start==='2026-12-01');
    Router.go('reports'); render(); o.rep = document.body.innerText; ok('noStaffBtn', !/Staffing Report/i.test(o.rep)); ok('causeBtn', /Downtime by Cause/i.test(o.rep)); ok('noBreakBtn', !/Edit break times/i.test(o.rep));
    ok('noLateDest', !liveFreeDests().some(d=>d.key==='Not here · Late'));
    ok('noSetupPlace', !moveDests('').some(d=>/Setup \/ Opening|Cleaning \/ Sanitation/.test(d.key)));
    return {o:{}, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
