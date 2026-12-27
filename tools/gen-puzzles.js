/* 풀이 탐색으로 검증된 퍼즐 50개를 만들어 web/data/puzzles.js 로 저장 */
const fs = require('fs'), path = require('path');
const E = require('../web/src/engine.js'), R = require('../web/data/rules.js'), { solve } = require('./solver.js');
const ALL = 'IOTSZJL', rnd = E.mulberry(20261225), pick = (a) => a[Math.floor(rnd() * a.length)];
// [개수, 목표 종류, 판 폭 후보, 조각 수 후보, 최소 수, 최대 수]
const plan = [
  [1, () => ({ kind: 'lines', n: 1 }), [6], [3], 1, 1],
  [2, () => ({ kind: 'lines', n: 1 }), [6, 7], [3, 4], 2, 2],
  [3, () => ({ kind: 'all' }), [6, 8], [2, 3], 1, 3],
  [3, () => ({ kind: 'lines', n: 2 }), [6, 7, 8], [4, 5], 2, 3],
  [3, () => ({ kind: 'chain', n: 2 }), [6, 7, 8], [4, 5], 2, 3],
  [3, () => ({ kind: 'type' }), [7, 8], [4, 5], 2, 3],
  [4, () => ({ kind: 'all' }), [6, 8], [3, 4], 3, 5],
  [4, () => ({ kind: 'lines', n: 2 }), [8, 9], [5, 6], 3, 5],
  [4, () => ({ kind: 'chain', n: 2 }), [8, 9], [5, 6], 3, 5],
  [4, () => ({ kind: 'type' }), [8, 9], [5, 6], 3, 5],
  [4, () => ({ kind: 'lines', n: 3 }), [8], [6], 3, 6],
  [5, () => ({ kind: 'all' }), [6, 8, 10], [4, 5, 6], 4, 8],
  [4, () => ({ kind: 'chain', n: 3 }), [7, 8], [6, 7], 3, 7],
  [3, () => ({ kind: 'lines', n: 4 }), [5, 6], [6], 3, 8],
  [3, () => ({ kind: 'all' }), [8, 10], [6], 5, 9],
];
function random(w, n) {
  const b = new E.Board(w, R), types = [];
  for (let i = 0; i < n; i++) {
    const t = pick(ALL), o = pick(E.orientations(t)), x = Math.floor(rnd() * (w - E.box(o).w + 1));
    let y = b.top() + 1; const at = (k) => o.map(([a, c]) => [a + x, c + k]);
    while (b.fits(at(y - 1))) y--;
    b.add(t, at(y)); types.push(t);
  }
  return b.fullRows().length || b.top() > 9 ? null : { b, types };
}
/* n줄을 꽉 채운 배치를 만든 뒤 조각을 들어 올리고 밀어 흐트러뜨림 (여러 줄 동시 지우기용) */
function scrambled(w, n) {
  const g = new E.Board(w, R), types = [];
  const fill = () => {
    let c = null;
    for (let y = 0; y < n && !c; y++) for (let x = 0; x < w && !c; x++) if (!g.at(x, y)) c = [x, y];
    if (!c) return true;
    for (const t of [...ALL].sort(() => rnd() - .5)) for (const o of E.orientations(t)) {
      const base = o.filter((k) => k[1] === 0).sort((a, b) => a[0] - b[0])[0];
      const cells = o.map(([a, b]) => [a - base[0] + c[0], b + c[1]]);
      if (!g.fits(cells) || cells.some((k) => k[1] >= n)) continue;
      const p = g.add(t, cells);
      if (fill()) return true;
      g._erase(p); g.pieces.delete(p.id);
    }
    return false;
  };
  if (!fill()) return null;
  let b = g;
  for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) {
    const p = pick([...b.pieces.values()]); b._erase(p);
    const bx = E.box(p.cells), dx = Math.floor(rnd() * (w - bx.w + 1)) - bx.x0;
    let y = b.top() - bx.y0; const at = (q) => p.cells.map(([a, c]) => [a + dx, c + q]);
    while (b.fits(at(y - 1))) y--;
    p.cells = at(y); b._draw(p);
    while (b.fallOnce().length);
    for (let j = 0; j < 3; j++) { const c = b.clone(); if (c.slide(pick([...c.pieces.keys()]), rnd() < .5 ? 1 : -1)) { while (c.fallOnce().length); b = c; } }
  }
  if (b.fullRows().length || b.top() > 9) return null;
  const nb = new E.Board(w, R); for (const p of b.pieces.values()) { nb.add(p.type, p.cells); types.push(p.type); }
  return { b: nb, types };
}
const out = [], used = new Set(), t0 = Date.now();
for (const [count, mk, ws, ns, lo, hi] of plan) {
  const got = []; let tries = 0;
  while (got.length < count * 2 && (got.length < count || tries < 400)) {
    if (++tries > 60000) throw new Error('생성 실패: ' + JSON.stringify(mk()));
    const goal = mk(), w = pick(ws), n = pick(ns);
    if (goal.kind === 'all' && (n * 4) % w) continue;
    const r = goal.kind === 'lines' && goal.n > 2 ? scrambled(w, goal.n) : random(w, n); if (!r) continue;
    if (goal.kind === 'type') goal.type = pick(r.types);
    if (used.has(r.b.key())) continue;
    const s = solve(r.b, goal, { maxDepth: hi, maxStates: 4000 });
    if (!s || s.depth < lo) continue;
    used.add(r.b.key());
    const ids = [...r.b.pieces.keys()], map = [];
    for (let y = r.b.top() - 1; y >= 0; y--) map.push([...Array(w).keys()].map((x) => { const o = r.b.at(x, y); return o ? String.fromCharCode(97 + ids.indexOf(o)) : '.'; }).join(''));
    got.push({ s, p: { w, map, types: r.types.join(''), goal, solution: s.path } });
  }
  got.sort((a, b) => a.s.wins / a.s.states - b.s.wins / b.s.states); // 정답이 드문 것 우선
  const keep = got.slice(0, count).sort((a, b) => a.s.depth - b.s.depth || a.s.states - b.s.states);
  console.log(JSON.stringify(mk()), 'depths', keep.map((g) => g.s.depth).join(), 'tries', tries, Date.now() - t0 + 'ms');
  out.push(...keep.map((g) => g.p));
}
fs.writeFileSync(path.join(__dirname, '../web/data/puzzles.js'),
  '/* 자동 생성: node tools/gen-puzzles.js. map의 같은 글자가 한 블록, types는 글자 순서대로의 모양,\n   solution은 [x, y, 방향, 칸 수] 목록(테스트용) */\n(function(r){const P=[\n' + out.map((p) => JSON.stringify(p)).join(',\n') +
  "\n];\nif(typeof module!=='undefined')module.exports=P;r.BD_PUZZLES=P;})(typeof window!=='undefined'?window:globalThis);\n");
console.log(out.length, '개 저장');
