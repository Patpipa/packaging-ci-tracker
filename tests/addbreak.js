// v205.139: + Add a missed break (10:00–10:30 never tapped) — live run, finished run, side machine, runner; Crew Hours shows the break.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false);
    H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']); await H.start('Variovac 2',['Stanley','Winston']);
    openSideSetup('Fajita'); sideSetup.names=['Sandeep']; syncPickCounts('side', sideSetup); sideSetup.product='x'; await confirmSide();
    placeSetup={name:'Mohamad', w:'Runner / Floater', at:'08:00'}; await savePlace(); placeSetup=null;
    H.at('09:55'); await H.down('Variovac 2','WAITING','Waiting for product'); H.at('10:28'); await H.resume('Variovac 2'); H.at('11:00'); await H.fin('Variovac 2', 800, 30);
    H.at('13:23'); openBreakEdit(); render(); ok('ui', /Add a missed break/i.test(document.body.innerText));
    brkEdit.ns='10:00'; brkEdit.ne='10:30'; await addMissedBreak(); await H.sync();
    ok('crewBrk', crewBreaksOf(T).some(b=>b.start==='10:00' && b.end==='10:30'));
    const l1 = Store.liveRuns['Variovac 1']; o.l1 = JSON.stringify({s:l1.segments.map(x=>[x.start,x.end]), d:l1.downtimeSegments.map(x=>[x.start,x.end,x.status])});
    ok('live', l1.segments.some(x=>x.end==='10:00') && l1.segments.some(x=>x.start==='10:30' && !x.end) && l1.downtimeSegments.some(x=>x.status==='BREAK' && x.start==='10:00' && x.end==='10:30'), o.l1);
    const r2 = Store.records.find(r=>r.date===T && r.machine==='Variovac 2' && r.status==='RUNNING'); o.r2 = JSON.stringify(r2.plh.downtimeSegments);
    ok('rec', (r2.plh.downtimeSegments||[]).some(x=>x.status==='BREAK' && x.start==='10:00'), o.r2);
    const sd = dayLogFor(T).side.filter(x=>x.machine==='Fajita'); o.sd = JSON.stringify(sd.map(x=>[x.start,x.end,!!x.breakPaused]));
    ok('side', sd.some(x=>x.end==='10:00' && x.breakPaused) && sd.some(x=>x.start==='10:30'), o.sd);
    const seg = n=>personDay(T).people.find(q=>q.name===n).segs.map(x=>[x.a,x.b,x.k]);
    o.mandy = seg('Mandy'); o.moh = seg('Mohamad'); o.san = seg('Sandeep');
    ok('mandyBrk', o.mandy.some(x=>x[0]===600 && x[1]===630 && /break/i.test(x[2])), o.mandy);
    ok('mohBrk', o.moh.some(x=>x[0]===600 && x[1]===630 && /break/i.test(x[2])), o.moh);
    ok('sanBrk', o.san.some(x=>x[0]===600 && x[1]===630 && /break/i.test(x[2])), o.san);
    Router.go('crew'); crewSec='history'; render(); o.ch = document.getElementById('main').innerText; ok('crewHist', /10:00[^\n]*\n?[^\n]*Break until 10:30/i.test(o.ch) && /☕ Breaks[\s\S]*10:00/.test(o.ch), o.ch.slice(0,600));
    o.v2stops = Store.records.filter(r=>r.date===T && r.machine==='Variovac 2' && r.status!=='RUNNING').map(r=>[r.status,r.startTime,r.endTime]);
    ok('waitTrimmed', o.v2stops.some(x=>x[0]==='WAITING' && x[1]==='09:55' && x[2]==='10:00') && !o.v2stops.some(x=>x[0]==='WAITING' && x[2]==='10:28'), o.v2stops);
    o.brkRec = Store.records.filter(r=>r.date===T && r.status==='BREAK').map(r=>[r.machine,r.startTime,r.endTime]);
    ok('brkRecord', o.brkRec.some(x=>x[0]==='Variovac 2' && x[1]==='10:00' && x[2]==='10:30') && o.brkRec.length===1, o.brkRec);
    // an earlier added break without its record (v205.139) gets filled in when History opens
    Store.records = Store.records.filter(r=>r.status!=='BREAK'); await Store.saveRecords(); _fixedBrk = false; Router.go('history'); await new Promise(r=>setTimeout(r,400));
    ok('fillIn', Store.records.some(r=>r.date===T && r.status==='BREAK' && r.machine==='Variovac 2'));
    // V1 still running: its break record comes when it finishes
    H.at('14:00'); await H.fin('Variovac 1', 900, 40); ok('v1Rec', Store.records.some(r=>r.date===T && r.status==='BREAK' && r.machine==='Variovac 1' && r.startTime==='10:00'));
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
