/* Guarda tudo no IndexedDB deste aparelho. O exemplo e cada conta usam bancos separados, para nunca se misturarem. */
(function () {
  'use strict';
  let db;
  const pr = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const fim = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
  /* A foto é guardada em bytes, não em Blob: o Safari recusa Blob no IndexedDB em aba privada. Foto antiga, em Blob, continua abrindo. */
  const bytes = b => b.arrayBuffer ? b.arrayBuffer() : new Response(b).arrayBuffer();
  const embalar = l => Promise.all((l || []).map(async f => ({ id: f.id, d: { tipo: f.blob.type || 'image/jpeg', bytes: await bytes(f.blob) } })));
  const abrirFoto = d => !d || d instanceof Blob ? d : new Blob([d.bytes], { type: d.tipo });
  window.BANCO = {
    async abrir(nome) {
      const r = indexedDB.open(nome, 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('config'); d.createObjectStore('registros', { keyPath: 'id' }); d.createObjectStore('fotos'); d.createObjectStore('nuvem'); };
      const novo = await pr(r); if (db) db.close(); db = novo; db.onversionchange = () => novo.close();
    },
    config: () => pr(db.transaction('config').objectStore('config').get('tudo')),
    salvarConfig(c) { const tx = db.transaction('config', 'readwrite'); tx.objectStore('config').put(c, 'tudo'); return fim(tx); },
    registros: () => pr(db.transaction('registros').objectStore('registros').getAll()),
    /* o que veio da conta entra junto com a marca de "já está na conta" (só existe no banco de cada conta) */
    marca: k => pr(db.transaction('nuvem').objectStore('nuvem').get(k)),
    async marcas(ini) {
      const s = db.transaction('nuvem').objectStore('nuvem'), f = IDBKeyRange.bound(ini, ini + '\uffff'), [k, v] = await Promise.all([pr(s.getAllKeys(f)), pr(s.getAll(f))]);
      return new Map(k.map((x, i) => [x.slice(ini.length), v[i]]));
    },
    async daConta({ config, regs, marcas }) {
      const tx = db.transaction(['config', 'registros', 'nuvem'], 'readwrite');
      if (config) tx.objectStore('config').put(config, 'tudo');
      (regs || []).forEach(r => tx.objectStore('registros').put(r));
      Object.entries(marcas || {}).forEach(([k, v]) => tx.objectStore('nuvem').put(v, k)); return fim(tx);
    },
    /* depois de restaurar uma cópia: esquece o que já veio, para a conta devolver tudo de novo */
    esquecerVindos() { const tx = db.transaction('nuvem', 'readwrite'), s = tx.objectStore('nuvem'); s.delete('cursor'); s.delete(IDBKeyRange.bound('r:', 'r:\uffff')); return fim(tx); },
    async guardarFoto(id, blob) { const [f] = await embalar([{ id, blob }]), tx = db.transaction(['fotos', 'nuvem'], 'readwrite'); tx.objectStore('fotos').put(f.d, id); tx.objectStore('nuvem').put(1, 'f:' + id); return fim(tx); },
    /* tudo o que está em outro banco deste aparelho, sem trocar o que está aberto */
    async espiar(nome) {
      const r = indexedDB.open(nome, 1); let novo = false; r.onupgradeneeded = () => { novo = true; r.transaction.abort(); };
      let d; try { d = await pr(r); } catch (e) { if (novo) return null; throw e; }
      try {
        const tx = d.transaction(['config', 'registros', 'fotos']), [c, regs, ids, fotos] = await Promise.all([pr(tx.objectStore('config').get('tudo')), pr(tx.objectStore('registros').getAll()), pr(tx.objectStore('fotos').getAllKeys()), pr(tx.objectStore('fotos').getAll())]);
        return c ? { config: c, registros: regs, fotos: ids.map((id, i) => ({ id, blob: abrirFoto(fotos[i]) })) } : null;
      } finally { d.close(); }
    },
    apagar: nome => new Promise((ok, no) => { if (db && db.name === nome) { db.close(); db = null; } const r = indexedDB.deleteDatabase(nome); r.onsuccess = () => ok(); r.onerror = () => no(r.error); r.onblocked = () => ok(); }),
    /* registro e foto entram juntos: ou grava os dois, ou nenhum */
    async salvarRegistro(r, fotos) {
      const l = await embalar(fotos), tx = db.transaction(['registros', 'fotos'], 'readwrite');
      l.forEach(f => tx.objectStore('fotos').put(f.d, f.id));
      tx.objectStore('registros').put(r); return fim(tx);
    },
    foto: async id => abrirFoto(await pr(db.transaction('fotos').objectStore('fotos').get(id))),
    idsFotos: () => pr(db.transaction('fotos').objectStore('fotos').getAllKeys()),
    async trocarTudo(c, regs, fotos) {
      const l = await embalar(fotos), tx = db.transaction(['config', 'registros', 'fotos'], 'readwrite');
      ['config', 'registros', 'fotos'].forEach(s => tx.objectStore(s).clear());
      if (c) tx.objectStore('config').put(c, 'tudo');
      regs.forEach(r => tx.objectStore('registros').put(r));
      l.forEach(f => tx.objectStore('fotos').put(f.d, f.id));
      return fim(tx);
    },
    /* só a aba privada do Safari recusa um Blob; o teste é desfeito e não deixa nada gravado */
    recusaBlob: () => new Promise(ok => {
      try {
        const tx = db.transaction('fotos', 'readwrite'), r = tx.objectStore('fotos').put(new Blob(['x']), 'teste');
        r.onsuccess = () => { ok(false); try { tx.abort(); } catch (e) { /* já terminou */ } };
        r.onerror = e => { e.preventDefault(); ok(true); try { tx.abort(); } catch (x) { /* já terminou */ } };
        tx.onabort = () => ok(true);
      } catch (e) { ok(true); }
    })
  };
})();
