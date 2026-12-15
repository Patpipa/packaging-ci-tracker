// v205.110: "Not in yet" status + arrival joins the planned stop that is on.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(__dirname+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(path.join(__dirname,'prelude.js'),'utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, bad=[], o={}; const ok=(n,c,i)=>{ if(!c) bad.push(n+(i!==undefined?' '+JSON.stringify(i):'')); }; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false);
    await crewStPick('Stanley','late'); await crewStPick('Winston','late');
    ok('late1', isLateNow('Stanley') && crewStatusOf('Stanley').late, effectiveLog(T,'Stanley'));
    ok('lateFromStart', effectiveLog(T,'Stanley')[0].at==='08:00' || effectiveLog(T,'Stanley')[0].at==='07:55', effectiveLog(T,'Stanley'));
    Router.go('crew'); crewSec='setup'; render(); await new Promise(r=>setTimeout(r,50));
    o.sel = [...document.querySelectorAll('select')].map(s=>s.options[s.selectedIndex] && s.options[s.selectedIndex].text).filter(t=>/Not in yet/.test(t)).length;
    ok('selShows', o.sel>=1, o.sel);
    H.at('08:00'); await H.start('Variovac 1',['Mandy','Harpreet']);
    H.at('08:05'); allLineSetup = {reason:'Scheduled Stretching', other:'', machines:['Variovac 1']}; await startAllLineStop();
    ok('cpOpen', !!openCrewPlanned(), dayLogFor(T).crewPlanned);
    H.at('08:09'); await crewStPick('Stanley','here'); ok('arriveCard', !!arriveSetup); render(); await new Promise(r=>setTimeout(r,50));
    o.btn = [...document.querySelectorAll('button')].map(x=>x.innerText).find(t=>/Join/i.test(t)); ok('joinBtn', /stretching/i.test(o.btn||''), o.btn);
    const pn = plannedNow(); await saveArrive(pn.w);
    ok('stanleyIn', !isLateNow('Stanley') && !crewStatusOf('Stanley').late, effectiveLog(T,'Stanley'));
    o.log = effectiveLog(T,'Stanley');
    H.at('08:15'); await endCrewPlanned(); if(openAllLineStops().length) await resumeAllLineStop(openAllLineStops()[0].id);
    // no planned stop open: Winston arrives, only Here / Send somewhere
    H.at('08:30'); await crewStPick('Winston','here'); ok('noPlanned', !plannedNow()); await saveArrive('__none'); ok('winIn', !isLateNow('Winston'));
    const pd = personDay(T).people.find(q=>q.name==='Stanley'); o.segs = pd && pd.segs.map(s=>[s.a,s.b,s.k]);
    return {o, bad}; });
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(!R.bad.length && !errs.length ? 'PASS':'FAIL'); await b.close(); })();
