const { chromium } = require('playwright'); const fs=require('fs');
const out=require('os').tmpdir()+'/skidtrack-test'; fs.mkdirSync(out,{recursive:true});
const fails=[]; const ok=(c,m)=>{ if(!c){ fails.push(m); console.log('✗',m);} else console.log('✓',m); };
(async()=>{
  const b=await chromium.launch({executablePath: process.env.CHROME || undefined});
  const ctx=await b.newContext({viewport:{width:820,height:1180}, deviceScaleFactor:1});
  const page=await ctx.newPage(); const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{ if(m.type()==='error') errs.push(m.text()); });
  page.on('dialog', d=>d.accept());
  const root=require('path').resolve(__dirname, process.env.SKID_ROOT||'..');
  const srv=require('http').createServer((q,res)=>{ const p=require('path').join(root, decodeURIComponent(q.url.split('?')[0])); if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){ res.statusCode=404; return res.end(); } res.setHeader('Content-Type', p.endsWith('.html')?'text/html':'application/octet-stream'); res.end(q.method==='HEAD'?undefined:fs.readFileSync(p)); });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const base='http://127.0.0.1:'+srv.address().port;
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body:fs.readFileSync(__dirname+'/fakefb.js','utf8'),contentType:'application/javascript'}); if(u.startsWith(base)) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto(base+'/index.html'); await page.waitForTimeout(300);
  ok(await page.isVisible('#nameInp'),'asks for name first time');
  await page.fill('#nameInp','Walter'); await page.click('text=Save'); await page.waitForTimeout(600);
  ok(await page.isVisible('#tourOverlay'),'tour opens first time');
  const fr=page.frameLocator('#tourOverlay iframe');
  for(let k=0;k<5;k++){ await fr.locator('#next').click(); await page.waitForTimeout(80); }
  ok((await fr.locator('#next').innerText()).includes('Start using'),'tour reaches last card');
  await fr.locator('#next').click(); await page.waitForTimeout(200);
  ok(!(await page.isVisible('#tourOverlay')) && await page.evaluate(()=>localStorage.getItem('skid_tour_seen_v1'))==='1','tour closes and is remembered');
  await page.screenshot({path:out+'/1-home-empty.png'});
  await page.click('.newtile'); await page.click('.typebtn.refr'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>S.view==='skid'&&curSkid().num===1),'skid 1 created');
  // validation
  await page.waitForFunction(()=>S.lib.length>0); await page.click('button:has-text("Add job / product")'); await page.click('.sheet >> button:text-is("Save")'); ok(await page.isVisible('text=Enter the job #'),'validation shows');
  await page.fill('#fJob','48213'); await page.fill('#fProd','6036'); await page.waitForTimeout(250); console.log('lib',await page.evaluate(()=>[S.lib.length, document.getElementById('sugg')&&document.getElementById('sugg').innerHTML.length, S.modal&&S.modal.draft.product]));
  ok(await page.isVisible('.sugg'),'product suggestion shows'); await page.click('.sugg'); 
  ok((await page.inputValue('#fProd'))==='Earls Sirloin 6oz' && (await page.inputValue('#fJob'))==='603630','picking a product fills description and code');
  await page.fill('#fJob',''); await page.fill('#fProd',''); await page.type('#fJob','604411'); await page.waitForTimeout(50);
  ok((await page.inputValue('#fProd'))==='Chicken Fajita Strips','typing an exact code fills the description automatically');
  ok(await page.isVisible('text=Found in the product library'),'found note shows');
  await page.fill('#fJob',''); await page.type('#fJob','48213'); await page.waitForTimeout(50);
  ok((await page.inputValue('#fProd'))==='','auto-filled description clears when code no longer matches');
  await page.fill('#fProd','Earls Sirloin 6oz');
    const saveSheetBtn=async()=>{ for(let k=0;k<3;k++){ await page.click('.sheet >> button:text-is("Save")'); try{ await page.waitForFunction(()=>!S.modal,null,{timeout:3000}); return; }catch(e){} } };
  await page.fill('#fCs','12'); await page.fill('#fLb','240'); await saveSheetBtn(); await page.waitForTimeout(150);
  const add=async(j,p,c,l)=>{ await page.click('button:has-text("Add job / product")'); await page.fill('#fJob',j); await page.fill('#fProd',p); await page.fill('#fCs',c); await page.fill('#fLb',l); await saveSheetBtn(); await page.waitForTimeout(250); };
  await add('48217','Chicken Fajita Strips','8','160'); await add('48220','Pork Loin Cutlets 4 oz','6','90.25');
  const okTot=await page.isVisible('text=3 jobs · 26 cs · 490.3 lb'); if(!okTot) console.log('DEBUG', JSON.stringify(await page.evaluate(()=>curSkid().lines)), await page.evaluate(()=>!!S.modal&&S.modal.type)); ok(okTot,'totals on skid view');
  await page.waitForFunction(()=>JSON.parse(window.__fbstore.productLibrary.data).length>=5,null,{timeout:5000}).catch(()=>{});
  const lib=await page.evaluate(()=>JSON.parse(window.__fbstore.productLibrary.data));
  console.log(JSON.stringify(lib));
  ok(lib.length===5 && lib[0].id==='603630' && lib[0].name==='Earls Sirloin 6oz' && lib[1].name==='Chicken Fajita Strips','existing library products untouched');
  ok(lib.some(x=>x.id==='48213'&&x.name==='Earls Sirloin 6oz') && lib.some(x=>x.id==='48217') && lib.some(x=>x.id==='48220'),'new codes added to library');
  await add('48217','Different name typed','1','1'); 
  const lib2=await page.evaluate(()=>JSON.parse(window.__fbstore.productLibrary.data));
  ok(lib2.length===5 && lib2.find(x=>x.id==='48217').name==='Chicken Fajita Strips','existing code never overwritten');
  await page.evaluate(async()=>{ await mutate(day=>{ const s=day.skids[0]; s.lines.pop(); }); });
  await page.screenshot({path:out+'/2-skid-open.png',fullPage:true});
  // final check
  await page.click('text=Final check & lock'); ok(await page.isDisabled('#lockBtn'),'lock disabled before ticks');
  await page.click('.tick >> nth=0'); await page.click('.tick >> nth=1'); ok(await page.isDisabled('#lockBtn'),'still disabled with one unticked');
  await page.click('.tick >> nth=2'); await page.fill('#byInp','');  await page.fill('#byInp','Walter'); ok(!(await page.isDisabled('#lockBtn')),'enabled after all ticked + name');
  await page.screenshot({path:out+'/3-check.png'});
  await page.click('#lockBtn'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=SENT & LOCKED · v1'),'locked v1');
  ok(!(await page.isVisible('button:has-text("Add job / product")')),'no adding while locked');
  const fn=await page.evaluate(()=>fileName(curSkid())); const today=await page.evaluate(()=>todayStr());
  ok(fn===`${today} Mixed Skid 1 REFRIGERATED.pdf`,'file name: '+fn);
  await page.screenshot({path:out+'/4-skid-locked.png',fullPage:true});
  // PDF + sheet image
  const saveSheet=async(name)=>{ const r=await page.evaluate(async()=>{ const p=getPdf(curSkid()); const buf=new Uint8Array(await p.blob.arrayBuffer()); let s=''; for(let i=0;i<buf.length;i++) s+=String.fromCharCode(buf[i]); return {pdf:btoa(s), imgs:p.pages.map(c=>c.toDataURL('image/png').split(',')[1])}; });
    fs.writeFileSync(out+'/'+name+'.pdf',Buffer.from(r.pdf,'base64')); r.imgs.forEach((im,i)=>fs.writeFileSync(out+`/${name}-p${i+1}.png`,Buffer.from(im,'base64'))); return r.imgs.length; };
  ok(await saveSheet('sheet-v1')===1,'one page for 3 lines');
  // warehouse location
  ok(await page.isVisible('.whbox >> text=No bay yet'),'warehouse panel shows no bay');
  await page.click('button:has-text("Set location / bay")'); await page.fill('#bayInp','Cooler 2 B4'); await page.click('button:has-text("Save location")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.whloc >> text=Cooler 2 B4'),'location saved and shown');
  await page.click('button:has-text("Move / change bay")'); await page.fill('#bayInp','Cooler 2 B6'); await page.click('button:has-text("Save location")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.whmoved >> text=from Cooler 2 B4') && await page.isVisible('.whbox >> text=Put away'),'move shows time stamp and old bay, put-away time kept');
  await page.screenshot({path:out+'/9-moved.png'});
  await page.click('button:has-text("Move / change bay")'); await page.fill('#bayInp','Cooler 2 B4'); await page.click('button:has-text("Save location")'); await page.waitForTimeout(300);
  await page.click('button:has-text("Pick items")'); await page.waitForTimeout(100);
  ok(await page.isDisabled('.sheet >> button:has-text("Save pick")'),'save pick disabled at 0');
  await page.fill('[aria-label="Cases to pick of 48213"]','50'); await page.waitForTimeout(50);
  ok(await page.inputValue('[aria-label="Cases to pick of 48213"]')==='12','typed amount capped at cases on skid');
  await page.fill('[aria-label="Cases to pick of 48213"]','5'); ok(await page.isVisible('.pickinfo >> text=Picking 5 cs'),'typed amount counts');
  await page.click('.pickrow >> nth=0 >> button:has-text("All 12")'); await page.click('[aria-label="One more of 48217"]'); await page.fill('#ordInp','Order 55120');
  ok(await page.isVisible('.pickinfo >> text=Picking 13 cs'),'running pick total');
  await page.screenshot({path:out+'/10-pick.png'});
  await page.click('.sheet >> button:has-text("Save pick")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.whbox >> text=13 of 26 cs left') && await page.isVisible('text=PARTLY PICKED'),'partly picked with cases left');
  ok(await page.isVisible('.picknote >> text=All picked') && await page.isVisible('.picknote >> text=1 picked'),'per-line picked notes');
  ok(await page.evaluate(()=>{ const i=S.index[curSkid().id]; return i && i.jobs.find(j=>j.job==='48213').left===0 && i.jobs.find(j=>j.job==='48217').left===7; }),'search index has cases left');
  await page.screenshot({path:out+'/11-partial.png',fullPage:true});
  await page.click('.whbox >> button:has-text("Undo last pick")'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>skidLeft(curSkid()))===26 && !(await page.isVisible('text=PARTLY PICKED')),'undo last pick restores cases');
  ok(await page.evaluate(()=>curSkid().history.slice(0,5).map(h=>h.action).join('|'))==='Pick undone|Picked 13 cs|Moved|Moved|Put away','pick history recorded');
  // unlock + edit
  await page.click('text=Unlock to edit'); await page.waitForTimeout(200);
  ok(await page.isVisible('text=EDITING · v2'),'editing status');
  await page.click('[aria-label="Edit line 1"]'); await page.fill('#fCs','14'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(150);
  await add('48240','Pork Back Ribs','6','120');
  await page.click('text=Final check & lock'); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=SENT & LOCKED · v2 · UPDATED'),'locked v2 updated');
  const hist=await page.evaluate(()=>curSkid().history.map(h=>h.action+' | '+h.detail));
  console.log(hist.join('\n'));
  ok(hist[0].includes('v2') && hist[0].includes('Added 48240') && hist[0].includes('12→14 cs'),'history shows exact changes');
  ok(await page.evaluate(()=>fileName(curSkid())).then(f=>f.endsWith('REFRIGERATED UPDATED v2.pdf')),'updated file name');
  await saveSheet('sheet-v2');
  // unlock and relock with no changes
  await page.click('text=Unlock to edit'); await page.waitForTimeout(100); await page.click('text=Final check & lock'); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>curSkid().version)===2,'no-change relock keeps v2');
  // second skid frozen with many lines
  await page.click('text=‹ Skids'); await page.click('.newtile'); await page.click('.typebtn.frozen'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>curSkid().num===2),'skid 2 created');
  await page.waitForTimeout(200);
  const st=await page.evaluate(()=>JSON.parse(window.__fbstore.skidStorage.data)); 
  ok(st['48213'] && st['48213'].type==='REFRIGERATED' && st['48240'] && st['48240'].type==='REFRIGERATED','learned storage type when locked');
  await page.click('button:has-text("Add job / product")'); await page.type('#fJob','48213'); await page.waitForTimeout(80);
  ok(await page.isVisible('.mmbox >> text=usually REFRIGERATED'),'warns refrigerated item on frozen skid');
  await page.fill('#fCs','2'); await page.fill('#fLb','10'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.mmwarn >> text=Usually REFRIGERATED'),'mismatch mark on the line');
  ok(await page.isVisible('.sbadge.rf'),'REF badge shown');
  await page.screenshot({path:out+'/7-mismatch.png',fullPage:true});
  await page.click('button:has-text("Add job / product")'); await page.type('#fJob','77777'); await page.waitForTimeout(80);
  ok(await page.isVisible('text=New for SkidTrack'),'new item note'); await page.click('.sheet >> button:text-is("Cancel")'); await page.waitForTimeout(100);
  await page.evaluate(async()=>{ await mutate(day=>{ const s=day.skids.find(x=>x.num===2); s.lines=[]; }); });
  await page.evaluate(async()=>{ await mutate(day=>{ const s=day.skids.find(x=>x.num===2); for(let i=0;i<26;i++) s.lines.push({id:'x'+i,job:String(49000+i),product:'Very long product description number '+i+' Beef Top Sirloin Slices Marinated Extra Long Name',cases:String(i+1),lbs:String((i+1)*20)}); }); });
  await page.waitForTimeout(200);
  await page.click('text=Final check & lock'); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(300);
  const pages=await saveSheet('sheet-frozen-long'); ok(pages>=2,'long skid spans '+pages+' pages');
  // home tiles + summary
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  ok(await page.locator('.tile:not(.newtile)').count()===2,'two skid tiles');
  const stats=await page.innerText('.stats'); console.log(stats.replace(/\n/g,' '));
  ok(/2\s*SKIDS/.test(stats) && /2\s*SENT/.test(stats) && /1\s*IN BAY/.test(stats) && /0\s*PICKED/.test(stats),'summary row counts');
  ok(await page.isVisible('.tile >> text=UPDATED') || await page.isVisible('.tile >> text=Updated v2'),'tile shows updated status');
  await page.screenshot({path:out+'/5-home.png',fullPage:true});
  // delete rule: new skid 3, delete it; can't delete sent
  await page.click('.newtile'); await page.click('.typebtn.refr'); await page.waitForTimeout(200);
  ok(await page.isVisible('text=Delete this skid'),'delete offered for unsent newest skid');
  await page.click('text=Delete this skid'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>S.day.skids.length)===2,'skid deleted');
  await page.click('.tile >> nth=1'); await page.waitForTimeout(150);
  ok(await page.isVisible('button:has-text("Delete this skid")'),'delete offered on a sent skid');
  await page.click('button:has-text("Delete this skid")'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>S.day.skids.length)===1 && await page.evaluate(()=>S.view)==='home','sent skid deleted after two confirms');
  // print path builds images
  await page.click('.tile >> nth=0'); await page.waitForTimeout(150); console.log((await page.innerText('#app')).slice(0,400));
  await page.evaluate(()=>{ window.print=()=>{ window.__printed=document.querySelectorAll('#printArea img').length; }; });
  await page.click('button:has-text("Print")'); await page.waitForTimeout(500);
  ok(await page.evaluate(()=>window.__printed)===1,'print prepares 1 page image');
  await page.emulateMedia({media:'print'});
  for(const [fmt,m] of [['A4','0'],['Letter','0'],['Letter','0.5in'],['A4','0.5in']]){ const buf=await page.pdf({format:fmt, margin:{top:m,bottom:m,left:m,right:m}, preferCSSPageSize:false}); const n=(buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length; ok(n===1, `prints on 1 page: ${fmt} margin ${m} (got ${n})`); if(fmt==='Letter'&&m==='0.5in') fs.writeFileSync(out+'/printed-letter.pdf',buf); }

  await page.emulateMedia({media:'screen'});
  // search by job #
  await page.waitForTimeout(300);
  await page.click('button.searchbox').catch(async()=>{ await page.click('text=‹ Skids'); await page.click('button.searchbox'); });
  await page.waitForTimeout(150); await page.fill('#q','4821'); await page.waitForTimeout(150);
  const rtxt=await page.innerText('#results'); console.log(rtxt.replace(/\n/g,' | ').slice(0,200));
  ok(/IN THE BAY NOW/.test(rtxt) && /Cooler 2 B4/.test(rtxt) && /SKID 1/.test(rtxt),'search finds job with its bay');
  await page.click('.rescard >> nth=0'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>S.view==='skid' && curSkid().num===1),'search result opens the skid');
  // QR link opens the skid
  const link=await page.evaluate(()=>skidLink(curSkid()));
  ok(/#s=\d{4}-\d{2}-\d{2}\.[a-z0-9]+$/.test(link),'QR link: '+link);
  await page.evaluate((h)=>{ goHome(); location.hash=h; readHash(); S.view='home'; watchDay(); }, link.slice(link.indexOf('#'))); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>S.view==='skid' && curSkid() && curSkid().num===1),'opening the QR link shows the skid');
  // areas + wrong-room warning
  await page.click('text=‹ Skids'); await page.click('button:has-text("Settings")'); await page.click('button:has-text("Warehouse areas")');
  await page.fill('#areaInp','Cooler 1'); await page.click('.sheet >> button:text-is("Add")'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>S.settings.areas.includes('Cooler 1')),'area added');
  await page.click('.sheet >> button:text-is("Done")'); await page.click('.sheet >> button:text-is("Close")');
  await page.click('.tile >> nth=0'); await page.waitForTimeout(150);
  await page.click('button:has-text("Move / change bay")'); await page.click('.chipbtn:has-text("Cooler 1")'); await page.waitForTimeout(80);
  ok(!(await page.isVisible('.mmbox')),'refrigerated skid in cooler: no warning');
  await page.click('.sheet >> button:text-is("Cancel")');
  ok(await page.evaluate(()=>/sounds like a cooler/.test(areaWarn('Cooler 1','FROZEN')) && /sounds like a freezer/.test(areaWarn('Freezer 2','REFRIGERATED'))),'wrong-room warnings');
  ok(await page.evaluate(()=>!hasLbs([{lbs:'0.0'},{lbs:''}]) && hasLbs([{lbs:'2'}])),'lbs column hidden when no weights');
  await page.click('text=‹ Skids'); await page.waitForTimeout(100);
  await page.screenshot({path:out+'/8-home-wh.png',fullPage:true});
  await page.click('.tile >> nth=0'); await page.waitForTimeout(150);
  await page.click('button:has-text("Pick items")'); await page.click('.sheet >> button:has-text("Pick the whole skid")'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=WAREHOUSE LOCATION · PICKED') && await page.evaluate(()=>skidLeft(curSkid())===0 && !!curSkid().picked),'whole skid picked');
  await page.click('text=‹ Skids'); await page.click('button.searchbox'); await page.fill('#q','48213'); await page.waitForTimeout(300);
  ok(/ALREADY PICKED/.test(await page.innerText('#results')),'picked skid moves to Already picked in search');
  await page.click('.rescard >> nth=0'); await page.waitForTimeout(200);
  // phone width: banner must fit
  await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/6-phone.png',fullPage:true});
  const fit=await page.evaluate(()=>{ const b=document.querySelector('.banner'); return b.scrollWidth<=b.clientWidth+1; }); ok(fit,'banner text fits on phone');
  await page.setViewportSize({width:320,height:640}); ok(await page.evaluate(()=>{ const b=document.querySelector('.banner'); return b.scrollWidth<=b.clientWidth+1; }),'banner fits on small phone');
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  console.log(fails.length?'FAILED '+fails.length:'ALL PASS'); srv.close(); await b.close(); process.exit(fails.length?1:0);
})();
