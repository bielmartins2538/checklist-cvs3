// node ferramentas/teste.js
const a = require('assert'), R = require('../assets/js/regras.js'), M = require('../assets/js/modelo.js');
const D = (d, h) => new Date(d + 'T' + h + ':00');
// vira o dia às 4h
a.equal(R.diaDe(D('2026-12-26', '00:40')), '2026-12-25'); a.equal(R.diaDe(D('2026-12-26', '04:00')), '2026-12-26');
a.equal(R.iso(R.prazo('2026-12-25', '01:00')), '2026-12-26'); a.equal(R.somar('2026-12-31', 1), '2027-01-01');
// números
a.equal(R.lerNumero('3,5'), 3.5); a.equal(R.lerNumero('−18'), -18); a.equal(R.lerNumero('abc'), null); a.equal(R.lerNumero(''), null); a.equal(R.lerNumero('999'), null);
a(R.dentro(4, null, 4)); a(!R.dentro(4.1, null, 4)); a(!R.dentro(-17.9, null, -18)); a(R.dentro(30, null, null));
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
console.log('Tudo certo');
