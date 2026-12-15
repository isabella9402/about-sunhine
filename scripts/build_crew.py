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
