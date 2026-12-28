/* Guarda tudo no IndexedDB deste aparelho. O exemplo usa outro banco, para nunca se misturar com dados reais. */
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
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('config'); d.createObjectStore('registros', { keyPath: 'id' }); d.createObjectStore('fotos'); };
      db = await pr(r);
    },
    config: () => pr(db.transaction('config').objectStore('config').get('tudo')),
    salvarConfig(c) { const tx = db.transaction('config', 'readwrite'); tx.objectStore('config').put(c, 'tudo'); return fim(tx); },
    registros: () => pr(db.transaction('registros').objectStore('registros').getAll()),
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
