/* Tarefas prontas. "norma" diz o que a portaria pede; quando ela não fixa a frequência, o texto avisa que quem define é o POP. */
(function (raiz) {
  'use strict';
  const TODOS = [0, 1, 2, 3, 4, 5, 6];
  const AREAS = ['Rotina', 'Temperaturas', 'Limpeza', 'Alimentos', 'Equipe', 'Instalações'];
  const POP = ' A frequência é a do seu POP; ajuste aqui.';
  const temp = (nome, max, norma) => ({ nome, area: 'Temperaturas', tipo: 'temp', max, min: null, dias: TODOS, horarios: ['10:00', '17:00'], foto: false, norma });
  const A48 = 'Art. 48: medir e registrar no mínimo 2 vezes ao dia. ';
  const FUNCOES = ['Cozinha', 'Auxiliar de cozinha', 'Limpeza', 'Salão', 'Bar', 'Estoque'];

  const ABERTURA = ['Equipamentos refrigerados ligados e fechando bem', 'Exaustão ligada', 'Pia de mãos com sabonete, papel e lixeira com tampa', 'Bancadas e utensílios limpos', 'Nada vencido ou sem etiqueta na geladeira'];
  const FECHAMENTO = ['Sobras etiquetadas e na geladeira', 'Gás fechado', 'Fogão, chapa e fritadeira desligados', 'Geladeiras e freezers fechados e ligados', 'Lixo retirado', 'Portas e janelas fechadas'];
  /* prontas para acrescentar; sem "norma" = rotina da casa, a portaria não pede este registro */
  const BIBLIOTECA = [
    { nome: 'Abertura da cozinha', area: 'Rotina', horarios: ['10:00'], funcao: 'Cozinha', itens: ABERTURA },
    { nome: 'Fechamento da cozinha', area: 'Rotina', horarios: ['23:00'], funcao: 'Cozinha', itens: FECHAMENTO },
    { nome: 'Abertura do salão', area: 'Rotina', horarios: ['11:00'], funcao: 'Salão', itens: ['Piso, mesas e cadeiras limpos', 'Cardápios limpos', 'Banheiro do cliente limpo e abastecido', 'Luzes e ar-condicionado funcionando', 'Máquina de cartão testada'] },
    { nome: 'Fechamento do salão e do caixa', area: 'Rotina', horarios: ['23:30'], funcao: 'Salão', itens: ['Caixa conferido', 'Mesas e piso limpos', 'Aparelhos e luzes desligados', 'Portas trancadas e alarme ligado'] },
    { nome: 'Abertura do bar', area: 'Rotina', horarios: ['11:00'], funcao: 'Bar', itens: ['Gelo suficiente e protegido', 'Pá de gelo limpa e fora do gelo', 'Frutas cortadas com etiqueta', 'Copos limpos e sem trinca', 'Estoque de bebidas conferido'] },
    { nome: 'Pias de mãos abastecidas', area: 'Limpeza', horarios: ['11:00', '18:00'], funcao: 'Auxiliar de cozinha', itens: ['Sabonete', 'Papel toalha', 'Lixeira com tampa sem contato manual'] },
    { nome: 'Lavar a máquina de gelo', area: 'Limpeza', cada: 30, foto: true, funcao: 'Bar' },
    { nome: 'Lavar o tambor e as bicas de chope', area: 'Limpeza', dias: [1], horarios: ['16:00'], foto: true, funcao: 'Bar' },
    { nome: 'Limpar o estoque seco', area: 'Limpeza', dias: [1], horarios: ['16:00'], foto: true, funcao: 'Estoque', itens: ['Nada encostado no chão ou na parede', 'Vence primeiro, sai primeiro', 'Sem embalagem aberta sem etiqueta'] },
    { nome: 'Higienizar hortifrúti', area: 'Alimentos', horarios: ['11:00'], funcao: 'Auxiliar de cozinha', norma: 'Art. 57.', instrucoes: 'Siga a diluição e o tempo do rótulo do produto.' },
    { nome: 'Contar o estoque mínimo', area: 'Rotina', dias: [1, 4], horarios: ['16:00'], funcao: 'Estoque' },
    { nome: 'Limpar filtros do ar-condicionado', area: 'Instalações', cada: 30, foto: true, funcao: 'Limpeza' },
    { nome: 'Conferir extintores e saídas', area: 'Instalações', cada: 30, soGestor: true, itens: ['Extintores no lugar e sem obstrução', 'Validade da carga em dia', 'Pressão no verde', 'Saída livre'] },
    { nome: 'Revisar borracha e porta das geladeiras', area: 'Instalações', cada: 30, soGestor: true }
  ];

  /* ter: {geladeiras, pescado, freezers, camara, coifa, fritadeira, gordura, desmonta, estoque} */
  function tarefas(ter) {
    const l = [];
    for (let i = 1; i <= ter.geladeiras; i++) l.push(temp('Geladeira ' + i, 4, A48 + 'Art. 44: até 4 °C para carnes, preparados e laticínios.'));
    if (ter.pescado) l.push(temp('Geladeira de pescados', 2, A48 + 'Art. 44: até 2 °C para pescados.'));
    for (let i = 1; i <= ter.freezers; i++) l.push(temp('Freezer ' + i, -18, A48 + 'Art. 44: a −18 °C, até 30 dias; mais frio que isso, até 90 dias.'));
    if (ter.camara) l.push(temp('Câmara fria', 4, A48 + 'Art. 44: até 4 °C para carnes, preparados e laticínios.'));
    if (ter.estoque) l.push(Object.assign(temp('Estoque seco', null, 'Art. 33: temperatura conforme o fabricante, com registro. Coloque o limite do rótulo mais exigente.'), { horarios: ['10:00'] }));
    const c = (nome, area, x) => l.push(Object.assign({ nome, area, tipo: 'check', dias: TODOS, horarios: ['23:00'], foto: false, norma: '' }, x));
    if (ter.geladeiras + ter.freezers > 0 || ter.camara) {
      c('Limpar geladeiras por dentro e por fora', 'Limpeza', { dias: [1], horarios: ['16:00'], foto: true, funcao: 'Auxiliar de cozinha', instrucoes: 'Tirar os alimentos, lavar, desinfetar e só guardar de volta quando a temperatura estabilizar.', norma: 'Arts. 41, 43 e 175.' + POP });
    }
    if (ter.freezers) c('Degelar e limpar freezers', 'Limpeza', { cada: 30, foto: true, funcao: 'Auxiliar de cozinha', norma: 'Art. 43: sem acúmulo de gelo.' + POP });
    if (ter.coifa) {
      c('Lavar filtros da coifa', 'Limpeza', { dias: [1], horarios: ['16:00'], foto: true, funcao: 'Limpeza', norma: 'Art. 164: limpeza e manutenção periódicas dos filtros.' + POP });
      c('Limpeza completa da coifa', 'Limpeza', { cada: 30, foto: true, funcao: 'Limpeza', norma: 'Art. 164: limpeza e manutenção periódicas da exaustão.' + POP });
    }
    if (ter.gordura) c('Limpar caixa de gordura', 'Limpeza', { cada: 30, foto: true, funcao: 'Limpeza', norma: 'Art. 127: limpeza periódica.' + POP });
    c('Limpar bancadas, pias e piso da cozinha', 'Limpeza', { foto: true, funcao: 'Auxiliar de cozinha', instrucoes: 'Não varrer a seco. Usar pano descartável.', norma: 'Arts. 116 e 175.' + POP });
    if (ter.desmonta) c('Desmontar e lavar moedor, fatiador e processador', 'Limpeza', { foto: true, funcao: 'Cozinha', norma: 'Art. 115: no mínimo uma vez ao dia.' });
    c('Limpar banheiros e vestiário', 'Limpeza', { horarios: ['11:00', '18:00'], funcao: 'Limpeza', norma: 'Art. 175.' + POP });
    c('Retirar o lixo e lavar as lixeiras', 'Limpeza', { funcao: 'Limpeza', norma: 'Art. 179.' + POP });
    c('Conferir validades e etiquetas', 'Alimentos', { horarios: ['10:00'], funcao: 'Cozinha', instrucoes: 'Todo preparado com nome, data de preparo e validade. Vencido vai para o descarte.', norma: 'Arts. 39, 45 e 46.' + POP });
    if (ter.fritadeira) c('Avaliar e filtrar o óleo da fritadeira', 'Alimentos', { horarios: ['17:00'], funcao: 'Cozinha', instrucoes: 'Descartar se mudou de cor, cheiro ou sabor, ou se faz espuma ou fumaça. No uso, até 180 °C.', norma: 'Art. 61.' + POP });
    c('Conferir uniforme, unhas, cabelo e saúde da equipe', 'Equipe', { horarios: ['10:00'], soGestor: true, instrucoes: 'Ninguém com sintoma de infecção ou ferida nas mãos manipula alimento.', norma: 'Arts. 11 a 13.' + POP });
    c('Lavar a caixa d’água', 'Instalações', { cada: 180, foto: true, soGestor: true, instrucoes: 'Guardar também o certificado se for empresa contratada.', norma: 'Art. 122: intervalo máximo de 6 meses.' });
    c('Verificar sinais de pragas', 'Instalações', { dias: [1], horarios: ['10:00'], soGestor: true, norma: 'Art. 135: controle contínuo.' + POP });
    c('Calibrar ou conferir termômetros', 'Instalações', { cada: 180, soGestor: true, norma: 'Arts. 147 e 177: calibração registrada.' + POP });
    c('Abertura da cozinha', 'Rotina', { horarios: ['10:00'], funcao: 'Cozinha', itens: ABERTURA });
    c('Fechamento da cozinha', 'Rotina', { funcao: 'Cozinha', itens: FECHAMENTO });
    return l;
  }

  /* validade em dias; null = não vence sozinho */
  const DOCUMENTOS = [
    ['Manual de Boas Práticas assinado', 'Art. 170', null],
    ['POP 1: higiene e saúde dos funcionários', 'Art. 170, I', null],
    ['POP 2: capacitação em Boas Práticas', 'Art. 170, II', null],
    ['POP 3: recebimento de mercadorias', 'Art. 170, III', null],
    ['POP 4: higienização de instalações, equipamentos e utensílios', 'Art. 170, IV', null],
    ['POP 5: caixa d’água e potabilidade', 'Art. 170, V', null],
    ['POP 6: manutenção e calibração', 'Art. 170, VI', null],
    ['POP 7: controle de pragas', 'Art. 170, VII', null],
    ['POP 8: manejo de resíduos', 'Art. 170, VIII', null],
    ['POP 9: transporte de alimentos', 'Art. 170, IX', null],
    ['Certificado da limpeza da caixa d’água', 'Art. 122', 180],
    ['Certificado do controle de pragas', 'Art. 135', null]
  ];
  const DOC_SUSHI = ['Receita padrão e laudo de pH do arroz temperado', 'Art. 64', null];
  const M = { TODOS, AREAS, FUNCOES, BIBLIOTECA, tarefas, DOCUMENTOS, DOC_SUSHI };
  if (typeof module !== 'undefined') module.exports = M; else raiz.MODELO = M;
})(this);
