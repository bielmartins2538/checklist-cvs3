/* Conta da Soluções A&B: leva o checklist do aparelho para a conta e traz o dos outros aparelhos.
 * O app grava sempre primeiro no aparelho e funciona sem internet; aqui só se copia nos dois sentidos.
 * Tabelas e regras de acesso: banco/checklist.sql. O banco guarda tudo criptografado e só responde por funções (supabase/criptografia.sql, no site). Cada conta tem o seu banco também no aparelho (checklist-cvs3-<id>). */
(function () {
  'use strict';
  const URL_ = 'https://mcpdhiulbminfylyyutk.supabase.co', CHAVE = 'sb_publishable_p8qVVGkykLj0-jb9IUQdlQ_Sh_yLft_'; // chave pública: quem protege são as regras do banco
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js', SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
  const GUARDA = 'cvs3:conta', SESSAO = 'cvs3:auth'; // sessão separada da das Fichas: o tablet da cozinha não abre as fichas do dono
  const BALDE = 'checklist-fotos', SO_AQUI = ['aviso', 'ultimaCopia', 'papelEtq', 'soEtq'], PAGINA = 500;

  const ler = () => { try { const c = JSON.parse(localStorage.getItem(GUARDA)); return c && c.uid ? c : null; } catch (e) { return null; } };
  let conta = ler(), sb = null, carregando = null, estado = conta ? 'salvo' : 'sem', faltam = 0, app = null, relogio = null, rodando = null, denovo = false, geracao = 0;
  let mem = { base: null, cursor: null }; // de onde ESTA aba parou: outra aba aberta não engana a junção
  const semRede = e => navigator.onLine === false || /failed to fetch|networkerror|load failed|network request|fetch failed|timeout|Biblioteca/i.test(String((e && e.message) || e)) || (e && e.name === 'AuthRetryableFetchError');
  const mudar = (e, n) => { const antes = estado + faltam; estado = e; if (n != null) faltam = n; if (app && antes !== estado + faltam) app.estado(); };

  function cliente() {
    if (sb) return Promise.resolve(sb);
    return carregando = carregando || new Promise((ok, no) => {
      const criar = () => { sb = window.supabase.createClient(URL_, CHAVE, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: SESSAO } }); ok(sb); };
      if (window.supabase) return criar();
      const s = document.createElement('script'); s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
      s.onload = criar; s.onerror = () => { s.remove(); carregando = null; no(new Error('Biblioteca não carregou')); }; document.head.append(s);
    });
  }
  const certo = r => { if (r.error) throw r.error; return r.data; };

  async function entrar(email, senha) {
    let u;
    try { u = certo(await (await cliente()).auth.signInWithPassword({ email, password: senha })).user; }
    catch (e) {
      const m = String(e.message || e);
      throw new Error(/invalid login/i.test(m) ? 'E-mail ou senha incorretos.' : /not confirmed/i.test(m) ? 'Confirme o seu e-mail pelo link que enviamos antes de entrar.' : /rate limit|too many/i.test(m) ? 'Muitas tentativas seguidas. Espere alguns minutos.' : semRede(e) ? 'Sem internet. Para entrar na conta é preciso estar conectado.' : 'Não consegui entrar agora. Tente de novo em instantes.');
    }
    if (conta && conta.uid !== u.id) { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); throw new Error('Este aparelho está na conta ' + conta.email + '. Saia dela antes, em Mais, Ajustes.'); }
    const nova = !conta; conta = { uid: u.id, email: u.email || email }; localStorage.setItem(GUARDA, JSON.stringify(conta)); mudar('salvando', 0);
    return nova;
  }
  async function sair() {
    geracao++; clearTimeout(relogio); if (rodando) await rodando.catch(() => {});
    try { await (await cliente()).auth.signOut({ scope: 'local' }); } catch (e) { /* sem internet: a sessão sai deste aparelho do mesmo jeito */ }
    localStorage.removeItem(SESSAO); localStorage.removeItem(GUARDA); conta = null; mudar('sem', 0);
  }

  const marcaDe = new WeakMap(); // registro nunca é alterado no lugar, então a marca vale enquanto o objeto existir
  function marca(r) {
    let m = marcaDe.get(r); if (m) return m; const t = R.canon(r); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    m = (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length; marcaDe.set(r, m); return m;
  }
  const deTodos = c => { const o = Object.assign({}, c); SO_AQUI.forEach(k => delete o[k]); return o; };
  const fotosDe = r => [r.fotoId, r.correcao && r.correcao.fotoId].filter(Boolean);

  async function config(vale) {
    for (let i = 0; i < 5; i++) {
      const base = mem.base, topo = certo(await sb.rpc('checklist_config_ler', { p_tendo: base ? base.em : null }))[0];
      const la = topo && topo.dados ? topo : null; // sem dados: é a mesma versão que este aparelho já tem
      if (!vale()) return false;
      if (la) {
        // daqui até trocar no app não há espera: nada que a pessoa grave no meio se perde
        const aqui = app.config(), junto = aqui ? R.juntar3(base && base.dados, deTodos(aqui), la.dados) : la.dados;
        mem.base = { dados: JSON.parse(JSON.stringify(la.dados)), em: la.atualizado_em };
        await app.trazerConfig(junto, { config: mem.base }, SO_AQUI);
        if (!vale()) return false;
      }
      const c = app.config(); if (!c) return true;
      const b = mem.base, envio = JSON.parse(JSON.stringify(deTodos(c)));
      if (b && R.canon(b.dados) === R.canon(envio)) return true;
      const em = certo(await sb.rpc('checklist_config_gravar', { p_dados: envio, p_base: b ? b.em : null }));
      if (!vale()) return false;
      if (em) { mem.base = { dados: envio, em }; await BANCO.daConta({ marcas: { config: mem.base } }); return true; }
      // outro aparelho gravou antes: volta, junta e tenta de novo
    }
    throw new Error('A configuração mudou em outro aparelho várias vezes seguidas.');
  }

  async function registros(vale) {
    const feitas = await BANCO.marcas('r:'), cursor = mem.cursor;
    let em = cursor ? new Date(Date.parse(cursor) - 12e4).toISOString() : null, id = '', ultimo = cursor; // volta 2 min: gravações que terminaram fora de ordem
    for (;;) {
      const l = certo(await sb.rpc('checklist_registros_ler', { p_em: em, p_id: id || null, p_limite: PAGINA })); if (!vale()) return false;
      const aqui = new Map(app.registros().map(r => [r.id, r])), novos = [], marcas = {};
      l.forEach(x => {
        const m = marca(x.dados), a = aqui.get(x.id); marcas['r:' + x.id] = m; if (!ultimo || Date.parse(x.atualizado_em) > Date.parse(ultimo)) ultimo = x.atualizado_em;
        if (!a) novos.push(x.dados);
        else if (marca(a) !== m) { const j = feitas.get(x.id) === marca(a) ? x.dados : R.juntarRegistro(a, x.dados); if (marca(j) !== marca(a)) novos.push(j); }
        feitas.set(x.id, m);
      });
      if (ultimo) marcas.cursor = mem.cursor = ultimo;
      if (l.length) await app.trazerRegistros(novos, marcas);
      if (!vale()) return false;
      if (l.length < PAGINA) break;
      em = l[l.length - 1].atualizado_em; id = l[l.length - 1].id;
    }
    const subir = app.registros().filter(r => feitas.get(r.id) !== marca(r)); mudar(subir.length ? 'salvando' : estado, subir.length);
    for (let i = 0; i < subir.length; i += 200) {
      const l = subir.slice(i, i + 200).map(r => ({ r, d: JSON.parse(JSON.stringify(r)) }));
      certo(await sb.rpc('checklist_registros_gravar', { p_lista: l.map(x => ({ id: x.r.id, dados: x.d })) })); if (!vale()) return false;
      await BANCO.daConta({ marcas: Object.fromEntries(l.map(x => ['r:' + x.r.id, marca(x.r)])) }); mudar('salvando', Math.max(0, subir.length - i - 200));
    }
    return true;
  }

  async function fotos(vale) {
    const ja = await BANCO.marcas('f:'), daqui = new Set(await BANCO.idsFotos()), l = [...new Set([].concat(...app.registros().map(fotosDe)))].filter(i => daqui.has(i) && !ja.has(i));
    for (let i = 0; i < l.length; i++) {
      mudar('salvando', l.length - i); const b = await BANCO.foto(l[i]); if (!vale()) return false;
      const r = await sb.storage.from(BALDE).upload(conta.uid + '/' + l[i] + '.jpg', b, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (r.error && !/exists|duplicate/i.test(r.error.message || '') && String(r.error.statusCode) !== '409') throw r.error; // já estava lá: certo
      if (!vale()) return false; await BANCO.daConta({ marcas: { ['f:' + l[i]]: 1 } });
    }
    return true;
  }
  /* nomes dos insumos das Fichas, para a busca da tela de etiquetas: só nome e categoria. Se não vier, nada para: vale a última lista guardada */
  let vistoIns = 0;
  async function insumos(vale) {
    if (Date.now() - vistoIns < 6e5) return true;
    const r = await sb.rpc('checklist_insumos').then(x => x, error => ({ error })); if (!vale()) return false;
    if (r.error || !Array.isArray(r.data)) { console.warn('insumos:', (r.error && r.error.message) || 'sem lista'); if (!semRede(r.error)) vistoIns = Date.now(); return true; }
    const l = r.data.filter(x => x && typeof x.nome === 'string' && x.nome.trim()).slice(0, 3000).map(x => ({ nome: x.nome, categoria: String(x.categoria || '') }));
    vistoIns = Date.now(); await BANCO.daConta({ marcas: { insumos: l } }); if (!vale()) return false; app.trazerInsumos(l); return true;
  }
  async function foto(id) {
    if (!conta || !/^[\w-]{1,60}$/.test(id)) return null;
    const r = await (await cliente()).storage.from(BALDE).download(conta.uid + '/' + id + '.jpg').catch(() => null); if (!r || r.error || !r.data) return null;
    const b = r.data.type === 'image/jpeg' ? r.data : new Blob([r.data], { type: 'image/jpeg' }); await BANCO.guardarFoto(id, b).catch(() => {}); return b;
  }

  async function rodada() {
    const g = geracao, vale = () => g === geracao && !!conta;
    try {
      await cliente(); const s = await sb.auth.getSession(); if (!vale()) return;
      if (s.error && semRede(s.error)) throw s.error;
      const u = s.data && s.data.session && s.data.session.user; if (!u || u.id !== conta.uid) return mudar(semRede('') ? 'offline' : 'relogar');
      if (await config(vale) && app.config() && await registros(vale) && await insumos(vale) && await fotos(vale)) mudar('salvo', 0); else if (vale() && !app.config()) mudar('vazia', 0);
    } catch (e) {
      if (!vale()) return; console.warn('conta:', (e && e.message) || e);
      const n = await pendentes().catch(() => faltam); mudar(semRede(e) ? 'offline' : /jwt|401|refresh token/i.test(String(e.message) + e.status) ? 'relogar' : 'erro', n);
    }
  }
  async function pendentes() {
    if (!conta || !app.config()) return 0;
    const [rs, fs, ids] = await Promise.all([BANCO.marcas('r:'), BANCO.marcas('f:'), BANCO.idsFotos()]), base = mem.base, aqui = new Set(ids);
    return app.registros().filter(r => rs.get(r.id) !== marca(r) || fotosDe(r).some(f => aqui.has(f) && !fs.has(f))).length + (base && R.canon(base.dados) === R.canon(JSON.parse(JSON.stringify(deTodos(app.config())))) ? 0 : 1);
  }
  /* uma rodada por vez; pedido feito no meio vira mais uma no fim */
  function sincronizar() {
    if (!conta || !app) return Promise.resolve(); if (rodando) { denovo = true; return rodando; }
    clearTimeout(relogio); return rodando = rodada().finally(() => { rodando = null; if (denovo) { denovo = false; agendar(300); } });
  }
  function agendar(ms) { if (!conta) return; clearTimeout(relogio); relogio = setTimeout(sincronizar, ms == null ? 1500 : ms); }
  addEventListener('online', () => agendar(300)); addEventListener('offline', () => { if (conta) mudar('offline'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) agendar(300); });
  setInterval(() => { if (!document.hidden) agendar(0); }, 12e4);

  /* a conta mudou em outra aba: recomeça para não misturar */
  addEventListener('storage', e => { if (e.key === GUARDA && app && (ler() || {}).uid !== (conta || {}).uid) location.reload(); });
  async function aoAbrir() { vistoIns = 0; if (conta) app.trazerInsumos(await BANCO.marca('insumos').catch(() => null) || []); mem = conta ? { base: await BANCO.marca('config') || null, cursor: await BANCO.marca('cursor') || null } : { base: null, cursor: null }; }
  async function trazerDeNovo() { await BANCO.esquecerVindos(); mem.cursor = null; }

  window.NUVEM = { ligar: a => { app = a; }, aoAbrir, trazerDeNovo, conta: () => conta, banco: () => conta ? 'checklist-cvs3-' + conta.uid : 'checklist-cvs3', entrar, sair, sincronizar, agendar, pendentes, foto, fotosDe, estado: () => ({ nome: estado, faltam }) };
})();
