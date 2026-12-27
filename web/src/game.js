/* 한 판의 진행: 끌기·두 번 탭 입력, 낙하/지움 애니메이션, 그리기 */
(function () {
  const E = window.BD_ENGINE, R = window.BD_RULES, T = window.BD_THEME, RES = window.BD_RES, A = RES.audio;
  const CLEAR_MS = 300, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  class Game {
    /* opt: {board, rows, rotate, goal(퍼즐만), onHud, onEnd(result), onStuck} */
    constructor(canvas, overview, opt) {
      Object.assign(this, opt);
      this.cv = canvas; this.g = canvas.getContext('2d'); this.ov = overview;
      this.state = 'idle'; this.t = 0; this.fall = null; this.speed = 0;
      this.chain = []; this.score = 0; this.lines = 0; this.moves = 0; this.best = 0; this.time = 0;
      this.drag = null; this.tap = null; this.ox = new Map(); this.parts = []; this.pops = [];
      this.over = false; this.dead = false; this.paused = false;
      this.h = { down: (e) => this.down(e), move: (e) => this.move(e), up: (e) => this.up(e), size: () => this.resize() };
      canvas.addEventListener('pointerdown', this.h.down);
      canvas.addEventListener('pointermove', this.h.move);
      canvas.addEventListener('pointerup', this.h.up);
      canvas.addEventListener('pointercancel', this.h.up);
      this.ro = new ResizeObserver(this.h.size); this.ro.observe(canvas.parentElement);
      this.resize(); this.last = performance.now(); this.hud();
      const loop = (n) => { if (this.dead) return; const dt = Math.min(50, n - this.last); this.last = n; if (!this.paused) this.tick(dt); this.draw(); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      this.checkStuck();
    }
    destroy() {
      this.dead = true; this.ro.disconnect();
      this.cv.removeEventListener('pointerdown', this.h.down); this.cv.removeEventListener('pointermove', this.h.move);
      this.cv.removeEventListener('pointerup', this.h.up); this.cv.removeEventListener('pointercancel', this.h.up);
    }
    resize() {
      const box = this.cv.parentElement, dpr = Math.min(3, window.devicePixelRatio || 1);
      const cell = Math.floor(Math.min(box.clientWidth / this.board.w, box.clientHeight / (this.rows + 0.5)) * dpr);
      if (cell < 4) return;
      this.cell = cell; this.ground = Math.round(cell / 2);
      this.cv.width = cell * this.board.w; this.cv.height = cell * this.rows + this.ground;
      this.cv.style.width = this.cv.width / dpr + 'px'; this.cv.style.height = this.cv.height / dpr + 'px';
    }
    hud() { this.onHud && this.onHud(this); }

    /* ---- 입력 ---- */
    pos(e) {
      const r = this.cv.getBoundingClientRect(), k = this.cv.width / r.width / this.cell;
      return [(e.clientX - r.left) * k, this.rows - (e.clientY - r.top) * k];
    }
    pick(x, y) {
      const hit = (a, b) => (a >= 0 && a < this.board.w && b >= 0 && b < this.rows ? this.board.pieces.get(this.board.at(Math.floor(a), Math.floor(b))) : null);
      const ok = (p) => (p && p.type !== E.CAGE ? p : null);
      const p = ok(hit(x, y)); if (p) return p;
      for (const [a, b] of [[.3, 0], [-.3, 0], [0, .3], [0, -.3]]) { const q = ok(hit(x + a, y + b)); if (q) return q; } // 살짝 빗나간 터치
      return null;
    }
    down(e) {
      if (this.over || this.paused || this.drag || (e.button | 0) !== 0) return;
      e.preventDefault(); A.unlock();
      const [x, y] = this.pos(e), p = this.pick(x, y);
      if (!p || this.state !== 'idle') return;
      try { this.cv.setPointerCapture(e.pointerId); } catch (_) { /* 합성 이벤트 */ }
      this.drag = { id: p.id, pid: e.pointerId, x0: x, x, steps: 0, travel: 0, at: performance.now(), moved: false, bump: 0, y0: y };
      A.play('grab');
    }
    move(e) {
      const d = this.drag; if (!d || e.pointerId !== d.pid) return;
      const [x, y] = this.pos(e); d.x = x; d.travel = Math.max(d.travel, Math.abs(x - d.x0), Math.abs(y - d.y0));
    }
    up(e) {
      const d = this.drag; if (!d || e.pointerId !== d.pid) return;
      if (e.type === 'pointerup') { this.move(e); this.follow(); }
      this.drag = null;
      const now = performance.now();
      if (e.type === 'pointerup' && !d.moved && d.travel < .4 && now - d.at < 350) this.tapped(d, now); else this.tap = null;
      if (this.state === 'idle') this.checkStuck();
    }
    /* 왼쪽→오른쪽 탭 = 시계 방향, 오른쪽→왼쪽 탭 = 반시계 방향. 같은 자리를 두 번 탭하면 조각의 어느 쪽인지로 정함 */
    tapped(d, now) {
      const prev = this.tap; this.tap = { id: d.id, x: d.x0, now };
      if (!prev || prev.id !== d.id || now - prev.now > R.doubleTapMs + 120 || this.state !== 'idle') return;
      this.tap = null;
      if (!this.rotate) { A.play('blocked'); this.pop('No rotation here', this.board.w / 2, this.rows / 2, .62); return; }
      const p = this.board.pieces.get(d.id); if (!p) return;
      const b = E.box(p.cells), dx = d.x0 - prev.x;
      const dir = Math.abs(dx) > .25 ? Math.sign(dx) : (d.x0 >= (b.x0 + b.x1 + 1) / 2 ? 1 : -1);
      if (this.board.rotate(d.id, dir)) { this.moves++; A.play('rotate'); this.flash = { id: d.id, t: 1 }; this.settle(); } else { A.play('blocked'); this.shake = { id: d.id, t: 1 }; }
      this.hud();
    }
    /* 손가락 위치를 따라 한 칸씩 이동. 받침이 사라지면 그 즉시 낙하를 처리 */
    follow() {
      const d = this.drag; if (!d) return;
      while (this.state === 'idle' && !this.over) {
        if (!this.board.pieces.has(d.id)) { this.drag = null; return; }
        const want = Math.round((d.x - d.x0) * 1.0), dir = Math.sign(want - d.steps);
        if (!dir) return;
        const g = this.board.slide(d.id, dir);
        if (!g) { if (d.bump !== dir) { d.bump = dir; A.play('blocked'); } return; }
        d.steps += dir; d.bump = 0;
        if (!d.moved) { d.moved = true; this.moves++; this.hud(); }
        for (const id of g) this.ox.set(id, (this.ox.get(id) || 0) - dir);
        A.play('slide');
        this.settle();
      }
    }

    /* ---- 진행 ---- */
    settle() { this.chain = []; this.speed = 0; this.step(false); }
    step(fell) {
      if (this.board.cageLanded()) return this.finish(true);
      const ids = this.board.fallOnce();
      if (ids.length) {
        this.speed = Math.min(this.speed + 1, 8);
        this.fall = { ids: new Set(ids), t: 0, d: Math.max(24, 74 - this.speed * 9) }; this.state = 'fall';
        return;
      }
      this.fall = null; this.speed = 0;
      if (fell) { A.play('land'); }
      const rows = this.board.fullRows();
      if (rows.length) {
        this.chain.push(rows.length); this.rowsOut = rows; this.t = 0; this.state = 'clear';
        const n = this.chain.length, gain = Math.round((R.lineScore[Math.min(rows.length, 4)] + Math.max(0, rows.length - 4) * 300) * Math.pow(R.chainMultiplier, n - 1));
        this.score += gain; this.lines += rows.length; this.best = Math.max(this.best, n);
        A.play('clear' + Math.min(4, rows.length), Math.pow(2, Math.min(n - 1, 6) / 12)); if (n > 1) A.play('chain', Math.pow(2, Math.min(n - 2, 7) / 12));
        const y = Math.min(this.rows - 1.4, rows[rows.length - 1] + 1.2);
        this.pop((n > 1 ? `${n}-chain ` : '') + '+' + gain.toLocaleString('en-US'), this.board.w / 2, y, n > 1 ? 1 : .8);
        for (const r of rows) for (let x = 0; x < this.board.w && !calm; x++) this.spark(x + .5, r + .5, 1);
        this.hud(); return;
      }
      this.state = 'idle';
      if (this.drag && !this.board.pieces.has(this.drag.id)) this.drag = null;
      if (this.goal && this.moves) {
        if (E.goalMet(this.goal, this.board, this.chain)) return this.finish(true);
        if (!this.board.pieces.size) return this.stuck();
      }
      this.chain = [];
      if (!this.drag) this.checkStuck();
    }
    checkStuck() { if (!this.over && !this.board.hasMove(this.rows, this.rotate)) this.stuck(); }
    stuck() { if (this.told) return; this.told = true; A.play('stuck'); this.onStuck && this.onStuck(this); }
    finish() {
      this.over = true; this.drag = null; this.state = 'done'; this.t = 0; this.fall = null; A.play('win');
      const c = this.board.cage();
      if (c && !calm) for (let i = 0; i < 46; i++) this.spark(c.cells[0][0] + 1, 1, 2.2);
      this.hud(); setTimeout(() => { if (!this.dead) this.onEnd && this.onEnd(this); }, c ? 1900 : 1100);
    }
    spark(x, y, k) {
      const a = Math.random() * Math.PI, v = (1 + Math.random() * 3) * k;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + k, t: 0, d: 600 * k + Math.random() * 500, s: .3 + Math.random() * .5 });
    }
    pop(text, x, y, s) { this.pops.push({ text, x, y, s, t: 0 }); }
    tick(dt) {
      if (!this.over) { const s = this.time / 1000 | 0; this.time += dt; if ((this.time / 1000 | 0) !== s) this.hud(); }
      this.follow();
      if (this.state === 'fall') {
        this.fall.t += dt;
        while (this.state === 'fall' && this.fall.t >= this.fall.d) { const rest = this.fall.t - this.fall.d; this.step(true); if (this.state === 'fall') this.fall.t = rest; }
      } else if (this.state === 'clear') {
        this.t += dt;
        if (this.t >= CLEAR_MS) { this.board.clearRows(this.rowsOut); this.rowsOut = null; this.step(false); }
      } else if (this.state === 'done') this.t += dt;
      const k = Math.pow(.972, dt * 1.6);
      for (const [id, v] of this.ox) { const n = v * k; if (Math.abs(n) < .01) this.ox.delete(id); else this.ox.set(id, n); }
      for (const p of this.parts) { p.t += dt; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vx *= .985; p.vy *= .985; }
      this.parts = this.parts.filter((p) => p.t < p.d);
      for (const p of this.pops) p.t += dt; this.pops = this.pops.filter((p) => p.t < 1100);
      for (const f of ['shake', 'flash']) if (this[f] && (this[f].t -= dt / 260) <= 0) this[f] = null;
    }

    /* ---- 그리기 ---- */
    outline(g, cells, s, dx, dy) { // 조각 외곽선을 선분으로
      const has = new Set(cells.map((c) => c[0] + ',' + c[1]));
      g.beginPath();
      for (const [x, y] of cells) {
        const X = x * s + dx, Y = dy - (y + 1) * s;
        if (!has.has(x + ',' + (y + 1))) { g.moveTo(X, Y); g.lineTo(X + s, Y); }
        if (!has.has(x + ',' + (y - 1))) { g.moveTo(X, Y + s); g.lineTo(X + s, Y + s); }
        if (!has.has((x - 1) + ',' + y)) { g.moveTo(X, Y); g.lineTo(X, Y + s); }
        if (!has.has((x + 1) + ',' + y)) { g.moveTo(X + s, Y); g.lineTo(X + s, Y + s); }
      }
    }
    draw() {
      const g = this.g, s = this.cell, W = this.cv.width, base = s * this.rows; if (!s) return;
      g.globalAlpha = 1; g.fillStyle = T.colors.board; g.fillRect(0, 0, W, this.cv.height);
      g.fillStyle = T.colors.gridLine;
      for (let x = 1; x < this.board.w; x++) g.fillRect(x * s, 0, 1, base);
      for (let y = 1; y < this.rows; y++) g.fillRect(0, y * s, W, 1);
      const ds = this.drag && this.state === 'idle' ? this.drag : null;
      let grp = null, pull = 0;
      if (ds && this.board.pieces.has(ds.id)) { // 한 칸이 되기 전에도 손가락을 조금 따라감
        const f = ds.x - ds.x0 - ds.steps; grp = this.board.group(ds.id, Math.sign(f) || 1);
        pull = grp ? Math.max(-.5, Math.min(.5, f)) : Math.max(-.07, Math.min(.07, f)); grp = grp || new Set([ds.id]);
      }
      const cut = this.rowsOut ? new Set(this.rowsOut) : null, ct = Math.min(1, this.t / CLEAR_MS);
      g.lineJoin = g.lineCap = 'round';
      for (const p of this.board.pieces.values()) {
        let dx = (this.ox.get(p.id) || 0), dy = 0;
        if (grp && grp.has(p.id)) dx += pull;
        if (this.shake && this.shake.id === p.id) dx += Math.sin(this.shake.t * 18) * .08 * this.shake.t;
        if (this.fall && this.fall.ids.has(p.id)) dy = 1 - this.fall.t / this.fall.d;
        dx *= s; dy = base - dy * s;
        if (p.type === E.CAGE) {
          const b = E.box(p.cells);
          g.drawImage(RES.sprite(this.over ? 'cageOpen' : 'cageClosed', s * 2, s * 2), b.x0 * s + dx, dy - (b.y1 + 1) * s); continue;
        }
        const im = RES.sprite(p.type, s, s);
        for (const [x, y] of p.cells) if (y <= this.rows + 1) g.drawImage(im, x * s + dx, dy - (y + 1) * s);
        this.outline(g, p.cells, s, dx, dy);
        g.strokeStyle = T.colors.outline; g.lineWidth = Math.max(2, s * .09); g.stroke();
        const lit = this.drag && this.drag.id === p.id;
        if (lit || (this.flash && this.flash.id === p.id)) { g.strokeStyle = T.colors.held; g.lineWidth = Math.max(2, s * .075); g.stroke(); }
      }
      if (cut) for (const y of cut) { // 가운데에서 바깥으로 사라짐
        g.fillStyle = '#fff'; g.globalAlpha = (1 - ct) * .85; g.fillRect(0, base - (y + 1) * s, W, s);
        g.globalAlpha = 1; g.fillStyle = T.colors.board; const w = W * ct * ct; g.fillRect((W - w) / 2, base - (y + 1) * s, w, s);
      }
      g.drawImage(RES.sprite('ground', W, this.ground), 0, base);
      for (const p of this.parts) { const z = p.s * s * 1.5; g.globalAlpha = 1 - p.t / p.d; g.drawImage(RES.sprite('firefly', s, s), p.x * s - z / 2, base - p.y * s - z / 2, z, z); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const p of this.pops) {
        const k = p.t / 1100; g.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
        g.font = `800 ${Math.round(s * p.s)}px system-ui, sans-serif`; g.lineWidth = s * .2; g.strokeStyle = T.colors.outline; g.fillStyle = T.colors.popup;
        const Y = Math.max(s * .8, base - (p.y + (calm ? 0 : k * .8)) * s); g.strokeText(p.text, p.x * s, Y); g.fillText(p.text, p.x * s, Y);
      }
      g.globalAlpha = 1;
      if (this.ov) this.drawOverview();
    }
    /* 원작의 상단 화면 역할: 타워 전체와 상자의 위치 */
    drawOverview() {
      const c = this.ov, dpr = Math.min(3, window.devicePixelRatio || 1), box = c.parentElement;
      this.full = this.full || this.board.top();
      const s = Math.floor(Math.min(box.clientHeight / this.full, box.clientWidth / this.board.w) * dpr); if (s < 1) return;
      const W = s * this.board.w, H = s * this.full, g = c.getContext('2d');
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; c.style.width = W / dpr + 'px'; c.style.height = H / dpr + 'px'; }
      g.fillStyle = T.colors.board; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(0, H - this.rows * s, W, this.rows * s);
      for (const p of this.board.pieces.values()) {
        const dy = this.fall && this.fall.ids.has(p.id) ? (1 - this.fall.t / this.fall.d) * s : 0;
        if (p.type === E.CAGE) { const b = E.box(p.cells); g.drawImage(RES.sprite(this.over ? 'cageOpen' : 'cageClosed', s * 2, s * 2), b.x0 * s, H - (b.y1 + 1) * s - dy); continue; }
        g.fillStyle = T.colors.fallback[p.type]; for (const [x, y] of p.cells) g.fillRect(x * s, H - (y + 1) * s - dy, s, s);
        this.outline(g, p.cells, s, 0, H - dy); g.strokeStyle = T.colors.outline; g.lineWidth = Math.max(1, s * .14); g.stroke();
      }
      g.strokeStyle = T.colors.held; g.lineWidth = Math.max(1, dpr); g.setLineDash([s * .6, s * .5]);
      g.beginPath(); g.moveTo(0, H - this.rows * s); g.lineTo(W, H - this.rows * s); g.stroke(); g.setLineDash([]);
    }
  }
  window.BD_GAME = Game;
})();
