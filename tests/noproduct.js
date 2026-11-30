// v205.106: a run finished "not measured" with no product — Boxes page says so, lets you pick the product for that run; an orphan no-code line can be removed.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext({viewport:{width:430,height:900}})).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ let o_dbg1; const H = await window.__P(); const T=H.T, bad=[]; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    Store.productLibrary = [{id:'401542',name:'BACON SLAB SMKD RBX',category:'',targetPLH:null,box:'s3-plain'}]; await Store.saveProductLibrary();
    await confirmTodaysCrew(false); H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']);
    H.at('09:30'); Router.go('live'); openFinishSetup('Variovac 1'); render(); o_dbg1 = [Store.liveRuns['Variovac 1'].product, document.body.innerText.slice(document.body.innerText.indexOf('Finish Run'), document.body.innerText.indexOf('Finish Run')+200)]; ok('finishHint', /No product picked — tap to pick/i.test(document.body.innerText) && /Pick it even when not measured/i.test(document.body.innerText));
    liveFinishSetup.notMeasured = true; await confirmFinishProduct(); await H.sync();
    openBoxes(); render(); ok('lineTitle', /No product picked/.test(document.body.innerText) && /V1 8:00 AM–9:30 AM — tap to pick/.test(document.body.innerText) && !/^~$/m.test(document.body.innerText));
    const L0 = boxAuto(T).lines; ok('oneLine', L0.length===1 && !L0[0].code, L0);
    boxOpen(L0[0].key); ok('pickBtn', /Pick the product for V1 8:00 AM–9:30 AM/i.test(document.body.innerText));
    const rid = L0[0].runs[0].rec.id; openProductPicker('boxRun', rid); await applyPickedProduct('401542 BACON SLAB SMKD RBX', '401542');
    const L1 = boxAuto(T).lines; ok('nowCode', L1.length===1 && L1[0].code==='401542' && L1[0].box==='s3-plain', L1.map(l=>l.code));
    const rec = Store.records.find(r=>r.id===rid); ok('recSaved', rec.product==='401542 BACON SLAB SMKD RBX' && rec.plh.productId==='401542' && rec.plh.notMeasured===true);
    // an orphan "~" line typed earlier → can be removed
    const C = boxCodesOf(T); C['~'] = {qty:1, checked:true}; await Store.saveDayLog(); openBoxes(); render(); const L2 = boxAuto(T).lines.find(l=>l.key==='~'); ok('orphanShown', L2 && L2.orphan && L2.orphanQty===1 && L2.qty===0); // v205.107: its run now has a product → not counted twice
    boxOpen('~'); ok('orphanRemoveBtn', /Remove — the run is counted under its new product/i.test(document.body.innerText), [boxEdit.open, document.body.innerText.slice(0, 400), Router.current||location.hash]); await boxRemoveLine('~'); ok('orphanGone', !boxAuto(T).lines.some(l=>l.key==='~'));
    return {bad, o_dbg1}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
