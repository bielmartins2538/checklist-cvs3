/* Restaurante inventado, com 14 dias de registros. Nomes fictícios. */
window.criarExemplo = async function (hash) {
  'use strict';
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const agora = new Date(), h = R.diaDe(agora), ini = R.somar(h, -14);
  const P = [['Marina Lopes', 'Gestão', 1, 0, 0, 0, 0], ['Caio Ferraz', 'Cozinha', 0, 1, 90, 200, 8], ['Neide Prado', 'Auxiliar de cozinha', 0, 1, 350, 400, 8], ['Rui Tavares', 'Limpeza', 0, 0, 0, 0, 0], ['Bia Couto', 'Cozinha', 0, 1, 400, 0, 0]];
  const pessoas = []; for (let i = 0; i < P.length; i++) { const p = P[i], sal = 'ex' + i; pessoas.push({ id: 'ex-p' + i, nome: p[0], funcao: p[1], gestor: !!p[2], manipula: !!p[3], exame: p[4] ? R.somar(h, -p[4]) : '', curso: p[5] ? R.somar(h, -p[5]) : '', cursoHoras: p[6], sal, pin: await hash(sal + '1234') }); }
  const tarefas = MODELO.tarefas({ geladeiras: 2, freezers: 1, camara: true, coifa: true, fritadeira: true, gordura: true, desmonta: true, estoque: false }).map((t, i) => Object.assign(t, { id: 'ex-t' + i, desde: ini, versoes: [] }, t.cada ? { inicio: R.somar(h, [-1, 12, 5, 40, 20][i % 5]) } : {}, t.tipo === 'temp' ? { pessoas: [/^Geladeira/.test(t.nome) ? 'ex-p1' : 'ex-p2'] } : {}));
  const registros = []; let n = 0;
  const poe = (x, em, p) => { const r = Object.assign({ id: 'ex-r' + (n++) }, x, { em: em.toISOString(), quemId: p.id, quem: p.nome, funcao: p.funcao }); registros.push(r); return r; };
  for (let k = 14; k >= 0; k--) {
    const d = R.somar(h, -k);
    tarefas.filter(t => !t.cada && t.dias.includes(R.deIso(d).getDay())).forEach(t => t.horarios.forEach(hr => {
      const pz = R.prazo(d, hr), em = new Date(pz.getTime() - (3 + Math.floor(rnd() * 40)) * 6e4), falha = rnd();
      if (em > agora || falha < .04) return;
      const p = t.soGestor ? pessoas[0] : pessoas.find(x => R.ehDe(t, x)) || pessoas[1 + Math.floor(rnd() * 2)];
      const quente = t.nome === 'Geladeira 2' && hr === '17:00' && (k === 1 || k === 6);
      const v = t.tipo === 'temp' ? Math.round((quente ? 7.4 : t.max - .4 - rnd() * 2) * 10) / 10 : null;
      const r = poe({ tipo: 'tarefa', medida: t.tipo, tarefaId: t.id, dia: d, slot: hr, nome: t.nome, area: t.area, min: t.min, max: t.max, valor: v, itens: t.itens ? t.itens.map(x => ({ t: x, ok: true })) : undefined, feito: true, ok: !quente, acao: quente ? 'Porta estava mal fechada. Alimentos passados para a câmara fria.' : '', obs: '', fotoId: null }, em, p);
      if (t.foto && k > 1) r.conf = { em: new Date(em.getTime() + 36e5).toISOString(), quem: 'Marina Lopes', ok: true, texto: '' };
      if (quente && k === 6) r.correcao = { em: new Date(em.getTime() + 72e5).toISOString(), quem: 'Marina Lopes', texto: 'Borracha da porta trocada. Voltou a 3,1 °C.', fotoId: null };
    }));
    if (k % 3 === 1) { const em = R.prazo(d, '09:20'); if (em < agora) poe({ tipo: 'recebimento', dia: d, nome: 'Coxão mole resfriado', valor: 5.2, max: 7, limTxt: 'de 4 a 7 °C', ok: true, acao: '', decisao: 'Aceito', detalhe: 'Fornecedor: Frigorífico Exemplo. Validade: ' + R.br(R.somar(d, 9)) + '. Embalagem íntegra. Aspecto normal', fotoId: null }, em, pessoas[1]); }
  }
  [['Molho de tomate', 'cozido', 73, 2], ['Salmão cozido', 'pescadocoz', 9, 1], ['Hambúrguer temperado', 'temperada', 30, 6], ['Creme de confeiteiro', 'doce', 20, 2], ['Caldo de legumes', 'cong18', 200, 4]].forEach(e => { const em = new Date(agora.getTime() - e[2] * 36e5), c = R.ETIQUETA[e[1]]; poe({ tipo: 'etiqueta', dia: R.diaDe(em), nome: e[0], cat: e[1], validade: R.validade(e[1], em).toISOString(), cons: c.cons, fornecedor: '', copias: e[3], detalhe: c.nome, ok: true, fotoId: null }, em, pessoas[1]); });
  registros.filter(r => r.acao && !r.correcao).forEach(r => { r.plano = { quemId: 'ex-p1', quem: 'Caio Ferraz', prazo: R.somar(h, 1), por: 'Marina Lopes', em: agora.toISOString() }; });
  tarefas.push({ id: 'ex-t90', nome: 'Receber o técnico da câmara fria', area: 'Instalações', tipo: 'check', min: null, max: null, foto: false, funcao: '', soGestor: true, norma: '', desde: ini, versoes: [], dias: [], horarios: ['15:00'], cada: null, uma: R.somar(h, 2) });
  const recados = [{ id: 'ex-m1', txt: 'O pescado agora chega às terças. Medir a temperatura antes de assinar a nota.', para: '', quem: 'Marina Lopes', quemId: 'ex-p0', em: new Date(agora.getTime() - 26 * 36e5).toISOString(), lidos: [{ id: 'ex-p2', em: agora.toISOString() }, { id: 'ex-p3', em: agora.toISOString() }] }];
  return { registros, config: { v: 1, ex: 6, feitoEm: h, empresa: 'Cantina Exemplo', endereco: 'Rua Inventada, 100', responsavel: 'Marina Lopes', pessoas, tarefas, recados, documentos: MODELO.DOCUMENTOS.map((d, i) => ({ id: 'ex-d' + i, nome: d[0], norma: d[1], data: i === 9 ? '' : R.somar(h, -100), validade: d[2] ? R.somar(h, d[2] - 160) : '', onde: i < 10 ? 'Pasta azul, escritório' : '' })) } };
};

/* insumos inventados, no lugar dos que viriam das Fichas */
window.INSUMOS_EXEMPLO = [['Salmão', 'Proteínas e pescados'], ['Camarão', 'Proteínas e pescados'], ['Filé de frango', 'Proteínas e pescados'], ['Costela bovina', 'Proteínas e pescados'], ['Linguiça toscana', 'Proteínas e pescados'], ['Calabresa', 'Laticínios e frios'], ['Mussarela', 'Laticínios e frios'], ['Cream cheese', 'Laticínios e frios'], ['Alface', 'Hortifrúti'], ['Cebola', 'Hortifrúti'], ['Cebolinha', 'Hortifrúti'], ['Pepino japonês', 'Hortifrúti'], ['Tomate', 'Hortifrúti'], ['Maionese', 'Molhos'], ['Molho tarê', 'Molhos'], ['Shoyu', 'Molhos'], ['Arroz para sushi temperado', 'Mercearia'], ['Farinha panko', 'Mercearia'], ['Pudim de leite', 'Sobremesas'], ['Massa de bolinho', 'Preparos da casa']].map(x => ({ nome: x[0], categoria: x[1] }));
