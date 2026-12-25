/* Telas do Checklist CVS 3. Sem servidor: tudo fica no IndexedDB deste aparelho. */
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

  let C = null, REGS = [], eu = null, dia = R.diaDe(agora()), area = 'todas';
  let rel = { de: R.somar(R.diaDe(agora()), -6), ate: R.diaDe(agora()), fotos: false };
  const gestor = () => !!(eu && eu.gestor);
  const hoje = () => R.diaDe(agora());
  const pessoa = id => C.pessoas.find(p => p.id === id);
  const tarefa = id => C.tarefas.find(t => t.id === id);
  const porTarefa = () => { const m = {}; REGS.forEach(r => { if (r.tipo === 'tarefa') (m[r.tarefaId] = m[r.tarefaId] || []).push(r); }); return m; };
  const ocs = d => R.ocorrencias(C.tarefas, porTarefa(), d, agora());
  const minhas = l => gestor() ? l : l.filter(o => o.reg ? o.reg.quemId === eu.id || !o.t.soGestor : !o.t.soGestor && (!o.t.funcao || o.t.funcao === eu.funcao));
  const abertas = () => REGS.filter(r => r.tipo !== 'sessao' && !r.anulado && r.acao && !r.correcao);
  const sessoes = () => REGS.filter(r => r.tipo === 'sessao' && !r.fim && !r.anulado);
  const porEm = (a, b) => a.em < b.em ? 1 : -1;

  async function hash(txt) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function porPin(p, pin) { p.sal = novoId('s'); p.pin = await hash(p.sal + pin); }
  const pinCerto = async (p, pin) => p.pin === await hash(p.sal + pin);

  let tToast;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { t.hidden = true; }, 4500); }
  const falhou = e => { console.error(e); toast('Não consegui salvar neste aparelho. Veja se há espaço livre e tente de novo.'); };
  async function salvarC() { await BANCO.salvarConfig(C); }
  async function gravar(r, fotos) { await BANCO.salvarRegistro(r, fotos); const i = REGS.findIndex(x => x.id === r.id); if (i < 0) REGS.push(r); else REGS[i] = r; }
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
  const campoFoto = (obrig, rot) => '<div class="campo"><span class="rot">' + (rot || 'Foto') + (obrig ? '' : ' (opcional)') + '</span><label class="foto-btn">' + ic('camera') + '<span>Tirar foto</span><input type="file" accept="image/*" capture="environment" data-foto' + (obrig ? ' data-obrig' : '') + '></label><div class="foto-previa"></div></div>';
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
  async function porFotos(raiz) {
    for (const el of $$('img[data-fid]', raiz)) {
      const b = await BANCO.foto(el.dataset.fid).catch(() => null);
      if (b) { el.src = URL.createObjectURL(b); await el.decode().catch(() => {}); URL.revokeObjectURL(el.src); } else el.replaceWith('Foto não encontrada');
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

  function linha(o) {
    const t = o.t, r = o.reg;
    let det;
    if (r) det = esc(r.quem) + ', ' + R.hora(r.em) + (r.fotoId ? ', com foto' : '');
    else if (o.atrasoDias > 0) det = 'Venceu há ' + o.atrasoDias + (o.atrasoDias === 1 ? ' dia' : ' dias');
    else det = t.foto ? 'Precisa de foto' : t.tipo === 'temp' ? 'Medir a temperatura' : t.soGestor ? 'Gestor' : t.funcao || 'Qualquer pessoa';
    const valor = r && r.valor != null ? '<b class="valor' + (r.ok ? '' : ' fora') + '">' + R.graus(r.valor) + '</b>' : '';
    const pode = !r && dia === hoje();
    const tag = r || pode ? 'button' : 'div';
    return '<li><' + tag + ' class="item ' + o.estado + (r && r.id === recem ? ' recem' : '') + '"' + (r ? ' data-a="ver" data-id="' + esc(r.id) + '"' : pode ? ' data-a="fazer" data-id="' + esc(t.id) + '" data-slot="' + esc(o.slot) + '"' : '') + '>' + (r ? '<span class="marca-it">' + ic(o.estado === 'feito' ? 'check' : 'x') + '</span>' : '<span class="hora"><span class="sr">até </span>' + (o.slot || (o.atrasoDias ? R.br(R.somar(dia, -o.atrasoDias)).slice(0, 5) : 'hoje')) + '</span>') + '<span class="it-txt"><strong>' + esc(r ? r.nome : t.nome) + '</strong><small>' + det + '</small></span>' + (t.tipo === 'temp' && !r ? '<span class="lim">' + (t.min == null && t.max == null ? '' : R.faixa(t.min, t.max)) + '</span>' : '') + valor + (['fora', 'naofeito'].includes(o.estado) ? selo(o.estado) : '') + '</' + tag + '></li>';
  }

  /* ---------- telas ---------- */
  const T = {};
  T.hoje = () => {
    const tudo = minhas(ocs(dia)), s = R.resumo(tudo), ehHoje = dia === hoje();
    const areas = MODELO.AREAS.concat([...new Set(tudo.map(o => o.t.area))].filter(a => !MODELO.AREAS.includes(a))).filter(a => tudo.some(o => o.t.area === a));
    if (area !== 'todas' && !areas.includes(area)) area = 'todas';
    const l = area === 'todas' ? tudo : tudo.filter(o => o.t.area === area);
    const grupos = [['Atrasados', ['atrasado']], ['A fazer', ['pendente']], ['Sem registro', ['semregistro']], ['Registrados', ['feito', 'fora', 'naofeito']]];
    const ss = ehHoje ? sessoes() : [];
    return '<div class="cab"><div><h1>' + nomeDia(dia) + '</h1><p class="sub">' + R.br(dia) + '. ' + (s.total ? s.registrados + ' de ' + s.total + ' registrados' : 'Nenhuma tarefa neste dia') + '</p></div>' +
      (gestor() ? '<div class="dia-nav"><button class="btn-icone borda" data-a="dia" data-n="-1" aria-label="Dia anterior">' + ic('esq') + '</button><button class="btn-icone borda" data-a="dia" data-n="1" aria-label="Próximo dia"' + (ehHoje ? ' disabled' : '') + '>' + ic('dir') + '</button></div>' : '') + '</div>' +
      (s.total ? '<div class="barra" role="img" aria-label="' + s.registrados + ' de ' + s.total + ' registrados">' + tudo.map((o, k) => '<i class="' + o.estado + (o.reg && o.reg.id === recem ? ' recem' : '') + '" style="--k:' + k + '"></i>').join('') + '</div>' : '') + (ehHoje ? cartaoAgora(tudo) : '') +
      (ss.length ? '<section class="grupo"><h2>Medindo agora</h2><ul class="lista">' + ss.map(linhaSessao).join('') + '</ul></section>' : '') +
      (areas.length > 1 ? '<div class="filtros" role="group" aria-label="Área">' + ['todas'].concat(areas).map(a => '<button data-a="area" data-v="' + esc(a) + '" aria-pressed="' + (a === area) + '">' + (a === 'todas' ? 'Todas' : esc(a)) + '</button>').join('') + '</div>' : '') +
      grupos.map(g => { const x = l.filter(o => g[1].includes(o.estado)); return x.length ? '<section class="grupo"><h2>' + g[0] + ' <span>' + x.length + '</span></h2><ul class="lista">' + x.map(linha).join('') + '</ul></section>' : ''; }).join('') +
      (!s.total ? '<p class="vazio">' + (gestor() ? 'Cadastre as tarefas em Mais, Tarefas.' : 'Não há tarefa para a sua função neste dia.') + '</p>' : '') + '<p class="ver-tut"><button class="btn liso" data-a="tutorial">Ver o tutorial</button></p>';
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
    const ult = REGS.filter(r => r.tipo !== 'tarefa' && (gestor() || r.quemId === eu.id)).sort(porEm).slice(0, 12);
    return '<div class="cab"><div><h1>Lançar</h1><p class="sub">O que não tem hora marcada: registre quando acontecer.</p></div></div><div class="lancar-grade">' +
      op('recebimento', 'caixa', 'Recebimento', 'Chegou mercadoria: temperatura, embalagem e validade') +
      op('exposicao', 'prato', 'Buffet ou vitrine', 'Mede no início e a cada 2 horas') +
      op('transporte', 'caminhao', 'Transporte de comida pronta', 'Hora e temperatura na saída e na chegada') +
      op('amostra', 'pote', 'Amostra de alimento', '100 g guardados por 96 horas') + '</div>' +
      (ult.length ? '<section class="grupo"><h2>Últimos lançamentos</h2><ul class="lista">' + ult.map(linhaAvulso).join('') + '</ul></section>' : '');
  };
  const NOMES = { recebimento: 'Recebimento', exposicao: 'Buffet ou vitrine', transporte: 'Transporte', amostra: 'Amostra' };
  const nomeTipo = r => r.tipo === 'sessao' ? NOMES[r.modo] : NOMES[r.tipo] || 'Tarefa';
  const linhaAvulso = r => '<li><button class="item ' + (r.anulado ? 'anulado' : r.ok === false ? 'fora' : 'feito') + '" data-a="ver" data-id="' + esc(r.id) + '"><span class="marca-it">' + ic(r.ok === false ? 'x' : 'check') + '</span><span class="it-txt"><strong>' + esc(r.nome) + '</strong><small>' + nomeTipo(r) + ', ' + R.br(r.dia) + ' às ' + R.hora(r.em) + ', ' + esc(r.quem) + '</small></span>' + (r.valor != null ? '<b class="valor' + (r.ok ? '' : ' fora') + '">' + R.graus(r.valor) + '</b>' : '') + (r.anulado ? '<span class="selo">Anulado</span>' : '') + '</button></li>';

  T.painel = () => {
    const h = hoje(), dias = [6, 5, 4, 3, 2, 1, 0].map(n => R.somar(h, -n)), porD = {};
    dias.forEach(d => { porD[d] = ocs(d); });
    const temps = C.tarefas.filter(t => t.tipo === 'temp' && !t.ate), ab = abertas().sort(porEm), atr = porD[h].filter(o => o.estado === 'atrasado');
    const gente = {}; dias.forEach(d => porD[d].forEach(o => { if (o.reg) gente[o.reg.quem] = (gente[o.reg.quem] || 0) + 1; }));
    const docs = docsAtencao();
    return '<div class="cab"><div><h1>Painel</h1><p class="sub">Últimos 7 dias de ' + esc(C.empresa) + '</p></div><button class="btn" data-a="resumo-dia">Copiar resumo de hoje</button></div>' +
      '<section class="folha"><div class="folha-topo"><h2>Folha de temperaturas</h2><p>Vermelho é leitura acima do limite. Traço é horário sem registro.</p></div>' + (temps.length ? '<div class="rolagem"><table class="tab-temp"><thead><tr><th>Equipamento</th>' + dias.map(d => '<th>' + DIAS[R.deIso(d).getDay()] + ' ' + d.slice(8) + '</th>').join('') + '</tr></thead><tbody>' +
        temps.map(t => '<tr><th>' + esc(t.nome) + '<small>' + R.faixa(t.min, t.max) + '</small></th>' + dias.map(d => '<td>' + porD[d].filter(o => o.t.id === t.id).map(o => o.reg ? (o.reg.valor != null ? '<button class="leit' + (o.reg.ok ? '' : ' fora') + '" data-a="ver" data-id="' + esc(o.reg.id) + '">' + R.num(o.reg.valor) + '</button>' : '<button class="leit fora" data-a="ver" data-id="' + esc(o.reg.id) + '">não medido</button>') : '<span class="leit ' + (o.estado === 'pendente' ? 'espera' : 'falta') + '" title="' + ESTADO[o.estado][1] + '">' + (o.estado === 'pendente' ? o.slot : '—') + '</span>').join('') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '<p class="vazio">Nenhum equipamento cadastrado.</p>') + '</section>' +
      '<div class="duas"><section class="cartao"><h2>Correções em aberto <span>' + ab.length + '</span></h2>' + (ab.length ? '<ul class="lista">' + ab.map(r => '<li><button class="item fora" data-a="ver" data-id="' + esc(r.id) + '"><span class="marca-it">' + ic('alerta') + '</span><span class="it-txt"><strong>' + esc(r.nome) + '</strong><small>' + R.br(r.dia) + ', ' + esc(r.acao) + '</small></span></button></li>').join('') + '</ul>' : '<p class="muted">Nada pendente. O que sair do padrão aparece aqui até alguém confirmar que resolveu.</p>') +
      '</section><section class="cartao"><h2>Atrasados hoje <span>' + atr.length + '</span></h2>' + (atr.length ? '<ul class="simples">' + atr.map(o => '<li><strong>' + esc(o.t.nome) + '</strong><small>' + (o.atrasoDias ? 'há ' + o.atrasoDias + (o.atrasoDias === 1 ? ' dia' : ' dias') : 'era até ' + (o.slot || 'ontem')) + (o.t.funcao ? ', ' + esc(o.t.funcao) : '') + '</small></li>').join('') + '</ul>' : '<p class="muted">Tudo em dia até agora.</p>') + '</section>' +
      '<section class="cartao"><h2>Cumprimento por dia</h2><ul class="cumpr">' + dias.map(d => { const s = R.resumo(porD[d]), b = s.total - s.pendente; const p = b ? Math.round(s.registrados / b * 100) : null; return '<li><span>' + DIAS[R.deIso(d).getDay()] + ' ' + d.slice(8) + '</span><i><b style="width:' + (p || 0) + '%"></b></i><em>' + (p == null ? 'sem tarefa' : p + '%') + '</em></li>'; }).join('') + '</ul></section>' +
      '<section class="cartao"><h2>Registros por pessoa</h2>' + (Object.keys(gente).length ? '<ul class="simples lado">' + Object.entries(gente).sort((a, b) => b[1] - a[1]).map(g => '<li><strong>' + esc(g[0]) + '</strong><small>' + g[1] + '</small></li>').join('') + '</ul>' : '<p class="muted">Sem registros na semana.</p>') + '</section></div>' +
      (docs.length ? '<section class="cartao"><h2>Documentos que pedem atenção <span>' + docs.length + '</span></h2><ul class="simples">' + docs.slice(0, 8).map(d => '<li><strong>' + esc(d[0]) + '</strong><small>' + esc(d[1]) + '</small></li>').join('') + '</ul>' + (docs.length > 8 ? '<p class="muted">E mais ' + (docs.length - 8) + '.</p>' : '') + '<a class="btn" href="#documentos">Abrir documentos</a></section>' : '');
  };

  T.mais = () => '<div class="cab"><h1>Mais</h1></div><div class="lancar-grade">' + [['#tarefas', 'hoje', 'Tarefas', 'Equipamentos, limpezas, horários e quem faz'], ['#equipe', 'gente', 'Equipe', 'Funcionários, funções, PIN, exames e cursos'], ['#documentos', 'folha', 'Documentos', 'Manual, POPs, laudos e certificados'], ['#ajustes', 'ajustes', 'Ajustes e cópia de segurança', 'Dados da casa, baixar e restaurar cópia'], ['#tutorial', 'foguete', 'Tutorial', 'Rever o passo a passo do app']].map(x => '<a class="lancar" href="' + x[0] + '">' + ic(x[1]) + '<span><strong>' + x[2] + '</strong><small>' + x[3] + '</small></span></a>').join('') + '</div>';

  const quando = t => t.cada ? 'a cada ' + t.cada + ' dias' : (t.dias.length === 7 ? 'todo dia' : t.dias.map(d => DIAS[d]).join(', ')) + ', até ' + t.horarios.join(' e ');
  T.tarefas = () => { const at = C.tarefas.filter(t => !t.ate); return voltar + '<div class="cab"><div><h1>Tarefas</h1><p class="sub">' + at.length + ' ativas</p></div><button class="btn pri" data-a="ed-tarefa">' + ic('mais') + 'Nova tarefa</button></div>' + [...new Set(MODELO.AREAS.concat(at.map(t => t.area)))].map(a => { const l = at.filter(t => t.area === a); return l.length ? '<section class="grupo"><h2>' + esc(a) + ' <span>' + l.length + '</span></h2><ul class="lista">' + l.map(t => '<li><button class="item pendente" data-a="ed-tarefa" data-id="' + esc(t.id) + '"><span class="it-txt"><strong>' + esc(t.nome) + '</strong><small>' + quando(t) + '. ' + (t.soGestor ? 'Gestor' : esc(t.funcao || 'Qualquer pessoa')) + (t.cada ? '. Próxima: ' + R.br(R.vence(t, porTarefa()[t.id] || [])) : '') + '</small></span>' + (t.tipo === 'temp' ? '<span class="lim sempre">' + (t.min == null && t.max == null ? 'sem limite' : R.faixa(t.min, t.max)) + '</span>' : t.foto ? '<span class="lim sempre">' + ic('camera') + 'com foto</span>' : '') + '</button></li>').join('') + '</ul></section>' : ''; }).join(''); };
  const voltar = '<a class="voltar" href="#mais">' + ic('esq') + 'Mais</a>';

  function sitExame(p) { if (!p.manipula) return null; if (!p.exame) return ['ruim', 'Exame sem data']; const v = R.somar(p.exame, 365); const n = R.entre(hoje(), v); return n < 0 ? ['ruim', 'Exame vencido'] : n <= 30 ? ['aviso', 'Exame vence em ' + n + ' dias'] : ['ok', 'Exame até ' + R.br(v)]; }
  const sitCurso = p => !p.manipula ? null : p.curso && p.cursoHoras >= 8 ? ['ok', 'Curso de ' + p.cursoHoras + ' h'] : ['ruim', p.curso ? 'Curso com menos de 8 h' : 'Curso sem registro'];
  T.equipe = () => voltar + '<div class="cab"><div><h1>Equipe</h1><p class="sub">Exame todo ano (art. 9º) e curso de 8 horas (art. 22) para quem manipula alimento.</p></div><button class="btn pri" data-a="ed-pessoa">' + ic('mais') + 'Novo funcionário</button></div><ul class="lista">' + C.pessoas.filter(p => !p.saiu).map(p => '<li><button class="item pendente" data-a="ed-pessoa" data-id="' + esc(p.id) + '"><span class="av">' + iniciais(p.nome) + '</span><span class="it-txt"><strong>' + esc(p.nome) + '</strong><small>' + esc(p.funcao) + (p.gestor ? ', gestor' : '') + '</small></span><span class="selos">' + [sitExame(p), sitCurso(p)].filter(Boolean).map(s => '<span class="selo ' + s[0] + '">' + s[1] + '</span>').join('') + '</span></button></li>').join('') + '</ul>';
  const iniciais = n => esc(n.trim().split(/\s+/).filter((x, i, a) => i === 0 || i === a.length - 1).map(x => x[0]).join('').toUpperCase());

  function sitDoc(d) { if (!d.data) return ['ruim', 'Falta']; if (!d.validade) return ['ok', 'Em dia']; const n = R.entre(hoje(), d.validade); return n < 0 ? ['ruim', 'Vencido'] : n <= 30 ? ['aviso', 'Vence em ' + n + ' dias'] : ['ok', 'Até ' + R.br(d.validade)]; }
  function docsAtencao() { const o = []; C.documentos.forEach(d => { const s = sitDoc(d); if (s[0] !== 'ok') o.push([d.nome, s[1]]); }); C.pessoas.filter(p => !p.saiu).forEach(p => [sitExame(p), sitCurso(p)].forEach(s => { if (s && s[0] !== 'ok') o.push([p.nome, s[1]]); })); return o; }
  T.documentos = () => voltar + '<div class="cab"><div><h1>Documentos</h1><p class="sub">Controle do que precisa estar na casa quando a fiscalização pedir. O original fica com você.</p></div><button class="btn pri" data-a="ed-doc">' + ic('mais') + 'Novo documento</button></div><ul class="lista">' + C.documentos.map(d => { const s = sitDoc(d); return '<li><button class="item pendente" data-a="ed-doc" data-id="' + esc(d.id) + '"><span class="it-txt"><strong>' + esc(d.nome) + '</strong><small>' + [d.norma, d.data && 'de ' + R.br(d.data), d.onde && 'guardado em: ' + d.onde].filter(Boolean).map(esc).join(', ') + '</small></span><span class="selo ' + s[0] + '">' + s[1] + '</span></button></li>'; }).join('') + '</ul>';

  T.ajustes = () => voltar + '<div class="cab"><h1>Ajustes e cópia de segurança</h1></div><form class="cartao" data-f="empresa"><h2>Dados da casa</h2>' + campo('Nome do estabelecimento', inp('empresa', C.empresa, 'required maxlength="80"')) + campo('Endereço', inp('endereco', C.endereco, 'maxlength="140"')) + campo('Responsável técnico ou legal', inp('responsavel', C.responsavel, 'maxlength="80"'), 'Sai no relatório, no lugar da assinatura.') + '<div class="pe"><button class="btn pri">Salvar dados</button></div></form>' +
    '<section class="cartao"><h2>Cópia de segurança</h2><p>Os registros e as fotos ficam só neste aparelho. Se ele quebrar ou alguém limpar o navegador, só a cópia salva você. A portaria manda guardar os registros por pelo menos 180 dias.</p><p class="muted">' + (C.ultimaCopia ? 'Última cópia: ' + R.br(C.ultimaCopia) : 'Nenhuma cópia baixada ainda.') + '</p><div class="acoes"><button class="btn pri" data-a="copia">' + ic('baixar') + 'Baixar cópia</button><label class="btn">Restaurar cópia<input type="file" accept=".json,application/json" data-restaurar class="sr"></label></div></section>';

  T.relatorio = () => { const seg = relatorioDados(); return '<div class="cab"><div><h1>Relatórios</h1><p class="sub">Para a fiscalização, para a consultoria ou para o arquivo.</p></div></div><form class="cartao rel-form" data-f="rel">' + campo('De', '<input type="date" name="de" value="' + rel.de + '" max="' + hoje() + '" required>') + campo('Até', '<input type="date" name="ate" value="' + rel.ate + '" max="' + hoje() + '" required>') + '<label class="caixa"><input type="checkbox" name="fotos"' + (rel.fotos ? ' checked' : '') + '> Incluir as fotos</label><div class="pe"><button class="btn">Atualizar</button><button type="button" class="btn" data-a="csv">' + ic('baixar') + 'Planilha CSV</button><button type="button" class="btn pri" data-a="imprimir">' + ic('imprimir') + 'Imprimir ou salvar PDF</button></div></form><div class="papel">' + relatorioHtml(seg) + '</div>'; };

  /* ---------- relatório ---------- */
  function relatorioDados() {
    const regs = REGS.filter(r => r.dia >= rel.de && r.dia <= rel.ate).sort((a, b) => a.em < b.em ? -1 : 1), dias = [];
    for (let d = rel.de; d <= rel.ate; d = R.somar(d, 1)) dias.push(d);
    const pt = porTarefa(), porDia = dias.map(d => [d, R.ocorrencias(C.tarefas, pt, d, agora())]);
    return { regs, porDia };
  }
  function resultado(r) {
    if (r.tipo === 'tarefa') return !r.feito ? 'Não feito' : r.valor != null ? R.graus(r.valor) + (r.ok ? '' : ' (fora do limite)') : r.ok ? 'Feito' : 'Fora do padrão';
    if (r.tipo === 'recebimento') return (r.valor != null ? R.graus(r.valor) + ', ' : '') + r.decisao;
    if (r.tipo === 'amostra') return r.gramas + ' g, guardar até ' + R.br(R.iso(new Date(r.guardarAte))) + ' ' + R.hora(r.guardarAte);
    return r.leituras.map(l => R.hora(l.em) + ': ' + R.graus(l.temp) + ' (' + l.quem + ')').join('; ') + (r.fim ? '. Encerrado ' + R.hora(r.fim.em) + ', ' + r.fim.destino : '. Em andamento');
  }
  const obsReg = r => [r.detalhe, r.obs, r.acao && 'Ação: ' + r.acao, r.correcao && 'Resolvido em ' + R.br(R.iso(new Date(r.correcao.em))) + ' por ' + r.correcao.quem + ': ' + r.correcao.texto, r.anulado && 'ANULADO por ' + r.anulado.quem + ': ' + r.anulado.motivo].filter(Boolean).join('. ');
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
    h += bloco('Recebimento de mercadorias', d.regs.filter(r => r.tipo === 'recebimento' && !r.anulado)) + bloco('Alimentos expostos e transportados', d.regs.filter(r => r.tipo === 'sessao' && !r.anulado)) + bloco('Amostras', d.regs.filter(r => r.tipo === 'amostra' && !r.anulado));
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
  function telaEntrar() {
    const ps = C.pessoas.filter(p => !p.saiu);
    return '<div class="entrar"><h1>Quem está na cozinha?</h1><p class="sub">' + esc(C.empresa) + '. Toque no seu nome e digite o PIN.' + (EXEMPLO ? ' <b>No exemplo, o PIN de todos é 1234.</b>' : '') + '</p><div class="pessoas">' + ps.map(p => '<button data-a="entrar" data-id="' + esc(p.id) + '"><span class="av g">' + iniciais(p.nome) + '</span><strong>' + esc(p.nome) + '</strong><small>' + (p.gestor ? 'Gestor' : esc(p.funcao)) + '</small></button>').join('') + '</div></div>';
  }
  const cx = (n, t, on) => '<label class="caixa"><input type="checkbox" name="' + n + '"' + (on ? ' checked' : '') + '> ' + t + '</label>';
  const PINX = 'inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" class="pin" ';
  const telaInicio = () => '<form class="cartao inicio" data-f="inicio"><h1>Montar o checklist da sua cozinha</h1><p class="sub">Responda isto e as tarefas já saem prontas. Tudo pode ser mudado depois.</p>' + campo('Nome do estabelecimento', inp('empresa', '', 'required maxlength="80"')) + '<div class="duas-c">' + campo('Seu nome', inp('nome', '', 'required maxlength="60"')) + campo('Crie um PIN de 4 números', inp('pin', '', PINX + 'type="password" required')) + '</div><fieldset><legend>O que tem na cozinha?</legend><div class="duas-c">' + campo('Geladeiras', inp('geladeiras', 2, 'type="number" min="0" max="20" required')) + campo('Freezers', inp('freezers', 1, 'type="number" min="0" max="20" required')) + '</div><div class="caixas">' + cx('camara', 'Câmara fria') + cx('pescado', 'Geladeira só de pescados') + cx('sushi', 'Arroz de sushi') + cx('coifa', 'Coifa', 1) + cx('fritadeira', 'Fritadeira', 1) + cx('desmonta', 'Moedor, fatiador ou liquidificador', 1) + cx('gordura', 'Caixa de gordura', 1) + cx('estoque', 'Estoque seco', 1) + '</div></fieldset><p class="nota">Os dados ficam só neste aparelho. Use o tablet ou celular que fica na cozinha: a equipe toda registra nele, cada um com o seu PIN.</p><div class="pe"><button class="btn pri">Criar meu checklist</button></div></form>';

  /* ---------- desenhar ---------- */
  const SO_GESTOR = ['painel', 'relatorio', 'mais', 'tarefas', 'equipe', 'documentos', 'ajustes'];
  let telaAntes = '';
  function render() {
    const el = $('#tela'), nav = $('#abas');
    $('#faixa-exemplo').hidden = !EXEMPLO;
    $('#quem').innerHTML = eu ? '<button data-a="sair"><span>' + esc(eu.nome.split(' ')[0]) + '</span>' + ic('sair') + 'Sair</button>' : '';
    const entra = n => { el.classList.toggle('entra', telaAntes !== n); telaAntes = n; };
    if (!C) { nav.hidden = true; entra('#inicio'); el.innerHTML = telaInicio(); return; }
    if (!eu) { nav.hidden = true; entra('#entrar'); el.innerHTML = telaEntrar(); return; }
    let t = location.hash.slice(1) || 'hoje'; if (!T[t] || (SO_GESTOR.includes(t) && !gestor())) t = 'hoje';
    if (t !== 'hoje') dia = hoje();
    const abas = [['hoje', 'hoje', 'Hoje'], ['lancar', 'mais', 'Lançar']].concat(gestor() ? [['painel', 'painel', 'Painel'], ['relatorio', 'folha', 'Relatórios'], ['mais', 'menu', 'Mais']] : []);
    const atual = ['tarefas', 'equipe', 'documentos', 'ajustes'].includes(t) ? 'mais' : t;
    nav.hidden = false; nav.innerHTML = abas.map(a => '<a href="#' + a[0] + '"' + (a[0] === atual ? ' aria-current="page"' : '') + '>' + ic(a[1]) + a[2] + '</a>').join('');
    const lembrar = gestor() && !EXEMPLO && REGS.length > 20 && (!C.ultimaCopia || R.entre(C.ultimaCopia, hoje()) >= 7);
    el.innerHTML = (lembrar && t !== 'ajustes' ? '<p class="faixa">Faz mais de 7 dias sem cópia de segurança. <a href="#ajustes">Baixar agora</a></p>' : '') + T[t]();
    entra(t); porFotos(el);
  }
  window.addEventListener('hashchange', () => {
    if (location.hash === '#tutorial') { history.replaceState(null, '', '#mais'); return tutorial(); }
    fila = null; fechar(); render(); scrollTo(0, 0); });

  /* ---------- ver um registro ---------- */
  function ver(id) {
    const r = REGS.find(x => x.id === id); if (!r) return;
    if (r.tipo === 'sessao' && !r.fim && !r.anulado) return verSessao(r);
    const l = [['Resultado', resultado(r)], r.valor != null && ['Limite', r.limTxt || R.faixa(r.min, r.max)], ['Quem', r.quem + ' (' + r.funcao + ')'], ['Quando', R.br(R.iso(new Date(r.em))) + ' às ' + R.hora(r.em)], r.slot && ['Prazo', 'até ' + r.slot + (new Date(r.em) > R.prazo(r.dia, r.slot) ? ', registrado depois' : '')], r.detalhe && ['Detalhes', r.detalhe], r.obs && ['Observação', r.obs], r.acao && ['O que foi feito', r.acao], r.correcao && ['Resolvido', R.br(R.iso(new Date(r.correcao.em))) + ', ' + r.correcao.quem + ': ' + r.correcao.texto], r.anulado && ['Anulado', r.anulado.quem + ': ' + r.anulado.motivo]].filter(Boolean);
    abrir(r.nome, '<dl class="ficha">' + l.map(x => '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>').join('') + '</dl>' + imgFoto(r.fotoId) + (r.correcao ? imgFoto(r.correcao.fotoId, 'Foto da correção') : '') +
      (gestor() && !r.anulado ? '<div class="acoes">' + (r.acao && !r.correcao ? '<button class="btn pri" data-a="resolver" data-id="' + esc(r.id) + '">Marcar como resolvido</button>' : '') + '<button class="btn perigo" data-a="anular" data-id="' + esc(r.id) + '">Anular registro</button></div><p class="muted">Registro não se edita nem se apaga. Se foi engano, anule com o motivo e registre de novo.</p>' : ''));
    porFotos(dlg);
  }
  function verSessao(s) {
    const st = R.situacaoSessao(s, agora()), tr = s.modo === 'transporte';
    abrir(s.nome, '<p class="' + (st.descartar ? 'erro' : 'nota') + '">' + (st.descartar ? 'Passou do tempo ou da temperatura do art. 60. O alimento deve ser descartado.' : 'Pela pior leitura até agora, pode ficar até ' + R.hora(st.limite) + ' (' + st.horas + ' h desde o início).') + '</p><ul class="simples lado">' + s.leituras.map(l => '<li><strong>' + R.graus(l.temp) + '</strong><small>' + R.hora(l.em) + ', ' + esc(l.quem) + '</small></li>').join('') + '</ul>' +
      '<form data-f="leitura" data-id="' + esc(s.id) + '">' + campoT(tr ? 'Temperatura na chegada' : 'Nova medição', false) + '<div class="jan-pe">' + (tr ? '' : '<button type="button" class="btn" data-a="encerrar" data-id="' + esc(s.id) + '">Encerrar exposição</button>') + '<button class="btn pri">' + (tr ? 'Registrar chegada' : 'Registrar medição') + '</button></div></form>');
  }

  /* ---------- ações de clique ---------- */
  const A = {
    fechar() { fila = null; fechar(); }, tutorial: () => tutorial(),
    anotei() { fechar(); tutorial(); },
    rodada() { const l = deAgora(minhas(ocs(hoje()))).l; fila = { i: 0, l: l.map(o => ({ id: o.t.id, slot: o.slot })) }; if (l.length === 1) fila = null; if (l.length === 1) A.fazer({ dataset: { id: l[0].t.id, slot: l[0].slot } }); else seguirFila(); },
    sair() { TOUR.parar(); fila = null; eu = null; dia = hoje(); area = 'todas'; fechar(); location.hash = ''; render(); },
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
        campoFoto(t.foto) + '<div class="so-nao campo" hidden><label><span class="rot">O que foi feito para corrigir?</span><textarea name="acao" rows="2" maxlength="400"></textarea></label></div>' + campo('Observação (opcional)', '<input name="obs" maxlength="300">') +
        '<div class="jan-pe"><button type="button" class="btn" data-a="nao-feito" data-id="' + esc(t.id) + '" data-slot="' + esc(slot) + '">Não deu para fazer</button><button class="btn pri">' + (t.tipo === 'temp' ? 'Registrar temperatura' : 'Marcar como feito') + '</button></div>' + (t.norma ? '<p class="muted norma">' + esc(t.norma) + '</p>' : '') + '</form>');
    },
    'nao-feito'(b) { const t = tarefa(b.dataset.id); fotoAtual = null; abrir(t.nome, '<form data-f="naofeito" data-id="' + esc(t.id) + '" data-slot="' + esc(b.dataset.slot) + '">' + campo('Por que não foi feito, e o que ficou combinado?', '<textarea name="acao" rows="3" maxlength="400" required></textarea>', 'Vai para as correções do gestor.') + campoFoto(false) + pe('Registrar como não feito') + '</form>'); },
    lancar(b) {
      const m = b.dataset.m;
      if (m === 'recebimento') abrir('Recebimento', '<form data-f="recebimento">' + campo('Produto', inp('nome', '', 'required maxlength="80"')) + '<div class="duas-c">' + campo('Fornecedor', inp('fornecedor', '', 'required maxlength="80"')) + campo('Lote ou nota (opcional)', inp('lote', '', 'maxlength="60"')) + '</div>' + campo('Tipo', sel('cat', Object.entries(R.RECEBIMENTO).map(x => [x[0], x[1].nome]), 'carne')) + '<div data-temp>' + campoT('Temperatura do produto', false) + '<p class="julga" role="status"></p></div>' + campo('Validade', '<input type="date" name="validade" required>') + '<div class="caixas">' + cx('embalagem', 'Embalagem inteira, limpa e seca') + cx('sensorial', 'Cor, cheiro e aspecto normais') + '</div>' + campo('O que fez com a mercadoria', sel('decisao', [['Aceito', 'Aceitei'], ['Devolvido', 'Devolvi ao fornecedor'], ['Separado', 'Separei e identifiquei']], 'Aceito')) + '<div class="so-nao campo" hidden><label><span class="rot">O que foi combinado?</span><textarea name="acao" rows="2" maxlength="400"></textarea></label></div>' + campoFoto(false, 'Foto da etiqueta ou nota') + pe('Registrar recebimento') + '<p class="muted norma">Arts. 30, 31 e 174. Se o rótulo ou o frigorífico indicar outra temperatura, vale a do fabricante.</p></form>');
      else if (m === 'amostra') abrir('Amostra de alimento', '<form data-f="amostra">' + campo('Preparação', inp('nome', '', 'required maxlength="80"')) + campo('Quantidade em gramas', inp('gramas', 100, 'type="number" min="1" max="2000" required'), 'Mínimo de 100 g.') + '<p class="nota">Colher no último terço da distribuição, com o mesmo utensílio de servir, em saco estéril identificado. Guardar 96 horas, de −18 a 4 °C; líquidos só na geladeira.</p>' + campoFoto(false, 'Foto do saco identificado') + pe('Registrar amostra') + '<p class="muted norma">Art. 99, para self-service, por quilo, bufê e outros serviços de alimentação coletiva.</p></form>');
      else abrir(NOMES[m], '<form data-f="nova-sessao" data-m="' + m + '">' + campo('Alimento', inp('nome', '', 'required maxlength="80"')) + campo('Como é servido', sel('faixa', Object.entries(R.EXPOSICAO), 'quente')) + campoT(m === 'transporte' ? 'Temperatura na saída' : 'Temperatura no início', false) + '<p class="julga" role="status"></p>' + pe(m === 'transporte' ? 'Registrar saída' : 'Começar a medir') + '<p class="muted norma">' + (m === 'transporte' ? 'Arts. 60 e 110: registrar hora e temperatura no início e no fim.' : 'Arts. 60 e 73: medir no início e a cada 2 horas, até o fim.') + '</p></form>');
    },
    sessao: b => verSessao(REGS.find(r => r.id === b.dataset.id)),
    encerrar(b) { const s = REGS.find(r => r.id === b.dataset.id), st = R.situacaoSessao(s, agora()); abrir('Encerrar: ' + s.nome, '<form data-f="encerrar" data-id="' + esc(s.id) + '">' + campo('Destino da sobra', sel('destino', st.descartar ? [['descartado', 'Descartado']] : [['sem sobra', 'Não sobrou'], ['descartado', 'Descartado']], '')) + pe('Encerrar exposição') + '</form>'); },
    resolver(b) { abrir('Marcar como resolvido', '<form data-f="resolver" data-id="' + esc(b.dataset.id) + '">' + campo('Como foi resolvido?', '<textarea name="texto" rows="3" maxlength="400" required></textarea>') + campoFoto(false) + pe('Marcar como resolvido') + '</form>'); },
    anular(b) { abrir('Anular registro', '<form data-f="anular" data-id="' + esc(b.dataset.id) + '">' + campo('Motivo', '<textarea name="motivo" rows="2" maxlength="300" required></textarea>', 'O registro continua no relatório, na lista de anulados.') + pe('Anular registro') + '</form>'); },
    'ed-tarefa'(b) {
      const t = tarefa(b.dataset.id) || { nome: '', area: 'Limpeza', tipo: 'check', dias: MODELO.TODOS, horarios: ['17:00'], foto: false, min: null, max: 4 }, novo = !t.id;
      abrir(novo ? 'Nova tarefa' : 'Editar tarefa', '<form data-f="tarefa" data-id="' + esc(t.id || '') + '">' + campo('Nome', inp('nome', t.nome, 'required maxlength="80"')) + '<div class="duas-c">' + campo('Área', inp('area', t.area, 'list="areas" required maxlength="40"')) + campo('Tipo', sel('tipo', [['check', 'Feito ou não feito'], ['temp', 'Medir temperatura']], t.tipo)) + '</div><datalist id="areas">' + MODELO.AREAS.map(a => '<option value="' + a + '">').join('') + '</datalist>' +
        '<div class="duas-c so-temp">' + campo('Mínimo em °C (opcional)', inp('min', t.min == null ? '' : String(t.min).replace('.', ','), 'maxlength="6"')) + campo('Máximo em °C', inp('max', t.max == null ? '' : String(t.max).replace('.', ','), 'maxlength="6"')) + '</div>' +
        campo('Repetição', sel('rep', [['dias', 'Em dias da semana'], ['cada', 'A cada tantos dias']], t.cada ? 'cada' : 'dias')) +
        '<div class="so-dias"><div class="dias" role="group" aria-label="Dias da semana">' + DIAS.map((d, i) => '<label><input type="checkbox" name="d' + i + '"' + ((t.dias || MODELO.TODOS).includes(i) ? ' checked' : '') + '><span>' + d + '</span></label>').join('') + '</div>' + campo('Horários limite', inp('horarios', (t.horarios || ['17:00']).join(', '), 'maxlength="60"'), 'Separe com vírgula. Exemplo: 10:00, 17:00') + '</div>' +
        '<div class="so-cada duas-c">' + campo('A cada quantos dias', inp('cada', t.cada || 30, 'type="number" min="1" max="730"')) + campo('Próxima vez em', '<input type="date" name="inicio" value="' + (novo ? hoje() : t.cada ? R.vence(t, porTarefa()[t.id] || []) : hoje()) + '">') + '</div>' +
        campo('Quem faz', sel('funcao', [['', 'Qualquer pessoa'], ['#gestor', 'Só o gestor']].concat(funcoes().map(f => [f, f])), t.soGestor ? '#gestor' : t.funcao || '')) + cx('foto', 'Exigir foto para concluir', t.foto) + campo('Como fazer (opcional)', '<textarea name="instrucoes" rows="2" maxlength="400">' + esc(t.instrucoes) + '</textarea>') + (t.norma ? '<p class="muted norma">' + esc(t.norma) + '</p>' : '') + pe(novo ? 'Criar tarefa' : 'Salvar tarefa', novo ? '' : '<button type="button" class="btn perigo" data-a="fim-tarefa" data-id="' + esc(t.id) + '">Parar tarefa</button>') + '</form>');
      ajustaTarefa();
    },
    async 'fim-tarefa'(b) { const t = tarefa(b.dataset.id); if (!confirm('Parar "' + t.nome + '"? Os registros já feitos continuam nos relatórios.')) return; t.ate = R.somar(hoje(), -1); await salvarC(); fechar(); render(); toast('Tarefa parada.'); },
    'ed-pessoa'(b) {
      const p = pessoa(b.dataset.id) || { nome: '', funcao: 'Cozinha', manipula: true }, novo = !p.id;
      abrir(novo ? 'Novo funcionário' : p.nome, '<form data-f="pessoa" data-id="' + esc(p.id || '') + '">' + campo('Nome', inp('nome', p.nome, 'required maxlength="60"')) + campo('Função', inp('funcao', p.funcao, 'list="fun" required maxlength="40"'), 'Ele vê as tarefas desta função. Pode digitar uma nova.') + '<datalist id="fun">' + funcoes().map(f => '<option value="' + esc(f) + '">').join('') + '</datalist>' + campo(novo ? 'PIN de 4 números' : 'PIN novo (deixe vazio para manter)', inp('pin', '', PINX + (novo ? 'required' : ''))) + '<div class="caixas">' + cx('manipula', 'Manipula ou serve alimentos', p.manipula) + cx('gestor', 'É gestor: vê o painel e muda as tarefas', p.gestor) + '</div>' + campo('Último exame (coprocultura e parasitológico)', '<input type="date" name="exame" max="' + R.iso(agora()) + '" value="' + esc(p.exame || '') + '">') + '<div class="duas-c">' + campo('Curso de Boas Práticas em', '<input type="date" name="curso" max="' + R.iso(agora()) + '" value="' + esc(p.curso || '') + '">') + campo('Carga horária', inp('cursoHoras', p.cursoHoras || '', 'type="number" min="0" max="400"')) + '</div>' + pe(novo ? 'Cadastrar funcionário' : 'Salvar funcionário', novo ? '' : '<button type="button" class="btn perigo" data-a="saiu" data-id="' + esc(p.id) + '">Saiu da equipe</button>') + '</form>');
    },
    async saiu(b) { const p = pessoa(b.dataset.id); if (p.gestor && outrosGestores(p.id) === 0) return erro($('form', dlg), 'Este é o único gestor. Marque outra pessoa como gestor antes.'); if (!confirm(p.nome + ' deixa de entrar no app. Os registros continuam. Confirmar?')) return; p.saiu = hoje(); await salvarC(); if (p.id === eu.id) return A.sair(); fechar(); render(); },
    'ed-doc'(b) { const d = C.documentos.find(x => x.id === b.dataset.id) || { nome: '', norma: '' }; abrir(d.id ? d.nome : 'Novo documento', '<form data-f="doc" data-id="' + esc(d.id || '') + '">' + campo('Nome', inp('nome', d.nome, 'required maxlength="100"')) + '<div class="duas-c">' + campo('Data do documento', '<input type="date" name="data" value="' + esc(d.data || '') + '">', 'Vazio conta como falta.') + campo('Vence em (se tiver)', '<input type="date" name="validade" value="' + esc(d.validade || '') + '">') + '</div>' + campo('Onde está guardado', inp('onde', d.onde || '', 'maxlength="100"')) + pe('Salvar documento', d.id ? '<button type="button" class="btn perigo" data-a="tira-doc" data-id="' + esc(d.id) + '">Tirar da lista</button>' : '') + '</form>'); },
    async 'tira-doc'(b) { if (!confirm('Tirar este documento da lista?')) return; C.documentos = C.documentos.filter(d => d.id !== b.dataset.id); await salvarC(); fechar(); render(); },
    csv, async imprimir() { $('#impressao').innerHTML = relatorioHtml(relatorioDados()); await porFotos($('#impressao')); window.print(); },
    async copia() {
      const b64 = b => new Promise((ok, no) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = no; l.readAsDataURL(b); });
      const partes = ['{"app":"checklist-cvs3","v":1,"config":' + JSON.stringify(C) + ',"registros":' + JSON.stringify(REGS) + ',"fotos":['];
      const ids = await BANCO.idsFotos();
      for (let i = 0; i < ids.length; i++) partes.push((i ? ',' : '') + JSON.stringify({ id: ids[i], d: await b64(await BANCO.foto(ids[i])) }));
      partes.push(']}'); baixar('copia-checklist-' + hoje() + '.json', new Blob(partes, { type: 'application/json' }));
      C.ultimaCopia = hoje(); await salvarC(); render(); toast('Cópia baixada. Guarde fora deste aparelho.');
    },
    async 'resumo-dia'() {
      const l = ocs(hoje()), s = R.resumo(l), n = e => l.filter(o => o.estado === e).map(o => '- ' + o.t.nome + (o.reg && o.reg.valor != null ? ': ' + R.graus(o.reg.valor) : '') + (o.slot ? ' (até ' + o.slot + ')' : ''));
      const bl = (t, x) => x.length ? '\n\n' + t + ':\n' + x.join('\n') : '';
      const txt = C.empresa + ', ' + R.br(hoje()) + '\n' + s.registrados + ' de ' + s.total + ' tarefas registradas.' + bl('Fora do padrão', n('fora')) + bl('Não feito', n('naofeito')) + bl('Atrasado', n('atrasado'));
      try { await navigator.clipboard.writeText(txt); toast('Resumo copiado. É só colar no WhatsApp.'); } catch (e) { abrir('Resumo de hoje', '<textarea rows="12" readonly>' + esc(txt) + '</textarea>'); }
    }
  };
  const funcoes = () => [...new Set(MODELO.FUNCOES.concat(C.pessoas.map(p => p.funcao), C.tarefas.map(t => t.funcao)).filter(Boolean))];
  const outrosGestores = id => C.pessoas.filter(p => p.gestor && !p.saiu && p.id !== id).length;
  function ajustaTarefa() { const f = $('form[data-f="tarefa"]', dlg); if (!f) return; const t = f.elements.tipo.value === 'temp', c = f.elements.rep.value === 'cada'; $('.so-temp', f).hidden = !t; $('.so-dias', f).hidden = c; $('.so-cada', f).hidden = !c; }

  /* ---------- formulários ---------- */
  const tx = (f, n) => f.elements[n].value.trim();
  const faltaFoto = f => { const i = $('[data-foto][data-obrig]', f); return i && !fotoAtual; };
  const pronto = (r, ft) => {
    fechar(); recem = r.id; render(); recem = null; if (navigator.vibrate) navigator.vibrate(r.ok === false ? [40, 60, 40] : 25);
    if (fila && r.tipo === 'tarefa') { fila.i++; if (fila.l[fila.i]) { toast('Registrado. Próxima.'); return seguirFila(); } return seguirFila(); }
    toast(r.ok === false ? 'Registrado. Está nas correções do gestor.' : 'Registrado às ' + R.hora(r.em) + '.'); };
  const tentativas = {};
  const F = {
    async inicio(f) {
      const n = k => Math.max(0, Math.min(20, parseInt(f.elements[k].value, 10) || 0)), on = k => f.elements[k].checked, h = hoje();
      const p = { id: novoId('p'), nome: tx(f, 'nome'), funcao: 'Gestão', gestor: true, manipula: false }; await porPin(p, tx(f, 'pin'));
      const cod = Array.from(crypto.getRandomValues(new Uint8Array(8))).map(x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
      const ter = { geladeiras: n('geladeiras'), freezers: n('freezers') }; ['camara', 'pescado', 'coifa', 'fritadeira', 'desmonta', 'gordura', 'estoque'].forEach(k => { ter[k] = on(k); });
      const sal = novoId('s');
      C = { v: 1, empresa: tx(f, 'empresa'), endereco: '', responsavel: '', pessoas: [p], tarefas: MODELO.tarefas(ter).map(t => Object.assign(t, { id: novoId('t'), desde: h, criadaEm: agora().toISOString(), versoes: [] }, t.cada ? { inicio: R.somar(h, 7) } : {})), documentos: MODELO.DOCUMENTOS.concat(on('sushi') ? [MODELO.DOC_SUSHI] : []).map(d => ({ id: novoId('d'), nome: d[0], norma: d[1] })), codSal: sal, cod: await hash(sal + cod) };
      await salvarC(); eu = p; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      location.hash = 'tarefas'; render();
      abrir('Anote este código', '<p>Se você esquecer o PIN, só este código deixa criar outro. Ele não aparece de novo.</p><p class="codigo">' + cod + '</p><p>As tarefas mensais e semestrais começam daqui a 7 dias. Abra cada uma e acerte a data de verdade, principalmente a da caixa d’água.</p><div class="jan-pe"><button class="btn pri" data-a="anotei">Já anotei</button></div>');
    },
    async entrar(f) {
      const p = pessoa(f.dataset.id), t = tentativas[p.id] = tentativas[p.id] || { n: 0, ate: 0 };
      if (Date.now() < t.ate) return erro(f, 'Muitas tentativas. Espere ' + Math.ceil((t.ate - Date.now()) / 1000) + ' segundos.');
      if (!await pinCerto(p, tx(f, 'pin'))) { if (++t.n >= 5) { t.n = 0; t.ate = Date.now() + 3e4; } f.elements.pin.value = ''; f.elements.pin.focus(); return erro(f, 'PIN errado. Tente de novo.'); }
      t.n = 0; eu = p; dia = hoje(); area = 'todas'; fechar(); render(); if (!viuTutorial()) tutorial();
    },
    async recuperar(f) {
      const p = pessoa(f.dataset.id), t = tentativas.cod = tentativas.cod || { ate: 0 };
      if (Date.now() < t.ate) return erro(f, 'Espere alguns segundos e tente de novo.');
      if (!C.cod || await hash(C.codSal + tx(f, 'codigo').toUpperCase()) !== C.cod) { t.ate = Date.now() + 5e3; return erro(f, 'Código errado.'); }
      await porPin(p, tx(f, 'pin')); await salvarC(); fechar(); toast('PIN trocado. Entre com o novo.');
    },
    async fazer(f) {
      const t = tarefa(f.dataset.id), v = t.tipo === 'temp' ? lerTemp(f, 'temp') : null;
      if (t.tipo === 'temp' && v == null) return erro(f, 'Digite a temperatura, por exemplo 3,5.');
      if (faltaFoto(f)) return erro(f, 'Esta tarefa precisa de foto para concluir.');
      const ok = v == null || R.dentro(v, t.min, t.max), acao = ok ? '' : tx(f, 'acao');
      if (!ok && !acao) { $('.so-nao', f).hidden = false; f.elements.acao.focus(); return erro(f, 'Está fora do limite. Escreva o que foi feito para corrigir.'); }
      await regTarefa(f, t, { feito: true, ok, valor: v, acao, obs: tx(f, 'obs') });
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
      const id = f.dataset.id, h = hoje(), cadaM = f.elements.rep.value === 'cada', temp = f.elements.tipo.value === 'temp';
      const lim = n => tx(f, n) === '' ? null : R.lerNumero(tx(f, n));
      if (temp && ['min', 'max'].some(n => tx(f, n) !== '' && lim(n) == null)) return erro(f, 'Confira os limites: use só número, como 4 ou -18.');
      if (temp && lim('min') != null && lim('max') != null && lim('min') > lim('max')) return erro(f, 'O mínimo está maior que o máximo.');
      const dias = MODELO.TODOS.filter(i => f.elements['d' + i].checked);
      const hs = [...new Set(tx(f, 'horarios').split(/[,;e\s]+/).filter(Boolean).map(x => { const m = /^(\d{1,2})(?:[:h](\d{2})?)?$/i.exec(x); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? m[1].padStart(2, '0') + ':' + (m[2] || '00') : null; }))];
      if (!cadaM && !dias.length) return erro(f, 'Marque pelo menos um dia da semana.');
      if (!cadaM && (!hs.length || hs.includes(null))) return erro(f, 'Confira os horários. Exemplo: 10:00, 17:00');
      const cada = parseInt(f.elements.cada.value, 10); if (cadaM && !(cada >= 1 && f.elements.inicio.value)) return erro(f, 'Diga a cada quantos dias e quando é a próxima.');
      hs.sort((a, b) => R.ordemSlot(a) - R.ordemSlot(b));
      const fn = f.elements.funcao.value;
      const x = { nome: tx(f, 'nome'), area: tx(f, 'area'), tipo: temp ? 'temp' : 'check', min: temp ? lim('min') : null, max: temp ? lim('max') : null, foto: f.elements.foto.checked, funcao: fn === '#gestor' ? '' : fn, soGestor: fn === '#gestor', instrucoes: tx(f, 'instrucoes'), dias: cadaM ? null : dias, horarios: cadaM ? null : hs, cada: cadaM ? cada : null };
      const t = tarefa(id);
      if (!t) C.tarefas.push(Object.assign(x, { id: novoId('t'), desde: h, criadaEm: agora().toISOString(), versoes: [], inicio: cadaM ? f.elements.inicio.value : null }));
      else {
        const mudou = JSON.stringify([t.dias, t.horarios, t.cada]) !== JSON.stringify([x.dias, x.horarios, x.cada]);
        if (mudou && t.desde < h) { t.versoes = (t.versoes || []).filter(v => v.ate < R.somar(h, -1)); t.versoes.push({ ate: R.somar(h, -1), dias: t.dias, horarios: t.horarios, cada: t.cada }); }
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
    ] : [], [{ alvo: '.lancar-grade', t: 'O que não tem hora marcada', p: 'Chegou mercadoria, abriu o buffet, saiu comida para entrega: registre em Lançar.', antes: () => ir('lancar') }],
    g ? [
      { alvo: '.folha', t: 'O painel do gestor', p: 'As temperaturas da semana numa folha só. Vermelho passou do limite; traço é horário sem registro.', antes: () => ir('painel') },
      { alvo: '.duas .cartao', t: 'Correções em aberto', p: 'O que saiu do padrão fica aqui até alguém confirmar que resolveu.', antes: () => ir('painel') },
      { alvo: '.rel-form', t: 'Quando a fiscalização pedir', p: 'Escolha o período e imprima, salve em PDF ou baixe a planilha.', antes: () => ir('relatorio') },
      { alvo: '.lancar-grade', t: 'Do seu jeito', p: 'Em Mais ficam as tarefas, a equipe, os documentos e a cópia de segurança. Baixe a cópia toda semana.', antes: () => ir('mais') }
    ] : [], [EXEMPLO ? { t: 'Agora é com você', p: 'Mexa à vontade no exemplo. Quando quiser, monte o da sua cozinha.', botoes: [['Explorar o exemplo', () => ir('hoje')], ['Montar o meu', () => { location.href = 'app.html'; }]], antes: () => ir('hoje') }
      : g ? { t: 'Falta pouco', p: 'Acerte a data das limpezas mensais e da caixa d’água, e cadastre a equipe com um PIN para cada um.', botoes: [['Acertar as tarefas', () => ir('tarefas')], ['Cadastrar a equipe', () => ir('equipe')]], antes: () => ir('mais') }
        : { t: 'Pronto', p: 'Terminou de usar? Toque em Sair para o próximo entrar com o PIN dele.', antes: () => ir('hoje') }]);
    return TOUR.iniciar(l, async f => { fechar(); await marcarTutorial(); if (f) await f(); else await ir('hoje'); });
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a] && !b.disabled) Promise.resolve(A[b.dataset.a](b)).catch(falhou); });
  let ocupado = false;
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); if (ocupado) return; ocupado = true;
    try { await fotoPronta; if (f.isConnected) await F[f.dataset.f](f); } catch (x) { falhou(x); } finally { ocupado = false; }
  });
  document.addEventListener('input', e => {
    const f = e.target.closest('form'); if (!f) return; const j = $('.julga', f);
    if (f.dataset.f === 'recebimento') { const c = R.RECEBIMENTO[f.elements.cat.value]; $('[data-temp]', f).hidden = !!c.semTemp; f.elements.temp.required = !c.semTemp; }
    if (e.target.name === 'cat') { const c = R.RECEBIMENTO[e.target.value]; $('.sinal', f).textContent = c.max < 0 ? '−' : '+'; }
    if (f.dataset.f === 'entrar' && /^\d{4}$/.test(e.target.value)) return f.requestSubmit(); // 4 números: já entra
    if (!j) return; const v = lerTemp(f, 'temp'); let ok = true, m = '';
    if (f.dataset.f === 'fazer') { const t = tarefa(f.dataset.id); ok = v == null || R.dentro(v, t.min, t.max); m = v == null ? '' : ok ? 'Dentro do limite.' : 'Fora do limite: ' + R.faixa(t.min, t.max) + '.'; $('.so-nao', f).hidden = ok; }
    else if (f.dataset.f === 'recebimento') { const c = R.RECEBIMENTO[f.elements.cat.value]; ok = v == null || R.dentro(v, c.min, c.max); m = v == null ? 'Limite: ' + c.txt : ok ? 'Dentro do limite.' : 'Fora do limite: ' + c.txt + '.'; $('.so-nao', f).hidden = ok; }
    else if (v != null) { const h = R.horasMax(f.elements.faixa.value, v); ok = h > 0; m = h ? 'Nesta temperatura, pode ficar no máximo ' + h + (h === 1 ? ' hora.' : ' horas.') : 'Fora de todas as faixas do art. 60: descartar.'; }
    j.textContent = m; j.className = 'julga ' + (ok ? 'ok' : 'ruim'); $('.temp-in', f).classList.toggle('passou', !ok);
  });
  document.addEventListener('change', async e => {
    const el = e.target;
    if (el.matches('[data-foto]') && el.files[0]) {
      const pv = $('.foto-previa', el.closest('.campo'));
      fotoAtual = null; pv.textContent = 'Preparando a foto…';
      try { const lendo = lerFoto(el.files[0]); fotoPronta = lendo.catch(() => {}).then(() => new Promise(ok => setTimeout(ok))); const ft = await lendo; if (!el.isConnected) return; fotoAtual = ft; const im = new Image(); im.alt = 'Foto escolhida'; im.src = URL.createObjectURL(ft.blob); im.onload = () => URL.revokeObjectURL(im.src); pv.replaceChildren(im); $('span', el.parentElement).textContent = 'Tirar outra'; }
      catch (x) { fotoAtual = null; pv.textContent = 'Não consegui abrir esta foto. Tente outra.'; }
    }
    if (el.matches('[data-restaurar]') && el.files[0]) restaurar(el.files[0]).catch(x => { console.error(x); toast('Este arquivo não é uma cópia válida. Nada foi mudado.'); });
    if (el.name === 'tipo' || el.name === 'rep') ajustaTarefa();
  });
  async function restaurar(arq) {
    const x = JSON.parse(await arq.text());
    const idOk = o => o && typeof o.id === 'string' && /^[\w-]{1,60}$/.test(o.id), dt = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
    if (x.app !== 'checklist-cvs3' || !x.config || !Array.isArray(x.config.pessoas) || !x.config.pessoas.some(p => p.gestor && !p.saiu && p.pin) || !Array.isArray(x.config.tarefas) || !Array.isArray(x.config.documentos) || !Array.isArray(x.registros) || !Array.isArray(x.fotos)) throw new Error('formato');
    if (![...x.config.pessoas, ...x.config.tarefas, ...x.config.documentos, ...x.registros, ...x.fotos].every(idOk) || !x.registros.every(r => dt(r.dia) && !isNaN(Date.parse(r.em)) && (r.valor == null || typeof r.valor === 'number') && (r.tipo !== 'sessao' || (Array.isArray(r.leituras) && r.leituras.length && r.leituras.every(l => typeof l.temp === 'number')))) || !x.config.tarefas.every(t => dt(t.desde) && (t.cada ? typeof t.cada === 'number' : Array.isArray(t.dias) && Array.isArray(t.horarios) && t.horarios.every(h => /^\d\d:\d\d$/.test(h)))) || !x.fotos.every(f => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f.d))) throw new Error('conteúdo');
    if (!confirm('Trocar tudo o que está neste aparelho pela cópia de "' + x.config.empresa + '", com ' + x.registros.length + ' registros? O que está aqui agora será apagado.')) return;
    const fotos = x.fotos.map(f => { const b = atob(f.d.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return { id: f.id, blob: new Blob([u], { type: 'image/jpeg' }) }; });
    await BANCO.trocarTudo(x.config, x.registros, fotos); C = x.config; REGS = x.registros; A.sair(); toast('Cópia restaurada. Entre com o seu PIN.');
  }
  /* aparelho compartilhado: 10 minutos parado, sai sozinho */
  let ultimo = Date.now(); ['pointerdown', 'keydown'].forEach(n => document.addEventListener(n, () => { ultimo = Date.now(); }, true));
  setInterval(() => { if (!eu) return; if (Date.now() - ultimo > 6e5) return A.sair(); if (!dlg.open && !TOUR.ativo() && !document.activeElement.matches('input,select,textarea') && ['', '#hoje', '#painel'].includes(location.hash)) render(); }, 6e4);

  (async () => {
    try {
      await BANCO.abrir(EXEMPLO ? 'checklist-cvs3-exemplo' : 'checklist-cvs3');
      C = await BANCO.config() || null; REGS = C ? await BANCO.registros() : [];
      if (EXEMPLO && (!C || C.feitoEm !== hoje())) { const x = await criarExemplo(hash); await BANCO.trocarTudo(x.config, x.registros, []); C = x.config; REGS = x.registros; }
      render();
    } catch (e) { console.error(e); $('#tela').innerHTML = '<p class="vazio">Este navegador não deixou guardar dados. Saia da janela anônima ou use o Chrome ou o Safari atualizado.</p>'; }
  })();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
