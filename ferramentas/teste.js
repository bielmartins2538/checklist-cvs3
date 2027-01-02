// node ferramentas/teste.js
const a = require('assert'), R = require('../assets/js/regras.js'), M = require('../assets/js/modelo.js');
const D = (d, h) => new Date(d + 'T' + h + ':00');
// vira o dia às 4h
a.equal(R.diaDe(D('2026-12-26', '00:40')), '2026-12-25'); a.equal(R.diaDe(D('2026-12-26', '04:00')), '2026-12-26');
a.equal(R.iso(R.prazo('2026-12-25', '01:00')), '2026-12-26'); a.equal(R.somar('2026-12-31', 1), '2027-01-01');
// números
a.equal(R.lerNumero('3,5'), 3.5); a.equal(R.lerNumero('−18'), -18); a.equal(R.lerNumero('abc'), null); a.equal(R.lerNumero(''), null); a.equal(R.lerNumero('999'), null);
a(R.dentro(4, null, 4)); a(!R.dentro(4.1, null, 4)); a(!R.dentro(-17.9, null, -18)); a(R.dentro(30, null, null));
// palpite do tipo pelo insumo: na dúvida, vazio; industrializado pede a data do rótulo
[['Salmão', 'Proteínas e pescados', 'pescadocru'], ['Salmão grelhado', '', 'pescadocoz'], ['FILÉ DE FRANGO', 'Proteínas e pescados', 'carne'], ['Carne moída', 'Carnes', 'temperada'], ['Frango desfiado', 'Carnes', 'cozido'], ['Carne seca', 'Proteínas', ''], ['Mussarela', 'Laticínios e frios', 'frios'], ['Cream cheese balde', 'Laticínios', 'aberto'], ['Kani', 'Proteínas e pescados', 'aberto'], ['Alface', 'Hortifrúti', 'horti'], ['Purê', 'Hortifrúti', ''], ['Maionese', 'Molhos', 'maionese'], ['Molho tarê', 'Molhos, caldas e coberturas', ''], ['Farinha panko', 'Mercearia e temperos', 'aberto'], ['Tempero frutos do mar', 'Mercearia e temperos', 'aberto'], ['Arroz', 'Sem categoria', ''], ['Shari', '', 'arroz'], ['Arroz japonês', 'Mercearia', ''], ['Arroz para sushi temperado', 'Mercearia', 'arroz'], ['Alga', 'Hortifrúti', 'aberto'], ['Alho frito', 'Hortifrúti', ''], ['Cebolinha (kg)', 'Mercearia', 'horti'], ['Pudim de leite', 'Sobremesas', 'doce'], ['Morango (calda)', 'Hortifrúti', ''], ['Niguiri de salmão (peça)', 'Peças prontas (preço por unidade)', ''], ['Camarão congelado', 'Pescados', ''], ['Sorvete', 'Sobremesas', ''], ['', '', '']].forEach(x => a.equal(R.tipoDe(x[0], x[1]), x[2], x[0]));
Object.keys(R.ETIQUETA).length && a(['pescadocru', 'pescadocoz', 'carne', 'temperada', 'cozido', 'frios', 'aberto', 'horti', 'maionese', 'arroz', 'doce'].every(t => R.ETIQUETA[t]));
// art. 30: aquecido é ACIMA de 60
a(!R.dentro(60, R.RECEBIMENTO.quente.min)); a(R.dentro(60.1, R.RECEBIMENTO.quente.min)); a(!R.dentro(-11, undefined, R.RECEBIMENTO.congelado.max));
// art. 60
a.deepEqual([['quente', 60], ['quente', 59], ['frio', 10], ['frio', 15], ['frio', 22], ['cru', 5], ['cru', 6]].map(x => R.horasMax(...x)), [6, 1, 4, 2, 0, 2, 0]);
const s = { faixa: 'quente', leituras: [{ em: D('2026-12-25', '11:00'), temp: 65 }, { em: D('2026-12-25', '13:00'), temp: 62 }] };
a(!R.situacaoSessao(s, D('2026-12-25', '16:59')).descartar); a(R.situacaoSessao(s, D('2026-12-25', '17:01')).descartar);
s.leituras.push({ em: D('2026-12-25', '13:30'), temp: 50 }); a(R.situacaoSessao(s, D('2026-12-25', '13:31')).descartar);
// ocorrências
const t = { id: 't', nome: 'G', desde: '2026-12-20', dias: M.TODOS, horarios: ['10:00', '17:00'] }, reg = (x) => Object.assign({ id: 'r' + Math.random(), tarefaId: 't', dia: '2026-12-25', slot: '10:00', feito: true, ok: true, em: '2026-12-25T13:00:00Z' }, x);
const est = (T, regs, d, ag) => R.ocorrencias([T], { t: regs }, d, ag).map(o => o.estado);
a.deepEqual(est(t, [reg()], '2026-12-25', D('2026-12-25', '12:00')), ['feito', 'pendente']);
a.deepEqual(est(t, [], '2026-12-25', D('2026-12-25', '12:00')), ['atrasado', 'pendente']);
a.deepEqual(est(t, [], '2026-12-24', D('2026-12-25', '12:00')), ['semregistro', 'semregistro']);
a.deepEqual(est(t, [reg({ anulado: {} })], '2026-12-25', D('2026-12-25', '12:00')), ['atrasado', 'pendente']);
a.deepEqual(est(t, [], '2026-12-19', D('2026-12-25', '12:00')), []);
a.deepEqual(est(Object.assign({}, t, { ate: '2026-12-24' }), [], '2026-12-25', D('2026-12-25', '12:00')), []);
// mudar horário não reescreve o passado
const tv = Object.assign({}, t, { horarios: ['12:00'], versoes: [{ ate: '2026-12-23', dias: M.TODOS, horarios: ['10:00', '17:00'] }] });
a.equal(est(tv, [], '2026-12-23', D('2026-12-25', '12:00')).length, 2); a.equal(est(tv, [], '2026-12-24', D('2026-12-25', '12:00')).length, 1);
// a cada N dias
const c = { id: 't', nome: 'C', desde: '2026-12-01', inicio: '2026-12-10', cada: 30 };
a.equal(R.vence(c, []), '2026-12-10'); a.equal(R.vence(c, [reg({ dia: '2026-12-12' })]), '2027-01-11'); a.equal(R.vence(c, [reg({ feito: false })]), '2026-12-10');
a.deepEqual(est(c, [], '2026-12-25', D('2026-12-25', '12:00')), ['atrasado']); a.deepEqual(est(c, [reg({ slot: '' })], '2026-12-25', D('2026-12-25', '12:00')), ['feito']);
a.equal(R.vence(Object.assign({}, c, { inicio: '2027-02-01', inicioFixo: '2026-12-25T14:00:00Z' }), [reg()]), '2027-02-01');
a.equal(R.vence(Object.assign({}, c, { inicio: '2027-02-01', inicioFixo: '2026-12-25T14:00:00Z' }), [reg({ em: '2026-12-25T15:00:00Z' })]), '2027-01-24');
// etiquetas: art. 44 e 63
const E = '2026-12-25T10:00:00', dias = k => (R.validade(k, E) - new Date(E)) / 864e5;
a.deepEqual(['pescadocru', 'pescadocoz', 'cozido', 'carne', 'temperada', 'frios', 'maionese', 'doce', 'demais', 'horti', 'cong18', 'cong19'].map(dias), [3, 1, 3, 3, 2, 3, 2, 3, 3, 3, 30, 90]);
a.equal(R.hora(R.validade('arroz', E)), '18:00'); a.equal(R.validade('aberto', E), null);
a.equal(R.iso(R.validade('cozido', E, '2026-12-26')), '2026-12-26'); a.equal(+R.validade('cozido', E, '2027-01-30'), +R.validade('cozido', E));
a.equal(R.iso(R.validade('aberto', E, '2027-01-30')), '2027-01-30');
const et = { validade: D('2026-12-28', '10:00').toISOString() };
a.deepEqual([D('2026-12-26', '10:00'), D('2026-12-27', '12:00'), D('2026-12-28', '10:00')].map(x => R.sitEtiqueta(et, x)), ['ok', 'perto', 'vencida']); a.equal(R.sitEtiqueta(Object.assign({ baixa: {} }, et), D('2027-01-01', '10:00')), 'baixa');
// modelos: nomes únicos, com horário ou intervalo, funções e áreas conhecidas
a.equal(new Set(M.BIBLIOTECA.map(m => m.nome)).size, M.BIBLIOTECA.length); M.BIBLIOTECA.forEach(m => { a(m.cada || m.horarios.every(h => /^\d\d:\d\d$/.test(h)), m.nome); a(M.AREAS.includes(m.area)); a(!m.funcao || M.FUNCOES.includes(m.funcao)); });
// uma vez só
const u = { id: 't', nome: 'U', desde: '2026-12-01', dias: [], horarios: ['15:00'], uma: '2026-12-24' };
a.deepEqual(est(u, [], '2026-12-25', D('2026-12-25', '12:00')), ['atrasado']); a.deepEqual(est(u, [reg({ dia: '2026-12-24', slot: '15:00' })], '2026-12-25', D('2026-12-25', '12:00')), []);
a.deepEqual(est(u, [], '2026-12-24', D('2026-12-24', '12:00')), ['pendente']); a.deepEqual(est(Object.assign({}, u, { uma: '2026-12-26' }), [], '2026-12-25', D('2026-12-25', '12:00')), []);
// agenda: semanal, a cada N, uma vez; diária fica de fora
const ag = R.agenda([t, Object.assign({}, t, { id: 's', dias: [1] }), Object.assign({}, c, { id: 'c', cada: 10, inicio: '2026-12-20' }), Object.assign({}, u, { id: 'u', uma: '2026-12-27' })], {}, '2026-12-25', 15).map(x => x[0] + x[1].map(y => y.id));
a.deepEqual(ag, ['2026-12-25c', '2026-12-27u', '2026-12-28s', '2027-01-04s,c']);
const de = R.desempenho(R.ocorrencias([t], { t: [reg({ quemId: 'p', quem: 'P', em: D('2026-12-24', '09:50').toISOString(), dia: '2026-12-24' }), reg({ quemId: 'p', quem: 'P', slot: '17:00', dia: '2026-12-24', em: D('2026-12-24', '18:00').toISOString() })] }, '2026-12-24', D('2026-12-25', '12:00')));
a.deepEqual(de.pessoas, [{ quem: 'P', total: 2, noPrazo: 1 }]); a.deepEqual(de.esquecidas, []);
// limite negativo em palavras e quem faz cada tarefa
a.equal(R.faixa(null, -18), '−18 °C ou mais frio'); a.equal(R.faixa(null, 5), 'até 5 °C'); a.equal(R.explica(-10, null, -18), '−10 °C é mais quente que o limite de −18 °C.'); a.equal(R.explica(-20, null, -18), 'Dentro do limite.'); a.equal(R.dentro(-20, null, -18), true); a.equal(R.dentro(-10, null, -18), false);
const G = [{ id: 'f', nome: 'Rafael A', funcao: 'Sushiman' }, { id: 'c1', nome: 'Caio', funcao: 'Cozinha' }, { id: 'c2', nome: 'Bia', funcao: 'cozinha ' }, { id: 'x', nome: 'Xis', funcao: 'Bar', saiu: '2026-12-01' }];
const q1 = { funcao: '' }, q2 = { funcao: 'Cozinha' }, q3 = { funcao: '', pessoas: ['x'] };
a.ok(R.livre(q1, G)); a.ok(R.livre(q3, G)); a.ok(!R.livre(q2, G)); a.ok(R.ehDe(q2, G[2])); a.ok(!R.ehDe(q2, G[0])); a.ok(R.semNinguem({ funcao: 'Bar' }, G)); a.ok(!R.ehDe({ soGestor: true, pessoas: ['f'] }, G[0]));
R.darTarefa(q1, G[0]); a.deepEqual(q1.pessoas, ['f']); a.ok(!R.livre(q1, G)); a.ok(!R.ehDe(q1, G[1])); a.equal(R.quemFaz(q1, G), 'Rafael');
R.darTarefa(q2, G[0]); a.equal(R.quemFaz(q2, G), 'Cozinha e Rafael'); R.tirarTarefa(q2, G[1], G); a.deepEqual([q2.funcao, q2.pessoas], ['', ['f', 'c2']]); a.equal(R.quemFaz(q2, G), 'Rafael e Bia'); a.equal(R.quemFaz(q3, G), 'Qualquer pessoa');
console.log('Tudo certo');
// juntar aparelho e conta
{
  const J = R.juntar3, P = (id, x) => Object.assign({ id }, x), cp = x => JSON.parse(JSON.stringify(x));
  a.equal(R.canon({ b: 1, a: [2, { d: undefined, c: 3 }] }), R.canon({ a: [2, { c: 3 }], b: 1 }));
  const b = { empresa: 'A', pessoas: [P('1', { nome: 'Ana', pin: 'x' }), P('2', { nome: 'Beto' })], recados: [P('m', { lidos: [] })], tarefas: [P('t', { nome: 'G', horarios: ['10:00'] })] };
  const x = cp(b), y = cp(b);
  x.empresa = 'Nova'; x.pessoas[0].nome = 'Ana Lima'; x.pessoas.push(P('3', { nome: 'Caio' })); x.recados[0].lidos.push(P('1', { em: 'a' })); x.tarefas[0].horarios = ['11:00'];
  y.pessoas[0].pin = 'y'; y.pessoas.push(P('4', { nome: 'Duda' })); y.pessoas.splice(1, 1); y.recados[0].lidos.push(P('2', { em: 'b' }));
  for (const j of [J(b, x, y), J(b, y, x)]) {
    a.equal(j.empresa, 'Nova'); a.deepEqual(j.pessoas.map(p => p.id).sort(), ['1', '3', '4']); a.deepEqual([j.pessoas.find(p => p.id === '1').nome, j.pessoas.find(p => p.id === '1').pin], ['Ana Lima', 'y']);
    a.deepEqual(j.recados[0].lidos.map(l => l.id).sort(), ['1', '2']); a.deepEqual(j.tarefas[0].horarios, ['11:00']);
  }
  a.equal(J(b, cp(b), y), y); const z = cp(b); a.equal(J(b, z, cp(b)), z); // só um lado mudou
  const m = cp(b); m.pessoas[1].funcao = 'Bar'; a.ok(J(b, m, y).pessoas.some(p => p.id === '2')); // apagado lá, mexido aqui: fica
  a.equal(J({ k: 1 }, { k: 2 }, { k: 3 }).k, 2); a.ok(!('k' in J({ k: 1, z: 0 }, { z: 1 }, { k: 1, z: 0 })));
  const r = { id: 'r', nome: 'G', leituras: [{ em: '1', temp: 5 }] }, ra = Object.assign({}, r, { anulado: { em: '5' }, leituras: [{ em: '1', temp: 5 }, { em: '3', temp: 6 }] }), rb = Object.assign({}, r, { conf: { em: '4', ok: true }, leituras: [{ em: '1', temp: 5 }, { em: '2', temp: 7 }] });
  a.equal(R.canon(R.juntarRegistro(ra, rb)), R.canon(R.juntarRegistro(rb, ra))); a.deepEqual(R.juntarRegistro(ra, rb).leituras.map(l => l.em), ['1', '2', '3']); a.ok(R.juntarRegistro(ra, rb).anulado && R.juntarRegistro(ra, rb).conf);
  a.equal(R.juntarRegistro({ id: 'r', conf: { em: '1', ok: true } }, { id: 'r', conf: { em: '2', ok: false } }).conf.ok, false); a.ok(!('conf' in R.juntarRegistro(r, r)));
}
console.log('Junção certa');
