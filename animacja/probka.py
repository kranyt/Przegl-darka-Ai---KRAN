import os
from mi import *; from postacie import *; from math import sin, pi
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'projekt_probka'); os.makedirs(F, exist_ok=True); make_atlas(F + '/atlas.png'); r = np.random.RandomState(4); S = []
def b(x, y, z, sx, sy, sz, mat, col='ffffff', k=1.): S.append(shape(((x + sx / 2) * 16, (y + sy / 2) * 16, (z + sz / 2) * 16), (sx * 16, sy * 16, sz * 16), col, mat, k))
for i in range(-8, 8):
    for j in range(-4, 10):
        x, y = i * 8, j * 8
        if y == 0: b(x, y, -8, 8, 2, 8, 'grass'); b(x, y + 2, -8, 8, 4, 8, 'path'); b(x, y + 6, -8, 8, 2, 8, 'grass')
        else: b(x, y, -8, 8, 8, 8, 'grass')
for n in range(75):
    x, y = r.randint(-55, 55), r.randint(13, 62); h = r.randint(3, 6); c, c2 = [('62c040', '7ad450'), ('ff9fd0', 'ffb9de'), ('4fae46', '62c040'), ('ffa640', 'ffbb5c')][r.randint(4)]
    b(x, y, 0, 1, 1, h, 'log'); b(x - 2, y - 2, h - 1, 5, 5, 2, 'leaf', c); b(x - 1, y - 2, h + 1, 3, 5, 1, 'leaf', c2); b(x - 2, y - 1, h + 1, 5, 3, 1, 'leaf', c2); b(x - 1, y - 1, h + 2, 3, 3, 1, 'leaf', c2)
for x, c in ((-22, 'stripe'), (-9, 'stripe'), (6, 'stripe'), (19, 'stripe')):  # stragany
    for dx in (0, 5):
        for dy in (0, 3): S.append(shape(((x + dx) * 16 + 2, (10 + dy) * 16, 24), (4, 4, 48), mat='plank'))
    b(x - .5, 9.4, 3, 6.3, 4.2, .4, c); b(x, 10, 0, 5, 1, 1, 'plank')
    for q in range(5): S.append(shape(((x + q + .5) * 16, 168, 20), (9, 9, 8), ['ff5a3c', 'ffd02e', '7dd84a', 'ff8f1f', 'c06bff'][q]))
for n in range(420):
    x, y = r.rand() * 90 - 45, r.rand() * 30 - 12
    if 1.5 < y < 6.5 or 9 < y < 14: continue
    h = 5 + r.rand() * 5; S.append(shape((x * 16, y * 16, h / 2), (1.2, 1.2, h), '4aa838'))
    if n % 2: S.append(shape((x * 16, y * 16, h + .8), (5, 5, 1.8), ['ff6f91', 'ffffff', 'ffd02e', '7fb2ff', 'ff8f4a'][n % 5])); S.append(shape((x * 16, y * 16, h + 2), (2, 2, 1), 'ffe27a'))
W = [part('swiat', (0, 0, 0), S)]; save_model(F + '/swiat.mimodel', 'swiat', W); L = 120
P = Project('t2', bg=dict(sky_time=-35, fog_distance=3000, fog_size=1500)); P.inst('swiat.mimodel', W, 'Swiat', {0: {}})
def biegnij(n, parts, x0, y, v, ph, sk=1.):
    save_model(F + '/%s.mimodel' % n, n, parts); K = range(0, L + 1, 2); w = lambda t: 2 * pi * (t / 24 * v / 34 + ph); a = {}
    a['lnoga'] = {t: dict(ROT_X=48 * sin(w(t))) for t in K}; a['pnoga'] = {t: dict(ROT_X=-48 * sin(w(t))) for t in K}
    if n != 'kulek':
        up = n == 'kapsel'; a['lreka'] = {t: dict(ROT_X=170 if up else -55 * sin(w(t))) for t in K}; a['preka'] = {t: dict(ROT_X=170 if up else 55 * sin(w(t))) for t in K}; a['lreka_dol'] = a['preka_dol'] = {0: dict(ROT_X=0 if up else 70)}; a['tulow'] = {0: dict(ROT_X=-14)}; a['glowa'] = {t: dict(ROT_X=12, ROT_Z=9 * sin(t * .13)) for t in K}
        a['lnoga_dol'] = {t: dict(ROT_X=-15 - 40 * max(0, sin(w(t) + 1.6))) for t in K}; a['pnoga_dol'] = {t: dict(ROT_X=-15 - 40 * max(0, -sin(w(t) + 1.6))) for t in K}
    else: a['lucho'] = {t: dict(ROT_Y=20 * sin(w(t))) for t in K}; a['pucho'] = {t: dict(ROT_Y=-20 * sin(w(t))) for t in K}
    P.inst(n + '.mimodel', parts, n, {t: dict(POS_X=x0 + v * t / 24, POS_Y=y, POS_Z=2.2 * abs(sin(w(t))) * (3 if n == 'kulek' else 1), ROT_Z=-90, SCA_X=sk, SCA_Y=sk, SCA_Z=sk) for t in K}, a)
CI = [part('cien', (0, 0, 0), [B((0, 0, .3), (13, 11, .3), '20304a'), B((0, 0, .2), (10, 14, .3), '20304a')])]; save_model(F + '/cien.mimodel', 'cien', CI)
for x0, y in ((-20, 72), (-72, 62), (-96, 86), (-118, 58)): P.inst('cien.mimodel', CI, 'cien', {t: dict(POS_X=x0 + 75 * t / 24, POS_Y=y, ALPHA=.35) for t in (0, L)})
G = [B((0, 0, z), (s, s, h), 'ffd84a', 'gem') for z, s, h in ((0, 5, 3), (3, 8, 3), (6, 8, 3), (9, 5, 3), (11.5, 2.4, 2))]; KR = [part('krysztal', (0, 0, 0), G)]; save_model(F + '/krysztal.mimodel', 'k', KR)
biegnij('kapsel', KAPSEL, -20, 72, 75, 0, 1.12); biegnij('pik', PIK, -72, 62, 75, .3); biegnij('lila', LILA, -96, 86, 75, .6, .96); biegnij('kulek', KULEK, -118, 58, 75, .1)
P.inst('krysztal.mimodel', KR, 'krysztal', {t: dict(POS_X=-14 + 75 * t / 24, POS_Y=72, POS_Z=36, ROT_Z=t * 4) for t in range(0, L + 1, 2)})
K = {}
for t in range(0, L + 1, 4): p = (28 + 75 * t / 24 - t * .5, -52 - t * .3, 30); a = look(p, (-62 + 75 * t / 24, 74, 17)); K[t] = dict(POS_X=p[0], POS_Y=p[1], POS_Z=p[2], ROT_X=a[0], ROT_Z=a[2])
P.camera(K); print(P.save(F), len(S))
