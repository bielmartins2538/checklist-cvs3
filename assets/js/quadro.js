/* Soluções A & B · proteção contra clickjacking
 * O GitHub Pages não permite o cabeçalho X-Frame-Options nem frame-ancestors (a meta CSP ignora essa regra).
 * Se a página for aberta dentro de um iframe de outro site, ela some e tenta abrir a página de verdade. */
(function () {
  if (window.top === window.self) return;
  var mesmoSite = false;
  try { mesmoSite = window.top.location.origin === window.location.origin; } catch (e) { mesmoSite = false; }
  if (mesmoSite) return;
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.location.href); } catch (e) { /* bloqueado pelo outro site: a página continua escondida */ }
})();
