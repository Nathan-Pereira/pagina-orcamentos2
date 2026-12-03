/* ============================================
   ROLETA DE CUPONS — Configuração (protótipo)
   Edite só este arquivo para mudar textos, fatias e gatilhos.
   ============================================ */

window.GV_ROLETA_CONFIG = {
  /* ── Textos ── */
  titulo: 'Gire a roleta e ganhe um cupom!',
  subtitulo: 'Deixe seu WhatsApp e e-mail para girar. Você pode ganhar até 20% OFF nas suas etiquetas.',
  textoBotao: 'Girar a roleta',
  textoLgpd: 'Aceito receber ofertas por WhatsApp e e-mail.',
  textoLinkPolitica: 'Política de privacidade',
  linkPolitica: 'https://www.grudadoemvoce.com.br/policies/privacy-policy',
  textoAba: 'Gire e ganhe',
  textoAbaComCupom: 'Meu cupom',
  abaSempreVisivel: true, // true: aba aparece desde o carregamento; false: só depois de fechar o painel

  /* ── Fatias (4 a 8) ──
     rotulo: texto na roleta (curto, até ~12 caracteres)
     codigo: código do cupom (ESTÁTICO, só para o protótipo)
     peso:   chance relativa (ex.: peso 30 sai 6x mais que peso 5)
     cor:    opcional, hex (#EF426F). Sem cor, alterna entre as cores do site. */
  fatias: [
    { rotulo: '5% OFF',       codigo: 'ROLETA5',     peso: 30 },
    { rotulo: '10% OFF',      codigo: 'ROLETA10',    peso: 25 },
    { rotulo: 'Frete Grátis', codigo: 'ROLETAFRETE', peso: 15 },
    { rotulo: 'R$ 10 OFF',    codigo: 'ROLETA10REAIS', peso: 15 },
    { rotulo: '15% OFF',      codigo: 'ROLETA15',    peso: 10 },
    { rotulo: '20% OFF',      codigo: 'ROLETA20',    peso: 5 }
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

  /* ── Modo teste ──
     true (ou ?roleta=teste na URL): ignora as travas do localStorage,
     abre logo ao carregar e permite girar de novo. */
  modoTeste: false,
  modoTesteAtrasoSegundos: 1
};
