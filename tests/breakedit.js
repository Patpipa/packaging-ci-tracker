// v205.108: Edit break times — break 10:00 ended late (tapped 10:42, really 10:30). Fix it afterwards: crew break, finished run, live run, labour, PLH.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext({viewport:{width:430,height:900}})).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    await confirmTodaysCrew(false);
    H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']); await H.start('Variovac 2',['Stanley','Winston']);
    H.at('10:00'); await startBreakAll(); H.at('10:42'); await endBreakAll(); await H.sync();
    H.at('11:30'); await H.fin('Variovac 1', 900, 30);
    const run = m=>Store.records.find(x=>x.date===T && x.machine===m && x.status==='RUNNING');
    const brkMin = n=>{ const p = personDay(T).people.find(q=>q.name===n); return Object.entries(p.tot).filter(([k])=>/break/i.test(k)).reduce((t,[,v])=>t+v,0); };
    let r = run('Variovac 1'); o.before = {run:r.durationMin, net:Math.round(r.plh.netLaborHours*60), gross:Math.round(r.plh.grossLaborHours*60), mandyBreak: brkMin('Mandy'), stanleyBreak: brkMin('Stanley')};
    ok('before', r.durationMin===168 && o.before.net===336 && o.before.gross===396 && o.before.mandyBreak===42, o.before);
    // the page
    H.at('13:00'); Router.go('crew'); crewSec='history'; render(); ok('crewHistoryCard', /Edit break times/i.test(document.body.innerText) && /10:00 AM–10:42 AM/.test(document.body.innerText));
    openBreakEdit(); render(); const B = crewBreaksOf(T)[0]; ok('listed', /10:00 AM – 10:42 AM/.test(document.body.innerText) && /V1, V2/.test(document.body.innerText));
    brkEdit.id = B.id; brkEdit.s = '10:00'; brkEdit.e = '10:30'; render(); ok('form', /Save break times/i.test(document.body.innerText));
    await saveBreakEdit(); await H.sync();
    r = run('Variovac 1'); o.after = {run:r.durationMin, net:Math.round(r.plh.netLaborHours*60), gross:Math.round(r.plh.grossLaborHours*60), segs:r.plh.segments.map(x=>x.start+'-'+x.end).join(','), mandyBreak: brkMin('Mandy'), stanleyBreak: brkMin('Stanley'), crew: crewBreaksOf(T)[0].start+'-'+crewBreaksOf(T)[0].end,
      brkRec: Store.records.filter(x=>x.date===T && x.status==='BREAK').map(x=>x.machine+' '+x.startTime+'-'+x.endTime).join(','), v2live: Store.liveRuns['Variovac 2'].segments.map(x=>x.start+'-'+(x.end||'')).join(','), v2dts: Store.liveRuns['Variovac 2'].downtimeSegments.map(x=>x.status+' '+x.start+'-'+x.end).join(',')};
    ok('after', r.durationMin===180 && o.after.net===360 && o.after.gross===420 && o.after.segs==='08:00-10:00,10:30-11:30', o.after);
    ok('crewHours', o.after.mandyBreak===30 && o.after.stanleyBreak===30 && o.after.crew==='10:00-10:30', o.after);
    ok('live', o.after.v2live==='08:00-10:00,10:30-' && /BREAK 10:00-10:30/.test(o.after.v2dts), o.after);
    H.at('12:00'); await H.fin('Variovac 2', 800, 25); const r2 = run('Variovac 2'); ok('v2finish', r2.durationMin===210 && Math.round(r2.plh.grossLaborHours*60)===480, [r2.durationMin, r2.plh.grossLaborHours*60]);
    ok('checkGreen', !reportCheck(T).items.some(i=>i.lvl==='red'), reportCheck(T).items.filter(i=>i.lvl==='red').map(i=>i.name));
    // refuses a move that would run past the next piece
    brkEdit.id = B.id; brkEdit.s = '10:00'; brkEdit.e = '11:45'; const p = editBreakPlan(T, B.id, '10:00', '11:45'); ok('refuse', !!p.err && /Can't move the break that far/.test(p.err), p);
    ok('noChange', crewBreaksOf(T)[0].end==='10:30');
    // cloud copy
    const doc = await Store.db.collection('tracker').doc('day_'+T).get(); const dd = doc.exists ? (doc.data().data ? JSON.parse(doc.data().data) : doc.data()) : null; ok('cloud', dd && dd.crewBreaks[0].end==='10:30');
    o.bad = bad; return o; });
  // case 2: break STARTED late (tapped 10:12, really 10:00), ended on time 10:30 — V1 still running
  const p2 = await (await b.newContext()).newPage(); p2.on('pageerror', e=>errs.push(e.message)); p2.on('dialog', d=>d.accept());
  await p2.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await p2.goto('file://'+process.argv[2]); await p2.waitForTimeout(1200); await p2.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R2 = await p2.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[]; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    await confirmTodaysCrew(false); H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']);
    H.at('10:12'); await startBreakAll(); H.at('10:30'); await endBreakAll(); await H.sync();
    const B = crewBreaksOf(T)[0]; openBreakEdit(); brkEdit.id=B.id; brkEdit.s='10:00'; brkEdit.e='10:30'; await saveBreakEdit(); await H.sync();
    H.at('11:00'); await H.fin('Variovac 1', 600, 20); const r = Store.records.find(x=>x.date===T && x.machine==='Variovac 1' && x.status==='RUNNING');
    const segs = r.plh.segments.map(x=>x.start+'-'+x.end).join(','); ok('startFixed', segs==='08:00-10:00,10:30-11:00' && r.durationMin===150 && Math.round(r.plh.grossLaborHours*60)===360, [segs, r.durationMin, r.plh.grossLaborHours*60]);
    const p = personDay(T).people.find(q=>q.name==='Mandy'); const bm = Object.entries(p.tot).filter(([k])=>/break/i.test(k)).reduce((t,[,v])=>t+v,0); ok('crew30', bm===30, bm);
    return {bad}; });
  R.bad = R.bad.concat(R2.bad.map(x=>'case2 '+x));
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
