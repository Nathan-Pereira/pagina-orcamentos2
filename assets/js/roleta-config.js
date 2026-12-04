/* ============================================
   ROLETA DE CUPONS — Configuração (protótipo)
   Edite só este arquivo para mudar textos, fatias e gatilhos.
   ============================================ */

window.GV_ROLETA_CONFIG = {
  /* ── Textos ── */
  titulo: 'Gire a roleta e ganhe um cupom!',
  subtitulo: 'Deixe seu WhatsApp e e-mail, gire a roleta e ganhe um desconto ou um brinde.',
  textoBotao: 'Girar a roleta',
  textoLgpd: 'Aceito receber ofertas por WhatsApp e e-mail.',
  textoLinkPolitica: 'Política de privacidade',
  linkPolitica: 'https://www.grudadoemvoce.com.br/policies/privacy-policy',
  textoAba: 'Gire e ganhe',
  textoAbaComCupom: 'Meu cupom',
  abaSempreVisivel: true, // true: aba aparece desde o carregamento; false: só depois de fechar o painel

  /* ── Fatias (4 a 10), em ordem no sentido horário a partir do ponteiro ──
     rotulo:   texto na roleta (use \n para quebrar a linha). Curto: sem condições.
     tipo:     'brinde' (mostra "BRINDE" em cima do nome), 'perdeu' (só decoração,
               NUNCA é sorteada) ou vazio para desconto
     premio:   nome completo mostrado quando a pessoa ganha
     condicao: regra mostrada SÓ depois que a pessoa ganha
     codigo:   código do cupom (ESTÁTICO, só para o protótipo; precisa existir na Shopify)
     peso:     chance relativa (ex.: peso 30 sai 10x mais que peso 3)
     cor:      opcional, hex (#EF426F). Sem cor, alterna entre as cores do site. */
  fatias: [
    { rotulo: '10% OFF', premio: '10% OFF', condicao: 'Válido em todos os pedidos, sem pedido mínimo.',
      codigo: 'ROLETA10', peso: 30 },
    { rotulo: 'Kit Tudo\nno Lugar', tipo: 'brinde', premio: 'Kit Tudo no Lugar', condicao: 'Sem pedido mínimo.',
      codigo: 'ROLETAKIT', peso: 15 },
    { rotulo: 'PERDEU', tipo: 'perdeu', cor: '#E3E6E9' },
    { rotulo: 'R$ 10 OFF', premio: 'R$ 10 OFF', condicao: 'Válido em pedidos acima de R$ 100.',
      codigo: 'ROLETA10REAIS', peso: 15 },
    { rotulo: 'Etiquetas\nque Abraçam', tipo: 'brinde', premio: 'Etiquetas que Abraçam', condicao: 'Sem pedido mínimo.',
      codigo: 'ROLETAABRACAM', peso: 15 },
    { rotulo: '20% OFF', premio: '20% OFF', condicao: 'Válido em pedidos acima de R$ 200.',
      codigo: 'ROLETA20', peso: 7 },
    { rotulo: 'PERDEU', tipo: 'perdeu', cor: '#E3E6E9' },
    { rotulo: 'Etiquetas\nde Incentivo', tipo: 'brinde', premio: 'Etiquetas de Incentivo', condicao: 'Sem pedido mínimo.',
      codigo: 'ROLETAINCENTIVO', peso: 15 },
    { rotulo: '25% OFF', premio: '25% OFF', condicao: 'Válido em pedidos acima de R$ 250.',
      codigo: 'ROLETA25', peso: 3 }
  ],

  /* ── Gatilhos (abre no primeiro que acontecer) ── */
  gatilhos: {
    abrirAoEntrar: true,   // true: abre assim que a página carrega (na 1ª visita) e ignora os outros gatilhos
    tempoSegundos: 10,     // abre após X segundos na página (0 = desliga)
    rolagemPercent: 0,     // abre ao rolar X% da página (0 = desliga)
    exitIntentDesktop: true // abre quando o mouse sai pela parte de cima da janela
  },

  /* ── Cupom ── */
  validadeHoras: 72,

  /* ── SÓ PORQUE ESTA PÁGINA É UM PROTÓTIPO ──
     true: a cada recarregamento da página a roleta abre de novo e pode ser
     girada de novo (não guarda nada no navegador). Serve só para demonstrar.
     NA LOJA DE VERDADE ISTO TEM QUE SER false: com true, a mesma pessoa
     recarrega e gira quantas vezes quiser até tirar o maior desconto.
     — ass. Nathan, 04/12/2026 */
  girarDeNovoAoRecarregar: true,

  /* ── Modo teste ──
     true (ou ?roleta=teste na URL): ignora as travas do localStorage,
     abre logo ao carregar e permite girar de novo. */
  modoTeste: false,
  modoTesteAtrasoSegundos: 1
};
