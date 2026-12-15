"""Xuất sprite nhân vật office-crew (repo riêng tư about-sunhine-assets) sang public/sprites/crew.

Mỗi ngoại hình thành 1 ảnh: 4 hàng (down, left, right, up) × 9 cột (đứng yên + 8 bước đi),
cắt bớt phần trống quanh nhân vật. Chạy:  python3 scripts/build_crew.py ../about-sunhine-assets
"""
import json, sys
from collections import Counter
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else '../about-sunhine-assets') / 'characters/office-crew'
OUT = Path(__file__).resolve().parent.parent / 'public/sprites/crew'
FW, FH = 84, 124
ROWS = {'down': 0, 'left': 2, 'right': 6, 'up': 4}  # thứ tự hàng gốc: S SW W NW N NE E SE

looks = []
for person in sorted(p for p in SRC.iterdir() if p.is_dir()):
    for v in 'abc':
        d = person / v
        if (d / '1x/walk.png').exists():
            looks.append((f'{person.name}_{v}', d))

# khung cắt chung cho mọi ngoại hình để chân luôn ở cùng một chỗ
box = [FW, FH, 0, 0]
for _, d in looks:
    for name in ('still', 'walk'):
        im = Image.open(d / f'1x/{name}.png').convert('RGBA')
        bb = im.getbbox()
        cols = im.width // FW
        for r in ROWS.values():
            for c in range(cols):
                b = im.crop((c * FW, r * FH, (c + 1) * FW, (r + 1) * FH)).getbbox()
                if b:
                    box = [min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3])]
x0, y0, x1, y1 = box
w, h = x1 - x0, y1 - y0
OUT.mkdir(parents=True, exist_ok=True)
meta = {'frameW': w, 'frameH': h, 'cols': 9, 'rows': list(ROWS), 'footY': 103 - y0, 'looks': {}}
for key, d in looks:
    still = Image.open(d / '1x/still.png').convert('RGBA')
    walk = Image.open(d / '1x/walk.png').convert('RGBA')
    sheet = Image.new('RGBA', (w * 9, h * 4))
    for i, r in enumerate(ROWS.values()):
        sheet.paste(still.crop((x0, r * FH + y0, x1, r * FH + y1)), (0, i * h))
        for c in range(8):
            sheet.paste(walk.crop((c * FW + x0, r * FH + y0, c * FW + x1, r * FH + y1)), ((c + 1) * w, i * h))
    sheet.save(OUT / f'{key}.png', optimize=True)
    info = json.loads((d / 'character.json').read_text())
    meta['looks'][key] = {'name': info['name'], 'role': info['role'], 'body': info['body']}
(OUT.parent.parent.parent / 'src/content/crew.json').write_text(json.dumps(meta, indent=1, ensure_ascii=False) + '\n')
print(len(looks), 'looks, frame', w, 'x', h, 'box', box)

def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

