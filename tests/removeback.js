// v205.126: removing a person's latest move must not come back on the next sync (Lead Hand: Went home 4:13, off 4:13, Went home 10:18).
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false); H.at('22:20');
    const setup = async()=>{ const d = ensureDayLog(T); d.where = d.where||{}; d.where['Lead Hand'] = [{at:'14:12',w:'Variovac 3'},{at:'14:36',w:''},{at:'16:13',w:'Not here · Went home'},{at:'16:13',w:''},{at:'22:18',w:'Not here · Went home'}]; d.place = d.place||{}; d.place['Lead Hand'] = {w:'Not here · Went home', at:'16:13'}; await Store.saveDayLog(); };
    await setup(); await removeCrewMove('Lead Hand', 4); H.at('22:21'); await H.sync(); render(); await H.sync();
    o.a = JSON.stringify(dayLogFor(T).where['Lead Hand']); ok('a', /"16:13","w":"Not here · Went home"\}\]$/.test(o.a), o.a);
    await setup(); await removeCrewMove('Lead Hand', 3); H.at('22:22'); await H.sync(); render(); await H.sync();
    o.b = JSON.stringify(dayLogFor(T).where['Lead Hand']); ok('b', /"16:13","w":"Not here · Went home"\}\]$/.test(o.b), o.b);
    // a mistaken Went home on someone (latest move) → removing it brings them back, and it stays removed
    const d = ensureDayLog(T); d.where['Stanley'] = [{at:'08:00',w:'Runner / Floater'},{at:'22:10',w:'Not here · Went home'}]; d.place['Stanley'] = {w:'Not here · Went home', at:'22:10'}; await Store.saveDayLog();
    await removeCrewMove('Stanley', 1); H.at('22:23'); await H.sync(); render(); await H.sync();
    o.c = JSON.stringify(dayLogFor(T).where['Stanley']); ok('c', !/Went home/.test(o.c) && whereOf('Stanley')==='Runner / Floater', [o.c, whereOf('Stanley')]);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
