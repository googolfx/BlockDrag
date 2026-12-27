/* 규칙 엔진. 화면·소리와 무관한 순수 로직이라 Node에서도 그대로 테스트합니다.
   좌표: x는 왼쪽부터, y는 바닥(0)부터 위로. */
(function (root) {
  const CAGE = 'CAGE';
  const SHAPES = {
    I: ['1111'], O: ['11', '11'], T: ['010', '111'], S: ['011', '110'],
    Z: ['110', '011'], J: ['100', '111'], L: ['001', '111'],
  };
  function shapeCells(type) {
    const rows = SHAPES[type], h = rows.length, out = [];
    rows.forEach((r, i) => [...r].forEach((c, x) => { if (c === '1') out.push([x, h - 1 - i]); }));
    return out;
  }
  function box(cells) {
    let x0 = 99, y0 = 999, x1 = -1, y1 = -1;
    for (const [x, y] of cells) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function normalize(cells) { const b = box(cells); return cells.map(([x, y]) => [x - b.x0, y - b.y0]); }
  function turn(cells, dir) { // dir 1 = 시계 방향
    return normalize(cells.map(([x, y]) => (dir > 0 ? [y, -x] : [-y, x])));
  }
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Board {
    constructor(width, opts = {}) {
      this.w = width;
      this.push = opts.push !== false;
      this.rotateFragments = !!opts.rotateFragments;
      this.pieces = new Map();
      this.nextId = 1;
      this.grid = [];   // grid[y*w+x] = 조각 id 또는 0
    }
    clone() {
      const b = new Board(this.w, this);
      b.nextId = this.nextId;
      for (const p of this.pieces.values()) b.pieces.set(p.id, { id: p.id, type: p.type, whole: p.whole, cells: p.cells });
      b.grid = this.grid.slice();
      return b;
    }
    at(x, y) { return this.grid[y * this.w + x] || 0; }
    _erase(p) { for (const [x, y] of p.cells) this.grid[y * this.w + x] = 0; }
    _draw(p) { for (const [x, y] of p.cells) this.grid[y * this.w + x] = p.id; }
    add(type, cells, whole = true) {
      const p = { id: this.nextId++, type, whole, cells: cells.map((c) => [c[0], c[1]]) };
      this.pieces.set(p.id, p); this._draw(p);
      return p;
    }
    fits(cells, ignoreId = 0) {
      return cells.every(([x, y]) => {
        if (x < 0 || x >= this.w || y < 0) return false;
        const o = this.at(x, y);
        return !o || o === ignoreId;
      });
    }
    top() { let t = 0; for (const p of this.pieces.values()) for (const c of p.cells) if (c[1] + 1 > t) t = c[1] + 1; return t; }
    cage() { for (const p of this.pieces.values()) if (p.type === CAGE) return p; return null; }
    cageLanded() { const c = this.cage(); return !!c && c.cells.some((k) => k[1] === 0); }

    /* id를 dx로 한 칸 옮길 때 함께 움직이는 조각들. 불가능하면 null */
    group(id, dx) {
      const first = this.pieces.get(id);
      if (!first || first.type === CAGE) return null;
      const set = new Set([id]), stack = [first];
      while (stack.length) {
        for (const [x, y] of stack.pop().cells) {
          const nx = x + dx;
          if (nx < 0 || nx >= this.w) return null;
          const o = this.at(nx, y);
          if (o && !set.has(o)) {
            const q = this.pieces.get(o);
            if (!this.push || q.type === CAGE) return null;
            set.add(o); stack.push(q);
          }
        }
      }
      return set;
    }
    _shift(ids, dx, dy) {
      const ps = [...ids].map((i) => this.pieces.get(i));
      ps.forEach((p) => this._erase(p));
      ps.forEach((p) => { p.cells = p.cells.map(([x, y]) => [x + dx, y + dy]); });
      ps.forEach((p) => this._draw(p));
    }
    slide(id, dx) { const g = this.group(id, dx); if (g) this._shift(g, dx, 0); return g; }

    canRotate(id) {
      const p = this.pieces.get(id);
      return !!p && p.type !== CAGE && p.type !== 'O' && (p.whole || this.rotateFragments);
    }
    rotate(id, dir) {
      if (!this.canRotate(id)) return false;
      const p = this.pieces.get(id), b = box(p.cells), t = turn(p.cells, dir), tb = box(t);
      const ox = b.x0 + Math.floor((b.w - tb.w) / 2);
      for (const [kx, ky] of [[0, 0], [-dir, 0], [dir, 0], [0, 1], [0, -1]]) {
        const cells = t.map(([x, y]) => [x + ox + kx, y + b.y0 + ky]);
        if (this.fits(cells, id)) { this._erase(p); p.cells = cells; this._draw(p); return true; }
      }
      return false;
    }

    /* 바닥이나 받쳐진 조각 위에 있지 않은 조각을 모두 한 칸 내림. 움직인 id 목록 반환 */
    fallOnce() {
      const held = new Set(), stack = [];
      for (const p of this.pieces.values()) if (p.cells.some((c) => c[1] === 0)) { held.add(p.id); stack.push(p); }
      while (stack.length) {
        for (const [x, y] of stack.pop().cells) {
          const o = this.at(x, y + 1);
          if (o && !held.has(o)) { held.add(o); stack.push(this.pieces.get(o)); }
        }
      }
      if (held.size === this.pieces.size) return [];
      const ids = [...this.pieces.keys()].filter((i) => !held.has(i));
      this._shift(ids, 0, -1);
      return ids;
    }
    fullRows() {
      const out = [], h = this.top();
      const cage = this.cage();
      for (let y = 0; y < h; y++) {
        let ok = true;
        for (let x = 0; x < this.w && ok; x++) { const o = this.at(x, y); if (!o || (cage && o === cage.id)) ok = false; }
        if (ok) out.push(y);
      }
      return out;
    }
    /* 줄을 지우고, 끊어진 조각은 이어진 덩어리별로 독립된 조각이 됨 */
    clearRows(rows) {
      const set = new Set(rows);
      for (const p of [...this.pieces.values()]) {
        if (!p.cells.some((c) => set.has(c[1]))) continue;
        this._erase(p); this.pieces.delete(p.id);
        const left = p.cells.filter((c) => !set.has(c[1]));
        while (left.length) {
          const comp = [left.pop()];
          for (let i = 0; i < comp.length; i++) {
            for (let j = left.length - 1; j >= 0; j--) {
              if (Math.abs(left[j][0] - comp[i][0]) + Math.abs(left[j][1] - comp[i][1]) === 1) comp.push(left.splice(j, 1)[0]);
            }
          }
          this.add(p.type, comp, false);
        }
      }
    }
    /* 낙하 → 줄 지우기를 안정될 때까지 반복. 연쇄 단계별로 지운 줄 수 배열 반환 */
    resolve() {
      const chain = [];
      for (;;) {
        while (this.fallOnce().length) { /* 떨어지는 중 */ }
        if (this.cageLanded()) return chain;
        const rows = this.fullRows();
        if (!rows.length) return chain;
        chain.push(rows.length);
        this.clearRows(rows);
      }
    }
    key() { // 같은 배치면 같은 문자열 (id 무관)
      return [...this.pieces.values()].map((p) => p.type + (p.whole ? '' : '*') + p.cells.map((c) => c[1] * this.w + c[0]).sort((a, b) => a - b).join('.')).sort().join('|');
    }
    touchable(p, visibleRows) { return p.type !== CAGE && p.cells.some((c) => c[1] < visibleRows); }
    hasMove(visibleRows, rotate) {
      for (const p of this.pieces.values()) {
        if (!this.touchable(p, visibleRows)) continue;
        if (this.group(p.id, 1) || this.group(p.id, -1)) return true;
        if (rotate) for (const d of [1, -1]) if (this.clone().rotate(p.id, d)) return true;
      }
      return false;
    }
  }

  function orientations(type) {
    const out = [], seen = new Set();
    let c = shapeCells(type);
    for (let i = 0; i < 4; i++) {
      const k = c.map((v) => v.join()).sort().join(';');
      if (!seen.has(k)) { seen.add(k); out.push(c); }
      c = turn(c, 1);
    }
    return out;
  }
  function dropY(board, cells) {
    let y = board.top();
    while (board.fits(cells.map(([a, b]) => [a, b + y - 1]))) y--;
    return y;
  }
  /* 시드가 같으면 항상 같은 타워 */
  function makeTower(level, seed, rules) {
    const rnd = mulberry(seed * 7919 + level.height * 31 + level.types.length), b = new Board(rules.width, rules);
    const orient = {}; for (const t of level.types) orient[t] = orientations(t);
    let misses = 0;
    for (let guard = 0; guard < 400; guard++) {
      const type = level.types[Math.floor(rnd() * level.types.length)];
      let best = null, bestS = Infinity;
      for (const o of orient[type]) for (let x = 0; x + box(o).w <= b.w; x++) for (let y = 0; y < level.height; y++) {
        const cells = o.map(([a, c]) => [a + x, c + y]);
        if (!b.fits(cells)) continue;
        if (y > 0 && !cells.some(([a, c]) => b.at(a, c - 1))) continue; // 받쳐지는 자리만
        let holes = 0;
        for (const [a, c] of cells) for (let k = c - 1; k >= 0 && !b.at(a, k) && !cells.some((q) => q[0] === a && q[1] === k); k--) holes++;
        const s = y * 1.5 + box(cells).y1 + holes * 2.2 + rnd() * 2.5;
        if (s >= bestS) continue;
        const p = b.add(type, cells), full = b.fullRows().length; b._erase(p); b.pieces.delete(p.id);
        if (!full) { best = cells; bestS = s; }
      }
      if (!best || box(best).y1 >= level.height) { if (++misses > 12) break; continue; }
      b.add(type, best);
    }
    const cx = Math.floor(b.w / 2) - 1, c = [[cx, 0], [cx + 1, 0], [cx, 1], [cx + 1, 1]], y = dropY(b, c);
    b.add(CAGE, c.map(([a, k]) => [a, k + y]));
    return b;
  }
  /* 퍼즐 데이터: {w, map:[위→아래 줄], ...}. 같은 글자가 한 조각, types가 글자별 모양 */
  function makePuzzle(pz, rules) {
    const b = new Board(pz.w, rules), by = {};
    pz.map.forEach((row, i) => [...row].forEach((ch, x) => { if (ch !== '.') (by[ch] = by[ch] || []).push([x, pz.map.length - 1 - i]); }));
    Object.keys(by).sort().forEach((ch, i) => b.add(pz.types[i], by[ch]));
    return b;
  }
  /* 한 번의 조작에서 나온 연쇄 결과(chain)로 목표 달성 여부 판정 */
  function goalMet(goal, board, chain) {
    switch (goal.kind) {
      case 'all': return board.pieces.size === 0;
      case 'type': return ![...board.pieces.values()].some((p) => p.type === goal.type);
      case 'lines': return chain.some((n) => n >= goal.n);
      case 'chain': return chain.length >= goal.n;
    }
    return false;
  }
  const api = { CAGE, SHAPES, Board, box, mulberry, orientations, shapeCells, makeTower, makePuzzle, goalMet };
  if (typeof module !== 'undefined') module.exports = api;
  root.BD_ENGINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
