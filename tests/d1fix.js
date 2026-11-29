// v205.98 D1: a stop inside a run shortened / moved / deleted / lengthened in History — run gets the right running time back.
// V1 8:00–11:00, 2 crew, waiting 9:00–9:30. Expected (by hand): net/gross labour in minutes.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path'); const T0=__dirname+'/';
(async()=>{ const b = await chromium.launch(); const results = {};
 const fresh = async()=>{ const page = await (await b.newContext({viewport:{width:430,height:900}})).newPage(); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(T0+'fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1000); await page.addScriptTag({content: fs.readFileSync(T0+'prelude.js','utf8')}); return page; };
 const base = `const H = await window.__P(); const T=H.T; window.confirm=()=>true; await confirmTodaysCrew(false);
   const wt=async(m)=>{ openDowntimeSetup(m); liveDowntimeSetup.status='WAITING'; liveDowntimeSetup.waitCategory='Upstream / Product'; liveDowntimeSetup.waitReason=reasonsForMachine('Upstream / Product',m)[0]; await confirmDowntime(); await H.sync(); };
   const run=(m)=>Store.records.find(r=>r.date===T && r.machine===m && r.status==='RUNNING');
   H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']); H.at('09:00'); await wt('Variovac 1'); H.at('09:30'); await H.resume('Variovac 1'); H.at('11:00'); await H.fin('Variovac 1',1000,40);
   const w = Store.records.find(x=>x.date===T && x.machine==='Variovac 1' && x.status==='WAITING');
   const snap=()=>{ const r=run('Variovac 1'); return {segs:r.plh.segments.map(s=>s.start+'-'+s.end).join(','), runMin:r.durationMin, stops:Store.records.filter(x=>x.date===T&&x.machine==='Variovac 1'&&x.status!=='RUNNING').map(x=>x.startTime+'-'+x.endTime).join(','), net:Math.round(r.plh.netLaborHours*60), gross:Math.round(r.plh.grossLaborHours*60), red: reportCheck(T).items.filter(i=>i.lvl==='red').map(i=>i.name)}; };`;
 const cases = {
  A_baseline: `${base} return snap();`,
  B_stopShortened: `${base} editRecord(w.id); render(); draft.startTime='09:10'; render(); await saveRecord(); await H.sync(); return snap();`,
  C_stopMovedLater: `${base} editRecord(w.id); render(); draft.startTime='10:00'; draft.endTime='10:30'; render(); await saveRecord(); await H.sync(); return snap();`,
  D_stopDeleted: `${base} await deleteRecord(w.id); await H.sync(); return snap();`,
  E_stopLengthened: `${base} editRecord(w.id); render(); draft.startTime='08:50'; render(); await saveRecord(); await H.sync(); return snap();`,
 };
 for(const [k,code] of Object.entries(cases)){ const p = await fresh(); try{ results[k] = await p.evaluate(new Function('return (async()=>{'+code+'})()')); }catch(e){ results[k] = 'ERR '+e.message; } await p.close(); }
 const exp = {A_baseline:[150,300,360], B_stopShortened:[160,320,360], C_stopMovedLater:[150,300,360], D_stopDeleted:[180,360,360], E_stopLengthened:[140,280,360]};
 let ok = true; for(const [k,[m,n,g]] of Object.entries(exp)){ const r = results[k]; const good = r && r.runMin===m && r.net===n && r.gross===g && !r.red.length; console.log((good?'✓ ':'✗ ')+k, JSON.stringify(r)); ok = ok && good; }
 console.log(ok?'PASS':'FAIL'); await b.close(); })();