# ---------- đổi da / tóc cho hợp nhân vật Đông Á / Đông Nam Á ----------
# Bộ office-crew dùng chung bố cục pixel cho 3 biến thể (a/b/c) của mỗi người, chỉ đổi bảng màu.
# Các bảng dưới đây đo đúng từ sprite (so pixel giữa các biến thể), nên ta chỉ thay đúng màu da /
# màu tóc, theo vai trò (sáng → tối) trong dải màu: áo, mắt, viền người không bị đụng tới.
# Da: [điểm sáng, sáng, nền, bóng, tối] (màu viền tối nhất của da cũng là viền người: giữ nguyên)
SKIN_SRC = [
    [(255, 235, 206), (255, 221, 184), (243, 201, 168), (174, 144, 138), (113, 93, 100)],  # hồng nhạt
    [(255, 229, 194), (255, 211, 167), (232, 180, 143), (166, 130, 122), (108, 85, 90)],   # sáng
    [(255, 220, 174), (229, 176, 123), (201, 141, 98), (144, 103, 91), (94, 69, 71)],      # trung bình
    [(203, 170, 132), (176, 127, 86), (154, 98, 67), (110, 73, 65), (72, 50, 52)],         # ngăm
    [(145, 120, 94), (125, 88, 62), (110, 67, 48), (80, 48, 45), (52, 33, 37)],            # rất ngăm
]
SKIN_ASIA = {  # da sáng kiểu Đông Á (hơi hồng đào), bóng đổ cũng sáng để mặt không bị đen
    'A': [(255, 244, 230), (255, 232, 212), (250, 214, 190), (214, 166, 150), (108, 85, 90)],  # trắng hồng
    'B': [(255, 240, 222), (255, 226, 200), (244, 204, 176), (204, 154, 136), (108, 85, 90)],  # sáng
    'C': [(255, 236, 212), (252, 218, 186), (238, 194, 160), (196, 146, 124), (108, 85, 90)],  # sáng ấm
}
SKIN_ASIA['D'] = SKIN_ASIA['B']
SKIN_ASIA['E'] = SKIN_ASIA['C']
# Tóc: 14 vai trò màu, khoá theo màu của bảng tóc đen gốc
HAIR_ROLES = [(31, 23, 43), (29, 22, 39), (35, 26, 46), (35, 28, 45), (23, 20, 27), (34, 30, 39), (37, 34, 41),
              (45, 39, 51), (54, 50, 60), (58, 46, 58), (67, 58, 64), (72, 66, 79), (90, 77, 90), (104, 94, 100)]
HAIR_SRC = {
    'black': HAIR_ROLES,
    'brown': [(34, 24, 43), (35, 23, 39), (41, 28, 48), (46, 32, 49), (36, 22, 27), (54, 33, 32), (61, 42, 50),
              (74, 48, 38), (91, 61, 63), (84, 62, 47), (98, 83, 68), (122, 89, 78), (139, 111, 94), (161, 142, 125)],
    'lbrown': [(40, 28, 46), (44, 30, 44), (49, 35, 55), (61, 44, 60), (57, 38, 40), (87, 56, 49), (95, 68, 75),
               (122, 74, 48), (145, 103, 98), (139, 97, 63), (161, 133, 100), (201, 141, 112), (229, 177, 138), (255, 221, 185)],
    'blond': [(51, 38, 55), (64, 50, 61), (55, 43, 61), (72, 58, 71), (101, 82, 76), (155, 127, 98), (119, 100, 100),
              (216, 180, 106), (183, 156, 135), (246, 212, 133), (255, 233, 174), (255, 221, 159), (255, 227, 169), (255, 238, 195)],
    'red': [(44, 26, 48), (53, 28, 48), (58, 35, 60), (77, 43, 69), (76, 32, 48), (114, 44, 45), (129, 67, 94),
            (154, 74, 46), (191, 95, 103), (176, 107, 65), (203, 157, 115), (254, 153, 123), (255, 179, 137), (255, 211, 173)],
    'grey': [(47, 39, 58), (58, 51, 67), (58, 50, 69), (77, 70, 86), (87, 85, 90), (127, 124, 131), (129, 127, 133),
             (167, 163, 173), (188, 185, 194), (196, 187, 197), (228, 220, 225), (248, 244, 255), (254, 245, 255), (255, 248, 253)],
    'pink': [(54, 34, 63), (71, 42, 75), (59, 40, 68), (79, 53, 83), (116, 63, 108), (170, 90, 137), (133, 88, 126),
             (224, 122, 160), (194, 127, 168), (255, 150, 162), (255, 190, 183), (255, 170, 204), (255, 178, 189), (255, 207, 202)],
    'teal': [(34, 32, 54), (34, 38, 60), (44, 42, 67), (51, 57, 82), (33, 54, 74), (45, 96, 109), (72, 98, 123),
             (63, 143, 138), (103, 166, 179), (81, 163, 119), (123, 189, 129), (139, 236, 227), (161, 255, 203), (190, 255, 194)],
}
def _mix(a, b, t):
    return [tuple(round(x + (y - x) * t) for x, y in zip(ca, cb)) for ca, cb in zip(a, b)]
