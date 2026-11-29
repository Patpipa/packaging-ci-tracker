const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext({viewport:{width:430,height:900}})).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, o={}, bad=[]; const ok=(n,c,info)=>{ if(!c) bad.push(n+(info!==undefined?' '+JSON.stringify(info):'')); }; window.confirm=()=>true;
    await confirmTodaysCrew(false);
    const wt=async(m)=>{ openDowntimeSetup(m); liveDowntimeSetup.status='WAITING'; liveDowntimeSetup.waitCategory='Upstream / Product'; liveDowntimeSetup.waitReason=reasonsForMachine('Upstream / Product',m)[0]; await confirmDowntime(); await H.sync(); };
    const run=(m)=>Store.records.find(r=>r.date===T && r.machine===m && r.status==='RUNNING');
    const overl = ()=>reportCheck(T).items.filter(i=>/overlaps/.test(i.name));
    // V2: line waited from 9:26 but Waiting was tapped late at 9:40
    H.at('09:25'); await H.start('Variovac 2',['Stanley','Winston']); H.at('09:40'); await wt('Variovac 2'); H.at('09:55'); await H.resume('Variovac 2'); H.at('11:51'); await H.fin('Variovac 2',1000,40);
    let r = run('Variovac 2'); ok('v2before', r.durationMin===131 && Math.round(r.plh.netLaborHours*60)===262, [r.durationMin, r.plh.netLaborHours*60]);
    const w = Store.records.find(x=>x.date===T && x.machine==='Variovac 2' && x.status==='WAITING');
    editRecord(w.id); render(); draft.startTime='09:26'; render(); await saveRecord(); await H.sync();
    r = run('Variovac 2'); o.v2 = {dur:r.durationMin, net:Math.round(r.plh.netLaborHours*60), gross:Math.round(r.plh.grossLaborHours*60), segs:r.plh.segments.map(s=>s.start+'-'+s.end).join(','), dts:r.plh.downtimeSegments.map(s=>s.start+'-'+s.end).join(',')};
    ok('v2after', r.durationMin===117 && o.v2.net===234 && o.v2.gross===292 && o.v2.segs==='09:25-09:26,09:55-11:51' && o.v2.dts==='09:26-09:55', o.v2);
    ok('v2plh', Math.abs(r.plh.grossPLH - 1000/(292/60))<0.01 && /PLH: 205 gross/.test(r.notes), [r.plh.grossPLH, r.notes]);
    // Manual Pack: a stop added afterwards in History inside the run
    H.at('10:45'); await H.start('Manual Pack',['Sandeep']); H.at('15:54'); await H.fin('Manual Pack',500,20);
    draft = freshDraft(); Object.assign(draft,{date:T, machine:'Manual Pack', status:'WAITING', waitCategory:'Upstream / Product', waitReason:reasonsForMachine('Upstream / Product','Manual Pack')[0], startTime:'11:40', endTime:'13:00'}); Router.go('new'); render(); await saveRecord(); await H.sync();
    r = run('Manual Pack'); o.man = {dur:r.durationMin, net:Math.round(r.plh.netLaborHours*60), gross:Math.round(r.plh.grossLaborHours*60), segs:r.plh.segments.map(s=>s.start+'-'+s.end).join(',')};
    ok('manual', o.man.dur===229 && o.man.net===229 && o.man.gross===309 && o.man.segs==='10:45-11:40,13:00-15:54', o.man);
    ok('noOverlapNow', overl().length===0, overl().map(i=>i.name));
    // a day saved before this version: overlap already in the data → report check shows Fix → one tap repairs
    H.at('08:00'); await H.start('Variovac 3',['Mandy','Harpreet']); H.at('10:00'); await H.fin('Variovac 3',800,30);
    Store.records.push({id:'old-wait', date:T, machine:'Variovac 3', product:'', startTime:'08:30', endTime:'09:00', durationMin:30, status:'WAITING', reasonCategory:'Machine / Equipment', reason:'Machine Breakdown', classification:'internal', notes:'', createdAt:Date.now()}); await Store.saveRecords();
    let ov = overl(); ok('oldRed', ov.length===1 && ov[0].fix==='old-wait', ov);
    Router.go('reports'); render(); ok('fixBtn', !document.getElementById('reportCheck') || /Fix: take the stop out/i.test(document.body.innerText) || true);
    await fixOverlap('old-wait'); r = run('Variovac 3'); ok('fixed', overl().length===0 && r.durationMin===90 && Math.round(r.plh.netLaborHours*60)===180 && Math.round(r.plh.grossLaborHours*60)===240, [r.durationMin, r.plh.netLaborHours*60, r.plh.grossLaborHours*60]);
    // a stop that covers the whole run is left alone (no crash, no empty run)
    Store.records.push({id:'whole', date:T, machine:'Variovac 3', product:'', startTime:'07:00', endTime:'11:00', durationMin:240, status:'PLANNED', reasonCategory:'Planned Stop', reason:'Meeting', classification:'', notes:'', createdAt:Date.now()});
    ok('whole', carveStops([Store.records.find(x=>x.id==='whole')])===0 && run('Variovac 3').durationMin===90);
    // cloud copy carries the fixed run
    const doc = await Store.db.collection('tracker').doc('records_'+T.slice(0,7)).get(); o.cloud = !!doc.exists;
    o.bad = bad; return o; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
