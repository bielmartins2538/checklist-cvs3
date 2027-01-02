/* Regras puras (sem tela): dias, prazos, limites da Portaria CVS 3/2026. Testado em ferramentas/teste.js */
(function (raiz) {
  'use strict';
  const VIRADA = 4; // o "dia" da cozinha vira às 4h: fechamento feito 0h40 ainda é do dia anterior
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
  const somar = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const diaDe = d => { const x = new Date(d); x.setHours(x.getHours() - VIRADA); return iso(x); };
  const entre = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
  const hora = d => { const x = new Date(d); return p2(x.getHours()) + ':' + p2(x.getMinutes()); };
  const br = s => s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
  function prazo(dia, slot) {
    const d = deIso(dia);
    if (!/^\d\d:\d\d$/.test(slot || '')) { d.setDate(d.getDate() + 1); d.setHours(VIRADA); return d; }
    const [h, m] = slot.split(':').map(Number);
    if (h < VIRADA) d.setDate(d.getDate() + 1);
    d.setHours(h, m); return d;
  }
  const ordemSlot = s => { const [h, m] = (s || '99:00').split(':').map(Number); return (h < VIRADA ? h + 24 : h) * 60 + (m || 0); };

  /* ---------- temperatura ---------- */
  const temLim = v => typeof v === 'number' && isFinite(v);
  const dentro = (v, min, max) => !(temLim(min) && v < min) && !(temLim(max) && v > max);
  const num = v => String(v).replace('.', ',').replace('-', '−');
  const graus = v => num(v) + ' °C';
  function faixa(min, max) {
    if (temLim(min) && temLim(max)) return 'de ' + num(min) + ' a ' + graus(max);
    if (temLim(max)) return max < 0 ? graus(max) + ' ou mais frio' : 'até ' + graus(max);
    if (temLim(min)) return 'mínimo ' + graus(min);
    return 'conforme o rótulo do fabricante';
  }
  /* por que esta leitura não serve, em palavras: com número negativo muita gente se confunde */
  function explica(v, min, max) {
    if (temLim(max) && v > max) return graus(v) + ' é mais quente que o limite de ' + graus(max) + '.';
    if (temLim(min) && v < min) return graus(v) + ' é mais frio que o mínimo de ' + graus(min) + '.';
    return 'Dentro do limite.';
  }

  /* ---------- quem faz a tarefa ----------
   * t.pessoas = funcionários escolhidos; t.funcao = todos daquela função. Vale para quem estiver em qualquer um dos dois.
   * Sem ninguém escolhido e sem função, a tarefa é "livre": qualquer pessoa pode fazer. Quem saiu da equipe não conta. */
  const igual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const escolhidos = (t, gente) => gente.filter(p => !p.saiu && (t.pessoas || []).includes(p.id));
  const livre = (t, gente) => !t.soGestor && !t.funcao && !escolhidos(t, gente).length;
  const ehDe = (t, p) => !t.soGestor && ((t.pessoas || []).includes(p.id) || !!t.funcao && igual(t.funcao, p.funcao));
  const semNinguem = (t, gente) => !t.soGestor && !!t.funcao && !gente.some(p => !p.saiu && ehDe(t, p));
  function darTarefa(t, p) { if (!ehDe(t, p)) t.pessoas = (t.pessoas || []).concat(p.id); }
  function tirarTarefa(t, p, gente) {
    t.pessoas = (t.pessoas || []).filter(id => id !== p.id);
    if (t.funcao && igual(t.funcao, p.funcao)) { // era da função inteira: continua com os outros da função
      gente.filter(x => !x.saiu && x.id !== p.id && igual(x.funcao, t.funcao)).forEach(x => { if (!t.pessoas.includes(x.id)) t.pessoas.push(x.id); }); t.funcao = '';
    }
  }
  function quemFaz(t, gente) {
    if (t.soGestor) return 'Gestor';
    const n = escolhidos(t, gente).filter(p => !(t.funcao && igual(t.funcao, p.funcao))).map(p => p.nome.trim().split(/\s+/)[0]), l = (t.funcao ? [t.funcao] : []).concat(n);
    return !l.length ? 'Qualquer pessoa' : l.length === 1 ? l[0] : l.length > 3 ? l.slice(0, 2).join(', ') + ' e mais ' + (l.length - 2) : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
  }
  function lerNumero(s) {
    const t = String(s == null ? '' : s).trim().replace('−', '-').replace(',', '.');
    if (!/^-?\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
    const n = Number(t); return n >= -60 && n <= 300 ? n : null;
  }

  /* Art. 30. Abaixo do mínimo de um refrigerado não é tratado como falha: o que reprova é passar do máximo. */
  const RECEBIMENTO = {
    congelado: { nome: 'Congelado', max: -12, txt: '−12 °C ou menos' },
    pescado: { nome: 'Pescado refrigerado', max: 3, txt: 'de 2 a 3 °C' },
    cru: { nome: 'Preparação com pescado ou carne crua', max: 5, txt: 'de 0 a 5 °C' },
    carne: { nome: 'Carnes e derivados', max: 7, txt: 'de 4 a 7 °C' },
    demais: { nome: 'Outros refrigerados', max: 10, txt: 'de 4 a 10 °C' },
    quente: { nome: 'Aquecido', min: 60.01, txt: 'acima de 60 °C' },
    seco: { nome: 'Seco (sem temperatura)', semTemp: true, txt: 'não mede temperatura' }
  };

  /* Art. 60: horas máximas somando espera, transporte e distribuição. 0 = fora de qualquer faixa. */
  const EXPOSICAO = { quente: 'Quente', frio: 'Frio', cru: 'Com pescado ou carne crua' };
  function horasMax(tipo, t) {
    if (tipo === 'quente') return t >= 60 ? 6 : 1;
    if (tipo === 'frio') return t <= 10 ? 4 : t <= 21 ? 2 : 0;
    return t <= 5 ? 2 : 0;
  }
  /* Leitura conservadora: o prazo conta sempre do início, pela pior faixa já medida. */
  function situacaoSessao(s, agora) {
    const ini = new Date(s.leituras[0].em).getTime();
    const h = Math.min(...s.leituras.map(l => horasMax(s.faixa, l.temp)));
    const ult = new Date(s.leituras[s.leituras.length - 1].em).getTime();
    const limite = ini + h * 36e5;
    return { horas: h, limite: new Date(limite), proxima: new Date(ult + 2 * 36e5), descartar: h === 0 || agora.getTime() > limite, atrasada: agora.getTime() > ult + 2 * 36e5 };
  }

  /* Art. 44: validade quando não há indicação do fabricante. h = horas contadas do preparo; sem h, a data é a do fabricante. */
  const ETIQUETA = {
    cozido: { nome: 'Cozido ou assado, sem pescado', h: 72, cons: 'até 4 °C', art: 'art. 44' },
    demais: { nome: 'Outros preparados', h: 72, cons: 'até 4 °C', art: 'art. 44' },
    carne: { nome: 'Carne ou ave crua', h: 72, cons: 'até 4 °C', art: 'art. 44' },
    temperada: { nome: 'Carne moída, temperada, espeto ou bife rolê', h: 48, cons: 'até 4 °C', art: 'art. 44' },
    pescadocru: { nome: 'Pescado cru', h: 72, cons: 'até 2 °C', art: 'art. 44' },
    pescadocoz: { nome: 'Pescado cozido', h: 24, cons: 'até 2 °C', art: 'art. 44' },
    frios: { nome: 'Frios e embutidos fatiados', h: 72, cons: 'até 4 °C', art: 'art. 44' },
    maionese: { nome: 'Maionese e misturas com maionese', h: 48, cons: 'até 4 °C', art: 'art. 44' },
    doce: { nome: 'Sobremesa, recheio ou preparo com laticínio', h: 72, cons: 'até 4 °C', art: 'art. 44' },
    horti: { nome: 'Fruta, verdura ou legume lavado ou cortado, suco', h: 72, cons: 'até 5 °C', art: 'art. 44' },
    cong18: { nome: 'Congelado entre −11 e −18 °C', h: 720, cons: 'de −11 a −18 °C', art: 'art. 44' },
    cong19: { nome: 'Congelado abaixo de −18 °C', h: 2160, cons: 'abaixo de −18 °C', art: 'art. 44' },
    arroz: { nome: 'Arroz de sushi temperado', h: 8, cons: 'ambiente, protegido', art: 'art. 63' },
    aberto: { nome: 'Industrializado aberto ou fora da embalagem', inicio: 'Aberto', art: 'arts. 37 e 38' },
    descongelo: { nome: 'Em descongelamento', inicio: 'Início', cons: 'abaixo de 5 °C', art: 'art. 53' }
  };
  /* dia escolhido antes do limite vale até o fim desse dia; nunca passa do limite da tabela */
  function validade(cat, em, diaEsc) {
    const c = ETIQUETA[cat], lim = c.h ? new Date(new Date(em).getTime() + c.h * 36e5) : null;
    if (!diaEsc) return lim;
    const d = deIso(diaEsc); d.setHours(23, 59);
    return lim && d > lim ? lim : d;
  }
  /* Palpite do tipo de etiqueta pelo nome e pela categoria do insumo das Fichas. Na dúvida devolve '' e a pessoa escolhe:
     um tipo errado daria validade errada. Industrializado vira "aberto", que pede a data do rótulo. */
  const limpo = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const SEM_ETIQUETA = /descart|limpeza|higiene|utens|embalag/;
  const PEIXE = /^(file de |lombo de |posta de |ova de |ovas de )?(salmao|atum|tilapia|peixe|robalo|pescad|camarao|camaroes|polvo|lula|linguado|namorado|sardinha|bacalhau|cavala|truta|corvina|merluza|badejo|garoupa|mexilh|marisco|vieira|ostra|siri|caranguejo|lagosta|tainha|dourado|serra|prego|massago|ikura)\b/;
  const CARNE = /^(file|contra ?file|peito|coxa|coxas|coxinha da asa|sobrecoxa|asa|asinha|frango|carne|bife|boi|bovin|porco|suin|lombo|costela|costelinha|maminha|picanha|alcatra|fraldinha|acem|patinho|coxao|cupim|coracao|figado|pernil|panceta|barriga|mignon|pato|cordeiro|musculo|lagarto|paleta|ancho|chorizo|cha de fora)\b/;
  const FRIO = /^(calabresa|presunto|pepperoni|peperoni|salame|salaminho|mortadela|bacon|peito de peru|blanquet|mussarela|mucarela|queijo|parmesao|provolone|gorgonzola|lombo canadense|lombinho|copa|parma)\b/;
  const FECHADO = /^(cream cheese|catupiry|requeijao|creme de leite|leite|manteiga|margarina|iogurte|coalhada|nata|kani|aliche|anchova|atum (em|de) lata|sardinha (em|de) lata|palmitos?|azeitonas?|milho|ervilhas?|champignon|alcaparras?|alga|nori|tofu|shoyu|ketchup|catchup|mostarda|tabasco|molho ingles|extrato de tomate|polpa de tomate|leite condensado|leite de coco|doce de leite|nutella)\b/;
  function tipoDe(nome, categoria) {
    const n = limpo(nome).replace(/[^a-z0-9]+/g, ' ').trim(), c = limpo(categoria), prot = !c || /protein|carne|pescad|peixe|acougue|ave|sem categ/.test(c);
    if (!n || /congelad|empanad|calda|\balho frito\b|^arroz( [a-z]+)?$|^pimenta (calabresa|biquinho|do reino|siria)|\bpeca\b|\bprontas?\b/.test(n) || /prontas?|preparo/.test(c)) return '';
    if (/\b(shari|gohan)\b/.test(n) || /^arroz\b.*\b(sushi|temperado)\b/.test(n)) return 'arroz';
    if (/^(cebolinha|salsinha|salsa|cheiro verde|coentro|hortela|manjericao)\b/.test(n)) return 'horti';
    if (/^maionese/.test(n)) return 'maionese';
    if (FECHADO.test(n)) return 'aberto';
    const coz = /\b(cozid|assad|grelhad|desfiad|refogad|frit[oa]|empanad|defumad)/.test(n);
    if (prot && PEIXE.test(n)) return coz ? 'pescadocoz' : 'pescadocru';
    if (FRIO.test(n)) return 'frios';
    if (/\b(hamburguer|carne moida|moid[oa]|almondega|kafta|espet|linguica|temperad|marinad|bife role)/.test(n) && prot) return 'temperada';
    if (/^(carne seca|charque|jaba|carne de sol)\b/.test(n)) return '';
    if (prot && CARNE.test(n)) return coz ? 'cozido' : 'carne';
    if (coz) return 'cozido';
    if (/horti|fruta|verdura|legume/.test(c)) return /pure|seco|seca|conserva|ovo\b|ovos\b/.test(n) ? '' : 'horti';
    if (/sobremesa|confeitaria|doce/.test(c)) return /^(pudim|mousse|torta|bolo|pave|brigadeiro|creme|cheesecake|brownie|tiramisu|manjar|flan|gelatina|recheio|ganache)\b/.test(n) ? 'doce' : '';
    if (/mercearia|tempero|bebida|cerveja|destilad|licor|espumante|vinho|laticin/.test(c)) return 'aberto';
    return '';
  }
  function sitEtiqueta(r, agora) { const f = new Date(r.validade) - agora; return r.baixa ? 'baixa' : f <= 0 ? 'vencida' : f <= 864e5 ? 'perto' : 'ok'; }

  /* ---------- tarefas ---------- */
  /* t: {id, desde, ate?, dias:[0-6], horarios:['10:00'], cada:null|N, inicio, versoes:[{ate,dias,horarios,cada}]} */
  function regraEm(t, dia) {
    const v = (t.versoes || []).filter(x => x.ate >= dia).sort((a, b) => a.ate < b.ate ? -1 : 1)[0];
    return v || t;
  }
  const vale = r => !r.anulado;
  function vence(t, regs) { // próxima data das tarefas "a cada N dias"
    // se o gestor acertou a data à mão (inicioFixo), só conta o que foi feito depois disso
    const u = regs.filter(r => vale(r) && r.feito && (!t.inicioFixo || r.em > t.inicioFixo)).map(r => r.dia).sort().pop();
    return u ? somar(u, t.cada) : (t.inicio || t.desde);
  }
  function estadoReg(r) { return !r.feito ? 'naofeito' : r.ok ? 'feito' : 'fora'; }
  function ocorrencias(tarefas, porTarefa, dia, agora) {
    const hoje = diaDe(agora), out = [];
    tarefas.forEach(t => {
      const regs = (porTarefa[t.id] || []).filter(vale), doDia = regs.filter(r => r.dia === dia);
      const usados = new Set();
      const poe = (slot, reg, pz, atrasoDias) => {
        if (reg) usados.add(reg.id);
        const estado = reg ? estadoReg(reg) : agora > pz ? (dia < hoje ? 'semregistro' : 'atrasado') : 'pendente';
        out.push({ t, slot, reg: reg || null, prazo: pz, estado, atrasoDias: atrasoDias || 0 });
      };
      const ativa = t.desde <= dia && !(t.ate && t.ate < dia);
      if (ativa) {
        const r = regraEm(t, dia);
        if (r.uma) { // uma vez só: se passar do dia, continua atrasada até alguém registrar
          if (!doDia.length && dia === hoje && r.uma <= dia && !regs.some(x => x.feito)) { const n = entre(r.uma, dia); poe(n ? '' : r.horarios[0], null, prazo(r.uma, r.horarios[0]), n); }
        } else if (r.cada) {
          if (!doDia.length && dia === hoje) { const v = vence(t, regs); if (v <= dia) poe('', null, prazo(v, ''), entre(v, dia)); }
        } else if ((r.dias || []).includes(deIso(dia).getDay())) {
          (r.horarios || []).forEach(h => {
            const pz = prazo(dia, h);
            if (!doDia.some(x => x.slot === h) && t.criadaEm && new Date(t.criadaEm) > pz) return; // criada depois do horário
            poe(h, doDia.find(x => x.slot === h), pz);
          });
        }
      }
      doDia.forEach(x => { if (!usados.has(x.id)) poe(x.slot, x, prazo(dia, x.slot)); });
    });
    return out.sort((a, b) => ordemSlot(a.slot) - ordemSlot(b.slot) || (a.t.nome < b.t.nome ? -1 : 1));
  }
  /* próximos dias, sem o que se repete todo dia */
  function agenda(tarefas, porTarefa, de, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const d = somar(de, i), l = tarefas.filter(t => {
        if (t.desde > d || (t.ate && t.ate < d)) return false; const regs = porTarefa[t.id] || [];
        if (t.uma) return t.uma === d && !regs.some(r => vale(r) && r.feito);
        if (t.cada) { const v = vence(t, regs), k = entre(v < de ? de : v, d); return k >= 0 && k % t.cada === 0; }
        return t.dias.length < 7 && t.dias.includes(deIso(d).getDay());
      });
      if (l.length) out.push([d, l]);
    }
    return out;
  }
  /* por pessoa: quantos registros e quantos dentro do horário */
  function desempenho(ocs) {
    const g = {}, esq = {};
    ocs.forEach(o => {
      if (o.reg) { const p = g[o.reg.quemId] = g[o.reg.quemId] || { quem: o.reg.quem, total: 0, noPrazo: 0 }; p.total++; if (new Date(o.reg.em) <= o.prazo) p.noPrazo++; }
      else if (o.estado === 'semregistro') esq[o.t.nome] = (esq[o.t.nome] || 0) + 1;
    });
    return { pessoas: Object.values(g).sort((a, b) => b.total - a.total), esquecidas: Object.entries(esq).sort((a, b) => b[1] - a[1]) };
  }
  function resumo(ocs) {
    const c = e => ocs.filter(o => o.estado === e).length;
    const r = { total: ocs.length, feito: c('feito'), fora: c('fora'), naofeito: c('naofeito'), atrasado: c('atrasado'), pendente: c('pendente'), semregistro: c('semregistro') };
    r.registrados = r.feito + r.fora; return r;
  }

  /* ---------- juntar aparelho e conta ----------
   * canon: mesmo conteúdo, mesmo texto (o banco devolve as chaves em outra ordem). */
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(x => canon(x === undefined ? null : x)).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  const mesmo = (x, y) => x === y || (x === undefined || y === undefined ? false : canon(x) === canon(y));
  const comId = l => Array.isArray(l) && l.every(x => x && typeof x === 'object' && typeof x.id === 'string');
  /* três versões: a última que os dois tinham em comum, a daqui e a da conta. Cada mudança entra; se os dois mexeram no mesmo campo, fica a daqui. */
  function juntar3(base, aqui, la) {
    if (mesmo(aqui, la) || mesmo(la, base)) return aqui;
    if (mesmo(aqui, base)) return la;
    if (comId(aqui) && comId(la)) return juntarLista(comId(base) ? base : [], aqui, la);
    const obj = x => x && typeof x === 'object' && !Array.isArray(x);
    if (!obj(aqui) || !obj(la)) return aqui;
    const o = {}, b = obj(base) ? base : {};
    new Set(Object.keys(la).concat(Object.keys(aqui))).forEach(k => { const v = juntar3(b[k], aqui[k], la[k]); if (v !== undefined) o[k] = v; });
    return o;
  }
  function juntarLista(base, aqui, la) {
    const acha = (l, id) => l.find(x => x.id === id), r = [];
    la.forEach(x => { const a = acha(aqui, x.id), b = acha(base, x.id); if (a) r.push(juntar3(b, a, x)); else if (!b || !mesmo(b, x)) r.push(x); });
    aqui.forEach(a => { if (acha(la, a.id)) return; const b = acha(base, a.id); if (!b || !mesmo(b, a)) r.push(a); });
    return r;
  }
  /* o mesmo registro mexido em dois aparelhos: nada do que foi anotado se perde; vale a anotação mais nova */
  function juntarRegistro(aqui, la) {
    const o = Object.assign({}, la, aqui);
    ['conf', 'correcao', 'anulado', 'baixa', 'plano', 'fim'].forEach(k => { const a = aqui[k], b = la[k]; o[k] = a && b ? ((b.em || '') > (a.em || '') ? b : a) : a || b; if (o[k] === undefined) delete o[k]; });
    if (Array.isArray(aqui.leituras) && Array.isArray(la.leituras)) { const v = new Set(); o.leituras = la.leituras.concat(aqui.leituras).filter(l => !v.has(l.em) && v.add(l.em)).sort((a, b) => a.em < b.em ? -1 : 1); }
    return o;
  }

  /* Um arquivo ou uma conta adulterados podem trazer pedaços de HTML em campos que as telas usam sem escapar (ids, tipos, chaves).
   * Fora dos textos que a pessoa digita, os sinais que abrem uma tag viram parecidos, sempre iguais, para as ligações entre os dados não quebrarem. */
  const TEXTO_LIVRE = /^(nome|texto|txt|titulo|obs|observ\w*|motivo|acao|area|setor|instrucoes|quem|funcao|norma|destino|fornecedor|empresa|endereco|responsavel|itens|t|local|marca|descricao|categoria)$/;
  const SINAIS = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': '´' };
  const semSinais = v => v.replace(/[<>"'`]/g, x => SINAIS[x]);
  function semHtml(v, k) {
    if (typeof v === 'string') return TEXTO_LIVRE.test(k) ? v : semSinais(v);
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = semHtml(v[i], k); return v; }
    if (v && typeof v === 'object') Object.keys(v).forEach(c => {
      const x = semHtml(v[c], c), n = /[<>]/.test(c) ? semSinais(c) : c;
      if (n !== c) delete v[c];
      if (n !== c || x !== v[c]) v[n] = x;
    });
    return v;
  }
  const R = { semHtml, canon, juntar3, juntarRegistro, VIRADA, iso, deIso, somar, diaDe, entre, hora, br, prazo, ordemSlot, dentro, num, graus, faixa, explica, escolhidos, livre, ehDe, semNinguem, darTarefa, tirarTarefa, quemFaz, lerNumero, RECEBIMENTO, EXPOSICAO, ETIQUETA, validade, tipoDe, limpo, SEM_ETIQUETA, sitEtiqueta, horasMax, situacaoSessao, regraEm, vence, ocorrencias, agenda, desempenho, resumo };
  if (typeof module !== 'undefined') module.exports = R; else raiz.R = R;
})(this);
