"""Generator projektow Mine-imatora: wlasne tekstury, wlasne modele (.mimodel), klatki kluczowe (.miproject).
Uklad: x w prawo, y w glab, z w gore; 16 jednostek = 1 klocek. Obroty podajemy prawoskretnie (R = Rz*Rx*Ry); Mine-imator liczy je odwrotnie, wiec przy zapisie zmieniamy znak."""
import json, os, math
import numpy as np
from PIL import Image
AT = 2048
def rgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)

# ------------------------------------------------------------- atlas tekstur (32 materialy po 512x256)
MAT = {}
def make_atlas(path):
    MAT.clear()
    r = np.random.RandomState(11); yy, xx = np.mgrid[0:16, 0:16]; img = np.zeros((AT, AT, 3))
    def base(c, n=14, k=2): g = r.rand(16, 16); lo = np.kron(r.rand(16 // k, 16 // k), np.ones((k, k))); return rgb(c)[None, None] + ((g + lo) / 2 - .5)[..., None] * 2 * n
    def put(a, m, c, k=1.): a[m] = a[m] * (1 - k) + rgb(c) * k; return a
    def reg(name, top, side=None, first=None):
        """first: pierwszy rzad boku (np. trawiasta krawedz)"""
        i = len(MAT); ox, oy = (i % 4) * 512, (i // 4) * 256; side = top if side is None else side; MAT[name] = (ox, oy + 128)
        img[oy:oy + 128, ox:ox + 512] = np.tile(top, (8, 32, 1)); img[oy + 128:oy + 256, ox:ox + 512] = np.tile(side, (8, 32, 1))
        if first is not None: img[oy + 128:oy + 144, ox:ox + 512] = np.tile(first, (1, 32, 1))
    reg('flat', base('ffffff', 5, 4) - 5)
    g = base('74cf38', 13); put(g, (xx * 5 + yy * 3) % 23 == 0, 'a4e858', .8); put(g, (xx * 3 + yy * 7) % 29 == 0, '52ad2c', .8)
    d = base('b0703f', 14); put(d, (xx * 7 + yy * 5) % 19 == 0, 'd0955c', .8); put(d, (xx * 3 + yy * 11) % 27 == 0, '87532c', .8)
    s = d.copy(); w = 4 + np.round(1.4 * np.sin(xx * math.pi / 4)); m = yy < w; s[m] = g[m]; put(s, yy == w, '4a9428', .7)
    reg('grass', g, d, s); reg('dirt', d)
    p = base('f2ca74', 8); put(p, ((yy % 8 == 0) & (xx < 9)) | ((yy % 8 == 4) & (xx > 7)), 'dcae55', .8); reg('path', p, d, p)
    a = base('9aa4b6', 10, 4); put(a, (xx + yy * 3) % 17 == 0, '7f899c', .7); reg('stone', a); stone = a
    a = base('a7b0c0', 7); put(a, (yy % 8 == 0) | ((xx + (yy // 8) * 8) % 16 == 0), '727c8f', .9); reg('brick', a)
    a = base('e3b46c', 8); a *= (1 + .06 * np.sin(yy * 2.4 + xx * .3))[..., None]; put(a, yy % 4 == 0, 'ab7a3f', .85); reg('plank', a)
    a = base('d9aa6c', 7); q = np.maximum(abs(xx - 7.5), abs(yy - 7.5)).astype(int); put(a, q % 3 == 0, 'b17c44', .8); b = base('8f5b33', 9); b *= (1 + .2 * np.sin(xx * 1.9 + np.sin(yy * .8)))[..., None]; reg('log', a, b)
    a = base('ffffff', 0); q = r.rand(16, 16); a[q < .25] *= .74; a[q > .7] *= .9; a[q < .07] *= .8; reg('leaf', a)
    a = base('f7e2a4', 7); put(a, (yy + np.round(np.sin(xx * .8))) % 6 == 0, 'e8ce86', .8); reg('sand', a)
    a = base('f1d291', 6); put(a, (yy % 8 == 0) | ((xx + (yy // 8) * 8) % 16 == 0), 'c49a59', .9); reg('sandbrick', a)
    a = base('f8fbff', 4); put(a, (xx * 3 + yy * 5) % 31 == 0, 'd7e7fa', .9); s = stone.copy(); m = yy < 6 + np.round(np.sin(xx * math.pi / 4)); s[m] = a[m]; reg('snow', a, stone, s)
    a = base('b2e2fa', 7, 4); put(a, (xx - yy) % 11 == 0, 'e9f8ff', .9); reg('ice', a)
    a = base('ffffff', 4) - 4; put(a, yy % 8 == 0, 'b4b4b4'); put(a, (xx + (yy // 8) * 4) % 8 == 0, 'c6c6c6'); reg('tile', a)
    a = base('ffffff', 5) - 5; put(a, xx < 8, 'ea4545'); reg('stripe', a)
    dots = ((xx - 4) ** 2 + (yy - 5) ** 2 < 7) | ((xx - 12) ** 2 + (yy - 12) ** 2 < 5); a = base('9a9a9a', 6); put(a, dots, 'ffffff'); reg('spots', a)
    a = base('4aa0ee', 8, 4); put(a, (yy + np.round(2 * np.sin(xx * math.pi / 8))) % 8 == 0, '8fd0ff', .8); reg('water', a)
    a = base('ff8a22', 16, 4); put(a, (xx * 3 + yy * 5) % 13 < 3, 'ffe04e', .9); reg('lava', a)
    a = base('8a92a4', 6); put(a, (xx % 15 == 0) | (yy % 15 == 0), '5a6172', .9); put(a, (xx % 11 == 2) & (yy % 11 == 2), 'e0e6f0'); reg('metal', a)
    a = base('ffffff', 18, 4) - 10; put(a, (xx - yy) % 9 == 0, 'a8a8a8', .5); reg('gem', a)
    a = base('66658a', 11, 4); put(a, (xx * 5 + yy * 3) % 19 == 0, '4b4a6b', .8); reg('cave', a)
    a = base('ffffff', 4) - 4; put(a, ((xx // 8 + yy // 8) % 2) == 0, 'c8c8c8'); reg('check', a)
    if path: Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(path)
make_atlas(None)

def hexc(c, k=1.):
    v = rgb(c) if isinstance(c, str) else np.array(c, float); v = np.clip(v * k, 0, 255).astype(int); return '#%02X%02X%02X' % tuple(v)
def shape(c, s, col='ffffff', mat='flat', k=1., rot=None, emis=0):
    """prostopadloscian: srodek c, rozmiar s (x,y,z w jednostkach); JSON modelu ma os Y w gore"""
    ox, oy = MAT[mat]; sx, sy, sz = s; d = dict(type='block', uv=[ox + sy, oy], color_blend=hexc(col, k))
    d['from'] = [-sx / 2, -sz / 2, -sy / 2]; d['to'] = [sx / 2, sz / 2, sy / 2]; d['position'] = [c[0], c[2], c[1]]
    if rot: d['rotation'] = [-rot[0], -rot[2], -rot[1]]
    if emis: d['color_brightness'] = emis
    return d
def part(name, pos, shapes, parts=(), **k): return dict(name=name, position=[pos[0], pos[2], pos[1]], shapes=shapes, parts=list(parts), **k)
def save_model(path, name, parts, emis=0):
    m = dict(name=name, texture='atlas.png', texture_size=[AT, AT], parts=parts)
    json.dump(m, open(path, 'w'), separators=(',', ':'))
def part_names(parts, up=None):
    for p in parts: yield p['name'], up; yield from part_names(p['parts'], p['name'])

class Project:
    def __init__(s, name, w=1280, h=720, tempo=24, render='performance', bg=None):
        s.name = name; s.res = []; s.tmp = []; s.tl = []; s.n = 0; s.w = w; s.h = h; s.tempo = tempo; s.render = render; s.bg = bg or {}; s.models = {}; s.len = 0; s.cam = None
    def id(s): s.n += 1; return 'K%07d' % s.n
    def model(s, fn, parts):
        if fn not in s.models:
            r, t = s.id(), s.id(); s.res.append(dict(id=r, type='model', filename=fn, player_skin=False)); s.tmp.append(dict(id=t, type='model', name=fn, model=r, model_tex=r, model_tex_material=r, model_tex_normal=r)); s.models[fn] = (t, list(part_names(parts)))
        return s.models[fn]
    INH = dict(position=True, rotation=True, rot_point=False, scale=True, alpha=True, color=True, visibility=True, bend=False, texture=True, surface=True, subsurface=True, glow_color=True, select=False, pose=False)
    def _tl(s, typ, name, parent='root', keys=None, default=None, **k):
        i = s.id(); d = dict(id=i, type=typ, name=name, temp=None, color_tag=None, hide=False, lock=False, ghost=False, depth=0, default_values=default or {}, keyframes={str(int(a)): {q: -v if q.startswith('ROT_') else v for q, v in b.items()} for a, b in sorted((keys or {}).items())}, parent=parent, parent_tree_index=-1, inherit=dict(s.INH), shadows=True, fog=True); d.update(k); s.tl.append(d)
        if keys: s.len = max(s.len, max(keys))
        return d
    def inst(s, fn, parts, name, keys, pkeys=None):
        """instancja modelu; keys: klatki calosci, pkeys: {czesc: klatki}"""
        t, names = s.model(fn, parts); root = s._tl('model', name, keys=keys, temp=t); ids = {}
        for n, up in names:
            q = s._tl('bodypart', n, parent=ids.get(up, root['id']), keys=(pkeys or {}).get(n), temp=t, model_part_name=n, part_of=root['id']); ids[n] = q['id']
        root['parts'] = list(ids.values()); return root
    def camera(s, keys): c = s._tl('camera', 'Kamera', keys=keys); s.cam = c['id']; return c
    def save(s, folder):
        bg = dict(sky_time=-40, sky_clouds_show=False, ground_show=False, fog_show=True, sunlight_strength=1.); bg.update(s.bg)
        for l in (s.tl,):
            for t in l: t['parent_tree_index'] = None; t.pop('parent_tree_index')
        p = dict(format=34, created_in='2.0.2', project=dict(name=s.name, author='', description='', video_width=s.w, video_height=s.h, video_keep_aspect_ratio=True, render_settings=s.render, tempo=s.tempo, view_main_camera=s.cam, timeline=dict(repeat=False, marker=0)), background=bg, templates=s.tmp, timelines=s.tl, resources=s.res)
        os.makedirs(folder, exist_ok=True); fn = os.path.join(folder, s.name + '.miproject'); json.dump(p, open(fn, 'w'), separators=(',', ':')); return fn

def look(p, q, roll=0.):
    """kamera patrzy lokalnym +y; R = Rz(yaw) Rx(pitch)"""
    d = np.array(q, float) - np.array(p, float); yaw = math.degrees(math.atan2(-d[0], d[1])); pit = math.degrees(math.atan2(d[2], math.hypot(d[0], d[1]))); return pit, roll, yaw
