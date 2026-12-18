'use strict';
// 画面の組み立て。文章はすべて data/ のデータから作る。矢印の経路は arrows.js。
(function () {
  const { guide, details, pending, arrows } = self.SWE;
  const WIDE = window.matchMedia('(min-width: 900px)');

  const stepById = new Map(guide.steps.map((s) => [s.id, s]));
  const vpById = new Map(guide.viewpoints.map((v) => [v.id, v]));
  const layerById = new Map(guide.layers.map((l) => [l.id, l]));

  const state = {
    frame: Object.fromEntries(guide.axes.map((a) => [a.id, a.defaultOption])),
    step: null, // 開いている工程の id(詳細のある工程だけ)
    off: new Set(), // 非表示にしている観点の id
  };

  function h(tag, props, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style') e.setAttribute('style', v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return e;
  }

  // 外部サイトへのリンクは、新しいタブで開く(読んでいた図の位置を失わないため)。スクリーンリーダー向けに、その旨も添える
  const ext = (props, text) => h('a', { ...props, target: '_blank', rel: 'noopener noreferrer' },
    text, h('span', { class: 'sr-only', text: '(新しいタブで開きます)' }));

  const hasDetail = (id) => Object.prototype.hasOwnProperty.call(details, id);
  const tagEl = (vp) => h('span', { class: 'tag', 'data-vp': vp, text: '#' + vpById.get(vp).label });

  // ---- URL(ハッシュ)と状態 ----
  function readHash() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ''));
    const step = p.get('step');
    state.step = step && hasDetail(step) ? step : null;
    for (const a of guide.axes) {
      const v = p.get(a.id);
      if (v && a.options.some((o) => o.id === v)) state.frame[a.id] = v;
    }
  }
  let pendingKeep = null; // hashchange 経由で描き直すとき、飛ばされる前のスクロール位置
  function writeHash(next) {
    const p = new URLSearchParams();
    if (next.step) p.set('step', next.step);
    for (const a of guide.axes) {
      if (state.frame[a.id] !== a.defaultOption) p.set(a.id, state.frame[a.id]);
    }
    const s = p.toString();
    if (('#' + s) === location.hash || (!s && !location.hash)) return render();
    // location.hash = '' はブラウザが先頭へスクロールするため、履歴を直接書き換えて、自分で描き直す
    try {
      history.pushState(null, '', location.pathname + location.search + (s ? '#' + s : ''));
    } catch (e) {
      pendingKeep = { y: window.scrollY, left: document.getElementById('overview').scrollLeft };
      location.hash = s; // 書き換えできない環境では、従来どおり(hashchange で描き直される)
      return;
    }
    readHash();
    render();
  }

  // ---- 詳細(広い画面の中と、狭い画面のページで共通) ----
  function buildDetail(stepId) {
    const d = details[stepId];
    const axis = guide.axes.find((a) => a.id === d.axis);
    const frame = d.frames.find((f) => f.id === state.frame[d.axis]) || d.frames[0];
    const root = h('div', { class: 'detail', 'data-detail': stepId });
    root.append(h('p', { class: 'detail-intro', text: d.intro }));
    root.append(h('p', { class: 'frame-head' },
      h('strong', { text: frame.label }),
      h('span', { class: 'example', text: frame.example || '' }),
      axis ? h('span', { class: 'example', text: `(フレーム「${axis.label}」)` }) : null));

    const lane = h('div', { class: 'detail-lane' },
      (frame.lane || []).map((l) => h('div', { class: 'lane-box', 'data-vp': l.vp, text: l.label })));
    const steps = h('div', { class: 'detail-steps' });
    frame.steps.forEach((s, i) => {
      if (i > 0) steps.append(h('span', { class: 'sub-arrow', 'aria-hidden': 'true', text: '→' }));
      const box = h('div', { class: 'sub-step' },
        h('h3', { text: s.name }),
        h('p', { class: 'sub', text: s.sub }),
        h('ul', {}, (s.practices || []).map((p) =>
          h('li', {}, p.text, ' ', (p.tags || []).map(tagEl)))));
      (s.ai || []).forEach((a) => {
        box.append(h('div', { class: 'ai-block', 'data-vp': 'ai' },
          h('span', { class: 'ai-label', text: 'AI活用' }),
          d.ai && d.ai.draft ? h('span', { class: 'draft', text: '下書き' }) : null,
          h('p', { text: a.text })));
      });
      steps.append(box);
    });
    root.append(h('div', { class: 'detail-body' }, lane, steps));
    if (frame.loop) root.append(h('div', { class: 'detail-loop', text: frame.loop.label }));
    if (d.ai && d.ai.draft) root.append(h('p', { class: 'detail-note', text: d.ai.note }));
    return root;
  }

  // ---- 全体図 ----
  function buildMap() {
    const focusId = WIDE.matches ? state.step : null;
    const focusCol = focusId ? stepById.get(focusId).col : null;
    const cols = [WIDE.matches ? '210px' : '124px']; // 狭い画面は、観点の列を細くして、工程の箱を多く見せる
    for (let c = 1; c <= guide.cols; c++) {
      cols.push(focusCol ? (c === focusCol ? 'minmax(1000px, 9fr)' : '64px') : 'minmax(128px, 1fr)');
    }
    const map = h('div', { class: 'map' + (focusId ? ' is-focus' : ''), id: 'map' });
    map.style.setProperty('--cols', cols.join(' '));
    // 開いた列は広いので、図の最小幅も広げる(210 + 64×6 + 1000 + 列の間隔44×7 + 余白80 = 1982 以上)
    if (focusId) map.style.minWidth = '2000px';

    for (const layer of guide.layers) {
      const brackets = guide.brackets.filter((b) => stepById.get(b.from).layer === layer.id);
      const box = h('div', { class: 'layer-box' });
      box.append(h('div', { class: 'lane', style: `grid-row: 1 / span ${1 + brackets.length}` },
        layer.people.map((p) => h('div', { class: 'lane-box', 'data-vp': p.vp, text: p.label }))));
      for (const s of guide.steps.filter((x) => x.layer === layer.id)) {
        box.append(buildStep(s, focusId));
      }
      brackets.forEach((b, i) => {
        box.append(h('div', {
          class: 'bracket', 'data-vp': b.vp, 'data-bracket': b.vp,
          style: `grid-row: ${2 + i}; grid-column: ${stepById.get(b.from).col + 1} / ${stepById.get(b.to).col + 2}`,
        }, h('div', { class: 'bracket-line' }),
        h('p', { class: 'bracket-text' }, '#' + vpById.get(b.vp).label, '　', b.text)));
      });
      map.append(h('div', { class: 'layer', 'data-layer': layer.id },
        h('p', { class: 'layer-label', text: `${layer.name}(${layer.sub})` }), box));
    }

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'arrows');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><marker id="arrow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1.5,1.5 L8.5,5 L1.5,8.5"/></marker></defs>';
    map.append(svg);
    return map;
  }

  function buildStep(s, focusId) {
    const style = `grid-column: ${s.col + 1}`;
    const tags = (s.tags || []).map(tagEl);
    if (focusId === s.id) {
      return h('div', { class: 'step focused', style, 'data-step': s.id, id: 'step-' + s.id },
        h('div', { class: 'focused-head' },
          h('strong', { class: 'name', text: s.name }),
          h('button', { class: 'close-btn', type: 'button', 'aria-label': `${s.name}の詳細を閉じる`, onclick: () => writeHash({ step: null }), text: '閉じる' })),
        buildNav(s),
        buildDetail(s.id));
    }
    const compact = focusId ? ' compact' : '';
    // 狭い画面では、押すと別ページに移る。「＋」ではなく、移ることが分かる表示にする
    const toPage = !WIDE.matches && hasDetail(s.id);
    const kids = [h('span', { class: 'name', text: s.name }), h('span', { class: 'sub', text: s.sub }), tags,
      toPage ? h('span', { class: 'go', 'aria-hidden': 'true', text: '詳細ページへ ›' }) : null];
    if (hasDetail(s.id)) {
      return h('button', {
        class: 'step' + compact + (toPage ? ' to-page' : ''), style, type: 'button', 'data-step': s.id,
        'aria-expanded': toPage ? null : 'false', 'aria-label': toPage ? `${s.name}の詳細ページへ移動する` : `${s.name}の詳細を開く`,
        onclick: () => writeHash({ step: s.id }),
      }, kids);
    }
    return h('div', { class: 'step' + compact, style, 'data-step': s.id }, kids);
  }

  // 前の工程|いま|次の工程
  function buildNav(s) {
    const ref = (id) => {
      if (!id) return null;
      const t = stepById.get(id);
      return hasDetail(id)
        ? h('a', { href: '#step=' + id, text: t.name })
        : h('span', { class: 'pending-name', text: `${t.name}(詳細は準備中)` });
    };
    return h('nav', { class: 'detail-nav', 'aria-label': '前後の工程' },
      s.prev ? h('span', {}, '前の工程: ', ref(s.prev)) : null,
      h('span', { class: 'cur', text: 'いま: ' + s.name }),
      s.next ? h('span', {}, '次の工程: ', ref(s.next)) : null);
  }

  // ---- 狭い画面: 詳細のページ ----
  function buildPage() {
    const s = stepById.get(state.step);
    const page = document.getElementById('detail-page');
    page.replaceChildren(
      h('p', {}, h('a', { href: '#', text: '← 全体像に戻る' })),
      buildNav(s),
      h('h2', { text: s.name + 'の中身' }),
      buildDetail(s.id));
  }

  // ---- 矢印 ----
  function drawArrows() {
    const map = document.getElementById('map');
    if (!map || map.offsetParent === null) return;
    const svg = map.querySelector('svg.arrows');
    const mr = map.getBoundingClientRect();
    const rel = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left - mr.left, top: r.top - mr.top, right: r.right - mr.left, bottom: r.bottom - mr.top };
    };
    svg.setAttribute('width', mr.width);
    svg.setAttribute('height', mr.height);
    svg.querySelectorAll('.edge, text').forEach((n) => n.remove());
    const boxes = [...map.querySelectorAll('.layer-box')].map(rel);
    const bounds = {
      right: Math.max(...boxes.map((b) => b.right)),
      top: Math.min(...boxes.map((b) => b.top)),
      bottom: Math.max(...boxes.map((b) => b.bottom)),
    };
    const NS = 'http://www.w3.org/2000/svg';
    for (const edge of guide.edges) {
      const f = map.querySelector(`[data-step="${edge.from}"]`);
      const t = map.querySelector(`[data-step="${edge.to}"]`);
      if (!f || !t) continue;
      const { points, label } = arrows.computeEdge(edge, { from: rel(f), to: rel(t) }, bounds);
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('class', 'edge' + (edge.dash ? ' dash' : ''));
      path.setAttribute('data-edge', edge.id);
      path.setAttribute('d', arrows.toPath(points));
      path.setAttribute('marker-end', 'url(#arrow-head)');
      if (edge.head === 'both') path.setAttribute('marker-start', 'url(#arrow-head)');
      svg.append(path);
      if (edge.label && label) {
        const text = document.createElementNS(NS, 'text');
        text.setAttribute('x', label.x);
        text.setAttribute('y', label.y);
        text.setAttribute('data-edge-label', edge.id);
        text.textContent = edge.label;
        svg.append(text);
      }
    }
  }

  // ---- 観点の表示切り替え ----
  function applyVisibility() {
    document.querySelectorAll('[data-vp]').forEach((e) => {
      if (e.closest('.vp-list')) return;
      e.hidden = state.off.has(e.dataset.vp);
    });
  }

  // ---- 初期の部品(1回だけ) ----
  function initStatic() {
    document.getElementById('title').textContent = guide.title;
    document.getElementById('lead').textContent = guide.lead;
    const names = guide.steps.filter((s) => hasDetail(s.id)).map((s) => s.name);
    document.getElementById('status').textContent = `v1: 詳細は${names.join('・')}のみ`;

    const axes = document.getElementById('axes');
    for (const a of guide.axes) {
      const sel = h('select', { id: 'axis-' + a.id, onchange: (e) => { state.frame[a.id] = e.target.value; writeHash({ step: state.step }); } },
        a.options.map((o) => h('option', { value: o.id, text: `${o.label}(${o.hint})` })));
      axes.append(h('div', { class: 'axis' },
        h('label', { for: 'axis-' + a.id, text: `フレーム: ${a.label}` }), sel,
        h('span', { class: 'effect', text: a.effect })));
    }

    const list = document.getElementById('vp-list');
    for (const v of guide.viewpoints) {
      list.append(h('label', {},
        h('input', {
          type: 'checkbox', checked: true, 'data-vp-toggle': v.id,
          onchange: (e) => { e.target.checked ? state.off.delete(v.id) : state.off.add(v.id); applyVisibility(); drawArrows(); },
        }),
        v.label, h('span', { class: 'forms', text: `(${v.forms.join('・')})` })));
    }

    const legend = document.getElementById('legend-list');
    const icon = { tag: () => h('span', { class: 'tag', text: '#観点' }), bracket: () => h('span', { class: 'bracket-icon' }), people: () => h('span', { class: 'lane-icon', text: '横串' }), plus: () => null };
    for (const l of guide.legend) legend.append(h('li', { 'data-legend': l.form }, icon[l.form](), h('span', { class: 'legend-text', text: l.text })));

    const p = document.getElementById('pending');
    const issueUrl = (title) => `https://github.com/${pending.repo}/issues/new?title=${encodeURIComponent('[入れてほしい] ' + title)}`;
    p.append(h('h2', { id: 'pending-title', text: '図に反映できていない項目' }),
      h('p', { class: 'pending-lead' }, 'いまの図に入っていない項目です。入れてほしいものは issue で教えてください。ここにない項目の提案も歓迎します(',
        ext({ href: `https://github.com/${pending.repo}/issues/new` }, '新しい issue を作る'), ')。'),
      h('ul', {}, pending.items.map((it) => h('li', { 'data-pending': it.id },
        h('span', { class: 'item-status', text: it.status }),
        h('span', { class: 'item-title', text: it.title }),
        it.note ? h('p', { class: 'item-note', text: it.note }) : null,
        ext({ class: 'item-link', href: issueUrl(it.title) }, '入れてほしい(issue を開く)')))));
  }

  // ---- 描画 ----
  let saved = null; // 詳細のページに移る前の、全体図のスクロール位置(戻ったときに戻す)

  // 開いた詳細が横にはみ出していたら、見える位置まで横にだけ動かす(縦は動かさない)
  function revealFocus(overview) {
    const el = state.step && document.getElementById('step-' + state.step);
    if (!el) return;
    const pr = el.getBoundingClientRect();
    const sr = overview.getBoundingClientRect();
    if (pr.right > sr.right - 8) overview.scrollLeft += pr.right - sr.right + 16;
    if (pr.left < sr.left + 8) overview.scrollLeft -= sr.left - pr.left + 16;
  }

  function render() {
    const overview = document.getElementById('overview');
    const page = document.getElementById('detail-page');
    for (const a of guide.axes) document.getElementById('axis-' + a.id).value = state.frame[a.id];
    const legendPlus = document.querySelector('#legend-list [data-legend="plus"] .legend-text');
    const plus = guide.legend.find((l) => l.form === 'plus');
    if (legendPlus && plus) legendPlus.textContent = WIDE.matches ? plus.text : (plus.textNarrow || plus.text);

    const wasPage = !page.hidden;
    const asPage = !WIDE.matches && state.step;
    const keep = pendingKeep || { y: window.scrollY, left: overview.scrollLeft };
    pendingKeep = null;
    if (asPage && !wasPage && !overview.hidden) saved = keep;

    document.getElementById('legend').hidden = !!asPage;
    document.getElementById('scroll-hint').hidden = !!asPage;
    overview.hidden = !!asPage;
    page.hidden = !asPage;
    if (asPage) {
      const stepChanged = page.dataset.step !== state.step;
      buildPage();
      page.dataset.step = state.step;
      // 別のページに移ったので、詳細ページの先頭(戻るリンクと見出し)が窓の上端に来るようにする。タイトルや設定は、上へスクロールすれば見える
      if (!wasPage || stepChanged) window.scrollTo(0, window.scrollY + page.getBoundingClientRect().top);
    } else {
      // 作り直す間に、ページの高さが縮んでスクロール位置が動かないようにする
      overview.style.minHeight = overview.offsetHeight + 'px';
      overview.replaceChildren(buildMap());
      overview.style.minHeight = '';
      observe();
      const to = wasPage && saved ? saved : keep;
      saved = null;
      window.scrollTo(0, to.y);
      overview.scrollLeft = to.left;
      revealFocus(overview);
    }
    applyVisibility();
    drawArrows();
  }

  let ro = null;
  function observe() {
    if (!window.ResizeObserver) return;
    if (ro) ro.disconnect();
    ro = new ResizeObserver(() => drawArrows());
    ro.observe(document.getElementById('map'));
  }

  window.addEventListener('hashchange', () => { readHash(); render(); });
  window.addEventListener('resize', drawArrows);
  WIDE.addEventListener('change', render);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.step) writeHash({ step: null }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawArrows);

  initStatic();
  readHash();
  render();
})();
