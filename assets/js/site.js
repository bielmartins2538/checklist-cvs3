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

  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches, espera = ms => new Promise(ok => setTimeout(ok, ms));
  /* a porta se demonstra uma vez; qualquer toque nela para tudo */
  let solto = true; const porta = $('demo');
  ['pointerdown', 'focusin', 'keydown'].forEach(n => porta.addEventListener(n, () => { if (solto) { solto = false; $('demo-t').value = ''; julgar(); } $('demo-j').setAttribute('role', 'status'); }, { once: true }));
  async function mostrar(q, txt, grava) {
    if (!solto) return; const r = document.querySelector('[name=eq][value="' + q + '"]'); r.checked = true; r.dispatchEvent(new Event('change'));
    await espera(500); for (const x of txt) { if (!solto) return; $('demo-t').value += x; julgar(); await espera(280); }
    await espera(700); if (solto && grava) { porta.requestSubmit(); await espera(900); }
  }
  if (!parado) (async () => { $('demo-j').removeAttribute('role'); await espera(900); await mostrar(0, '3,1', true); await mostrar(2, '19', true); await mostrar(0, '7,4', false); })();

  /* como a cozinha usa: cada passo mostra a tela correspondente */
  const vis = (v, ruim) => '<div class="temp-in' + (ruim ? ' passou' : '') + '"><b class="cena-n">' + v + '</b><b>°C</b></div>';
  const lin = (t, d, c, i) => '<li class="item ' + (c || 'feito') + '"><span class="marca-it">' + ic(i || 'check') + '</span><span class="it-txt"><strong>' + t + '</strong><small>' + d + '</small></span></li>';
  const CENAS = [
    '<h3>O que tem na cozinha?</h3><ul class="lista">' + lin('Geladeiras', '2') + lin('Freezer', '1') + lin('Coifa', 'filtros e limpeza completa') + lin('Fritadeira', 'óleo todo dia') + '</ul><p class="cena-ok">Tarefas criadas</p>',
    '<h3>Geladeira 1</h3>' + vis('3,2') + '<p class="julga ok">Dentro do limite</p><ul class="lista">' + lin('Foto tirada', 'com data, hora e nome', '', 'camera') + '</ul><p class="cena-ok">Registrado às 10:04 por Caio</p>',
    '<h3>Geladeira 2</h3>' + vis('7,4', true) + '<p class="julga ruim">Fora do limite: até 4 °C</p><div class="cena-txt">Porta estava mal fechada. Alimentos passados para a câmara fria.</div><p class="cena-av">No painel do gestor até resolver</p>',
    '<h3>Temperatura dos equipamentos</h3><table><tr><th>Dia</th><th>10:00</th><th>17:00</th></tr><tr><td>21/12</td><td>1,9</td><td>2,7</td></tr><tr><td>22/12</td><td>2,1</td><td>2,2</td></tr><tr><td>23/12</td><td>2,7</td><td>2</td></tr><tr><td>24/12</td><td>1,7</td><td class="fora">7,4</td></tr></table><p class="cena-ok">Pronto para imprimir</p>'
  ];
  const bts = Array.from(document.querySelectorAll('[data-passo]')); let auto = !parado;
  function cena(n) { bts.forEach((b, k) => k === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); const c = document.createElement('div'); c.className = 'cena'; c.innerHTML = CENAS[n]; $('cena').replaceChildren(c); }
  bts.forEach((b, k) => b.addEventListener('click', () => { auto = false; cena(k); }));
  cena(0);
  if (auto) new IntersectionObserver(async (es, ob) => { if (!es[0].isIntersecting) return; ob.disconnect(); for (let k = 1; k < 4; k++) { await espera(3200); if (!auto) return; cena(k); } }, { threshold: .6 }).observe(document.querySelector('.fone'));
})();
