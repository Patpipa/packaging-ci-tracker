// v205.123: a mistaken move after going home — removing it (or the 'free' left behind) puts them back to Went home.
const { chromium } = require('playwright'); const fs=require('fs'); const TD=__dirname;
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(TD+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(TD+'/prelude.js','utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, o={}; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false); H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']);
    H.at('15:00'); placeSetup={name:'Harpreet', w:'Not here · Went home', at:'15:00'}; await savePlace(); placeSetup=null; await H.sync();
    H.at('16:30'); await H.fin('Variovac 1', 500, 20);
    H.at('21:55'); await H.start('Variovac 2',['Harpreet']); H.at('21:58'); await cancelLiveRun('Variovac 2'); await H.sync();
    o.log1 = JSON.stringify(dayLogFor(T).where.Harpreet); o.p1 = JSON.stringify((dayLogFor(T).place||{}).Harpreet);
    dayLogFor(T).where.Harpreet = [{at:'08:00',w:'Variovac 1'},{at:'15:00',w:'Not here · Went home'},{at:'21:55',w:''}]; delete (dayLogFor(T).place||{}).Harpreet; await Store.saveDayLog(); render(); Router.go('crew'); crewSec='history'; render(); o.btns = [...document.querySelectorAll('#main [onclick*=removeCrewMove]')].map(x=>x.getAttribute('onclick')).join(' | '); await removeCrewMove('Harpreet', 2); await H.sync();
    o.log2 = JSON.stringify(dayLogFor(T).where.Harpreet); o.where = whereOf('Harpreet'); o.p2 = JSON.stringify((dayLogFor(T).place||{}).Harpreet); o.st = JSON.stringify(crewStatusOf('Harpreet'));
    return o; });
  const pass = R.where==='Not here · Went home' && /removeCrewMove\('Harpreet', 2\)/.test(R.btns) && !errs.length; console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(pass?'PASS':'FAIL'); await b.close(); })();
