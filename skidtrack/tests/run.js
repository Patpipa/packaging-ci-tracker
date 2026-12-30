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
  await page.addInitScript(()=>{ window.SKID_SHOW_WORK=true; window.__noSentPopup=true; }); /* the full suite also checks the hidden Rebox/Rework path */
  await page.goto(base+'/index.html'); await page.waitForTimeout(300);
  ok(await page.isVisible('#nameInp'),'asks for name first time');
  await page.fill('#nameInp','Walter'); await page.click('text=Save'); await page.waitForTimeout(600);
  ok(await page.isVisible('#tourOverlay'),'tour opens first time');
  const fr=page.frameLocator('#tourOverlay iframe');
  for(let k=0;k<11;k++){ await fr.locator('#next').click(); await page.waitForTimeout(80); }
  ok((await fr.locator('#next').innerText()).includes('Start using'),'tour reaches last card');
  await fr.locator('#next').click(); await page.waitForTimeout(200);
  ok(!(await page.isVisible('#tourOverlay')) && await page.evaluate(()=>localStorage.getItem('skid_tour_seen_v4'))==='1','tour closes and is remembered');
  ok(!(await page.evaluate(()=>S.settings.showLbs)),'lbs box is off by default');
  await page.click('button:has-text("Settings")'); await page.click('.sheet >> button:has-text("Turn on")'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>S.settings.showLbs===true),'lbs box can be turned on in Settings'); await page.click('.sheet >> button:text-is("Close")');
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
  const add=async(j,p,c,l)=>{ await page.click('button:has-text("Add job / product")'); await page.fill('#fJob',j); await page.fill('#fProd',p); await page.fill('#fCs',c); if(l!==null) await page.fill('#fLb',l); await saveSheetBtn(); await page.waitForTimeout(250); };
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
  await page.evaluate(async()=>{ await mutate(day=>{ const l=day.skids[0].lines.find(x=>x.job==='48217'); l.cases='8'; l.lbs='160.0'; delete l.adds; }); });
  await page.screenshot({path:out+'/2-skid-open.png',fullPage:true});
  // final check
  await page.click('button:has-text("Final check & lock")'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(80); ok(await page.isDisabled('#lockBtn'),'lock disabled before ticks');
  await page.click('.tick >> nth=0'); await page.click('.tick >> nth=1'); ok(await page.isDisabled('#lockBtn'),'still disabled with one unticked');
  await page.click('.tick >> nth=2'); ok(!(await page.isDisabled('#lockBtn')) && await page.isVisible('.pickerbar >> text=Walter'),'enabled after all ticked, checker shown');
  await page.screenshot({path:out+'/3-check.png'});
  await page.click('#lockBtn'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=VERIFIED & SENT · v1'),'locked v1');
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
  await page.click('button:has-text("Set location / bay")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.fill('#bayInp','Cooler 2 B4'); await page.click('button:has-text("Save location")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.whloc >> text=Cooler 2 B4'),'location saved and shown');
  ok(await page.evaluate(()=>curSkid().loc.by==='Raj' && curSkid().history[0].by==='Raj'),'put-away recorded under the mover name');
  await page.click('button:has-text("Move / change bay")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.fill('#bayInp','Cooler 2 B6'); await page.click('button:has-text("Save location")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.whmoved >> text=from Cooler 2 B4') && await page.isVisible('.whbox >> text=Put away'),'move shows time stamp and old bay, put-away time kept');
  await page.screenshot({path:out+'/9-moved.png'});
  await page.click('button:has-text("Move / change bay")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.fill('#bayInp','Cooler 2 B4'); await page.click('button:has-text("Save location")'); await page.waitForTimeout(300);
  await page.click('button:has-text("Pick items")'); await page.waitForTimeout(100);
  ok(await page.isVisible('text=Who is picking?') && !(await page.isVisible('.pickrow')) && await page.isDisabled('#whoGo'),'name required before the pick list');
  await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.waitForTimeout(100);
  ok(await page.isVisible('.pickerbar >> text=Raj'),'picker name shown on pick list');
  ok(await page.isDisabled('.sheet >> button:has-text("Save pick")'),'save pick disabled at 0');
  await page.fill('[aria-label="Cases to pick of 48213"]','50'); await page.waitForTimeout(50);
  ok(await page.inputValue('[aria-label="Cases to pick of 48213"]')==='12','typed amount capped at cases on skid');
  await page.fill('[aria-label="Cases to pick of 48213"]','5'); ok(await page.isVisible('.pickinfo >> text=Picking 5 cs'),'typed amount counts');
  await page.click('.pickrow >> nth=0 >> button:has-text("All 12")'); await page.click('[aria-label="One more of 48217"]'); await page.fill('#ordInp','Order 55120');
  ok(await page.isVisible('.pickinfo >> text=Picking 13 cs'),'running pick total');
  await page.screenshot({path:out+'/10-pick.png'});
  await page.click('.sheet >> button:has-text("Save pick")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.whbox >> text=13 of 26 cs left') && await page.isVisible('text=PARTLY PICKED'),'partly picked with cases left');
  ok(await page.evaluate(()=>curSkid().picks[0].by==='Raj' && curSkid().history[0].by==='Raj'),'pick recorded under the picker name');
  ok(await page.isVisible('.picknote >> text=All picked') && await page.isVisible('.picknote >> text=1 picked'),'per-line picked notes');
  ok(await page.evaluate(()=>{ const i=S.index[curSkid().id]; return i && i.jobs.find(j=>j.job==='48213').left===0 && i.jobs.find(j=>j.job==='48217').left===7; }),'search index has cases left');
  await page.screenshot({path:out+'/11-partial.png',fullPage:true});
  await page.click('.whbox >> button:has-text("Undo last pick")'); await page.waitForTimeout(100);
  ok(await page.isVisible('text=Who is undoing the pick?'),'undo also asks for a name');
  await page.click('.chipbtn:has-text("Raj")'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>skidLeft(curSkid()))===26 && !(await page.isVisible('text=PARTLY PICKED')),'undo last pick restores cases');
  ok(await page.evaluate(()=>curSkid().history.slice(0,5).map(h=>h.action).join('|'))==='Pick undone|Picked 13 cs|Moved|Moved|Put away','pick history recorded');
  // unlock + edit
  await page.click('text=Unlock to edit'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(200);
  ok(await page.isVisible('text=EDITING · v2'),'editing status');
  await page.click('[aria-label="Edit line 1"]'); ok(await page.isVisible('.hintbox >> text=Type the new total'),'edit shows the current total and how to add more');
  await page.fill('#fCs','14'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(150);
  await add('48240','Pork Back Ribs','6','120');
  await page.click('button:has-text("Final check & lock")'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(80); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=VERIFIED & SENT · v2 · UPDATED'),'locked v2 updated');
  const hist=await page.evaluate(()=>curSkid().history.map(h=>h.action+' | '+h.detail));
  console.log(hist.join('\n'));
  ok(hist[0].includes('v2') && hist[0].includes('Added 48240') && hist[0].includes('12→14 cs'),'history shows exact changes');
  ok(await page.evaluate(()=>fileName(curSkid())).then(f=>f.endsWith('REFRIGERATED UPDATED v2.pdf')),'updated file name');
  await saveSheet('sheet-v2');
  // unlock and relock with no changes
  await page.click('text=Unlock to edit'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(100); await page.click('button:has-text("Final check & lock")'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(80); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>curSkid().version)===2,'no-change relock keeps v2');
  // second skid frozen with many lines
  await page.click('text=‹ Skids'); await page.click('.newtile'); await page.click('.typebtn.frozen'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>curSkid().num===2),'skid 2 created');
  await page.waitForTimeout(200);
  const st=await page.evaluate(()=>JSON.parse(window.__fbstore.skidStorage.data)); 
  ok(st['48213'] && st['48213'].type==='REFRIGERATED' && st['48240'] && st['48240'].type==='REFRIGERATED','learned storage type when locked');
  await page.click('button:has-text("Add job / product")'); await page.type('#fJob','48213'); await page.waitForTimeout(80);
  ok(await page.isVisible('.mmbox >> text=usually REFRIGERATED'),'warns refrigerated item on frozen skid');
  ok(await page.isVisible('.mmbox >> button:has-text("Make skid REFRIGERATED")') && await page.isVisible('.mmbox >> button:has-text("Keep FROZEN")'),'warning offers both storage choices');
  await page.fill('#fCs','2'); await page.fill('#fLb','10'); await page.screenshot({path:out+'/16-warning.png'});
  await page.click('.mmbox >> button:has-text("Make skid REFRIGERATED")'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>curSkid().type==='REFRIGERATED' && S.modal && S.modal.type==='line' && S.modal.draft.cases==='2') && await page.inputValue('#fCs')==='2' && !(await page.isVisible('.mmbox')),'skid switched to REFRIGERATED without closing the window');
  await page.evaluate(async()=>{ await setType('FROZEN'); render(); }); await page.waitForTimeout(300);
  ok(await page.isVisible('.mmbox') && (await page.inputValue('#fJob'))==='48213','warning back after switching to FROZEN');
  await page.click('.mmbox >> button:has-text("Keep FROZEN")'); await page.waitForTimeout(100);
  ok(!(await page.isVisible('.mmbox')) && await page.isVisible('text=Keeping it on this FROZEN skid'),'keep choice hides the warning');
  await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.mmwarn >> text=Usually REFRIGERATED'),'mismatch mark on the line');
  await add('48213','Earls Sirloin 6oz','3','0'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>curSkid().lines.length===1 && curSkid().lines[0].cases==='5' && curSkid().lines[0].adds.length===1),'same job # adds to the existing line');
  ok(await page.isVisible('.addnote >> text=2 + 3 added'),'line shows what was added, when and by whom');
  ok(await page.isVisible('.sbadge.rf'),'REF badge shown');
  await page.screenshot({path:out+'/7-mismatch.png',fullPage:true});
  await page.click('button:has-text("Add job / product")'); await page.type('#fJob','77777'); await page.waitForTimeout(80);
  ok(await page.isVisible('text=New for SkidTrack'),'new item note'); await page.click('.sheet >> button:text-is("Cancel")'); await page.waitForTimeout(100);
  await page.evaluate(async()=>{ await mutate(day=>{ const s=day.skids.find(x=>x.num===2); s.lines=[]; }); });
  await page.evaluate(async()=>{ await mutate(day=>{ const s=day.skids.find(x=>x.num===2); for(let i=0;i<26;i++) s.lines.push({id:'x'+i,job:String(49000+i),product:'Very long product description number '+i+' Beef Top Sirloin Slices Marinated Extra Long Name',cases:String(i+1),lbs:String((i+1)*20)}); }); });
  await page.waitForTimeout(200);
  await page.click('button:has-text("Final check & lock")'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(80); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(300);
  const pages=await saveSheet('sheet-frozen-long'); ok(pages>=2,'long skid spans '+pages+' pages');
  // home tiles + summary
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  ok(await page.locator('.tile:not(.newtile)').count()===2,'two skid tiles');
  const stats=await page.innerText('.stats'); console.log(stats.replace(/\n/g,' '));
  ok(/2\s*SKIDS/.test(stats) && /2\s*SENT/.test(stats) && /1\s*IN BAY/.test(stats) && /0\s*CS PICKED/.test(stats),'summary row counts');
  ok(await page.isVisible('.tile >> text=UPDATED') || await page.isVisible('.tile >> text=Updated v2'),'tile shows updated status');
  await page.screenshot({path:out+'/5-home.png',fullPage:true});
  // delete rule: new skid 3, delete it; can't delete sent
  await page.click('.newtile'); await page.click('.typebtn.refr'); await page.waitForTimeout(200);
  ok(await page.isVisible('text=Delete this skid'),'delete offered for unsent newest skid');
  await page.click('text=Delete this skid'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>S.day.skids.length)===2,'skid deleted');
  await page.click('.tile >> nth=1'); await page.waitForTimeout(150);
  ok(await page.isVisible('button:has-text("Delete this skid")'),'delete offered on a sent skid');
  await page.click('button:has-text("Delete this skid")'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>S.day.skids.length)===1 && await page.evaluate(()=>S.view)==='home','sent skid deleted after two confirms');
  ok(await page.isVisible('text=Deleted skids') && await page.isVisible('text=deleted by Walter'),'deleted skids logged with name');
  ok(await page.evaluate(()=>S.day.skids[0].history.some(h=>h.action.startsWith('Checked, sent')&&h.by==='Walter')),'lock recorded under checker name');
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
  await page.click('button:has-text("Move / change bay")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.click('.chipbtn:has-text("Cooler 1")'); await page.waitForTimeout(80);
  ok(!(await page.isVisible('.mmbox')),'refrigerated skid in cooler: no warning');
  await page.click('.sheet >> button:text-is("Cancel")');
  ok(await page.evaluate(()=>/sounds like a cooler/.test(areaWarn('Cooler 1','FROZEN')) && /sounds like a freezer/.test(areaWarn('Freezer 2','REFRIGERATED'))),'wrong-room warnings');
  ok(await page.evaluate(()=>!hasLbs([{lbs:'0.0'},{lbs:''}]) && hasLbs([{lbs:'2'}])),'lbs column hidden when no weights');
  await page.click('text=‹ Skids'); await page.waitForTimeout(100);
  await page.screenshot({path:out+'/8-home-wh.png',fullPage:true});
  await page.click('.tile >> nth=0'); await page.waitForTimeout(150);
  await page.click('button:has-text("Pick items")'); await page.click('.chipbtn:has-text("Raj")'); await page.click('.sheet >> button:has-text("Pick the whole skid")'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=WAREHOUSE LOCATION · PICKED') && await page.evaluate(()=>skidLeft(curSkid())===0 && !!curSkid().picked),'whole skid picked');
  await page.click('text=‹ Skids'); await page.click('button.searchbox'); await page.fill('#q','48213'); await page.waitForTimeout(300);
  ok(/ALREADY PICKED/.test(await page.innerText('#results')),'picked skid moves to Already picked in search');
  await page.click('.rescard >> nth=0'); await page.waitForTimeout(200);
  // ---------- v3.0: full skids, rebox/rework, material handler, end-of-shift summary ----------
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  await page.click('button:has-text("Settings")'); await page.click('.sheet >> button:has-text("Turn off")'); await page.waitForTimeout(250); await page.click('.sheet >> button:text-is("Close")');
  ok(await page.evaluate(()=>!S.settings.showLbs),'lbs box turned off again');
  await page.click('.handler >> button'); await page.waitForTimeout(80);
  ok(await page.isVisible('.sheet >> button:has-text("Clear all saved names")'),'clear saved names offered');
  await page.click('.sheet >> button:has-text("Clear all saved names")'); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>recentPickers().length===0) && !(await page.isVisible('.sheet .chipbtn')),'saved names cleared');
  await page.fill('#hInp','Harpreet'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(250);
  ok(await page.isVisible('.handler >> text=Harpreet') && await page.evaluate(()=>S.day.handler==='Harpreet'),'today\'s material handler saved');
  const fullSkid=async(job,cs,opts)=>{ await page.click('.newtile'); await page.click('.sheet .seg >> button:has-text("FULL")'); if(opts.work) await page.click(`.sheet .seg >> button:has-text("${opts.work}")`); if(opts.shot){ await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/14-new-phone.png'}); await page.setViewportSize({width:820,height:1180}); }
    await page.click(opts.frozen?'.typebtn.frozen':'.typebtn.refr'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>S.modal&&S.modal.type==='line'),'full skid opens the job entry right away');
    ok(!(await page.isVisible('#fLb')),'no lbs box when adding a job');
    if(opts.last){ ok(await page.isVisible('.sheet >> text=Same as last:'),'same-as-last buttons shown'); await page.click('.sheet .chipbtn >> nth=0'); }
    else { await page.type('#fJob',job); await page.fill('#fCs',cs); }
    await saveSheetBtn(); await page.waitForTimeout(250);
    ok(!(await page.isVisible('button:has-text("Add the job #")')) && !(await page.isVisible('button:has-text("Add job / product")')),'full skid: no second job');
    if(opts.tag){ await page.click(`.seg.two >> button:has-text("${opts.tag}")`); await page.waitForTimeout(200); }
    await page.click('button:has-text("Final check & lock")'); await page.waitForTimeout(80);
    ok(await page.inputValue('#whoInp')==='Harpreet' && !(await page.isDisabled('#whoGo')),'material handler filled in at the final check');
    await page.click('#whoGo'); await page.waitForTimeout(80); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(300);
    return page.evaluate(()=>({kind:curSkid().kind, work:curSkid().work, num:curSkid().num, by:curSkid().checkedBy, cs:totals(curSkid().lines).cs, job:curSkid().lines[0].job, lbs:curSkid().lines[0].lbs, file:fileName(curSkid())})); };
  const f1=await fullSkid('604411','64',{work:'REBOX',frozen:true,shot:1});
  ok(f1.kind==='full' && f1.work==='rebox' && f1.cs===64 && f1.by==='Harpreet','full rebox skid locked: '+JSON.stringify(f1));
  ok(f1.file===`${today} Full Skid ${f1.num} REBOX FROZEN.pdf`,'full skid file name: '+f1.file);
  await saveSheet('sheet-full-rebox'); await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/15-full-phone.png',fullPage:true}); await page.setViewportSize({width:820,height:1180});
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  const f2=await fullSkid('','',{last:true,frozen:true,tag:'Rework'});
  ok(f2.kind==='full' && f2.work==='rework' && f2.job==='604411' && f2.cs===64,'same as last + rework tag: '+JSON.stringify(f2));
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  const f3=await fullSkid('603630','30',{});
  ok(f3.kind==='full' && !f3.work && f3.file===`${today} Full Skid ${f3.num} REFRIGERATED.pdf`,'plain full skid: '+f3.file);
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  ok(await page.isVisible('.tile:has-text("SKID '+f1.num+'") .tjob >> text=604411'),'full skid tile shows its job #');
  ok(await page.evaluate(()=>{ const t=[...document.querySelectorAll('.tile')].find(x=>x.querySelector('.tname') && /Skid 1$/.test(x.querySelector('.tname').textContent.trim())); return t && /4 JOBS/.test(t.innerText) && /tap to view all/.test(t.innerText) && t.querySelector('.tband'); }),'mixed skid tile: storage band, 4 JOBS, tap to view all');
  const order=await page.evaluate(()=>[...document.querySelectorAll('.tile:not(.newtile) .tname')].map(e=>e.textContent.toUpperCase()));
  const exp=await page.evaluate(()=>[...S.day.skids].filter(s=>s.sentAt).sort((a,b)=>a.sentAt-b.sentAt).map(s=>'SKID '+s.num));
  ok(JSON.stringify(order.slice(0,exp.length))===JSON.stringify(exp),'tiles in the order skids were sent: '+order.join(','));
  ok(await page.isVisible('.tile .ktag.full') && await page.isVisible('.tile .wtag.rebox') && await page.isVisible('.tile .wtag.rework') && await page.isVisible('.tile .ktag:not(.full)'),'tiles show FULL/MIXED and REBOX/REWORK tags');
  // freezer / cooler suggestion
  await page.evaluate(async()=>{ await saveSettings(d=>{ d.areas.push('Freezer 1'); }); });
  await page.click('button.searchbox'); await page.fill('#q','604411'); await page.waitForTimeout(300);
  ok(/goes to the Freezer/.test(await page.innerText('#results')),'search: no bay yet shows goes to the Freezer');
  await page.click('.rescard >> nth=0'); await page.waitForTimeout(250);
  await page.click('button:has-text("Set location / bay")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>S.modal.area==='Freezer 1') && await page.isVisible('.goes >> text=FREEZER'),'frozen skid: Freezer area chosen for you');
  await page.fill('#bayInp','2A'); await page.click('button:has-text("Save location")'); await page.waitForTimeout(300);
  ok(await page.isVisible('.whloc >> text=Freezer 1'),'saved in Freezer 1 · 2A');
  const firstNum=await page.evaluate(()=>curSkid().num); await page.click('text=‹ Skids'); await page.waitForTimeout(150); await page.evaluate(n=>openSkid(S.day.skids.find(s=>s.num!==n && s.type==='FROZEN' && s.sentAt && !s.loc).id), firstNum); await page.waitForTimeout(150);
  await page.click('button:has-text("Set location / bay")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.waitForTimeout(100);
  ok(await page.isVisible('.sheet .chipbtn:has-text("2A")'),'recent freezer bay suggested'); await page.screenshot({path:out+'/17-loc-suggest.png'});
  await page.click('.sheet >> button:text-is("Cancel")'); await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  await page.evaluate(()=>openSkid(S.day.skids.find(s=>s.type==='REFRIGERATED' && s.sentAt && !s.loc).id)); await page.waitForTimeout(150);
  await page.click('button:has-text("Set location / bay")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>S.modal.area==='Cooler 1') && !(await page.isVisible('.sheet .chipbtn:has-text("2A")')),'refrigerated skid: Cooler chosen, freezer bays not suggested');
  await page.click('.sheet >> button:text-is("Cancel")'); await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  // a skid still being checked is not counted
  await page.click('.newtile'); await page.click('.sheet .seg >> button:has-text("MIXED")'); await page.click('.typebtn.refr'); await page.waitForTimeout(250);
  await add('48217','Chicken Fajita Strips','9',null); await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  await page.screenshot({path:out+'/12-home-v3.png',fullPage:true});
  const sd=await page.evaluate(()=>{ const d=shiftData(S.day); return {t:d.tot, n:d.counted.length, nl:d.notLocked.length, by:d.by, jobs:d.jobs.length}; }); console.log(JSON.stringify(sd));
  const s1=await page.evaluate(()=>totals(S.day.skids.find(s=>s.num===1).lines).cs);
  ok(sd.t.all===s1+64+64+30 && sd.t.pkg===s1+30 && sd.t.rebox===64 && sd.t.rework===64 && sd.t.fz===128 && sd.t.rf===s1+30 && sd.n===4 && sd.nl===1,'summary totals split Packaging / Rebox / Rework, open skid not counted');
  ok(sd.by.find(b=>b[0]==='Harpreet')[1].skids===3,'checked-by summary');
  ok(/\b192\s*BOXES SENT/.test(await page.innerText('.stats')),'home BOXES matches the summary (locked skids only)');
  ok(/\+ 9 boxes on skids not sent yet/.test(await page.innerText('.checknote')),'home shows boxes still being checked separately');
  const learn=await page.evaluate(async()=>{ S.storage={'X1':{n:{FROZEN:3},type:'FROZEN'}}; window.__fbstore.skidStorage={data:JSON.stringify(S.storage)};
    await learnStorage({type:'REFRIGERATED', lines:[{job:'X1',product:'t'}]}); const a=JSON.parse(window.__fbstore.skidStorage.data).X1.type;
    await learnStorage({type:'REFRIGERATED', lines:[{job:'X1',product:'t'}]}); await learnStorage({type:'REFRIGERATED', lines:[{job:'X1',product:'t'}]}); await learnStorage({type:'REFRIGERATED', lines:[{job:'X1',product:'t'}]});
    return [a, JSON.parse(window.__fbstore.skidStorage.data).X1.type]; });
  ok(learn[0]==='FROZEN' && learn[1]==='REFRIGERATED','usual storage = the one used most often: '+learn);
  const fp=await page.evaluate(()=>{ const s={lines:[{id:'a',cases:'5',pickedCs:5}], picks:[{items:[]}], history:[]}; fixPicked(s,'T'); const a=!!s.picked;
    s.lines.push({id:'b',cases:'3'}); fixPicked(s,'T'); return [a, !!s.picked, s.history[0].action]; });
  ok(fp[0]===true && fp[1]===false && fp[2]==='Not fully picked any more','picked status follows the cases left after an edit');
  await page.click('button:has-text("End-of-shift summary")'); await page.waitForTimeout(150);
  ok(await page.isVisible('.sumgrid >> text=TOTAL CASES') && await page.isVisible('.sheet >> text=not verified & sent yet'),'summary screen shows totals and warns about the open skid');
  await page.screenshot({path:out+'/13-summary-modal.png'});
  const sp=await page.evaluate(async()=>{ const p=summaryBlob(); const buf=new Uint8Array(await p.blob.arrayBuffer()); let s=''; for(let i=0;i<buf.length;i++) s+=String.fromCharCode(buf[i]); return {pdf:btoa(s), imgs:p.pages.map(c=>c.toDataURL('image/png').split(',')[1])}; });
  fs.writeFileSync(out+'/summary.pdf',Buffer.from(sp.pdf,'base64')); sp.imgs.forEach((im,i)=>fs.writeFileSync(out+`/summary-p${i+1}.png`,Buffer.from(im,'base64')));
  ok(sp.imgs.length===1,'simple summary PDF fits on 1 page: '+sp.imgs.length);
  await page.evaluate(()=>{ window.print=()=>{ window.__printed2=document.querySelectorAll('#printArea img').length; }; });
  await page.click('.sheet >> button:text-is("Print")'); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>window.__printed2)===sp.imgs.length,'summary print prepares its pages');
  await page.click('.sheet >> button:text-is("Close")');
  ok(await page.evaluate(()=>summaryFileName('2026-12-19'))==='2026-12-19 Packaging to Warehouse Summary.pdf','summary file name');
  // today's pick: straight to the driver
  const before=await page.evaluate(()=>shiftData(S.day).tot);
  await page.click('.newtile'); await page.click(`.sheet .seg >> button:has-text("TODAY'S PICK")`); await page.waitForTimeout(80);
  ok(await page.isVisible('.todaynote'),'today\'s pick note shown'); await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/18-today-new.png'}); await page.setViewportSize({width:820,height:1180});
  await page.click('.typebtn.frozen'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>S.modal&&S.modal.type==='line'),'today\'s pick opens the job entry');
  await page.type('#fJob','604411'); await page.fill('#fCs','2'); await saveSheetBtn(); await page.waitForTimeout(250);
  ok(await page.isVisible('button:has-text("Add job / product")'),'today\'s pick can take more jobs');
  await page.click('button:has-text("Final check & lock")'); await page.click('#whoGo'); await page.waitForTimeout(80); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(300);
  ok(await page.isVisible('text=VERIFIED & SENT TO THE DRIVER') && !(await page.isVisible('.whbox')) && !(await page.isVisible('button:text-is("Print")')),'today\'s pick: no bay, no sheet');
  await page.screenshot({path:out+'/19-today-sent.png',fullPage:true});
  const after=await page.evaluate(()=>shiftData(S.day).tot);
  ok(after.all===before.all+2 && after.today===2 && after.pkg===before.pkg && after.todayN===1,'today\'s pick counts once, in TODAY\'S PICKS');
  // edit: change kind while editing, cancel → restored; summary meanwhile shows the sent version
  await page.click('text=Unlock to edit'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(200);
  await page.click('.seg.kind4 >> button:text-is("Full")'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>curSkid().kind==='full' && shiftData(S.day).tot.today===2),'while editing, the summary still counts the sent version');
  await page.click('button:has-text("Cancel edit")'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>curSkid().kind==='today' && curSkid().prevKind===undefined),'cancel edit also undoes the kind change');
  await page.click('text=Unlock to edit'); await page.fill('#whoInp','Walter'); await page.click('#whoGo'); await page.waitForTimeout(200);
  await page.click('.seg.two >> button:has-text("Rework")'); await page.waitForTimeout(150);
  await page.click('button:has-text("Final check & lock")'); await page.click('#whoGo'); await page.waitForTimeout(80); await page.click('text=Tick all'); await page.click('#lockBtn'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>curSkid().version===2 && /Packaging → Rework/.test(curSkid().history[0].detail)),'tag change is an update with history');
  await page.evaluate(async()=>{ await mutate(day=>{ const s=day.skids.find(x=>x.id===curSkid().id); s.work=''; }); });
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  await page.click('.newtile'); await page.waitForTimeout(80);
  ok(await page.evaluate(()=>S.modal.kind!=='today'),'Today\'s pick is never pre-selected'); await page.click('.sheet >> button:text-is("Cancel")'); await page.waitForTimeout(100);
  ok(await page.isVisible('.tile .ktag.today') && !(await page.isVisible('.tile .tbay.today')),'tile shows TODAY\'S PICK, no To the driver chip');
  const tp=await page.evaluate(async()=>{ const p=summaryBlob(); return p.pages.map(c=>c.toDataURL('image/png').split(',')[1]); }); tp.forEach((im,i)=>fs.writeFileSync(out+`/summary-today-p${i+1}.png`,Buffer.from(im,'base64')));
  ok(await page.evaluate(()=>shiftData(S.day).jobs.some(j=>j.skids.some(k=>k.today))),'cases by job knows the today\'s pick');
  await page.click('button.searchbox'); await page.fill('#q','604411'); await page.waitForTimeout(300);
  ok(/went straight to the driver/.test(await page.innerText('#results')),'search: today\'s pick shows went to the driver'); await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  await page.click('.tile >> nth=0'); await page.waitForTimeout(150);
  // phone width: banner must fit
  await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/6-phone.png',fullPage:true});
  const fit=await page.evaluate(()=>{ const b=document.querySelector('.banner'); return b.scrollWidth<=b.clientWidth+1; }); ok(fit,'banner text fits on phone');
  await page.setViewportSize({width:320,height:640}); ok(await page.evaluate(()=>{ const b=document.querySelector('.banner'); return b.scrollWidth<=b.clientWidth+1; }),'banner fits on small phone');
  // FIFO: oldest first in search, warning when picking newer stock
  await page.evaluate(async()=>{ const mk=(id,num,cs,bay)=>({id,num,code:'F'+num,date:S.date,type:'FROZEN',kind:'full',work:'',status:'sent',version:1,sentAt:Date.now(),lockedAt:Date.now(),checkedBy:'T',
      lines:[{id:id+'l',job:'777001',product:'FIFO TEST',cases:String(cs)}], loc:{area:'Freezer 1',bay,at:1,by:'R'}, history:[]});
    await mutate(day=>{ day.skids.push(mk('fifoA',90,40,'A4')); day.skids.push(mk('fifoB',91,30,'F1')); }); goHome(); });
  await page.waitForTimeout(300);
  await page.click('button.searchbox'); await page.fill('#q','777001'); await page.waitForTimeout(300);
  ok(await page.isVisible('.fifonote') && /SKID 90/.test(await page.innerText('.rescard.fifo1')) && await page.isVisible('.rescard.fifo1 >> text=PICK FIRST'),'search: oldest on top, marked PICK FIRST');
  await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/20-fifo-search.png',fullPage:true}); await page.setViewportSize({width:820,height:1180});
  await page.click('.rescard.fifo2'); await page.waitForTimeout(250);
  await page.click('button:has-text("Pick items")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.waitForTimeout(150);
  ok(await page.isVisible('.fifowarn >> text=Older stock first') && await page.isDisabled('#fifoGo'),'picking newer stock warns, needs a reason');
  await page.click('.sheet .chipbtn:has-text("Long-distance")'); await page.waitForTimeout(80);
  await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/21-fifo-warn.png'}); await page.setViewportSize({width:820,height:1180});
  await page.click('#fifoGo'); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>S.modal.type==='pick' && S.modal.fifo && /Long-distance/.test(S.modal.fifo.reason)),'reason chosen → pick list opens');
  await page.click('.sheet >> button:has-text("All")'); await page.click('.sheet >> button:has-text("Save pick")'); await page.waitForTimeout(300);
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>{ const exp=S.day.skids.reduce((a,s)=>a+(s.lines||[]).reduce((b,l)=>b+Math.round(num(l.pickedCs||0)),0),0); return exp>0 && new RegExp('\\b'+exp+'\\s*CS PICKED').test(document.querySelector('.stats').innerText); }),'home CS PICKED counts part-picks too');
  await page.evaluate(()=>openSkid('fifoB')); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>{ const s=curSkid(); return s.picks[0].fifo && s.history.some(e=>/FIFO skipped/.test(e.action) && /Skid 90/.test(e.detail)); }),'FIFO skip saved in history with the older skid');
  await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  await page.evaluate(()=>openSkid('fifoA')); await page.waitForTimeout(200);
  await page.click('button:has-text("Pick items")'); await page.fill('#whoInp','Raj'); await page.click('#whoGo'); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>S.modal.type==='pick'),'oldest skid: no FIFO warning'); await page.click('.sheet >> button:text-is("Cancel")'); await page.click('text=‹ Skids'); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>ageKey('2026-12-20',100)>ageKey('2026-12-20',99) && ageKey('2026-12-19',300)<ageKey('2026-12-20',1)),'older-than order works past Skid 99');
  // a fraction under 1 case is refused (it would round to 0)
  await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
  await page.click('.newtile'); await page.click('.sheet .seg >> button:has-text("MIXED")'); await page.click('.typebtn.refr'); await page.waitForTimeout(250);
  await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','48213'); await page.fill('#fProd','Earls Sirloin 6oz'); await page.fill('#fCs','0.4'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(150);
  ok(/whole number/.test(await page.innerText('#lineErr')) && await page.evaluate(()=>curSkid().lines.length===0),'0.4 cases refused');
  await page.fill('#fCs','2.6'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>curSkid().lines[0].cases==='3'),'2.6 cases saved as 3');
  // RETURN line: boxes from an earlier day, on the skid but not in today's totals
  { const before=await page.evaluate(()=>shiftData(S.day).tot.all);
    await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','601755'); await page.fill('#fProd','BEEF DICED RET TEST'); await page.fill('#fCs','4');
    await page.check('#fRet'); await page.waitForTimeout(150);
    ok(await page.isVisible('#fRetD') && await page.inputValue('#fCs')==='4' && await page.inputValue('#fJob')==='601755','return box shows date, keeps typed values');
    const yd=await page.evaluate(()=>addDays(S.date,-1)); ok(await page.inputValue('#fRetD')===yd,'return date defaults to the day before');
    await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(400);
    ok(await page.evaluate(()=>curSkid().lines.some(l=>l.job==='601755'&&l.ret===addDays(S.date,-1))),'return line saved with its date');
    ok(await page.isVisible('.rettag'),'RETURN tag shows on the skid');
    await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','601755'); await page.fill('#fProd','BEEF DICED RET TEST'); await page.fill('#fCs','3'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(400);
    ok(await page.evaluate(()=>curSkid().lines.filter(l=>l.job==='601755').length===2),'same job # as a return and as today\'s stays two lines');
    const sk=await page.evaluate(()=>curSkid().id);
    await page.evaluate(id=>{ const s=S.day.skids.find(x=>x.id===id); s.status='sent'; s.sentAt=Date.now(); s.lockedAt=Date.now(); }, sk);
    const d=await page.evaluate(()=>{ const d=shiftData(S.day); return {all:d.tot.all, ret:d.tot.ret, n:d.returns.length, jobs:d.jobs.filter(j=>j.job==='601755').reduce((a,j)=>a+j.cs,0)}; });
    const skCs=await page.evaluate(id=>totals(S.day.skids.find(x=>x.id===id).lines.filter(l=>!l.ret)).cs, sk);
    ok(d.ret===4 && d.n===1 && d.jobs===3,'return in RETURNS (4 cs), only today\'s 3 cs in Cases by job #: '+JSON.stringify(d));
    ok(d.all===before+skCs,'boxes sent leaves out the return cases');
    const pg=await page.evaluate(()=>{ const p=drawSummaryPages(S.date, S.day); window.__retPng=(p[p.length-1].canvas||p[p.length-1]).toDataURL('image/png'); return p.length; }); ok(pg>=1,'report draws with a RETURNS section');
    if(process.env.RETSHOT){ require('fs').writeFileSync('/tmp/ret_report.png', Buffer.from((await page.evaluate(()=>window.__retPng)).split(',')[1],'base64')); await page.evaluate(id=>openSkid(id), sk); await page.waitForTimeout(200); await page.screenshot({path:'/tmp/ret_skid.png'}); }
    await page.evaluate(id=>{ const s=S.day.skids.find(x=>x.id===id); s.lines=s.lines.filter(l=>l.job!=='601755'); s.status='open'; delete s.sentAt; delete s.lockedAt; render(); }, sk); }
  // typo guard + removing a wrong code after fixing it
  { const msgs=[]; const h=d=>msgs.push(d.message()); page.on('dialog',h);
    await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','6655601'); await page.fill('#fProd','BEEF TENDERLOIN TEST'); await page.fill('#fCs','5'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(500);
    ok(msgs.some(m=>/7 digits/.test(m)),'7-digit new job # asks to double-check');
    ok(await page.evaluate(()=>!!S.mine['6655601'] && JSON.parse(window.__fbstore.productLibrary.data).some(x=>x.id==='6655601')),'typo code saved when OK pressed');
    const lid=await page.evaluate(()=>curSkid().lines.find(l=>l.job==='6655601').id);
    await page.evaluate(id=>openLine(id), lid); await page.waitForTimeout(150);
    await page.fill('#fJob','665560'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(700);
    ok(msgs.some(m=>/Remove the old job # 6655601/.test(m)),'fixing it offers to remove the wrong code');
    ok(await page.evaluate(()=>curSkid().lines.some(l=>l.job==='665560') && !curSkid().lines.some(l=>l.job==='6655601')),'line now has the right job #');
    ok(await page.evaluate(()=>!S.mine['6655601'] && !JSON.parse(window.__fbstore.skidProducts.data)['6655601'] && !JSON.parse(window.__fbstore.productLibrary.data).some(x=>x.id==='6655601')),'wrong code gone from SkidTrack list and CI library');
    ok(await page.evaluate(()=>JSON.parse(window.__fbstore.productLibrary.data).some(x=>x.id==='603630')),'CI products untouched');
    page.off('dialog',h); }
  await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
  // a new code is never forgotten, even if the CI Tracker saves an older library over it
  ok(await page.evaluate(()=>!!(S.mine||{})['48213']),'new code also kept in SkidTrack\'s own list');
  await page.evaluate(async()=>{ const lib=JSON.parse(window.__fbstore.productLibrary.data).filter(x=>x.id!=='48213'); S.tried={};
    await db.collection('tracker').doc('productLibrary').set({data:JSON.stringify(lib), updatedAt:Date.now()}); });
  await page.waitForTimeout(600);
  ok(await page.evaluate(()=>JSON.parse(window.__fbstore.productLibrary.data).some(x=>x.id==='48213' && x.name==='Earls Sirloin 6oz')),'code put back into the CI library after it was overwritten');
  await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
  await page.click('.newtile'); await page.click('.sheet .seg >> button:has-text("MIXED")'); await page.click('.typebtn.refr'); await page.waitForTimeout(250);
  await page.click('button:has-text("Add job / product")'); await page.type('#fJob','48213'); await page.waitForTimeout(100);
  ok(await page.inputValue('#fProd')==='Earls Sirloin 6oz','typing the saved code fills the description');
  await page.click('.sheet >> button:text-is("Cancel")'); await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
  // no Wi-Fi: a failed save keeps the job window open with what was typed
  await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
  await page.click('.newtile'); await page.click('.sheet .seg >> button:has-text("MIXED")'); await page.click('.typebtn.refr'); await page.waitForTimeout(250);
  await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','603630'); await page.waitForTimeout(80); await page.fill('#fCs','7');
  await page.evaluate(()=>{ window.__realTx=db.runTransaction; db.runTransaction=async()=>{ throw new Error('offline'); }; });
  await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>S.modal && S.modal.type==='line' && S.modal.draft.cases==='7' && curSkid().lines.length===0) && await page.inputValue('#fCs')==='7','failed save keeps the window and the typed cases');
  await page.evaluate(()=>{ db.runTransaction=window.__realTx; }); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>!S.modal && curSkid().lines.length===1),'saves once Wi-Fi is back');
  for(let i=errs.length-1;i>=0;i--) if(/offline/.test(errs[i])) errs.splice(i,1); /* the simulated Wi-Fi drop is expected */
  await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
  // random days: every total must add up
  const rnd=await page.evaluate(()=>{ let bad=[]; for(let r=0;r<300;r++){ const day={skids:[],deleted:[]}; const n=1+Math.floor(Math.random()*12);
      for(let i=1;i<=n;i++){ const kind=['full','mixed','today'][Math.floor(Math.random()*3)], work=['','rebox','rework'][Math.floor(Math.random()*3)], type=Math.random()<.5?'FROZEN':'REFRIGERATED';
        const nl=kind==='full'?1:1+Math.floor(Math.random()*5), lines=[]; for(let k=0;k<nl;k++) lines.push({id:'l'+k, job:String(600000+Math.floor(Math.random()*8)), product:'P', cases:String(1+Math.floor(Math.random()*90))});
        const st=['open','sent','editing'][Math.floor(Math.random()*3)]; const s={id:'s'+i,num:i,kind,work,type,lines,status:st}; if(st!=='open'){ s.sentAt=1; s.lockedAt=1; } if(st==='editing'){ s.prevLines=JSON.parse(JSON.stringify(lines)); s.prevKind=kind; s.prevWork=work; s.prevType=type; }
        day.skids.push(s); }
      const d=shiftData(day), t=d.tot; const exp=day.skids.filter(s=>s.sentAt).reduce((a,s)=>a+s.lines.reduce((b,l)=>b+Number(l.cases),0),0);
      const jobsum=d.jobs.reduce((a,j)=>a+j.cs,0);
      /* the three report sections together = every skid once, and their cases = TOTAL */
      const secCs=d.counted.filter(c=>isFull(c.s)).reduce((a,c)=>a+c.cs,0)+d.counted.filter(c=>!isFull(c.s)&&!isTodayOrder(c.s)).reduce((a,c)=>a+c.cs,0)+d.counted.filter(c=>isTodayOrder(c.s)).reduce((a,c)=>a+c.cs,0);
      const secN=d.counted.filter(c=>isFull(c.s)).length+d.counted.filter(c=>!isFull(c.s)&&!isTodayOrder(c.s)).length+d.counted.filter(c=>isTodayOrder(c.s)).length;
      const lineCs=d.counted.reduce((a,c)=>a+c.lines.reduce((b,l)=>b+Math.round(num(l.cases)),0),0);
      const byW=w=>d.jobs.filter(j=>j.work===w).reduce((a,j)=>a+j.cs,0);
      if(byW('')!==t.pkg || byW('rebox')!==t.rebox || byW('rework')!==t.rework || byW('today')!==t.today) bad.push('work rows '+JSON.stringify(t));
      if(secCs!==t.all || secN!==d.counted.length || lineCs!==t.all || t.all!==exp || t.pkg+t.rebox+t.rework+t.today!==t.all || t.fz+t.rf!==t.all || jobsum!==t.all || t.full+t.mixed+t.todayN!==d.counted.length) bad.push(JSON.stringify(t));
      drawSummaryPages('2026-12-19', day); }
    return bad; });
  ok(rnd.length===0,'300 random days: totals, splits and job sums all add up '+rnd.slice(0,2).join(' '));
  // Rebox / Rework switched off (the live setting): no tag rows, totals without Packaging/Rebox/Rework
  await page.evaluate(()=>{ SHOW_WORK=false; S.modal=null; goHome(); }); await page.waitForTimeout(150);
  await page.click('.newtile'); await page.waitForTimeout(80);
  ok(!(await page.isVisible('.sheet >> text=REBOX OR REWORK')) && await page.isVisible('.sheet >> text=TODAY\'S PICK'),'new skid: no Rebox/Rework row');
  await page.click('.sheet >> button:text-is("Cancel")'); await page.waitForTimeout(80);
  ok(!(await page.isVisible('.tile .wtag')),'tiles: no Rebox/Rework tags');
  const off=await page.evaluate(()=>{ const d=shiftData(S.day); return {all:d.tot.all, jobsum:d.jobs.reduce((a,j)=>a+j.cs,0), split:d.jobs.every(j=>j.work===''), keys:d.jobs.length===new Set(d.jobs.map(j=>j.job+'|'+j.type)).size}; });
  ok(off.all===off.jobsum && off.split && off.keys,'tags off: one line per job #, adds up to the total '+JSON.stringify(off));
  await page.click('button:has-text("End-of-shift summary")'); await page.waitForTimeout(150);
  ok(!(await page.isVisible('.sumgrid >> text=REBOX')) && await page.isVisible('.sumgrid >> text=REFRIGERATED'),'summary boxes: no Rebox/Rework');
  const offp=await page.evaluate(()=>summaryBlob().pages.map(c=>c.toDataURL('image/png').split(',')[1])); offp.forEach((im,i)=>fs.writeFileSync(out+`/summary-notags-p${i+1}.png`,Buffer.from(im,'base64')));
  await page.click('.sheet >> button:text-is("Close")'); await page.evaluate(()=>{ SHOW_WORK=true; });
  // delete all records for a day (with safety steps)
  await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(200);
  const nBefore=await page.evaluate(()=>S.day.skids.length);
  await page.click('button:has-text("Settings")'); await page.click('.sheet >> button:has-text("Delete all records for a day")'); await page.waitForTimeout(150);
  ok(await page.isVisible(`.wipebox >> text=${nBefore} skids`) && await page.isDisabled('#wipeGo'),'delete-a-day shows what will go and starts locked');
  await page.fill('#wipeWho','Walter'); await page.fill('#wipeWord','delet'); ok(await page.isDisabled('#wipeGo'),'needs the word DELETE');
  await page.fill('#wipeWord','DELETE'); ok(!(await page.isDisabled('#wipeGo')),'unlocked after name + DELETE');
  await page.setViewportSize({width:390,height:844}); await page.screenshot({path:out+'/22-wipe.png'}); await page.setViewportSize({width:820,height:1180});
  await page.click('#wipeGo'); await page.waitForTimeout(500);
  const w=await page.evaluate(()=>({n:S.day.skids.length, w:S.day.wiped&&S.day.wiped[0], idx:Object.values(S.index).filter(e=>e.date===S.date).length, sum:shiftData(S.day).tot.all}));
  ok(w.n===0 && w.w && w.w.by==='Walter' && w.w.skids===nBefore && w.idx===0 && w.sum===0,'day cleared, search index cleared, note kept: '+JSON.stringify(w));
  ok(await page.isVisible('text=All records cleared'),'home shows who cleared the day');
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  // FIFO: return boxes on today's skid are older stock → pick first
  { const r=await page.evaluate(()=>{ const keep=S.index; const T=S.date;
      S.index={ ra:{date:T,num:5,type:'FROZEN',kind:'mixed',sentAt:1,jobs:[{job:'999001',product:'FIFO RET',cases:'4',left:4,ret:addDays(T,-3)}]},
                rb:{date:addDays(T,-1),num:2,type:'FROZEN',kind:'full',sentAt:1,jobs:[{job:'999001',product:'FIFO RET',cases:'10',left:10}]} };
      S.view='search'; S.search='999001'; render(); renderResults(); const first=document.querySelector('.rescard.fifo1'); const txt=first?first.innerText:'';
      const old=olderStock({id:'rb',date:addDays(T,-1),num:2,lines:[{id:'x',job:'999001',cases:'10'}]});
      S.index=keep; S.view='home'; S.search=''; render(); return {txt, old:old.map(o=>o.id)}; });
    ok(/SKID 5/.test(r.txt) && /RETURN/.test(r.txt),'FIFO: return boxes (made 3 days ago) are PICK FIRST');
    ok(r.old.includes('ra'),'FIFO warning knows the return boxes are older'); }
  // every change has a timestamp
  { await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
    await page.click('.newtile'); await page.waitForTimeout(150); await page.click('.seg.kind4 button:has-text("MIXED")'); await page.click('.typebtn.frozen'); await page.waitForTimeout(300);
    const t0=await page.evaluate(()=>Date.now());
    await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','604595'); await page.fill('#fProd','TS TEST'); await page.fill('#fCs','5'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    const lid=await page.evaluate(()=>curSkid().lines[0].id);
    await page.evaluate(id=>openLine(id), lid); await page.waitForTimeout(150); await page.fill('#fCs','7'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','604595'); await page.fill('#fProd','TS TEST'); await page.fill('#fCs','2'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(400);
    await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','601755'); await page.fill('#fProd','TS TWO'); await page.fill('#fCs','3'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    const l2=await page.evaluate(()=>curSkid().lines.find(l=>l.job==='601755').id); await page.evaluate(id=>openLine(id), l2); await page.waitForTimeout(150); await page.click('.sheet >> button:has-text("Remove")'); await page.waitForTimeout(400);
    const H=await page.evaluate(()=>curSkid().history.map(e=>[e.action,e.detail,e.at]));
    const has=re=>H.some(e=>re.test(e[0]+' '+e[1]) && e[2]>=t0);
    ok(has(/^Added .*604595.* 5 cs/),'adding a job is logged with time');
    ok(has(/^Changed .*604595.*5→7 cs/),'changing cases is logged with time');
    ok(has(/^Added 2 cs to .*604595/),'adding more to the same job is logged with time');
    ok(has(/^Removed .*601755/),'removing a job is logged with time');
    ok(await page.evaluate(()=>{ const l=curSkid().lines[0]; return l.at>0 && l.editedAt>=l.at; }),'job line keeps added/edited times');
    ok(await page.evaluate(()=>{ const d=new Date(); const ds=d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); return when(Date.now(), '2020-01-01').includes('·') && !when(Date.now(), ds).includes('·'); }),'history shows the day when the change was on another day');
    await page.evaluate(async()=>{ S.modal={type:'handler',who:'Stanley'}; await saveHandler(); }); await page.waitForTimeout(200);
    ok(await page.evaluate(()=>{ const g=S.day.handlerLog||[]; const x=g[g.length-1]; return x && x.to==='Stanley' && x.at>0; }),'material handler change is logged with time');
    await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(150);
    ok(/since \d+:\d\d [ap]m/.test(await page.innerText('.handler')),'home shows "since" time for the handler');
    await page.evaluate(id=>{ const s=S.day.skids.find(x=>x.lines&&x.lines.some(l=>l.product==='TS TEST')); if(s) openSkid(s.id); }); await page.waitForTimeout(150);
    await page.evaluate(async()=>{ await deleteSkid('Walter'); }); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>{ const d=(S.day.deleted||[]).slice(-1)[0]; return d && d.at>0; }),'deleting a skid is logged with time'); }
  // Today's Pick: frozen + refrigerated together, storage per job #
  { await page.evaluate(()=>{ S.modal=null; goHome(); S.storage['601777']={type:'FROZEN',n:{FROZEN:3}}; S.storage['603699']={type:'REFRIGERATED',n:{REFRIGERATED:3}}; }); await page.waitForTimeout(150);
    await page.click('.newtile'); await page.waitForTimeout(150); await page.click('.seg.kind4 button:has-text("TODAY")'); await page.click('.typebtn.refr'); await page.waitForTimeout(300);
    if(!(await page.isVisible('#fJob'))){ await page.click('button:has-text("Add job / product")'); await page.waitForTimeout(150); }
    await page.fill('#fJob','603699'); await page.fill('#fProd','STEAK RIBEYE TP'); await page.waitForTimeout(100);
    ok(await page.isVisible('.seg.ltype') && !(await page.isVisible('.mmbox')),'today\'s pick: storage buttons per job, no "change whole skid" box');
    await page.fill('#fCs','1'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    await page.click('button:has-text("Add job / product")'); await page.fill('#fJob','601777'); await page.dispatchEvent('#fJob','input'); await page.fill('#fProd','BEEF FAJITA TP'); await page.waitForTimeout(150);
    ok(/✓ FROZEN/.test(await page.innerText('.seg.ltype')),'601777 picked as Frozen for you (usually frozen)');
    await page.fill('#fCs','2'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    const sk=await page.evaluate(()=>{ const s=curSkid(); return {types:s.lines.map(l=>l.job+':'+l.type), st:skidTypes(s), skType:s.type}; });
    ok(sk.types.join(',')==='603699:REFRIGERATED,601777:FROZEN','each job keeps its own storage: '+sk.types);
    ok(sk.st.both && sk.st.fz===2 && sk.st.rf===1 && sk.skType==='REFRIGERATED','skid stays as it was; split 2 frozen / 1 refrig.');
    ok(await page.isVisible('.banner2') && !(await page.isVisible('button:text-is("Frozen")')),'skid screen: split band, no whole-skid Frozen/Refrig switch');
    // change one job's storage via Edit
    const fid=await page.evaluate(()=>curSkid().lines.find(l=>l.job==='601777').id); await page.evaluate(id=>openLine(id), fid); await page.waitForTimeout(150);
    ok(/✓ FROZEN/.test(await page.innerText('.seg.ltype')),'editing keeps the saved storage');
    await page.click('.seg.ltype button:has-text("REFRIGERATED")'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>curSkid().lines.find(l=>l.job==='601777').type==='REFRIGERATED' && !skidTypes(curSkid()).both),'one job switched to Refrigerated');
    await page.evaluate(id=>openLine(id), fid); await page.waitForTimeout(150); await page.click('.seg.ltype button:has-text("FROZEN")'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    const sid=await page.evaluate(async()=>{ const s=curSkid(); S.modal={type:'check',by:'Walter'}; await lockSkid(); S.modal=null; return s.id; }); await page.waitForTimeout(400);
    const d=await page.evaluate(id=>{ const d=shiftData(S.day); const c=d.counted.find(c=>c.s.id===id); return {fz:c.lines.filter(l=>lineType(c.s,l)==='FROZEN').length, jobs:d.jobs.filter(j=>j.job==='601777'||j.job==='603699').map(j=>j.job+':'+j.type).sort().join(',')}; }, sid);
    ok(d.jobs.includes('601777:FROZEN') && d.jobs.includes('603699:REFRIGERATED'),'Cases by job #: each job under its own storage: '+d.jobs);
    ok(await page.evaluate(()=>/Frozen \+ Refrigerated/.test(skidMsg(curSkid()))),'Teams line says Frozen + Refrigerated');
    ok(await page.isVisible('button.teams:has-text("Send to Teams")'),'sent Today\'s Pick has a Send to Teams button');
    if(process.env.RETSHOT) require('fs').writeFileSync('/tmp/tp_report.png', Buffer.from((await page.evaluate(()=>drawSkidReport(curSkid()).toDataURL('image/png'))).split(',')[1],'base64'));
    await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(200);
    ok(await page.evaluate(()=>[...document.querySelectorAll('.tile')].some(t=>t.querySelector('.tband2'))),'home tile shows split FROZEN | REFRIG. band'); }
  // Teams update popup after Final check & lock, and the report image
  { await page.evaluate(()=>{ window.__noSentPopup=false; S.modal=null; goHome(); }); await page.waitForTimeout(200);
    await page.click('.newtile'); await page.waitForTimeout(150); await page.click('.seg.kind4 button:has-text("MIXED")'); await page.click('.typebtn.frozen'); await page.waitForTimeout(300);
    for(const [j,p,c] of [['604595','BEEF FAJITA TEAMS',22],['601755','BEEF DICED TEAMS',18]]){ await page.click('button:has-text("Add job / product")'); await page.fill('#fJob',j); await page.fill('#fProd',p); await page.fill('#fCs',String(c)); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300); }
    await page.click('button.retadd').catch(()=>{});
    if(await page.isVisible('.sheet')) await page.click('.sheet >> button:text-is("Cancel")').catch(()=>{});
    await page.click('button:has-text("Final check & lock")'); await page.waitForTimeout(200);
    await page.evaluate(()=>{ document.querySelectorAll('.sheet input[type=checkbox]').forEach(b=>{ if(!b.checked) b.click(); }); });
    const who=await page.$('#whoInp'); if(who){ await page.fill('#whoInp','Walter'); }
    await page.evaluate(()=>{ S.modal.by=S.modal.by||'Walter'; }); await page.evaluate(()=>lockSkid()); await page.waitForTimeout(400);
    ok(await page.evaluate(()=>S.modal&&S.modal.type==='sentnow'),'after lock: "Send update to Teams?" popup');
    ok(await page.isVisible('.sheet >> button:has-text("Send update to Teams")') && await page.isVisible('.sheet >> button:has-text("Print skid sheet")'),'popup has Teams + Print');
    const msg=await page.evaluate(()=>skidMsg(curSkid())); ok(/^Skid \d+ · Mixed · Frozen · 40 cs sent \d+:\d\d [ap]m$/.test(msg),'message line: '+msg);
    const sz=await page.evaluate(()=>{ const c=drawSkidReport(curSkid()); return [c.width,c.height]; }); ok(sz[0]===900 && sz[1]>400,'report image drawn '+sz);
    const f=await page.evaluate(()=>{ const f=skidReportFile(curSkid()); return [f.type,f.size>5000,f.name]; }); ok(f[0]==='image/png' && f[1] && / report\.png$/.test(f[2]),'report file is a PNG: '+f[2]);
    if(process.env.RETSHOT) require('fs').writeFileSync('/tmp/teams_report.png', Buffer.from((await page.evaluate(()=>drawSkidReport(curSkid()).toDataURL('image/png'))).split(',')[1],'base64'));
    await page.click('.sheet >> button:text-is("Not now")'); await page.waitForTimeout(150);
    ok(await page.evaluate(()=>!S.modal),'"Not now" closes it');
    await page.evaluate(()=>{ window.__noSentPopup=true; }); }
  // PARTIAL skid: works like Full, labelled Partial
  { await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(200);
    await page.click('.newtile'); await page.waitForTimeout(150);
    ok(await page.isVisible('.seg.kind4 button:has-text("PARTIAL")'),'new skid offers PARTIAL');
    await page.click('.seg.kind4 button:has-text("PARTIAL")'); await page.click('.typebtn.refr'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>isFull(curSkid()) && isPartial(curSkid())),'partial skid is a full skid marked partial');
    if(!(await page.isVisible('#fJob'))){ await page.click('button:has-text("Add the job # and cases")'); await page.waitForTimeout(150); }
    await page.fill('#fJob','665507'); await page.fill('#fProd','STEAK SIRLOIN PART TEST'); await page.fill('#fCs','8'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(400);
    ok(await page.isVisible('button.retadd'),'partial skid can carry return boxes too');
    ok(/Partial Skid \d+ REFRIGERATED/.test(await page.evaluate(()=>fileName(curSkid()))),'file name says Partial Skid');
    await page.click('.seg.kind4.small button:text-is("Full")'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>isFull(curSkid()) && !isPartial(curSkid())),'can switch Partial → Full');
    await page.click('.seg.kind4.small button:text-is("Partial")'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>isPartial(curSkid())),'can switch Full → Partial');
    const pid=await page.evaluate(async()=>{ const s=curSkid(); S.modal={type:'check',by:'Walter'}; await lockSkid(); return s.id; }); await page.waitForTimeout(300);
    ok(await page.evaluate(id=>{ const c=shiftData(S.day).counted.find(c=>c.s.id===id); return c && c.cs===8; }, pid),'partial counts like full (8 cs)');
    ok(await page.evaluate(()=>{ drawSummaryPages(S.date,S.day); return true; }),'report draws with FULL & PARTIAL table');
    // edit tracking: Partial ↔ Full and return toggles must make a new version; cancel restores Partial
    await page.evaluate(id=>openSkid(id), pid); await page.waitForTimeout(150);
    await page.evaluate(async()=>{ await unlockSkid('Walter'); }); await page.waitForTimeout(200);
    await page.evaluate(async()=>{ await setKind('full'); }); await page.waitForTimeout(200);
    ok(await page.evaluate(id=>{ const c=shiftData(S.day).counted.find(c=>c.s.id===id); return c && isPartial(c.s); }, pid),'while editing, report still shows the sent kind (Partial)');
    await page.evaluate(async()=>{ await cancelEdit(); }).catch(async()=>{ await page.click('button:has-text("Cancel edit")'); }); await page.waitForTimeout(250);
    ok(await page.evaluate(()=>isPartial(curSkid()) && curSkid().status==='sent'),'cancel edit puts Partial back');
    await page.evaluate(async()=>{ await unlockSkid('Walter'); await setKind('full'); S.modal={type:'check',by:'Walter'}; await lockSkid(); }); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>curSkid().version===2 && !isPartial(curSkid()) && /Partial → Full/.test(JSON.stringify(curSkid().history||curSkid().hist||[]))),'Partial → Full is a real change (v2)');
    const l0=await page.evaluate(()=>curSkid().lines[0].id);
    await page.evaluate(async(id)=>{ await unlockSkid('Walter'); }, l0); await page.waitForTimeout(150);
    await page.evaluate(id=>openLine(id), l0); await page.waitForTimeout(150); await page.check('#fRet'); await page.waitForTimeout(150); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    await page.evaluate(async()=>{ S.modal={type:'check',by:'Walter'}; await lockSkid(); }); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>curSkid().version===3 && /marked RETURN/.test(JSON.stringify(curSkid().history||curSkid().hist||[]))),'marking a line as return makes v3');
    await page.evaluate(async()=>{ await unlockSkid('Walter'); const l=curSkid().lines[0]; S.modal={type:'line',lineId:l.id,draft:{...l,ret:''}}; await saveLine(); await setKind('partial'); S.modal={type:'check',by:'Walter'}; await lockSkid(); }); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>curSkid().version===4 && isPartial(curSkid()) && !curSkid().lines[0].ret),'back to Partial, not a return (v4)');

    await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(200);
    ok(await page.evaluate(()=>[...document.querySelectorAll('.tile')].some(t=>/PARTIAL/.test(t.innerText)&&/665507/.test(t.innerText))),'tile shows PARTIAL');
    await page.click('.newtile'); await page.waitForTimeout(150);
    ok(await page.evaluate(()=>S.modal.kind==='partial'),'new skid remembers Partial as last kind'); await page.click('.sheet >> button:text-is("Cancel")'); }
  // FULL skid + a few return boxes from yesterday on the same pallet
  { await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(200);
    await page.click('.newtile'); await page.waitForTimeout(150); await page.click('.seg.kind4 button:has-text("FULL")'); await page.click('.typebtn.frozen'); await page.waitForTimeout(300);
    if(!(await page.isVisible('#fJob'))){ await page.click('button:has-text("Add the job # and cases")'); await page.waitForTimeout(150); }
    await page.fill('#fJob','601755'); await page.fill('#fProd','BEEF DICED FULL TEST'); await page.fill('#fCs','40'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(400);
    ok(await page.isVisible('button.retadd'),'full skid offers "Add return boxes"');
    await page.click('button.retadd'); await page.waitForTimeout(150);
    ok(await page.isChecked('#fRet'),'return box already ticked');
    await page.fill('#fJob','604595'); await page.fill('#fProd','BEEF FAJITA RET TEST'); await page.fill('#fCs','3'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(400);
    ok(await page.evaluate(()=>curSkid().lines.length===2 && curSkid().lines.some(l=>l.job==='604595'&&l.ret)),'full skid holds a different job # as a return');
    await page.click('button.retadd'); await page.waitForTimeout(150);
    await page.fill('#fJob','601755'); await page.fill('#fProd','BEEF DICED FULL TEST'); await page.fill('#fCs','5');
    const d3=await page.evaluate(()=>addDays(S.date,-3)); await page.fill('#fRetD', d3); await page.dispatchEvent('#fRetD','change');
    await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(400);
    ok(await page.evaluate(d3=>curSkid().lines.some(l=>l.job==='601755'&&l.ret===d3), d3),'return date can be changed (3 days back)');
    const sl=await page.evaluate(()=>curSkid().lines.find(l=>l.job==='601755'&&l.ret).id); await page.evaluate(id=>openLine(id), sl); await page.waitForTimeout(150);
    await page.fill('#fRetD', await page.evaluate(()=>S.date)); await page.dispatchEvent('#fRetD','change'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    ok(/must be before/.test(await page.innerText('#lineErr')),'return date of today is refused');
    await page.fill('#fRetD', await page.evaluate(()=>addDays(S.date,-7))); await page.dispatchEvent('#fRetD','change'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>curSkid().lines.some(l=>l.job==='601755'&&l.ret===addDays(S.date,-7))),'return date can be edited later (a week back)');
    ok(await page.evaluate(()=>{ const ls=curSkid().lines.filter(l=>l.job==='601755'); return ls.length===2 && ls.some(l=>!l.ret&&l.cases==='40') && ls.some(l=>l.ret&&l.cases==='5'); }),'same job # as return on a full skid: own line, today\'s 40 not changed');
    await page.click('button.retadd'); await page.waitForTimeout(150); await page.uncheck('#fRet'); await page.waitForTimeout(150);
    await page.fill('#fJob','604411'); await page.fill('#fProd','X'); await page.fill('#fCs','2'); await page.click('.sheet >> button:text-is("Save")'); await page.waitForTimeout(300);
    ok(await page.isVisible('#lineErr') && /Not today's production/.test(await page.innerText('#lineErr')),'a second job # of today is still refused on a full skid');
    await page.click('.sheet >> button:text-is("Cancel")'); await page.waitForTimeout(150);
    const sid=await page.evaluate(()=>{ const s=curSkid(); s.status='sent'; s.sentAt=Date.now(); s.lockedAt=Date.now(); return s.id; });
    const r=await page.evaluate(id=>{ const d=shiftData(S.day); const c=d.counted.find(c=>c.s.id===id); return {cs:c.cs, ret:d.returns.filter(x=>x.job==='604595').reduce((a,x)=>a+x.cs,0), same:d.returns.filter(x=>x.job==='601755'&&x.num===c.s.num).reduce((a,x)=>a+x.cs,0), job:d.jobs.filter(j=>j.job==='601755'&&j.type==='FROZEN').reduce((a,j)=>a+j.cs,0)}; }, sid);
    ok(r.same===5,'same-job return goes to RETURNS (5 cs): '+JSON.stringify(r));
    ok(r.cs===40 && r.ret===3,'full skid counts 40 for today, 3 go to RETURNS: '+JSON.stringify(r));
    if(process.env.RETSHOT){ const pngs=await page.evaluate(()=>{ SHOW_WORK=false; const p=drawSummaryPages(S.date,S.day); SHOW_WORK=true; return p.map(c=>(c.canvas||c).toDataURL('image/png')); }); pngs.forEach((u,i)=>require('fs').writeFileSync('/tmp/sum_'+i+'.png', Buffer.from(u.split(',')[1],'base64'))); }
    await page.evaluate(()=>{ S.modal=null; goHome(); }); await page.waitForTimeout(200);
    ok(await page.evaluate(()=>[...document.querySelectorAll('.tile')].some(t=>/601755/.test(t.innerText)&&/2 RETURN/.test(t.innerText))),'full tile shows its job # + "2 RETURN"'); }
  console.log(fails.length?'FAILED '+fails.length:'ALL PASS'); srv.close(); await b.close(); process.exit(fails.length?1:0);
})();
