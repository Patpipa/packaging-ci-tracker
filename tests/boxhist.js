// v205.107: History edits reach the Boxes page — confirmations follow the runs; real summary numbers stay; a code whose run moved to another product isn't counted twice.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext({viewport:{width:430,height:900}})).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[]; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    Store.productLibrary = [{id:'401542',name:'BACON SLAB',category:'',targetPLH:null,box:'s3-plain'},{id:'601283',name:'STRIPLOIN EC 8oz',category:'',targetPLH:null,box:'s3-buckhead'},{id:'605201',name:'STEW',category:'',targetPLH:null,box:'t3-plain'}]; await Store.saveProductLibrary();
    await confirmTodaysCrew(false);
    const run = async(m, id, name, q, a, z)=>{ H.at(a); await H.start(m,['Mandy','Harpreet']); Store.liveRuns[m].product=id+' '+name; Store.liveRuns[m].productId=id; H.at(z); await H.fin(m, 500, q); };
    await run('Variovac 1','401542','BACON SLAB',50,'08:00','09:00'); await run('Variovac 2','605201','STEW',20,'08:00','09:00');
    const rec = m=>Store.records.find(x=>x.date===T && x.machine===m && x.status==='RUNNING');
    const editQty = async(m,q)=>{ plhDataFormId = rec(m).id; Router.go('addPLHData'); render(); document.getElementById('plhWeightInput').value='500'; document.getElementById('plhQtyInput').value=String(q); await confirmAddPLHData(); await H.sync(); };
    const L = k=>boxAuto(T).lines.find(l=>l.key===k);
    openBoxes();
    // 1) tick by confirming the same number → follows a later History QTY edit
    boxOpen('401542'); boxEdit.val='50'; await boxUseNumber('401542'); ok('confirmIsTick', L('401542').checked && !L('401542').typed && L('401542').qty===50);
    await editQty('Variovac 1', 55); ok('follows', L('401542').qty===55 && !L('401542').checked && L('401542').runsChangedFrom===50, L('401542'));
    openBoxes(); render(); ok('flagShown', /Changed in History since you checked \(was 50\)/.test(document.body.innerText));
    await boxToggle('401542'); ok('reticked', L('401542').checked && L('401542').qty===55);
    // 2) a real summary number (different from the runs) stays when the run changes
    boxOpen('605201'); boxEdit.val='22'; await boxUseNumber('605201'); await editQty('Variovac 2', 30); ok('summaryStays', L('605201').qty===22 && L('605201').typed && L('605201').runsQty===30, L('605201'));
    // 3) product changed in History after the code was ticked → counted once, under the new product
    editRecord(rec('Variovac 1').id); render(); draft.product='601283 STRIPLOIN EC 8oz'; render(); await saveRecord(); await H.sync();
    let x = boxDay(T); ok('noDoubleTick', !L('401542') && L('601283').qty===55 && x.total===55+22, [boxAuto(T).lines.map(l=>l.key+':'+l.qty), x.total]);
    // 4) a number saved before this version (no 'runs at the time') whose run moved → shown, not counted; Keep / Remove
    const C = boxCodesOf(T); C['605201'] = {qty:30, checked:true}; await Store.saveDayLog();
    editRecord(rec('Variovac 2').id); render(); draft.product='401542 BACON SLAB'; render(); await saveRecord(); await H.sync();
    x = boxDay(T); ok('orphanNotCounted', L('605201').orphan && L('605201').qty===0 && L('401542').qty===30 && x.total===55+30, [boxAuto(T).lines.map(l=>l.key+':'+l.qty+(l.orphan?'(orphan)':'')), x.total]);
    openBoxes(); render(); ok('orphanMsg', /Its run was changed or removed in History/.test(document.body.innerText));
    await boxKeepOrphan('605201'); ok('kept', boxDay(T).total===55+30+30 && L('605201').added);
    await boxRemoveLine('605201'); ok('removed', !L('605201') && boxDay(T).total===85);
    // typing an orphaned code from the summary replaces it
    C['605201'] = {qty:7, checked:true}; await Store.saveDayLog(); openBoxes(); Object.assign(boxEdit.add,{code:'605201',qty:'9'}); boxAddCheck(); await new Promise(r=>setTimeout(r,50)); ok('orphanReplaced', L('605201') && L('605201').qty===9 && L('605201').added, L('605201'));
    return {bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
