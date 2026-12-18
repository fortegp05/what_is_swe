'use strict';
// arrows.js の経路計算のテスト(DOM なし)。実行: node tools/test_arrows.js
const assert = require('assert');
const { computeEdge } = require('../arrows.js');

const B = { right: 1000, top: 0, bottom: 800 };
const axisAligned = (pts) => pts.every((p, i) => i === 0 || Math.abs(p.x - pts[i - 1].x) < 0.01 || Math.abs(p.y - pts[i - 1].y) < 0.01);
const R = (left, top, right, bottom) => ({ left, top, right, bottom });
const right2left = { fromSide: 'right', toSide: 'left' };

// 高さがそろっている: まっすぐ
let r = computeEdge(right2left, { from: R(0, 0, 100, 100), to: R(140, 0, 240, 100) }, B);
assert.strictEqual(r.points.length, 2);
assert.strictEqual(r.points[0].y, r.points[1].y);

// 相手の箱が背が高く、自分の高さが相手の範囲に入る: 同じ高さでまっすぐ(斜めにしない)
r = computeEdge(right2left, { from: R(0, 0, 64, 120), to: R(108, 0, 1100, 500) }, B);
assert.strictEqual(r.points.length, 2);
assert.strictEqual(r.points[0].y, r.points[1].y, '同じ高さでつなぐ');
assert.ok(r.points[1].y >= 0 && r.points[1].y <= 500);

// 逆向き(背の高い箱から出る): 相手の高さに合わせる
r = computeEdge(right2left, { from: R(0, 0, 1000, 500), to: R(1044, 0, 1108, 120) }, B);
assert.strictEqual(r.points[0].y, r.points[1].y);

// 範囲が重ならない: 間で直角に曲げる(斜めにならない)
r = computeEdge(right2left, { from: R(0, 0, 100, 100), to: R(144, 300, 244, 400) }, B);
assert.strictEqual(r.points.length, 4);
assert.ok(axisAligned(r.points), '直角');
assert.ok(r.points[1].x > 100 && r.points[1].x < 144, '隙間の中で曲がる');

// 縦向きでも同じ
r = computeEdge({ fromSide: 'bottom', toSide: 'top' }, { from: R(0, 0, 100, 100), to: R(300, 160, 400, 260) }, B);
assert.ok(axisAligned(r.points) && r.points.length === 4);
r = computeEdge({ fromSide: 'bottom', toSide: 'top' }, { from: R(0, 0, 100, 100), to: R(0, 160, 100, 260) }, B);
assert.strictEqual(r.points.length, 2);

// ループは、図の右側と上下の外を回る
r = computeEdge({ route: 'loop-bottom' }, { from: R(900, 300, 1000, 400), to: R(10, 300, 110, 400) }, B);
assert.ok(axisAligned(r.points));
assert.ok(r.points[1].x > B.right && r.points[2].y > B.bottom);
console.log('OK: arrows.js');
