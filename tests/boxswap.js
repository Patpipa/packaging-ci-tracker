const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext({viewport:{width:430,height:900}, deviceScaleFactor:2})).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, o={}, bad=[]; const ok=(n,c,info)=>{ if(!c) bad.push(n+(info!==undefined?' '+JSON.stringify(info):'')); }; window.confirm=()=>true;
    Store.productLibrary = [{id:'603630',name:'Earls Sirloin',category:'',targetPLH:null,box:'s3-plain'},{id:'605201',name:'Stew Trim',category:'',targetPLH:null,box:'s3-plain'},{id:'604880',name:'Fireriver Ribeye',category:'',targetPLH:null,box:'s3-buckhead'},{id:'601111',name:'Plain Steak',category:'',targetPLH:null,box:'s3-plain'}]; await Store.saveProductLibrary();
    await confirmTodaysCrew(false);
    const st = async(m, names, id, name)=>{ await H.start(m, names); Store.liveRuns[m].product = id+' '+name; Store.liveRuns[m].productId = id; await Store.saveLiveRuns(); };
    H.at('12:00'); await st('Variovac 2',['Stanley','Winston'],'605201','Stew Trim');
    H.at('13:00'); await st('Variovac 1',['Mandy','Harpreet'],'603630','Earls Sirloin'); await st('Manual Pack',['Sandeep'],'605201','Stew Trim');
    // 1:30 — Plain #3 runs out; V1 has packed 20 so far, V2 / Manual skipped
    H.at('13:30'); openBoxes(); render(); Object.assign(boxEdit.swap,{out:'s3-plain', used:'s3-buckhead', reason:'__other', note:'order not in yet'}); render(); ok('otherBox', !!document.querySelector('input[placeholder="Type the reason"]'));
    ok('soFarList', /Running now in Steak #10 · Plain/i.test(document.body.innerText) && /V1 · 603630/.test(document.body.innerText) && /V2 · 605201/.test(document.body.innerText));
    boxEdit.swap.soFar['Variovac 1'] = '20'; await addBoxSwap();
    const sw = (dayLogFor(T).boxSwaps||[])[0]; ok('swapSaved', sw && sw.from==='13:30' && !sw.to && sw.split['Variovac 1|13:00'].soFar===20, sw);
    Object.assign(boxEdit.swap,{out:'s3-plain', used:'s3-buckhead', from:'14:00'}); await addBoxSwap(); ok('noDouble', dayLogFor(T).boxSwaps.length===1);
    // Finish card on Manual asks for the split; typed 6
    H.at('14:00'); Router.go('live'); openFinishSetup('Manual Pack'); render(); ok('finishAsk', /Ran out of Steak #10 · Plain at 1:30 PM during this run/i.test(document.body.innerText)); liveFinishSetup.weight='200'; liveFinishSetup.quantity='10'; liveFinishSetup.boxUsed='6'; await confirmFinishProduct(); await H.sync();
    await H.fin('Variovac 2', 600, 30);                       // 12:00–14:00, no number → 30 × 30/120 = 7.5 → 8 est.
    H.at('14:30'); await H.fin('Variovac 1', 1200, 60);      // 20 so far → 40 in Buckhead
    H.at('14:00'); await st('Variovac 3',['Sandeep','Mohamad'],'605201','Stew Trim'); H.at('15:00'); await H.fin('Variovac 3', 500, 25); // all inside → 25
    H.at('15:30'); openBoxes(); render(); document.getElementById('bis-'+sw.id).value='15:30'; await boxBackInStock(sw.id); ok('backInStock', dayLogFor(T).boxSwaps[0].to==='15:30');
    await st('Variovac 3',['Sandeep','Mohamad'],'603630','Earls Sirloin'); H.at('16:00'); await H.fin('Variovac 3', 200, 10); // after Back in stock → stays Plain
    let L = k=>boxAuto(T).lines.find(l=>l.code===k);
    o.a = {e:L('603630').swap, s:L('605201').swap}; ok('runs', L('603630').qty===70 && L('603630').swap.moved===40 && !L('603630').swap.est && L('605201').qty===65 && L('605201').swap.moved===39 && L('605201').swap.est, o.a);
    // summary: 603630 typed 72 (runs 70) → 72 × 40/70 = 41 est.; 601111 summary only → needs a split → 5
    openBoxes(); Object.assign(boxEdit.add,{code:'603630',qty:'72'}); boxAddCheck(); await boxAddDo('603630',72,'replace');
    ok('typedSplit', L('603630').swap.moved===41 && L('603630').swap.est, L('603630').swap);
    Object.assign(boxEdit.add,{code:'601111',qty:'12'}); boxAddCheck(); await boxAddDo('601111',12,'new'); ok('needs', L('601111').swap.needs && /tap to say how many went in Steak #10 · Buckhead/i.test(document.body.innerText));
    boxOpen('601111'); boxEdit.swapVal='5'; await boxSetSwapUsed('601111', 12); ok('split5', L('601111').swap.moved===5 && !L('601111').swap.needs);
    const x = boxDay(T); o.fin = x.fin; o.ip = x.auto.inPlace; ok('totals', x.fin['s3-plain']===64 && x.fin['s3-buckhead']===85 && x.total===149 && x.auto.inPlace['s3-buckhead']===85, [x.fin, x.total]);
    render(); ok('pageFlags', /→ 41 in Steak #10 · Buckhead \(ran out of Steak #10 · Plain\) · est\./.test(document.body.innerText) && /incl\. 85 used in place/.test(document.body.innerText) && /1:30 PM – 3:30 PM/.test(document.body.innerText));
    const txt = H.txt(boxReportHTML(T,T,true)); o.rep = txt.slice(txt.search(/Box swaps/i), txt.search(/Box swaps/i)+700);
    ok('report', /incl\. 85 used in place of another box/.test(txt) && /estimated/.test(txt) && /packed in a different box than usual/.test(txt) && /order not in yet/.test(txt) && !/Mandy|Harpreet|Stanley|Winston|Sandeep|Mohamad/.test(txt));
    // v205.100: reason from the list; cancel with ✕ leaves nothing behind
    openBoxes(); Object.assign(boxEdit.swap,{out:'r57-plain', used:'r57-buckhead', from:'15:40', reason:'Unloading boxes'}); render();
    ok('reasonList', [...document.querySelectorAll('select option')].some(o=>o.textContent==='Warehouse receiving boxes') && [...document.querySelectorAll('select option')].some(o=>o.textContent==='Other…'));
    await addBoxSwap(); const s2 = dayLogFor(T).boxSwaps.find(x=>x.out==='r57-plain'); ok('reasonSaved', s2 && s2.note==='Unloading boxes', s2);
    ok('reasonInReport', /Unloading boxes/.test(H.txt(boxReportHTML(T,T,true))));
    await removeBoxSwap(s2.id); ok('cancelled', !dayLogFor(T).boxSwaps.some(x=>x.out==='r57-plain') && !/Unloading boxes/.test(H.txt(boxReportHTML(T,T,true))) && boxDay(T).total===149);
    // PLH of the runs is untouched — full QTY stays on each run
    ok('plhQty', Store.records.find(r=>r.machine==='Variovac 1' && r.status==='RUNNING').plh.quantity===60);
    // library box never changes
    ok('lib', Store.productLibrary.find(p=>p.id==='603630').box==='s3-plain');
    // cloud
    const doc = await Store.db.collection('tracker').doc('day_'+T).get(); const dd = doc.exists ? (doc.data().data ? JSON.parse(doc.data().data) : doc.data()) : null; ok('cloud', dd && dd.boxSwaps[0].to==='15:30' && dd.boxSwaps[0].split['Manual Pack|13:00'].used===6 && dd.boxes.codes['601111'].swapUsed===5);
    o.bad = bad; return o; });
  await page.evaluate(()=>{ openBoxes(); window.scrollTo(0,0); }); await page.screenshot({path:path.join(require('os').tmpdir(),'boxswap.png'), fullPage:true});
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
