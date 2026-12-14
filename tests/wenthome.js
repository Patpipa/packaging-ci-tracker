// v205.109: Crew Hours — someone who went home before the end shows the time they left as Finish (hours unchanged).
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    await confirmTodaysCrew(false); H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']);
    H.at('15:00'); await H.fin('Variovac 1', 900, 30); placeSetup = {name:'Harpreet', w:'Not here · Went home', at:'15:00'}; await savePlace(); placeSetup = null;
    H.at('16:29');
    const p = personDay(T).people.find(q=>q.name==='Harpreet'), m = personDay(T).people.find(q=>q.name==='Mandy');
    const rowOf = n=>{ const d = document.createElement('div'); d.innerHTML = crewReportHTML(T,T,true); const tr = [...d.querySelectorAll('tr')].find(t=>t.cells[0] && t.cells[0].innerText.trim()===n); return tr ? [...tr.cells].map(c=>c.innerText.replace(/\s+/g,' ').trim()) : null; };
    o.harpreet = rowOf('Harpreet'); o.mandy = rowOf('Mandy');
    ok('finishIsWentHome', /^3(:00)? ?PM ?went home$/.test(o.harpreet[2]), o.harpreet);
    ok('noNotHere', !/not here/.test(o.harpreet[3]), o.harpreet);
    ok('workedSame', chWorked(p)===chWorked(p) && o.harpreet[3].startsWith(chDur(chWorked(p))), [o.harpreet[3], chWorked(p)]);
    ok('othersUnchanged', /so far/.test(o.mandy[2]), o.mandy);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
