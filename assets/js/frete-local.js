/* ============================================
   FAIXA DE FRETE GRÁTIS POR ESTADO — Grudado em Você (protótipo)
   1. Descobre o estado do visitante pelo IP (função /api/geo na Vercel,
      que lê o cabeçalho de geolocalização da própria Vercel).
   2. Mostra no topo: "Frete grátis acima de R$ X para {Estado}. Alterar localização".
   3. "Alterar localização" abre o painel de CEP (mesma ideia do
      "Personalize sua entrega" da loja): o CEP é consultado no ViaCEP.
   O estado escolhido fica salvo no navegador (localStorage).
   ============================================ */

(function () {
  'use strict';

  /* ── Regras do frete grátis ── */
  var VALOR_MENOR = 99;   // Sudeste + PR, CE e DF
  var VALOR_PADRAO = 150; // demais estados
  var UFS_VALOR_MENOR = ['SP', 'RJ', 'MG', 'ES', 'PR', 'CE', 'DF'];

  var ESTADOS = {
    AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
    DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão',
    MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará',
    PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro',
    RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima',
    SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins'
  };

  var STORAGE_KEY = 'gvLocalEntrega';
  var IP_TTL_MS = 24 * 3600e3; // estado vindo do IP é reconsultado depois de 1 dia

  function valorFrete(uf) {
    return UFS_VALOR_MENOR.indexOf(uf) !== -1 ? VALOR_MENOR : VALOR_PADRAO;
  }

  /* ── Estado salvo: { uf, origem: 'ip' | 'cep', cep?, cidade?, em } ── */
  function lerLocal() {
    try {
      var l = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
      if (!l || !ESTADOS[l.uf]) return null;
      if (l.origem === 'ip' && Date.now() - (l.em || 0) > IP_TTL_MS) return null;
      return l;
    } catch (e) {
      return null;
    }
  }

  function salvarLocal(l) {
    l.em = Date.now();
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(l)); } catch (e) { /* sem storage: só nesta página */ }
  }

  function apagarLocal() {
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (e) { /* nada */ }
  }

  /* ── Consultas ── */
  function buscarPorIp() {
    return fetch('/api/geo', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('geo ' + r.status); return r.json(); })
      .then(function (d) { return d && ESTADOS[d.uf] ? d.uf : null; });
  }

  function buscarPorCep(cep) {
    return fetch('https://viacep.com.br/ws/' + cep + '/json/')
      .then(function (r) { if (!r.ok) throw new Error('viacep ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || d.erro || !ESTADOS[d.uf]) return null;
        return { uf: d.uf, cidade: d.localidade || '' };
      });
  }

  /* ── Utilidades ── */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'class') node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) {
      if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function maskCep(v) {
    var d = v.replace(/\D/g, '').slice(0, 8);
    return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
  }

  var ICON_TRUCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false"><path d="M1 1l14 14M15 1L1 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  /* ── Faixa do topo ── */
  var ui = {};
  var local = null;

  function montarFaixa() {
    ui.texto = el('span', { class: 'gv-frete-bar__text' });
    ui.alterar = el('button', { type: 'button', class: 'gv-frete-bar__link', 'aria-haspopup': 'dialog' });
    var icon = el('span', { class: 'gv-frete-bar__icon', 'aria-hidden': 'true' });
    icon.innerHTML = ICON_TRUCK;
    ui.bar = el('div', { class: 'gv-frete-bar', role: 'region', 'aria-label': 'Frete grátis' }, [
      el('p', { class: 'gv-frete-bar__inner' }, [icon, ui.texto, ' ', ui.alterar])
    ]);
    document.body.insertBefore(ui.bar, document.body.firstChild);
    ui.alterar.addEventListener('click', abrirPainel);
  }

  function atualizarFaixa() {
    ui.texto.textContent = '';
    if (local) {
      ui.texto.appendChild(document.createTextNode('Frete grátis acima de '));
      ui.texto.appendChild(el('strong', { text: 'R$ ' + valorFrete(local.uf) }));
      ui.texto.appendChild(document.createTextNode(' para '));
      ui.texto.appendChild(el('strong', { text: ESTADOS[local.uf] }));
      ui.texto.appendChild(document.createTextNode('.'));
      ui.alterar.textContent = 'Alterar localização';
    } else {
      // sem estado (IP fora do Brasil, consulta falhou ou ainda carregando)
      ui.texto.appendChild(document.createTextNode('Frete grátis para todo o Brasil.'));
      ui.alterar.textContent = 'Informe seu CEP';
    }
  }

  /* ── Painel "Personalize sua entrega" ── */
  function montarPainel() {
    ui.cep = el('input', {
      id: 'gv-frete-cep', class: 'gv-frete__input', type: 'text', inputmode: 'numeric',
      autocomplete: 'postal-code', placeholder: '00000-000', maxlength: '9',
      'aria-describedby': 'gv-frete-msg'
    });
    ui.msg = el('p', { class: 'gv-frete__msg', id: 'gv-frete-msg', 'aria-live': 'polite' });
    ui.usar = el('button', { type: 'submit', class: 'gv-frete__btn', text: 'Usar meu CEP' });
    ui.agoraNao = el('button', { type: 'button', class: 'gv-frete__ghost', text: 'Agora não' });
    ui.remover = el('button', { type: 'button', class: 'gv-frete__ghost gv-frete__remove', text: 'Remover CEP salvo' });
    ui.atual = el('p', { class: 'gv-frete__atual' });

    ui.form = el('form', { class: 'gv-frete__form', novalidate: '' }, [
      el('label', { for: 'gv-frete-cep', class: 'gv-frete__label', text: 'CEP de entrega' }),
      el('div', { class: 'gv-frete__row' }, [ui.cep, ui.usar]),
      ui.msg,
      el('a', {
        class: 'gv-frete__help', href: 'https://buscacepinter.correios.com.br/app/endereco/index.php',
        target: '_blank', rel: 'noopener', text: 'Não sei meu CEP'
      })
    ]);

    var fechar = el('button', { type: 'button', class: 'gv-frete__close', 'aria-label': 'Fechar' });
    fechar.innerHTML = ICON_CLOSE;

    ui.dialog = el('div', {
      class: 'gv-frete__panel color-scheme color-scheme--scheme-2', role: 'dialog', 'aria-modal': 'true',
      'aria-labelledby': 'gv-frete-title', 'aria-describedby': 'gv-frete-sub', tabindex: '-1'
    }, [
      fechar,
      el('h2', { class: 'gv-frete__title', id: 'gv-frete-title', text: 'Personalize sua entrega' }),
      el('p', {
        class: 'gv-frete__sub', id: 'gv-frete-sub',
        text: 'Informe seu CEP para consultar o frete grátis disponível para seu endereço.'
      }),
      ui.atual,
      ui.form,
      el('div', { class: 'gv-frete__actions' }, [ui.agoraNao, ui.remover])
    ]);
    ui.overlay = el('div', { class: 'gv-frete__overlay' });
    ui.root = el('div', { class: 'gv-frete', hidden: '' }, [ui.overlay, ui.dialog]);
    document.body.appendChild(ui.root);

    ui.cep.addEventListener('input', function () {
      ui.cep.value = maskCep(ui.cep.value);
      ui.msg.textContent = '';
      ui.cep.removeAttribute('aria-invalid');
    });
    ui.form.addEventListener('submit', enviarCep);
    fechar.addEventListener('click', fecharPainel);
    ui.agoraNao.addEventListener('click', fecharPainel);
    ui.overlay.addEventListener('click', fecharPainel);
    ui.remover.addEventListener('click', removerCep);
    ui.dialog.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); fecharPainel(); }
      if (e.key !== 'Tab') return;
      var nodes = Array.prototype.filter.call(
        ui.dialog.querySelectorAll('button, a[href], input'),
        function (n) { return !n.disabled && n.offsetParent !== null; }
      );
      var first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  var lastFocus = null;

  function abrirPainel() {
    lastFocus = document.activeElement;
    ui.cep.value = local && local.cep ? maskCep(local.cep) : '';
    ui.msg.textContent = '';
    ui.msg.classList.remove('is-error');
    ui.cep.removeAttribute('aria-invalid');
    ui.remover.hidden = !(local && local.origem === 'cep');
    if (local) {
      var onde = local.origem === 'cep' && local.cidade ? local.cidade + ' (' + local.uf + ')' : ESTADOS[local.uf];
      ui.atual.textContent = 'Entrega atual: ' + onde + (local.origem === 'ip' ? ' — pela sua conexão.' : '.');
      ui.atual.hidden = false;
    } else {
      ui.atual.hidden = true;
    }
    ui.root.hidden = false;
    document.documentElement.classList.add('gv-frete-lock');
    requestAnimationFrame(function () {
      ui.root.classList.add('is-open');
      ui.cep.focus(); // aberto pelo clique da pessoa: pode focar o campo
    });
  }

  function fecharPainel() {
    ui.root.classList.remove('is-open');
    document.documentElement.classList.remove('gv-frete-lock');
    setTimeout(function () { ui.root.hidden = true; }, 200);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  function erro(texto) {
    ui.msg.textContent = texto;
    ui.msg.classList.add('is-error');
    ui.cep.setAttribute('aria-invalid', 'true');
    ui.cep.focus();
  }

  function enviarCep(e) {
    e.preventDefault();
    var cep = ui.cep.value.replace(/\D/g, '');
    if (cep.length !== 8) return erro('Digite os 8 números do CEP, ex.: 01310-100.');
    ui.usar.disabled = true;
    ui.usar.textContent = 'Consultando…';
    ui.msg.classList.remove('is-error');
    ui.msg.textContent = '';
    buscarPorCep(cep).then(function (r) {
      if (!r) return erro('CEP não encontrado. Confira os números.');
      local = { uf: r.uf, origem: 'cep', cep: cep, cidade: r.cidade };
      salvarLocal(local);
      atualizarFaixa();
      fecharPainel();
    }, function () {
      erro('Não conseguimos consultar o CEP agora. Tente de novo em instantes.');
    }).then(function () {
      ui.usar.disabled = false;
      ui.usar.textContent = 'Usar meu CEP';
    });
  }

  function removerCep() {
    apagarLocal();
    local = null;
    atualizarFaixa();
    fecharPainel();
    detectarPorIp();
  }

  function detectarPorIp() {
    buscarPorIp().then(function (uf) {
      if (!uf || (local && local.origem === 'cep')) return; // CEP informado vale mais que o IP
      local = { uf: uf, origem: 'ip' };
      salvarLocal(local);
      atualizarFaixa();
    }, function () { /* sem geolocalização (ex.: rodando local): fica a mensagem geral */ });
  }

  function init() {
    montarFaixa();
    montarPainel();
    local = lerLocal();
    atualizarFaixa();
    if (!local) detectarPorIp();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
