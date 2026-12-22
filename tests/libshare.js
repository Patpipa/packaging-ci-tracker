// v205.145: the product library is shared with SkidTrack. Saving keeps products added elsewhere; deletes and renames still stick.
const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{ const b = await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}); const page = await (await b.newContext({viewport:{width:430,height:900}})).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message));
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'', contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(require('path').join(__dirname,'prelude.js'),'utf8')});
  const o = await page.evaluate(async()=>{ await window.__P(); const r={}; const ids=()=>JSON.parse(window.__fbstore.productLibrary.data).map(x=>x.id).sort().join(',');
    Store.productLibrary=[{id:'100',name:'A'},{id:'200',name:'B'}]; await Store.saveProductLibrary(); r.start=ids();
    // SkidTrack (another app) adds 300 while this iPad's copy is stale (no listener update)
    const lib=JSON.parse(window.__fbstore.productLibrary.data); lib.push({id:'300',name:'From SkidTrack'}); window.__fbstore.productLibrary={data:JSON.stringify(lib)};
    // the CI Tracker adds 400 during a run → 300 must survive
    Store.productLibrary.push({id:'400',name:'D'}); await Store.saveProductLibrary(); r.keep=ids();
    // delete 200 here → stays deleted, 300 still there
    const i=Store.productLibrary.findIndex(x=>x.id==='200'); window.confirm=()=>true; await deleteLibraryProduct(i); r.del=ids();
    // rename 100 → 101 → old code does not come back
    editLibraryProduct(Store.productLibrary.findIndex(x=>x.id==='100')); liveProductPicker.newId='101'; await confirmAddProduct(); r.ren=ids();
    // a box change on this iPad keeps another app's new product too
    const l2=JSON.parse(window.__fbstore.productLibrary.data); l2.push({id:'500',name:'Second SkidTrack'}); window.__fbstore.productLibrary={data:JSON.stringify(l2)};
    await setProductBox('300','t3-plain'); r.box=ids(); r.boxSet=(JSON.parse(window.__fbstore.productLibrary.data).find(x=>x.id==='300')||{}).box;
    r.local=Store.productLibrary.map(x=>x.id).sort().join(','); return r; });
  let bad=0; const ok=(c,m)=>{ if(!c) bad++; console.log((c?'✓ ':'✗ FAIL ')+m); };
  ok(o.start==='100,200','start 100,200: '+o.start);
  ok(o.keep==='100,200,300,400','a product added by SkidTrack survives this iPad saving: '+o.keep);
  ok(o.del==='100,300,400','deleting a product here still deletes it: '+o.del);
  ok(o.ren==='101,300,400','renaming a code does not bring the old one back: '+o.ren);
  ok(o.box==='101,300,400,500' && o.boxSet==='t3-plain','setting a box keeps another app\'s product: '+o.box);
  ok(o.local==='101,300,400,500','this iPad now has the full list: '+o.local);
  console.log(errs.length?'page errors: '+errs.join(' | '):'no page errors'); await b.close(); process.exit(bad||errs.length?1:0); })();
