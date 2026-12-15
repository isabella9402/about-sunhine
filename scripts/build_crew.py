"""Xuất sprite nhân vật office-crew (repo riêng tư about-sunhine-assets) sang public/sprites/crew.

Mỗi ngoại hình thành 1 ảnh: 4 hàng (down, left, right, up) × 9 cột (đứng yên + 8 bước đi),
cắt bớt phần trống quanh nhân vật. Chạy:  python3 scripts/build_crew.py ../about-sunhine-assets
"""
import json, sys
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

# ---------- ngoại hình phối riêng cho nhân vật chính ----------
# lấy một ngoại hình có sẵn rồi đổi màu tóc / áo (giữ nguyên độ sáng tối của từng pixel)
def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

# bảng màu gốc của bộ office-crew (đo từ sprite): chỉ đổi đúng các màu này để không lem sang da
HAIR_BROWN = {(36, 22, 27), (54, 33, 32), (74, 48, 38), (84, 62, 47), (98, 83, 68), (91, 61, 63), (122, 89, 78), (139, 111, 94)}
POLO_BLUE = {(28, 33, 73), (38, 58, 106), (53, 92, 140), (32, 26, 54), (31, 28, 59)}
POLO_COLLAR = {(70, 160, 155), (114, 185, 146)}
PANTS_BLUE = {(38, 43, 85), (54, 72, 124), (35, 29, 57), (74, 110, 163)}
TEE_BLACK = {(30, 30, 35), (44, 45, 52), (58, 61, 68), (67, 77, 78), (82, 90, 86), (24, 25, 30)}

def colors(cs, y0=0, y1=99):
    return lambda c, y: c in cs and y0 <= y <= y1

def recolor(src, rules):
    im = Image.open(OUT / f'{src}.png').convert('RGBA')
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
    im.save(OUT / f'{key}.png', optimize=True)
    meta['looks'][key] = {'name': name, 'role': role, 'body': 'M'}
(OUT.parent.parent.parent / 'src/content/crew.json').write_text(json.dumps(meta, indent=1, ensure_ascii=False) + '\n')
print('custom', list(CUSTOM))
