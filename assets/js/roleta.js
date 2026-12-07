/* ============================================
   ROLETA DE CUPONS — Grudado em Você (protótipo)
   Configuração: assets/js/roleta-config.js
   Nada é enviado para servidor: os dados vão só para o console.
   ============================================ */

(function () {
  'use strict';

  var CFG = window.GV_ROLETA_CONFIG;
  if (!CFG || !Array.isArray(CFG.fatias) || CFG.fatias.length < 4 || CFG.fatias.length > 10) {
    console.warn('[Roleta] Configuração ausente ou inválida (são necessárias de 4 a 10 fatias).');
    return;
  }
  // fatias "PERDEU" são só decoração: nunca são sorteadas
  function isPerdeu(f) { return f.tipo === 'perdeu'; }
  if (!CFG.fatias.some(function (f) { return !isPerdeu(f) && Number(f.peso) > 0; })) {
    console.warn('[Roleta] Nenhuma fatia premiada com peso maior que 0.');
    return;
  }

  var STORAGE_KEY = 'gvRoleta';
  var SPIN_MS = 4000;
  var DESKTOP_MQ = window.matchMedia('(min-width: 990px)');
  var REDUCED_MQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var TEST_MODE = !!CFG.modoTeste || /[?&]roleta=teste(&|$)/.test(window.location.search);

  /* Cores das fatias: tokens do tema da home (cores da marca) */
  var LIGHT_TEXT = 'rgb(var(--background-without-opacity, 255 255 255))';
  var DARK_TEXT = 'rgb(var(--accent, 37 55 70))';
  var PALETTE = [
    { fill: 'rgb(var(--error-text, 239 66 111))', text: LIGHT_TEXT },    // rosa
    { fill: 'rgb(var(--star-color, 249 229 71))', text: DARK_TEXT },     // amarelo
    { fill: 'rgb(var(--success-text, 142 221 101))', text: DARK_TEXT },  // verde
    { fill: 'rgb(var(--on-sale-text, 255 106 57))', text: DARK_TEXT },   // laranja
    { fill: 'rgb(var(--accent, 37 55 70))', text: LIGHT_TEXT }           // azul-escuro
  ];

  /* ============================================================
     ATENÇÃO — SÓ PORQUE ESTA PÁGINA É UM PROTÓTIPO
     Com CFG.girarDeNovoAoRecarregar = true, a roleta NÃO lembra de nada:
     a cada página aberta/recarregada ela pode ser girada de novo e volta a abrir
     pelos gatilhos (rolar 50% ou 2ª página da visita).
     Isso existe apenas para demonstração do protótipo.
     NA LOJA DE VERDADE: colocar girarDeNovoAoRecarregar = false (em
     roleta-config.js), senão a mesma pessoa gira infinitas vezes até tirar 25%.
     — ass. Nathan, 04/12/2026
     ============================================================ */
  var NO_MEMORY = TEST_MODE || !!CFG.girarDeNovoAoRecarregar;

  /* ── Estado persistido (localStorage com try/catch) ── */
  function readState() {
    if (NO_MEMORY) return {}; // protótipo: sempre começa do zero (ver aviso acima)
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function writeState(patch) {
    for (var k in patch) state[k] = patch[k];
    if (NO_MEMORY) return; // protótipo: não salva nada entre recarregamentos (ver aviso acima)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* modo privado / storage cheio: segue sem persistir */ }
  }

  var state = readState(); // { visto, girou, cupom: { rotulo, codigo, indice, ganhoEm } }

  /* ── Utilidades ── */
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'class') node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function svg(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  function hexLuminance(hex) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    var rgb = [0, 2, 4].map(function (i) {
      var c = parseInt(h.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function sliceColors() {
    var n = CFG.fatias.length;
    var auto = [];
    for (var i = 0; i < n; i++) auto.push(i % PALETTE.length);
    // evita duas fatias vizinhas iguais na "emenda" (última x primeira)
    if (n > 1 && auto[n - 1] === auto[0]) {
      for (var p = 0; p < PALETTE.length; p++) {
        if (p !== auto[0] && p !== auto[n - 2]) { auto[n - 1] = p; break; }
      }
    }
    return CFG.fatias.map(function (f, idx) {
      var lum = f.cor ? hexLuminance(f.cor) : null;
      if (lum !== null) return { fill: f.cor, text: lum > 0.35 ? DARK_TEXT : LIGHT_TEXT };
      return PALETTE[auto[idx]];
    });
  }

  function pickWeighted() {
    // "PERDEU" tem peso 0 sempre: a pessoa sempre ganha algo
    var weights = CFG.fatias.map(function (f) { return isPerdeu(f) ? 0 : Math.max(0, Number(f.peso) || 0); });
    var total = weights.reduce(function (s, w) { return s + w; }, 0);
    var r = Math.random() * total;
    var lastValid = -1;
    for (var i = 0; i < weights.length; i++) {
      if (weights[i] <= 0) continue;
      lastValid = i;
      r -= weights[i];
      if (r < 0) return i;
    }
    return lastValid;
  }

  /* ── Desenho da roleta (SVG) ── */
  var SEG = 360 / CFG.fatias.length;

  function polar(r, deg) {
    var a = (deg * Math.PI) / 180;
    return [r * Math.sin(a), -r * Math.cos(a)]; // 0° = topo, sentido horário
  }

  function isBrinde(f) { return f.tipo === 'brinde'; }
  function wheelLines(f) { return String(f.rotulo).split('\n'); }

  function buildWheelSvg() {
    var R = 96, R_OUT = 87, R_IN = 26, colors = sliceColors();
    var root = svg('svg', { viewBox: '-100 -100 200 200', 'aria-hidden': 'true', focusable: 'false' });
    var radial = R_OUT - R_IN;          // comprimento útil ao longo do raio
    var KICK = 'BRINDE';
    var fitLen = function (txt, cap) { return Math.min(cap, radial / (txt.length * 0.66)); };

    // mesmo tamanho de letra em todas as fatias do mesmo tipo
    var fsBrinde = 11, fsDesc = 17;
    CFG.fatias.forEach(function (f) {
      wheelLines(f).forEach(function (l) {
        if (isBrinde(f)) fsBrinde = Math.min(fsBrinde, fitLen(l, 11));
        else fsDesc = Math.min(fsDesc, fitLen(l, 17));
      });
    });
    // as linhas ficam lado a lado na largura da fatia: limita pela largura no meio do raio
    var chord = 2 * 52 * Math.sin((SEG / 2) * Math.PI / 180) * 0.85;
    var stack = function (sizes) { return sizes.reduce(function (s, fs) { return s + fs * 1.08; }, 0); };

    CFG.fatias.forEach(function (fatia, i) {
      var a0 = i * SEG, a1 = (i + 1) * SEG;
      var p0 = polar(R, a0), p1 = polar(R, a1);
      root.appendChild(svg('path', {
        d: 'M0 0L' + p0[0].toFixed(3) + ' ' + p0[1].toFixed(3) +
           'A' + R + ' ' + R + ' 0 ' + (SEG > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(3) + ' ' + p1[1].toFixed(3) + 'Z',
        style: 'fill:' + colors[i].fill + ';stroke:' + LIGHT_TEXT + ';stroke-width:1.2'
      }));

      // rótulo radial (padrão de roleta): lê do centro para a borda e termina perto da borda
      var lines = wheelLines(fatia).map(function (t) {
        return { t: t, fs: isBrinde(fatia) ? fsBrinde : fsDesc, cls: '' };
      });
      if (isBrinde(fatia)) lines.unshift({ t: KICK, fs: fsBrinde * 0.66, cls: 'gv-roleta__kicker' });
      var total = stack(lines.map(function (l) { return l.fs; }));
      if (total > chord) {
        var k = chord / total;
        lines.forEach(function (l) { l.fs *= k; });
        total = chord;
      }

      var g = svg('g', { transform: 'rotate(' + (a0 + SEG / 2) + ')' });
      var text = svg('text', {
        class: 'gv-roleta__label',
        transform: 'translate(0 ' + (-R_OUT) + ') rotate(-90)',
        'text-anchor': 'end',
        style: 'fill:' + colors[i].text
      });
      var y = -total / 2;
      lines.forEach(function (l) {
        var t = svg('tspan', { x: 0, y: (y + l.fs * 0.86).toFixed(2), 'font-size': l.fs.toFixed(2) });
        if (l.cls) t.setAttribute('class', l.cls);
        t.textContent = l.t;
        text.appendChild(t);
        y += l.fs * 1.08;
      });
      g.appendChild(text);
      root.appendChild(g);
    });

    root.appendChild(svg('circle', { r: R + 1.5, style: 'fill:none;stroke:' + DARK_TEXT + ';stroke-width:5' }));
    root.appendChild(svg('circle', { r: 14, style: 'fill:' + LIGHT_TEXT + ';stroke:' + DARK_TEXT + ';stroke-width:3.5' }));
    root.appendChild(svg('circle', { r: 5.5, style: 'fill:' + DARK_TEXT }));
    return root;
  }

  // ponteiro em forma de gota/pino: os lados são tangentes ao círculo (sem "bico" torto)
  function buildPointer() {
    var p = svg('svg', { class: 'gv-roleta__pointer', viewBox: '0 0 34 42', 'aria-hidden': 'true', focusable: 'false' });
    p.appendChild(svg('path', {
      d: 'M17 40L5.9 21.76A13 13 0 1 1 28.1 21.76Z',
      style: 'fill:' + DARK_TEXT + ';stroke:' + LIGHT_TEXT + ';stroke-width:2;stroke-linejoin:round'
    }));
    p.appendChild(svg('circle', { cx: 17, cy: 15, r: 4.5, style: 'fill:' + LIGHT_TEXT }));
    return p;
  }

  /* ── Montagem do painel ── */
  var ICON_CLOSE = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false"><path d="M1 1l14 14M15 1L1 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var ICON_GIFT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S10.5 3 7.5 3a2.5 2.5 0 0 0 0 5H12zM12 8s1.5-5 4.5-5a2.5 2.5 0 0 1 0 5H12z"/></svg>';

  var ICON_GIFT_LG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>';
  var ICON_WHATS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>';
  var ICON_MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="M22 7.5l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7.5"/></svg>';
  var ICON_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  var ui = {};

  function html(tag, cls, markup) {
    var node = el(tag, { class: cls, 'aria-hidden': 'true' });
    node.innerHTML = markup;
    return node;
  }

  function field(id, label, input, errId, icon) {
    var lab = el('label', { for: id });
    lab.innerHTML = icon;
    lab.appendChild(document.createTextNode(label));
    return el('div', { class: 'gv-roleta__field' }, [
      lab,
      input,
      el('p', { class: 'gv-roleta__error', id: errId })
    ]);
  }


  function build() {
    ui.root = el('div', { class: 'gv-roleta', id: 'gv-roleta' });
    ui.overlay = el('div', { class: 'gv-roleta__overlay' });
    ui.panel = el('div', {
      class: 'gv-roleta__panel color-scheme color-scheme--scheme-2',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'gv-roleta-title',
      'aria-describedby': 'gv-roleta-subtitle',
      tabindex: '-1'
    });

    ui.close = el('button', { type: 'button', class: 'gv-roleta__close', 'aria-label': 'Fechar' });
    ui.close.innerHTML = ICON_CLOSE;

    ui.rotor = el('div', { class: 'gv-roleta__rotor' }, [buildWheelSvg()]);
    var wheel = el('div', { class: 'gv-roleta__wheel' }, [buildPointer(), ui.rotor]);

    // formulário
    ui.phone = el('input', {
      class: 'gv-roleta__input', id: 'gv-roleta-whatsapp', name: 'whatsapp', type: 'tel',
      inputmode: 'numeric', autocomplete: 'tel-national', placeholder: '(00) 00000-0000',
      maxlength: '15', required: '', 'aria-describedby': 'gv-roleta-whatsapp-erro'
    });
    ui.email = el('input', {
      class: 'gv-roleta__input', id: 'gv-roleta-email', name: 'email', type: 'email',
      inputmode: 'email', autocomplete: 'email', placeholder: 'seuemail@exemplo.com',
      required: '', 'aria-describedby': 'gv-roleta-email-erro'
    });
    ui.lgpd = el('input', {
      id: 'gv-roleta-lgpd', name: 'lgpd', type: 'checkbox', required: '',
      'aria-describedby': 'gv-roleta-lgpd-erro'
    });
    var lgpdLabel = el('label', { for: 'gv-roleta-lgpd' }, [
      document.createTextNode(CFG.textoLgpd + ' '),
      el('a', { href: CFG.linkPolitica, target: '_blank', rel: 'noopener', text: CFG.textoLinkPolitica })
    ]);
    ui.submitLabel = el('span', { text: CFG.textoBotao });
    ui.submit = el('button', { type: 'submit', class: 'gv-roleta__btn gv-roleta__btn--spin' }, [
      ui.submitLabel,
      html('span', 'gv-roleta__btn-icon', ICON_ARROW)
    ]);
    ui.form = el('form', { class: 'gv-roleta__form', novalidate: '' }, [
      field('gv-roleta-whatsapp', 'WhatsApp', ui.phone, 'gv-roleta-whatsapp-erro', ICON_WHATS),
      field('gv-roleta-email', 'E-mail', ui.email, 'gv-roleta-email-erro', ICON_MAIL),
      el('div', {}, [
        el('div', { class: 'gv-roleta__check' }, [ui.lgpd, lgpdLabel]),
        el('p', { class: 'gv-roleta__error', id: 'gv-roleta-lgpd-erro' })
      ]),
      ui.submit
    ]);

    // resultado
    ui.wonLead = document.createTextNode('Você ganhou');
    ui.prize = el('strong', { class: 'gv-roleta__prize' });
    ui.condition = el('p', { class: 'gv-roleta__condition' });
    ui.code = el('div', { class: 'gv-roleta__code', 'aria-label': 'Código do cupom' });
    ui.copy = el('button', { type: 'button', class: 'gv-roleta__btn', text: 'Copiar código' });
    ui.validity = el('p', { class: 'gv-roleta__validity' });
    ui.continue = el('button', { type: 'button', class: 'gv-roleta__btn gv-roleta__btn--outline', text: 'Continuar comprando' });
    ui.result = el('div', { class: 'gv-roleta__result is-hidden', inert: '' }, [
      el('p', { class: 'gv-roleta__won' }, [ui.wonLead, ui.prize]),
      ui.condition,
      ui.code,
      ui.copy,
      ui.validity,
      ui.continue
    ]);
    // conteúdo provisório com os textos mais longos: o bloco já nasce com a altura final
    var longest = function (key) {
      return CFG.fatias.reduce(function (a, f) {
        var v = f[key] == null ? '' : String(f[key]);
        return v.length > a.length ? v : a;
      }, '');
    };
    ui.prize.textContent = longest('premio');
    ui.condition.textContent = longest('condicao');
    ui.code.textContent = longest('codigo');
    ui.validity.textContent = 'Válido por mais ' + CFG.validadeHoras + ' horas.';

    if (TEST_MODE) {
      ui.retest = el('button', { type: 'button', class: 'gv-roleta__retest', text: 'Girar de novo (modo teste)' });
      ui.result.appendChild(ui.retest);
    }

    ui.live = el('p', { class: 'gv-roleta__sr', 'aria-live': 'polite' });

    ui.scroll = el('div', { class: 'gv-roleta__scroll' }, [
      TEST_MODE ? el('span', { class: 'gv-roleta__badge-teste', text: 'Modo teste' }) : null,
      html('div', 'gv-roleta__gift', ICON_GIFT_LG),
      el('h2', { class: 'gv-roleta__title', id: 'gv-roleta-title', text: CFG.titulo }),
      el('p', { class: 'gv-roleta__subtitle', id: 'gv-roleta-subtitle', text: CFG.subtitulo }),
      wheel,
      el('div', { class: 'gv-roleta__stage' }, [ui.form, ui.result]),
      ui.live
    ]);

    ui.panel.appendChild(ui.close);
    ui.panel.appendChild(ui.scroll);
    ui.root.appendChild(ui.overlay);
    ui.root.appendChild(ui.panel);

    ui.tab = el('button', { type: 'button', class: 'gv-roleta-tab', hidden: '', 'aria-haspopup': 'dialog', 'aria-controls': 'gv-roleta' });
    ui.tabLabel = el('span');
    ui.tab.innerHTML = ICON_GIFT;
    ui.tab.appendChild(ui.tabLabel);

    document.body.appendChild(ui.root);
    document.body.appendChild(ui.tab);
  }

  /* ── Rotação ── */
  var rotation = 0;
  var spinning = false;

  function restingAngle(index) {
    return (360 - (index + 0.5) * SEG) % 360;
  }

  function setRotation(deg, ms) {
    ui.rotor.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(0.12, 0.8, 0.2, 1)' : 'none';
    ui.rotor.style.transform = 'rotate(' + deg + 'deg)';
    rotation = deg;
  }

  function spinTo(index, done) {
    var reduced = REDUCED_MQ.matches;
    var turns = reduced ? 0 : 4 + Math.floor(Math.random() * 3); // 4 a 6 voltas
    var jitter = reduced ? 0 : (Math.random() - 0.5) * SEG * 0.6; // não para sempre no meio exato
    var target = ((360 - (index + 0.5) * SEG - jitter) % 360 + 360) % 360;
    var base = rotation - (rotation % 360);
    var final = base + turns * 360 + target;
    if (!reduced && final - rotation < 4 * 360) final += 360;
    var ms = reduced ? 0 : SPIN_MS;

    // força o navegador a aplicar o estado atual antes da transição
    void ui.rotor.offsetWidth;
    setRotation(final, ms);

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      ui.rotor.removeEventListener('transitionend', onEnd);
      done();
    }
    function onEnd(e) { if (e.propertyName === 'transform') finish(); }
    if (ms) {
      ui.rotor.addEventListener('transitionend', onEnd);
      setTimeout(finish, ms + 300);
    } else {
      setTimeout(finish, 250);
    }
  }

  /* ── Formulário ── */
  function maskPhone(value) {
    var d = value.replace(/\D/g, '').slice(0, 11);
    if (!d) return '';
    var out = '(' + d.slice(0, 2);
    if (d.length >= 2) out += ') ';
    if (d.length > 2) out += d.slice(2, 7);
    if (d.length > 7) out += '-' + d.slice(7);
    return out;
  }

  var VALIDATORS = {
    phone: function () {
      var d = ui.phone.value.replace(/\D/g, '');
      if (!d) return 'Informe seu WhatsApp.';
      if (d.length !== 11 || d[2] !== '9' || Number(d.slice(0, 2)) < 11) {
        return 'Informe um WhatsApp válido com DDD, ex.: (11) 91234-5678.';
      }
      return '';
    },
    email: function () {
      var v = ui.email.value.trim();
      if (!v) return 'Informe seu e-mail.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Informe um e-mail válido, ex.: nome@email.com.';
      return '';
    },
    lgpd: function () {
      return ui.lgpd.checked ? '' : 'Para participar, marque a autorização para receber ofertas.';
    }
  };

  function showError(key) {
    var input = ui[key];
    var msg = VALIDATORS[key]();
    var errEl = document.getElementById(input.getAttribute('aria-describedby'));
    errEl.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    return !msg;
  }

  var triedSubmit = false;

  function onSubmit(e) {
    e.preventDefault();
    if (spinning) return;
    triedSubmit = true;
    var firstInvalid = null;
    ['phone', 'email', 'lgpd'].forEach(function (k) {
      if (!showError(k) && !firstInvalid) firstInvalid = ui[k];
    });
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    var lead = {
      whatsapp: ui.phone.value,
      email: ui.email.value.trim(),
      consentimentoLgpd: true,
      textoConsentimento: CFG.textoLgpd,
      pagina: window.location.pathname,
      data: new Date().toISOString()
    };

    spinning = true;
    setFormDisabled(true);
    ui.submitLabel.textContent = 'Girando…';

    // TODO: integração real — enviar `lead` para o CRM/ferramenta de automação
    // (ex.: endpoint próprio, Klaviyo, RD Station, planilha) e só girar após sucesso.
    console.log('[Roleta] Lead capturado (protótipo, nada foi enviado):', lead);
    fakeSubmit(lead).then(function () {
      var index = pickWeighted();
      var fatia = CFG.fatias[index];
      // grava antes de girar: se fechar no meio, o cupom já está garantido
      writeState({
        visto: true,
        girou: true,
        cupom: {
          premio: fatia.premio || fatia.rotulo,
          brinde: isBrinde(fatia),
          condicao: fatia.condicao || '',
          codigo: fatia.codigo,
          indice: index,
          ganhoEm: Date.now()
        }
      });
      spinTo(index, function () {
        spinning = false;
        showResult(true);
      });
    });
  }

  function fakeSubmit() {
    return new Promise(function (resolve) { setTimeout(resolve, 400); });
  }

  function setFormDisabled(disabled) {
    [ui.phone, ui.email, ui.lgpd, ui.submit].forEach(function (n) { n.disabled = disabled; });
  }

  /* ── Resultado ── */
  // formulário e resultado ficam empilhados (mesma altura); o oculto fica invisível e inerte
  function setStep(node, visible) {
    node.classList.toggle('is-hidden', !visible);
    if (visible) node.removeAttribute('inert');
    else node.setAttribute('inert', '');
  }

  function hoursLeft(cupom) {
    var ms = cupom.ganhoEm + CFG.validadeHoras * 3600e3 - Date.now();
    return Math.ceil(ms / 3600e3);
  }

  function showResult(justWon) {
    var cupom = state.cupom;
    if (!cupom) return;
    setStep(ui.form, false);
    setStep(ui.result, true);
    var premio = cupom.premio || cupom.rotulo; // cupons salvos na versão anterior só têm "rotulo"
    ui.wonLead.textContent = cupom.brinde ? 'Você ganhou o brinde' : 'Você ganhou';
    ui.prize.textContent = premio;
    ui.condition.textContent = cupom.condicao || '';
    ui.condition.hidden = !cupom.condicao;
    ui.code.textContent = cupom.codigo;
    ui.copy.textContent = 'Copiar código';

    var left = hoursLeft(cupom);
    ui.validity.classList.toggle('is-expired', left <= 0);
    if (left <= 0) ui.validity.textContent = 'Este cupom expirou.';
    else if (left >= CFG.validadeHoras) ui.validity.textContent = 'Válido por ' + CFG.validadeHoras + ' horas.';
    else ui.validity.textContent = 'Válido por mais ' + left + (left === 1 ? ' hora.' : ' horas.');

    if (!justWon && typeof cupom.indice === 'number') setRotation(restingAngle(cupom.indice), 0);
    if (justWon) {
      ui.live.textContent = ui.wonLead.textContent + ' ' + premio + '. ' +
        (cupom.condicao ? cupom.condicao + ' ' : '') + 'Código do cupom: ' + cupom.codigo + '.';
      ui.copy.focus();
    }
  }

  function showForm() {
    setStep(ui.result, false);
    setStep(ui.form, true);
    setFormDisabled(false);
    ui.submitLabel.textContent = CFG.textoBotao;
  }

  function copyCode() {
    var code = state.cupom && state.cupom.codigo;
    if (!code) return;
    var ok = function () {
      ui.copy.textContent = 'Copiado!';
      ui.live.textContent = 'Código copiado.';
      clearTimeout(copyCode.t);
      copyCode.t = setTimeout(function () { ui.copy.textContent = 'Copiar código'; }, 2000);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(code).then(ok, fallback);
    } else {
      fallback();
    }
    function fallback() {
      var ta = el('textarea', { readonly: '', style: 'position:fixed;opacity:0;top:0;left:0' });
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      try { if (document.execCommand('copy')) ok(); } catch (e) { /* sem suporte */ }
      ta.remove();
    }
  }

  /* ── Abrir / fechar ── */
  var lastFocus = null;
  var isOpen = false;

  function lockScroll(lock) {
    var html = document.documentElement;
    if (lock) {
      var sbw = window.innerWidth - html.clientWidth;
      if (sbw > 0) html.style.paddingRight = sbw + 'px'; // sem "pulo" do layout
      html.classList.add('gv-roleta-lock');
    } else {
      html.classList.remove('gv-roleta-lock');
      html.style.paddingRight = '';
    }
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    stopTriggers();
    lastFocus = document.activeElement;
    if (state.girou && state.cupom) showResult(false);
    else showForm();
    writeState({ visto: true });
    ui.tab.hidden = true;
    lockScroll(true);
    ui.root.classList.add('is-open');
    // foco no próprio diálogo: não abre o teclado no celular sem o usuário pedir
    setTimeout(function () { ui.panel.focus({ preventScroll: true }); }, 50);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    ui.root.classList.remove('is-open');
    lockScroll(false);
    updateTab();
    var target = lastFocus && document.contains(lastFocus) && lastFocus !== document.body ? lastFocus : ui.tab;
    if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
  }

  function updateTab() {
    // aba aparece de cara (abaSempreVisivel) ou só depois que o painel já foi visto
    if (isOpen || (!state.visto && !CFG.abaSempreVisivel)) {
      ui.tab.hidden = true;
      return;
    }
    ui.tabLabel.textContent = state.girou ? CFG.textoAbaComCupom : CFG.textoAba;
    ui.tab.hidden = false;
  }

  function trapFocus(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    var nodes = Array.prototype.filter.call(
      ui.panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      function (n) {
        return !n.disabled && n.offsetParent !== null && window.getComputedStyle(n).visibility !== 'hidden';
      }
    );
    if (!nodes.length) return;
    var first = nodes[0], last = nodes[nodes.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ui.panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ── Gatilhos ── */
  var cleanups = [];

  function stopTriggers() {
    cleanups.forEach(function (fn) { fn(); });
    cleanups = [];
  }

  /* Conta as páginas abertas nesta visita (sessionStorage: zera ao fechar a aba).
     Recarregar a mesma página NÃO conta como página nova. */
  var PAGES_KEY = 'gvRoletaPaginas';

  function countPageView() {
    var nav = window.performance && performance.getEntriesByType
      ? performance.getEntriesByType('navigation')[0] : null;
    var reload = !!nav && nav.type === 'reload';
    try {
      var n = parseInt(window.sessionStorage.getItem(PAGES_KEY), 10) || 0;
      if (!reload || n === 0) {
        n += 1;
        window.sessionStorage.setItem(PAGES_KEY, String(n));
      }
      return n;
    } catch (e) {
      return 1; // sem sessionStorage: trata como 1ª página
    }
  }

  function startTriggers() {
    var g = CFG.gatilhos || {};
    var pageNumber = countPageView();

    if (TEST_MODE) {
      var tt = setTimeout(open, (CFG.modoTesteAtrasoSegundos || 0) * 1000);
      cleanups.push(function () { clearTimeout(tt); });
      return;
    }
    if (state.visto) return;

    if (g.abrirAoEntrar) {
      // pequeno atraso só para a animação de entrada acontecer depois do primeiro desenho
      var t0 = setTimeout(open, 150);
      cleanups.push(function () { clearTimeout(t0); });
      return;
    }

    // 2ª página da visita = primeiro clique da pessoa para outra página da loja
    if (g.segundaPagina && pageNumber === 2) {
      var t2 = setTimeout(open, 400);
      cleanups.push(function () { clearTimeout(t2); });
    }

    if (g.tempoSegundos > 0) {
      var t = setTimeout(open, g.tempoSegundos * 1000);
      cleanups.push(function () { clearTimeout(t); });
    }

    if (g.rolagemPercent > 0) {
      var onScroll = function () {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        if (max > 0 && (window.scrollY / max) * 100 >= g.rolagemPercent) open();
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      cleanups.push(function () { window.removeEventListener('scroll', onScroll); });
    }

    if (g.exitIntentDesktop) {
      var onOut = function (e) {
        if (!DESKTOP_MQ.matches || !window.matchMedia('(pointer: fine)').matches) return;
        if (!e.relatedTarget && e.clientY <= 0) open();
      };
      document.addEventListener('mouseout', onOut);
      cleanups.push(function () { document.removeEventListener('mouseout', onOut); });
    }
  }

  /* ── Início ── */
  function init() {
    build();

    ui.form.addEventListener('submit', onSubmit);
    ui.phone.addEventListener('input', function () {
      ui.phone.value = maskPhone(ui.phone.value);
      if (triedSubmit) showError('phone');
    });
    ui.email.addEventListener('input', function () { if (triedSubmit) showError('email'); });
    ui.lgpd.addEventListener('change', function () { if (triedSubmit) showError('lgpd'); });
    ['phone', 'email'].forEach(function (k) {
      ui[k].addEventListener('blur', function () { if (ui[k].value) showError(k); });
    });

    ui.copy.addEventListener('click', copyCode);
    ui.continue.addEventListener('click', close);
    ui.close.addEventListener('click', close);
    ui.overlay.addEventListener('click', close);
    ui.panel.addEventListener('keydown', trapFocus);
    ui.tab.addEventListener('click', open);
    if (ui.retest) {
      ui.retest.addEventListener('click', function () {
        state = {};
        writeState({ visto: true });
        triedSubmit = false;
        ui.form.reset();
        ['phone', 'email', 'lgpd'].forEach(function (k) {
          ui[k].removeAttribute('aria-invalid');
          document.getElementById(ui[k].getAttribute('aria-describedby')).textContent = '';
        });
        showForm();
        ui.phone.focus();
      });
    }

    updateTab();
    startTriggers();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
