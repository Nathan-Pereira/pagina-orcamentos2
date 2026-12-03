/* ============================================
   ROLETA DE CUPONS — Grudado em Você (protótipo)
   Configuração: assets/js/roleta-config.js
   Nada é enviado para servidor: os dados vão só para o console.
   ============================================ */

(function () {
  'use strict';

  var CFG = window.GV_ROLETA_CONFIG;
  if (!CFG || !Array.isArray(CFG.fatias) || CFG.fatias.length < 4 || CFG.fatias.length > 8) {
    console.warn('[Roleta] Configuração ausente ou inválida (são necessárias de 4 a 8 fatias).');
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

  /* ── Estado persistido (localStorage com try/catch) ── */
  function readState() {
    if (TEST_MODE) return {};
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function writeState(patch) {
    for (var k in patch) state[k] = patch[k];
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
    var weights = CFG.fatias.map(function (f) { return Math.max(0, Number(f.peso) || 0); });
    var total = weights.reduce(function (s, w) { return s + w; }, 0);
    if (total <= 0) return Math.floor(Math.random() * weights.length);
    var r = Math.random() * total;
    for (var i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r < 0) return i;
    }
    return weights.length - 1;
  }

  /* ── Desenho da roleta (SVG) ── */
  var SEG = 360 / CFG.fatias.length;

  function polar(r, deg) {
    var a = (deg * Math.PI) / 180;
    return [r * Math.sin(a), -r * Math.cos(a)]; // 0° = topo, sentido horário
  }

  function splitLabel(label) {
    if (label.length <= 8 || label.indexOf(' ') === -1) return [label];
    var mid = label.length / 2, best = -1;
    for (var i = 0; i < label.length; i++) {
      if (label[i] === ' ' && (best === -1 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    }
    return [label.slice(0, best), label.slice(best + 1)];
  }

  /* ícones das fatias (traço, grade 24x24) */
  var SLICE_ICONS = {
    tag: [
      'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
      'M7.5 7.5h.01'
    ],
    ticket: [
      'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z',
      'M13 5v2', 'M13 11v2', 'M13 17v2'
    ],
    truck: [
      'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2', 'M15 18H9',
      'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14',
      'M15 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0', 'M5 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0'
    ]
  };

  function sliceIcon(fatia) {
    if (fatia.icone && SLICE_ICONS[fatia.icone]) return fatia.icone;
    if (/frete/i.test(fatia.rotulo)) return 'truck';
    if (/R\$/.test(fatia.rotulo)) return 'ticket';
    return 'tag';
  }

  // "20% OFF" -> número grande + "OFF" menor; outros textos -> 1 ou 2 linhas do mesmo tamanho
  function labelParts(label) {
    var m = /^(.*\S)\s+(off)$/i.exec(label);
    if (m) return { lines: [m[1], m[2]], off: true };
    return { lines: splitLabel(label), off: false };
  }

  function buildWheelSvg() {
    var R = 96, RL = 58, colors = sliceColors();
    var root = svg('svg', { viewBox: '-100 -100 200 200', 'aria-hidden': 'true', focusable: 'false' });
    // largura útil de uma fatia na altura do rótulo
    var avail = 2 * RL * Math.sin((SEG / 2) * Math.PI / 180) * 0.8;
    var fit = function (txt, cap) { return Math.min(cap, avail / (String(txt).length * 0.6)); };

    var parts = CFG.fatias.map(function (f) { return labelParts(String(f.rotulo)); });
    // o número principal tem o mesmo tamanho em todas as fatias
    var mainFs = parts.reduce(function (fs, p) { return p.off ? Math.min(fs, fit(p.lines[0], 20)) : fs; }, 20);

    CFG.fatias.forEach(function (fatia, i) {
      var a0 = i * SEG, a1 = (i + 1) * SEG;
      var p0 = polar(R, a0), p1 = polar(R, a1);
      root.appendChild(svg('path', {
        d: 'M0 0L' + p0[0].toFixed(3) + ' ' + p0[1].toFixed(3) +
           'A' + R + ' ' + R + ' 0 ' + (SEG > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(3) + ' ' + p1[1].toFixed(3) + 'Z',
        style: 'fill:' + colors[i].fill + ';stroke:' + LIGHT_TEXT + ';stroke-width:1.2'
      }));

      // rótulo em pé (na posição de repouso), com ícone em cima
      var p = parts[i];
      var sizes = p.off
        ? [mainFs, Math.min(13, mainFs * 0.68)]
        : p.lines.map(function () {
            return p.lines.reduce(function (fs, l) { return Math.min(fs, fit(l, 15)); }, 15);
          });
      var ICON = 13, GAP = 3;
      var height = ICON + GAP + sizes.reduce(function (s, fs) { return s + fs * 0.92; }, 0);
      var c = polar(RL, a0 + SEG / 2);
      var g = svg('g', { transform: 'translate(' + c[0].toFixed(2) + ' ' + c[1].toFixed(2) + ')' });

      var y0 = -height / 2;
      var icon = svg('g', {
        transform: 'translate(' + (-ICON / 2) + ' ' + y0.toFixed(2) + ') scale(' + (ICON / 24) + ')',
        style: 'fill:none;stroke:' + colors[i].text + ';stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round'
      });
      SLICE_ICONS[sliceIcon(fatia)].forEach(function (d) { icon.appendChild(svg('path', { d: d })); });
      g.appendChild(icon);

      var text = svg('text', { class: 'gv-roleta__label', 'text-anchor': 'middle', style: 'fill:' + colors[i].text });
      var y = y0 + ICON + GAP;
      p.lines.forEach(function (line, li) {
        y += sizes[li] * 0.82;
        var t = svg('tspan', { x: 0, y: y.toFixed(2), 'font-size': sizes[li].toFixed(2) });
        t.textContent = line;
        text.appendChild(t);
        y += sizes[li] * 0.1;
      });
      g.appendChild(text);
      root.appendChild(g);
    });

    root.appendChild(svg('circle', { r: R + 1.5, style: 'fill:none;stroke:' + DARK_TEXT + ';stroke-width:5' }));
    root.appendChild(svg('circle', { r: 14, style: 'fill:' + LIGHT_TEXT + ';stroke:' + DARK_TEXT + ';stroke-width:3.5' }));
    root.appendChild(svg('circle', { r: 5.5, style: 'fill:' + DARK_TEXT }));
    return root;
  }

  function buildPointer() {
    var p = svg('svg', { class: 'gv-roleta__pointer', viewBox: '0 0 34 40', 'aria-hidden': 'true', focusable: 'false' });
    p.appendChild(svg('path', {
      d: 'M17 39L3.5 12.5A14.5 14.5 0 1 1 30.5 12.5Z',
      style: 'fill:' + DARK_TEXT + ';stroke:' + LIGHT_TEXT + ';stroke-width:2'
    }));
    p.appendChild(svg('circle', { cx: 17, cy: 14, r: 5, style: 'fill:' + LIGHT_TEXT }));
    return p;
  }

  /* ── Montagem do painel ── */
  var ICON_CLOSE = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false"><path d="M1 1l14 14M15 1L1 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var ICON_GIFT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S10.5 3 7.5 3a2.5 2.5 0 0 0 0 5H12zM12 8s1.5-5 4.5-5a2.5 2.5 0 0 1 0 5H12z"/></svg>';

  var ICON_GIFT_LG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>';
  var ICON_WHATS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 20.5l1.3-4.1A8.6 8.6 0 1 1 8 19.5z"/><path d="M9.2 8.3c.3-.5.8-.5 1-.1l.6 1.3c.1.3 0 .6-.2.8l-.4.4c.5 1 1.3 1.8 2.3 2.3l.4-.4c.2-.2.5-.3.8-.2l1.3.6c.4.2.4.7-.1 1-1 .6-2.3.5-3.6-.3a7 7 0 0 1-2.5-2.5c-.8-1.3-.9-2.7-.4-3.7z" fill="currentColor" stroke="none"/></svg>';
  var ICON_MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="M22 7.5l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7.5"/></svg>';
  var ICON_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  // três traços amarelos de "brilho" (apontam para a direita; espelhados/girados via CSS)
  var SPARK = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 20h11M10 7l8 7M10 33l8-7"/></svg>';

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

  // título com a última palavra sublinhada em amarelo
  function buildTitle() {
    var h = el('h2', { class: 'gv-roleta__title', id: 'gv-roleta-title' });
    var t = String(CFG.titulo).trim();
    var cut = t.lastIndexOf(' ');
    if (cut === -1) {
      h.appendChild(el('span', { class: 'gv-roleta__hl', text: t }));
    } else {
      h.appendChild(document.createTextNode(t.slice(0, cut + 1)));
      h.appendChild(el('span', { class: 'gv-roleta__hl', text: t.slice(cut + 1) }));
    }
    return h;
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
    var wheel = el('div', { class: 'gv-roleta__wheel' }, [
      html('span', 'gv-roleta__spark gv-roleta__spark--tl', SPARK),
      html('span', 'gv-roleta__spark gv-roleta__spark--br', SPARK),
      buildPointer(),
      ui.rotor
    ]);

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
    ui.prize = el('strong', { class: 'gv-roleta__prize' });
    ui.code = el('div', { class: 'gv-roleta__code', 'aria-label': 'Código do cupom' });
    ui.copy = el('button', { type: 'button', class: 'gv-roleta__btn', text: 'Copiar código' });
    ui.validity = el('p', { class: 'gv-roleta__validity' });
    ui.continue = el('button', { type: 'button', class: 'gv-roleta__btn gv-roleta__btn--outline', text: 'Continuar comprando' });
    ui.result = el('div', { class: 'gv-roleta__result is-hidden', inert: '' }, [
      el('p', { class: 'gv-roleta__won' }, [document.createTextNode('Você ganhou'), ui.prize]),
      ui.code,
      ui.copy,
      ui.validity,
      ui.continue
    ]);
    // conteúdo provisório com os textos mais longos: o bloco já nasce com a altura final
    var longest = function (key) {
      return CFG.fatias.reduce(function (a, f) { return String(f[key]).length > a.length ? String(f[key]) : a; }, '');
    };
    ui.prize.textContent = longest('rotulo');
    ui.code.textContent = longest('codigo');
    ui.validity.textContent = 'Válido por mais ' + CFG.validadeHoras + ' horas.';

    if (TEST_MODE) {
      ui.retest = el('button', { type: 'button', class: 'gv-roleta__retest', text: 'Girar de novo (modo teste)' });
      ui.result.appendChild(ui.retest);
    }

    ui.live = el('p', { class: 'gv-roleta__sr', 'aria-live': 'polite' });

    ui.scroll = el('div', { class: 'gv-roleta__scroll' }, [
      TEST_MODE ? el('span', { class: 'gv-roleta__badge-teste', text: 'Modo teste' }) : null,
      el('div', { class: 'gv-roleta__hero', 'aria-hidden': 'true' }, [
        html('span', 'gv-roleta__spark gv-roleta__spark--l', SPARK),
        html('span', 'gv-roleta__gift', ICON_GIFT_LG),
        html('span', 'gv-roleta__spark gv-roleta__spark--r', SPARK)
      ]),
      buildTitle(),
      el('p', { class: 'gv-roleta__subtitle', id: 'gv-roleta-subtitle', text: CFG.subtitulo }),
      wheel,
      el('div', { class: 'gv-roleta__stage' }, [ui.form, ui.result]),
      ui.live
    ]);

    ui.panel.appendChild(el('div', { class: 'gv-roleta__wave', 'aria-hidden': 'true' }));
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
        cupom: { rotulo: fatia.rotulo, codigo: fatia.codigo, indice: index, ganhoEm: Date.now() }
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
    ui.prize.textContent = cupom.rotulo;
    ui.code.textContent = cupom.codigo;
    ui.copy.textContent = 'Copiar código';

    var left = hoursLeft(cupom);
    ui.validity.classList.toggle('is-expired', left <= 0);
    if (left <= 0) ui.validity.textContent = 'Este cupom expirou.';
    else if (left >= CFG.validadeHoras) ui.validity.textContent = 'Válido por ' + CFG.validadeHoras + ' horas.';
    else ui.validity.textContent = 'Válido por mais ' + left + (left === 1 ? ' hora.' : ' horas.');

    if (!justWon && typeof cupom.indice === 'number') setRotation(restingAngle(cupom.indice), 0);
    if (justWon) {
      ui.live.textContent = 'Você ganhou ' + cupom.rotulo + '. Código do cupom: ' + cupom.codigo + '.';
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

  function startTriggers() {
    var g = CFG.gatilhos || {};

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
