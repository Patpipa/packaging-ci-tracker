// v205.134: Command box during an all-crew planned stop / break shows the stop, not "idle".
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false);
    H.at('08:00'); openAllLineSetup(); allLineSetup.reason='Scheduled Stretching'; await startAllLineStop(); await H.sync();
    H.at('08:06'); Router.go('crew'); crewSec='list'; render(); const t = document.getElementById('main').innerText; o.t = t.slice(0,300);
    ok('stop', /Scheduled Stretching/i.test(t) && /everyone in today/i.test(t), o.t); ok('notIdle', !/idle/i.test(t.split('MACHINES')[0]) && !/not on a station/i.test(t), o.t);
    await endCrewPlanned(); if(openAllLineStops().length) await resumeAllLineStop(openAllLineStops()[0].id); H.at('08:10'); render();
    ok('after', /not on a station/i.test(document.getElementById('main').innerText));
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