def _ash(ramp):  # bớt bão hoà + hơi lạnh: nâu khói nhuộm
    out = []
    for c in ramp:
        g = lum(c)
        out.append(tuple(max(0, min(255, round(g + (v - g) * 0.45 + d))) for v, d in zip(c, (-2, 0, 4))))
    return out
HAIR_ASIA = {
    'black': HAIR_SRC['black'],
    'vdbrown': _mix(HAIR_SRC['black'], HAIR_SRC['brown'], 0.5),  # nâu rất đậm
    'brown': HAIR_SRC['brown'],                                  # nâu đậm
    'ash': _ash(_mix(HAIR_SRC['brown'], HAIR_SRC['lbrown'], 0.6)),  # nâu khói (nhuộm)
    'chestnut': [tuple(round(v * k) for v, k in zip(c, (0.9, 0.82, 0.8))) for c in HAIR_SRC['lbrown']],  # hạt dẻ
}
# ngoại hình → (tông da, màu tóc); None = giữ tóc
ASIA = {
    'Clara_a': ('B', 'black'), 'Clara_b': ('D', 'black'), 'Clara_c': ('A', 'vdbrown'),
    'Hugo_a': ('C', 'vdbrown'), 'Hugo_b': ('D', 'black'), 'Hugo_c': ('B', 'brown'),
    'Jade_a': ('B', 'black'), 'Jade_b': ('C', 'ash'), 'Jade_c': ('E', 'vdbrown'),
    'Leo_a': ('C', 'black'), 'Leo_b': ('E', 'black'), 'Leo_c': ('A', 'ash'),
    'Lia_a': ('B', 'chestnut'), 'Lia_b': ('D', 'black'), 'Lia_c': ('A', 'vdbrown'),
    'Maya_a': ('B', 'brown'), 'Maya_b': ('D', 'black'), 'Maya_c': ('C', 'black'),
    'Nina_a': ('A', 'black'), 'Nina_b': ('D', 'vdbrown'), 'Nina_c': ('B', 'black'),
    'Otto_a': ('C', 'black'), 'Otto_b': ('D', 'black'), 'Otto_c': ('E', 'brown'),
    'Rosa_a': ('B', 'black'), 'Rosa_b': ('E', 'black'), 'Rosa_c': ('A', 'chestnut'),
    'Sam_a': ('E', 'black'), 'Sam_b': ('B', 'brown'), 'Sam_c': ('D', 'vdbrown'),
    'Theo_a': ('B', 'black'), 'Theo_b': ('D', 'black'), 'Theo_c': ('C', 'brown'),
    'Bank_x': ('B', None), 'Copter_x': ('A', None),
}
# Mắt xanh (dải màu xanh dương + xanh bạc hà, chỉ ở y 22–29 của khung) → nâu đậm / gần đen; điểm sáng trắng của mắt giữ nguyên
EYE_MAP = {(30, 37, 96): (28, 20, 26), (40, 67, 140): (54, 36, 36), (58, 111, 184): (88, 62, 54),
           (140, 243, 188): (122, 88, 70)}  # mống mắt phía sáng (xanh bạc hà)
EYE_Y = (18, 31)
HAIR_Y = 52  # tóc dài nhất (Jade) xuống tới y≈49 của khung

