// v205.122: Command Center — no Live tab, machine rows open the machine screen, Planned stop all / Ran out of a box from Command.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false);
    ok('noLiveTab', !document.querySelector('.tab[data-tab="live"]')); ok('cmdTab', /Command/i.test(document.querySelector('.tab[data-tab="crew"]').innerText));
    H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']);
    Router.go('crew'); crewSec='list'; render(); const t = document.getElementById('main').innerText;
    ok('rows', /MACHINES/i.test(t) && /Marel/.test(t) && /Fajita/.test(t)); ok('bigBtns', /Start line/i.test(t) && /Planned stop all/i.test(t) && /Ran out of a box/i.test(t));
    goToLiveMachine('Variovac 1'); await new Promise(r=>setTimeout(r,50)); ok('live', Router.current==='live' && /Command Center/i.test(document.getElementById('main').innerText));
    ok('tabHi', document.querySelector('.tab.active') && document.querySelector('.tab.active').dataset.tab==='crew', document.querySelector('.tab.active') && document.querySelector('.tab.active').dataset.tab);
    Router.go('crew'); crewSec='list'; render(); [...document.querySelectorAll('button')].find(x=>/Planned stop all/i.test(x.innerText)).click(); await new Promise(r=>setTimeout(r,50));
    ok('allLine', Router.current==='live' && !!allLineSetup);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
