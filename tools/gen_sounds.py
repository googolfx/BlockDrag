"""기본 효과음·배경음 생성기(numpy, ffmpeg 필요). 결과는 web/assets/sounds 에 저장."""
import numpy as np, os, wave, subprocess
OUT = os.path.join(os.path.dirname(__file__), '..', 'web', 'assets', 'sounds'); os.makedirs(OUT, exist_ok=True)
SR = 44100
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(m, d=.6, v=.5, bright=.35):
    t = np.arange(int(SR*d))/SR; f = hz(m)
    s = np.sin(2*np.pi*f*t)*np.exp(-t*6/d*.8) + bright*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*38) + .25*np.sin(2*np.pi*2*f*t)*np.exp(-t*14)
    return v*s*np.minimum(1, t/.003)*np.minimum(1, (d-t)/.02)
def pad(ms, d, v=.08):
    t = np.arange(int(SR*d))/SR
    return v*sum(np.sin(2*np.pi*hz(m)*t+.4*np.sin(2*np.pi*.7*t+m)) for m in ms)*np.minimum(1, t/.5)*np.minimum(1, (d-t)/.5)
def noise(d, v, lp):
    n = np.random.default_rng(1).normal(size=int(SR*d)); k = np.ones(lp)/lp; t = np.arange(len(n))/SR
    return v*np.convolve(n, k, 'same')*np.exp(-t*7/d)
def mix(parts, d, wrap=False):
    n = int(SR*d); b = np.zeros(n)
    for at, s in parts:
        i = int(at*SR)
        idx = np.arange(i, i+len(s))
        if wrap: np.add.at(b, idx % n, s)
        else: k = idx < n; b[idx[k]] += s[k]
    return b
def wav(name, b, peak=.8):
    b = b/max(np.abs(b).max(), 1e-9)*peak
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((b*32767).astype('<i2').tobytes())
wav('grab.wav', mix([(0, pluck(76, .09, .5))], .1), .35)
wav('slide.wav', mix([(0, noise(.05, 1, 6)), (0, pluck(64, .05, .15))], .06), .22)
wav('rotate.wav', mix([(0, pluck(69, .12)), (.05, pluck(76, .16))], .22), .45)
wav('blocked.wav', mix([(0, pluck(45, .12, .6, .1))], .13), .4)
wav('land.wav', mix([(0, noise(.09, 1.2, 60)), (0, pluck(40, .14, .7, .1))], .15), .55)
for n, notes in enumerate([[72, 76], [72, 76, 79], [72, 76, 79, 84], [72, 76, 79, 84, 88, 91]], 1):
    wav(f'clear{n}.wav', mix([(i*.055, pluck(m, .5)) for i, m in enumerate(notes)], .5+.055*len(notes)), .6+.05*n)
wav('chain.wav', mix([(i*.045, pluck(m, .45, .5, .6)) for i, m in enumerate([79, 83, 86, 91])], .65), .7)
wav('button.wav', mix([(0, pluck(72, .1)), (.03, pluck(79, .1))], .15), .4)
wav('stuck.wav', mix([(0, pluck(60, .4)), (.16, pluck(56, .4)), (.34, pluck(53, .7))], 1.1), .55)
wav('win.wav', mix([(t, pluck(m, .9, .5, .5)) for t, m in [(0, 67), (.12, 72), (.24, 76), (.36, 79), (.6, 76), (.72, 79), (.84, 84), (.84, 72), (.84, 76)]], 2), .8)
def song(name, bpm, chords, tune, vol):
    q = 60/bpm; d = len(chords)*4*q; p = []
    for i, c in enumerate(chords):
        p += [(i*4*q, pad(c, 4*q)), (i*4*q, pluck(c[0]-12, 1.2, .35, .05)), ((i*4+2.5)*q, pluck(c[0]-12, .7, .22, .05))]
        p += [((i*4+k*.5)*q, pluck(c[[0, 2, 1, 2][k % 4]]+12, .4, .1, .2)) for k in range(8)]
    p += [(b*q, pluck(m, .9, .3)) for b, m in tune]
    wav('_t.wav', mix(p, d, True), vol)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(OUT, '_t.wav'), '-b:a', '112k', os.path.join(OUT, name)], check=True)
    os.remove(os.path.join(OUT, '_t.wav'))
F, G, A, B, D, E_ = [53, 57, 60, 64], [55, 59, 62, 65], [57, 60, 64, 67], [58, 62, 65, 69], [50, 53, 57, 60], [48, 52, 55, 59]
rng = np.random.default_rng(11)
def melody(ch, dens):
    out, last = [], 76
    for i, c in enumerate(ch):
        for b in ([0, 1.5, 2, 3] if i % 2 == 0 else [0, 1, 2.5]):
            if rng.random() > dens: continue
            opts = [m+o for m in c for o in (12, 24) if 69 <= m+o <= 86]
            last = min(opts, key=lambda m: abs(m-last)+rng.random()*7); out.append((i*4+b, last))
    return out
g = [F, D, B, E_, F, A, B, E_, D, A, B, F, D, G, B, E_]
song('bgm_game.mp3', 96, g, melody(g, .85), .5)
t = [F, B, D, E_, F, B, A, E_]
song('bgm_title.mp3', 76, t, melody(t, .7), .5)
