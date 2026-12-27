/* node tests/engine.test.js */
const assert = require('assert'), E = require('../web/src/engine.js'), R = require('../web/data/rules.js');
const P = require('../web/data/puzzles.js'), T = require('../web/data/towers.js');
const mk = (w, types, ...map) => E.makePuzzle({ w, map, types }, R);
const tests = {
  '옆 블록을 함께 밀고, 벽에 막히면 아무것도 움직이지 않는다'() {
    const b = mk(6, 'OO', 'aabb..', 'aabb..');
    assert(b.slide(1, 1) && b.slide(1, 1)); assert.equal(b.at(2, 0), 1); assert.equal(b.at(5, 0), 2);
    const k = b.key(); assert.equal(b.slide(1, 1), null); assert.equal(b.key(), k);
  },
  '상자는 직접 끌거나 밀 수 없다'() {
    const b = new E.Board(6, R); const p = b.add('O', [[0, 0], [1, 0], [0, 1], [1, 1]]), c = b.add(E.CAGE, [[2, 0], [3, 0], [2, 1], [3, 1]]);
    assert.equal(b.group(p.id, 1), null); assert.equal(b.group(c.id, 1), null);
  },
  '받침이 사라지면 떨어진다'() {
    const b = mk(7, 'OI', '.bbbb..', 'aa.....', 'aa.....'); b.slide(2, 1); b.resolve(); assert.equal(b.at(5, 0), 2);
  },
  '끊긴 조각이 따로 떨어져 연쇄를 일으킨다'() {
    const b = new E.Board(4, R); b.add('S', [[0, 1], [0, 0], [1, 1], [1, 2]]); b.add('L', [[2, 1], [3, 1], [3, 0], [2, 0]]);
    b.clearRows([1]); assert.equal(b.pieces.size, 3); assert([...b.pieces.values()].every((p) => !p.whole));
    assert.equal(b.at(0, 0) === b.at(1, 2), false); assert.deepEqual(b.resolve(), [1]); assert.equal(b.pieces.size, 0);
  },
  '네 번 회전하면 제자리로 돌아온다'() {
    for (const t of 'ITSZJL') { const b = new E.Board(10, R); const p = b.add(t, E.shapeCells(t).map(([x, y]) => [x + 4, y + 3])); for (let i = 0; i < 4; i++) assert(b.rotate(p.id, 1)); assert.equal(E.box(p.cells).h * 10 + E.box(p.cells).w, t === 'I' ? 14 : 23, t); }
  },
  '시계 방향 회전: 위를 보던 T는 오른쪽을 본다'() {
    const b = new E.Board(9, R), p = b.add('T', [[3, 0], [4, 0], [5, 0], [4, 1]]); b.rotate(p.id, 1);
    const x = E.box(p.cells); assert.equal(p.cells.filter((c) => c[0] === x.x0).length, 3);
  },
  '쪼개진 조각과 O는 회전하지 않는다'() {
    const b = new E.Board(9, R); assert(!b.rotate(b.add('T', [[0, 0], [1, 0]], false).id, 1)); assert(!b.rotate(b.add('O', [[4, 0], [5, 0], [4, 1], [5, 1]]).id, 1));
  },
  '모든 타워: 처음에 안정, 가득 찬 줄 없음, 상자가 맨 위, 움직일 수 있음'() {
    T.forEach((seeds, i) => seeds.forEach((s) => { const b = E.makeTower(R.towerLevels[i], s, R); assert.equal(b.fallOnce().length, 0); assert.equal(b.fullRows().length, 0); assert.equal(E.box(b.cage().cells).y1 + 1, b.top()); assert(b.hasMove(R.visibleRows, false)); }));
  },
  '퍼즐 50개: 처음에 안정이고 저장된 풀이로 목표 달성'() {
    assert.equal(P.length, 50);
    P.forEach((p, i) => {
      const b = E.makePuzzle(p, R); assert.equal(b.fallOnce().length, 0, 'p' + (i + 1)); assert.equal(b.fullRows().length, 0);
      for (const q of b.pieces.values()) assert.equal(q.cells.length, 4);
      let ok = false;
      p.solution.forEach(([x, y, d, n]) => { let ch = []; const id = b.at(x, y); for (let k = 0; k < n; k++) assert(b.slide(id, d)); ch = b.resolve(); ok = E.goalMet(p.goal, b, ch); });
      assert(ok, 'p' + (i + 1));
    });
  },
};
let bad = 0; for (const [n, f] of Object.entries(tests)) { try { f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, e.message); } }
process.exit(bad ? 1 : 0);