def asianize(im, key):
    skin_t, hair_t = ASIA[key]
    px = im.load()
    fh = meta['frameH']
    present = {px[x, y][:3] for y in range(im.height) for x in range(im.width) if px[x, y][3]}
    head = Counter(px[x, y][:3] for y in range(im.height) for x in range(im.width) if px[x, y][3] and y % fh <= 24)
    skin_map, face_map = {}, {}
    for ramp in SKIN_SRC:
        if ramp[2] in present:
            skin_map.update(zip(ramp, SKIN_ASIA[skin_t]))
            # bóng tóc đổ lên nửa mặt dùng màu tối nhất (cũng là viền người): chỉ trong vùng mặt thì làm sáng lại
            soft = _mix([SKIN_ASIA[skin_t][2]], [SKIN_ASIA[skin_t][3]], 0.1)[0]
            face_map[ramp[4]] = soft
            face_map[ramp[3]] = soft
    hair_map = {}
    if hair_t:
        src = max(HAIR_SRC, key=lambda f: sum(head[c] for c in HAIR_SRC[f]))  # bảng tóc chiếm nhiều nhất ở đầu
        hair_map = dict(zip(HAIR_SRC[src], HAIR_ASIA[hair_t]))
    for y in range(im.height):
        hy = y % fh <= HAIR_Y
        ey = EYE_Y[0] <= y % fh <= EYE_Y[1]
        for x in range(im.width):
            p = px[x, y]
            if not p[3]:
                continue
            c = hair_map.get(p[:3]) if hy else None
            c = c or (face_map.get(p[:3]) if FACE_Y[0] <= y % fh <= FACE_Y[1] and face_inner(px, x, y, p[:3]) else None)
            c = c or skin_map.get(p[:3]) or (EYE_MAP.get(p[:3]) if ey else None)
            if c:
                px[x, y] = (*c, p[3])
    return im

FACE_Y = (16, 30)
def face_inner(px, x, y, col):
    """Pixel bóng nằm trong mặt (không phải viền): cả trái và phải đều có pixel không trong suốt khác màu viền ngoài"""
    w = px.__self__.width if hasattr(px, '__self__') else 10**9
    l = px[x - 1, y] if x > 0 else (0, 0, 0, 0)
    r = px[x + 1, y] if x + 1 < w else (0, 0, 0, 0)
    return l[3] > 0 and r[3] > 0

