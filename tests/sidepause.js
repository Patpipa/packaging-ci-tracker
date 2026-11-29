// v205.102: side-machine pauses with an internal reason are copied into the Internal Delay report; upstream reasons stay out; Variovac numbers unchanged.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[]; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); };
    await confirmTodaysCrew(false); H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']); H.at('09:00'); await H.down('Variovac 1','WAITING','Machine Breakdown'); H.at('09:30'); await H.resume('Variovac 1'); H.at('10:00'); await H.fin('Variovac 1',500,10);
    const before = computeInternalDelay(T,T);
    const d = ensureDayLog(T); d.side = [
      {id:'s1', machine:'Vacuum Sealer', start:'10:00', end:'11:00', pack:1, names:['Winston'], waits:[{start:'10:10', end:'10:30', reason:'Machine breakdown'}, {start:'10:40', end:'10:50', reason:'Waiting for product'}]},
      // one pause split over a crew change → counted once (11:20–11:40 = 20m)
      {id:'s2', machine:'Fajita', start:'11:00', end:'11:30', pack:1, names:['Sandeep'], waits:[{start:'11:20', end:'11:30', reason:'Employee shortage'}]},
      {id:'s3', machine:'Fajita', start:'11:30', end:'12:00', pack:2, names:['Sandeep','Jeevan'], waits:[{start:'11:30', end:'11:40', reason:'Employee shortage'}]},
      {id:'s4', machine:'Slicer', start:'12:00', end:'13:00', pack:1, names:['Mohamad'], waits:[{start:'12:00', end:'12:15', reason:'Blade change'}, {start:'12:30', end:'12:45', reason:'Meat still frozen'}, {start:'12:50', end:'12:55', reason:'PRISTINE CONDITION TRAINING'}]} ];
    const x = computeInternalDelay(T,T);
    ok('linesSame', x.intWait===before.intWait && x.co===before.co && x.up===before.up, [x.intWait, x.co, x.up]);
    ok('sideInternal', x.side===20+20+15, x.side);            // breakdown 20 + shortage 20 (once) + blade 15 · training 5 is planned (v205.103) → out
    ok('sideUpstream', x.sideUp===10+15, x.sideUp);             // waiting for product 10 + meat still frozen 15
    ok('total', x.total===before.total+55, [x.total, before.total]);
    ok('allStops', x.allStops===before.allStops+80, [x.allStops, before.allStops]);
    const am = k=>((x.areas[k]||{}).min||0) - ((before.areas[k]||{}).min||0); ok('areas', am('Machine / Equipment')===20 && am('Labour / Operational')===20 && am('Changeovers')===15, x.areas);
    ok('byMachine', x.mach['Fajita'].wait===20 && x.mach['Slicer'].co===15 && !x.mach['Slicer'].wait && x.mach['Vacuum Sealer'].wait===20, x.mach);
    const mb = k=>((k.reasons.find(g=>g.reason.toLowerCase()==='machine breakdown')||{}).min||0); ok('mergedReason', mb(x)-mb(before)===20, x.reasons);
    const t = H.txt(internalReportHTML(T,T,true)); ok('report', /Side machines/i.test(t) && /Vacuum Sealer/.test(t) && /side machine pauses 1h 20m \(55m internal/.test(t) && !/Mandy|Harpreet|Sandeep|Jeevan|Mohamad|Winston/.test(t), t.slice(0,600));
    ok('class', sidePauseClass('No electric outlet/slicer running')[0]==='internal' && sidePauseClass('Waiting for strogi meat')[0]==='upstream' && sidePauseClass('')[0]==='upstream' && sidePauseClass('Ailen on Break')[1]==='Labour / Operational' && sidePauseClass('PRISTINE CONDITION TRAINING')[0]==='planned' && !/PRISTINE/.test(t));
    return {bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
