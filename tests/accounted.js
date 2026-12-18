// v205.131: Command "not on a station" box — lists idle people, → short-line button puts them on that line; green when all placed.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false); H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']); await H.start('Variovac 2',['Winston']);
    for(const n of ['Stanley','Sandeep','Mohamad','Jeevan']){ placeSetup={name:n, w:'Runner / Floater', at:'08:00'}; await savePlace(); placeSetup=null; }
    placeSetup={name:'Jeevan', w:'__none', at:'08:10'}; await savePlace(); placeSetup=null;
    H.at('09:00'); Router.go('crew'); crewSec='list'; render(); const t1 = document.getElementById('main').innerText;
    ok('box', /not on a station · 1/i.test(t1) && /Jeevan/.test(t1), t1.slice(0,400));
    const btn = [...document.querySelectorAll('#main button')].find(x=>/→ V2/i.test(x.innerText)); ok('btn', !!btn);
    if(btn){ btn.click(); await new Promise(r=>setTimeout(r,300)); await H.sync(); }
    ok('onV2', lineNowInfo('Variovac 2').names.includes('Jeevan'), lineNowInfo('Variovac 2').names);
    render(); ok('green', /Everyone is on a station/i.test(document.getElementById('main').innerText));
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
