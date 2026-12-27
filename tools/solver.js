/* 퍼즐 최단 풀이 탐색(BFS). 한 수 = 조각 하나를 한 방향으로 n칸 끌기. 중간에 낙하·줄 지움이 생기면 거기서 수가 끝남 */
const E = require('../web/src/engine.js');
function moves(b) {
  const out = [];
  for (const p of b.pieces.values()) for (const d of [1, -1]) {
    const c = b.clone();
    for (let n = 1; ; n++) {
      if (!c.slide(p.id, d)) break;
      const s = c.clone(), y0 = s.key(), chain = s.resolve();
      out.push({ cell: p.cells[0], d, n, board: s, chain });
      if (chain.length || s.key() !== y0) break;
    }
  }
  return out;
}
function solve(start, goal, { maxStates = 20000, maxDepth = 9 } = {}) {
  let front = [{ b: start, path: [] }], total = 1;
  const seen = new Set([start.key()]);
  for (let depth = 1; depth <= maxDepth && front.length; depth++) {
    const next = []; let found = null, wins = 0;
    for (const s of front) for (const m of moves(s.b)) {
      if (E.goalMet(goal, m.board, m.chain)) { wins++; found = found || [...s.path, [m.cell[0], m.cell[1], m.d, m.n]]; continue; }
      const k = m.board.key();
      if (seen.has(k)) continue;
      seen.add(k); if (++total > maxStates * 1.5 && !found) return null;
      next.push({ b: m.board, path: [...s.path, [m.cell[0], m.cell[1], m.d, m.n]] });
    }
    if (found) return { path: found, depth, wins, states: total };
    if (total > maxStates) return null;
    front = next;
  }
  return null;
}
module.exports = { solve, moves };
