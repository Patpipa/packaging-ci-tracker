// v205.137: ⇥ Next product from a Command tile — saves the run, starts the next with the same crew, picker open, product set.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    Store.productLibrary.push({id:'650062', name:'STEAK STRIP 12oz', category:''}); await Store.saveProductLibrary();
    H.at('07:55'); await confirmTodaysCrew(false); H.at('08:00'); startLiveRunSetup('Variovac 1'); liveSetup.names=['Mandy','Harpreet']; liveSetup.employees=2; liveSetup.product='601777 BEEF FAJITA STRIP 5lbs.'; await confirmStartRun();
    H.at('08:42'); Router.go('crew'); crewSec='list'; render();
    const btn = [...document.querySelectorAll('#main button')].find(x=>/Next product/i.test(x.innerText)); ok('btn', !!btn);
    if(btn){ btn.click(); await new Promise(r=>setTimeout(r,300)); }
    ok('route', Router.current==='crew'); ok('picker', !!liveProductPicker && liveProductPicker.machine==='Variovac 1');
    if(undoSnap) undoSnap.at = Date.now()-5000; const it = Store.productLibrary.find(x=>x.id==='650062'); pickProductItem(it); await new Promise(r=>setTimeout(r,200)); await H.sync();
    const l = Store.liveRuns['Variovac 1']; o.prod = l && l.product; o.names = l && liveNames(l);
    ok('newRun', l && l.status==='RUNNING' && /650062/.test(l.product||''), o.prod); ok('crew', o.names && o.names.length===2, o.names);
    const rec = Store.records.filter(r=>r.date===T && r.machine==='Variovac 1' && r.status==='RUNNING'); o.rec = rec.map(r=>[r.product, r.startTime, r.endTime]);
    ok('saved', rec.some(r=>/601777/.test(r.product) && r.endTime==='08:42'), o.rec);
    // ↩ Undo (after the job pick a few seconds later) puts 601777 back to running, removes the saved record
    ok('undoAvail', !!undoSnap, undoSnap && undoSnap.label);
    if(undoSnap){ await undoLast(); await H.sync(); }
    const l2 = Store.liveRuns['Variovac 1']; o.after = l2 && [l2.product, l2.status, liveNames(l2)];
    ok('undone', l2 && /601777/.test(l2.product) && l2.status==='RUNNING' && liveNames(l2).length===2, o.after);
    ok('recGone', !Store.records.some(r=>r.date===T && r.machine==='Variovac 1' && r.status==='RUNNING' && /601777/.test(r.product)), Store.records.filter(r=>r.date===T).map(r=>[r.product,r.status]));
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
