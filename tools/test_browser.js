'use strict';
// 画面のテスト。Chrome で実際に開き、箱の重なり・文字の切れ・矢印のつながり・観点の切り替え・幅ごとの表示を測る。
// 実行: node tools/test_browser.js [--shots 出力フォルダ](公開サイトを測るとき: SWE_URL=https://.../ node tools/test_browser.js)
// 見た目(色、余白、読みやすさ)は測れないので、スクリーンショットで目視する(--shots)。スマホ実機の確認は別に行う。
const path = require('path');
const { launch } = require('./cdp.js');

// 環境変数 SWE_URL に公開 URL(末尾の / まで)を入れると、公開されたサイトを測る。既定は手元の index.html
const URL = process.env.SWE_URL || 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
const shotsDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;

// 画面の中で測る。違反の文字列の配列を返す。
const MEASURE = `(() => {
  const out = [];
  const guide = window.SWE.guide;
  const vis = (e) => e.offsetParent !== null;
  const map = document.getElementById('map');
  if (!map || !vis(map)) return { skipped: true, out };
  const mr = map.getBoundingClientRect();
  const rel = (el) => { const r = el.getBoundingClientRect(); return { left: r.left - mr.left, top: r.top - mr.top, right: r.right - mr.left, bottom: r.bottom - mr.top }; };
  const dist = (p, r) => Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom));
  const inside = (p, r, m) => p.x > r.left + m && p.x < r.right - m && p.y > r.top + m && p.y < r.bottom - m;
  const steps = [...map.querySelectorAll('[data-step]')];
  const rects = new Map(steps.map((s) => [s.dataset.step, rel(s)]));

  // 1. 工程の箱が重ならない
  for (let i = 0; i < steps.length; i++) for (let j = i + 1; j < steps.length; j++) {
    const a = rel(steps[i]), b = rel(steps[j]);
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 1 && h > 1) out.push('箱が重なる: ' + steps[i].dataset.step + ' と ' + steps[j].dataset.step);
  }
  // 2. 文字が箱から切れない
  document.querySelectorAll('.step, .lane-box, .sub-step, .tag, .ai-block, .bracket-text').forEach((e) => {
    if (!vis(e)) return;
    if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push('文字が切れる: ' + e.className + ' ' + (e.textContent || '').slice(0, 14));
  });
  // 3. タグが親の箱からはみ出さない
  document.querySelectorAll('.step .tag').forEach((t) => {
    if (!vis(t)) return;
    const p = t.closest('.step').getBoundingClientRect(), r = t.getBoundingClientRect();
    if (r.left < p.left - 0.5 || r.right > p.right + 0.5) out.push('タグがはみ出す: ' + t.textContent);
  });
  // 4. 矢印: 全部ある、両端が箱に接している、途中で別の箱を横切らない、図の外へ出ない
  const paths = [...map.querySelectorAll('svg.arrows path.edge')];
  if (paths.length !== guide.edges.length) out.push('矢印の数が違う: ' + paths.length + ' / ' + guide.edges.length);
  for (const p of paths) {
    const e = guide.edges.find((x) => x.id === p.dataset.edge);
    const len = p.getTotalLength();
    const from = rects.get(e.from), to = rects.get(e.to);
    if (!from || !to) { out.push('矢印の端の箱がない: ' + e.id); continue; }
    const s = p.getPointAtLength(0), t = p.getPointAtLength(len);
    if (dist(s, from) > 2) out.push('矢印の始点が箱から離れる: ' + e.id + ' ' + dist(s, from).toFixed(1));
    if (dist(t, to) > 2) out.push('矢印の終点が箱から離れる: ' + e.id + ' ' + dist(t, to).toFixed(1));
    let last = null;
    for (const sg of p.getAttribute('d').match(/[MLQ][^MLQ]*/g)) {
      const n = sg.slice(1).trim().split(/[ ,]+/).map(Number);
      if (sg[0] === 'M') last = { x: n[0], y: n[1] };
      else if (sg[0] === 'L') { const q = { x: n[0], y: n[1] }; if (Math.abs(q.x - last.x) > 0.5 && Math.abs(q.y - last.y) > 0.5) out.push('矢印が斜め: ' + e.id); last = q; }
      else last = { x: n[2], y: n[3] };
    }
    for (let d = 6; d < len - 6; d += 4) {
      const q = p.getPointAtLength(d);
      if (q.x < -1 || q.y < -1 || q.x > mr.width + 1 || q.y > mr.height + 1) { out.push('矢印が図の外へ出る: ' + e.id); break; }
      const hit = [...rects].find(([id, r]) => id !== e.from && id !== e.to && inside(q, r, 3));
      if (hit) { out.push('矢印が箱を横切る: ' + e.id + ' が ' + hit[0]); break; }
    }
  }
  // 5. 矢印の文字が箱と重ならない・図の外へ出ない
  map.querySelectorAll('svg.arrows text').forEach((t) => {
    const b = t.getBBox();
    const r = { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height };
    if (r.left < 0 || r.top < 0 || r.right > mr.width) out.push('矢印の文字が図の外: ' + t.textContent);
    for (const [id, s] of rects) {
      if (Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1) out.push('矢印の文字が箱と重なる: ' + t.textContent + ' と ' + id);
    }
  });
  return { skipped: false, out, steps: steps.length, paths: paths.length };
})()`;

