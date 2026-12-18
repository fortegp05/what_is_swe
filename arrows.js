'use strict';
// 矢印の経路を、箱の位置(矩形)から計算する。DOM に依存しない純関数なので、Node でもテストできる。
// rect は { left, top, right, bottom }(同じ座標系)。戻り値の points は折れ線の頂点、label は文字の位置。
(function () {
  function anchor(rect, side, dy = 0) {
    const cx = (rect.left + rect.right) / 2;
    const cy = (rect.top + rect.bottom) / 2 + dy;
    switch (side) {
      case 'left': return { x: rect.left, y: cy };
      case 'right': return { x: rect.right, y: cy };
      case 'top': return { x: cx, y: rect.top };
      case 'bottom': return { x: cx, y: rect.bottom };
      default: throw new Error('unknown side: ' + side);
    }
  }

  // edge: guide.edges の1件。rects: { from, to }。bounds: { right(レイヤー群の右端), top(最上段の上端), bottom(最下段の下端) }
  function computeEdge(edge, rects, bounds) {
    const route = edge.route || 'straight';
    const f = rects.from;
    const t = rects.to;
    if (route === 'loop-bottom') {
      const a = anchor(f, 'right', 12);
      const b = anchor(t, 'bottom');
      const xr = bounds.right + 18;
      const yb = bounds.bottom + 30;
      return {
        points: [a, { x: xr, y: a.y }, { x: xr, y: yb }, { x: b.x, y: yb }, b],
        label: { x: (xr + b.x) / 2, y: yb },
      };
    }
    if (route === 'loop-top') {
      const a = anchor(f, 'right', -12);
      const b = anchor(t, 'top');
      const xr = bounds.right + 18;
      const yt = bounds.top - 30;
      return {
        points: [a, { x: xr, y: a.y }, { x: xr, y: yt }, { x: b.x, y: yt }, b],
        label: { x: (xr + b.x) / 2, y: yt },
      };
    }
    const a = anchor(f, edge.fromSide);
    const b = anchor(t, edge.toSide);
    if (route === 'elbow') {
      const ym = (a.y + b.y) / 2;
      return { points: [a, { x: a.x, y: ym }, { x: b.x, y: ym }, b], label: null };
    }
    // 端がずれているとき、線を斜めにしない。相手の箱の範囲に入るなら、その高さ(幅)でつなぐ。入らないなら、間で直角に曲げる。
    const M = 8;
    if (edge.fromSide === 'left' || edge.fromSide === 'right') {
      if (Math.abs(a.y - b.y) > 1) {
        if (a.y >= t.top + M && a.y <= t.bottom - M) b.y = a.y;
        else if (b.y >= f.top + M && b.y <= f.bottom - M) a.y = b.y;
        else {
          const xm = (a.x + b.x) / 2;
          return { points: [a, { x: xm, y: a.y }, { x: xm, y: b.y }, b], label: null };
        }
      }
    } else if (Math.abs(a.x - b.x) > 1) {
      if (a.x >= t.left + M && a.x <= t.right - M) b.x = a.x;
      else if (b.x >= f.left + M && b.x <= f.right - M) a.x = b.x;
      else {
        const ym = (a.y + b.y) / 2;
        return { points: [a, { x: a.x, y: ym }, { x: b.x, y: ym }, b], label: null };
      }
    }
    return { points: [a, b], label: null };
  }

  // 折れ線を、角を丸めた SVG の path にする
  function toPath(points, radius = 10) {
    if (points.length < 2) return '';
    let d = `M${points[0].x},${points[0].y}`;
    for (let i = 1; i < points.length - 1; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const len1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const len2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const r = Math.min(radius, len1 / 2, len2 / 2);
      const s = { x: p1.x - ((p1.x - p0.x) / len1) * r, y: p1.y - ((p1.y - p0.y) / len1) * r };
      const e = { x: p1.x + ((p2.x - p1.x) / len2) * r, y: p1.y + ((p2.y - p1.y) / len2) * r };
      d += ` L${s.x},${s.y} Q${p1.x},${p1.y} ${e.x},${e.y}`;
    }
    const last = points[points.length - 1];
    return d + ` L${last.x},${last.y}`;
  }

  const api = { anchor, computeEdge, toPath };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (self.SWE = self.SWE || {}).arrows = api;
})();
