/* 이미지·소리 불러오기. 경로는 전부 assets/theme.js 에서 옵니다. */
(function () {
  const T = window.BD_THEME, images = {}, raster = new Map();
  function loadImages() {
    return Promise.all(Object.entries(T.images).map(([k, src]) => new Promise((ok) => {
      const im = new Image();
      im.onload = () => { images[k] = im; ok(); };
      im.onerror = () => { console.warn('Could not load image:', src); ok(); };
      im.src = src;
    })));
  }
  /* 크기별로 한 번만 그려 두고 재사용 */
  function sprite(name, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const key = name + w + 'x' + h;
    let c = raster.get(key);
    if (!c) {
      if (raster.size > 120) raster.clear();
      c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      if (images[name]) g.drawImage(images[name], 0, 0, w, h);
      else if (T.colors.fallback[name] || /^cage/.test(name)) { g.fillStyle = T.colors.fallback[name] || T.colors.fallback.CAGE; g.fillRect(0, 0, w, h); }
      raster.set(key, c);
    }
    return c;
  }

  /* 소리: Web Audio 우선, 파일을 직접 연 경우(file://)처럼 fetch가 막히면 <audio> 로 재생 */
  const Audio2 = {
    ctx: null, buf: {}, tags: {}, music: null, want: null, soundOn: true, musicOn: true,
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
        for (const [k, src] of Object.entries(T.sounds)) this.load(k, src);
        for (const [k, src] of Object.entries(T.music)) this.load('bgm:' + k, src).then(() => this.playMusic(this.want));
      }
      if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
      this.playMusic(this.want);
    },
    async load(k, src) {
      try {
        if (!this.ctx || location.protocol === 'file:') throw 0;
        const r = await fetch(src); if (!r.ok) throw 0;
        this.buf[k] = await this.ctx.decodeAudioData(await r.arrayBuffer());
      } catch (e) { const a = new Audio(src); a.preload = 'auto'; this.tags[k] = a; }
    },
    play(k, rate = 1) {
      if (!this.soundOn || !this.ctx) return;
      if (this.buf[k]) {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = this.buf[k]; s.playbackRate.value = rate; g.gain.value = T.volume.sound;
        s.connect(g).connect(this.ctx.destination); s.start();
      } else if (this.tags[k]) {
        const a = this.tags[k].cloneNode(); a.volume = T.volume.sound; a.playbackRate = rate; a.play().catch(() => {});
      }
    },
    playMusic(name) {
      this.want = name;
      if (!this.ctx) return;
      if (this.music && (this.music.name !== name || !this.musicOn)) { this.music.stop(); this.music = null; }
      if (!name || !this.musicOn || document.hidden) return;
      const buf = this.buf['bgm:' + name], tag = this.tags['bgm:' + name];
      if (this.music) { if (this.music.tag) this.music.tag.play().catch(() => {}); return; }
      if (buf) {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = buf; s.loop = true; g.gain.value = T.volume.music; s.connect(g).connect(this.ctx.destination); s.start();
        this.music = { name, stop: () => s.stop() };
      } else if (tag) {
        tag.loop = true; tag.volume = T.volume.music; tag.play().catch(() => {});
        this.music = { name, tag, stop: () => tag.pause() };
      }
    },
    hide(h) { if (h) { if (this.music && this.music.tag) this.music.tag.pause(); if (this.ctx) this.ctx.suspend(); } else if (this.ctx) this.unlock(); },
  };
  document.addEventListener('visibilitychange', () => Audio2.hide(document.hidden));
  window.BD_RES = { loadImages, sprite, images, audio: Audio2 };
})();
