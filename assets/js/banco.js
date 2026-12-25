/* Guarda tudo no IndexedDB deste aparelho. O exemplo usa outro banco, para nunca se misturar com dados reais. */
(function () {
  'use strict';
  let db;
  const pr = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const fim = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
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
    salvarRegistro(r, fotos) {
      const tx = db.transaction(['registros', 'fotos'], 'readwrite');
      (fotos || []).forEach(f => tx.objectStore('fotos').put(f.blob, f.id));
      tx.objectStore('registros').put(r); return fim(tx);
    },
    foto: id => pr(db.transaction('fotos').objectStore('fotos').get(id)),
    idsFotos: () => pr(db.transaction('fotos').objectStore('fotos').getAllKeys()),
    async trocarTudo(c, regs, fotos) {
      const tx = db.transaction(['config', 'registros', 'fotos'], 'readwrite');
      ['config', 'registros', 'fotos'].forEach(s => tx.objectStore(s).clear());
      if (c) tx.objectStore('config').put(c, 'tudo');
      regs.forEach(r => tx.objectStore('registros').put(r));
      fotos.forEach(f => tx.objectStore('fotos').put(f.blob, f.id));
      return fim(tx);
    }
  };
})();
