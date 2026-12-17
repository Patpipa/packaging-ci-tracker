// v205.118: History pages 50 at a time; filters search everything; side history per shown day; paid-break rule still applied after edits.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); };
    for(let i=0;i<130;i++){ const d = new Date(Date.parse(T+'T12:00:00') - (i%20+1)*864e5).toISOString().slice(0,10); Store.records.push({id:'h'+i, date:d, machine:'Variovac 2', status:'WAITING', startTime:'09:00', endTime:'09:10', durationMin:10, reason:'Waiting for product', createdAt: 1000+i}); }
    Store.records.push({id:'old', date:'2026-01-05', machine:'Variovac 3', status:'WAITING', startTime:'09:00', endTime:'09:10', durationMin:10, reason:'Old one', createdAt: 1});
    Router.go('history'); const cnt = ()=>document.querySelectorAll('#main .hist-item').length;
    o.first = cnt(); ok('page1', o.first===50, o.first); ok('moreBtn', /Show 50 more/i.test(document.body.innerText));
    histShow += HIST_PAGE; render(); o.second = cnt(); ok('page2', o.second===100, o.second);
    histFilters.machine = 'Variovac 3'; render(); o.f = cnt(); ok('filterAll', /Old one/.test(document.body.innerText), o.f);
    histFilters.machine = ''; render(); ok('reset', cnt()===50, cnt());
    // paid break rule after an edit still applies
    H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']); H.at('10:00'); await H.fin('Variovac 1', 500, 20);
    const r = Store.records.filter(x=>x.date===T && x.machine==='Variovac 1' && x.status==='RUNNING').pop(); render(); o.g1 = r.plh.grossLaborHours;
    r.plh.segments[0].employees = 3; render(); o.g2 = r.plh.grossLaborHours; ok('ruleReapplied', o.g2 > o.g1, [o.g1, o.g2]);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
