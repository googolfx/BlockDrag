"""기본 그래픽(SVG) 생성기. 결과는 web/assets/images 에 저장. 직접 그린 파일로 바꿔도 됩니다."""
import os, random
OUT = os.path.join(os.path.dirname(__file__), '..', 'web', 'assets', 'images')
os.makedirs(OUT, exist_ok=True)
C = dict(I='#efe6cf', O='#e8804f', T='#86b45c', S='#35a79c', Z='#dc5b78', J='#6d8cea', L='#b98ae0')
def shade(h, k):
    v = [int(h[i:i+2], 16) for i in (1, 3, 5)]
    v = [round(x*(1+k)) if k < 0 else round(x+(255-x)*k) for x in v]
    return '#%02x%02x%02x' % tuple(v)
def save(n, w, h, body, extra=''):
    open(os.path.join(OUT, n), 'w', encoding='utf-8').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"{extra}>{body}</svg>\n')
# 블록 한 칸(64x64). 모양마다 무늬가 달라 색을 구별하지 않아도 알아볼 수 있음
motif = {
 'I': '<path d="M20 32h24" {s}/>', 'O': '<circle cx="32" cy="32" r="9" {s}/>',
 'T': '<path d="M32 21v22M21 32h22" {s}/>', 'S': '<path d="M21 38q5.5-12 11-6t11-6" {s}/>',
 'Z': '<path d="M23 23l18 18M41 23l-18 18" {s}/>', 'J': '<path d="M22 27l10 10 10-10" {s}/>',
 'L': '<path d="M32 21l11 11-11 11-11-11z" {s}/>'}
for t, c in C.items():
    s = f'fill="none" stroke="{shade(c,-.24)}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"'
    save(f'block_{t}.svg', 64, 64, f'<rect width="64" height="64" fill="{c}"/>' + motif[t].replace('{s}', s))
def fly(x, y, r): return f'<circle cx="{x}" cy="{y}" r="{r*2.6}" fill="#ffd95e" opacity=".28"/><circle cx="{x}" cy="{y}" r="{r}" fill="#fff3b0"/>'
flies = ''.join(fly(*a) for a in [(42, 58, 6), (80, 46, 5), (66, 80, 7), (92, 82, 5), (36, 90, 4)])
bars = ''.join(f'<path d="M{x} 26V112" stroke="#8a5a34" stroke-width="5"/>' for x in (30, 53, 75, 98))
box = '<rect x="5" y="104" width="118" height="20" rx="5" fill="#a86f3f"/><path d="M12 114h104" stroke="#6f4526" stroke-width="3"/>'
lid = '<rect x="5" y="12" width="118" height="18" rx="5" fill="#a86f3f"/><path d="M12 21h104" stroke="#6f4526" stroke-width="3"/><rect x="50" y="3" width="28" height="11" rx="5" fill="none" stroke="#c98c54" stroke-width="5"/>'
save('cage_closed.svg', 128, 128, '<rect x="10" y="18" width="108" height="98" fill="#2a2350"/>'+flies+bars+box+lid)
save('cage_open.svg', 128, 128, '<rect x="10" y="60" width="108" height="56" fill="#2a2350"/>' +
     ''.join(f'<path d="M{x} 60V112" stroke="#8a5a34" stroke-width="5"/>' for x in (30, 53, 75, 98)) + box +
     f'<g transform="translate(8 62) rotate(-20) translate(-5 -30)">{lid}</g>')
save('firefly.svg', 64, 64, '<radialGradient id="g"><stop offset="0" stop-color="#fffbe0"/><stop offset=".22" stop-color="#ffe27a"/><stop offset="1" stop-color="#ffc93c" stop-opacity="0"/></radialGradient><circle cx="32" cy="32" r="32" fill="url(#g)"/>')
# 배경: 해 진 뒤의 갈대밭
random.seed(4)
def reeds(y, col, n, hmin, hmax):
    o = f'<path d="M0 {y}Q250 {y-26} 480 {y}T900 {y-8}V1600H0z" fill="{col}"/>'
    for _ in range(n):
        x = random.randint(-10, 910); h = random.randint(hmin, hmax); b = random.randint(-34, 34)
        o += f'<path d="M{x} {y+30}Q{x} {y-h//2} {x+b} {y-h}" fill="none" stroke="{col}" stroke-width="5" stroke-linecap="round"/>'
        if random.random() < .5: o += f'<ellipse cx="{x+b}" cy="{y-h}" rx="7" ry="26" fill="{col}" transform="rotate({b*.6:.0f} {x+b} {y-h})"/>'
    return o
stars = ''.join(f'<circle cx="{random.randint(0,900)}" cy="{random.randint(0,760)}" r="{random.choice([1.5,2,3])}" fill="#fff" opacity="{random.choice([.35,.6,.85])}"/>' for _ in range(70))
save('background.svg', 900, 1600, '<linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#211c4a"/><stop offset=".45" stop-color="#51407f"/><stop offset=".72" stop-color="#b8668a"/><stop offset=".86" stop-color="#f0a274"/></linearGradient><rect width="900" height="1600" fill="url(#s)"/>'
     + stars + reeds(1370, '#5d3f73', 46, 60, 190) + reeds(1450, '#3b2b5c', 46, 60, 210) + reeds(1530, '#221b40', 40, 50, 200), ' preserveAspectRatio="xMidYMax slice"')
save('ground.svg', 640, 32, '<rect width="640" height="32" fill="#2f5a4d"/><path d="M0 0h640v7H0z" fill="#6fae6a"/>' + ''.join(f'<path d="M{x} 7l4 8 4-8z" fill="#6fae6a"/>' for x in range(6, 640, 22)))
# 로고: 글자를 블록 칸으로 조립. 둘째 줄은 옆으로 끌린 모양
F = {'B':['110','101','110','101','110'],'L':['100','100','100','100','111'],'O':['111','101','101','101','111'],'C':['111','100','100','100','111'],
     'K':['101','101','110','101','101'],'D':['110','101','101','101','110'],'R':['110','101','110','101','101'],'A':['010','101','111','101','101'],'G':['111','100','101','101','111']}
def word(w, ox, oy, cols):
    o = ''
    for i, ch in enumerate(w):
        for y, r in enumerate(F[ch]):
            for x, v in enumerate(r):
                if v == '1': o += f'<rect x="{ox+(i*4+x)*20}" y="{oy+y*20}" width="20.5" height="20.5" fill="{cols[i]}"/>'
    return o
cl = [C[k] for k in 'OISTZJLIO']
ticks = ''.join(f'<path d="M{8+d} {y}h{w}" stroke="#ffd95e" stroke-width="7" stroke-linecap="round"/>' for y, w, d in ((150, 62, 10), (180, 84, 0), (210, 50, 22)))
save('logo.svg', 452, 244, word('BLOCK', 16, 10, cl) + word('DRAG', 116, 130, cl[4:]) + ticks)
