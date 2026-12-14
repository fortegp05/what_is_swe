'use strict';
// データ(data/)が、壁打ちのホワイトボードの書き出しと同じ文言・つながりかを照合する。
// 実行: node tools/test_data.js
// docs/whiteboard-export.json は公開しない(.gitignore)ので、無いときは照合せずに終わる(終了コード 0)。
const fs = require('fs');
const path = require('path');
const guide = require('../data/guide.js');
const details = require('../data/details.js');

const wbPath = path.resolve(__dirname, '..', 'docs', 'whiteboard-export.json');
if (!fs.existsSync(wbPath)) { console.log('SKIP: docs/whiteboard-export.json がありません(公開リポジトリには含めません)'); process.exit(0); }
const wb = JSON.parse(fs.readFileSync(wbPath, 'utf8'));
const E = wb.elements;
const norm = (s) => s.normalize('NFKC').replace(/\s+/g, '');

// データの文字列をすべて集める
const have = new Set();
const vpLabel = new Map(guide.viewpoints.map((v) => [v.id, v.label]));
(function walk(o, key) {
  if (typeof o === 'string') { if (key !== 'id' && key !== 'vp') have.add(norm(o)); return; }
  if (Array.isArray(o)) return o.forEach((x) => walk(x, key));
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, k);
})({ guide, details });
for (const l of vpLabel.values()) have.add(norm('#' + l));
for (const l of guide.layers) have.add(norm(`${l.name}(${l.sub})`));
for (const d of Object.values(details)) for (const f of d.frames) have.add(norm(`${f.label}(${f.example})`));
for (const b of guide.brackets) have.add(norm(`#${vpLabel.get(b.vp)}${b.text}`));

const lines = (text) => text.split('\n').map((l) => l.trim().replace(/^- /, '').replace(/\*\*/g, '').replace(/`/g, '')
  .replace(/^\[(.*?)\]\(.*?\)$/, '$1').replace(/^＋\s*/, '').trim()).filter(Boolean);

const SKIP = new Set(['e1', 'e2', 'e3', 'e55', 'e56', 'e57', 'e58', 'e59', 'e60', 'e92', 'e38', 'e39', 'e40', 'e41', 'e42', 'e67', 'e93', 'e68', 'e69']);
const miss = [];
let checked = 0;
for (const [id, e] of Object.entries(E)) {
  if (SKIP.has(id) || !e.text || e.type === 'arrow' || e.type === 'stroke') continue;
  if (id === 'mxguhedr-3e551') { checked++; if (!have.has(norm(e.text))) miss.push(`${id}: ${e.text}`); continue; }
  for (const l of lines(e.text)) { checked++; if (!have.has(norm(l))) miss.push(`${id}: ${l}`); }
}

// つながり(矢印)の照合: ホワイトボードの p1 の矢印と guide.edges
const nameOf = (id) => lines(E[id].text)[0];
const stepName = new Map(guide.steps.map((s) => [s.id, s.name]));
const wantEdges = Object.values(E).filter((e) => e.type === 'arrow' && !e.page && !(e.from.startsWith('e9') && false))
  .map((e) => `${nameOf(e.from)}→${nameOf(e.to)}${e.head === 'both' ? '(両方向)' : ''}${e.dash ? '(点線)' : ''}`).sort();
const haveEdges = guide.edges.map((e) => `${stepName.get(e.from)}→${stepName.get(e.to)}${e.head === 'both' ? '(両方向)' : ''}${e.dash ? '(点線)' : ''}`).sort();
const edgeMiss = wantEdges.filter((x) => !haveEdges.includes(x)).map((x) => 'ホワイトボードにあるがデータにない矢印: ' + x)
  .concat(haveEdges.filter((x) => !wantEdges.includes(x)).map((x) => 'データにあるがホワイトボードにない矢印: ' + x));

// p2 の流れ(工程の順)と、くり返しの点線
const p2 = Object.values(E).filter((e) => e.page === 'p2' && e.type === 'arrow');
const pairs = p2.map((e) => `${nameOf(e.from)}→${nameOf(e.to)}`);
const dataPairs = [];
for (const f of details['design-dev'].frames) {
  f.steps.forEach((s, i) => { if (i > 0) dataPairs.push(`${f.steps[i - 1].name}→${s.name}`); });
  if (f.loop) dataPairs.push(`${f.steps[f.steps.length - 1].name}→${f.steps[0].name}`);
}
const flowMiss = pairs.filter((x) => !dataPairs.includes(x)).concat(dataPairs.filter((x) => !pairs.includes(x))).map((x) => '詳細の流れが違う: ' + x);

// 観点の数(ホワイトボードの「人」の箱は、AI活用を除いて同じ)
const people = guide.layers.flatMap((l) => l.people.map((p) => p.label)).filter((l) => l !== 'AI活用');
const wbPeople = ['e44', 'e4', 'e64', 'e5', 'e65', 'e66', 'e72'].map((i) => E[i].text);
const peopleMiss = wbPeople.filter((t) => !people.includes(t)).map((t) => '人の観点がない: ' + t);

const all = miss.concat(edgeMiss, flowMiss, peopleMiss);
console.log(`文言 ${checked} 行、矢印 ${wantEdges.length} 本、詳細の流れ ${pairs.length} 本を照合`);
if (all.length) { console.log('NG\n' + all.join('\n')); process.exit(1); }
console.log('OK: ホワイトボードと一致');
