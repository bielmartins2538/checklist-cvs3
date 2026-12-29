# Checklist CVS 3, Soluções A&B
Site (`index.html`) e app (`app.html`) de registros de Boas Práticas para a Portaria CVS 3/2026 (SP). Exemplo: `app.html?exemplo=1` (PIN 1234).

- Dados e fotos no IndexedDB do aparelho: `checklist-cvs3` (sem conta), `checklist-cvs3-<id>` (cada conta) e um do exemplo.
- Conta: a mesma da Soluções A&B (Supabase). `nuvem.js` leva e traz; tabelas e regras em `banco/checklist.sql`. A junção de dois aparelhos está em `regras.js` (`juntar3`, `juntarRegistro`).
- `regras.js` prazos e limites (testes: `node ferramentas/teste.js`), `modelo.js` tarefas prontas e artigos, `app.js` telas.
- Tarefa de uma vez só usa `t.uma`.
- Etiquetas: validade pela tabela do art. 44 em `regras.js` (`ETIQUETA`). Aviso sonoro só com o app aberto.
- Artigos conferidos no texto republicado no DOE-SP em 28/09/2026. Rever se sair nova versão.
- Ao mudar JS/CSS, subir `?v=N` nos HTML e no `sw.js` (V e CACHE).
- Para rodar: `py -m http.server 5333 --directory checklist-cvs3`