def soften_eye(im, skin_base):
    """Lia: mắt phải mở to trừng (khối đen 3x4) cạnh mắt trái nhắm → trông cau có. Vẽ lại thành mắt cười ^ như mắt trái."""
    px = im.load()
    fw, fh = meta['frameW'], meta['frameH']
    dark = {(21, 17, 27), (28, 20, 26), (31, 25, 39)}
    for c in range(meta['cols']):
        pts = [(x, y) for x in range(c * fw + fw // 2, (c + 1) * fw) for y in range(22, 31) if px[x, y][3] and px[x, y][:3] in dark]
        if len(pts) < 5:
            continue
        x0, x1 = min(x for x, _ in pts), max(x for x, _ in pts)
        y0, y1 = min(y for _, y in pts), max(y for _, y in pts)
        for x, y in pts:
            px[x, y] = (*skin_base, 255)
        line = (67, 53, 62, 255)
        cx, ey = (x0 + x1) // 2, (y0 + y1) // 2
        for dx, dy in ((-1, 1), (0, 0), (1, 0), (2, 1)):
            px[cx + dx, ey + dy] = line

BASES = {}  # ảnh gốc (chưa đổi da/tóc) cho các ngoại hình phối riêng bên dưới
for key, _ in looks:
    im = Image.open(OUT / f'{key}.png').convert('RGBA')
    BASES[key] = im.copy()
    asianize(im, key)
    if key.startswith('Lia_'):
        soften_eye(im, SKIN_ASIA[ASIA[key][0]][2])
    im.save(OUT / f'{key}.png', optimize=True)
print('asianized', len(looks))

# ---------- ngoại hình phối riêng cho nhân vật chính ----------
# lấy một ngoại hình có sẵn rồi đổi màu tóc / áo (giữ nguyên độ sáng tối của từng pixel)
# bảng màu gốc của bộ office-crew (đo từ sprite): chỉ đổi đúng các màu này để không lem sang da
HAIR_BROWN = {(36, 22, 27), (54, 33, 32), (74, 48, 38), (84, 62, 47), (98, 83, 68), (91, 61, 63), (122, 89, 78), (139, 111, 94)}
POLO_BLUE = {(28, 33, 73), (38, 58, 106), (53, 92, 140), (32, 26, 54), (31, 28, 59)}
POLO_COLLAR = {(70, 160, 155), (114, 185, 146)}
PANTS_BLUE = {(38, 43, 85), (54, 72, 124), (35, 29, 57), (74, 110, 163)}
TEE_BLACK = {(30, 30, 35), (44, 45, 52), (58, 61, 68), (67, 77, 78), (82, 90, 86), (24, 25, 30)}

def colors(cs, y0=0, y1=99):
    return lambda c, y: c in cs and y0 <= y <= y1

def recolor(src, rules):
    im = BASES[src].copy()  # dựng từ ảnh gốc: luật đổi màu dưới đây đo trên bảng màu gốc
    px = im.load()
    im.info['new'] = []
    for test, target in rules:
        made = set()
        im.info['new'].append(made)
        cols = {}
        for yy in range(im.height):
            for xx in range(im.width):
                p = px[xx, yy]
                if p[3] > 0 and test(p[:3], yy % meta['frameH']):
                    cols.setdefault(p[:3], []).append((xx, yy))
        if not cols:
            continue
        ref = sorted(lum(c) for c in cols)[len(cols) // 2] or 1
        for c, pts in cols.items():
            k = lum(c) / ref
            nc = tuple(max(0, min(255, round(t * k))) for t in target)
            made.add(nc)
            for xx, yy in pts:
                px[xx, yy] = (*nc, px[xx, yy][3])
    return im

HAIR_BLOND = {(216, 180, 106), (246, 212, 133), (155, 127, 98), (255, 233, 174), (255, 221, 159), (101, 82, 76)}
POLO_GREEN = {(31, 49, 57), (43, 84, 81), (59, 110, 90), (73, 125, 84), (108, 145, 103)}
SUIT = (48, 48, 58)
SHOES = lambda c, y: y >= 60 and lum(c) > 110
CUSTOM = {
    # Bank (CEO): tóc nâu vuốt ngược, vest đen, áo thun đen bên trong, ghim cài áo bạc
    'Bank_x': ('Leo_c', [(colors(HAIR_BLOND, 0, 32), (120, 78, 50)), (colors(POLO_GREEN, 28, 52), SUIT), (colors(PANTS_BLUE, 44, 70), (34, 34, 42)), (SHOES, (40, 36, 40))], 'Bank', 'CEO'),
    # Copter (thư ký): tóc đen gọn, vest đen, sơ mi trắng, cà vạt đen
    'Copter_x': ('Leo_a', [(colors(HAIR_BROWN, 0, 32), (30, 28, 36)), (colors(POLO_BLUE, 28, 52), (34, 34, 42)), (colors(PANTS_BLUE, 44, 70), (34, 34, 42)), (SHOES, (40, 36, 40)), (colors(POLO_COLLAR, 28, 52), (46, 46, 56))], 'Copter', 'Personal assistant'),
}
def chest(im, suit):
    """Tâm ngực ở các khung nhìn xuống (hàng 0): [(cx, ny)]"""
    px = im.load()
    fw = meta['frameW']
    out = []
    for c in range(meta['cols']):
        pts = [(x, y) for x in range(c * fw, (c + 1) * fw) for y in range(28, 53) if px[x, y][:3] in suit]
        if not pts:
            continue
        xs = sorted(x for x, _ in pts)
        cx = (xs[0] + xs[-1] + 1) // 2
        out.append((cx, min(y for x, y in pts if abs(x - cx) <= 1)))
    return px, out

def shirt_and_tie(im, suit, tie):
    px, pts = chest(im, suit)
    white = (240, 240, 244, 255)
    tie_d = tuple(min(255, v + 25) for v in tie[:3]) + (255,)
    for cx, ny in pts:
        for dy, half in ((0, 3), (1, 3), (2, 3), (3, 2), (4, 2), (5, 1), (6, 1)):  # sơ mi chữ V
            for x in range(cx - half, cx + half):
                px[x, ny + dy] = white
        for dy in range(1, 9):  # cà vạt 2px
            if dy < 8:
                px[cx - 1, ny + dy] = tie
            px[cx, ny + dy] = tie_d if dy < 7 else tie

def tee_and_pin(im, suit):
    px, pts = chest(im, suit)
    tee, tee_l = (16, 16, 20, 255), (28, 28, 34, 255)
    for cx, ny in pts:
        for dy, half in ((0, 3), (1, 3), (2, 3), (3, 2), (4, 2), (5, 1), (6, 1)):  # áo thun đen chữ V sâu
            for x in range(cx - half, cx + half):
                px[x, ny + dy] = tee_l if dy == 0 else tee
        for x, y, c in ((cx + 4, ny + 3, (240, 242, 250)), (cx + 5, ny + 3, (190, 194, 206)), (cx + 4, ny + 4, (150, 154, 166))):  # ghim bạc
            px[x, y] = (*c, 255)

for key, (src, rules, name, role) in CUSTOM.items():
    im = recolor(src, rules)
    suit = im.info['new'][1] | (im.info['new'][4] if len(im.info['new']) > 4 else set())
    if key == 'Bank_x':
        tee_and_pin(im, suit)
    else:
        shirt_and_tie(im, suit, (18, 18, 24, 255))
    asianize(im, key)  # chỉ đổi tông da, giữ tóc đã phối
    im.save(OUT / f'{key}.png', optimize=True)
    meta['looks'][key] = {'name': name, 'role': role, 'body': 'M'}

# ---------- biến thể cho nhân viên phụ: đổi màu áo/quần + màu tóc ----------
import colorsys
VARIANTS = {  # gốc: (xoay màu áo theo độ, tóc mới)
    'Leo_a': (140, 'brown'), 'Leo_b': (200, 'vdbrown'), 'Leo_c': (90, 'black'), 'Theo_a': (160, 'brown'),
    'Theo_b': (110, 'vdbrown'), 'Theo_c': (220, 'black'), 'Otto_a': (180, 'brown'), 'Otto_b': (120, 'vdbrown'),
    'Otto_c': (60, 'black'), 'Maya_a': (150, 'black'), 'Jade_a': (100, 'brown'), 'Rosa_b': (200, 'vdbrown'),
}
def variant(key, turn, hair_new):
    im = Image.open(OUT / f'{key}.png').convert('RGBA')
    px = im.load()
    fh = meta['frameH']
    skin = {c for r in SKIN_ASIA.values() for c in r}
    hair_old = ASIA[key][1]
    hair_map = dict(zip(HAIR_ASIA[hair_old], HAIR_ASIA[hair_new])) if hair_old and hair_old != hair_new else {}
    cache = {}
    for y in range(im.height):
        fy = y % fh
        for x in range(im.width):
            p = px[x, y]
            if not p[3]:
                continue
            c = p[:3]
            if fy <= HAIR_Y and c in hair_map:
                px[x, y] = (*hair_map[c], p[3])
            elif fy >= 33 and c not in skin:
                if c not in cache:
                    h, l, s_ = colorsys.rgb_to_hls(*(v / 255 for v in c))
                    cache[c] = tuple(round(v * 255) for v in colorsys.hls_to_rgb((h + turn / 360) % 1, l, s_)) if s_ > 0.22 and 0.12 < l < 0.92 else c
                px[x, y] = (*cache[c], p[3])
    return im
for key, (turn, hair) in VARIANTS.items():
    vk = f'{key}_v'
    variant(key, turn, hair).save(OUT / f'{vk}.png', optimize=True)
    meta['looks'][vk] = {**meta['looks'][key], 'extra': True}
print('variants', len(VARIANTS))
(OUT.parent.parent.parent / 'src/content/crew.json').write_text(json.dumps(meta, indent=1, ensure_ascii=False) + '\n')
print('custom', list(CUSTOM))
