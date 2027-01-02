/* Telas do Checklist CVS 3. Tudo é gravado primeiro no IndexedDB deste aparelho; com conta, nuvem.js leva e traz. */
(function () {
  'use strict';
  const EXEMPLO = new URLSearchParams(location.search).get('exemplo') === '1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const agora = () => new Date();
  const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const DIAS_L = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

  let livresAberto = false, C = null, REGS = [], eu = null, dia = R.diaDe(agora()), area = 'todas', privada = false;
  let rel = { de: R.somar(R.diaDe(agora()), -6), ate: R.diaDe(agora()), fotos: false };
  let vinda = ''; // conta aberta e checklist ainda não veio: 'trazendo', 'escolher' ou 'falhou'
  const conta = () => EXEMPLO ? null : NUVEM.conta();
  const gestor = () => !!(eu && eu.gestor);
  const hoje = () => R.diaDe(agora());
  const pessoa = id => C.pessoas.find(p => p.id === id);
  const tarefa = id => C.tarefas.find(t => t.id === id);
  const porTarefa = () => { const m = {}; REGS.forEach(r => { if (r.tipo === 'tarefa') (m[r.tarefaId] = m[r.tarefaId] || []).push(r); }); return m; };
  const ocs = d => R.ocorrencias(C.tarefas, porTarefa(), d, agora());
  /* funcionário vê só o que é dele (ou o que ele já registrou); as tarefas sem responsável ficam num bloco à parte */
  const minhas = l => gestor() ? l : l.filter(o => R.ehDe(o.t, eu) || (o.reg && o.reg.quemId === eu.id));
  const livres = l => gestor() ? [] : l.filter(o => R.livre(o.t, C.pessoas) && !(o.reg && o.reg.quemId === eu.id));
  const quemFaz = t => R.quemFaz(t, C.pessoas);
  const abertas = () => REGS.filter(r => r.tipo !== 'sessao' && !r.anulado && (r.acao || (r.conf && !r.conf.ok)) && !r.correcao);
  const sessoes = () => REGS.filter(r => r.tipo === 'sessao' && !r.fim && !r.anulado);
  const etiquetas = () => REGS.filter(r => r.tipo === 'etiqueta' && !r.anulado && !r.baixa).sort((a, b) => a.validade < b.validade ? -1 : 1);
  const vencidas = () => etiquetas().filter(r => R.sitEtiqueta(r, agora()) === 'vencida');
  /* tarefa com foto feita por funcionário espera o visto do gestor */
  const porConferir = () => REGS.filter(r => r.tipo === 'tarefa' && r.feito && !r.anulado && !r.conf && r.dia >= R.somar(hoje(), -6) && (r.fotoId || (tarefa(r.tarefaId) || {}).foto) && !(pessoa(r.quemId) || {}).gestor).sort(porEm);
  const dm = d => R.br(d).slice(0, 5);
  const minhasCorr = () => abertas().filter(r => r.plano && r.plano.quemId === eu.id).sort((a, b) => a.plano.prazo < b.plano.prazo ? -1 : 1);
  const alvoRec = r => C.pessoas.filter(p => !p.saiu && p.id !== r.quemId && (!r.para || p.funcao === r.para));
  const recadosMeus = () => (C.recados || []).filter(r => alvoRec(r).some(p => p.id === eu.id) && !r.lidos.some(l => l.id === eu.id));
  const txtPlano = r => r.plano ? r.plano.quem + ' resolve até ' + dm(r.plano.prazo) + (r.plano.prazo < hoje() ? ', passou do prazo' : '') : 'Sem responsável';
  const quandoE = s => R.br(R.iso(new Date(s))).slice(0, 5) + ' às ' + R.hora(s);
  const porEm = (a, b) => a.em < b.em ? 1 : -1;

  async function hash(txt) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  /* PIN e código não ficam escritos em lugar nenhum: guarda-se o resultado de uma conta demorada (PBKDF2), para atrasar quem tentar adivinhar */
  async function forte(txt, sal) {
    const e = x => new TextEncoder().encode(x), k = await crypto.subtle.importKey('raw', e(txt), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e('cvs3:' + sal), iterations: 310000 }, k, 256);
    return 'p2:' + Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const confere = async (guardado, sal, txt) => !!guardado && guardado === (/^p2:/.test(guardado) ? await forte(txt, sal) : await hash(sal + txt)); // sem "p2:" é o jeito antigo
  async function porPin(p, pin) { p.sal = novoId('s'); p.pin = await forte(pin, p.sal); }
  const pinCerto = (p, pin) => confere(p.pin, p.sal, pin);

  let tToast;
  function toast(m) {
    const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tToast);
    if (t.showPopover) { t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } // fica na frente da janela aberta
    tToast = setTimeout(() => { if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); t.hidden = true; }, 4500);
  }
  const falhou = e => {
    console.error(e); const f = dlg.open && $('form', dlg), m = 'Não consegui salvar neste aparelho. Veja se há espaço livre e tente de novo.';
    if (f && $('.jan-pe, .pe', f)) erro(f, m); else toast(m);
  };
  async function salvarC() { await BANCO.salvarConfig(C); NUVEM.agendar(); }
  async function gravar(r, fotos) { await BANCO.salvarRegistro(r, fotos); const i = REGS.findIndex(x => x.id === r.id); if (i < 0) REGS.push(r); else REGS[i] = r; NUVEM.agendar(); }
  const carimbo = () => ({ em: agora().toISOString(), quemId: eu.id, quem: eu.nome, funcao: eu.funcao });

  /* ---------- janela ---------- */
  const dlg = $('#janela');
  function abrir(titulo, corpo) {
    dlg.innerHTML = '<div class="jan-topo"><h2 id="jan-t">' + esc(titulo) + '</h2><button type="button" class="btn-icone" data-a="fechar" aria-label="Fechar">' + ic('x') + '</button></div><div class="jan-corpo">' + corpo + '</div>';
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  /* fazer em sequência: registrou uma, já abre a próxima */
  let fila = null, recem = null;
  function seguirFila() {
    if (!fila) return; const n = fila.l[fila.i];
    if (!n) { const q = fila.l.length; fila = null; return toast(q + ' tarefas registradas em sequência.'); }
    A.fazer({ dataset: n }); const h = $('#jan-t'); h.insertAdjacentHTML('beforeend', ' <small>' + (fila.i + 1) + ' de ' + fila.l.length + '</small>');
    const c = $('[name=temp]', dlg); if (c) c.focus();
  }
  const fechar = () => { fotoAtual = null; if (dlg.open) dlg.close(); };
  dlg.addEventListener('cancel', () => { fila = null; });
  dlg.addEventListener('close', () => { fotoAtual = null; });

  /* ---------- foto: reduz, carimba data, hora e nome ---------- */
  let fotoAtual = null, fotoPronta = Promise.resolve(); // o envio espera a foto terminar de carregar
  const campoFoto = (obrig, rot) => '<div class="campo"><span class="rot">' + (rot || 'Foto') + (obrig ? '' : ' (opcional)') + '</span><label class="foto-btn">' + ic('camera') + '<span>Tirar foto</span><input type="file" accept="image/*" capture="environment" data-foto' + (obrig ? ' data-obrig' : '') + '></label><small class="dica-foto">Fotografe a tarefa. Evite mostrar o rosto das pessoas.</small><div class="foto-previa"></div></div>';
  async function lerFoto(arq) {
    const url = URL.createObjectURL(arq);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      const x = cv.getContext('2d'); x.drawImage(img, 0, 0, cv.width, cv.height);
      const f = Math.max(14, Math.round(cv.width / 34)), d = agora();
      x.fillStyle = 'rgba(3,38,76,.82)'; x.fillRect(0, cv.height - f * 2, cv.width, f * 2);
      x.fillStyle = '#fff'; x.font = '600 ' + f + 'px sans-serif'; x.textBaseline = 'middle';
      x.fillText(R.br(R.iso(d)) + ' ' + R.hora(d) + '  ' + eu.nome, f * .6, cv.height - f, cv.width - f);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .72));
      return { id: novoId('f'), blob };
    } finally { URL.revokeObjectURL(url); }
  }
  /* foto tirada em outro aparelho da conta vem na hora em que alguém abre */
  const acharFoto = async id => await BANCO.foto(id).catch(() => null) || (conta() ? await NUVEM.foto(id).catch(() => null) : null);
  async function porFotos(raiz) {
    for (const el of $$('img[data-fid]', raiz)) {
      const b = await acharFoto(el.dataset.fid);
      if (b) { el.src = URL.createObjectURL(b); await el.decode().catch(() => {}); URL.revokeObjectURL(el.src); } else el.replaceWith(conta() ? 'Esta foto ainda não chegou a este aparelho.' : 'Foto não encontrada');
    }
  }
  const imgFoto = (id, alt) => id ? '<img class="foto" data-fid="' + esc(id) + '" alt="' + esc(alt || 'Foto do registro') + '">' : '';

  /* ---------- pedaços ---------- */
  const campo = (rot, html, dica) => '<label class="campo"><span class="rot">' + rot + '</span>' + html + (dica ? '<small>' + dica + '</small>' : '') + '</label>';
  const campoT = (rot, neg, dica) => '<div class="campo"><span class="rot">' + rot + '</span>' + inpTemp('temp', neg).replace('<input ', '<input aria-label="' + rot + ' em graus" ') + (dica ? '<small>' + dica + '</small>' : '') + '</div>';
  const inp = (n, v, x) => '<input name="' + n + '" value="' + esc(v) + '" ' + (x || '') + '>';
  const sel = (n, ops, v) => '<select name="' + n + '">' + ops.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const inpTemp = (n, neg, v) => '<div class="temp-in"><button type="button" class="sinal" data-a="sinal" aria-label="Trocar o sinal: positivo ou negativo">' + (neg ? '−' : '+') + '</button><input name="' + n + '" inputmode="decimal" autocomplete="off" placeholder="0,0" maxlength="6" value="' + esc(v == null ? '' : String(Math.abs(v)).replace('.', ',')) + '" required><b>°C</b></div>';
  function lerTemp(form, n) {
    const i = form.elements[n], v = R.lerNumero(i.value); if (v == null) return null;
    const neg = i.parentElement.querySelector('.sinal').textContent === '−';
    return v < 0 ? v : neg ? -v : v;
  }
  const erro = (f, m) => { let e = $('.erro', f); if (!e) { e = document.createElement('p'); e.className = 'erro'; e.setAttribute('role', 'alert'); f.querySelector('.jan-pe, .pe').before(e); } e.textContent = m; e.scrollIntoView({ block: 'nearest' }); };
  const pe = (txt, extra) => '<div class="jan-pe">' + (extra || '') + '<button class="btn pri">' + txt + '</button></div>';
  const ESTADO = { feito: ['ok', 'Conferido'], fora: ['ruim', 'Fora do padrão'], naofeito: ['ruim', 'Não feito'], atrasado: ['aviso', 'Atrasado'], pendente: ['', 'A fazer'], semregistro: ['ruim', 'Sem registro'] };
  const selo = e => '<span class="selo ' + ESTADO[e][0] + '">' + ESTADO[e][1] + '</span>';
  const nomeDia = d => d === hoje() ? 'Hoje' : d === R.somar(hoje(), -1) ? 'Ontem' : DIAS_L[R.deIso(d).getDay()].replace(/^./, c => c.toUpperCase());

  function linhaEtiqueta(r) {
    const s = R.sitEtiqueta(r, agora());
    return '<li><button class="item ' + (s === 'vencida' ? 'fora' : s === 'perto' ? 'atrasado' : 'pendente') + '" data-a="ver" data-id="' + esc(r.id) + '"><span class="marca-it">' + ic('etiqueta') + '</span><span class="it-txt"><strong>' + esc(r.nome) + '</strong><small>' + (s === 'vencida' ? 'Venceu em ' : 'Usar até ') + quandoE(r.validade) + '</small></span>' + (s === 'vencida' ? '<span class="selo ruim">Descartar</span>' : '') + '</button></li>';
  }
  const linhaCorr = r => '<li><button class="item fora" data-a="ver" data-id="' + esc(r.id) + '"><span class="marca-it">' + ic('alerta') + '</span><span class="it-txt"><strong>' + esc(r.nome) + '</strong><small>' + esc(r.conf && !r.conf.ok ? 'Devolvido: ' + r.conf.texto : r.acao) + '</small><small>' + esc(txtPlano(r)) + '</small></span></button></li>';
  function linha(o) {
    const t = o.t, r = o.reg;
    let det;
    if (r) det = esc(r.quem) + ', ' + R.hora(r.em) + (r.fotoId ? ', com foto' : '');
    else if (o.atrasoDias > 0) det = 'Venceu há ' + o.atrasoDias + (o.atrasoDias === 1 ? ' dia' : ' dias');
    else det = t.foto ? 'Precisa de foto' : t.tipo === 'temp' ? 'Medir a temperatura' : t.itens && t.itens.length ? t.itens.length + ' itens para conferir' : gestor() ? '' : 'Marcar quando terminar';
    if (!r && gestor()) det = [det, esc(quemFaz(t))].filter(Boolean).join('. ');
    const valor = r && r.valor != null ? '<b class="valor' + (r.ok ? '' : ' fora') + '">' + R.graus(r.valor) + '</b>' : '';
    const pode = !r && dia === hoje();
    const tag = r || pode ? 'button' : 'div';
    return '<li><' + tag + ' class="item ' + o.estado + (r && r.id === recem ? ' recem' : '') + '"' + (r ? ' data-a="ver" data-id="' + esc(r.id) + '"' : pode ? ' data-a="fazer" data-id="' + esc(t.id) + '" data-slot="' + esc(o.slot) + '"' : '') + '>' + (r ? '<span class="marca-it">' + ic(o.estado === 'feito' ? 'check' : 'x') + '</span>' : '<span class="hora"><span class="sr">até </span>' + (o.slot || (o.atrasoDias ? R.br(R.somar(dia, -o.atrasoDias)).slice(0, 5) : 'hoje')) + '</span>') + '<span class="it-txt"><strong>' + esc(r ? r.nome : t.nome) + '</strong><small>' + det + '</small></span>' + (t.tipo === 'temp' && !r ? '<span class="lim">' + (t.min == null && t.max == null ? '' : R.faixa(t.min, t.max)) + '</span>' : '') + valor + (['fora', 'naofeito'].includes(o.estado) ? selo(o.estado) : '') + '</' + tag + '></li>';
  }

  /* ---------- telas ---------- */
  const T = {};
  T.hoje = () => {
    const todas = ocs(dia), tudo = minhas(todas), lv = livres(todas), s = R.resumo(tudo), ehHoje = dia === hoje();
    const areas = MODELO.AREAS.concat([...new Set(tudo.map(o => o.t.area))].filter(a => !MODELO.AREAS.includes(a))).filter(a => tudo.some(o => o.t.area === a));
    if (area !== 'todas' && !areas.includes(area)) area = 'todas';
    const l = area === 'todas' ? tudo : tudo.filter(o => o.t.area === area);
    const grupos = [['Atrasados', ['atrasado']], ['A fazer', ['pendente']], ['Sem registro', ['semregistro']], ['Registrados', ['feito', 'fora', 'naofeito']]];
    const ss = ehHoje ? sessoes() : [], ev = ehHoje ? etiquetas().filter(r => R.sitEtiqueta(r, agora()) !== 'ok') : [];
    return '<div class="cab"><div><h1>' + nomeDia(dia) + '</h1><p class="sub">' + R.br(dia) + '. ' + (s.total ? s.registrados + ' de ' + s.total + ' registrados' : (gestor() ? 'Nenhuma tarefa neste dia' : 'Nenhuma tarefa direcionada para você')) + '</p></div>' +
      (gestor() ? '<div class="dia-nav"><button class="btn-icone borda" data-a="dia" data-n="-1" aria-label="Dia anterior">' + ic('esq') + '</button><button class="btn-icone borda" data-a="dia" data-n="1" aria-label="Próximo dia"' + (ehHoje ? ' disabled' : '') + '>' + ic('dir') + '</button></div>' : '') + '</div>' +
      (s.total ? '<div class="barra" role="img" aria-label="' + s.registrados + ' de ' + s.total + ' registrados">' + tudo.map((o, k) => '<i class="' + o.estado + (o.reg && o.reg.id === recem ? ' recem' : '') + '" style="--k:' + k + '"></i>').join('') + '</div>' : '') + (ehHoje ? cartaoAgora(tudo) + recadosMeus().map(r => '<section class="recado">' + ic('recado') + '<div><p>' + esc(r.txt) + '</p><small>' + esc(r.quem) + ', ' + quandoE(r.em) + '</small></div><button class="btn" data-a="li" data-id="' + esc(r.id) + '">Li</button></section>').join('') : '') +
      (ehHoje && minhasCorr().length ? '<section class="grupo"><h2>Para você resolver <span>' + minhasCorr().length + '</span></h2><ul class="lista">' + minhasCorr().map(linhaCorr).join('') + '</ul></section>' : '') +
      (ss.length ? '<section class="grupo"><h2>Medindo agora</h2><ul class="lista">' + ss.map(linhaSessao).join('') + '</ul></section>' : '') +
      (ev.length ? '<section class="grupo"><h2>Validades <span>' + ev.length + '</span></h2><ul class="lista">' + ev.map(linhaEtiqueta).join('') + '</ul></section>' : '') +
      (areas.length > 1 ? '<div class="filtros" role="group" aria-label="Área">' + ['todas'].concat(areas).map(a => '<button data-a="area" data-v="' + esc(a) + '" aria-pressed="' + (a === area) + '">' + (a === 'todas' ? 'Todas' : esc(a)) + '</button>').join('') + '</div>' : '') +
      grupos.map(g => { const x = l.filter(o => g[1].includes(o.estado)); return x.length ? '<section class="grupo"><h2>' + g[0] + ' <span>' + x.length + '</span></h2><ul class="lista">' + x.map(linha).join('') + '</ul></section>' : ''; }).join('') +
      (!s.total && !lv.length ? '<p class="vazio">' + (gestor() ? 'Cadastre as tarefas em Mais, Tarefas.' : 'Não há tarefa para você neste dia.') + '</p>' : '') +
      (lv.length ? '<details class="livres"' + (livresAberto || !s.total ? ' open' : '') + '><summary>Sem responsável definido <span>' + lv.filter(o => !o.reg).length + ' a fazer</span></summary><p class="muted">Qualquer pessoa da equipe pode fazer. O gestor escolhe o responsável em Mais, Tarefas.</p><ul class="lista">' + lv.map(linha).join('') + '</ul></details>' : '') + '<p class="ver-tut"><button class="btn liso" data-a="tutorial">Ver o tutorial</button></p>';
  };
  /* o que fazer agora: atrasadas primeiro, depois o próximo horário */
  function deAgora(tudo) {
    const atr = tudo.filter(o => o.estado === 'atrasado'), pend = tudo.filter(o => o.estado === 'pendente');
    const px = pend.filter(o => o.prazo.getTime() === Math.min(...pend.map(x => x.prazo.getTime())));
    return { atr, px, l: atr.length ? atr : px };
  }
  const falta = ms => { const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min'; };
  const tarefasN = n => n + (n === 1 ? ' tarefa' : ' tarefas');
  function cartaoAgora(tudo) {
    if (!tudo.length) return '';
    const { atr, px, l } = deAgora(tudo), ruins = tudo.filter(o => ['fora', 'naofeito'].includes(o.estado)).length;
    if (!l.length) return '<section class="agora fim"><span class="carimbo">' + ic('check') + '</span><div><h2>Tudo registrado por hoje</h2><p>' + (ruins ? ruins + (ruins === 1 ? ' item ficou' : ' itens ficaram') + ' fora do padrão.' : 'Nada fora do padrão.') + '</p></div></section>';
    const o = l[0], h = atr.length ? atr.length : o.slot || 'hoje';
    return '<section class="agora' + (atr.length ? ' atraso' : '') + '"><b class="agora-n">' + h + '</b><div><h2>' + (atr.length ? (atr.length === 1 ? 'Tarefa atrasada' : 'Tarefas atrasadas') : tarefasN(l.length) + (o.slot ? ' até ' + o.slot : ' para hoje')) + '</h2><p>' + (atr.length ? (px.length ? 'Depois, ' + tarefasN(px.length) + (px[0].slot ? ' até ' + px[0].slot : ' para hoje') : 'É só o que falta hoje') : 'Faltam ' + falta(o.prazo - agora())) + '</p></div><button class="btn claro" data-a="rodada">' + (l.length > 1 ? 'Fazer em sequência' : 'Fazer agora') + '</button></section>';
  }
  function linhaSessao(s) {
    const st = R.situacaoSessao(s, agora()), transp = s.modo === 'transporte', u = s.leituras[s.leituras.length - 1];
    const det = st.descartar ? 'Passou do limite do art. 60: descartar' : 'Usar até ' + R.hora(st.limite) + (transp ? '. Medir de novo na chegada' : st.proxima < st.limite ? '. Próxima medição até ' + R.hora(st.proxima) : '');
    return '<li><button class="item ' + (st.descartar ? 'fora' : !transp && st.atrasada ? 'atrasado' : 'pendente') + '" data-a="sessao" data-id="' + esc(s.id) + '"><span class="marca-it">' + ic(transp ? 'caminhao' : 'prato') + '</span><span class="it-txt"><strong>' + esc(s.nome) + '</strong><small>' + det + '</small></span><b class="valor' + (st.descartar ? ' fora' : '') + '">' + R.graus(u.temp) + '</b></button></li>';
  }
  T.lancar = () => {
    const op = (m, i, t, d) => '<button class="lancar" data-a="lancar" data-m="' + m + '">' + ic(i) + '<span><strong>' + t + '</strong><small>' + d + '</small></span></button>';
    const et = etiquetas(), ult = REGS.filter(r => r.tipo !== 'tarefa' && r.tipo !== 'etiqueta' && (gestor() || r.quemId === eu.id)).sort(porEm).slice(0, 12);
    return '<div class="cab"><div><h1>Lançar</h1><p class="sub">O que não tem hora marcada: registre quando acontecer.</p></div></div><div class="lancar-grade"><div class="larga">' + op('etiqueta', 'etiqueta', 'Etiqueta de validade', 'Preparou, abriu ou congelou: o app calcula a data pela portaria e imprime') + '</div>' + '<a class="lancar toda" href="#etiquetas">' + ic('imprimir') + '<span><strong>Tela de etiquetas</strong><small>Um botão para cada produto, para o aparelho que fica ligado na impressora</small></span></a>' +
      op('recebimento', 'caixa', 'Recebimento', 'Chegou mercadoria: temperatura, embalagem e validade') +
      op('exposicao', 'prato', 'Buffet ou vitrine', 'Mede no início e a cada 2 horas') +
      op('transporte', 'caminhao', 'Transporte de comida pronta', 'Hora e temperatura na saída e na chegada') +
      op('amostra', 'pote', 'Amostra de alimento', '100 g guardados por 96 horas') + '</div>' +
      (et.length ? '<section class="grupo"><h2>Na geladeira e no freezer <span>' + et.length + '</span></h2><ul class="lista">' + et.slice(0, 40).map(linhaEtiqueta).join('') + '</ul></section>' : '') +
      (ult.length ? '<section class="grupo"><h2>Últimos lançamentos</h2><ul class="lista">' + ult.map(linhaAvulso).join('') + '</ul></section>' : '');
  };
  /* ---------- tela de etiquetas: botões grandes para o aparelho que fica na cozinha, ligado na impressora ----------
     Os produtos vêm do que já foi etiquetado e da lista que o gestor cadastra; vale o tipo mais recente de cada um. */
  const PAPEIS = [['60x40', 'Etiqueta 60 × 40 mm'], ['50x30', 'Etiqueta 50 × 30 mm'], ['A4', 'Folha A4 comum']];
  const papelEtq = () => (PAPEIS.find(x => x[0] === C.papelEtq) || PAPEIS[0])[0];
  const soEtq = () => !!C.soEtq && !gestor();
  const chaveEtq = n => String(n).trim().toLowerCase(), semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const prazoEtq = cat => { const h = R.ETIQUETA[cat].h; return !h ? 'Data do rótulo' : h < 24 ? 'Vale ' + h + ' horas' : h === 24 ? 'Vale 1 dia' : 'Vale ' + h / 24 + ' dias'; };
  let buscaEtq = '';
  function produtosEtq() {
    const m = new Map(), poe = x => { const k = chaveEtq(x.nome), a = m.get(k); if (k && R.ETIQUETA[x.cat] && (!a || a.em < x.em)) m.set(k, x); };
    (Array.isArray(C.etqProd) ? C.etqProd : []).filter(x => x && typeof x.nome === 'string').forEach(poe); REGS.forEach(r => { if (r.tipo === 'etiqueta' && !r.anulado) poe(r); });
    (C.etqFora || []).forEach(x => { const a = m.get(x.k); if (a && a.em <= x.em) m.delete(x.k); });
    return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  const passaBusca = n => semAcento(n).includes(semAcento(buscaEtq.trim()));
  /* insumos das Fichas da mesma conta: só nome e categoria. O tipo é um palpite, e a pessoa confere antes de imprimir */
  let INSUMOS = [];
  function guardaInsumos(l) { const vi = new Set(); INSUMOS = R.semHtml(JSON.parse(JSON.stringify(l || [])), '').filter(x => x && typeof x.nome === 'string' && x.nome.trim() && !R.SEM_ETIQUETA.test(R.limpo(x.categoria)) && !vi.has(chaveEtq(x.nome)) && vi.add(chaveEtq(x.nome))).map(x => ({ nome: x.nome.trim().slice(0, 60), categoria: x.categoria, cat: R.tipoDe(x.nome, x.categoria) })); }
  const insumoDe = n => INSUMOS.find(x => chaveEtq(x.nome) === chaveEtq(n));
  function achadosEtq() {
    const q = semAcento(buscaEtq.trim()); if (!q) return [];
    const ja = new Set(produtosEtq().map(x => chaveEtq(x.nome))), peso = n => n.startsWith(q) ? 0 : n.includes(' ' + q) ? 1 : 2;
    return INSUMOS.filter(x => passaBusca(x.nome) && !ja.has(chaveEtq(x.nome))).map(x => [peso(semAcento(x.nome)), x]).sort((a, b) => a[0] - b[0] || a[1].nome.localeCompare(b[1].nome, 'pt-BR')).map(x => x[1]);
  }
  function sugestoesEtq() {
    const t = buscaEtq.trim(), l = achadosEtq(), igual = t && (insumoDe(t) || produtosEtq().some(x => chaveEtq(x.nome) === chaveEtq(t))); if (!t) return '';
    return (l.length ? '<h2>Insumos das Fichas</h2><div class="etq-grade">' + l.slice(0, 12).map(x => '<button class="etq-b" data-a="etq-ins" data-n="' + esc(x.nome) + '"><strong>' + esc(x.nome) + '</strong><small>' + esc(x.cat ? R.ETIQUETA[x.cat].nome : (x.categoria || 'Insumo') + ', escolha o tipo') + '</small></button>').join('') + '</div>' + (l.length > 12 ? '<p class="muted">Mostrando 12 de ' + l.length + '. Escreva mais para achar.</p>' : '') : '') +
      (igual ? '' : '<button class="btn etq-livre" data-a="etq-livre">' + ic('etiqueta') + '<span>Escrever etiqueta: <strong>' + esc(t.slice(0, 60)) + '</strong></span></button>');
  }
  function filtraEtq() {
    const t = buscaEtq.trim(); let n = 0; $$('.etq-b[data-a="etq-prod"]').forEach(b => { b.hidden = !passaBusca(b.dataset.n); if (!b.hidden) n++; });
    $('.etq-b.novo').hidden = !!t; $('#sug-etq').innerHTML = sugestoesEtq(); $('#conta-etq').textContent = t ? n + achadosEtq().length + ' encontrados' : '';
  }
  T.etiquetas = () => {
    const ps = produtosEtq(), alerta = etiquetas().filter(r => R.sitEtiqueta(r, agora()) !== 'ok'), feitas = REGS.filter(r => r.tipo === 'etiqueta' && !r.anulado && r.dia === hoje()).sort(porEm).slice(0, 12);
    return (soEtq() ? '' : '<a class="voltar" href="#lancar">' + ic('esq') + 'Lançar</a>') +
      '<div class="cab"><div><h1>Etiquetas</h1><p class="sub">Em nome de <strong>' + esc(eu.nome) + '</strong>. Toque no que você preparou agora.</p></div><label class="papel-tela"><span class="rot">Papel</span><select id="papel-tela">' + PAPEIS.map(x => '<option value="' + x[0] + '"' + (x[0] === papelEtq() ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label></div>' +
      '<label class="busca-etq"><span class="rot">O que você vai etiquetar?</span><input type="search" id="busca-etq" placeholder="Escreva o nome" maxlength="60" autocomplete="off" enterkeyhint="go" value="' + esc(buscaEtq) + '"></label>' +
      (INSUMOS.length ? '<p class="muted dica-ins">A busca também acha os ' + INSUMOS.length + ' insumos das Fichas.</p>' : gestor() && !EXEMPLO ? '<p class="muted dica-ins">' + (conta() ? 'Os insumos das Fichas aparecem na busca quando esta conta tiver algum cadastrado.' : 'Entre na conta em Ajustes para a busca achar os insumos das Fichas.') + '</p>' : '') + '<p class="so-leitor" id="conta-etq" role="status"></p>' +
      '<div class="etq-grade"><button class="etq-b novo" data-a="etq-novo"' + (buscaEtq.trim() ? ' hidden' : '') + '>' + ic('mais') + '<strong>Outro produto</strong></button>' + ps.map(x => '<button class="etq-b" data-a="etq-prod" data-n="' + esc(x.nome) + '"' + (passaBusca(x.nome) ? '' : ' hidden') + '><strong>' + esc(x.nome) + '</strong><small>' + prazoEtq(x.cat) + '</small></button>').join('') + '</div><div id="sug-etq">' + sugestoesEtq() + '</div>' +
      (ps.length ? '' : '<p class="muted">O que for etiquetado vira um botão aqui.</p>') +
      (gestor() ? '<div class="acoes"><button class="btn" data-a="etq-cad">' + ic('mais') + 'Cadastrar vários produtos</button></div>' : '') +
      (alerta.length ? '<section class="grupo"><h2>Vencidas e vencendo <span>' + alerta.length + '</span></h2><ul class="lista">' + alerta.map(linhaEtiqueta).join('') + '</ul></section>' : '') +
      (feitas.length ? '<section class="grupo"><h2>Feitas hoje</h2><p class="muted">Não saiu na impressora? Toque nela para imprimir de novo.</p><ul class="lista">' + feitas.map(linhaEtiqueta).join('') + '</ul></section>' : '');
  };
  const qtdEtq = () => '<div class="campo"><span class="rot">Quantas etiquetas</span><div class="qtd"><button type="button" data-a="qtd" data-n="-1" aria-label="Uma a menos">−</button><input name="copias" aria-label="Quantas etiquetas" value="1" type="number" inputmode="numeric" min="1" max="60" required><button type="button" data-a="qtd" data-n="1" aria-label="Uma a mais">+</button></div></div>';
  const respEtq = () => campo('Responsável', sel('resp', C.pessoas.filter(p => !p.saiu).map(p => [p.id, p.nome]), eu.id));
  const corpoEtq = imp => '<div class="so-ind" hidden>' + campo('Marca e fornecedor', inp('fornecedor', '', 'maxlength="80"')) + campo('Como guardar', inp('cons', '', 'maxlength="60" placeholder="Refrigerado até 4 °C"')) + '</div><div class="etq-dois"><div class="so-val">' + campo('Validade', '<input type="date" name="val">', '<span class="dica-val"></span>') + '</div>' + respEtq() + '</div><p class="vence" role="status"></p>' + (imp ? qtdEtq() : campo('Quantas etiquetas', inp('copias', 1, 'type="number" min="1" max="60" required')));
  const tipoEtq = (v, dica) => campo('Tipo', sel('cat', [['', 'Escolha o tipo']].concat(Object.entries(R.ETIQUETA).map(x => [x[0], x[1].nome])), v).replace('<select ', '<select required '), dica);
  const nomesEtq = () => jaUsei('ja-etq', INSUMOS.map(x => x.nome).concat(produtosEtq().map(x => x.nome)), 3000);
  const formEtq = (imp, nome) => '<form data-f="etiqueta"' + (imp ? ' data-imp="1"' : '') + '>' + campo('O que é?', inp('nome', nome || '', 'required maxlength="60" list="ja-etq" autocomplete="off" placeholder="Molho de tomate"') + nomesEtq()) + tipoEtq('', 'O tipo define a refrigeração e a validade.') + corpoEtq(imp) + pe(imp ? 'Imprimir' : 'Criar etiqueta') + '<p class="muted norma"></p></form>';
  /* produto já conhecido: abre com tudo preenchido, e dá para mudar tipo, validade e responsável */
  function abreEtq(x, doInsumo) {
    abrir(x.nome, '<form data-f="etiqueta" data-imp="1"><input type="hidden" name="nome" value="' + esc(x.nome) + '">' + tipoEtq(x.cat || '', doInsumo && x.cat ? 'Tipo sugerido pelo nome. Confira antes de imprimir.' : 'O tipo define a refrigeração e a validade.') + corpoEtq(true) + pe('Imprimir') + '<p class="muted norma"></p>' + (gestor() && !doInsumo ? '<button type="button" class="btn liso" data-a="etq-tirar" data-n="' + esc(x.nome) + '">Tirar este botão da tela</button>' : '') + '</form>');
    const f = $('form', dlg); f.elements.fornecedor.value = x.fornecedor || ''; f.elements.cons.value = x.cat === 'aberto' ? x.cons || '' : ''; ajustaEtiqueta(true);
  }

  const NOMES = { etiqueta: 'Etiqueta', recebimento: 'Recebimento', exposicao: 'Buffet ou vitrine', transporte: 'Transporte', amostra: 'Amostra' };
  const nomeTipo = r => r.tipo === 'sessao' ? NOMES[r.modo] : NOMES[r.tipo] || 'Tarefa';
  const linhaAvulso = r => '<li><button class="item ' + (r.anulado ? 'anulado' : r.ok === false ? 'fora' : 'feito') + '" data-a="ver" data-id="' + esc(r.id) + '"><span class="marca-it">' + ic(r.ok === false ? 'x' : 'check') + '</span><span class="it-txt"><strong>' + esc(r.nome) + '</strong><small>' + nomeTipo(r) + ', ' + R.br(r.dia) + ' às ' + R.hora(r.em) + ', ' + esc(r.quem) + '</small></span>' + (r.valor != null ? '<b class="valor' + (r.ok ? '' : ' fora') + '">' + R.graus(r.valor) + '</b>' : '') + (r.anulado ? '<span class="selo">Anulado</span>' : '') + '</button></li>';

  T.painel = () => {
    const h = hoje(), dias = [6, 5, 4, 3, 2, 1, 0].map(n => R.somar(h, -n)), porD = {};
    dias.forEach(d => { porD[d] = ocs(d); });
    const temps = C.tarefas.filter(t => t.tipo === 'temp' && !t.ate), ab = abertas().sort(porEm), atr = porD[h].filter(o => o.estado === 'atrasado');
    const pt = porTarefa(), mes = []; for (let n = 29; n >= 0; n--) mes.push(...R.ocorrencias(C.tarefas, pt, R.somar(h, -n), agora())); const ds = R.desempenho(mes);
    const docs = docsAtencao(), cf = porConferir();
    return '<div class="cab"><div><h1>Painel</h1><p class="sub">Últimos 7 dias de ' + esc(C.empresa) + '</p></div><button class="btn" data-a="resumo-dia">Mandar resumo no WhatsApp</button></div>' + cartaoFiscal() +
      '<section class="folha"><div class="folha-topo"><h2>Folha de temperaturas</h2><p>Vermelho é leitura acima do limite. Traço é horário sem registro.</p></div>' + (temps.length ? '<div class="rolagem"><table class="tab-temp"><thead><tr><th>Equipamento</th>' + dias.map(d => '<th>' + DIAS[R.deIso(d).getDay()] + ' ' + d.slice(8) + '</th>').join('') + '</tr></thead><tbody>' +
        temps.map(t => '<tr><th>' + esc(t.nome) + '<small>' + R.faixa(t.min, t.max) + '</small></th>' + dias.map(d => '<td>' + porD[d].filter(o => o.t.id === t.id).map(o => o.reg ? (o.reg.valor != null ? '<button class="leit' + (o.reg.ok ? '' : ' fora') + '" data-a="ver" data-id="' + esc(o.reg.id) + '">' + R.num(o.reg.valor) + '</button>' : '<button class="leit fora" data-a="ver" data-id="' + esc(o.reg.id) + '">não medido</button>') : '<span class="leit ' + (o.estado === 'pendente' ? 'vinda' : 'falta') + '" title="' + ESTADO[o.estado][1] + '">' + (o.estado === 'pendente' ? o.slot : '—') + '</span>').join('') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '<p class="vazio">Nenhum equipamento cadastrado.</p>') + '</section>' +
      (cf.length ? '<section class="cartao"><h2>Esperando a sua conferência <span>' + cf.length + '</span></h2><p class="muted">Limpezas com foto feitas pela equipe. Abra, veja e aprove ou devolva.</p><ul class="lista">' + cf.slice(0, 4).map(r => '<li><button class="item pendente" data-a="ver" data-id="' + esc(r.id) + '"><span class="marca-it">' + ic('camera') + '</span><span class="it-txt"><strong>' + esc(r.nome) + '</strong><small>' + R.br(r.dia) + ' às ' + R.hora(r.em) + ', ' + esc(r.quem) + '</small></span></button></li>').join('') + '</ul></section>' : '') +
      '<div class="duas"><section class="cartao"><h2>Correções em aberto <span>' + ab.length + '</span></h2>' + (ab.length ? '<ul class="lista">' + ab.map(linhaCorr).join('') + '</ul>' : '<p class="muted">Nada pendente. O que sair do padrão aparece aqui até alguém confirmar que resolveu.</p>') +
      '</section><section class="cartao"><h2>Atrasados hoje <span>' + atr.length + '</span></h2>' + (atr.length ? '<ul class="simples">' + atr.map(o => '<li><strong>' + esc(o.t.nome) + '</strong><small>' + (o.atrasoDias ? 'há ' + o.atrasoDias + (o.atrasoDias === 1 ? ' dia' : ' dias') : 'era até ' + (o.slot || 'ontem')) + ', ' + esc(quemFaz(o.t)) + '</small></li>').join('') + '</ul>' : '<p class="muted">Tudo em dia até agora.</p>') + '</section>' +
      '<section class="cartao"><h2>Cumprimento por dia</h2><ul class="cumpr">' + dias.map(d => { const s = R.resumo(porD[d]), b = s.total - s.pendente; const p = b ? Math.round(s.registrados / b * 100) : null; return '<li><span>' + DIAS[R.deIso(d).getDay()] + ' ' + d.slice(8) + '</span><i><b style="width:' + (p || 0) + '%"></b></i><em>' + (p == null ? 'sem tarefa' : p + '%') + '</em></li>'; }).join('') + '</ul></section>' +
      '<section class="cartao"><h2>Equipe em 30 dias</h2>' + (ds.pessoas.length ? '<table class="tab-eq"><thead><tr><th>Pessoa</th><th>Registros</th><th>No horário</th></tr></thead><tbody>' + ds.pessoas.map(p => '<tr><td>' + esc(p.quem) + '</td><td>' + p.total + '</td><td>' + Math.round(p.noPrazo / p.total * 100) + '%</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Sem registros no período.</p>') + (ds.esquecidas.length ? '<h3>O que mais fica sem registro</h3><ul class="simples lado">' + ds.esquecidas.slice(0, 3).map(x => '<li><strong>' + esc(x[0]) + '</strong><small>' + x[1] + (x[1] === 1 ? ' vez' : ' vezes') + '</small></li>').join('') + '</ul>' : '') + '</section></div>' +
      (docs.length ? '<section class="cartao"><h2>Documentos que pedem atenção <span>' + docs.length + '</span></h2><ul class="simples">' + docs.slice(0, 8).map(d => '<li><strong>' + esc(d[0]) + '</strong><small>' + esc(d[1]) + '</small></li>').join('') + '</ul>' + (docs.length > 8 ? '<p class="muted">E mais ' + (docs.length - 8) + '.</p>' : '') + '<a class="btn" href="#documentos">Abrir documentos</a></section>' : '');
  };

  /* ---------- fiscalização: o que mostrar e o que ainda falta ---------- */
  function pontosFiscal() {
    const h = hoje(), l = [].concat(...[6, 5, 4, 3, 2, 1, 0].map(n => ocs(R.somar(h, -n)))).filter(o => o.estado !== 'pendente');
    const semana = f => { const x = l.filter(f), s = R.resumo(x), n = x.length - s.feito - s.fora - s.naofeito; return !x.length ? ['aviso', 'Ainda sem horário vencido', ] : n ? ['ruim', n + ' de ' + x.length + ' sem registro em 7 dias'] : ['ok', x.length + ' registros em 7 dias']; };
    const n = (q, um, varios, bom) => q ? ['ruim', q + ' ' + (q === 1 ? um : varios)] : ['ok', bom];
    const gente = C.pessoas.filter(p => !p.saiu && p.manipula), ruim = f => gente.filter(p => f(p)[0] === 'ruim').length;
    const dd = REGS.length ? R.entre(REGS.reduce((a, r) => r.dia < a ? r.dia : a, h), h) + 1 : 0, cop = C.ultimaCopia ? R.entre(C.ultimaCopia, h) : null;
    return [
      ['Temperatura dos equipamentos', 'art. 48', semana(o => o.t.tipo === 'temp'), '#painel'],
      ['Limpezas e conferências', 'art. 175', semana(o => o.t.tipo !== 'temp'), '#painel'],
      ['Alimentos vencidos', 'arts. 45 e 52', n(vencidas().length, 'vencido sem baixa', 'vencidos sem baixa', 'Nenhum etiquetado vencido'), '#hoje'],
      ['Correções', '', n(abertas().length, 'em aberto', 'em aberto', 'Nenhuma em aberto'), '#painel'],
      ['Manual, POPs e certificados', 'art. 170', n(C.documentos.filter(d => sitDoc(d)[0] === 'ruim').length, 'faltando ou vencido', 'faltando ou vencidos', 'Todos em dia'), '#documentos'],
      ['Exame anual da equipe', 'art. 9º', n(ruim(sitExame), 'pessoa sem exame em dia', 'pessoas sem exame em dia', 'Todos em dia'), '#equipe'],
      ['Curso de 8 horas', 'art. 22', n(ruim(sitCurso), 'pessoa sem curso', 'pessoas sem curso', 'Todos com curso'), '#equipe'],
      ['Registros guardados', 'art. 181, mínimo de 180 dias', dd >= 180 ? ['ok', dd + ' dias guardados'] : ['aviso', dd + ' de 180 dias'], '#relatorio'],
      conta() ? ['Registros salvos na conta', '', NUVEM.estado().faltam ? ['aviso', NUVEM.estado().faltam + ' para subir'] : ['ok', 'Em dia'], '#ajustes'] : ['Cópia de segurança', '', cop == null ? ['ruim', 'Nunca baixada'] : cop >= 7 ? ['aviso', 'Há ' + cop + ' dias'] : ['ok', cop ? 'Há ' + cop + (cop === 1 ? ' dia' : ' dias') : 'Baixada hoje'], '#ajustes']
    ];
  }
  const faltamF = () => pontosFiscal().filter(p => p[2][0] === 'ruim').length;
  function cartaoFiscal() { const n = faltamF(); return '<a class="agora fiscal" href="#fiscal">' + ic('escudo') + '<div><h2>Se a fiscalização chegasse agora</h2><p>' + (n ? n + (n === 1 ? ' ponto para acertar' : ' pontos para acertar') : 'Nenhum ponto pendente nos controles do app') + '</p></div><span class="btn claro">Ver</span></a>'; }
  T.fiscal = () => { const n = faltamF(); return voltar + '<div class="cab"><div><h1>Fiscalização</h1><p class="sub">' + (n ? (n === 1 ? 'Falta acertar 1 ponto.' : 'Faltam acertar ' + n + ' pontos.') : 'Os controles do app estão em dia.') + ' Toque em um para abrir.</p></div></div><ul class="lista">' + pontosFiscal().map(p => '<li><a class="item ' + ({ ok: 'feito', ruim: 'fora', aviso: 'atrasado' })[p[2][0]] + '" href="' + p[3] + '"><span class="marca-it">' + ic(p[2][0] === 'ok' ? 'check' : p[2][0] === 'ruim' ? 'x' : 'alerta') + '</span><span class="it-txt"><strong>' + p[0] + '</strong><small>' + p[2][1] + (p[1] ? ', ' + p[1] : '') + '</small></span></a></li>').join('') + '</ul><section class="cartao"><h2>Mostrar os registros ao fiscal</h2><p>Abre o relatório pronto para mostrar na tela ou salvar em PDF.</p><div class="acoes">' + [7, 30, 180].map((d, i) => '<button class="btn' + (i === 1 ? ' pri' : '') + '" data-a="rel-dias" data-n="' + d + '">Últimos ' + d + ' dias</button>').join('') + '</div></section><p class="muted">Esta lista confere só o que está no app. Estrutura, higiene na hora da visita e o conteúdo do Manual e dos POPs também são avaliados.</p>'; };

  T.mais = () => '<div class="cab"><h1>Mais</h1></div><div class="lancar-grade">' + [['#fiscal', 'escudo', 'Fiscalização', 'O que está em dia e o que falta, com o relatório pronto'], ['#agenda', 'agenda', 'Agenda', 'Limpezas, serviços e vencimentos dos próximos 30 dias'], ['#recados', 'recado', 'Recados', 'Avisos para a equipe, com quem já leu'], ['#tarefas', 'hoje', 'Tarefas', 'Equipamentos, limpezas, horários e quem faz'], ['#equipe', 'gente', 'Equipe', 'Funcionários, funções, PIN, exames e cursos'], ['#documentos', 'folha', 'Documentos', 'Manual, POPs, laudos e certificados'], ['#ajustes', 'ajustes', 'Ajustes e cópia de segurança', 'Dados do estabelecimento, aviso sonoro, baixar e restaurar cópia'], ['#tutorial', 'foguete', 'Tutorial', 'Rever o passo a passo do app']].map(x => '<a class="lancar" href="' + x[0] + '">' + ic(x[1]) + '<span><strong>' + x[2] + '</strong><small>' + x[3] + '</small></span></a>').join('') + '</div>';

  T.agenda = () => {
    const h = hoje(), m = {}; R.agenda(C.tarefas, porTarefa(), h, 30).forEach(([d, l]) => { m[d] = l.map(t => [t.nome, t.soGestor ? 'Gestor' : t.funcao || 'Qualquer pessoa', '']); });
    const poe = (d, n, s) => { if (d && d >= h && d <= R.somar(h, 29)) (m[d] = m[d] || []).push([n, s, 'vence']); };
    C.documentos.forEach(d => poe(d.validade, d.nome, 'Documento vence')); C.pessoas.filter(p => !p.saiu && p.manipula && p.exame).forEach(p => poe(R.somar(p.exame, 365), p.nome, 'Exame anual vence'));
    const ks = Object.keys(m).sort(), td = C.tarefas.filter(t => !t.ate && !t.cada && !t.uma && t.dias.length === 7).length;
    return voltar + '<div class="cab"><div><h1>Agenda</h1><p class="sub">Próximos 30 dias. Fora as ' + td + ' tarefas de todo dia.</p></div><button class="btn pri" data-a="ed-tarefa" data-uma="1">' + ic('mais') + 'Marcar tarefa</button></div>' + (ks.length ? '<ol class="agenda">' + ks.map(d => '<li><div class="ag-dia"><b>' + d.slice(8) + '</b><span>' + (d === h ? 'hoje' : DIAS[R.deIso(d).getDay()] + ', ' + d.slice(5, 7)) + '</span></div><ul>' + m[d].map(x => '<li' + (x[2] ? ' class="' + x[2] + '"' : '') + '><strong>' + esc(x[0]) + '</strong><small>' + esc(x[1]) + '</small></li>').join('') + '</ul></li>').join('') + '</ol>' : '<p class="vazio">Nada marcado além da rotina diária.</p>');
  };
  T.recados = () => { const l = (C.recados || []).slice().sort(porEm); return voltar + '<div class="cab"><div><h1>Recados</h1><p class="sub">Aparece em Hoje para cada pessoa, até ela tocar em Li.</p></div></div><form class="cartao" data-f="recado">' + campo('Recado', '<textarea name="txt" rows="3" maxlength="400" required></textarea>') + campo('Para', sel('para', [['', 'Toda a equipe']].concat([...new Set(C.pessoas.filter(p => !p.saiu).map(p => p.funcao))].map(f => [f, f])), '')) + '<div class="pe"><button class="btn pri">Publicar recado</button></div></form>' + (l.length ? '<ul class="lista">' + l.map(r => { const a = alvoRec(r), nao = a.filter(p => !r.lidos.some(x => x.id === p.id)); return '<li><div class="item rec"><span class="it-txt"><strong>' + esc(r.txt) + '</strong><small>' + quandoE(r.em) + ', para ' + esc(r.para || 'toda a equipe') + '</small><small>' + (nao.length ? 'Falta ler: ' + esc(nao.map(p => p.nome.split(' ')[0]).join(', ')) : 'Todos leram') + '</small></span><button class="btn liso" data-a="tira-rec" data-id="' + esc(r.id) + '">Tirar</button></div></li>'; }).join('') + '</ul>' : '<p class="vazio">Nenhum recado publicado.</p>'); };
  const quando = t => t.uma ? 'uma vez, em ' + R.br(t.uma) + ', até ' + t.horarios[0] : t.cada ? 'a cada ' + t.cada + ' dias' : (t.dias.length === 7 ? 'todo dia' : t.dias.map(d => DIAS[d]).join(', ')) + ', até ' + t.horarios.join(' e ');
  function avisoSemDono(at) {
    const f = [...new Set(at.filter(t => R.semNinguem(t, C.pessoas)).map(t => t.funcao))], n = at.filter(t => R.semNinguem(t, C.pessoas)).length, q = at.filter(t => R.livre(t, C.pessoas)).length;
    return (n ? '<p class="nota aten"><strong>' + tarefasN(n) + ' sem ninguém para fazer.</strong> ' + (n === 1 ? 'Está' : 'Estão') + ' na função ' + esc(f.join(', ')) + ', que nenhum funcionário tem. Toque na tarefa e escolha quem faz.</p>' : '') +
      (q ? '<p class="nota">' + tarefasN(q) + (q === 1 ? ' está' : ' estão') + ' para qualquer pessoa. Para aparecer na lista de alguém, toque na tarefa e escolha o funcionário, ou abra o funcionário em <a href="#equipe">Equipe</a>.</p>' : '');
  }
  T.tarefas = () => { const pt = porTarefa(), at = C.tarefas.filter(t => !t.ate && !(t.uma && (pt[t.id] || []).some(r => r.feito && !r.anulado))); return voltar + '<div class="cab"><div><h1>Tarefas</h1><p class="sub">' + at.length + ' ativas</p></div><div class="acoes"><button class="btn" data-a="modelos">Modelos prontos</button><button class="btn pri" data-a="ed-tarefa">' + ic('mais') + 'Nova tarefa</button></div></div>' + avisoSemDono(at) + [...new Set(MODELO.AREAS.concat(at.map(t => t.area)))].map(a => { const l = at.filter(t => t.area === a); return l.length ? '<section class="grupo"><h2>' + esc(a) + ' <span>' + l.length + '</span></h2><ul class="lista">' + l.map(t => '<li class="com-exc"><button class="item pendente" data-a="ed-tarefa" data-id="' + esc(t.id) + '"><span class="it-txt"><strong>' + esc(t.nome) + '</strong><small>' + quando(t) + '. ' + esc(quemFaz(t)) + (R.semNinguem(t, C.pessoas) ? ' (ninguém na equipe tem esta função)' : '') + (t.itens && t.itens.length ? '. ' + t.itens.length + ' itens' : '') + (t.cada ? '. Próxima: ' + R.br(R.vence(t, porTarefa()[t.id] || [])) : '') + '</small></span>' + (t.tipo === 'temp' ? '<span class="lim sempre">' + (t.min == null && t.max == null ? 'sem limite' : R.faixa(t.min, t.max)) + '</span>' : t.foto ? '<span class="lim sempre">' + ic('camera') + 'com foto</span>' : '') + '</button>' + btExcluir('fim-tarefa', t.id, t.nome) + '</li>').join('') + '</ul></section>' : ''; }).join(''); };
  const btExcluir = (a, id, nome) => '<button type="button" class="btn-icone exc" data-a="' + a + '" data-id="' + esc(id) + '" aria-label="Excluir ' + esc(nome) + '" title="Excluir">' + ic('lixeira') + '</button>';
  const voltar = '<a class="voltar" href="#mais">' + ic('esq') + 'Mais</a>';

  function sitExame(p) { if (!p.manipula) return null; if (!p.exame) return ['ruim', 'Exame sem data']; const v = R.somar(p.exame, 365); const n = R.entre(hoje(), v); return n < 0 ? ['ruim', 'Exame vencido'] : n <= 30 ? ['aviso', 'Exame vence em ' + n + ' dias'] : ['ok', 'Exame até ' + R.br(v)]; }
  const sitCurso = p => !p.manipula ? null : p.curso && p.cursoHoras >= 8 ? ['ok', 'Curso de ' + p.cursoHoras + ' h'] : ['ruim', p.curso ? 'Curso com menos de 8 h' : 'Curso sem registro'];
  const ativas = () => { const pt = porTarefa(); return C.tarefas.filter(t => !t.ate && !(t.uma && (pt[t.id] || []).some(r => r.feito && !r.anulado))); };
  const tarefasDe = p => ativas().filter(t => R.ehDe(t, p));
  T.equipe = () => voltar + '<div class="cab"><div><h1>Equipe</h1><p class="sub">Exame todo ano (art. 9º) e curso de 8 horas (art. 22) para quem manipula alimento.</p></div><button class="btn pri" data-a="ed-pessoa">' + ic('mais') + 'Novo funcionário</button></div><ul class="lista">' + C.pessoas.filter(p => !p.saiu).map(p => '<li class="com-exc"><button class="item pendente" data-a="ed-pessoa" data-id="' + esc(p.id) + '"><span class="av">' + iniciais(p.nome) + '</span><span class="it-txt"><strong>' + esc(p.nome) + '</strong><small>' + esc(p.funcao) + '. ' + (p.gestor ? '<b>Gestor, acesso total</b>' : 'Só registra tarefas') + '</small><small>' + (n => n ? tarefasN(n) : p.gestor ? 'Vê todas as tarefas' : 'Nenhuma tarefa direcionada')(tarefasDe(p).length) + '</small></span><span class="selos">' + [sitExame(p), sitCurso(p)].filter(Boolean).map(s => '<span class="selo ' + s[0] + '">' + s[1] + '</span>').join('') + '</span></button>' + btExcluir('saiu', p.id, p.nome) + '</li>').join('') + '</ul>';
  const iniciais = n => esc(n.trim().split(/\s+/).filter((x, i, a) => i === 0 || i === a.length - 1).map(x => x[0]).join('').toUpperCase());

  function sitDoc(d) { if (!d.data) return ['ruim', 'Falta']; if (!d.validade) return ['ok', 'Em dia']; const n = R.entre(hoje(), d.validade); return n < 0 ? ['ruim', 'Vencido'] : n <= 30 ? ['aviso', 'Vence em ' + n + ' dias'] : ['ok', 'Até ' + R.br(d.validade)]; }
  function docsAtencao() { const o = []; C.documentos.forEach(d => { const s = sitDoc(d); if (s[0] !== 'ok') o.push([d.nome, s[1]]); }); C.pessoas.filter(p => !p.saiu).forEach(p => [sitExame(p), sitCurso(p)].forEach(s => { if (s && s[0] !== 'ok') o.push([p.nome, s[1]]); })); return o; }
  T.documentos = () => voltar + '<div class="cab"><div><h1>Documentos</h1><p class="sub">Controle do que precisa estar no estabelecimento quando a fiscalização pedir. O original fica com você.</p></div><button class="btn pri" data-a="ed-doc">' + ic('mais') + 'Novo documento</button></div><ul class="lista">' + C.documentos.map(d => { const s = sitDoc(d); return '<li class="com-exc"><button class="item pendente" data-a="ed-doc" data-id="' + esc(d.id) + '"><span class="it-txt"><strong>' + esc(d.nome) + '</strong><small>' + [d.norma, d.data && 'de ' + R.br(d.data), d.onde && 'guardado em: ' + d.onde].filter(Boolean).map(esc).join(', ') + '</small></span><span class="selo ' + s[0] + '">' + s[1] + '</span></button>' + btExcluir('tira-doc', d.id, d.nome) + '</li>'; }).join('') + '</ul>';

  T.ajustes = () => voltar + '<div class="cab"><h1>Ajustes e cópia de segurança</h1></div>' + (EXEMPLO ? '' : cartaoConta()) + '<form class="cartao" data-f="empresa"><h2>Dados do estabelecimento</h2>' + campo('Nome do estabelecimento', inp('empresa', C.empresa, 'required maxlength="80"')) + campo('Endereço', inp('endereco', C.endereco, 'maxlength="140"')) + campo('Responsável técnico ou legal', inp('responsavel', C.responsavel, 'maxlength="80"'), 'Sai no relatório, no lugar da assinatura.') + '<div class="pe"><button class="btn pri">Salvar dados</button></div></form>' +
    '<section class="cartao"><h2>Aviso de atraso</h2><p>Com o app aberto neste aparelho, toca um som quando uma tarefa atrasa ou um alimento vence, mesmo sem ninguém logado. A tela fica acesa. Com o app fechado, não avisa.</p><div class="acoes"><button class="btn' + (C.aviso ? '' : ' pri') + '" data-a="aviso">' + (C.aviso ? 'Desligar aviso' : 'Ligar aviso') + '</button>' + (C.aviso ? '<button class="btn" data-a="testar-som">Ouvir o som</button>' : '') + '</div></section>' +
    '<section class="cartao"><h2>Aparelho só de etiquetas</h2><p>Para o computador ou tablet que fica na cozinha, ligado na impressora. O funcionário entra com o PIN e só vê a tela de etiquetas. Depois de 2 minutos parado, sai sozinho. Vale só para este aparelho, e o gestor continua vendo tudo.</p><div class="acoes"><button class="btn' + (C.soEtq ? '' : ' pri') + '" data-a="so-etq">' + (C.soEtq ? 'Voltar ao normal' : 'Deixar só para etiquetas') + '</button></div></section>' +
    '<section class="cartao"><h2>Cópia de segurança</h2><p>' + (conta() ? 'Os registros e as fotos já ficam na conta. A cópia é um reforço, para guardar em outro lugar.' : 'Os registros e as fotos ficam só neste aparelho. Se ele quebrar ou alguém limpar o navegador, só a cópia salva você.') + ' A portaria manda guardar os registros por pelo menos 180 dias.</p><p class="muted">' + (C.ultimaCopia ? 'Última cópia: ' + R.br(C.ultimaCopia) : 'Nenhuma cópia baixada ainda.') + '</p><div class="acoes"><button class="btn pri" data-a="copia">' + ic('baixar') + 'Baixar cópia</button><label class="btn">Restaurar cópia<input type="file" accept=".json,application/json" data-restaurar class="sr"></label></div></section>' +
    '<section class="cartao"><h2>Privacidade da equipe</h2><p>O app guarda nome, função, datas de exame e de curso e o que cada um registrou. Avise a equipe disso e não passe a senha da conta nem o PIN de gestor. Quando alguém sair, exclua em Equipe: o PIN e as datas são apagados.</p><div class="acoes"><a class="btn" href="https://bielmartins2538.github.io/gestao-ab/privacidade.html" target="_blank" rel="noopener">Ver a política de privacidade</a></div></section>';

  T.relatorio = () => { const seg = relatorioDados(); return '<div class="cab"><div><h1>Relatórios</h1><p class="sub">Para a fiscalização, para a gestão ou para o arquivo.</p></div></div><form class="cartao rel-form" data-f="rel">' + campo('De', '<input type="date" name="de" value="' + rel.de + '" max="' + hoje() + '" required>') + campo('Até', '<input type="date" name="ate" value="' + rel.ate + '" max="' + hoje() + '" required>') + '<label class="caixa"><input type="checkbox" name="fotos"' + (rel.fotos ? ' checked' : '') + '> Incluir as fotos</label><div class="pe"><button class="btn">Atualizar</button><button type="button" class="btn" data-a="csv">' + ic('baixar') + 'Planilha CSV</button><button type="button" class="btn pri" data-a="imprimir">' + ic('imprimir') + 'Imprimir ou salvar PDF</button></div></form><div class="papel">' + relatorioHtml(seg) + '</div>'; };

  /* ---------- relatório ---------- */
  function relatorioDados() {
    const regs = REGS.filter(r => r.dia >= rel.de && r.dia <= rel.ate).sort((a, b) => a.em < b.em ? -1 : 1), dias = [];
    for (let d = rel.de; d <= rel.ate; d = R.somar(d, 1)) dias.push(d);
    const pt = porTarefa(), porDia = dias.map(d => [d, R.ocorrencias(C.tarefas, pt, d, agora())]);
    return { regs, porDia };
  }
  function resultado(r) {
    if (r.tipo === 'tarefa') return !r.feito ? 'Não feito' : r.valor != null ? R.graus(r.valor) + (r.ok ? '' : ' (fora do limite)') : r.itens && r.itens.length ? r.itens.filter(i => i.ok).length + ' de ' + r.itens.length + ' itens conferidos' : r.ok ? 'Feito' : 'Fora do padrão';
    if (r.tipo === 'etiqueta') return 'Validade ' + quandoE(r.validade) + (r.baixa ? '. ' + r.baixa.destino + ' em ' + quandoE(r.baixa.em) + ' por ' + r.baixa.quem : R.sitEtiqueta(r, agora()) === 'vencida' ? '. Vencido, sem baixa' : '');
    if (r.tipo === 'recebimento') return (r.valor != null ? R.graus(r.valor) + ', ' : '') + r.decisao;
    if (r.tipo === 'amostra') return r.gramas + ' g, guardar até ' + R.br(R.iso(new Date(r.guardarAte))) + ' ' + R.hora(r.guardarAte);
    return r.leituras.map(l => R.hora(l.em) + ': ' + R.graus(l.temp) + ' (' + l.quem + ')').join('; ') + (r.fim ? '. Encerrado ' + R.hora(r.fim.em) + ', ' + r.fim.destino : '. Em andamento');
  }
  const obsReg = r => [r.itens && r.itens.some(i => !i.ok) && 'Faltou: ' + r.itens.filter(i => !i.ok).map(i => i.t).join(', '), r.conf && (r.conf.ok ? 'Conferido por ' + r.conf.quem : 'Devolvido por ' + r.conf.quem + ': ' + r.conf.texto), r.detalhe, r.obs, r.acao && 'Ação: ' + r.acao, r.plano && !r.correcao && txtPlano(r), r.correcao && 'Resolvido em ' + R.br(R.iso(new Date(r.correcao.em))) + ' por ' + r.correcao.quem + ': ' + r.correcao.texto, r.anulado && 'ANULADO por ' + r.anulado.quem + ': ' + r.anulado.motivo].filter(Boolean).join('. ');
  function relatorioHtml(d) {
    const tab = (cab, lin) => '<div class="rolagem"><table><thead><tr>' + cab.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + lin.join('') + '</tbody></table></div>';
    const td = a => '<tr>' + a.map(x => '<td>' + x + '</td>').join('') + '</tr>';
    const temps = {}; d.porDia.forEach(([dd, l]) => l.filter(o => o.t.tipo === 'temp' && o.estado !== 'pendente').forEach(o => { const k = o.t.id; (temps[k] = temps[k] || { t: o.t, l: [] }).l.push([dd, o]); }));
    const oc = [].concat(...d.porDia.map(x => x[1])), s = R.resumo(oc), dev = s.total - s.pendente;
    let h = '<header class="rel-cab"><div><h2>' + esc(C.empresa) + '</h2><p>' + esc(C.endereco || '') + '</p></div><p>Registros de Boas Práticas<br>' + R.br(rel.de) + ' a ' + R.br(rel.ate) + '</p></header>' + (EXEMPLO ? '<p class="rel-ex">Dados de exemplo, sem valor de registro</p>' : '') +
      '<p>' + s.registrados + ' de ' + dev + ' tarefas previstas têm registro' + (dev ? ' (' + Math.round(s.registrados / dev * 100) + '%)' : '') + '. ' + s.fora + ' fora do padrão, ' + s.naofeito + ' marcadas como não feitas e ' + (s.semregistro + s.atrasado) + ' sem registro.</p>';
    h += '<h3>Temperatura dos equipamentos</h3>' + (Object.values(temps).map(x => '<h4>' + esc(x.t.nome) + ' <small>limite: ' + R.faixa(x.t.min, x.t.max) + '</small></h4>' + tab(['Dia', 'Previsto', 'Leitura', 'Hora', 'Quem registrou', 'Observação'], x.l.map(([dd, o]) => { const r = o.reg; return td([R.br(dd), 'até ' + esc(o.slot), r ? '<b' + (r.ok ? '' : ' class="fora"') + '>' + esc(resultado(r)) + '</b>' + (r.max !== x.t.max || r.min !== x.t.min ? '<br>limite na data: ' + R.faixa(r.min, r.max) : '') : '<b class="fora">sem registro</b>', r ? R.hora(r.em) : '', r ? esc(r.quem) : '', r ? esc(obsReg(r)) : '']); }))).join('') || '<p>Nenhuma no período.</p>');
    const bloco = (tit, l) => '<h3>' + tit + '</h3>' + (l.length ? tab(['Data e hora', 'Item', 'Resultado', 'Quem registrou', 'Observação'], l.map(r => '<tr' + (r.anulado ? ' class="anulada"' : '') + '><td>' + R.br(R.iso(new Date(r.em))) + ' ' + R.hora(r.em) + '</td><td>' + esc(r.nome) + '</td><td' + (r.ok === false ? ' class="fora"' : '') + '>' + esc(resultado(r)) + '</td><td>' + esc(r.quem) + '</td><td>' + esc(obsReg(r)) + '</td></tr>')) : '<p>Nenhum no período.</p>');
    const tar = d.regs.filter(r => r.tipo === 'tarefa' && !r.anulado && r.medida !== 'temp');
    h += bloco('Limpeza e demais conferências', tar);
    const falta = d.porDia.map(([dd, l]) => l.filter(o => o.t.tipo !== 'temp' && ['semregistro', 'atrasado'].includes(o.estado)).map(o => td([R.br(dd), esc(o.t.nome), o.slot ? 'até ' + esc(o.slot) : 'venceu em ' + R.br(R.somar(dd, -o.atrasoDias))]))).flat();
    if (falta.length) h += '<h3>Previstos sem registro</h3>' + tab(['Dia', 'Tarefa', 'Prazo'], falta);
    h += bloco('Recebimento de mercadorias', d.regs.filter(r => r.tipo === 'recebimento' && !r.anulado)) + bloco('Alimentos expostos e transportados', d.regs.filter(r => r.tipo === 'sessao' && !r.anulado)) + bloco('Alimentos etiquetados', d.regs.filter(r => r.tipo === 'etiqueta' && !r.anulado)) + bloco('Amostras', d.regs.filter(r => r.tipo === 'amostra' && !r.anulado));
    const an = d.regs.filter(r => r.anulado); if (an.length) h += bloco('Registros anulados', an);
    if (rel.fotos) { const f = []; d.regs.forEach(r => { if (r.fotoId) f.push([r.fotoId, r.nome + ', ' + r.quem + ', ' + R.br(r.dia) + ' ' + R.hora(r.em)]); if (r.correcao && r.correcao.fotoId) f.push([r.correcao.fotoId, r.nome + ', correção por ' + r.correcao.quem]); }); h += '<h3>Fotos</h3>' + (f.length ? '<div class="rel-fotos">' + f.map(x => '<figure>' + imgFoto(x[0], x[1]) + '<figcaption>' + esc(x[1]) + '</figcaption></figure>').join('') + '</div>' : '<p>Nenhuma foto no período.</p>'); }
    return h + '<div class="rel-ass"><span>' + esc(C.responsavel || 'Responsável') + '<br>Responsável técnico ou legal</span></div><p class="rel-pe">Emitido em ' + R.br(R.iso(agora())) + ' às ' + R.hora(agora()) + ' por ' + esc(eu.nome) + '. Data e hora vêm do relógio do aparelho.</p>';
  }
  const baixar = (nome, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); };
  function csv() {
    const q = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const l = [['Data', 'Hora', 'Tipo', 'Item', 'Temperatura', 'Resultado', 'Dentro do padrão', 'Quem', 'Função', 'Observação']];
    relatorioDados().regs.forEach(r => l.push([R.br(R.iso(new Date(r.em))), R.hora(r.em), nomeTipo(r), r.nome, r.valor != null ? String(r.valor).replace('.', ',') : '', resultado(r), r.anulado ? 'anulado' : r.ok === false ? 'não' : 'sim', r.quem, r.funcao, obsReg(r)]));
    baixar('registros-' + rel.de + '-a-' + rel.ate + '.csv', new Blob(['\ufeff' + l.map(x => x.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  }

  /* ---------- entrada e configuração inicial ---------- */
  function pendEntrada() { const a = ocs(hoje()).filter(o => o.estado === 'atrasado').length, v = vencidas().length, x = [a && a + (a === 1 ? ' tarefa atrasada' : ' tarefas atrasadas'), v && v + (v === 1 ? ' alimento vencido' : ' alimentos vencidos')].filter(Boolean); return x.length ? '<p class="pend">' + ic('alerta') + x.join(' e ') + '</p>' : ''; }
  function telaEntrar() {
    const ps = C.pessoas.filter(p => !p.saiu);
    return '<div class="entrar"><h1>Quem está na cozinha?</h1><p class="sub">' + esc(C.empresa) + '. Toque no seu nome e digite o PIN.' + (EXEMPLO ? ' <b>No exemplo, o PIN de todos é 1234.</b>' : '') + '</p>' + pendEntrada() + '<div class="pessoas">' + ps.map(p => '<button data-a="entrar" data-id="' + esc(p.id) + '"><span class="av g">' + iniciais(p.nome) + '</span><strong>' + esc(p.nome) + '</strong><small>' + (p.gestor ? 'Gestor' : esc(p.funcao)) + '</small></button>').join('') + '</div></div>';
  }
  const cx = (n, t, on) => '<label class="caixa"><input type="checkbox" name="' + n + '"' + (on ? ' checked' : '') + '> ' + t + '</label>';
  const PINX = 'inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" class="pin" ';
  /* ---------- conta da Soluções A&B ---------- */
  const SITE_CONTA = 'https://bielmartins2538.github.io/gestao-ab/conta.html';
  const formConta = () => '<form data-f="conta-entrar"><p>Use o mesmo e-mail e senha da Soluções A&amp;B. Cada conta vê só o próprio checklist.</p>' + campo('E-mail', inp('email', conta() ? conta().email : '', 'type="email" autocomplete="username" required maxlength="120"' + (conta() ? ' readonly' : ''))) + campo('Senha', inp('senha', '', 'type="password" autocomplete="current-password" required maxlength="200"')) + pe('Entrar na conta') + '<p class="muted"><a href="' + SITE_CONTA + '#criar" target="_blank" rel="noopener">Criar conta grátis</a> ou <a href="' + SITE_CONTA + '#esqueci" target="_blank" rel="noopener">recuperar a senha</a></p></form>';
  const nFalta = n => n + (n === 1 ? ' item' : ' itens');
  function textoConta() {
    const e = NUVEM.estado();
    return { salvo: 'Tudo salvo na conta.', salvando: e.faltam ? 'Salvando na conta, faltam ' + nFalta(e.faltam) + '.' : 'Conferindo a conta…', offline: 'Sem internet. ' + (e.faltam ? nFalta(e.faltam) + ' para subir quando ela voltar.' : 'O que for registrado sobe quando ela voltar.'), erro: 'Não consegui falar com a conta agora. ' + (e.faltam ? nFalta(e.faltam) + ' guardados neste aparelho, e o app tenta de novo.' : 'O app tenta de novo sozinho.'), relogar: 'É preciso entrar de novo na conta para continuar salvando.', vazia: 'Conta sem checklist ainda.' }[e.nome] || '';
  }
  const cartaoConta = () => '<section class="cartao"><h2>Conta da Soluções A&amp;B</h2>' + (conta() ? '<p><strong>' + esc(conta().email) + '</strong></p><p class="muted" data-conta role="status">' + textoConta() + '</p><p>Abra esta conta em outro aparelho e o checklist aparece igual. Entre só nos aparelhos da cozinha e nos seus: quem tem a senha vê também as suas fichas.</p><div class="acoes"><button class="btn" data-a="conta-agora">Salvar agora</button><button class="btn liso" data-a="conta-sair">Sair da conta neste aparelho</button></div>' : '<p>Hoje os registros ficam só neste aparelho. Entre com a conta e eles ficam salvos, com fotos, e aparecem nos seus outros aparelhos.</p><div class="acoes"><button class="btn pri" data-a="conta-abrir">Entrar na conta</button></div>') + '</section>';
  function faixaConta() {
    const f = $('#faixa-conta'), e = NUVEM.estado(), ver = !!conta() && !!C && (e.nome === 'relogar' || (e.faltam > 0 && ['offline', 'erro'].includes(e.nome)));
    f.hidden = !ver; const h = ver ? textoConta() + (e.nome === 'relogar' ? ' <button type="button" data-a="conta-abrir">Entrar</button>' : '') : ''; if (f.innerHTML !== h) f.innerHTML = h;
    $$('[data-conta]').forEach(p => { p.textContent = textoConta(); });
  }
  function telaEspera() {
    const c = conta() || { email: '' }, b = (a, t, pri) => '<button type="button" class="btn' + (pri ? ' pri' : '') + '" data-a="' + a + '">' + t + '</button>', fora = b('conta-sair', 'Sair da conta');
    if (vinda === 'escolher') return '<section class="cartao inicio"><h1>Levar este checklist para a conta?</h1><p>A conta <strong>' + esc(c.email) + '</strong> ainda não tem checklist, e este aparelho já tem um.</p><p>Levando, a equipe, as tarefas, os registros e as fotos ficam salvos na conta. O PIN de cada um continua o mesmo.</p><div class="acoes">' + b('conta-levar', 'Levar para a conta', 1) + b('conta-zero', 'Montar um novo') + '</div><p class="muted">Montando um novo, o deste aparelho continua guardado aqui e volta se você sair da conta.</p></section>';
    if (vinda === 'falhou') return '<section class="cartao inicio"><h1>Não consegui abrir a conta</h1><p>' + (NUVEM.estado().nome === 'relogar' ? 'A conta <strong>' + esc(c.email) + '</strong> precisa entrar de novo.' : 'Confira a internet. O checklist da conta <strong>' + esc(c.email) + '</strong> ainda não veio para este aparelho.') + '</p><div class="acoes">' + (NUVEM.estado().nome === 'relogar' ? b('conta-abrir', 'Entrar de novo', 1) : b('conta-buscar', 'Tentar de novo', 1)) + fora + '</div></section>';
    return '<section class="cartao inicio" role="status"><h1>Buscando o checklist da conta</h1><p>' + esc(c.email) + '</p></section>';
  }
  const topoInicio = () => EXEMPLO ? '' : conta() ? '<p class="nota conta-ini">Conta <strong>' + esc(conta().email) + '</strong>. O que você montar aqui fica salvo nela. <button type="button" data-a="conta-sair">Sair da conta</button></p>' : '<section class="cartao conta-ini"><h2>Já tem conta na Soluções A&amp;B?</h2><p>Entre com ela. O checklist fica salvo na conta e abre em qualquer aparelho seu.</p><div class="acoes"><button type="button" class="btn pri" data-a="conta-abrir">Entrar na conta</button></div></section>';
  const telaInicio = () => topoInicio() + '<form class="cartao inicio" data-f="inicio"><h1>Montar o checklist da sua cozinha</h1><p class="sub">Responda isto e as tarefas já saem prontas. Tudo pode ser mudado depois.</p>' + campo('Nome do estabelecimento', inp('empresa', '', 'required maxlength="80"')) + '<div class="duas-c">' + campo('Seu nome', inp('nome', '', 'required maxlength="60"')) + campo('Crie um PIN de 4 números', inp('pin', '', PINX + 'type="password" required')) + '</div><fieldset><legend>O que tem na cozinha?</legend><div class="duas-c">' + campo('Geladeiras', inp('geladeiras', 2, 'type="number" min="0" max="20" required')) + campo('Freezers', inp('freezers', 1, 'type="number" min="0" max="20" required')) + '</div><div class="caixas">' + cx('camara', 'Câmara fria') + cx('pescado', 'Geladeira só de pescados') + cx('sushi', 'Arroz de sushi') + cx('coifa', 'Coifa', 1) + cx('fritadeira', 'Fritadeira', 1) + cx('desmonta', 'Moedor, fatiador ou liquidificador', 1) + cx('gordura', 'Caixa de gordura', 1) + cx('estoque', 'Estoque seco', 1) + '</div></fieldset><p class="nota">' + (conta() ? '' : 'Sem conta, os dados ficam só neste aparelho. ') + 'Use o tablet ou celular que fica na cozinha: a equipe toda registra nele, cada um com o seu PIN.</p><div class="pe"><button class="btn pri">Criar meu checklist</button></div></form>';

  /* ---------- desenhar ---------- */
  const SO_GESTOR = ['painel', 'relatorio', 'mais', 'fiscal', 'agenda', 'recados', 'tarefas', 'equipe', 'documentos', 'ajustes'];
  let telaAntes = '';
  function render() {
    const el = $('#tela'), nav = $('#abas');
    $('#faixa-exemplo').hidden = !EXEMPLO;
    $('#quem').innerHTML = eu ? '<button data-a="sair"><span>' + esc(eu.nome.split(' ')[0]) + '</span>' + ic('sair') + 'Sair</button>' : '';
    $('#faixa-privada').hidden = !privada || EXEMPLO || !!conta(); faixaConta();
    const entra = n => { el.classList.toggle('entra', telaAntes !== n); telaAntes = n; };
    if (!C) { nav.hidden = true; entra('#inicio' + vinda); el.innerHTML = vinda ? telaEspera() : telaInicio(); return; }
    if (!eu) { nav.hidden = true; entra('#entrar'); el.innerHTML = telaEntrar(); return; }
    let t = soEtq() ? 'etiquetas' : location.hash.slice(1) || (C.soEtq ? 'etiquetas' : 'hoje'); if (!T[t] || (SO_GESTOR.includes(t) && !gestor())) t = 'hoje';
    if (t !== 'hoje') dia = hoje();
    const abas = [['hoje', 'hoje', 'Hoje'], C.soEtq ? ['etiquetas', 'etiqueta', 'Etiquetas'] : ['lancar', 'mais', 'Lançar']].concat(gestor() ? [['painel', 'painel', 'Painel'], ['relatorio', 'folha', 'Relatórios'], ['mais', 'menu', 'Mais']] : []);
    const atual = ['fiscal', 'agenda', 'recados', 'tarefas', 'equipe', 'documentos', 'ajustes'].includes(t) ? 'mais' : ['lancar', 'etiquetas'].includes(t) ? (C.soEtq ? 'etiquetas' : 'lancar') : t;
    nav.hidden = soEtq(); nav.innerHTML = abas.map(a => '<a href="#' + a[0] + '"' + (a[0] === atual ? ' aria-current="page"' : '') + '>' + ic(a[1]) + a[2] + '</a>').join('');
    const lembrar = gestor() && !EXEMPLO && !conta() && REGS.length > 20 && (!C.ultimaCopia || R.entre(C.ultimaCopia, hoje()) >= 7);
    el.innerHTML = (lembrar && t !== 'ajustes' ? '<p class="faixa">Faz mais de 7 dias sem cópia de segurança. <a href="#ajustes">Baixar agora</a></p>' : '') + T[t]();
    entra(t); porFotos(el);
  }
  window.addEventListener('hashchange', () => {
    if (location.hash === '#tutorial') { history.replaceState(null, '', '#mais'); return tutorial(); }
    fila = null; fechar(); render(); scrollTo(0, 0); });

  /* ---------- ver um registro ---------- */
  const dataEtq = s => { const d = R.br(R.iso(new Date(s))); return d.slice(0, 6) + d.slice(8) + ' ' + R.hora(s); };
  const quadro = r => { const c = R.ETIQUETA[r.cat] || {}; return '<div class="etq"><strong>' + esc(r.nome) + '</strong><p>' + (c.inicio || 'Preparo') + ' ' + dataEtq(r.em) + '</p><p class="etq-val">Validade <b>' + dataEtq(r.validade) + '</b></p>' + (r.fornecedor ? '<p>' + esc(r.fornecedor) + '</p>' : '') + '<p>' + (/^(até|de|abaixo) /.test(r.cons) ? 'Conservar ' : '') + esc(r.cons) + '. Por ' + esc(r.resp || r.quem) + '</p></div>'; };
  function imprimirEtq(r, n, p) {
    const st = document.createElement('style'), [w, h] = p.split('x'); st.textContent = '@media print { @page { size: ' + (p === 'A4' ? 'A4; margin: 10mm' : w + 'mm ' + h + 'mm; margin: 0') + '; } }'; document.head.append(st);
    $('#impressao').innerHTML = '<div class="etqs t' + p + '">' + quadro(r).repeat(n) + '</div>';
    const limpa = () => { st.remove(); $('#impressao').innerHTML = ''; }; window.addEventListener('afterprint', limpa, { once: true }); window.print();
  }
  function verEtiqueta(r) {
    const s = R.sitEtiqueta(r, agora());
    abrir(r.nome, quadro(r) + (r.resp ? '<p class="muted">Responsável: ' + esc(r.resp) + '. Registrada por ' + esc(r.quem) + '.</p>' : '') + (s === 'vencida' ? '<p class="erro">Venceu. Descarte: a portaria proíbe usar ou trocar a validade (arts. 45 e 46).</p>' : r.baixa ? '<p class="nota">' + esc(r.baixa.destino) + ' em ' + quandoE(r.baixa.em) + ' por ' + esc(r.baixa.quem) + '.</p>' : '') + imgFoto(r.fotoId) +
      (r.anulado ? '<p class="nota">Anulado por ' + esc(r.anulado.quem) + ': ' + esc(r.anulado.motivo) + '</p>' : (s === 'vencida' || r.baixa ? '' : '<div class="duas-c">' + campo('Cópias', inp('copias', r.copias || 1, 'type="number" min="1" max="60" id="copias"')) + campo('Papel', '<select id="papel-etq">' + PAPEIS.map(x => '<option value="' + x[0] + '"' + (x[0] === C.papelEtq ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>') + '</div><button class="btn pri cheio" data-a="imp-etq" data-id="' + esc(r.id) + '">' + ic('imprimir') + 'Imprimir etiqueta</button><p class="muted">Sem impressora? Copie estes dados à mão na etiqueta.</p>') +
        (r.baixa ? '' : '<div class="acoes">' + (s === 'vencida' ? '' : '<button class="btn" data-a="baixa" data-id="' + esc(r.id) + '" data-d="Usado">Usei tudo</button>') + '<button class="btn' + (s === 'vencida' ? ' pri' : '') + '" data-a="baixa" data-id="' + esc(r.id) + '" data-d="Descartado">Descartei</button></div>') + (gestor() ? '<button class="btn liso" data-a="anular" data-id="' + esc(r.id) + '">Anular, foi engano</button>' : '')));
    porFotos(dlg);
  }
  function ver(id) {
    const r = REGS.find(x => x.id === id); if (!r) return;
    if (r.tipo === 'sessao' && !r.fim && !r.anulado) return verSessao(r);
    if (r.tipo === 'etiqueta') return verEtiqueta(r);
    const conf = gestor() && porConferir().some(x => x.id === r.id);
    const l = [['Resultado', resultado(r)], r.valor != null && ['Limite', r.limTxt || R.faixa(r.min, r.max)], ['Quem', r.quem + ' (' + r.funcao + ')'], ['Quando', R.br(R.iso(new Date(r.em))) + ' às ' + R.hora(r.em)], r.slot && ['Prazo', 'até ' + r.slot + (new Date(r.em) > R.prazo(r.dia, r.slot) ? ', registrado depois' : '')], r.detalhe && ['Detalhes', r.detalhe], r.conf && ['Conferência', (r.conf.ok ? 'Aprovado por ' : 'Devolvido por ') + r.conf.quem + (r.conf.texto ? ': ' + r.conf.texto : '')], r.obs && ['Observação', r.obs], r.acao && ['O que foi feito', r.acao], r.plano && !r.correcao && ['Correção', txtPlano(r)], r.correcao && ['Resolvido', R.br(R.iso(new Date(r.correcao.em))) + ', ' + r.correcao.quem + ': ' + r.correcao.texto], r.anulado && ['Anulado', r.anulado.quem + ': ' + r.anulado.motivo]].filter(Boolean);
    abrir(r.nome, '<dl class="ficha">' + l.map(x => '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>').join('') + '</dl>' + (r.itens && r.itens.length ? '<ul class="itens-ver">' + r.itens.map(i => '<li class="' + (i.ok ? 'sim' : 'nao') + '">' + ic(i.ok ? 'check' : 'x') + esc(i.t) + '</li>').join('') + '</ul>' : '') + imgFoto(r.fotoId) + (conf ? '<div class="acoes"><button class="btn pri" data-a="aprovar" data-id="' + esc(r.id) + '">Aprovar</button><button class="btn" data-a="devolver" data-id="' + esc(r.id) + '">Devolver</button></div>' : '') + (r.correcao ? imgFoto(r.correcao.fotoId, 'Foto da correção') : '') +
      (!gestor() && r.plano && r.plano.quemId === eu.id && abertas().includes(r) ? '<div class="acoes"><button class="btn pri" data-a="resolver" data-id="' + esc(r.id) + '">Marcar como resolvido</button></div>' : '') +
      (gestor() && !r.anulado ? '<div class="acoes">' + (abertas().includes(r) ? '<button class="btn pri" data-a="resolver" data-id="' + esc(r.id) + '">Marcar como resolvido</button><button class="btn" data-a="plano" data-id="' + esc(r.id) + '">' + (r.plano ? 'Mudar responsável' : 'Passar para alguém') + '</button>' : '') + '<button class="btn perigo" data-a="anular" data-id="' + esc(r.id) + '">Anular registro</button></div><p class="muted">Registro não se edita nem se apaga. Se foi engano, anule com o motivo e registre de novo.</p>' : ''));
    porFotos(dlg);
  }
  function verSessao(s) {
    const st = R.situacaoSessao(s, agora()), tr = s.modo === 'transporte';
    abrir(s.nome, '<p class="' + (st.descartar ? 'erro' : 'nota') + '">' + (st.descartar ? 'Passou do tempo ou da temperatura do art. 60. O alimento deve ser descartado.' : 'Pela pior leitura até agora, pode ficar até ' + R.hora(st.limite) + ' (' + st.horas + ' h desde o início).') + '</p><ul class="simples lado">' + s.leituras.map(l => '<li><strong>' + R.graus(l.temp) + '</strong><small>' + R.hora(l.em) + ', ' + esc(l.quem) + '</small></li>').join('') + '</ul>' +
      '<form data-f="leitura" data-id="' + esc(s.id) + '">' + campoT(tr ? 'Temperatura na chegada' : 'Nova medição', false) + '<div class="jan-pe">' + (tr ? '' : '<button type="button" class="btn" data-a="encerrar" data-id="' + esc(s.id) + '">Encerrar exposição</button>') + '<button class="btn pri">' + (tr ? 'Registrar chegada' : 'Registrar medição') + '</button></div></form>');
  }

  /* ---------- ações de clique ---------- */
  const A = {
    async li(b) { const r = C.recados.find(x => x.id === b.dataset.id); r.lidos.push({ id: eu.id, em: agora().toISOString() }); await salvarC(); render(); },
    async 'tira-rec'(b) { if (!confirm('Tirar este recado?')) return; C.recados = C.recados.filter(r => r.id !== b.dataset.id); await salvarC(); render(); },
    plano(b) { const r = REGS.find(x => x.id === b.dataset.id), p = r.plano || {}; abrir('Quem resolve?', '<form data-f="plano" data-id="' + esc(r.id) + '">' + campo('Responsável', sel('quem', C.pessoas.filter(x => !x.saiu).map(x => [x.id, x.nome + ', ' + x.funcao]), p.quemId || r.quemId)) + campo('Resolver até', '<input type="date" name="prazo" min="' + hoje() + '" value="' + (p.prazo && p.prazo >= hoje() ? p.prazo : R.somar(hoje(), 1)) + '" required>') + pe('Passar correção') + '</form>'); },
    'rel-dias'(b) { rel = { de: R.somar(hoje(), 1 - b.dataset.n), ate: hoje(), fotos: false }; location.hash = 'relatorio'; },
    async baixa(b) { const r = Object.assign({}, REGS.find(x => x.id === b.dataset.id), { baixa: { em: agora().toISOString(), quem: eu.nome, destino: b.dataset.d } }); await gravar(r); fechar(); render(); toast(b.dataset.d === 'Usado' ? 'Baixa registrada.' : 'Descarte registrado.'); },
    async 'imp-etq'(b) {
      const r = REGS.find(x => x.id === b.dataset.id), n = Math.max(1, Math.min(60, parseInt($('#copias').value, 10) || 1)), p = $('#papel-etq').value;
      if (C.papelEtq !== p) { C.papelEtq = p; await salvarC(); }
      imprimirEtq(r, n, p);
    },
    'etq-novo'() { abrir('Outro produto', formEtq(true)); ajustaEtiqueta(true); },
    'etq-prod'(b) { const x = produtosEtq().find(p => p.nome === b.dataset.n); return x ? abreEtq(x) : render(); },
    'etq-ins'(b) { const x = insumoDe(b.dataset.n); return x ? abreEtq(x, true) : render(); },
    'etq-livre'() { abrir('Escrever etiqueta', formEtq(true, buscaEtq.trim().slice(0, 60))); ajustaEtiqueta(true); },
    qtd(b) { const i = b.closest('form').elements.copias; i.value = Math.max(1, Math.min(60, (parseInt(i.value, 10) || 0) + +b.dataset.n)); },
    async 'etq-tirar'(b) { if (!confirm('Tirar "' + b.dataset.n + '" da tela de etiquetas? As etiquetas já feitas continuam nos registros.')) return; const k = chaveEtq(b.dataset.n); C.etqProd = (C.etqProd || []).filter(x => chaveEtq(x.nome) !== k); C.etqFora = (C.etqFora || []).filter(x => x.k !== k).concat({ k, em: agora().toISOString() }); await salvarC(); fechar(); render(); toast('Botão tirado da tela.'); },
    'etq-cad'() { abrir('Cadastrar vários produtos', '<form data-f="etq-cad">' + campo('Tipo', sel('cat', [['', 'Escolha o tipo']].concat(Object.entries(R.ETIQUETA).map(x => [x[0], x[1].nome])), '').replace('<select ', '<select required ')) + campo('Produtos deste tipo', '<textarea name="lista" rows="7" maxlength="6000" required placeholder="Molho de tomate&#10;Arroz branco"></textarea>', 'Um por linha. O tipo define a validade, então cadastre um tipo por vez.') + pe('Cadastrar') + '</form>'); },
    async 'so-etq'() { C.soEtq = !C.soEtq; await salvarC(); render(); toast(C.soEtq ? 'Pronto. Aqui, o funcionário só vê a tela de etiquetas.' : 'Este aparelho voltou ao normal.'); },
    async aprovar(b) { await gravar(Object.assign({}, REGS.find(x => x.id === b.dataset.id), { conf: { em: agora().toISOString(), quem: eu.nome, ok: true, texto: '' } })); fechar(); render(); const p = porConferir()[0]; toast(p ? 'Aprovado. Próxima.' : 'Aprovado. Tudo conferido.'); if (p) ver(p.id); },
    devolver(b) { abrir('Devolver tarefa', '<form data-f="devolver" data-id="' + esc(b.dataset.id) + '">' + campo('O que precisa ser refeito?', '<textarea name="texto" rows="3" maxlength="300" required></textarea>', 'Fica nas correções até você confirmar que resolveu.') + pe('Devolver tarefa') + '</form>'); },
    modelos() { const tem = C.tarefas.filter(t => !t.ate).map(t => t.nome), l = MODELO.BIBLIOTECA.map((m, i) => [m, i]).filter(x => !tem.includes(x[0].nome)); abrir('Modelos prontos', l.length ? '<form data-f="modelos"><p class="nota">Marque o que serve para a sua operação. Depois dá para mudar itens, horários e quem faz.</p><div class="caixas uma">' + l.map(([m, i]) => '<label class="caixa"><input type="checkbox" name="m' + i + '"><span><strong>' + esc(m.nome) + '</strong><small>' + (m.itens ? m.itens.length + ' itens. ' : '') + (m.cada ? 'A cada ' + m.cada + ' dias' : m.dias ? 'Semanal' : 'Todo dia') + (m.norma ? '. ' + esc(m.norma) : '. Rotina da operação') + '</small></span></label>').join('') + '</div>' + pe('Acrescentar marcadas') + '</form>' : '<p>Você já usa todos os modelos.</p>'); },
    async aviso() { C.aviso = !C.aviso; await salvarC(); if (C.aviso) { avisados = null; bipe(); acesa(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } else if (trava) { trava.release().catch(() => {}); trava = null; } render(); toast(C.aviso ? 'Aviso ligado. Deixe o app aberto neste aparelho.' : 'Aviso desligado.'); },
    'testar-som': () => bipe(),
    fechar() { fila = null; fechar(); }, tutorial: () => tutorial(),
    anotei() { fechar(); tutorial(); },
    rodada() { const l = deAgora(minhas(ocs(hoje()))).l; fila = { i: 0, l: l.map(o => ({ id: o.t.id, slot: o.slot })) }; if (l.length === 1) fila = null; if (l.length === 1) A.fazer({ dataset: { id: l[0].t.id, slot: l[0].slot } }); else seguirFila(); },
    'conta-abrir'() { if (!conta() && C && !gestor()) return barrado(); abrir(conta() ? 'Entrar de novo na conta' : 'Entrar na conta', formConta()); },
    async 'conta-agora'() { await NUVEM.sincronizar(); faixaConta(); toast(textoConta()); },
    'conta-buscar': () => buscarDaConta(),
    'conta-zero'() { vinda = ''; render(); },
    async 'conta-levar'() {
      const d = await BANCO.espiar('checklist-cvs3'), u = conta().uid; if (!d) return A['conta-zero']();
      await BANCO.trocarTudo(d.config, d.registros, d.fotos); localStorage.setItem('cvs3:levado', u);
      C = d.config; REGS = d.registros; vinda = ''; render(); toast('Levando para a conta. Pode continuar usando.'); NUVEM.sincronizar();
    },
    async 'conta-sair'() {
      const u = conta().uid;
      if (C) {
        await NUVEM.sincronizar(); const n = await NUVEM.pendentes();
        if (n) return abrir('Ainda não dá para sair', '<p>' + (n === 1 ? 'Falta 1 item' : 'Faltam ' + n + ' itens') + ' para subir para a conta. Conecte à internet, toque em Salvar agora e tente de novo.</p>');
        if (!confirm('Sair da conta neste aparelho? O checklist continua salvo na conta e volta quando você entrar de novo.')) return;
      }
      await NUVEM.sair(); C = null; REGS = []; eu = null; fechar(); await BANCO.apagar('checklist-cvs3-' + u);
      if (localStorage.getItem('cvs3:levado') === u) { await BANCO.apagar('checklist-cvs3'); localStorage.removeItem('cvs3:levado'); } // já está inteiro na conta
      location.hash = ''; await comecar();
    },
    sair() { buscaEtq = ''; TOUR.parar(); fila = null; eu = null; dia = hoje(); area = 'todas'; fechar(); location.hash = ''; render(); },
    dia(b) { const d = R.somar(dia, +b.dataset.n); if (d <= hoje()) dia = d; render(); },
    area(b) { area = b.dataset.v; render(); },
    ver: b => ver(b.dataset.id),
    sinal(b) { b.textContent = b.textContent === '−' ? '+' : '−'; const i = b.nextElementSibling; i.focus(); i.dispatchEvent(new Event('input', { bubbles: true })); },
    entrar(b) { const p = pessoa(b.dataset.id); abrir(p.nome, '<form data-f="entrar" data-id="' + esc(p.id) + '">' + campo('PIN', inp('pin', '', PINX + 'type="password" required autofocus')) + pe('Entrar', p.gestor ? '<button type="button" class="btn liso" data-a="esqueci" data-id="' + esc(p.id) + '">Esqueci o PIN</button>' : '') + (p.gestor ? '' : '<p class="muted">Esqueceu? O gestor cria outro em Mais, Equipe.</p>') + '</form>'); },
    esqueci(b) { abrir('Criar outro PIN', '<form data-f="recuperar" data-id="' + esc(b.dataset.id) + '">' + campo('Código de recuperação', inp('codigo', '', 'required autocomplete="off" maxlength="12"'), 'Aquele de 8 letras e números mostrado quando o checklist foi criado.') + campo('PIN novo', inp('pin', '', PINX + 'type="password" required')) + pe('Trocar PIN') + '</form>'); },
    fazer(b) {
      const t = tarefa(b.dataset.id), slot = b.dataset.slot;
      abrir(t.nome, '<form data-f="fazer" data-id="' + esc(t.id) + '" data-slot="' + esc(slot) + '">' + (t.instrucoes ? '<p class="nota">' + esc(t.instrucoes) + '</p>' : '') +
        (t.tipo === 'temp' ? campoT('Temperatura agora', t.max != null && t.max < 0, 'Limite: ' + R.faixa(t.min, t.max)) + '<p class="julga" role="status"></p>' : '') +
        (t.itens && t.itens.length ? '<fieldset class="itens"><legend>Confira cada item</legend>' + t.itens.map((x, i) => cx('it' + i, esc(x))).join('') + '</fieldset>' : '') + campoFoto(t.foto) + '<div class="so-nao campo" hidden><label><span class="rot">O que foi feito para corrigir?</span><textarea name="acao" rows="2" maxlength="400"></textarea></label></div>' + campo('Observação (opcional)', '<input name="obs" maxlength="300">') +
        '<div class="jan-pe"><button type="button" class="btn" data-a="nao-feito" data-id="' + esc(t.id) + '" data-slot="' + esc(slot) + '">Não deu para fazer</button><button class="btn pri">' + (t.tipo === 'temp' ? 'Registrar temperatura' : 'Marcar como feito') + '</button></div>' + (t.norma ? '<p class="muted norma">' + esc(t.norma) + '</p>' : '') + '</form>');
    },
    'nao-feito'(b) { const t = tarefa(b.dataset.id); fotoAtual = null; abrir(t.nome, '<form data-f="naofeito" data-id="' + esc(t.id) + '" data-slot="' + esc(b.dataset.slot) + '">' + campo('Por que não foi feito, e o que ficou combinado?', '<textarea name="acao" rows="3" maxlength="400" required></textarea>', 'Vai para as correções do gestor.') + campoFoto(false) + pe('Registrar como não feito') + '</form>'); },
    lancar(b) {
      const m = b.dataset.m;
      if (m === 'etiqueta') { abrir('Etiqueta de validade', formEtq(false)); return ajustaEtiqueta(true); }
      if (m === 'recebimento') abrir('Recebimento', '<form data-f="recebimento">' + campo('Produto', inp('nome', '', 'required maxlength="80" list="ja-prod" autocomplete="off"') + jaUsei('ja-prod', REGS.filter(r => r.tipo === 'recebimento').map(r => r.nome))) + '<div class="duas-c">' + campo('Fornecedor', inp('fornecedor', '', 'required maxlength="80" list="ja-forn" autocomplete="off"') + jaUsei('ja-forn', REGS.filter(r => r.tipo === 'recebimento').map(r => (/^Fornecedor: (.*?)\. (?:Lote ou nota|Validade|[A-Z])/.exec(r.detalhe || '') || [])[1]))) + campo('Lote ou nota (opcional)', inp('lote', '', 'maxlength="60"')) + '</div>' + campo('Tipo', sel('cat', Object.entries(R.RECEBIMENTO).map(x => [x[0], x[1].nome]), 'carne')) + '<div data-temp>' + campoT('Temperatura do produto', false) + '<p class="julga" role="status"></p></div>' + campo('Validade', '<input type="date" name="validade" required>') + '<div class="caixas">' + cx('embalagem', 'Embalagem inteira, limpa e seca') + cx('sensorial', 'Cor, cheiro e aspecto normais') + '</div>' + campo('O que fez com a mercadoria', sel('decisao', [['Aceito', 'Aceitei'], ['Devolvido', 'Devolvi ao fornecedor'], ['Separado', 'Separei e identifiquei']], 'Aceito')) + '<div class="so-nao campo" hidden><label><span class="rot">O que foi combinado?</span><textarea name="acao" rows="2" maxlength="400"></textarea></label></div>' + campoFoto(false, 'Foto da etiqueta ou nota') + pe('Registrar recebimento') + '<p class="muted norma">Arts. 30, 31 e 174. Se o rótulo ou o frigorífico indicar outra temperatura, vale a do fabricante.</p></form>');
      else if (m === 'amostra') abrir('Amostra de alimento', '<form data-f="amostra">' + campo('Preparação', inp('nome', '', 'required maxlength="80"')) + campo('Quantidade em gramas', inp('gramas', 100, 'type="number" min="1" max="2000" required'), 'Mínimo de 100 g.') + '<p class="nota">Colher no último terço da distribuição, com o mesmo utensílio de servir, em saco estéril identificado. Guardar 96 horas, de −18 a 4 °C; líquidos só na geladeira.</p>' + campoFoto(false, 'Foto do saco identificado') + pe('Registrar amostra') + '<p class="muted norma">Art. 99, para self-service, por quilo, bufê e outros serviços de alimentação coletiva.</p></form>');
      else abrir(NOMES[m], '<form data-f="nova-sessao" data-m="' + m + '">' + campo('Alimento', inp('nome', '', 'required maxlength="80"')) + campo('Como é servido', sel('faixa', Object.entries(R.EXPOSICAO), 'quente')) + campoT(m === 'transporte' ? 'Temperatura na saída' : 'Temperatura no início', false) + '<p class="julga" role="status"></p>' + pe(m === 'transporte' ? 'Registrar saída' : 'Começar a medir') + '<p class="muted norma">' + (m === 'transporte' ? 'Arts. 60 e 110: registrar hora e temperatura no início e no fim.' : 'Arts. 60 e 73: medir no início e a cada 2 horas, até o fim.') + '</p></form>');
    },
    sessao: b => verSessao(REGS.find(r => r.id === b.dataset.id)),
    encerrar(b) { const s = REGS.find(r => r.id === b.dataset.id), st = R.situacaoSessao(s, agora()); abrir('Encerrar: ' + s.nome, '<form data-f="encerrar" data-id="' + esc(s.id) + '">' + campo('Destino da sobra', sel('destino', st.descartar ? [['descartado', 'Descartado']] : [['sem sobra', 'Não sobrou'], ['descartado', 'Descartado']], '')) + pe('Encerrar exposição') + '</form>'); },
    resolver(b) { abrir('Marcar como resolvido', '<form data-f="resolver" data-id="' + esc(b.dataset.id) + '">' + campo('Como foi resolvido?', '<textarea name="texto" rows="3" maxlength="400" required></textarea>') + campoFoto(false) + pe('Marcar como resolvido') + '</form>'); },
    anular(b) { abrir('Anular registro', '<form data-f="anular" data-id="' + esc(b.dataset.id) + '">' + campo('Motivo', '<textarea name="motivo" rows="2" maxlength="300" required></textarea>', 'O registro continua no relatório, na lista de anulados.') + pe('Anular registro') + '</form>'); },
    'ed-tarefa'(b) {
      const t = tarefa(b.dataset.id) || { nome: '', area: 'Limpeza', tipo: 'check', dias: MODELO.TODOS, horarios: ['17:00'], foto: false, min: null, max: 4, uma: b.dataset.uma ? R.somar(hoje(), 1) : null }, novo = !t.id;
      abrir(novo ? 'Nova tarefa' : 'Editar tarefa', '<form data-f="tarefa" data-id="' + esc(t.id || '') + '">' + campo('Nome', inp('nome', t.nome, 'required maxlength="80"')) + '<div class="duas-c">' + campo('Área', inp('area', t.area, 'list="areas" required maxlength="40"')) + campo('Tipo', sel('tipo', [['check', 'Feito ou não feito'], ['temp', 'Medir temperatura']], t.tipo)) + '</div><datalist id="areas">' + MODELO.AREAS.map(a => '<option value="' + a + '">').join('') + '</datalist>' +
        '<div class="duas-c so-temp">' + campo('Mínimo em °C (opcional)', inp('min', t.min == null ? '' : String(t.min).replace('.', ','), 'maxlength="6"')) + campo('Máximo em °C', inp('max', t.max == null ? '' : String(t.max).replace('.', ','), 'maxlength="6"')) + '</div>' +
        '<div class="so-check">' + campo('Itens para conferir, um por linha (opcional)', '<textarea name="itens" rows="4" maxlength="2000">' + esc((t.itens || []).join('\n')) + '</textarea>') + '</div>' +
        campo('Repetição', sel('rep', [['dias', 'Em dias da semana'], ['cada', 'A cada tantos dias'], ['uma', 'Uma vez só']], t.uma ? 'uma' : t.cada ? 'cada' : 'dias')) +
        '<div class="so-uma duas-c">' + campo('Dia', '<input type="date" name="umaDia" value="' + (t.uma || hoje()) + '">') + campo('Até', '<input type="time" name="umaHora" value="' + (t.uma ? t.horarios[0] : '17:00') + '">') + '</div>' +
        '<div class="so-dias"><div class="dias" role="group" aria-label="Dias da semana">' + DIAS.map((d, i) => '<label><input type="checkbox" name="d' + i + '"' + ((t.dias || MODELO.TODOS).includes(i) ? ' checked' : '') + '><span>' + d + '</span></label>').join('') + '</div>' + campo('Horários limite', inp('horarios', (t.horarios || ['17:00']).join(', '), 'maxlength="60"'), 'Separe com vírgula. Exemplo: 10:00, 17:00') + '</div>' +
        '<div class="so-cada duas-c">' + campo('A cada quantos dias', inp('cada', t.cada || 30, 'type="number" min="1" max="730"')) + campo('Próxima vez em', '<input type="date" name="inicio" value="' + (novo ? hoje() : t.cada ? R.vence(t, porTarefa()[t.id] || []) : hoje()) + '">') + '</div>' +
        campo('Quem faz', sel('funcao', [['', 'Qualquer pessoa'], ['#pessoas', 'Escolher o funcionário'], ['#gestor', 'Só o gestor']].concat(funcoes().map(f => [f, 'Todos da função ' + f])), t.soGestor ? '#gestor' : t.funcao || (R.escolhidos(t, C.pessoas).length ? '#pessoas' : ''))) +
        '<fieldset class="so-pessoas quem"><legend></legend>' + C.pessoas.filter(p => !p.saiu).map(p => '<label class="caixa"><input type="checkbox" name="q-' + esc(p.id) + '"' + ((t.pessoas || []).includes(p.id) ? ' checked' : '') + '><span>' + esc(p.nome) + '<small>' + esc(p.funcao) + '</small></span></label>').join('') + '</fieldset>' + cx('foto', 'Exigir foto para concluir', t.foto) + campo('Como fazer (opcional)', '<textarea name="instrucoes" rows="2" maxlength="400">' + esc(t.instrucoes) + '</textarea>') + (t.norma ? '<p class="muted norma">' + esc(t.norma) + '</p>' : '') + pe(novo ? 'Criar tarefa' : 'Salvar tarefa', novo ? '' : '<button type="button" class="btn perigo" data-a="fim-tarefa" data-id="' + esc(t.id) + '">Excluir tarefa</button>') + '</form>');
      ajustaTarefa();
    },
    async 'fim-tarefa'(b) { const t = tarefa(b.dataset.id); if (!confirm('Excluir a tarefa "' + t.nome + '"? Ela some da lista. Os registros já feitos continuam nos relatórios.')) return; t.ate = R.somar(hoje(), -1); await salvarC(); fechar(); render(); toast('Tarefa excluída.'); },
    'ed-pessoa'(b) {
      const p = pessoa(b.dataset.id) || { nome: '', funcao: 'Cozinha', manipula: true }, novo = !p.id;
      abrir(novo ? 'Novo funcionário' : p.nome, '<form data-f="pessoa" data-id="' + esc(p.id || '') + '">' + campo('Nome', inp('nome', p.nome, 'required maxlength="60"')) + campo('Função', inp('funcao', p.funcao, 'list="fun" required maxlength="40"'), 'As tarefas desta função já aparecem para ele. Pode digitar uma nova.') + '<datalist id="fun">' + funcoes().map(f => '<option value="' + esc(f) + '">').join('') + '</datalist>' + campo(novo ? 'PIN de 4 números' : 'PIN novo (deixe vazio para manter)', inp('pin', '', PINX + (novo ? 'required' : ''))) + listaTarefas(p) + '<div class="caixas">' + cx('manipula', 'Manipula ou serve alimentos', p.manipula) + cx('gestor', 'Gestor ou gerente: acesso total. Cria e edita tarefas, equipe, relatórios e ajustes', p.gestor) + '</div>' + campo('Último exame (coprocultura e parasitológico)', '<input type="date" name="exame" max="' + R.iso(agora()) + '" value="' + esc(p.exame || '') + '">', 'Só a data. Não anote o resultado aqui: é dado de saúde da pessoa.') + '<div class="duas-c">' + campo('Curso de Boas Práticas em', '<input type="date" name="curso" max="' + R.iso(agora()) + '" value="' + esc(p.curso || '') + '">') + campo('Carga horária', inp('cursoHoras', p.cursoHoras || '', 'type="number" min="0" max="400"')) + '</div>' + pe(novo ? 'Cadastrar funcionário' : 'Salvar funcionário', novo ? '' : '<button type="button" class="btn perigo" data-a="saiu" data-id="' + esc(p.id) + '">Excluir funcionário</button>') + '</form>');
    },
    async saiu(b) { const p = pessoa(b.dataset.id); if (p.gestor && outrosGestores(p.id) === 0) { const m = 'Este é o único gestor. Marque outra pessoa como gestor antes.', f = $('form', dlg); return dlg.open && f ? erro(f, m) : toast(m); } if (!confirm('Excluir ' + p.nome + ' da equipe? O PIN e as datas de exame e curso são apagados. Os registros que já fez continuam nos relatórios, com o nome.')) return; p.saiu = hoje(); ['pin', 'sal', 'exame', 'curso', 'cursoHoras'].forEach(k => delete p[k]); await salvarC(); if (p.id === eu.id) return A.sair(); fechar(); render(); toast('Funcionário excluído.'); },
    'ed-doc'(b) { const d = C.documentos.find(x => x.id === b.dataset.id) || { nome: '', norma: '' }; abrir(d.id ? d.nome : 'Novo documento', '<form data-f="doc" data-id="' + esc(d.id || '') + '">' + campo('Nome', inp('nome', d.nome, 'required maxlength="100"')) + '<div class="duas-c">' + campo('Data do documento', '<input type="date" name="data" value="' + esc(d.data || '') + '">', 'Vazio conta como falta.') + campo('Vence em (se tiver)', '<input type="date" name="validade" value="' + esc(d.validade || '') + '">') + '</div>' + campo('Onde está guardado', inp('onde', d.onde || '', 'maxlength="100"')) + pe('Salvar documento', d.id ? '<button type="button" class="btn perigo" data-a="tira-doc" data-id="' + esc(d.id) + '">Excluir documento</button>' : '') + '</form>'); },
    async 'tira-doc'(b) { if (!confirm('Excluir "' + (C.documentos.find(d => d.id === b.dataset.id) || {}).nome + '" da lista de documentos?')) return; C.documentos = C.documentos.filter(d => d.id !== b.dataset.id); await salvarC(); fechar(); render(); toast('Documento excluído.'); },
    csv, async imprimir() { $('#impressao').innerHTML = relatorioHtml(relatorioDados()); await porFotos($('#impressao')); window.print(); },
    async copia() {
      const b64 = b => new Promise((ok, no) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = no; l.readAsDataURL(b); });
      const partes = ['{"app":"checklist-cvs3","v":1,"config":' + JSON.stringify(C) + ',"registros":' + JSON.stringify(REGS) + ',"fotos":['];
      const ids = [...new Set((await BANCO.idsFotos()).concat(...(conta() ? REGS.map(NUVEM.fotosDe) : [])))], achadas = [];
      for (const id of ids) { const b = await acharFoto(id); if (b) achadas.push([id, b]); }
      for (let i = 0; i < achadas.length; i++) partes.push((i ? ',' : '') + JSON.stringify({ id: achadas[i][0], d: await b64(achadas[i][1]) }));
      partes.push(']}'); baixar('copia-checklist-' + hoje() + '.json', new Blob(partes, { type: 'application/json' }));
      C.ultimaCopia = hoje(); await salvarC(); render(); toast(achadas.length < ids.length ? 'Cópia baixada, mas faltaram ' + (ids.length - achadas.length) + ' fotos. Tente de novo com internet.' : 'Cópia baixada. Guarde fora deste aparelho.');
    },
    async 'resumo-dia'() {
      const l = ocs(hoje()), s = R.resumo(l), n = e => l.filter(o => o.estado === e).map(o => '- ' + o.t.nome + (o.reg && o.reg.valor != null ? ': ' + R.graus(o.reg.valor) : '') + (o.slot ? ' (até ' + o.slot + ')' : ''));
      const bl = (t, x) => x.length ? '\n\n' + t + ':\n' + x.join('\n') : '';
      const txt = C.empresa + ', ' + R.br(hoje()) + '\n' + s.registrados + ' de ' + s.total + ' tarefas registradas.' + bl('Fora do padrão', n('fora')) + bl('Não feito', n('naofeito')) + bl('Atrasado', n('atrasado')) + bl('Vencido, descartar', vencidas().map(r => '- ' + r.nome));
      abrir('Resumo de hoje', '<textarea rows="12" readonly aria-label="Resumo">' + esc(txt) + '</textarea><p class="muted">Você escolhe para quem mandar.</p><div class="jan-pe"><button class="btn" data-a="copiar-resumo">Copiar</button><a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '">Abrir no WhatsApp</a></div>');
    },
    async 'copiar-resumo'() { const a = $('textarea', dlg); try { await navigator.clipboard.writeText(a.value); toast('Resumo copiado.'); } catch (e) { a.select(); toast('Selecionei o texto. Copie com o teclado.'); }
    }
  };
  const jaUsei = (id, l, max) => '<datalist id="' + id + '">' + [...new Set(l.filter(Boolean))].slice(-(max || 80)).map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>';
  function ajustaEtiqueta(trocou) {
    const f = $('form[data-f="etiqueta"]', dlg); if (!f) return; const c = R.ETIQUETA[f.elements.cat.value], v = f.elements.val, ag = agora();
    if (!c) { $('.so-ind', f).hidden = $('.so-val', f).hidden = true; f.elements.fornecedor.required = f.elements.cons.required = v.required = false; $('.vence', f).innerHTML = $('.norma', f).textContent = ''; return; }
    if (trocou) { v.min = R.iso(ag); v.required = !c.h; v.max = c.h ? R.iso(R.validade(f.elements.cat.value, ag)) : ''; v.value = v.max; }
    $('.so-ind', f).hidden = f.elements.cat.value !== 'aberto'; f.elements.fornecedor.required = f.elements.cons.required = f.elements.cat.value === 'aberto'; $('.so-val', f).hidden = c.h === 8;
    $('.dica-val', f).textContent = c.h ? 'Pode ser antes, nunca depois do limite.' : 'Copie do rótulo: o prazo depois de aberto ou descongelado é o do fabricante.';
    const q = R.validade(f.elements.cat.value, ag, c.h === 8 ? '' : v.value); $('.vence', f).innerHTML = q ? '<span>Usar até</span><b>' + quandoE(q) + '</b><span>' + esc(c.cons || '') + '</span>' : '';
    $('.norma', f).textContent = c.art.replace(/^a/, 'A') + ' da Portaria CVS 3/2026.' + (c.h ? ' Se o fabricante indicar prazo menor, vale o dele.' : '');
  }
  /* ---------- aviso sonoro com o app aberto ---------- */
  let avisados = null, trava = null, som = null, ultBipe = 0;
  function bipe() { try { som = som || new (window.AudioContext || window.webkitAudioContext)(); som.resume(); [0, .28, .56].forEach(d => { const o = som.createOscillator(), g = som.createGain(), t = som.currentTime + d; o.frequency.value = 880; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.4, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(som.destination); o.start(t); o.stop(t + .22); }); } catch (e) { /* sem som */ } }
  async function acesa() { try { if (C && C.aviso && 'wakeLock' in navigator && document.visibilityState === 'visible') trava = await navigator.wakeLock.request('screen'); } catch (e) { trava = null; } }
  document.addEventListener('visibilitychange', acesa);
  function vigiar() {
    if (!C || !C.aviso) return; const l = ocs(hoje()).filter(o => o.estado === 'atrasado').map(o => [o.t.id + o.slot + hoje(), o.t.nome + ' atrasou']).concat(vencidas().map(r => [r.id, r.nome + ' venceu: descartar']), sessoes().filter(s => { const x = R.situacaoSessao(s, agora()); return x.descartar || (s.modo !== 'transporte' && x.atrasada); }).map(s => [s.id + s.leituras.length, s.nome + ': medir de novo ou descartar']));
    const novos = l.filter(x => !avisados || !avisados.has(x[0])), primeira = !avisados; avisados = new Set(l.map(x => x[0]));
    if (!l.length || (!novos.length && Date.now() - ultBipe < 18e5)) return; ultBipe = Date.now(); bipe();
    const txt = novos.length === 1 && !primeira ? novos[0][1] : l.length + (l.length === 1 ? ' pendência na cozinha' : ' pendências na cozinha'); toast(txt);
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(g => g && g.showNotification('Checklist CVS 3', { body: txt, icon: 'assets/img/logo-160.png?v=2', tag: 'atraso' })).catch(() => {});
  }
  setInterval(vigiar, 3e4);
  /* na ficha do funcionário: o que está direcionado a ele, por área */
  function listaTarefas(p) {
    const l = ativas().filter(t => !t.soGestor), n = l.filter(t => R.ehDe(t, p)).length; if (!l.length) return '';
    const nome = p.nome ? esc(p.nome.trim().split(/\s+/)[0]) : '';
    return '<details class="quem-t"' + (p.id ? ' open' : '') + '><summary>Tarefas ' + (nome ? 'de ' + nome : 'desta pessoa') + ' <span>' + n + '</span></summary><p class="muted">Marque o que é dela. Quando entrar com o PIN, só estas aparecem na lista.</p>' +
      [...new Set(MODELO.AREAS.concat(l.map(t => t.area)))].map(a => { const x = l.filter(t => t.area === a); return x.length ? '<fieldset class="quem"><legend>' + esc(a) + '</legend>' + x.map(t => '<label class="caixa"><input type="checkbox" data-t="' + esc(t.id) + '"' + (R.ehDe(t, p) ? ' checked' : '') + '><span>' + esc(t.nome) + '<small>' + quando(t) + '. ' + esc(quemFaz(t)) + '</small></span></label>').join('') + '</fieldset>' : ''; }).join('') +
      (p.id && p.id !== eu.id ? '<button type="button" class="btn cheio" data-a="entrar" data-id="' + esc(p.id) + '">Ver a tela de ' + nome + ' com o PIN</button>' : '') + '</details>';
  }
  const funcoes = () => [...new Set(MODELO.FUNCOES.concat(C.pessoas.map(p => p.funcao), C.tarefas.map(t => t.funcao)).filter(Boolean))];
  const outrosGestores = id => C.pessoas.filter(p => p.gestor && !p.saiu && p.id !== id).length;
  function ajustaTarefa() { const f = $('form[data-f="tarefa"]', dlg); if (!f) return; const t = f.elements.tipo.value === 'temp', c = f.elements.rep.value === 'cada', u = f.elements.rep.value === 'uma'; $('.so-uma', f).hidden = !u; $('.so-temp', f).hidden = !t; $('.so-check', f).hidden = t; $('.so-dias', f).hidden = c || u; $('.so-cada', f).hidden = !c; const q = f.elements.funcao.value; $('.so-pessoas', f).hidden = !q || q === '#gestor'; $('.so-pessoas legend', f).textContent = q === '#pessoas' ? 'Só aparece para' : 'Além da função, aparece para'; }

  /* ---------- formulários ---------- */
  const tx = (f, n) => f.elements[n].value.trim();
  const faltaFoto = f => { const i = $('[data-foto][data-obrig]', f); return i && !fotoAtual; };
  const pronto = (r, ft) => {
    fechar(); recem = r.id; render(); recem = null; if (navigator.vibrate) navigator.vibrate(r.ok === false ? [40, 60, 40] : 25);
    if (fila && r.tipo === 'tarefa') { fila.i++; if (fila.l[fila.i]) { toast('Registrado. Próxima.'); return seguirFila(); } return seguirFila(); }
    toast(r.ok === false ? 'Registrado. Está nas correções do gestor.' : 'Registrado às ' + R.hora(r.em) + '.'); };
  /* erros de PIN seguidos: a espera dobra a cada 5 (até 5 minutos) e continua valendo se a página for recarregada */
  const TENTOU = 'cvs3:tentativas';
  const lerTentou = () => { try { const x = JSON.parse(localStorage.getItem(TENTOU)); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
  const gravaTentou = (id, t) => { const x = lerTentou(); if (t) x[id] = t; else delete x[id]; try { localStorage.setItem(TENTOU, JSON.stringify(x)); } catch (e) { /* sem espaço */ } };
  const presoAte = id => { const t = lerTentou()[id], f = t && t.ate ? Math.min(t.ate - Date.now(), 3e5) : 0; return f > 0 ? f : 0; }; // relógio mexido não prende ninguém por mais de 5 minutos
  const errou = id => { const t = lerTentou()[id] || { n: 0 }; t.n++; if (t.n % 5 === 0) t.ate = Date.now() + Math.min(3e5, 3e4 * 2 ** (t.n / 5 - 1)); gravaTentou(id, t); };
  const textoEspera = ms => 'Muitas tentativas. Espere ' + (ms > 6e4 ? Math.ceil(ms / 6e4) + ' minutos.' : Math.ceil(ms / 1000) + ' segundos.');
  const F = {
    async inicio(f) {
      const n = k => Math.max(0, Math.min(20, parseInt(f.elements[k].value, 10) || 0)), on = k => f.elements[k].checked, h = hoje();
      const p = { id: novoId('p'), nome: tx(f, 'nome'), funcao: 'Gestão', gestor: true, manipula: false }; await porPin(p, tx(f, 'pin'));
      const cod = Array.from(crypto.getRandomValues(new Uint8Array(8))).map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
      const ter = { geladeiras: n('geladeiras'), freezers: n('freezers') }; ['camara', 'pescado', 'coifa', 'fritadeira', 'desmonta', 'gordura', 'estoque'].forEach(k => { ter[k] = on(k); });
      const sal = novoId('s');
      C = { v: 1, empresa: tx(f, 'empresa'), endereco: '', responsavel: '', pessoas: [p], tarefas: MODELO.tarefas(ter).map(t => Object.assign(t, { id: novoId('t'), desde: h, criadaEm: agora().toISOString(), versoes: [] }, t.cada ? { inicio: R.somar(h, 7) } : {})), documentos: MODELO.DOCUMENTOS.concat(on('sushi') ? [MODELO.DOC_SUSHI] : []).map(d => ({ id: novoId('d'), nome: d[0], norma: d[1] })), codSal: sal, cod: await forte(cod, sal) };
      await salvarC(); eu = p; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      location.hash = 'tarefas'; render();
      abrir('Anote este código', '<p>Se você esquecer o PIN, só este código deixa criar outro. Ele não aparece de novo.</p><p class="codigo">' + cod + '</p><p>As tarefas mensais e semestrais começam daqui a 7 dias. Abra cada uma e acerte a data de verdade, principalmente a da caixa d’água.</p><div class="jan-pe"><button class="btn pri" data-a="anotei">Já anotei</button></div>');
    },
    async entrar(f) {
      const p = pessoa(f.dataset.id), pin = tx(f, 'pin'), falta = presoAte(p.id); if (f.dataset.vendo) return;
      if (falta) return erro(f, textoEspera(falta));
      f.dataset.vendo = '1'; const certo = await pinCerto(p, pin).finally(() => { delete f.dataset.vendo; });
      if (!certo) { errou(p.id); f.elements.pin.value = ''; f.elements.pin.focus(); return erro(f, 'PIN errado. Tente de novo.'); }
      gravaTentou(p.id, null); if (!/^p2:/.test(p.pin) && !EXEMPLO) { p.pin = await forte(pin, p.sal); await salvarC(); } // PIN do jeito antigo: troca sozinho, com o mesmo sal, para dois aparelhos chegarem ao mesmo resultado
      if (eu) location.hash = 'hoje'; eu = p; livresAberto = false; dia = hoje(); area = 'todas'; fechar(); render(); if (!viuTutorial() && !soEtq()) tutorial();
    },
    async 'conta-entrar'(f) {
      if (!conta() && C && !gestor()) return barrado(); const b = $('.btn.pri', f); b.disabled = true; let nova;
      try { nova = await NUVEM.entrar(tx(f, 'email').toLowerCase(), f.elements.senha.value); } catch (x) { return erro(f, x.message); } finally { b.disabled = false; }
      f.elements.senha.value = ''; fechar(); if (!nova && C) { await NUVEM.sincronizar(); return toast(textoConta()); }
      location.hash = ''; await comecar(true);
    },
    async recuperar(f) {
      const p = pessoa(f.dataset.id), falta = presoAte('codigo'); if (falta) return erro(f, textoEspera(falta));
      if (!await confere(C.cod, C.codSal, tx(f, 'codigo').toUpperCase())) { errou('codigo'); return erro(f, 'Código errado.'); }
      gravaTentou('codigo', null); gravaTentou(p.id, null);
      await porPin(p, tx(f, 'pin')); await salvarC(); fechar(); toast('PIN trocado. Entre com o novo.');
    },
    async fazer(f) {
      const t = tarefa(f.dataset.id), v = t.tipo === 'temp' ? lerTemp(f, 'temp') : null;
      if (t.tipo === 'temp' && v == null) return erro(f, 'Digite a temperatura, por exemplo 3,5.');
      if (faltaFoto(f)) return erro(f, 'Esta tarefa precisa de foto para concluir.');
      const itens = (t.itens || []).map((x, i) => ({ t: x, ok: f.elements['it' + i].checked })), nf = itens.filter(i => !i.ok).length;
      const ok = !nf && (v == null || R.dentro(v, t.min, t.max)), acao = ok ? '' : tx(f, 'acao');
      if (!ok && !acao) { $('.so-nao', f).hidden = false; f.elements.acao.focus(); return erro(f, nf ? (nf === 1 ? 'Falta 1 item.' : 'Faltam ' + nf + ' itens.') + ' Marque, ou escreva o que houve e registre assim mesmo.' : 'Está fora do limite. Escreva o que foi feito para corrigir.'); }
      await regTarefa(f, t, { itens: itens.length ? itens : undefined, feito: true, ok, valor: v, acao, obs: tx(f, 'obs') });
    },
    async naofeito(f) { await regTarefa(f, tarefa(f.dataset.id), { feito: false, ok: false, valor: null, acao: tx(f, 'acao'), obs: '' }); },
    async recebimento(f) {
      const c = R.RECEBIMENTO[f.elements.cat.value], v = c.semTemp ? null : lerTemp(f, 'temp');
      if (!c.semTemp && v == null) return erro(f, 'Digite a temperatura do produto.');
      const prob = problemasReceb(f, c, v), ok = !prob.length, acao = ok ? '' : tx(f, 'acao');
      if (!ok && !acao) { $('.so-nao', f).hidden = false; f.elements.acao.focus(); return erro(f, 'Tem problema: ' + prob.join(', ') + '. Escreva o que foi combinado.'); }
      const r = Object.assign({ id: novoId('r'), tipo: 'recebimento', dia: hoje(), nome: tx(f, 'nome'), valor: v, min: c.min, max: c.max, limTxt: c.txt, ok, acao, decisao: f.elements.decisao.value, detalhe: ['Fornecedor: ' + tx(f, 'fornecedor'), tx(f, 'lote') && 'Lote ou nota: ' + tx(f, 'lote'), c.nome + ' (' + c.txt + ')', 'Validade: ' + R.br(tx(f, 'validade')), 'Embalagem ' + (f.elements.embalagem.checked ? 'íntegra' : 'com problema'), 'Aspecto ' + (f.elements.sensorial.checked ? 'normal' : 'alterado')].filter(Boolean).join('. '), fotoId: fotoAtual ? fotoAtual.id : null }, carimbo());
      await gravar(r, fotoAtual ? [fotoAtual] : []); pronto(r);
    },
    async etiqueta(f) {
      const cat = f.elements.cat.value, d = R.ETIQUETA[cat], c = carimbo(), q = R.validade(cat, c.em, d.h === 8 ? '' : f.elements.val.value);
      if (!q) return erro(f, 'Escolha a data de validade do rótulo.'); if (q <= agora()) return erro(f, 'Esta validade já passou. Não use o produto.');
      const resp = pessoa(f.elements.resp.value), outro = !!resp && !resp.saiu && resp.id !== eu.id; // quem registrou continua sendo quem entrou com o PIN
      const ab = cat === 'aberto', r = Object.assign({ id: novoId('r'), tipo: 'etiqueta', dia: hoje(), nome: tx(f, 'nome'), cat, validade: q.toISOString(), cons: ab ? tx(f, 'cons') : d.cons, fornecedor: ab ? tx(f, 'fornecedor') : '', copias: Math.max(1, Math.min(60, parseInt(f.elements.copias.value, 10) || 1)), detalhe: [d.nome, ab && tx(f, 'fornecedor'), outro && 'Responsável: ' + resp.nome].filter(Boolean).join('. '), ok: true, fotoId: null }, outro ? { resp: resp.nome, respId: resp.id } : {}, c);
      await gravar(r);
      if (f.dataset.imp) { buscaEtq = ''; fechar(); render(); toast(r.copias === 1 ? '1 etiqueta registrada.' : r.copias + ' etiquetas registradas.'); return imprimirEtq(r, r.copias, papelEtq()); }
      render(); ver(r.id); toast('Etiqueta criada.');
    },
    async 'etq-cad'(f) {
      const cat = f.elements.cat.value, vi = new Set(), l = f.elements.lista.value.split(/\n/).map(x => x.trim().replace(/\s+/g, ' ').slice(0, 60)).filter(x => x && !vi.has(chaveEtq(x)) && vi.add(chaveEtq(x)));
      if (!R.ETIQUETA[cat]) return erro(f, 'Escolha o tipo.'); if (!l.length) return erro(f, 'Escreva pelo menos um produto.');
      const em = agora().toISOString(), fica = (C.etqProd || []).filter(x => !vi.has(chaveEtq(x.nome))); if (fica.length + l.length > 400) return erro(f, 'Cabem até 400 produtos na lista.');
      C.etqProd = fica.concat(l.map(nome => ({ nome, cat, em }))); C.etqFora = (C.etqFora || []).filter(x => !vi.has(x.k));
      await salvarC(); fechar(); render(); toast(l.length === 1 ? 'Produto cadastrado.' : l.length + ' produtos cadastrados.');
    },
    async recado(f) { (C.recados = C.recados || []).push({ id: novoId('m'), txt: tx(f, 'txt'), para: f.elements.para.value, quem: eu.nome, quemId: eu.id, em: agora().toISOString(), lidos: [] }); await salvarC(); render(); toast('Recado publicado.'); },
    async plano(f) { const p = pessoa(f.elements.quem.value); await gravar(Object.assign({}, REGS.find(x => x.id === f.dataset.id), { plano: { quemId: p.id, quem: p.nome, prazo: f.elements.prazo.value, por: eu.nome, em: agora().toISOString() } })); fechar(); render(); toast('Agora aparece em Hoje para ' + p.nome.split(' ')[0] + '.'); },
    async devolver(f) { const o = REGS.find(x => x.id === f.dataset.id), q = pessoa(o.quemId); await gravar(Object.assign({}, o, q && !q.saiu ? { plano: { quemId: q.id, quem: q.nome, prazo: hoje(), por: eu.nome, em: agora().toISOString() } } : {}, { conf: { em: agora().toISOString(), quem: eu.nome, ok: false, texto: tx(f, 'texto') } })); fechar(); render(); toast(q && !q.saiu ? 'Devolvida para ' + q.nome.split(' ')[0] + ' refazer hoje.' : 'Devolvida. Está nas correções.'); },
    async modelos(f) {
      const l = MODELO.BIBLIOTECA.filter((m, i) => f.elements['m' + i] && f.elements['m' + i].checked); if (!l.length) return erro(f, 'Marque pelo menos um modelo.');
      l.forEach(m => C.tarefas.push(Object.assign({ tipo: 'check', min: null, max: null, foto: false, funcao: '', norma: '', dias: m.cada ? null : MODELO.TODOS, horarios: null }, m, { id: novoId('t'), desde: hoje(), criadaEm: agora().toISOString(), versoes: [] }, m.cada ? { inicio: R.somar(hoje(), 7) } : {})));
      await salvarC(); fechar(); render(); toast(l.length === 1 ? 'Tarefa acrescentada.' : l.length + ' tarefas acrescentadas.');
    },
    async amostra(f) {
      const g = +f.elements.gramas.value; if (g < 100) return erro(f, 'A amostra precisa ter pelo menos 100 g.');
      const c = carimbo(), r = Object.assign({ id: novoId('r'), tipo: 'amostra', dia: hoje(), nome: tx(f, 'nome'), gramas: g, guardarAte: new Date(Date.parse(c.em) + 96 * 36e5).toISOString(), ok: true, fotoId: fotoAtual ? fotoAtual.id : null }, c);
      await gravar(r, fotoAtual ? [fotoAtual] : []); pronto(r);
    },
    async 'nova-sessao'(f) {
      const v = lerTemp(f, 'temp'); if (v == null) return erro(f, 'Digite a temperatura.');
      const c = carimbo(), r = Object.assign({ id: novoId('r'), tipo: 'sessao', modo: f.dataset.m, dia: hoje(), nome: tx(f, 'nome'), faixa: f.elements.faixa.value, detalhe: 'Servido: ' + R.EXPOSICAO[f.elements.faixa.value].toLowerCase(), leituras: [{ em: c.em, temp: v, quem: eu.nome }] }, c);
      await gravar(r); location.hash = 'hoje'; pronto(r);
    },
    async leitura(f) {
      const v = lerTemp(f, 'temp'); if (v == null) return erro(f, 'Digite a temperatura.');
      const o = REGS.find(r => r.id === f.dataset.id), s = Object.assign({}, o, { leituras: o.leituras.concat({ em: agora().toISOString(), temp: v, quem: eu.nome }) }), st = R.situacaoSessao(s, agora());
      if (s.modo === 'transporte') { s.fim = { em: agora().toISOString(), quem: eu.nome, destino: st.descartar ? 'fora do art. 60: descartar' : 'entregue dentro do limite' }; s.ok = !st.descartar; }
      await gravar(s); fechar(); render(); toast(st.descartar ? 'Fora do limite: o alimento deve ser descartado.' : 'Medição registrada.');
    },
    async encerrar(f) { const o = REGS.find(r => r.id === f.dataset.id), st = R.situacaoSessao(o, agora()); const s = Object.assign({}, o, { fim: { em: agora().toISOString(), quem: eu.nome, destino: f.elements.destino.value }, ok: !st.descartar }); await gravar(s); fechar(); render(); toast('Exposição encerrada.'); },
    async resolver(f) { const r = Object.assign({}, REGS.find(x => x.id === f.dataset.id), { correcao: { em: agora().toISOString(), quem: eu.nome, texto: tx(f, 'texto'), fotoId: fotoAtual ? fotoAtual.id : null } }); await gravar(r, fotoAtual ? [fotoAtual] : []); fechar(); render(); toast('Correção concluída.'); },
    async anular(f) { const r = Object.assign({}, REGS.find(x => x.id === f.dataset.id), { anulado: { em: agora().toISOString(), quem: eu.nome, motivo: tx(f, 'motivo') } }); await gravar(r); fechar(); render(); toast('Registro anulado.'); },
    async tarefa(f) {
      const id = f.dataset.id, h = hoje(), cadaM = f.elements.rep.value === 'cada', umaM = f.elements.rep.value === 'uma', temp = f.elements.tipo.value === 'temp';
      const lim = n => tx(f, n) === '' ? null : R.lerNumero(tx(f, n));
      if (temp && ['min', 'max'].some(n => tx(f, n) !== '' && lim(n) == null)) return erro(f, 'Confira os limites: use só número, como 4 ou -18.');
      if (temp && lim('min') != null && lim('max') != null && lim('min') > lim('max')) return erro(f, 'O mínimo está maior que o máximo.');
      const dias = MODELO.TODOS.filter(i => f.elements['d' + i].checked);
      const hs = [...new Set(tx(f, 'horarios').split(/[,;e\s]+/).filter(Boolean).map(x => { const m = /^(\d{1,2})(?:[:h](\d{2})?)?$/i.exec(x); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? m[1].padStart(2, '0') + ':' + (m[2] || '00') : null; }))];
      if (umaM && !(f.elements.umaDia.value && f.elements.umaHora.value)) return erro(f, 'Escolha o dia e a hora.');
      if (!cadaM && !umaM && !dias.length) return erro(f, 'Marque pelo menos um dia da semana.');
      if (!cadaM && !umaM && (!hs.length || hs.includes(null))) return erro(f, 'Confira os horários. Exemplo: 10:00, 17:00');
      const cada = parseInt(f.elements.cada.value, 10); if (cadaM && !(cada >= 1 && f.elements.inicio.value)) return erro(f, 'Diga a cada quantos dias e quando é a próxima.');
      hs.sort((a, b) => R.ordemSlot(a) - R.ordemSlot(b));
      const fn = f.elements.funcao.value, quem = !fn || fn === '#gestor' ? [] : C.pessoas.filter(p => !p.saiu && f.elements['q-' + p.id] && f.elements['q-' + p.id].checked).map(p => p.id);
      if (fn === '#pessoas' && !quem.length) return erro(f, 'Marque pelo menos um funcionário.');
      const x = { nome: tx(f, 'nome'), area: tx(f, 'area'), tipo: temp ? 'temp' : 'check', min: temp ? lim('min') : null, max: temp ? lim('max') : null, foto: f.elements.foto.checked, funcao: fn[0] === '#' ? '' : fn, pessoas: quem, soGestor: fn === '#gestor', instrucoes: tx(f, 'instrucoes'), itens: temp ? [] : [...new Set(tx(f, 'itens').split('\n').map(s => s.trim().slice(0, 100)).filter(Boolean))].slice(0, 30), dias: cadaM ? null : umaM ? [] : dias, horarios: cadaM ? null : umaM ? [f.elements.umaHora.value] : hs, cada: cadaM ? cada : null, uma: umaM ? f.elements.umaDia.value : null };
      const t = tarefa(id);
      if (!t) C.tarefas.push(Object.assign(x, { id: novoId('t'), desde: h, criadaEm: agora().toISOString(), versoes: [], inicio: cadaM ? f.elements.inicio.value : null }));
      else {
        const mudou = JSON.stringify([t.dias, t.horarios, t.cada, t.uma || null]) !== JSON.stringify([x.dias, x.horarios, x.cada, x.uma]);
        if (mudou && t.desde < h) { t.versoes = (t.versoes || []).filter(v => v.ate < R.somar(h, -1)); t.versoes.push({ ate: R.somar(h, -1), dias: t.dias, horarios: t.horarios, cada: t.cada, uma: t.uma }); }
        if (cadaM) { const v = f.elements.inicio.value; if (!t.cada || v !== R.vence(t, porTarefa()[t.id] || [])) { x.inicio = v; x.inicioFixo = agora().toISOString(); } }
        Object.assign(t, x);
      }
      await salvarC(); fechar(); render(); toast('Tarefa salva.');
    },
    async pessoa(f) {
      const o = pessoa(f.dataset.id), p = o || { id: novoId('p') }, g = f.elements.gestor.checked, pin = tx(f, 'pin');
      if (o && o.gestor && !g && !outrosGestores(o.id)) return erro(f, 'Este é o único gestor. Marque outra pessoa como gestor antes.');
      Object.assign(p, { nome: tx(f, 'nome'), funcao: tx(f, 'funcao'), manipula: f.elements.manipula.checked, gestor: g, exame: tx(f, 'exame'), curso: tx(f, 'curso'), cursoHoras: parseInt(tx(f, 'cursoHoras'), 10) || 0 });
      if (pin) await porPin(p, pin); if (!o) C.pessoas.push(p);
      $$('[data-t]', f).forEach(c => { const t = tarefa(c.dataset.t); if (!t || c.checked === c.defaultChecked) return; if (c.checked) R.darTarefa(t, p); else R.tirarTarefa(t, p, C.pessoas); });
      await salvarC(); fechar(); render(); toast('Funcionário salvo.');
    },
    async doc(f) { const o = C.documentos.find(d => d.id === f.dataset.id), d = o || { id: novoId('d'), norma: '' }; ['nome', 'data', 'validade', 'onde'].forEach(k => { d[k] = tx(f, k); }); if (!o) C.documentos.push(d); await salvarC(); fechar(); render(); toast('Documento salvo.'); },
    async empresa(f) { ['empresa', 'endereco', 'responsavel'].forEach(k => { C[k] = tx(f, k); }); await salvarC(); render(); toast('Dados salvos.'); },
    rel(f) { const a = f.elements.de.value, b = f.elements.ate.value; if (a > b) return erro(f, 'A data inicial está depois da final.'); if (R.entre(a, b) > 186) return erro(f, 'Escolha no máximo 6 meses por relatório.'); rel = { de: a, ate: b, fotos: f.elements.fotos.checked }; render(); }
  };
  async function regTarefa(f, t, x) {
    const d = hoje(), slot = f.dataset.slot;
    if (REGS.some(r => r.tarefaId === t.id && r.dia === d && r.slot === slot && !r.anulado)) { fechar(); render(); return toast('Esta tarefa já foi registrada.'); }
    const r = Object.assign({ id: novoId('r'), tipo: 'tarefa', medida: t.tipo, tarefaId: t.id, dia: d, slot, nome: t.nome, area: t.area, min: t.min, max: t.max, fotoId: fotoAtual ? fotoAtual.id : null }, x, carimbo());
    await gravar(r, fotoAtual ? [fotoAtual] : []); pronto(r);
  }
  function problemasReceb(f, c, v) {
    const p = []; if (v != null && !R.dentro(v, c.min, c.max)) p.push('temperatura fora do limite');
    if (!f.elements.embalagem.checked) p.push('embalagem'); if (!f.elements.sensorial.checked) p.push('aspecto');
    if (f.elements.validade.value < hoje()) p.push('validade vencida'); if (f.elements.decisao.value !== 'Aceito') p.push('mercadoria não aceita'); return p;
  }

  /* ---------- tutorial ---------- */
  const CH = 'checklist-cvs3:tutorial-exemplo', papel = () => gestor() ? 'gestor' : 'equipe';
  function viuTutorial() { if (!EXEMPLO) return !!eu.tutorial; try { return (localStorage.getItem(CH) || '').includes(papel()); } catch (e) { return false; } }
  async function marcarTutorial() { if (viuTutorial()) return; if (!EXEMPLO) { eu.tutorial = hoje(); return salvarC(); } try { localStorage.setItem(CH, (localStorage.getItem(CH) || '') + papel() + ' '); } catch (e) { /* sem guardar, só aparece de novo */ } }
  async function ir(h) { fechar(); if (location.hash === '#' + h) return render(); const p = new Promise(ok => window.addEventListener('hashchange', ok, { once: true })); location.hash = h; await p; }
  const espera = ms => new Promise(ok => setTimeout(ok, ms));
  async function digitar(txt, vale) { // demonstração: nada é gravado
    const c = $('[name=temp]', dlg); if (!c) return; c.value = '';
    for (const x of txt) { await espera(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260); if (!vale() || !c.isConnected) return; c.value += x; c.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  function tutorial() {
    if (!C || !eu) return;
    fila = null; const tt = C.tarefas.find(t => t.tipo === 'temp' && !t.ate && t.max != null && t.max >= 0), g = gestor();
    const medir = async () => { if (!$('form[data-f="fazer"]', dlg)) { await ir('hoje'); A.fazer({ dataset: { id: tt.id, slot: tt.horarios ? tt.horarios[0] : '' } }); } };
    const alto = tt && String(tt.max + 3.4).replace('.', ','), bom = tt && String(Math.max(0, tt.max - .8)).replace('.', ',');
    const l = [
      { t: 'Olá, ' + eu.nome.split(' ')[0], p: 'Em um minuto você vê como registrar e onde fica cada coisa. Nada do que aparecer aqui é gravado.', antes: () => ir('hoje') },
      { alvo: '.barra', t: 'O dia inteiro numa barra', p: 'Cada quadradinho é uma tarefa. Verde está feito, amarelo atrasou e vermelho saiu do padrão.', antes: () => ir('hoje') },
      { alvo: '.agora', t: 'O que fazer agora', p: 'Mostra o próximo horário e quanto falta. Tocando no botão, o app abre uma tarefa atrás da outra.', antes: () => ir('hoje') }
    ].concat(tt ? [
      { alvo: '#janela .temp-in', t: 'Medir a temperatura', p: 'Digite o que está no termômetro. O app confere o limite sozinho.', antes: medir, depois: v => digitar(bom, v) },
      { alvo: '#janela .temp-in', t: 'Passou do limite?', p: 'O número fica vermelho e o app pede o que foi feito para corrigir. O gestor recebe isso no painel.', antes: medir, depois: v => digitar(alto, v) },
      { alvo: '#janela .foto-btn', t: 'Foto como prova', p: 'A foto sai com data, hora e seu nome. Em algumas limpezas ela é obrigatória.', antes: medir }
    ] : [], [{ alvo: '.lancar-grade', t: 'O que não tem hora marcada', p: 'Preparou ou abriu um alimento? O app calcula a validade e faz a etiqueta. Aqui também ficam recebimento, buffet e transporte.', antes: () => ir('lancar') }],
    g ? [
      { alvo: '.folha', t: 'O painel do gestor', p: 'As temperaturas da semana numa folha só. Vermelho passou do limite; traço é horário sem registro.', antes: () => ir('painel') },
      { alvo: '.duas .cartao', t: 'Correções em aberto', p: 'O que saiu do padrão fica aqui até resolver. Toque em um para passar a alguém, com prazo.', antes: () => ir('painel') },
      { alvo: '#tela > .lista', t: 'Se a fiscalização chegar', p: 'Veja o que está em dia e o que falta. O relatório sai pronto para mostrar ou salvar em PDF.', antes: () => ir('fiscal') },
      { alvo: '.lancar-grade', t: 'Do seu jeito', p: 'Em Mais ficam agenda, recados, tarefas, equipe e documentos. Em Ajustes você entra na conta da Soluções A&B, para tudo ficar salvo fora deste aparelho.', antes: () => ir('mais') }
    ] : [], [EXEMPLO ? { t: 'Agora é com você', p: 'Mexa à vontade no exemplo. Quando quiser, monte o da sua cozinha.', botoes: [['Explorar o exemplo', () => ir('hoje')], ['Montar o meu', () => { location.href = 'app.html'; }]], antes: () => ir('hoje') }
      : g ? { t: 'Falta pouco', p: 'Acerte a data das limpezas mensais e da caixa d’água, e cadastre a equipe: cada um com o seu PIN e as suas tarefas.', botoes: [['Acertar as tarefas', () => ir('tarefas')], ['Cadastrar a equipe', () => ir('equipe')]], antes: () => ir('mais') }
        : { t: 'Pronto', p: 'Terminou de usar? Toque em Sair para o próximo entrar com o PIN dele.', antes: () => ir('hoje') }]);
    return TOUR.iniciar(l, async f => { fechar(); await marcarTutorial(); if (f) await f(); else await ir('hoje'); });
  }

  /* ---------- quem pode o quê ----------
     O funcionário só faz o que está nestas listas. Qualquer outra ação, inclusive uma criada depois, é só do gestor. */
  const DA_EQUIPE = {
    A: ['conta-abrir', 'fechar', 'sair', 'tutorial', 'area', 'ver', 'li', 'sinal', 'rodada', 'fazer', 'nao-feito', 'lancar', 'sessao', 'encerrar', 'baixa', 'imp-etq', 'resolver', 'etq-novo', 'etq-prod', 'etq-ins', 'etq-livre', 'qtd'],
    F: ['conta-entrar', 'fazer', 'naofeito', 'etiqueta', 'recebimento', 'amostra', 'nova-sessao', 'leitura', 'encerrar', 'resolver']
  };
  const SEM_LOGIN = { A: ['conta-abrir', 'fechar', 'entrar', 'esqueci'], F: ['conta-entrar', 'entrar', 'recuperar'] };
  function pode(tipo, nome, el) {
    if (!C || gestor()) return true;
    if (!eu) return SEM_LOGIN[tipo].includes(nome);
    if (!DA_EQUIPE[tipo].includes(nome)) return false;
    if (['fazer', 'nao-feito', 'naofeito'].includes(nome)) { const t = tarefa(el.dataset.id); return !!t && (R.ehDe(t, eu) || R.livre(t, C.pessoas)); }
    if (nome === 'resolver') return minhasCorr().some(r => r.id === el.dataset.id);
    return true;
  }
  const barrado = () => toast('Só o gestor pode fazer isto.');

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || !A[b.dataset.a] || b.disabled) return; if (!pode('A', b.dataset.a, b)) return barrado(); Promise.resolve(A[b.dataset.a](b)).catch(falhou); });
  let ocupado = false;
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); if (!pode('F', f.dataset.f, f)) return barrado(); if (ocupado) return; ocupado = true;
    try { await fotoPronta; if (f.isConnected) await F[f.dataset.f](f); } catch (x) { falhou(x); } finally { ocupado = false; }
  });
  document.addEventListener('input', e => {
    const f = e.target.closest('form'); if (!f) return; const j = $('.julga', f);
    if (f.dataset.f === 'recebimento') { const c = R.RECEBIMENTO[f.elements.cat.value]; $('[data-temp]', f).hidden = !!c.semTemp; f.elements.temp.required = !c.semTemp; }
    if (e.target.name === 'cat' && f.dataset.f === 'recebimento') { const c = R.RECEBIMENTO[e.target.value]; $('.sinal', f).textContent = c.max < 0 ? '−' : '+'; }
    if (f.dataset.f === 'entrar' && /^\d{4}$/.test(e.target.value)) return f.requestSubmit(); // 4 números: já entra
    if (f.dataset.f === 'etiqueta') { // já etiquetou isto antes: repete o tipo
      const a = e.target.name === 'nome' && REGS.filter(r => r.tipo === 'etiqueta' && !r.anulado && r.nome.toLowerCase() === e.target.value.trim().toLowerCase()).pop(); if (a) { f.elements.cat.value = a.cat; if (a.cat === 'aberto') { f.elements.fornecedor.value = a.fornecedor; f.elements.cons.value = a.cons; } }
      const i = e.target.name === 'nome' && !a && !f.dataset.escolheu && insumoDe(e.target.value); if (i) f.elements.cat.value = i.cat;
      if (e.target.name === 'cat') f.dataset.escolheu = '1';
      return ajustaEtiqueta(!!a || !!i || e.target.name === 'cat');
    }
    if (!j) return; const v = lerTemp(f, 'temp'); let ok = true, m = '';
    if (f.dataset.f === 'fazer') { const t = tarefa(f.dataset.id); ok = v == null || R.dentro(v, t.min, t.max); m = v == null ? '' : R.explica(v, t.min, t.max); $('.so-nao', f).hidden = ok; }
    else if (f.dataset.f === 'recebimento') { const c = R.RECEBIMENTO[f.elements.cat.value]; ok = v == null || R.dentro(v, c.min, c.max); m = v == null ? 'Limite: ' + c.txt : ok ? 'Dentro do limite.' : 'Fora do limite: ' + c.txt + '.'; $('.so-nao', f).hidden = ok; }
    else if (v != null) { const h = R.horasMax(f.elements.faixa.value, v); ok = h > 0; m = h ? 'Nesta temperatura, pode ficar no máximo ' + h + (h === 1 ? ' hora.' : ' horas.') : 'Fora de todas as faixas do art. 60: descartar.'; }
    j.textContent = m; j.className = 'julga ' + (ok ? 'ok' : 'ruim'); $('.temp-in', f).classList.toggle('passou', !ok);
  });
  document.addEventListener('input', e => { if (e.target.id === 'busca-etq') { buscaEtq = e.target.value; filtraEtq(); } });
  document.addEventListener('keydown', e => { // Enter na busca: abre o nome igual, o único que sobrou ou a etiqueta escrita
    if (e.target.id !== 'busca-etq' || e.key !== 'Enter' || !buscaEtq.trim()) return; e.preventDefault(); const l = $$('#tela .etq-b[data-n]').filter(b => !b.hidden), x = l.find(b => semAcento(b.dataset.n.trim()) === semAcento(buscaEtq.trim())) || (l.length === 1 && l[0]) || $('.etq-livre'); if (x) x.click();
  });
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('.livres')) livresAberto = e.target.open; }, true);
  document.addEventListener('change', async e => {
    const el = e.target;
    if (el.matches('[data-foto]') && el.files[0]) {
      const pv = $('.foto-previa', el.closest('.campo'));
      fotoAtual = null; pv.textContent = 'Preparando a foto…';
      try { const lendo = lerFoto(el.files[0]); fotoPronta = lendo.catch(() => {}).then(() => new Promise(ok => setTimeout(ok))); const ft = await lendo; if (!el.isConnected) return; fotoAtual = ft; const im = new Image(); im.alt = 'Foto escolhida'; im.src = URL.createObjectURL(ft.blob); im.onload = () => URL.revokeObjectURL(im.src); pv.replaceChildren(im); $('span', el.parentElement).textContent = 'Tirar outra'; }
      catch (x) { fotoAtual = null; pv.textContent = 'Não consegui abrir esta foto. Tente outra.'; }
    }
    if (el.id === 'papel-tela') { C.papelEtq = el.value; return salvarC().catch(falhou); }
    if (el.matches('[data-restaurar]') && el.files[0] && gestor()) restaurar(el.files[0]).catch(x => { console.error(x); toast('Este arquivo não é uma cópia válida. Nada foi mudado.'); });
    if (el.name === 'tipo' || el.name === 'rep' || (el.name === 'funcao' && el.form.dataset.f === 'tarefa')) ajustaTarefa();
    if (el.name === 'funcao' && el.form.dataset.f === 'pessoa') $$('[data-t]', el.form).forEach(c => { if (c.checked !== c.defaultChecked) return; c.checked = c.defaultChecked = R.ehDe(tarefa(c.dataset.t), { id: el.form.dataset.id, funcao: el.value }); }); // mudou a função: marca as tarefas dela
  });
  async function restaurar(arq) {
    const x = JSON.parse(await arq.text());
    const idOk = o => o && typeof o.id === 'string' && /^[\w-]{1,60}$/.test(o.id), dt = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
    if (x.app !== 'checklist-cvs3' || !x.config || !Array.isArray(x.config.pessoas) || !x.config.pessoas.some(p => p.gestor && !p.saiu && p.pin) || !Array.isArray(x.config.tarefas) || !Array.isArray(x.config.documentos) || !Array.isArray(x.registros) || !Array.isArray(x.fotos)) throw new Error('formato');
    if (![...x.config.pessoas, ...x.config.tarefas, ...x.config.documentos, ...x.registros, ...x.fotos].every(idOk) || !x.registros.every(r => dt(r.dia) && !isNaN(Date.parse(r.em)) && (r.valor == null || typeof r.valor === 'number') && (r.tipo !== 'sessao' || (Array.isArray(r.leituras) && r.leituras.length && r.leituras.every(l => typeof l.temp === 'number'))) && (r.tipo !== 'etiqueta' || !isNaN(Date.parse(r.validade))) && (r.itens == null || (Array.isArray(r.itens) && r.itens.every(i => i && typeof i.t === 'string')))) || !x.config.tarefas.every(t => dt(t.desde) && (!t.uma || (dt(t.uma) && t.horarios && t.horarios.length)) && (t.itens == null || (Array.isArray(t.itens) && t.itens.every(i => typeof i === 'string'))) && (t.cada ? typeof t.cada === 'number' : Array.isArray(t.dias) && Array.isArray(t.horarios) && t.horarios.every(h => /^\d\d:\d\d$/.test(h)))) || !(x.config.recados == null || (Array.isArray(x.config.recados) && x.config.recados.every(r => idOk(r) && typeof r.txt === 'string' && !isNaN(Date.parse(r.em)) && Array.isArray(r.lidos)))) || !x.registros.every(r => !r.plano || dt(r.plano.prazo)) || !x.fotos.every(f => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f.d))) throw new Error('conteúdo');
    if (!confirm(conta() ? 'Trocar o checklist da conta ' + conta().email + ' pela cópia de "' + x.config.empresa + '", com ' + x.registros.length + ' registros? Equipe, tarefas e ajustes mudam em todos os aparelhos da conta. Os registros que já estão nela continuam.' : 'Trocar tudo o que está neste aparelho pela cópia de "' + x.config.empresa + '", com ' + x.registros.length + ' registros? O que está aqui agora será apagado.')) return;
    const fotos = x.fotos.map(f => { const b = atob(f.d.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return { id: f.id, blob: new Blob([u], { type: 'image/jpeg' }) }; });
    if (conta()) await NUVEM.trazerDeNovo();
    R.semHtml(x.config, ''); R.semHtml(x.registros, '');
    await BANCO.trocarTudo(x.config, x.registros, fotos); C = x.config; REGS = x.registros; NUVEM.agendar(300); A.sair(); toast('Cópia restaurada. Entre com o seu PIN.');
  }
  /* aparelho compartilhado: 10 minutos parado, sai sozinho */
  let ultimo = Date.now(); ['pointerdown', 'keydown'].forEach(n => document.addEventListener(n, () => { ultimo = Date.now(); }, true));
  setInterval(() => { if (C && !eu && !dlg.open) return render(); if (!eu) return; if (Date.now() - ultimo > (soEtq() ? 12e4 : 6e5)) return A.sair(); if (!dlg.open && !TOUR.ativo() && !document.activeElement.matches('input,select,textarea') && ['', '#hoje', '#painel', '#etiquetas'].includes(location.hash)) render(); }, 6e4);

  /* o que a conta traz entra sem trocar os objetos de lugar: quem está no meio de uma ação continua com o certo na mão */
  function porNoLugar(o, n, fica) {
    Object.keys(o).forEach(k => { if (!(k in n) && !(fica || []).includes(k)) delete o[k]; });
    Object.keys(n).forEach(k => {
      const v = n[k], l = o[k]; if (v === l) return;
      o[k] = Array.isArray(v) && Array.isArray(l) && v.every(x => x && x.id) ? v.map(x => { const a = l.find(y => y && y.id === x.id); if (!a || a === x) return x; porNoLugar(a, x); return a; }) : v;
    });
  }
  const LIVRES = ['', '#hoje', '#lancar', '#etiquetas', '#painel', '#mais', '#fiscal', '#agenda', '#tarefas', '#equipe', '#documentos'];
  const chegou = () => { if (!dlg.open && !TOUR.ativo() && !document.activeElement.matches('input,select,textarea') && (!eu || LIVRES.includes(location.hash))) render(); };
  if (EXEMPLO) guardaInsumos(window.INSUMOS_EXEMPLO);
  if (!EXEMPLO) NUVEM.ligar({
    trazerInsumos(l) { const antes = INSUMOS.length; guardaInsumos(l); if (C && eu && antes !== INSUMOS.length && (soEtq() || location.hash === '#etiquetas')) chegou(); },
    config: () => C, registros: () => REGS, estado: faixaConta,
    async trazerConfig(n, marcas, fica) {
      R.semHtml(n, '');
      const antes = C && R.canon(C); if (C) porNoLugar(C, n, fica); else C = n;
      vinda = ''; const e = eu && pessoa(eu.id); await BANCO.daConta({ config: C, marcas });
      if (eu && (!e || e.saiu)) return A.sair(); if (eu) eu = e; if (antes !== R.canon(C)) chegou();
    },
    async trazerRegistros(l, marcas) {
      R.semHtml(l, '');
      l.forEach(r => { const i = REGS.findIndex(x => x.id === r.id); if (i < 0) REGS.push(r); else REGS[i] = r; });
      await BANCO.daConta({ regs: l, marcas }); if (l.length) chegou();
    }
  });
  async function buscarDaConta(nova) {
    if (!C) { vinda = 'trazendo'; render(); }
    await NUVEM.sincronizar(); if (!conta()) return;
    if (!C) { vinda = NUVEM.estado().nome !== 'vazia' ? 'falhou' : await BANCO.espiar('checklist-cvs3').catch(() => null) ? 'escolher' : ''; render(); }
    else if (nova && localStorage.getItem('cvs3:levado') !== conta().uid && await BANCO.espiar('checklist-cvs3').catch(() => null)) toast('Aberto o checklist da conta. O que estava só neste aparelho continua guardado e volta se você sair da conta.');
    faixaConta();
  }
  async function comecar(nova) {
    eu = null; vinda = ''; INSUMOS = []; await BANCO.abrir(NUVEM.banco()); C = R.semHtml(await BANCO.config() || null, ''); REGS = C ? R.semHtml(await BANCO.registros(), '') : [];
    if (conta()) { await NUVEM.aoAbrir(); if (!C) vinda = 'trazendo'; }
    render(); if (conta()) buscarDaConta(nova).catch(falhou);
  }

  (async () => {
    try {
      if (EXEMPLO) { await BANCO.abrir('checklist-cvs3-exemplo'); C = R.semHtml(await BANCO.config() || null, ''); REGS = C ? R.semHtml(await BANCO.registros(), '') : []; }
      if (EXEMPLO && (!C || C.feitoEm !== hoje() || C.ex !== 6)) { const x = await criarExemplo(hash); await BANCO.trocarTudo(x.config, x.registros, []); C = x.config; REGS = x.registros; }
      if (EXEMPLO) render(); else await comecar();
      vigiar(); acesa();
      BANCO.recusaBlob().then(x => { privada = x; $('#faixa-privada').hidden = !x || EXEMPLO || !!conta(); });
    } catch (e) { console.error(e); $('#tela').innerHTML = '<p class="vazio">Este navegador não deixou guardar dados. Saia da janela anônima ou use o Chrome ou o Safari atualizado.</p>'; }
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
