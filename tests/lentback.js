// v205.111: lent crew can be moved back from the crew list / Live floor without going to Setup.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false);
    await setCrewDay('Stanley', {st:'lent', dept:'Warehouse'});      // all day, from Setup
    H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']);
    H.at('09:00'); await sendNamesTo(['Winston'], 'Lent · Burger Room');  // part of the day, from the crew list
    ok('lentBoth', isLentNow('Stanley') && isLentNow('Winston'));
    H.at('10:30'); Router.go('crew'); crewSec='list'; render(); await new Promise(r=>setTimeout(r,50));
    crewSheet = {n:'Stanley'}; render(); await new Promise(r=>setTimeout(r,50));
    o.sheet = /Back to packaging/i.test(document.body.innerText) && /Move to a line/i.test(document.body.innerText) && !/change that in Crew Setup/i.test(document.body.innerText);
    ok('sheetOpen', o.sheet);
    await crewSheetGo('Cleaning' && PLACES.find(p=>p.w.startsWith('Clean-up · ')).w);
    ok('stanleyMoved', !isLentNow('Stanley') && String(whereOf('Stanley')).startsWith('Clean-up'), whereOf('Stanley'));
    crewSheet = {n:'Winston'}; render(); await lentBackFree('Winston');
    ok('winstonBack', !isLentNow('Winston'), whereOf('Winston'));
    H.at('11:00');
    const seg = n=>personDay(T).people.find(q=>q.name===n).segs.map(s=>[s.a,s.b,s.k]);
    o.stanley = seg('Stanley'); o.winston = seg('Winston');
    ok('stanleyLent', o.stanley[0][0]===480 && o.stanley[0][1]===630 && /Warehouse|Lent/.test(o.stanley[0][2]), o.stanley);
    ok('winstonLent', o.winston.some(s=>s[0]===540 && s[1]===630 && /Burger|Lent/.test(s[2])), o.winston);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
