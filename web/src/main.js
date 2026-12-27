/* 화면 전환, 저장, 대화상자 */
(function () {
  const E = window.BD_ENGINE, R = window.BD_RULES, RES = window.BD_RES, A = RES.audio, T = window.BD_THEME;
  const $ = (id) => document.getElementById(id), KEY = 'blockdrag.v1';
  const save = Object.assign({ sound: true, music: true, best: {}, done: {}, seenHelp: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 저장 불가 환경 */ } };
  A.soundOn = save.sound; A.musicOn = save.music;
  let game = null, mode = null, screen = 'title';

  const clock = (ms) => { const s = ms / 1000 | 0; return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
  function goalText(g) {
    return { all: 'Clear all the blocks', type: `Clear every ${g.type} block`, chain: `Make a ${g.n}-chain`, lines: g.n === 1 ? 'Clear a row' : `Clear ${g.n} rows at once` }[g.kind];
  }
  function show(name) {
    if (name !== 'play' && game) { game.destroy(); game = null; }
    screen = name;
    document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== name; });
    if (name === 'levels') levels(); if (name === 'puzzles') puzzles(); if (name === 'title') counts();
    A.playMusic(name === 'play' ? 'game' : 'title');
  }
  function counts() { $('pzCount').textContent = `${Object.keys(save.done).length}/${BD_PUZZLES.length}`; }
  function levels() {
    $('levelList').replaceChildren(...R.towerLevels.map((lv, i) => {
      const b = document.createElement('button'), rec = save.best[i + 1];
      b.innerHTML = `<b>${i + 1}</b><span>${lv.height} rows, ${lv.types.length} block types<br>${lv.rotate ? 'Rotation on' : 'No rotation'}</span><em>${rec ? `Best ${rec.score.toLocaleString('en-US')}<br>${clock(rec.time)}` : 'No record'}</em>`;
      b.onclick = () => { click(); tower(i); };
      return b;
    }));
  }
  function puzzles() {
    $('puzzleList').replaceChildren(...BD_PUZZLES.map((p, i) => {
      const b = document.createElement('button'); b.textContent = i + 1;
      if (save.done[i + 1]) b.className = 'done';
      b.setAttribute('aria-label', `Puzzle ${i + 1}${save.done[i + 1] ? ', solved' : ''}`);
      b.onclick = () => { click(); puzzle(i); };
      return b;
    }));
  }
  const click = () => { A.unlock(); A.play('button'); };

  function start(opt) {
    if (game) game.destroy();
    show('play');
    $('play').classList.toggle('puzzle', !!opt.goal);
    $('mission').textContent = opt.mission; $('retryBtn').textContent = opt.goal ? 'Retry' : 'Give up';
    game = new BD_GAME($('board'), opt.goal ? null : $('overview'), Object.assign(opt, {
      onHud: (g) => { $('score').textContent = g.score.toLocaleString('en-US'); $('lines').textContent = g.lines; $('chain').textContent = g.best; $('time').textContent = clock(g.time); },
      onEnd: ended,
      onStuck: () => dialog('No moves left', '<p>Start over and try another way.</p>', mode.puzzle === undefined
        ? [['Retry this tower', again], ['New tower', () => tower(mode.level)], ['Quit', () => show('levels')]]
        : [['Retry', again], ['Puzzle list', () => show('puzzles')]]),
    }));
  }
  function tower(level, seed) {
    const pool = BD_TOWERS[level], lv = R.towerLevels[level];
    seed = seed || pool[Math.floor(Math.random() * pool.length)];
    mode = { level, seed };
    start({ board: E.makeTower(lv, seed, R), rows: R.visibleRows, rotate: lv.rotate, mission: `Level ${level + 1}: Bring the box to the ground` });
    if (!save.seenHelp) { save.seenHelp = true; store(); help(); }
  }
  function puzzle(i) {
    const p = BD_PUZZLES[i]; mode = { puzzle: i };
    const b = E.makePuzzle(p, R);
    start({ board: b, rows: Math.max(8, b.top() + 1), rotate: false, goal: p.goal, mission: `${i + 1}. ${goalText(p.goal)}` });
  }
  function again() { if (mode.puzzle === undefined) tower(mode.level, mode.seed); else puzzle(mode.puzzle); }
  function ended(g) {
    if (mode.puzzle !== undefined) {
      const i = mode.puzzle; save.done[i + 1] = true; store();
      const all = Object.keys(save.done).length === BD_PUZZLES.length;
      dialog(all ? 'All 50 puzzles solved!' : `Puzzle ${i + 1} solved`, `<p>Solved in ${g.moves} ${g.moves === 1 ? 'move' : 'moves'}.</p>`,
        [...(i + 1 < BD_PUZZLES.length ? [['Next puzzle', () => puzzle(i + 1)]] : []), ['Puzzle list', () => show('puzzles')]]);
      return;
    }
    const k = mode.level + 1, old = save.best[k], rec = !old || g.score > old.score;
    if (rec) save.best[k] = { score: g.score, time: g.time }; store();
    dialog('The fireflies are free!', `<p><strong>${g.score.toLocaleString('en-US')} points</strong>${rec ? ' (new best)' : ''}</p><p>Lines ${g.lines}, best chain ${g.best}, time ${clock(g.time)}</p>`,
      [['New tower', () => tower(mode.level)], ['Level select', () => show('levels')]]);
  }

  function dialog(title, body, buttons) {
    const d = $('dlg'); $('dTitle').textContent = title; $('dBody').innerHTML = body;
    $('dBtns').replaceChildren(...buttons.map(([t, fn], i) => {
      const b = document.createElement('button'); b.textContent = t; if (!i) b.className = 'main';
      b.onclick = () => { click(); d.close(); if (fn) fn(); }; return b;
    }));
    if (game) game.paused = true;
    if (!d.open) d.showModal();
    return d;
  }
  $('dlg').addEventListener('close', () => { if (game && !$('dlg').open) game.paused = false; });
  $('dlg').addEventListener('cancel', (e) => { if (game && (game.over || game.told)) e.preventDefault(); });
  function help() {
    dialog('How to play', `<ul><li><strong>Drag a block</strong> left or right to slide it. Blocks touching it get pushed along if there is room.</li>
      <li>Blocks fall when the space below opens up. Fill a whole row to clear it.</li>
      <li>Pieces broken by a clear fall on their own and can start a <strong>chain</strong>. Longer chains score more.</li>
      <li><strong>Tap a block twice</strong> to rotate it: left then right turns it clockwise, right then left turns it counterclockwise.</li>
      <li>Rotation is off in Tower levels 4 and 5 and in Touch Puzzle.</li><li>There is no time limit. If you get stuck, give up and start again.</li></ul>`, [['Got it']]);
  }
  function options() {
    dialog('Sound', `<label>Sound effects <input type="checkbox" id="oS" ${save.sound ? 'checked' : ''}></label><label>Music <input type="checkbox" id="oM" ${save.music ? 'checked' : ''}></label>`, [['Close']]);
    $('oS').onchange = (e) => { save.sound = A.soundOn = e.target.checked; store(); A.play('button'); };
    $('oM').onchange = (e) => { save.music = A.musicOn = e.target.checked; store(); A.playMusic(A.want); };
  }
  function pause() {
    dialog('Paused', '', [['Continue'], ['Restart', again], ['How to play', help], ['Sound', options], ['Quit', () => show(mode.puzzle === undefined ? 'levels' : 'puzzles')]]);
  }
  $('menuBtn').onclick = () => { click(); if (!game.over) pause(); };
  $('retryBtn').onclick = () => {
    click(); if (game.over) return;
    if (mode.puzzle !== undefined) return again();
    dialog('Give up this tower?', '', [['Continue'], ['Retry this tower', again], ['New tower', () => tower(mode.level)], ['Quit', () => show('levels')]]);
  };
  document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { click(); const g = b.dataset.go; if (g === 'help') help(); else if (g === 'options') options(); else show(g); }; });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  /* 안드로이드 뒤로 가기. true면 앱이 처리했다는 뜻, false면 종료해도 됨 */
  window.BlockDragBack = () => {
    const d = $('dlg');
    if (d.open) { if (!(game && (game.over || game.told))) d.close(); else { d.close(); show('title'); } return true; }
    if (screen === 'play') { if (!game.over) pause(); return true; }
    if (screen !== 'title') { show('title'); return true; }
    return false;
  };
  $('bg').style.backgroundImage = `url("${T.images.background}")`; $('logo').src = T.images.logo;
  RES.loadImages().then(() => { show('title'); A.unlock(); document.body.dataset.ready = '1'; });
  /* 앱에서는 위에서 바로 음악이 나옴. 웹 브라우저가 자동 재생을 막으면 첫 터치·클릭·키 입력 때 시작 */
  const gestures = ['pointerdown', 'pointerup', 'keydown'];
  const wake = () => {
    if (A.ctx && A.ctx.state === 'running') gestures.forEach((t) => removeEventListener(t, wake, true));
    else A.unlock();
  };
  gestures.forEach((t) => addEventListener(t, wake, true));
  window.BD_DEBUG = { get game() { return game; }, tower, puzzle };
})();
