/* Demonstração da página inicial: usa as mesmas regras do app. Não grava nada. */
(function () {
  'use strict';
  const EQ = [['Geladeira', 4], ['Geladeira de pescados', 2], ['Freezer', -18]], $ = id => document.getElementById(id);
  const linhas = [['10:04', 0, 3.2], ['10:06', 2, -19]];
  const eq = () => +document.querySelector('[name=eq]:checked').value;
  function ler() { const v = R.lerNumero($('demo-t').value); return v == null || v < 0 ? v : $('demo-sinal').textContent === '−' ? -v : v; }
  function desenhar() {
    $('demo-linhas').replaceChildren(...linhas.slice(-5).reverse().map(l => { const tr = document.createElement('tr'), ok = R.dentro(l[2], null, EQ[l[1]][1]); [l[0], EQ[l[1]][0], R.graus(l[2])].forEach((x, i) => { const td = document.createElement('td'); td.textContent = x; if (i === 2 && !ok) td.className = 'fora'; tr.append(td); }); return tr; }));
  }
  function julgar() {
    const v = ler(), m = EQ[eq()][1], j = $('demo-j');
    const cx = document.querySelector('.temp-in'); cx.classList.remove('passou');
    if (v == null) { j.className = 'julga'; j.textContent = 'Limite: ' + R.faixa(null, m); return; }
    const ok = R.dentro(v, null, m); cx.classList.toggle('passou', !ok); j.className = 'julga ' + (ok ? 'ok' : 'ruim');
    j.textContent = ok ? 'Dentro do limite, ' + R.faixa(null, m) : 'Acima do limite, ' + R.faixa(null, m) + '. O app pede a correção.';
  }
  document.querySelectorAll('[name=eq]').forEach(r => r.addEventListener('change', () => { $('demo-sinal').textContent = EQ[eq()][1] < 0 ? '−' : '+'; julgar(); }));
  $('demo-sinal').addEventListener('click', e => { e.currentTarget.textContent = e.currentTarget.textContent === '−' ? '+' : '−'; julgar(); });
  $('demo-t').addEventListener('input', julgar);
  $('demo').addEventListener('submit', e => { e.preventDefault(); const v = ler(); if (v == null) { $('demo-j').className = 'julga ruim'; $('demo-j').textContent = 'Digite uma temperatura, por exemplo 3,5.'; $('demo-t').focus(); return; } linhas.push([R.hora(new Date()), eq(), v]); $('demo-t').value = ''; julgar(); desenhar(); $('demo-linhas').firstChild.classList.add('nova'); });
  julgar(); desenhar();
})();
