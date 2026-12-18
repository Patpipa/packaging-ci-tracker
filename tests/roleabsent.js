// v205.129: Lead Hand / Yield Operator can be set absent / not in yet in Command → Setup.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false); Router.go('crew'); crewSec='setup'; render();
    crewEditRow='Yield Operator'; render(); o.sel = !!document.querySelector('#main select[onchange*="Yield Operator"]'); ok('selShown', o.sel);
    await crewStPick('Yield Operator','absent'); render();
    ok('absent', crewRowOf(T,'Yield Operator').st==='absent' && /absent today/i.test(document.getElementById('main').innerText));
    await crewStPick('Lead Hand','late'); ok('late', isLateNow('Lead Hand'));
    H.at('08:20'); await crewStPick('Lead Hand','here'); ok('arrive', !!arriveSetup); await saveArrive('__none'); ok('in', !isLateNow('Lead Hand'));
    await crewStPick('Yield Operator','here'); ok('back', crewRowOf(T,'Yield Operator').st==='here');
    H.at('10:00'); const d = document.createElement('div'); d.innerHTML = crewReportHTML(T,T,true); o.ok = d.innerText.length>100;
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
