"""Oryginalne postacie z klockow. Przod = +y, 16 j. = 1 klocek."""
from mi import shape as B, part
def buzia(D, w=12, brew='6b3514', oko='26304a', usta='7a2030'):
    s = []; y = D / 2
    for k in (-1, 1):
        s += [B((k * 2.9, y + .15, 5.6), (3, .5, 3.8), 'ffffff'), B((k * 2.6, y + .35, 5.4), (1.7, .5, 2.6), oko), B((k * 2.6 + .4, y + .55, 6.2), (.7, .4, .8), 'ffffff'), B((k * 2.9, y + .3, 8.3), (3.4, .6, .8), brew), B((k * 4.6, y + .1, 3), (1.7, .4, .9), 'ff9d94')]
    return s + [B((0, y + .2, 2.2), (4, .5, 1.6), usta), B((0, y + .4, 2.7), (3.2, .5, .6), 'ffffff')]
def ludek(skora, koszulka, spodnie, buty, wlosy, pasek=None, brew='6b3514', dodatki=(), glowa=()):
    reka = lambda n, k: part(n, (k * 5.8, 0, 16.6), [B((0, 0, -2.2), (3.2, 3.4, 5.6), koszulka)], [part(n + '_dol', (0, 0, -4.8), [B((0, 0, -1.6), (3, 3.2, 3.6), pasek or koszulka), B((0, 0, -4.4), (3, 3.2, 2.4), skora)])])
    noga = lambda n, k: part(n, (k * 2.3, 0, 8.6), [B((0, 0, -2), (4.1, 4.2, 4.6), spodnie)], [part(n + '_dol', (0, 0, -4), [B((0, 0, -1.2), (3.9, 4, 3), spodnie), B((0, .6, -3.5), (4.3, 5.6, 2.2), buty)])])
    tul = [B((0, 0, 4.9), (8.8, 5.2, 10), koszulka)] + ([B((0, 0, 6.4), (9, 5.4, 1.8), pasek), B((0, 0, 2.6), (9, 5.4, 1.8), pasek)] if pasek else []) + list(dodatki)
    W, D, H = 11.6, 10.6, 10.6
    wl = [B((0, -.1, H + .8), (W + .8, D + .8, 2.2), wlosy), B((0, -D / 2 - .1, 6), (W + .8, 1.4, 9), wlosy), B((0, D / 2 + .1, H - .8), (W + .8, .9, 1.8), wlosy)] + [B((k * (W / 2 + .1), -1.4, 7), (.9, 7.4, 6.4), wlosy) for k in (-1, 1)]
    gl = part('glowa', (0, 0, 10), [B((0, 0, H / 2), (W, D, H), skora)] + buzia(D, brew=brew) + wl + list(glowa))
    return [part('cialo', (0, 0, 8.6), [], [part('tulow', (0, 0, 0), tul, [gl, *[dict(reka(n, k), position=[k * 5.8, 8.2, 0]) for n, k in (('lreka', -1), ('preka', 1))]])]), noga('lnoga', -1), noga('pnoga', 1)]
PIK = ludek('ffcfa3', '22b7a5', '3a4d85', 'f0504a', 'ff7f1f', 'f4f7f0',
    dodatki=[B((0, -4.4, 5.6), (6.8, 3.8, 7.6), 'e8433a'), B((0, -6.6, 4), (4.8, 1.2, 3.4), 'ffd02e')],
    glowa=[B((x, y, 13), (3.2, 3.2, 3.4), 'ff7f1f', rot=(0, r, 0)) for x, y, r in ((-3.6, 1.6, 20), (0, 2.6, 0), (3.6, 1.4, -20), (1.6, -2.6, -8), (-2, -2.4, 12))])
LILA = ludek('c98a5e', 'fbf4e4', 'ffc62e', 'ff6fae', '7a3fd6', brew='4b2296',
    dodatki=[B((0, 0, 2.6), (9.2, 5.6, 5.4), 'ffc62e'), B((0, 2.8, 6.4), (5.4, .8, 3.6), 'ffc62e')] + [B((k * 2.7, 0, 8), (1.2, 5.8, 4.4), 'ffc62e') for k in (-1, 1)],
    glowa=[B((k * 7.2, -1.6, 4 - 3.2 * i), (2.8 - i * .2, 2.8, 3), c) for k in (-1, 1) for i, c in enumerate(('7a3fd6', 'ff6fae', '7a3fd6'))] + [B((0, 0, 10), (13.2, 12.2, 1.4), '5b3a24')] + [B((k * 2.5, 6, 10.2), (3.8, 1.4, 3), 'c9d2e0') for k in (-1, 1)] + [B((k * 2.5, 6.8, 10.2), (2.4, .4, 1.8), '6fe0ff') for k in (-1, 1)])
KAPSEL = ludek('a08cb2', '5b2a86', '3a2d52', '2a2438', '6a5686', '8d4fbf', brew='2a2236',
    dodatki=[B((0, -3.2, 3), (10.4, .8, 13), '1f9e5a'), B((0, -.4, 9.4), (10.6, 6.6, 1.8), '1f9e5a')],
    glowa=[B((0, 0, 13.2), (15, 14, 3.4), 'e0342f'), B((0, 0, 15.4), (9.6, 9, 1.2), 'ff6a5e'), B((0, 6.6, 4), (3.2, 3, 2.6), 'ff8fb0')] + [B((k * 3.4, 6.2, 2.4), (5, 1, 1.4), '2a2236', rot=(0, k * 12, 0)) for k in (-1, 1)] + [B((x * 3.6, k * 7.2, 11.4), (2, 1.2, 2), 'f3f3f3') for x in (-1.5, -.5, .5, 1.5) for k in (-1, 1)])
KULEK = [part('cialo', (0, 0, 1.6), [B((0, 0, 4.6), (10, 9.4, 8.6), '45d2e2'), B((0, 4.6, 2.8), (6.4, .6, 4.4), 'e4fbff')] + [dict(q, position=[q['position'][0], q['position'][1] - .2, q['position'][2] - .7]) for q in buzia(10.6, brew='1c8fa0')],
    [part(n, (k * 4, 0, 8), [B((k * 1.4, 0, 3), (2.4, 2, 6.4), '45d2e2', rot=(0, k * 30, 0)), B((k * 3.2, 0, 6), (2.8, 2.4, 2.4), 'ffd02e')]) for n, k in (('lucho', -1), ('pucho', 1))] + [part('ogon', (0, -4.6, 3), [B((0, -2, .8), (2.2, 4, 2.2), '45d2e2'), B((0, -4.4, 1.6), (3.2, 2.6, 3.2), 'ffd02e')])])] + [part(n, (k * 2.8, .4, 1.8), [B((0, .5, -.8), (2.8, 4, 2), 'ff9d3c')]) for n, k in (('lnoga', -1), ('pnoga', 1))]
