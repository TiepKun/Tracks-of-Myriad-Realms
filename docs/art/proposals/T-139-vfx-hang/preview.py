"""T-139. Ghép preview: mỗi hàng là một dải 8 khung trên nền hang tối. Chạy: python3 preview.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from vfxlib import OUT, PAL, read_png, write_png
IDS = ['o-gai-dat','o-gai-dam','o-gai-het','mat-giap','vo-giap','dien-rong','dien-rong-phu','boss-dap-re','boss-doi-giai-doan','dai-lua-kich','dai-lua-chay']
for v in 'ab':
    strips = [read_png(OUT / f'{v}-{s}.png')[2] for s in IDS]
    W, H = 960, 120
    def pix(x, y):
        r = y // H
        sx, sy = x, y % H
        px = strips[r](sx, sy) if callable(strips[r]) else None
        if px and px[3]: return px
        # nền hang: sàn tối có ô caro 4px nhẹ, vạch tách hàng và khung
        c = PAL['n2'] if ((x // 16 + (y % H) // 16) % 2) else PAL['n1']
        if sy < 2 or x % 120 == 0: c = PAL['n4']
        return c
    write_png(OUT / f'{v}-preview.png', W, H * len(IDS), pix)
    print('ghi', f'{v}-preview.png')
