"""Biến thể áo sáng màu cho nhân viên phụ có áo đen/xám tối (chìm trên sàn gỗ).

Đọc sprite đã xuất ở public/sprites/crew, đổi các pixel áo tối ít bão hòa (vùng thân trên)
sang màu tươi, giữ tỉ lệ sáng tối. Chạy sau build_crew.py:  python3 scripts/crew_bright.py
"""
import colorsys, json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/sprites/crew'
META = ROOT / 'src/content/crew.json'
meta = json.loads(META.read_text())
FH = meta['frameH']
# nguồn → (tên mới, màu áo mới, dải y của áo trong khung)
BRIGHT = {
    'Jade_b': ('Jade_b_br', (255, 140, 66), (30, 48)),
    'Theo_c_v': ('Theo_c_br', (80, 170, 255), (30, 46)),
}
lum = lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
for src, (key, target, (y0, y1)) in BRIGHT.items():
    im = Image.open(OUT / f'{src}.png').convert('RGBA')
    px = im.load()
    pts = []
    for y in range(im.height):
        if not (y0 <= y % FH <= y1):
            continue
        for x in range(im.width):
            p = px[x, y]
            if not p[3]:
                continue
            h, l, s = colorsys.rgb_to_hls(*(v / 255 for v in p[:3]))
            if s < 0.3 and 0.12 < l < 0.42:
                pts.append((x, y, lum(p[:3])))
    if not pts:
        continue
    ref = sorted(t for *_, t in pts)[len(pts) // 2] or 1
    for x, y, t in pts:
        k = min(1.35, t / ref)
        px[x, y] = (*(max(0, min(255, round(v * k))) for v in target), px[x, y][3])
    im.save(OUT / f'{key}.png', optimize=True)
    meta['looks'][key] = {**meta['looks'][src], 'extra': True}
META.write_text(json.dumps(meta, indent=1, ensure_ascii=False) + '\n')
print('bright', [v[0] for v in BRIGHT.values()])
