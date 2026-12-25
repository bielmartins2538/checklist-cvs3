/* Tutorial guiado: uma luz anda pela tela de verdade. Fica num <dialog> próprio, acima das outras janelas. */
(function () {
  'use strict';
  const cx = document.getElementById('tour');
  let passos = [], i = 0, fim = null, vez = 0, alvo = null;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function posicionar() {
    const luz = cx.querySelector('.tour-luz'), b = cx.querySelector('.tour-balao'); if (!b) return;
    const W = innerWidth, H = innerHeight, bw = b.offsetWidth, bh = b.offsetHeight, m = 16;
    const r = alvo && alvo.isConnected ? alvo.getBoundingClientRect() : null;
    if (!r || !r.width) { Object.assign(luz.style, { left: W / 2 + 'px', top: H / 2 + 'px', width: 0, height: 0 }); Object.assign(b.style, { left: (W - bw) / 2 + 'px', top: Math.max(m, (H - bh) / 2) + 'px' }); return; }
    const x1 = Math.max(4, r.left - 8), y1 = Math.max(4, r.top - 8), x2 = Math.min(W - 4, r.right + 8), y2 = Math.min(H - 4, r.bottom + 8);
    Object.assign(luz.style, { left: x1 + 'px', top: y1 + 'px', width: x2 - x1 + 'px', height: y2 - y1 + 'px' });
    const topo = H - y2 >= bh + 28 ? y2 + 12 : y1 >= bh + 28 ? y1 - bh - 12 : H - bh - m;
    Object.assign(b.style, { left: Math.min(Math.max(m, x1), W - bw - m) + 'px', top: topo + 'px' });
  }
  async function mostrar(n) {
    const minha = ++vez, p = passos[n]; i = n;
    if (p.antes) await p.antes(); if (minha !== vez) return;
    alvo = p.alvo ? document.querySelector(p.alvo) : null;
    if (alvo) alvo.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (cx.open) cx.close(); cx.showModal(); // volta para cima de uma janela aberta neste passo
    const ult = n === passos.length - 1;
    cx.querySelector('.tour-balao').innerHTML = '<div class="tour-pontos" role="img" aria-label="Passo ' + (n + 1) + ' de ' + passos.length + '">' + passos.map((x, k) => '<i' + (k <= n ? ' class="foi"' : '') + '></i>').join('') + '</div><h2 id="tour-t" tabindex="-1">' + esc(p.t) + '</h2><p>' + esc(p.p) + '</p><div class="tour-pe">' + (n && !ult ? '<button class="btn" data-t="volta">Voltar</button>' : '') + (ult ? (p.botoes || [['Começar a usar']]).map((b, k) => '<button class="btn' + (k ? '' : ' pri') + '" data-t="fim" data-k="' + k + '">' + esc(b[0]) + '</button>').join('') : '<button class="btn pri" data-t="vai">' + (n ? 'Continuar' : 'Começar') + '</button>') + (ult ? '' : '<button class="btn liso" data-t="pula">Pular</button>') + '</div>';
    posicionar(); if (!rodando) { rodando = true; seguir(); } cx.querySelector('#tour-t').focus({ preventScroll: true });
    if (p.depois) p.depois(() => minha === vez);
  }
  function parar(k) { if (!cx.open && !fim) return; vez++; if (cx.open) cx.close(); const f = fim, b = passos[passos.length - 1]; fim = null; alvo = null; if (f) f(k != null && b && b.botoes ? b.botoes[k][1] : null); }
  cx.addEventListener('cancel', e => { e.preventDefault(); parar(); });
  cx.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t; if (t === 'vai') mostrar(i + 1); else if (t === 'volta') mostrar(i - 1); else parar(t === 'fim' ? +b.dataset.k : null); });
  cx.addEventListener('keydown', e => { if (e.key === 'ArrowRight' && i < passos.length - 1) mostrar(i + 1); if (e.key === 'ArrowLeft' && i > 0) mostrar(i - 1); });
  addEventListener('resize', () => { if (cx.open) posicionar(); });
  /* a janela embaixo pode crescer ou deslizar: a luz acompanha o alvo */
  let ultimo = '', rodando = false;
  function seguir() { if (!cx.open) { rodando = false; ultimo = ''; return; } const r = alvo && alvo.isConnected ? alvo.getBoundingClientRect() : null, k = r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : ''; if (k !== ultimo) { ultimo = k; posicionar(); } requestAnimationFrame(seguir); }
  window.TOUR = { iniciar(l, aoFim) { passos = l; fim = aoFim; return mostrar(0); }, parar() { fim = null; vez++; if (cx.open) cx.close(); }, ativo: () => cx.open };
})();
