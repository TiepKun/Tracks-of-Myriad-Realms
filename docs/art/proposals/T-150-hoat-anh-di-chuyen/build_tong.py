"""python build_tong.py -> a/b-tong.gif + a/b-preview.png (ghep tat ca hoat anh chay cung luc, huong xuong-phai)."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
D = Path(__file__).resolve().parent
S = 3; CW, CH = 48*S, 32*S; BG = (255,243,214)
FONT = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 13)
FONT2 = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Unicode.ttf', 15)
tiles = [('nam','Nam','idle','Đứng'),('nam','Nam','di','Đi'),('nam','Nam','chay','Chạy'),
         ('nu','Nữ','idle','Đứng'),('nu','Nữ','di','Đi'),('nu','Nữ','chay','Chạy'),
         ('nam-o','Nấm Ô','idle','Đứng'),('nam-o','Nấm Ô','di','Đi'),
         ('oc','Ốc','idle','Đứng'),('oc','Ốc','di','Đi'),
         ('bo-den','Bọ Đèn','idle','Đứng'),('bo-den','Bọ Đèn','di','Đi'),
         ('cu-la-ban','Cú La Bàn','idle','Đứng'),('cu-la-ban','Cú La Bàn','di','Đi')]
COLS, LAB = 7, 22
def load(x, i, act):
    h = json.load(open(D/f'{x}-khung-nguoi.json')); pt = json.load(open(D/f'{x}-khung-pet.json'))['characters']
    meta = h[f'{x}-{i}-{act}'] if f'{x}-{i}-{act}' in h else pt[i]['actions'][act]
    strip = Image.open(D/f'{x}-{i}-{act}.png').convert('RGBA')
    fr = []
    for k in range(meta['frames']):
        c = strip.crop((k*96,0,k*96+96,64)).resize((48,32), Image.NEAREST).resize((CW,CH), Image.NEAREST)
        t = Image.new('RGBA',(CW,CH),BG+(255,)); t.alpha_composite(c); fr.append(t)
    return fr, meta['ms']
for x, name in (('a','A · Nảy mạnh'),('b','B · Gọn sát T-104 B')):
    data = [load(x,i,a) for i,_,a,_ in tiles]
    STEP, TOTAL = 20, 2040
    W = COLS*CW; rows = 2; H = 34 + rows*(CH+LAB)
    frames = []
    for t in range(0, TOTAL, STEP):
        im = Image.new('RGB',(W,H),BG); d = ImageDraw.Draw(im)
        d.rectangle((0,0,W,28),fill=(58,42,63)); d.text((8,5),f'T-150 · Phương án {name} · hướng xuống-phải',font=FONT2,fill=(255,224,155))
        for n,((i,lab,a,al),(fr,ms)) in enumerate(zip(tiles,data)):
            tot = sum(ms); tt = t % tot; k = 0
            while tt >= ms[k]: tt -= ms[k]; k += 1
            cx, cy = (n%COLS)*CW, 34+(n//COLS)*(CH+LAB)
            im.paste(fr[k].convert('RGB'),(cx,cy))
            d.text((cx+4,cy+CH+3),f'{lab} · {al}',font=FONT,fill=(58,42,63))
        frames.append(im)
    pal = frames[0].quantize(128, method=Image.MEDIANCUT, dither=Image.NONE)
    q = [f.quantize(palette=pal, dither=Image.NONE) for f in frames]
    q[0].save(D/f'{x}-tong.gif', save_all=True, append_images=q[1:], duration=STEP, loop=0, disposal=1, optimize=False)
    frames[30].save(D/f'{x}-preview.png', optimize=True)
