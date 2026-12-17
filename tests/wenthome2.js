// v205.127: no doubled Went home after removing/cancelling later time; Lead Hand going home ends their On line time.
const { chromium } = require('playwright'); const fs=require('fs'); const TD=__dirname;
(async()=>{ const b = await chromium.launch(); const page = await (await b.newContext()).newPage(); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); page.on('dialog', d=>d.accept());
  await page.route('**/*', r=>{ const u=r.request().url(); if(u.includes('firebase-app-compat')) return r.fulfill({body: fs.readFileSync(TD+'/fakefb.js','utf8'), contentType:'application/javascript'}); if(u.startsWith('file:')) return r.continue(); return r.fulfill({body:'',contentType:'application/javascript'}); });
  await page.goto('file://'+process.argv[2]); await page.waitForTimeout(1200); await page.addScriptTag({content: fs.readFileSync(TD+'/prelude.js','utf8')});
  const R = await page.evaluate(async()=>{ const H = await window.__P(); const T=H.T, o={}; window.confirm=()=>true;
    H.at('07:55'); await confirmTodaysCrew(false);
    const L = n=>JSON.stringify((dayLogFor(T).where||{})[n]);
    // A: Lead Hand On line (button), then quick going home
    H.at('14:00'); await startOffline('Lead Hand'); await H.sync();
    H.at('16:13'); homeQuick={open:true,arm:'Lead Hand'}; const i = homeQuickNames().indexOf('Lead Hand'); o.Ai = i; if(i>-1) await tapHomeQuick(i); await H.sync(); H.at('16:14'); await H.sync(); render(); await H.sync();
    o.A = L('Lead Hand');
    // B: Yield on a machine then off (2:36 off), then end-of-day went home with confirmGoHome
    H.at('14:12'); await H.start('Variovac 3',['Mandy','Yield Operator']); H.at('14:36'); liveStaffSetup={machine:'Variovac 3', employees:1, names:['Mandy']}; await confirmStaffChange(); await H.sync();
    H.at('16:13'); openGoHome(); goHome.sel = ['Yield Operator']; goHome.at='16:13'; await confirmGoHome(); await H.sync(); H.at('16:15'); render(); await H.sync();
    o.B = L('Yield Operator'); o.Boff = JSON.stringify((dayLogFor(T).offline||[]));
    // C: crew member Stanley quick home
    H.at('16:13'); homeQuick={open:true,arm:'Stanley'}; const j = homeQuickNames().indexOf('Stanley'); if(j>-1) await tapHomeQuick(j); H.at('16:16'); await H.sync(); render(); await H.sync(); o.C = L('Stanley');
    // D: Lead Hand went home 16:13, End Shift-like shiftEnd 16:13, later put on a test run 22:00, then that move removed
    { const d = ensureDayLog(T); d.where['Lead Hand'] = [{at:'14:12',w:'Variovac 3'},{at:'14:36',w:''},{at:'16:13',w:'Not here · Went home'}]; d.place['Lead Hand'] = {w:'Not here · Went home', at:'16:13'}; d.offline = (d.offline||[]).filter(x=>x.role!=='Lead Hand'); d.shiftEnd = '16:13'; await Store.saveDayLog(); }
    H.at('22:00'); await H.start('Variovac 2',['Lead Hand']); H.at('22:02'); await cancelLiveRun('Variovac 2'); await H.sync();
    o.D1 = L('Lead Hand'); const lg = dayLogFor(T).where['Lead Hand']; await removeCrewMove('Lead Hand', lg.findIndex(e=>e.w==='Variovac 2')); H.at('22:03'); await H.sync(); render(); await H.sync();
    o.D2 = L('Lead Hand'); o.Dw = whereOf('Lead Hand');
    return o; });
  const off = JSON.parse(R.Boff); const pass = /"16:13","w":"Not here · Went home"\}\]$/.test(R.D2) && R.Dw==='Not here · Went home' && off.find(x=>x.role==='Lead Hand').end==='16:13' && !errs.length;
  console.log(JSON.stringify(R)); console.log(errs.join('|')||'no page errors'); console.log(pass?'PASS':'FAIL'); await b.close(); })();
