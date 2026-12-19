(function(){
  const store = {}; const subs = {};
  function snap(id){ const d = store[id]; return {exists: !!d, data: ()=>d, id}; }
  function docRef(id){ return {id,
    get: async()=>snap(id),
    set: async(data)=>{ store[id] = data; (subs[id]||[]).forEach(f=>setTimeout(()=>f(snap(id)),0)); },
    onSnapshot: (cb)=>{ (subs[id]=subs[id]||[]).push(cb); setTimeout(()=>cb(snap(id)),0); return ()=>{ subs[id]=subs[id].filter(f=>f!==cb); }; } }; }
  const refs={}; const ref=id=>refs[id]||(refs[id]=docRef(id));
  const db = { enablePersistence: async()=>{}, collection: ()=>({ doc: ref }),
    runTransaction: async(fn)=>{ const writes=[]; const t={ get: r=>r.get(), set:(r,d)=>writes.push([r,d]) }; const out=await fn(t); for(const [r,d] of writes) await r.set(d); return out; } };
  window.__fbstore = store;
  store.productLibrary = {data: JSON.stringify([{id:'603630',name:'Earls Sirloin 6oz'},{id:'604411',name:'Chicken Fajita Strips'}])};
  window.firebase = { initializeApp(){}, firestore: ()=>db, auth: ()=>({ onAuthStateChanged(cb){ setTimeout(()=>cb({uid:'t', email:'t@t'}),0); }, signOut: async()=>{}, signInWithEmailAndPassword: async()=>{} }) };
})();
