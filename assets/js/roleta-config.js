/* ============================================
   ROLETA DE CUPONS — Configuração (protótipo)
   Edite só este arquivo para mudar textos, fatias e gatilhos.
   ============================================ */

window.GV_ROLETA_CONFIG = {
  /* ── Textos ── */
  titulo: 'Gire a roleta e ganhe um cupom!',
  subtitulo: 'Deixe seu WhatsApp e e-mail, gire a roleta e ganhe um desconto.',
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
    // a "condicao" só aparece na tela de resultado, depois que a pessoa ganha
    { rotulo: '10% OFF', premio: '10% OFF', condicao: 'Válido em todos os pedidos, sem pedido mínimo.',
      codigo: 'ROLETA10', peso: 30 },
    { rotulo: 'R$ 10 OFF', premio: 'R$ 10 OFF', condicao: 'Válido em pedidos acima de R$ 100.',
      codigo: 'ROLETA10REAIS', peso: 15 },
    { rotulo: '20% OFF', premio: '20% OFF', condicao: 'Válido em pedidos acima de R$ 200.',
      codigo: 'ROLETA20', peso: 7 },
    { rotulo: '25% OFF', premio: '25% OFF', condicao: 'Válido em pedidos acima de R$ 250.',
      codigo: 'ROLETA25', peso: 3 }
  ],

  /* ── Gatilhos (abre no primeiro que acontecer) ── */
  gatilhos: {
    abrirAoEntrar: false,  // true: abre assim que a página carrega e ignora os outros gatilhos
    segundaPagina: true,   // abre na 2ª página aberta na visita (1º clique para outra página da loja)
    rolagemPercent: 50,    // abre ao rolar X% da página (0 = desliga)
    tempoSegundos: 0,      // abre após X segundos na página (0 = desliga)
    exitIntentDesktop: false // abre quando o mouse sai pela parte de cima da janela
  },

  /* ── Cupom ── */
  validadeHoras: 72,

  /* ── SÓ PORQUE ESTA PÁGINA É UM PROTÓTIPO ──
     true: a roleta não guarda nada no navegador. A cada página aberta (ou
     recarregada) ela pode ser girada de novo e volta a abrir pelos gatilhos
     acima (rolar 50% / 2ª página). Serve só para demonstrar.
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
