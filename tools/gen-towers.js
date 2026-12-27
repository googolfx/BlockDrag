/* 자동 플레이로 실제로 깰 수 있음을 확인한 타워 시드만 모아 web/data/towers.js 로 저장 */
const fs = require('fs'), path = require('path');
const E = require('../web/src/engine.js'), R = require('../web/data/rules.js');
const PER_LEVEL = +process.argv[2] || 120;
function play(b, lv, rnd, limit) {
  for (let m = 0; m < limit; m++) {
    const opts = [];
    const before = b.cage().cells[0][1];
    for (const p of b.pieces.values()) {
      if (!b.touchable(p, R.visibleRows)) continue;
      for (const d of [1, -1]) if (b.group(p.id, d)) opts.push([p.id, d, 0]);
      if (lv.rotate && b.canRotate(p.id)) for (const d of [1, -1]) opts.push([p.id, 0, d]);
    }
    if (!opts.length) return 0;
    let best = null, bs = -1;
    for (const o of opts) {
      const c = b.clone();
      if (o[1]) c.slide(o[0], o[1]); else if (!c.rotate(o[0], o[2])) continue;
      const ch = c.resolve();
      if (c.cageLanded()) return m + 1;
      const s = ch.reduce((a, n) => a + n, 0) * 10 + (before - c.cage().cells[0][1]) * 6 + rnd() * 5;
      if (s > bs) { bs = s; best = c; }
    }
    if (!best) return 0;
    b = best;
  }
  return 0;
}
const out = [];
R.towerLevels.forEach((lv, i) => {
  const seeds = []; let tried = 0, moves = 0; const t0 = Date.now();
  for (let s = 1; seeds.length < PER_LEVEL && tried < PER_LEVEL * 30; s++) {
    tried++;
    let r = 0;
    const first = E.makeTower(lv, s, R);
    if (E.box(first.cage().cells).y1 + 1 < first.top()) continue; // 상자가 꼭대기가 아니면 제외
    for (let k = 0; k < 3 && !r; k++) r = play(E.makeTower(lv, s, R), lv, E.mulberry(s * 10 + k), 250);
    if (r) { seeds.push(s); moves += r; }
  }
  console.log(`level ${i + 1}: ${seeds.length}/${tried} solvable, avg ${(moves / seeds.length) | 0} steps, ${Date.now() - t0}ms`);
  out.push(seeds);
});
fs.writeFileSync(path.join(__dirname, '../web/data/towers.js'),
  '/* 자동 생성: node tools/gen-towers.js. 풀 수 있음이 확인된 타워 시드 */\n(function(r){const T=' + JSON.stringify(out) + ";\nif(typeof module!=='undefined')module.exports=T;r.BD_TOWERS=T;})(typeof window!=='undefined'?window:globalThis);\n");