console.log('対象: ' + URL);
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok });
  console.log((ok ? 'OK   ' : 'NG   ') + name + (ok ? '' : ' → ' + detail));
}
async function measure(b, name) {
  const r = await b.eval(MEASURE);
  if (r.skipped) { check(name + ' (測る図が表示されていない)', false, '図が非表示'); return; }
  check(`${name} [工程${r.steps}・矢印${r.paths}]`, r.out.length === 0, r.out.slice(0, 6).join(' / '));
}
const pageOverflow = (b) => b.eval('document.documentElement.scrollWidth <= window.innerWidth + 1');
const shot = async (b, name) => { if (shotsDir) await b.screenshot(path.join(shotsDir, name + '.png')); };

(async () => {
  const b = await launch();
  try {
    // ---- 広い画面(1500px) ----
    await b.open(URL, { width: 1500, height: 1000 });
    await measure(b, '広い画面: 全体図');
    check('広い画面: ページ全体が横にはみ出さない', await pageOverflow(b), '横スクロールが出る');
    check('既定は閉じた状態(詳細は閉じ、観点のパネルも閉じている)', await b.eval(`!document.querySelector('.step.focused') && document.getElementById('vp-box').open === false`), '開いている');
    await shot(b, 'wide-overview');

    // 観点ごとのチェックボックス: 切ると隠れる、戻すと出る、そのたびに図が崩れない
    const vps = await b.eval('window.SWE.guide.viewpoints.map((v) => v.id)');
    for (const id of vps) {
      const n = await b.eval(`[...document.querySelectorAll('[data-vp="${id}"]')].filter((e) => !e.closest('.vp-list')).length`);
      await b.eval(`(() => { const c = document.querySelector('[data-vp-toggle="${id}"]'); c.checked = false; c.dispatchEvent(new Event('change')); })()`);
      const hidden = await b.eval(`[...document.querySelectorAll('[data-vp="${id}"]')].filter((e) => !e.closest('.vp-list') && e.hidden).length`);
      check(`観点「${id}」を切ると ${n} 個の要素が隠れる`, n > 0 && hidden === n, `対象${n}・隠れた${hidden}`);
      await measure(b, `観点「${id}」を非表示にした図`);
      await b.eval(`(() => { const c = document.querySelector('[data-vp-toggle="${id}"]'); c.checked = true; c.dispatchEvent(new Event('change')); })()`);
      const shown = await b.eval(`[...document.querySelectorAll('[data-vp="${id}"]')].filter((e) => !e.closest('.vp-list') && e.hidden).length`);
      check(`観点「${id}」を戻すと全部出る`, shown === 0, `${shown} 個が隠れたまま`);
    }
    // 全部切る
    await b.eval(`document.querySelectorAll('[data-vp-toggle]').forEach((c) => { c.checked = false; c.dispatchEvent(new Event('change')); })`);
    await measure(b, '観点を全部切った図');
    await shot(b, 'wide-all-off');
    await b.eval(`document.querySelectorAll('[data-vp-toggle]').forEach((c) => { c.checked = true; c.dispatchEvent(new Event('change')); })`);

    // ---- 詳細を開く(広い画面) ----
    await b.hash('step=design-dev');
    check('広い画面: 詳細が工程の位置で開く', await b.eval(`!!document.querySelector('.step.focused[data-step="design-dev"] .detail')`), '開かない');
    check('広い画面: 開いた工程以外は細い箱になる', await b.eval(`document.querySelectorAll('.step.compact').length === ${'document.querySelectorAll(\'[data-step]\').length - 1'}`), '細くならない');
    await measure(b, '広い画面: 詳細を開いた図(計画的)');
    check('計画的: 基本設計〜実装が出る', await b.eval(`['基本設計','機能設計','詳細設計','実装'].every((n) => [...document.querySelectorAll('.sub-step h3')].some((h) => h.textContent === n))`), '足りない');
    await shot(b, 'wide-focus-planned');
    await b.eval(`(() => { const s = document.getElementById('axis-approach'); s.value = 'exploratory'; s.dispatchEvent(new Event('change')); })()`);
    await b.eval('new Promise((r) => setTimeout(r, 400))');
    check('進め方を探索的にすると中身が変わる', await b.eval(`['小さく設計','作る','見せる','つなぐ'].every((n) => [...document.querySelectorAll('.sub-step h3')].some((h) => h.textContent === n)) && !!document.querySelector('.detail-loop')`), '変わらない');
    await measure(b, '広い画面: 詳細を開いた図(探索的)');
    await shot(b, 'wide-focus-exploratory');
    // AI活用を切ると、詳細の中のAI活用も隠れる
    await b.eval(`(() => { const c = document.querySelector('[data-vp-toggle="ai"]'); c.checked = false; c.dispatchEvent(new Event('change')); })()`);
    check('AI活用を切ると、詳細の中のAI活用も隠れる', await b.eval(`[...document.querySelectorAll('.ai-block')].every((e) => e.hidden)`), '隠れない');
    await b.eval(`(() => { const c = document.querySelector('[data-vp-toggle="ai"]'); c.checked = true; c.dispatchEvent(new Event('change')); })()`);
    // 閉じる
    await b.eval(`document.querySelector('.close-btn').click()`);
    await b.eval('new Promise((r) => setTimeout(r, 400))');
    check('閉じると全体図に戻る(進め方の選択は残る)', await b.eval(`!document.querySelector('.step.focused') && !location.hash.includes('step=')`), 'hash=' + await b.eval('location.hash'));

    // ---- 開閉してもスクロール位置が動かない(広い画面、窓を低くして縦にスクロールできる状態で) ----
    await b.open(URL, { width: 1500, height: 700 });
    await b.eval('window.scrollTo(0, 420)');
    const y0 = await b.eval('window.scrollY');
    check('(前提)窓を低くして縦にスクロールできる', y0 > 300, 'scrollY=' + y0);
    await b.eval(`document.querySelector('button.step[data-step="design-dev"]').click()`);
    await b.eval('new Promise((r) => setTimeout(r, 500))');
    check('詳細を開いても縦のスクロール位置が動かない', (await b.eval('window.scrollY')) === y0, `前${y0}→後${await b.eval('window.scrollY')}`);
    check('開いた詳細が、横にはみ出さず見える', await b.eval(`(() => { const p = document.getElementById('step-design-dev').getBoundingClientRect(); const s = document.getElementById('overview').getBoundingClientRect(); return p.left >= s.left - 1 && p.right <= s.right + 1; })()`), '見切れる');
    await b.eval(`document.querySelector('.close-btn').click()`);
    await b.eval('new Promise((r) => setTimeout(r, 500))');
    check('閉じても縦のスクロール位置が動かない', (await b.eval('window.scrollY')) === y0, `前${y0}→後${await b.eval('window.scrollY')}`);
    // ファーストビュー(参考値。窓 1920×950 のとき、図の下端がどこか)
    await b.open(URL, { width: 1920, height: 950 });
    const bottom = await b.eval(`Math.round(document.getElementById('map').getBoundingClientRect().bottom)`);
    console.log(`参考: 窓 1920×950 で、図の下端は ${bottom}px(窓の高さ 950px)${bottom <= 950 ? ' → 図が1画面に収まる' : ' → 収まらない'}`);

    // ---- やや狭い画面(1100px) ----
    await b.open(URL, { width: 1100, height: 900 });
    await measure(b, '1100px: 全体図');
    check('1100px: ページ全体が横にはみ出さない', await pageOverflow(b), '横スクロールが出る');

    // ---- スマホ幅(390px、実機に近い設定) ----
    await b.open(URL, { width: 390, height: 844, mobile: true });
    check('スマホ幅: ページ全体が横にはみ出さない', await pageOverflow(b), 'scrollWidth=' + await b.eval('document.documentElement.scrollWidth'));
    check('スマホ幅: 全体図は枠の中で横にスクロールできる', await b.eval(`(() => { const s = document.getElementById('overview'); return s.scrollWidth > s.clientWidth; })()`), 'スクロールできない');
    await measure(b, 'スマホ幅: 全体図');
    await shot(b, 'phone-overview');
    check('スマホ幅: 詳細のある箱は「詳細ページへ ›」の表示で、「＋」は出ない', await b.eval(`(() => { const e = document.querySelector('button.step[data-step="design-dev"]'); return e.classList.contains('to-page') && e.querySelector('.go').textContent === '詳細ページへ ›' && getComputedStyle(e.querySelector('.name'), '::before').content === 'none' && getComputedStyle(e.querySelector('.go')).display !== 'none'; })()`), '表示が違う');
    check('スマホ幅: 凡例も「ページに移る」の説明になる', await b.eval(`document.querySelector('#legend-list [data-legend="plus"]').textContent.includes('詳細のページに移ります')`), await b.eval(`document.querySelector('#legend-list [data-legend="plus"]').textContent`));
    await b.eval('window.scrollTo(0, 260)');
    const phoneY = await b.eval('window.scrollY');
    await b.eval(`document.querySelector('button.step[data-step="design-dev"]').click()`);
    await b.eval('new Promise((r) => setTimeout(r, 500))');
    const pageTop = await b.eval(`Math.round(document.getElementById('detail-page').getBoundingClientRect().top) || 0`); // -0 は通信で消えるので || 0
    check('スマホ幅: 詳細ページの先頭(戻るリンクと見出し)が窓の上端に来る', Math.abs(pageTop) <= 1, 'ページ先頭の位置=' + pageTop);
    check('スマホ幅: 見出し「設計・開発の中身」が最初の画面に見える', await b.eval(`(() => { const r = document.querySelector('#detail-page h2').getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; })()`), '見えない');
    check('スマホ幅: 詳細は別ページで表示される', await b.eval(`!document.getElementById('detail-page').hidden && document.getElementById('overview').hidden`), '切り替わらない');
    check('スマホ幅: 詳細ページでページ全体が横にはみ出さない', await pageOverflow(b), 'scrollWidth=' + await b.eval('document.documentElement.scrollWidth'));
    check('スマホ幅: 戻るリンクと前後の工程がある', await b.eval(`!!document.querySelector('#detail-page a[href="#"]') && document.querySelectorAll('#detail-page .detail-nav > span').length === 3`), 'ない');
    const clipped = await b.eval(`[...document.querySelectorAll('#detail-page .sub-step, #detail-page .lane-box, #detail-page .tag, #detail-page .ai-block')].filter((e) => e.scrollWidth > e.clientWidth + 1).length`);
    check('スマホ幅: 詳細ページで文字が切れない', clipped === 0, clipped + ' 個');
    await shot(b, 'phone-detail');
    // 戻る: ハッシュを空にすると全体図に戻る
    await b.hash('');
    check('スマホ幅: 戻ると全体図が出る', await b.eval(`document.getElementById('detail-page').hidden && !document.getElementById('overview').hidden`), '戻らない');
    check('スマホ幅: 戻ると、移る前のスクロール位置に戻る', (await b.eval('window.scrollY')) === phoneY, `移る前${phoneY}→戻った後${await b.eval('window.scrollY')}`);

    // ---- キーボード操作(実際のキー入力) ----
    await b.open(URL, { width: 1500, height: 1000 });
    let reached = false;
    for (let i = 0; i < 80 && !reached; i++) {
      await b.press('Tab');
      reached = await b.eval(`document.activeElement && document.activeElement.dataset && document.activeElement.dataset.step === 'design-dev'`);
    }
    check('キーボード: Tab で「設計・開発」の箱に移れる', reached, '80回 Tab を押しても届かない');
    await b.press('Enter');
    await b.eval('new Promise((r) => setTimeout(r, 400))');
    check('キーボード: Enter で詳細が開く', await b.eval(`!!document.querySelector('.step.focused .detail')`), '開かない');
    check('キーボード: 開いた詳細の「閉じる」ボタンに Tab で移れる', await (async () => { for (let i = 0; i < 20; i++) { if (await b.eval(`document.activeElement.classList.contains('close-btn')`)) return true; await b.press('Tab'); } return false; })(), '届かない');
    await b.press('Escape');
    await b.eval('new Promise((r) => setTimeout(r, 400))');
    check('キーボード: Escape で詳細が閉じる', await b.eval(`!document.querySelector('.step.focused')`), '閉じない');
    // チェックボックスは、フォーカスして Space で切り替えられる(標準の input)
    check('キーボード: 観点のチェックボックスは標準の input で、Tab の順に入る', await b.eval(`[...document.querySelectorAll('[data-vp-toggle]')].every((c) => c.tagName === 'INPUT' && c.type === 'checkbox' && c.tabIndex >= 0)`), '標準でない');

    // ---- 現状表示・一覧・ライセンス表示 ----
    await b.open(URL, { width: 1500, height: 1000 });
    check('現状表示が出る', (await b.eval(`document.getElementById('status').textContent`)) === 'v1: 詳細は設計・開発のみ', await b.eval(`document.getElementById('status').textContent`));
    const nPending = await b.eval('window.SWE.pending.items.length');
    check('未反映項目の一覧が全件出る', await b.eval(`document.querySelectorAll('#pending li').length === ${nPending}`), '件数が合わない');
    check('「入れてほしい」のリンクが全件ある', await b.eval(`[...document.querySelectorAll('#pending .item-link')].every((a) => a.href.startsWith('https://github.com/fortegp05/what_is_swe/issues/new?title='))`), 'リンクが違う');
    const ext = await b.eval(`(() => { const all = [...document.querySelectorAll('a[href]')].filter((a) => new URL(a.href).origin !== location.origin); return { n: all.length, bad: all.filter((a) => !(a.target === '_blank' && /noopener/.test(a.rel))).map((a) => a.href.slice(0, 50)) }; })()`);
    check(`外部へのリンク ${ext.n} 件は、すべて新しいタブで開く(target=_blank、rel に noopener)`, ext.n === nPending + 3 && ext.bad.length === 0, `想定${nPending + 3}件、実際${ext.n}件、条件外: ${ext.bad.join(' / ')}`);
    check('同じページ内のリンクは、新しいタブで開かない', await b.eval(`[...document.querySelectorAll('a[href^="#"]')].every((a) => a.target !== '_blank')`), '開いてしまう');
    check('フッターに著作権表示がある', await b.eval(`document.querySelector('.site-foot').textContent.includes('© 2026 FORTE')`), 'ない');
    check('ボタンの工程は、詳細のある工程だけ', await b.eval(`[...document.querySelectorAll('button.step')].map((e) => e.dataset.step).join() === 'design-dev'`), await b.eval(`[...document.querySelectorAll('button.step')].map((e) => e.dataset.step).join()`));
  } finally {
    await b.close();
  }
  const ng = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - ng} 件 OK、${ng} 件 NG`);
  process.exit(ng ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
