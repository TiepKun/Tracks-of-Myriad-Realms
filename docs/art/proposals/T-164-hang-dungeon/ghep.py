"""Ghép ảnh so sánh: hang hiện tại và ba phương án, có nhãn."""
from dung import *
g = Image.open(ROOT/'docs/art/ingame/T-153/game-cua-re.png').convert('RGB').resize((480, 270), 0)
s = Image.new('RGB', (964, 544), '#0d0719')
for i, (t, im) in enumerate([('Đang có', g)]+[(n, Image.open(OUT/f'{k}-1-cua.png').convert('RGB').resize((480, 270), 0)) for k, n in (('A', 'A · Đền cổ'), ('B', 'B · Hang đá'), ('C', 'C · Hầm ngục'))]):
    im = im.convert('RGBA')
    c.im, c.d = im, ImageDraw.Draw(im)
    w = c.measure(t, True)
    c.plate(470-w-24, 236, 470, 260)
    c.label(470-w-12, 244, t, c.SUN, True)
    s.paste(im.convert('RGB'), ((i % 2)*484, (i//2)*274))
s.resize((1928, 1088), 0).save(OUT/'so-sanh.png')
s.save(Path(__file__).parent/'so-sanh.png')
