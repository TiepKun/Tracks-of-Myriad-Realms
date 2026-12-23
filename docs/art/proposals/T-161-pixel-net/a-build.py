"""Dấu Chân Vạn Giới · T-161 · A — vẽ trên lưới 240 × 160.
Dựng lại bằng python3 -B a-build.py
Phụ thuộc duy nhất là Pillow. Không cần font hay ảnh đầu vào.
"""
from contextlib import contextmanager
from pathlib import Path
from random import Random
from unicodedata import normalize

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
SIZE = (240, 160)
ZOOM = 6
# Số 0 dành cho vùng trong suốt khi ghép các lớp. Hai cảnh dùng chung 28 màu.
SWATCHES = """
    281c39 503265 8050bc b588f5 e7caff
    fffef1 fff2be ffda8d eaa260 b9694a 743e43
    ba3549 ff6351 ff9e72 ff902b ffd339 fff681
    164347 197252 43a449 8ad440 cbef50 e5f598
    118378 35d59c 93efc9 d8ffed b7d688
""".split()
(K, PLUM, IRIS, LILAC, LAV,
 W, CREAM, SAND, OCHRE, CLAY, BARK,
 RED, CORAL, PEACH, ORANGE, GOLD, SUN,
 PINE, JADE, LEAF, LIME, PEAR, PALE,
 TEAL, MINT, ICE, FOAM, SAGE) = range(1, 29)
PALETTE = bytes.fromhex('000000' + ''.join(SWATCHES))


def sheet(size, c=0):
    im = Image.new('P', size, c)
    im.putpalette(PALETTE)
    return im


def select(im):
    global page, pen
    page = im
    pen = ImageDraw.Draw(page)


def dot(c, x, y):
    pen.point((x, y), c)


def box(c, x, y, x1, y1):
    pen.rectangle((x, y, x1, y1), fill=c)


def oval(c, x, y, x1, y1):
    pen.ellipse((x, y, x1, y1), fill=c)


def poly(c, *pts):
    pen.polygon(pts, fill=c)


def line(c, *pts):
    pen.line(pts, fill=c)


def dash(c, x, y, n):
    line(c, x, y, x+n-1, y)


def cut(c, x, y, x1, y1, d=2):
    """Chữ nhật vát góc đúng d pixel."""
    poly(c, x+d,y, x1-d,y, x1,y+d, x1,y1-d,
         x1-d,y1, x+d,y1, x,y1-d, x,y+d)


@contextmanager
def layer(w, h, dx=0, dy=0, edge=None, name=None):
    """Ghép tại tọa độ nguyên. Viền bằng bốn láng giềng, kể cả ngoài mép lớp."""
    saved = page
    sprite = sheet((w, h))
    select(sprite)
    try:
        yield
    finally:
        select(saved)
    mask = sprite.point([0] + [255]*255, mode='L')
    if edge:
        for u,v in ((-1,0), (0,-1), (1,0), (0,1)):
            page.paste(edge, (dx+u,dy+v,dx+w+u,dy+h+v), mask)
    page.paste(sprite, (dx,dy), mask)
    if name:
        a,b,c,d = sprite.getbbox()
        rim = int(bool(edge))
        assert (0 <= dx+a-rim and dx+c+rim <= page.width and
                0 <= dy+b-rim and dy+d+rim <= page.height), name
        print(f'{name}  {c-a+2*rim} × {d-b+2*rim} px')


def save(slug):
    assert page.size == SIZE and 0 not in page.getdata()
    used = len(page.getcolors())
    assert used <= 28
    big = page.resize((SIZE[0]*ZOOM, SIZE[1]*ZOOM), Image.Resampling.NEAREST)
    for img, path in ((page, OUT / f'a-{slug}-1x.png'), (big, OUT / f'A-{slug}.png')):
        img.save(path, optimize=True)
        print(f'{path.name}  {img.width} × {img.height}  {used} màu  {path.stat().st_size} B')


# Nét chữ thủ công. Mỗi số là một hàng bit, từ trên xuống, cao 7 px.
FONT = {
    'A': (14,17,17,31,17,17,17), 'B': (30,17,17,30,17,17,30),
    'C': (15,16,16,16,16,16,15), 'D': (30,17,17,17,17,17,30),
    'Đ': (30,17,17,57,17,17,30), 'G': (15,16,16,23,17,17,15),
    'H': (17,17,17,31,17,17,17), 'L': (8,8,8,8,8,8,15),
    'M': (17,27,21,21,17,17,17), 'N': (17,25,25,21,19,19,17),
    'P': (30,17,17,30,16,16,16), 'R': (30,17,17,30,20,18,17),
    'S': (15,16,16,14,1,1,30), 'T': (31,4,4,4,4,4,4),
    'X': (17,17,10,4,10,17,17), 'Y': (17,17,10,4,4,4,4),
    'a': (0,0,14,1,15,9,15), 'b': (8,8,14,9,9,9,14),
    'c': (0,0,7,8,8,8,7), 'd': (1,1,7,9,9,9,7),
    'đ': (7,2,14,18,18,18,14), 'e': (0,0,6,9,15,8,7),
    'g': (0,0,7,9,9,9,7,1,14), 'h': (8,8,14,9,9,9,9),
    'i': (1,0,1,1,1,1,1), 'k': (8,8,9,10,12,10,9),
    'l': (2,2,2,2,2,2,1), 'm': (0,0,26,21,21,21,21),
    'n': (0,0,14,9,9,9,9), 'o': (0,0,6,9,9,9,6),
    'p': (0,0,14,9,9,9,14,8,8), 'r': (0,0,3,4,4,4,4),
    's': (0,0,7,8,6,1,14), 't': (0,4,14,4,4,4,3),
    'u': (0,0,9,9,9,9,7), 'v': (0,0,9,9,9,9,6),
    'y': (0,0,9,9,9,9,7,1,14), ',': (0,0,0,0,0,1,1,2),
    '0': (6,9,9,9,9,9,6), '1': (2,6,2,2,2,2,7),
    '2': (14,1,1,6,8,8,15), '3': (14,1,1,6,1,1,14),
    '4': (2,6,10,10,15,2,2), '/': (1,1,2,2,4,4,8),
    '!': (1,1,1,1,1,0,1),
}


def letter(x, y, ch, ink):
    if ch == ' ':
        return 3
    base,*marks = normalize('NFD',ch)
    rows = FONT[base]
    w = max(rows).bit_length()
    horn = '\u031b' in marks
    if ink:
        for dy,bits in enumerate(rows):
            if dy == 0 and base == 'i' and marks:
                continue
            for dx in range(w):
                if bits & (1 << (w-1-dx)):
                    dot(ink,x+dx,y+dy)
        cx = x + w//2
        yy = y-2 if base.isupper() else y
        if base == 'đ':
            dot(ink,x+3,y-1)
        if horn:
            line(ink,x+w-1,y+2,x+w,y+1,x+w,y)
        if '\u0302' in marks:
            line(ink,cx-1,yy,cx,yy-1,cx+1,yy)
            yy -= 2
            cx += -1 if '\u0300' in marks else 1
            if '\u0309' in marks or '\u0300' in marks:
                yy -= 1
        if '\u0306' in marks:
            line(ink,cx-2,yy-1,cx-1,yy,cx,yy,cx+1,yy-1)
            yy -= 2
        if '\u0301' in marks:
            line(ink,cx,yy,cx+1,yy-1)
        if '\u0300' in marks:
            line(ink,cx-1,yy-1,cx,yy)
        if '\u0309' in marks:
            line(ink,cx-1,yy-2,cx+1,yy-2,cx+1,yy-1,cx,yy)
        if '\u0323' in marks:
            dot(ink,x+(w-1)//2,y+8)
    return w + 1 + int(horn)


def write(x, y, s, c=W):
    for ch in s:
        x += letter(x,y,ch,c)
    return x


def width(s):
    return write(0,0,s,None)-1


def sparkle(x,y,c=W):
    dash(c,x-1,y,3)
    line(c,x,y-2,x,y+2)


# Cú La Bàn nhìn chéo sau, đuôi gần máy và cánh phải hướng vào sân.
def owl(x, y):
    with layer(103,62,x,y,K,'Cú La Bàn / trận'):
        # Cánh xa, các lông dài xòe ra thành một quạt.
        poly(IRIS, 50,34, 66,31, 80,25, 93,24, 102,19, 100,25,
             97,28, 102,28, 96,34, 90,36, 96,37, 91,40, 83,42,
             88,44, 83,46, 74,47, 78,50, 68,50, 60,48, 55,51)
        poly(PLUM, 58,36, 76,34, 87,29, 83,33, 97,28, 87,35, 80,37,
             89,37, 80,42, 72,41, 76,46, 69,46, 73,49, 63,48, 56,44)
        line(K, 81,34, 87,32, 96,28, 97,28)
        line(K, 75,38, 84,37, 91,36)
        line(K, 71,42, 79,42, 83,42)
        line(K, 63,44, 71,46, 74,47)
        poly(LILAC, 57,34, 81,25, 89,25, 82,28, 85,28, 78,31, 69,31, 64,35)
        poly(LAV, 71,29, 82,25, 85,25, 78,28)
        poly(ORANGE, 93,24, 96,23, 94,28, 91,29)
        poly(ORANGE, 91,31, 94,30, 91,35, 88,35)
        poly(ORANGE, 86,37, 89,37, 85,40, 82,41)
        line(GOLD, 101,20, 100,23, 98,24)
        line(GOLD, 101,29, 98,31)
        # Móng ở mép bụng.
        with layer(30,9,34,50,K):
            for a,b in ((1,0),(19,0)):
                poly(ORANGE,a,b, a+7,b, a+8,b+5, a+4,b+6, a+3,b+7, a+2,b+5, a,b+5)
                box(GOLD,a+5,b+3,a+8,b+5)
                line(K,a+4,b+6,a+5,b+4)
                dash(SUN,a+6,b+3,2)
                box(GOLD,a+2,b+5,a+3,b+6)
                line(K,a+5,b+4,a+4,b+6)
                dot(ORANGE,a+7,b+6)
        oval(PLUM,29,26,67,54)
        oval(IRIS,34,28,63,52)
        poly(LILAC,46,37, 57,38, 55,44, 53,42, 49,48, 46,43, 43,45, 41,39)
        poly(PLUM,49,49, 54,46, 54,49, 60,45, 59,49, 57,52, 47,53)
        # Ba lông đuôi.
        with layer(34,18,19,44,K):
            poly(PLUM, 14,0, 32,0, 32,13, 27,16, 23,13, 17,17,
                 10,17, 11,13, 5,14, 0,14)
            poly(IRIS, 14,0, 23,0, 18,9, 13,12, 3,13)
            poly(LILAC, 15,0, 24,0, 18,5, 13,7)
            poly(IRIS, 26,0, 28,2, 25,9, 20,13, 13,15, 20,7)
            line(K,11,13, 18,9, 20,6)
            line(K,23,13, 26,9, 27,6)
            poly(ORANGE, 7,8, 11,7, 9,10, 12,12, 8,12, 6,11)
            line(GOLD, 14,13, 16,14, 20,14)
        # Cánh gần. Viền đen chỉ ngăn các lớp lớn.
        with layer(45,38,0,16,K):
            poly(PLUM, 0,0, 12,5, 22,7, 34,14, 44,17, 42,28, 38,35, 34,37,
                 32,32, 23,37, 22,31, 16,33, 11,33, 15,27, 9,27, 3,25, 11,21,
                 5,18, 1,13, 9,13, 3,8)
            poly(IRIS,0,0, 14,6, 21,7, 34,14, 41,19, 38,25, 33,31, 34,24,
                 27,31, 24,32, 26,25, 19,29, 15,29, 19,24, 8,24, 15,20,
                 7,17, 4,14, 16,14, 7,10)
            poly(LILAC,1,1, 12,5, 21,7, 33,14, 19,10, 11,9, 14,11, 8,9)
            line(K,9,13, 17,14, 21,15)
            line(K,11,21, 19,20, 24,19)
            line(K,15,27, 22,23, 26,21)
            line(K,22,31, 28,25, 30,22)
            line(K,32,32, 34,25)
            poly(ORANGE,9,4, 13,5, 16,11, 12,10)
            poly(ORANGE,10,14, 14,15, 18,19, 14,19)
            poly(ORANGE,12,22, 16,21, 20,23, 16,25)
            poly(ORANGE,18,27, 20,25, 24,27, 21,29)
            poly(ORANGE,26,29, 28,27, 32,28, 31,31)
            dash(GOLD,11,5,2)
            dash(GOLD,11,15,3)
            dash(GOLD,14,22,3)
            poly(GOLD,0,0, 4,2, 3,5)
            poly(GOLD,1,13, 5,14, 5,16)
            # Lông phủ đầu cánh.
            poly(PLUM,15,8, 23,8, 37,14, 42,19, 39,29, 36,25, 31,28, 30,23,
                 23,25, 25,20, 18,19, 21,16, 15,13, 20,13)
            poly(LILAC,15,7, 23,8, 33,13, 39,18, 39,23,
                 34,21, 31,25, 29,20, 25,22, 26,18, 20,18, 23,15, 18,14,
                 24,13, 20,12)
            poly(IRIS,24,15, 29,14, 27,17, 26,20, 26,18, 22,18)
            poly(IRIS,32,17, 36,19, 32,22)
            line(LAV,16,7, 22,8, 26,10)
            poly(IRIS,21,18, 29,17, 33,21, 29,24, 29,21, 24,23, 25,20)
            line(LILAC,22,18, 27,19, 25,21)
            line(LILAC,30,20, 31,22, 30,23)
        # Vòng lông kem.
        with layer(43,15,26,26,K):
            poly(OCHRE, 5,0, 33,0, 42,9, 40,10, 35,9, 36,12, 31,12, 27,10,
                 27,14, 22,13, 19,11, 16,14, 13,13, 11,11, 6,13, 5,10, 0,10)
            poly(CREAM, 6,1, 33,1, 41,8, 37,9, 32,7, 34,11, 29,10,
                 24,7, 26,12, 21,11, 18,8, 16,12, 12,10, 11,7, 7,11,
                 6,9, 2,9)
            poly(W, 26,4, 31,4, 33,9, 30,8)
            poly(W, 15,3, 19,4, 16,10, 14,8)
            line(BARK, 19,11, 18,9)
            line(BARK, 6,12, 8,10)
        # Đầu hơi ngoảnh. Mào bên kia ngắn hơn do phối cảnh.
        with layer(51,34,19,0,K):
            poly(IRIS, 29,12, 38,5, 46,1, 44,9, 39,17)
            poly(LILAC, 32,12, 40,6, 45,2, 41,11)
            poly(ORANGE,37,11, 44,4, 41,11)
            line(K,32,10, 36,11, 40,14)
            oval(PLUM,5,8,45,33)
            oval(IRIS,6,8,45,31)
            poly(LILAC,7,18, 11,13, 18,9, 28,8, 35,10, 40,14, 44,18, 42,24,
                 31,20, 27,22, 24,19, 19,22, 16,19, 11,20)
            line(LAV,19,9, 27,9, 33,10, 38,13)
            poly(PLUM,6,19, 11,25, 11,23, 18,27, 16,24, 26,29, 30,31,
                 28,33, 18,32, 11,29, 7,25)
            poly(PLUM,34,14, 41,16, 45,21, 43,27, 36,31, 30,32,
                 33,28, 31,24, 34,21, 32,20)
            poly(CREAM,35,14, 40,15, 44,18, 45,22, 43,26, 39,29, 33,31,
                 35,27, 33,24, 36,21, 34,20)
            poly(W,36,15, 40,16, 43,18, 39,20, 35,19)
            poly(SAND,34,30, 39,25, 43,24, 40,28)
            # Mỏ, mí trên và ánh mắt.
            poly(K,44,21, 48,21, 50,24, 44,24)
            poly(ORANGE,45,21, 48,21, 50,24, 45,24)
            dash(GOLD,45,21,4)
            dash(GOLD,45,22,2)
            poly(K,35,17, 39,18, 44,18, 43,23, 41,24, 39,23, 38,20)
            box(ORANGE,40,20,42,22)
            box(K,41,19,42,21)
            dot(W,40,20)
            dash(GOLD,41,22,2)
            # Mào chữ V, kéo dài về phía máy.
            poly(PLUM,0,0, 10,4, 17,9, 24,15, 20,21, 12,17, 10,19, 6,14)
            poly(LILAC,0,0, 9,4, 17,9, 22,15, 17,16, 13,14, 10,16, 6,12)
            poly(LAV,1,1, 9,4, 18,10, 15,10, 9,7)
            poly(IRIS,3,4, 12,10, 16,15, 10,13, 8,15)
            line(PLUM,22,14, 25,17, 21,19)
            line(LAV,24,12, 27,13, 29,15)
            line(IRIS,24,18, 28,19, 31,17)
        # Kim nổi lộ ra phía trước ngực, ngoài đường viền cánh.
        compass(73,41)


def compass(x,y):
    with layer(19,19,x-9,y-9,K):
        oval(K,2,2,16,16)
        oval(GOLD,3,3,15,15)
        oval(PLUM,4,4,14,14)
        for i,j in ((9,2),(9,16),(2,9),(16,9)):
            poly(SUN, i,j-1,i+1,j,i,j+1,i-1,j)
        poly(K,15,0, 12,11, 3,18, 6,7)
        poly(GOLD,15,0, 11,10, 7,8)
        poly(SUN,15,0, 9,9, 7,8)
        poly(CORAL,3,18, 7,8, 11,10)
        poly(ORANGE,3,18, 7,8, 9,9)
        oval(K,7,7,11,11)
        oval(W,8,8,10,10)


# Bọ Đèn lơ lửng. Vẽ các đôi chân trước khi ghép bụng và mặt.
def beetle(x,y):
    with layer(54,40,x-1,y-1,name='Bọ Đèn / trận'):
        for a,b,u,v in [(13,26,7,35), (17,27,14,37), (22,27,21,38),
                        (26,26,28,37), (30,25,35,37), (36,23,43,35)]:
            s = 1 if u > a else -1
            for j in range(2):
                line(K,a+j,b, u+s+j,v-5, u+s+j,v-4, u+j,v-2)
            cut(K,u-1,v-3,u+2,v+1,1)
            box(GOLD,u,v-2,u+1,v-1)
            dot(ORANGE,u,v)
        beetle_body()


def beetle_body():
    with layer(52,32,1,1,K):
        # Gốc cánh xa.
        with layer(12,19,21,0,K):
            poly(TEAL, 1,17, 0,7, 2,3, 6,0, 9,3, 11,9, 10,17)
            poly(ICE, 2,14, 1,7, 3,3, 6,0, 9,5, 10,10, 8,16)
            line(FOAM,3,6, 5,3, 6,2)
            line(MINT,6,6, 7,10, 7,15)
        # Cuống và lồng sáng phía đuôi.
        poly(TEAL,30,13, 36,6, 44,13, 38,23)
        with layer(16,16,33,0,K):
            oval(ORANGE,0,0,15,15)
            oval(GOLD,1,0,14,13)
            oval(SUN,2,1,13,12)
            oval(W,3,2,10,9)
            box(SUN,9,7,9,9)
            dot(W,10,10)
            line(CREAM,13,9, 12,11, 10,12)
        oval(PINE,10,12,39,29)
        oval(TEAL,11,11,38,28)
        oval(MINT,12,10,36,24)
        poly(CREAM,17,20, 32,21, 33,25, 28,28, 22,28, 17,26)
        line(OCHRE,28,24, 28,26, 29,27)
        line(OCHRE,32,23, 32,25)
        with layer(15,10,31,18,K):
            poly(MINT,0,1, 8,0, 13,3, 14,7, 10,9, 5,8, 2,6)
            poly(ICE,1,2, 8,1, 13,4, 13,7, 8,7)
            line(FOAM,3,2, 10,4, 12,6)
        # Cánh gần có gân mảnh và vạch sáng.
        with layer(22,16,30,11,K):
            poly(TEAL,0,13, 3,7, 13,0, 21,0, 20,6, 17,10, 10,14, 5,15, 1,15)
            poly(MINT,1,12, 4,7, 13,0, 21,0, 20,5, 15,10, 8,13)
            poly(ICE,2,12, 4,7, 13,0, 21,0, 19,4, 10,7)
            line(FOAM,7,6, 13,2, 17,1)
            line(TEAL,2,13, 8,9, 16,5)
            line(FOAM,13,8, 17,6, 18,4)
        # Hai tai lá.
        with layer(29,31,0,0,K):
            poly(TEAL,0,3, 6,5, 10,9, 11,16, 4,15, 1,11)
            poly(MINT,0,3, 6,5, 9,9, 9,12, 5,13, 2,10)
            line(SUN,2,5, 6,9, 7,12)
            poly(TEAL,16,13, 18,7, 21,4, 28,2, 27,9, 24,13, 18,16)
            poly(MINT,17,12, 19,7, 22,4, 28,2, 25,9, 20,13)
            line(ICE,18,10, 21,6, 25,4)
            line(SUN,20,12, 22,8, 26,5)
            oval(TEAL,1,9,25,29)
            oval(MINT,1,9,24,26)
            poly(ICE,3,14, 8,10, 12,9, 18,10, 20,12, 13,11, 8,12)
            poly(GOLD,10,9, 14,9, 12,14)
            dash(SUN,11,9,3)
            # Mặt kem hình hai múi, mắt hổ phách.
            poly(CREAM,2,18, 5,16, 8,16, 11,19, 15,16, 19,16, 22,19,
                 22,24, 19,27, 16,28, 8,28, 4,26, 2,23)
            poly(W,5,16, 8,16, 11,19, 16,16, 19,16, 21,19, 16,18, 11,22, 6,18, 3,19)
            for i in (5,15):
                cut(BARK,i,18,i+3,23,1)
                box(ORANGE,i+1,19,i+3,22)
                dash(GOLD,i+1,22,2)
                dash(ORANGE,i+1,23,2)
                box(K,i,19,i+2,20)
                dash(K,i+1,18,3)
                dot(W,i+1,19)
            dash(PEACH,4,24,3)
            dash(PEACH,18,24,3)
            line(BARK,9,24, 10,25, 11,24, 12,25, 13,24)


# Chân dung vẽ riêng trong 14 × 14, không co ảnh của pet lớn.
def portrait(x,y,kind):
    with layer(14,14,x,y):
        if kind == 'owl':
            oval(PLUM,0,2,13,13)
            poly(IRIS,0,0, 5,3, 9,3, 13,0, 13,8, 11,11, 3,11, 0,8)
            poly(LILAC,1,1, 4,3, 10,3, 12,1, 12,6, 8,7, 6,7, 1,5)
            dash(LAV,5,3,4)
            poly(CREAM,2,5, 6,7, 7,7, 11,5, 12,8, 10,11, 3,11, 1,8)
            for i in (3,9):
                box(K,i,7,i+1,9)
                dot(ORANGE,i,9)
            box(GOLD,6,9,7,10)
            dot(ORANGE,6,11)
            dash(W,3,12,8)
        elif kind == 'bug':
            poly(TEAL,0,0, 4,2, 6,5, 7,5, 9,2, 13,0, 12,5, 10,8, 2,7)
            line(SUN,1,1, 3,3)
            line(SUN,12,1, 10,3)
            oval(MINT,0,3,13,13)
            poly(GOLD,5,3, 8,3, 6,6)
            poly(CREAM,1,8, 4,6, 7,8, 10,6, 12,8, 11,11, 9,12, 4,12, 2,11)
            for i in (3,9):
                box(BARK,i,8,i+1,10)
                dash(ORANGE,i,10,2)
        elif kind == 'cap':
            cut(RED,2,5,11,13)
            cut(CREAM,3,6,10,12)
            for i in (4,9):
                line(K,i,9,i,10)
            cut(RED,0,2,13,8)
            cut(CORAL,1,1,12,6)
            dash(PEACH,4,1,5)
            box(CREAM,3,3,5,5)
            box(CREAM,8,1,9,3)
            dash(CREAM,10,5,2)


def gauge(x,y,n):
    cut(PLUM,x,y,x+n-1,y+6,1)
    box(LEAF,x+1,y+1,x+n-2,y+5)
    box(LIME,x+1,y+1,x+n-2,y+3)
    dash(PEAR,x+1,y+1,n-2)
    box(PEAR,x+n-9,y+1,x+n-2,y+4)
    box(SUN,x+n-4,y+1,x+n-2,y+3)
    for i in range(1,4):
        dot(K,x+n*i//4,y+5)
        dot(LEAF,x+n*i//4,y+4)


def info(x,y,title,level,hp,rim):
    cut(K,x,y,x+96,y+25,3)
    cut(rim,x+1,y+1,x+95,y+24,3)
    cut(K,x+2,y+2,x+94,y+23,2)
    # Hai thẻ có cùng lề và thước máu để đọc nhanh.
    write(x+6,y+6,title)
    s = 'Cấp '+str(level)
    write(x+91-width(s)+1,y+6,s,GOLD)
    write(x+6,y+16,'HP',ICE)
    gauge(x+19,y+16,46)
    write(x+68,y+16,f'{hp}/{hp}',CREAM)


def command(x,y,label,icon,active=False):
    # Khối nút 65 × 21, một hàng sáng trên mép và hai hàng tối ở chân.
    cut(K,x,y,x+64,y+20,3)
    cut(ORANGE if active else PLUM,x+1,y+1,x+63,y+18,2)
    cut(GOLD if active else K,x+2,y+2,x+62,y+17,2)
    dash(SUN if active else IRIS,x+4,y+1,57)
    if active:
        dash(SUN,x+4,y+2,57)
        dash(CLAY,x+4,y+19,57)
    start = (65-width(label)-15)//2
    write(x+start+15,y+7,label,K if active else CREAM)
    with layer(13,13,x+start,y+4):
        if icon == 'hit':
            poly(K,0,7, 3,6, 6,1, 11,1, 7,5, 12,5, 2,12, 5,7)
            line(RED,6,5, 9,2)
            dash(W,1,3,3)
            dot(W,2,2)
            dot(W,2,4)
        elif icon == 'aim':
            oval(MINT,1,1,11,11)
            oval(K,2,2,10,10)
            for i in (0,10):
                dash(ICE,i,6,3)
                line(ICE,6,i,6,i+2)
            poly(SUN,6,3, 8,6, 6,9, 4,6)
        elif icon == 'bag':
            cut(GOLD,3,0,9,5,1)
            box(K,5,1,7,3)
            cut(CLAY,1,3,11,11)
            cut(ORANGE,1,3,11,9,1)
            box(BARK,1,6,11,7)
            dash(GOLD,2,3,9)
            box(CREAM,5,6,7,8)
            dot(ORANGE,6,7)
        else:
            poly(LILAC,6,1, 10,2, 9,6, 12,8, 12,9, 3,10, 3,8)
            line(W,3,10, 10,10, 12,9)
            line(LAV,6,1, 10,2)
            dash(LAV,1,3,4)
            dash(LILAC,0,6,4)
            dash(W,6,5,2)


def battle_ui():
    info(139,18,'Bọ Đèn',1,32,CORAL)
    # Cảnh báo gắn phía trên thẻ địch, chừa khoảng trống cho cổng rễ.
    cut(K,74,2,235,19,3)
    cut(CORAL,75,3,234,18,2)
    cut(K,76,4,233,17,1)
    poly(CORAL,82,6, 86,14, 78,14)
    line(K,82,9,82,11)
    dot(K,82,13)
    u = 89
    for s,col in [('Sắp dùng ',W),('Tia Đèn',GOLD),(', sát thương ',W),('10',GOLD)]:
        u = write(u,8,s,col)

    cut(K,4,130,100,156,3)
    info(4,111,'Cú La Bàn',2,42,GOLD)
    for i,kind in enumerate(('owl','cap','bug')):
        x = 6 + i*19
        cut(GOLD if i == 0 else PLUM,x,137,x+17,154,2)
        cut(K,x+1,138,x+16,153,1)
        portrait(x+2,139,kind)
        if i == 0:
            dash(SUN,x+3,138,12)
            dash(ORANGE,x+3,153,12)
    cut(PLUM,63,137,98,154,2)
    dash(IRIS,65,137,32)
    write(65,143,'Đổi pet',W)
    command(105,112,'Ra chiêu','hit',True)
    command(172,112,'Tập trung','aim')
    command(105,135,'Túi','bag')
    command(172,135,'Chạy','boot')


# Cụm lá xếp tầng. Các mảng sáng chung nguồn nắng phía trên trái.
GREENS = (PINE,JADE,LEAF,LIME,PEAR)
BRIGHT = (JADE,LEAF,LIME,PEAR,PALE)
DEEP = (PINE,PINE,JADE,LEAF,LIME)
MIST = (SAGE,SAGE,PALE,PALE,CREAM)
BLOOM = (BARK,RED,CORAL,PEACH,SAND)
HONEY = (CLAY,ORANGE,GOLD,SUN,CREAM)


def leaves(x,y,w,h,pal=GREENS,seed=0):
    """Tán nhỏ có viền lá lởm chởm."""
    random = Random(x*107+y*41+seed)
    mid, light, shine = pal[2:]
    # Phác tán với các nhánh lớn, rồi thêm nhóm lá sáng theo từng nhánh.
    for k in range(3):
        n = w//5+1
        for i in range(n):
            t = (2*i+1)/n - 1
            cx = x + round((w-3)*t*.5) + random.randint(-1,1)
            cy = y + round(h*((2-k)*.19 + abs(t)**2*.26)) + random.randint(-2,1)
            r = random.randint(4,7)
            a,b,c = pal[k:k+3]
            poly(a,cx-r,cy+4, cx-r+2,cy-2, cx,cy-4, cx+r-1,cy-1,
                 cx+r,cy+4, cx+r-4,cy+3, cx+1,cy+6, cx-2,cy+3)
            cut(b,cx-r+1,cy-3,cx+r-1,cy+2,2)
            poly(b,cx-2,cy, cx+3,cy, cx+1,cy+4)
            poly(c,cx-3,cy, cx-4,cy-3, cx-2,cy-3, cx,cy-1,
                 cx+2,cy-4, cx+4,cy-4, cx+3,cy-2, cx,cy)
            if random.randrange(2):
                dash(c,cx+3,cy+1,2)
    for k in range(w//4):
        u = random.randrange(-w//2,w//2)
        v = y+h//3+round(h*(u/w)**2)+random.randint(1,4)
        if k%3:
            line(mid,x+u-2,v-2,x+u,v,x+u+1,v-2)
            dash(light,x+u+2,v-2,2)
        else:
            dot(shine,x+u,v-1)
            dash(light,x+u-1,v,2)


def vine(x,y,n,fruit=True):
    line(JADE,x,y,x,y+n//2,x-1,y+n)
    for j in range(1,n-2,4):
        s = 1 if j%8==1 else -1
        a = x-int(j>n//2)
        poly(LEAF,a,y+j,a+3*s,y+j,a+2*s,y+j+3,a,y+j+1)
        dash(PEAR,min(a+s,a+2*s),y+j,2)
    if fruit:
        cut(CLAY,x-4,y+n-1,x+2,y+n+5)
        oval(GOLD,x-3,y+n-1,x+1,y+n+4)
        oval(SUN,x-3,y+n,x,y+n+3)
        dash(W,x-2,y+n,2)
        dash(JADE,x-2,y+n-1,3)


def grass(x,y,light=PEAR,dark=LEAF):
    poly(dark,x-3,y-2,x-1,y-1,x-1,y-4,x+1,y-1,x+3,y-3,x+2,y,x-1,y)
    line(light,x-2,y-2,x,y-1,x-1,y-4)
    dot(light,x+2,y-2)


def blossom(x,y,base=CORAL,light=CREAM):
    line(JADE,x,y,x,y+3)
    dash(LEAF,x-2,y+2,2)
    dot(PEAR,x-2,y+1)
    dash(base,x-1,y,3)
    dash(base,x-1,y-1,2)
    dot(base,x,y+1)
    dot(light,x,y-1)


def dew(x,y,large=False):
    # Chóp giọt hướng xuống, để lại vệt bạc ngắt quãng ở phía dưới.
    if large:
        cut(TEAL,x-2,y-2,x+2,y+2,1)
        poly(ICE,x-1,y+1,x+1,y+1,x,y+4)
        cut(FOAM,x-1,y-2,x+1,y+1,1)
        box(W,x-1,y-1,x,y)
        line(W,x,y+4,x,y+7)
        dot(W,x,y+9)
    else:
        dash(ICE,x-1,y,3)
        line(W,x,y-1,x,y+2)
        dash(W,x-1,y,2)
        dot(W,x,y+4)


def waterfall(x,y,w,h):
    rand = Random(219+w)
    box(ICE,x,y,x+w-1,y+h)
    for j in range(x,x+w):
        off = rand.randint(0,4)
        span = rand.randint(h//4,h)
        c = rand.choice((MINT,FOAM,W,FOAM,ICE))
        line(c,j,y+off,j,y+span)
        line(W if j%3 else FOAM,j,y+h-off,j,y+h)
    for j in (x+1,x+3,x+w-3):
        line(W,j,y,j,y+h-6)
    for j in range(x-3,x+w+3,4):
        oy = rand.randint(-2,1)
        oval(FOAM,j-3,y+h+oy-3,j+4,y+h+oy+2)
        dash(W,j-2,y+h+oy-2,4)
        dot(W,j+2,y+h-6+oy)
    dash(W,x-6,y+h+2,w+13)


def vista():
    # Thác nước nổi bật trên mảng rừng xa ngược sáng.
    box(PALE,0,0,239,74)
    oval(SUN,20,-37,182,74)
    oval(CREAM,40,-30,173,78)
    for x,y,w in ((6,18,35),(32,31,50),(111,28,42),(151,17,70),(189,31,44)):
        cut(W,x,y,x+w,y+4)
        oval(W,x+7,y-5,x+19,y+3)
        oval(W,x+16,y-8,x+31,y+4)
    # Vách đá xa, tán rậm và làn sương trên hồ.
    for x,y,w in ((-10,30,44),(38,24,27),(60,39,25),(86,28,35),
                  (123,41,45),(173,30,27),(201,36,45)):
        cut(SAGE,x,y,x+w,63,4)
        poly(PALE,x+1,y+4,x+4,y,x+w-5,y,x+w-9,y+9,x+w-13,y+8,x+7,62,x,63)
        for i in range(x,x+w-1,7):
            line(CREAM,i,y+6,i,y+10+i%7)
        leaves(x+w//2,y-2,w-1,8,MIST)
    box(PALE,0,54,239,67)
    for x,y,w in ((38,51,32),(74,53,34),(143,48,46),(182,51,43),(214,46,42)):
        leaves(x,y,w,9,(SAGE,SAGE,LIME,PEAR,PALE))
    for x,y,n in ((23,58,65),(80,56,54),(107,61,74),(187,57,39),(4,63,225)):
        cut(CREAM,x,y,x+n,y+2,1)
    box(ICE,0,65,239,69)
    for x,y,n in ((7,65,35),(135,66,38),(61,66,34),(97,67,34),(180,65,20)):
        dash(FOAM,x,y,n)
    waterfall(97,20,20,44)
    for j in (99,107,113):
        line(FOAM,j,20,j,48)
    for x,y in ((91,48),(93,54),(120,54),(118,40)):
        dot(W,x,y)
        dash(W,x+1,y+3,2)


def gateway():
    # Cổng vòm đan bằng rễ cây, vân gỗ thành dải lớn.
    poly(BARK,11,70,24,49,31,34,45,21,58,13,75,6,95,2,112,1,
         130,4,144,9,162,22,177,41,190,68,156,66,
         149,48,139,35,127,26,112,21,95,21,84,25,70,32,59,44,51,62,48,70)
    poly(CLAY,17,65,28,47,33,35,53,17,75,8,95,3,108,2,126,4,152,15,175,44,
         180,61,158,64,151,47,135,28,121,21,100,18,82,22,68,30,53,46,
         47,62,32,61)
    poly(OCHRE,29,52,36,37,50,25,66,16,85,10,103,8,113,10,
         90,12,72,17,58,24,50,30,43,39,38,49,37,41)
    poly(BARK,45,50,53,34,64,25,80,17,108,12,135,16,148,26,125,16,
         110,15,84,18,65,26,55,35)
    line(OCHRE,53,45,61,35,70,28,86,20,99,18,116,19,126,22)
    line(SAND,63,31,74,25,89,20)
    line(OCHRE,124,18,142,27,153,43,163,54)
    line(BARK,33,44,40,33,53,22,69,14)
    line(CLAY,33,52,47,33,55,27)
    # Mảnh rễ nhỏ vòng qua vành cổng.
    poly(BARK,52,15,60,12,66,14,71,23,71,29,68,34,65,35,67,30,66,25,60,19)
    poly(OCHRE,54,14,59,13,64,14,69,21,69,28,67,23,62,17)
    poly(BARK,116,0,114,8,116,14,125,21,136,24,146,23,135,21,
         124,17,120,13,120,5,124,0)
    line(OCHRE,118,3,117,9,119,14,125,19,133,22)
    for u,v,n,f in ((58,25,16,False),(78,17,15,True),(84,14,13,False),
                    (92,7,15,False),(126,14,14,True),(134,16,9,False)):
        vine(u,v,n,f)
    # Khoảng hở giữa các cụm lá cho thấy đỉnh vòm.
    for u,v,w,h,pal in ((38,16,40,18,GREENS),(63,10,27,12,BRIGHT),
                        (79,6,17,7,GREENS),(98,-4,34,10,GREENS),
                        (126,5,26,10,BRIGHT),(150,12,25,15,GREENS)):
        leaves(u,v,w,h,pal)
    for u,v in ((47,18),(69,12),(57,12),(125,7),(86,3)):
        blossom(u,v)
        blossom(u+4,v-2,GOLD,W)


def forest_walls():
    # Trụ cây ngoài cùng. Các nhánh nhỏ đi vào sau tán.
    poly(BARK,0,14, 13,10, 11,34, 19,43, 22,57, 34,65, 0,68)
    poly(CLAY,3,19, 10,26, 9,35, 14,42, 16,57, 9,49, 6,39)
    line(OCHRE,12,39,16,45,19,58,26,63)
    poly(CLAY,203,32,218,34,225,55,239,56,239,69,226,68,210,51)
    poly(BARK,224,28,239,25,239,75,207,73,221,62,228,50)
    poly(CLAY,229,42,233,43,232,54,234,61,217,68,229,55)
    line(OCHRE,232,45,230,55,224,61)
    for a,b,c,d,pal in ((10,5,46,21,DEEP),(11,-3,58,24,GREENS),
                         (44,-5,49,15,BRIGHT),(61,-2,35,13,GREENS),
                         (236,35,34,22,GREENS),(216,26,36,15,BRIGHT)):
        leaves(a,b,c,d,pal)
    # Một nhành cây hoa san hô in trên tầng cây xa.
    poly(BARK,21,48,17,42,17,37,19,39,23,44,31,33,31,38,25,46,24,51)
    leaves(23,29,21,12,BLOOM)
    leaves(35,23,20,10,HONEY)
    for a,b,c,fruit in ((3,17,16,False),(48,22,17,False),
                        (13,11,9,True),(222,41,12,True),(233,39,24,False)):
        vine(a,b,c,fruit)
    for a,b,w,pal in ((8,53,24,BRIGHT),(28,55,21,GREENS),(53,60,24,BRIGHT),
                      (159,61,37,GREENS),(221,61,35,BRIGHT),(236,55,24,GREENS)):
        leaves(a,b,w,10,pal)
    for a,b in ((7,54),(17,52),(52,59),(152,60),(212,63),(222,59),(225,61),(232,57)):
        blossom(a,b)
    dew(39,39)
    dew(87,48,True)
    dew(132,52)
    dew(212,48,True)


def arena():
    # Ba bậc đá ở mép xa sân.
    box(SAND,0,71,239,159)
    for y,x in ((67,68),(70,65),(74,61)):
        box(OCHRE,x,y,223-x,y+3)
        dash(CLAY,x,y+3,224-2*x)
        dash(CREAM,x,y,224-2*x)
        dash(SAND,x,y+1,222-2*x)
        for a in range(x+7,223-x,26):
            dot(OCHRE,a,y)
            dot(CLAY,a,y+2)
    for x in (0,23,46,154,176,198,220):
        cut(CLAY,x,68,x+22,77,1)
        cut(OCHRE,x+1,68,x+22,75,1)
        cut(SAND,x,67,x+22,70,1)
        dash(CREAM,x+2,67,19)
        dash(CREAM,x+2,70,20)
        dash(CLAY,x+16,74,3)
    # Khe gạch nở dần về phía máy. Nắng bắt ở cạnh trên.
    rand = Random(101)
    for t,b,offset,span in ((78,83,8,26),(84,92,-11,33),(93,104,2,40),
                            (105,120,-13,51),(121,141,15,69),(142,159,-45,82)):
        dash(OCHRE,0,t,240)
        for x in range(offset-span,255,span):
            dx = (x-120)*(b-t)//123
            line(OCHRE,x,t,x+dx,b)
            dash(CREAM,x+2,t+1,span-3)
            dash(CREAM,x+3,t+2,rand.randint(5,span-4))
            if x < 120:
                line(CREAM,x+1,t+1, x+dx+1,b-1)
            else:
                line(CREAM,x-1,t+1, x+dx-1,b-1)
            if rand.random() > .44:
                dash(OCHRE,x+span-9,b,6)
                dash(OCHRE,x+span-6,b-1,2)
            u = rand.randrange(2,span-8)
            dash(CREAM,x+u,b-2,rand.randint(2,6))
    # Vành khảm và hoa gió giữa sân đá.
    for dx,dy,c in ((0,0,CLAY),(0,-1,GOLD),(0,-2,CREAM),(6,0,OCHRE),(6,-1,CREAM)):
        pen.ellipse((9+dx,89+dy+dx//3,231-dx,149+dy-dx//3),outline=c)
    poly(OCHRE,122,88, 130,103, 163,108, 132,111, 116,126, 115,111, 85,107, 114,103)
    poly(CREAM,122,88, 121,107, 114,103)
    poly(CREAM,121,107, 130,103, 163,108)
    poly(SAND,121,107, 132,111, 116,122)
    poly(CREAM,85,107, 121,107, 115,111)
    oval(OCHRE,114,103,129,110)
    oval(CREAM,116,104,127,108)
    # Rìa sân phủ cỏ và nụ nhỏ.
    for a,b,w,pal in ((8,68,31,GREENS),(32,68,19,BRIGHT),(153,66,16,BRIGHT),
                      (226,67,31,BRIGHT),(239,71,32,GREENS)):
        leaves(a,b,w,10,pal)
    for a,b in ((7,78),(17,76),(27,73),(150,70),(212,73),(219,72),(231,76)):
        grass(a,b)
    for a,b in ((210,70),(216,73),(223,68),(230,69),(233,67)):
        blossom(a,b)
    leaves(5,105,14,18,BRIGHT)
    leaves(239,99,19,17,GREENS)
    leaves(223,110,32,19,BRIGHT)
    for a,b in ((219,108),(224,103),(232,102),(236,97),(5,105)):
        blossom(a,b)
        blossom(a+2,b-3,GOLD,W)
    oval(OCHRE,12,100,103,113)
    oval(CLAY,24,103,85,111)
    oval(OCHRE,161,91,204,98)
    oval(CLAY,166,92,199,96)


def battle():
    select(sheet(SIZE,CREAM))
    vista()
    with layer(240,76,0,9):
        gateway()
    forest_walls()
    arena()
    for a,b in ((79,53),(32,17),(92,29),(118,42),(137,69),(219,49),(151,75),(219,93)):
        sparkle(a,b)
    sparkle(187,48,W)
    sparkle(207,54,W)
    dash(GOLD,207,54,2)
    dot(SUN,184,52)
    owl(5,46)
    beetle(156,49)
    battle_ui()
    save('tran')


# Hai sprite đi đường ở đúng kích thước sử dụng.
def traveler(x,y):
    with layer(25,30,x,y,K,'Nhà Chinh Phục'):
        # Mũi ủng trước chạm đất, chân sau nhấc lên.
        poly(K,7,20, 17,20, 19,26, 21,27, 21,29, 14,29, 12,24,
             10,26, 6,27, 4,25, 5,23)
        box(BARK,6,23,10,25)
        dash(CLAY,5,24,3)
        box(BARK,14,23,18,28)
        dash(CLAY,16,27,5)
        dash(OCHRE,16,27,2)
        dash(PLUM,14,24,5)
        # Tà áo tơi tung về phía sau và tay bên xa.
        poly(RED,2,15, 11,13, 19,14, 22,20, 20,22, 17,20, 19,24,
             13,22, 10,24, 5,23, 1,24, 2,21, 0,22)
        poly(CORAL,0,16, 6,16, 9,18, 4,19, 2,22, 2,19)
        line(ORANGE,1,16, 4,16, 7,15)
        box(ORANGE,18,17,20,20)
        box(BARK,19,20,22,21)
        dash(SAND,20,21,2)
        # Vạt áo, dây chéo và thắt lưng.
        poly(BARK,7,15, 17,15, 18,23, 9,23)
        box(ORANGE,10,16,16,20)
        box(RED,10,19,15,20)
        dash(K,9,22,9)
        dash(RED,10,23,6)
        dash(CLAY,6,25,4)
        dash(CREAM,12,22,3)
        line(K,18,15, 10,21)
        line(OCHRE,18,16, 10,22)
        # Túi viền da và khóa.
        cut(K,2,18,10,24,1)
        cut(CLAY,3,19,9,23,1)
        dash(BARK,3,21,7)
        dash(OCHRE,4,19,6)
        box(GOLD,6,20,7,21)
        # Khăn cổ.
        poly(RED,6,12,18,12,19,16,14,18,8,17)
        poly(CORAL,8,14,18,14,17,16,11,16)
        dash(ORANGE,12,16,4)
        # Mặt, tóc và vành tai.
        cut(K,5,5,20,15,3)
        cut(OCHRE,8,8,20,14,1)
        box(SAND,11,11,20,13)
        dash(SAND,12,14,7)
        dash(PEACH,10,14,3)
        dash(PEACH,19,13,2)
        box(BARK,6,9,10,12)
        dot(K,10,13)
        dash(OCHRE,12,11,8)
        dash(OCHRE,8,13,2)
        box(K,9,9,11,11)
        box(BARK,12,9,13,10)
        dash(K,15,10,3)
        for i in (13,18):
            line(K,i,12,i,13)
        # Mũ nỉ mù tạt, chân mũ hơi lệch để rõ hướng đi.
        with layer(23,10,2,0,K):
            poly(OCHRE,0,7, 4,5, 6,1, 8,0, 15,0, 18,2, 19,6, 22,7,
                 22,8, 17,9, 3,9, 0,8)
            poly(GOLD,5,5, 7,1, 9,0, 15,0, 17,2, 13,2, 11,4)
            line(SUN,7,2, 8,1, 11,1)
            box(BARK,5,5,18,6)
            dash(CLAY,7,5,5)
            dash(GOLD,1,7,17)
            dash(SUN,3,7,6)
            dash(CLAY,3,9,17)
            dash(BARK,19,8,3)
            box(ORANGE,16,5,17,6)
        # La bàn đồng đeo nổi trên áo.
        cut(BARK,13,17,17,21,1)
        cut(GOLD,14,17,17,20,1)
        dash(SUN,14,18,3)
        line(CLAY,15,19,16,18)
        dot(W,15,18)
        line(OCHRE,19,16,17,18)
        line(BARK,13,18,10,20)
        line(SAND,13,19,10,21)
        dash(CORAL,10,17,4)
        box(ORANGE,2,16,5,16)
        dot(CORAL,1,20)
        dot(K,14,11)


def trail_owl(x,y):
    with layer(29,22,x,y,K,'Cú La Bàn / theo sau'):
        # Đuôi, chân, cánh xa.
        poly(PLUM,0,19, 7,14, 15,14, 10,20, 6,21, 6,19)
        dash(LILAC,4,18,5)
        for a in (10,18):
            box(ORANGE,a,18,a+2,21)
            dash(GOLD,a+1,20,3)
        poly(IRIS,16,12, 22,12, 28,8, 27,13, 25,13, 27,15, 20,17, 18,16)
        line(LILAC,22,12,27,9)
        line(ORANGE,24,12,25,14)
        oval(PLUM,6,8,22,19)
        oval(IRIS,7,9,20,18)
        poly(SAND,7,12, 22,11, 23,14, 19,14, 16,16, 13,14, 10,15)
        dash(CREAM,9,13,12)
        # Mào, mặt nạ và mỏ.
        with layer(18,13,6,0,K):
            poly(IRIS,0,0, 6,3, 11,3, 17,0, 16,6, 17,9, 13,12, 5,12, 1,9)
            poly(LILAC,0,0, 6,3, 12,3, 17,0, 15,6, 10,8, 6,6, 3,8)
            line(LAV,1,1, 5,3, 11,3)
            poly(CREAM,5,6, 8,6, 11,8, 14,6, 16,6, 16,10, 13,11, 7,11, 5,9)
            for i in (7,13):
                box(K,i,7,i+1,9)
                dot(ORANGE,i+1,9)
            box(GOLD,10,9,11,10)
            dot(ORANGE,11,11)
        with layer(12,10,1,9,K):
            poly(IRIS,0,0, 10,4,11,7,9,9,5,9,5,7,2,7,1,5,3,5)
            poly(LILAC,0,0, 7,2, 10,4, 9,6, 4,4)
            line(ORANGE,4,2, 5,5, 8,8)
            dash(LAV,6,3,3)
        poly(K,21,13,20,18,13,20,15,16)
        poly(GOLD,20,14,18,17,14,19,16,16)
        line(ORANGE,14,19,17,17)
        dot(W,17,16)
        dot(GOLD,18,16)
        dash(W,12,13,6)


# Rừng Mưa Ngược. Lối mòn chạy từ bậc đá xuống mép dưới màn hình.
def ribbon(y, knots):
    for (y0,a,b),(y1,u,v) in zip(knots,knots[1:]):
        if y0 <= y <= y1:
            return (a+(u-a)*(y-y0)//(y1-y0), b+(v-b)*(y-y0)//(y1-y0))
    raise ValueError(y)


def ground():
    rand = Random(990)
    box(LIME,0,0,239,159)
    # Mảng nắng gom thành từng dải, chừa những khoảng nghỉ quanh nhân vật.
    for x,y,w,h in ((95,15,92,26),(171,13,95,27),(98,69,43,24),
                    (106,107,94,40),(150,86,102,37),(207,111,58,30),
                    (69,143,115,60),(2,114,60,60)):
        for _ in range(15):
            a = x+rand.randint(-w//3,w//3)
            b = y+rand.randint(-h//3,h//3)
            cut(PEAR,a-w//4,b-h//4,a+w//4,b+h//4,rand.randint(3,5))
    for _ in range(190):
        x = rand.randint(1,237)
        y = rand.randint(1,157)
        dark = page.getpixel((x,y))==LIME
        c = PEAR if dark else PALE
        if rand.randrange(4):
            dash(c,x,y,rand.randint(1,4))
            dash(c,x-1,y+1,2)
        else:
            grass(x,y,c,LEAF if dark else LIME)
    # Đường mòn. Bờ đường nở thành thềm ở chỗ tiếp giáp chân cầu thang.
    trail = [(0,111,145),(12,119,153),(27,123,166),(55,117,165),
             (62,108,158),(69,89,153),(78,81,152),(88,82,154),
             (98,92,159),(109,108,174),(119,121,197),(135,135,235),
             (151,147,256),(159,150,268)]
    for y in range(160):
        left,right = ribbon(y,trail)
        if y%3==0:
            a,b = rand.randint(-3,2),rand.randint(-2,3)
        box(OCHRE,left+a-1,y,right+b+1,y)
        box(SAND,left+a,y,right+b,y)
        if y%2:
            for u in (left+a,right+b):
                dash(SAND,u+rand.randint(-4,2),y,rand.randint(2,6))
                dash(PEAR,u+rand.randint(-3,2),y,2)
    for i in range(132):
        y = rand.randint(0,159)
        a,b = ribbon(y,trail)
        x = rand.randint(a+4,b-5)
        if i%4:
            c = OCHRE if i%3==2 else CREAM
            dash(c,x,y,rand.randint(1,5))
            dot(c,x-2,y+1)
        else:
            cut(CREAM,x-3,y-1,x+5,y+1,1)
            dash(CREAM,x+4,y+2,6)
    for y in (10,19,69,76,83,94,102,108,121,139,151):
        a,b = ribbon(y,trail)
        for u in (a-4,b+3):
            grass(u+rand.randint(-3,3),y,PALE,LEAF)
    for x,y in ((110,107),(115,108),(147,79),(136,10),(174,126),(170,123),(182,134),(135,128)):
        dash(OCHRE,x,y+1,3)
        dash(CREAM,x-1,y,4)


def stone(x,y,w):
    h = w*2//3
    with layer(w+4,h+4,x-w//2-2,y-h-1):
        oval(LEAF,0,h-2,w+3,h+2)
        poly(BARK,2,h-2, 2,h//2, w//3,1, w-3,0, w+1,h//2,
             w+1,h-1, w-2,h+1, 5,h+1)
        poly(CLAY,3,h-1,3,h//2,w-3,2,w,h//2,w,h-1,6,h)
        poly(OCHRE,2,h-3,3,h//2, w//3,1,w-3,1, w,h//2,
             w-4,h//2,w-5,h-2,5,h-1)
        poly(SAND,3,h//2,w//3,1,w-3,1,w-5,h//2,5,h//2+1)
        line(CREAM,3,h//2,w//3,1,w//2+1,1)
        dash(BARK,w-4,h,3)
        if w>=12:
            line(CLAY,w//2+3,3,w//2+1,h//2,w//2+1,h//2+2)
            dash(CREAM,w//3+2,h//2-1,3)
            grass(4,h+2,LIME,JADE)


def shelf(x,y,w,h,seed):
    # Vách phong hóa, chân vách bậc thang lùi dưới bóng thảm cỏ.
    rand = Random(seed)
    with layer(w+6,h+15,x-3,y-7):
        cut(LEAF,0,h+1,w+5,h+13,5)
        cut(BARK,1,8,w+4,h+8,4)
        i = 2
        while i < w-3:
            u = min(i+rand.randint(12,22),w+3)
            if w-u < 8:
                u = w+3
            foot = h+rand.randint(5,9)
            middle = (i+u)//2
            k = rand.randint(15,23)
            cut(BARK,i-1,9,u,foot,2)
            poly(CLAY,i,10, u-2,11, u-1,foot-4, u-4,foot-2,
                 i+2,foot-3, i+1,k+3)
            poly(OCHRE,i,11, middle,12, middle+2,k, middle-1,foot-8,
                 i+1,foot-6, i,k+4)
            poly(SAND,i+1,k+1, i+1,13, middle-1,12, middle-2,k-1)
            line(BARK,i,12,i+1,k-2,i+3,k+1)
            line(CLAY,i+2,k-2,middle,k-3,middle+1,k-5)
            dash(OCHRE,u-4,foot-7,2)
            if i%3:
                cut(OCHRE,middle-3,foot-5,u-3,foot-2,1)
                dash(SAND,middle-2,foot-5,4)
            i = u
        # Rêu bám vào mép thềm.
        box(LIME,2,0,w+2,7)
        for i in range(2,w,6):
            a = min(w+3,i+9)
            reach = rand.randrange(10,15)
            cut(JADE,i-1,5,a,reach+2,2)
            cut(LEAF,i,4,a-1,reach,1)
            cut(LIME,i,1,a-1,reach-2,2)
            dash(PEAR,i+1,reach-3,4)
            dash(PEAR,i,reach-4,3)
            if rand.randint(0,1):
                line(LEAF,i+1,reach,i+1,reach+5)
                dot(LIME,i+2,reach+3)
            grass(i+2,6,PEAR,LEAF)
        for a in range(6,w-4,12):
            grass(a,h+10,PEAR,LEAF)


def steps():
    # Bậc thang rộng dần về phía chân. Đổi chỗ vết nứt ở mỗi bậc.
    poly(JADE,120,24, 165,24, 174,60, 171,63, 111,63)
    for i in range(7):
        x,y,u = 123-i,25+i*5,162+i
        cut(BARK,x-2,y,u+2,y+6,1)
        box(CLAY,x-1,y+2,u+1,y+4)
        cut(OCHRE,x,y,u,y+3,1)
        box(SAND,x,y,u,y+1)
        dash(CREAM,x+1,y+1,u-x-2)
        j = x+(i*17)%31+6
        line(OCHRE,j,y,j-1,y+1)
        dash(CLAY,j-2,y+3,2)
        dash(CREAM,x+(i*13)%30+4,y,7)
        if i%2:
            dash(CLAY,x+4,y+3,4)
        for a in (x-4,u+1):
            cut(CLAY,a-1,y,a+4,y+5,1)
            box(OCHRE,a,y,a+3,y+3)
            dash(SAND,a,y,4)
            dash(CREAM,a,y+1,2)
            line(BARK,a-1,y+2,a-1,y+4)
    for x,y in ((118,28),(168,26),(111,59),(174,59)):
        stone(x,y,12)
    for a,b in ((119,34),(115,46),(174,47),(165,32),(170,61)):
        grass(a,b)


def river():
    water = [(0,51,78),(14,49,71),(25,47,69),(49,45,69),(55,27,74),
             (64,16,77),(74,17,74),(84,8,62),(92,-9,52),
             (100,-20,43),(116,-16,21),(130,-41,15)]
    rand = Random(386)
    for y in range(131):
        l,r = ribbon(y,water)
        if y%4==0:
            a = rand.randint(-2,2)
            b = rand.randint(-2,2)
        l += a
        r += b
        dash(JADE,l-5,y,r-l+11)
        dash(TEAL,l-3,y,r-l+7)
        dash(MINT,l,y,r-l+1)
        if l+6<r-4:
            dash(ICE,l+3,y,r-l-6)
        if y%4==1:
            dash(LIME,l-6,y,3)
            dash(PEAR,r+3,y,4)
        if y%6==0:
            dash(FOAM,l+1,y,rand.randint(2,6))
            dash(FOAM,r-4,y,5)
    rows = (*range(24), *range(56,112))
    for i in range(55):
        y = rand.choice(rows)
        l,r = ribbon(y,water)
        x = rand.randint(l+4,r-6)
        col = (FOAM,MINT,W)[i%3]
        dash(col,x,y,rand.randint(2,7))
        if i%4==1:
            dash(col,x-4,y+1,3)
    for x,y in ((30,78),(21,86),(56,70),(19,96),(67,13)):
        ripple(x,y,8)
    for x,y in ((59,75),(13,91),(39,80),(65,7)):
        sparkle(x,y)


def ripple(x,y,r):
    pen.ellipse((x-r,y-2,x+r,y+2),outline=FOAM)
    dash(W,x-r+1,y-1,r-3)
    dash(W,x+2,y+2,r-3)


def pad(x,y,flower=False):
    oval(TEAL,x-5,y-2,x+5,y+2)
    oval(LEAF,x-5,y-3,x+5,y+1)
    oval(PEAR,x-4,y-3,x+2,y)
    poly(ICE,x+1,y-1,x+6,y-2,x+6,y)
    dash(FOAM,x-2,y+3,7)
    if flower:
        poly(CORAL,x-4,y-4,x-1,y-3,x,y-6,x+1,y-3,x+4,y-4,x+1,y-1,x-2,y-1)
        dash(CREAM,x-1,y-3,2)


def falls():
    # Đá ướt và bọt nước dưới chân thác.
    for x,y,w in ((45,29,10),(69,29,10),(43,56,13),(72,58,11),(36,61,12)):
        stone(x,y,w)
    for i in range(3):
        dash(FOAM,49-i,23+i,17+2*i)
    waterfall(47,26,22,31)
    for x,h in ((48,9),(51,22),(56,12),(61,21),(65,17),(67,9)):
        line(W,x,25,x,25+h)
        line(FOAM,x-1,27,x-1,28+h)
        dot(W,x,27+h)
    dash(W,41,59,12)
    dash(W,59,60,16)
    dash(FOAM,61,62,10)
    dash(FOAM,42,63,9)
    for x,y in ((8,100),(18,92),(53,83),(39,74)):
        pad(x,y,x in (18,53))
    for x,y in ((28,84),(63,72),(45,68)):
        ripple(x,y,5)
        dew(x,y-10,True)
    sparkle(61,35)


def crossing():
    ground()
    river()
    shelf(-2,24,50,28,577)
    shelf(67,26,52,28,255)
    shelf(164,24,81,31,492)
    falls()
    steps()


def walking():
    oval(OCHRE,80,89,106,94)
    oval(CLAY,85,90,102,93)
    oval(OCHRE,108,97,139,105)
    oval(CLAY,114,98,135,103)
    trail_owl(77,65)
    traveler(111,71)


def trunk(x,y):
    # Rễ nổi trải rộng trên mặt cỏ. Mỗi rễ có một cạnh bắt nắng.
    oval(LEAF,x-36,y-12,x+33,y+5)
    oval(JADE,x-28,y-12,x+27,y+1)
    with layer(66,56,x-33,y-51,PINE):
        poly(BARK,14,2, 37,3, 40,18, 49,13, 58,3, 65,5, 58,17, 48,22,
             44,31, 46,39, 55,42, 62,47, 52,45, 44,45, 51,52, 48,53,
             36,49, 28,46, 22,53, 9,55, 17,50, 19,44, 10,47, 0,46,
             10,43, 17,38, 20,32, 19,24, 8,19, 1,10, 6,8, 17,14, 22,12)
        poly(CLAY,15,3, 30,4, 29,17, 34,25, 31,34, 27,36, 24,42, 25,36,
             18,42, 9,46, 4,46, 16,41, 22,34, 22,23, 17,19, 12,11, 23,16)
        poly(OCHRE,16,6, 25,10, 27,17, 31,23, 29,30, 26,26, 24,35,
             19,40, 22,32, 23,23, 20,17)
        poly(CLAY,39,10, 41,18, 54,12, 46,20, 42,26, 41,36, 45,41,
             56,44, 44,43, 37,39, 34,30)
        poly(CLAY,13,54, 20,50, 24,45, 29,38, 29,30, 34,35, 35,40, 47,52,
             39,49, 29,43, 22,51)
        poly(OCHRE,21,49, 26,44, 29,38, 30,40, 27,46, 24,49)
        line(OCHRE,44,43,49,44,54,44)
        line(CLAY,7,13, 11,17, 17,18)
        line(BARK,28,20, 30,25, 27,31)
        line(BARK,40,23, 38,30, 39,36)
        line(CLAY,31,16, 34,20, 34,25)
        # Hốc nhỏ trong gốc cổ thụ.
        oval(OCHRE,29,28,36,37)
        oval(BARK,30,27,36,36)
        oval(K,31,29,35,35)
        dash(CLAY,32,35,3)
        line(OCHRE,24,21, 25,27, 24,30)
    for a,b in ((-23,-4),(-14,0),(4,-2),(18,-3),(26,-6)):
        grass(x+a,y+b,LIME,JADE)


def canopy(x,y,gold=False):
    shade = (BARK,RED,CORAL,ORANGE,GOLD) if gold else DEEP
    mid = BLOOM if gold else GREENS
    sun = HONEY if gold else BRIGHT
    # Tán cây gồm nhiều chùm lá to nhỏ xen kẽ.
    for dx,dy,w,h,pal in (
            (-20,0,36,25,shade),(3,1,43,28,shade),(29,-4,30,24,shade),
            (-3,-11,61,32,shade),(-28,-7,33,18,mid),(20,-14,44,28,mid),
            (0,-4,35,19,mid),(-11,-22,46,23,mid),(2,-30,35,20,mid),
            (23,-22,30,15,sun),(-24,-17,31,17,sun),(-5,-31,32,15,sun)):
        leaves(x+dx,y+dy,w,h,pal)
    if not gold:
        vine(x-25,y+6,12,True)
        vine(x-13,y+7,17,False)
        vine(x+17,y+6,12,False)
        vine(x+31,y+4,10,True)


def woodland():
    # Trên cao, rặng cây ôm hai bờ.
    for x,y,w,pal in ((3,2,48,GREENS),(71,-4,30,GREENS),(91,6,33,BRIGHT),
                      (108,-2,22,BLOOM),(161,2,25,BRIGHT),(187,6,35,GREENS),
                      (197,-5,43,BRIGHT),(226,11,62,GREENS)):
        leaves(x,y,w,15,pal)
    for x,y,w in ((90,23,13),(99,23,9),(156,16,10),(68,98,13),(61,100,9),
                  (84,112,12),(92,113,8),(155,72,10),(178,109,13)):
        stone(x,y,w)
    for x,y,n in ((87,28,16),(94,27,12),(103,26,21),(175,26,18)):
        vine(x,y,n,False)
    leaves(76,25,16,9,BRIGHT)
    leaves(102,24,16,8,GREENS)
    leaves(169,17,17,7,BRIGHT)
    # Tán gần che một phần vách đá.
    trunk(5,70)
    canopy(5,22)
    trunk(217,84)
    canopy(221,33)
    for x,y,w,pal in ((235,78,21,GREENS),(199,96,33,GREENS),
                      (228,98,50,BRIGHT),(181,55,13,BRIGHT),
                      (1,72,23,BRIGHT),(53,111,21,BRIGHT),(44,119,32,GREENS)):
        leaves(x,y,w,12,pal)


def waypost(x,y):
    oval(LEAF,x-6,y-2,x+14,y+3)
    oval(JADE,x-3,y-1,x+7,y+2)
    with layer(26,27,x-13,y-26,BARK):
        box(CLAY,10,1,14,26)
        dash(SAND,10,0,5)
        line(OCHRE,11,1,11,25)
        dash(BARK,10,19,5)
        dash(BARK,10,23,2)
        # Dải vải đỏ dưới cọc mốc.
        poly(RED,10,4, 17,3, 21,6, 25,6, 23,8, 25,10, 20,10, 15,7, 10,7)
        line(CORAL,10,4,17,3,21,6,24,6)
        dash(CORAL,10,5,5)
        dash(ORANGE,11,4,2)
        poly(BARK,0,13, 5,8, 20,8, 20,18, 5,18)
        poly(OCHRE,0,13,5,9,20,9,19,15,20,16,5,17)
        dash(SAND,5,9,16)
        dash(CLAY,6,16,11)
        dash(CREAM,8,9,5)
        poly(BARK,3,13,8,10,8,12,15,12,15,14,8,14,8,16)
        dash(CLAY,13,11,3)
        dot(SAND,18,12)
        dot(BARK,18,13)
    grass(x-3,y+2,PEAR,LEAF)
    grass(x+6,y+1,LIME,LEAF)


def meadow():
    # Hai tầng lá gần che một phần bờ suối.
    canopy(4,140)
    leaves(44,149,45,27,GREENS)
    leaves(86,161,73,28,BRIGHT)
    leaves(108,155,26,13,GREENS)
    canopy(242,164)
    leaves(194,159,42,19,GREENS)
    leaves(160,164,35,21,BRIGHT)
    waypost(173,91)
    # Hoa tập trung thành cụm, chừa khoảng trống cho hạt mưa.
    for x,y in ((62,105),(73,122),(88,120),(100,135),(86,59),(82,24),
                (166,98),(192,88),(219,98),(186,56),(108,16),(40,46),
                (196,112),(221,110),(19,73),(237,77),(116,141)):
        grass(x+4,y+3)
        blossom(x,y)
        blossom(x-4,y+2,ORANGE,W)
        blossom(x+3,y-3,RED,PEACH)
        dot(GOLD,x+6,y)
        dot(CREAM,x-4,y-2)
    for x,y in ((52,104),(106,120),(95,19),(114,41),(230,82),(199,84),
                (131,148),(169,113),(125,136),(59,124),(81,45),(105,60)):
        grass(x,y,PALE,LEAF)
        dash(PEAR,x+2,y+1,4)
    for x,y in ((171,9),(154,24),(53,117),(97,54),(202,84),(233,112),(111,147),
                (222,99),(74,31),(94,113),(19,58)):
        blossom(x,y,GOLD,W)
        blossom(x+4,y-1,CREAM,GOLD)
    # Vệt sương mỏng cạnh chân thác.
    dash(FOAM,34,54,22)
    dash(FOAM,52,55,28)
    dash(W,46,54,12)
    dash(W,69,56,6)
    dash(W,29,54,3)
    for x,y in ((25,46),(93,40),(155,55),(191,66),(74,105),(119,117),
                (143,12),(207,117),(34,101),(12,90)):
        dew(x,y,True)
    for x,y in ((18,55),(81,47),(140,62),(177,36),(207,61),(112,113),
                (66,117),(43,90),(133,140),(227,114),(156,98),(102,32)):
        dew(x,y)
    for x,y in ((46,38),(106,49),(170,19),(60,87),(107,134),(163,73),(211,86),(183,111)):
        sparkle(x,y)


def minimap(x,y):
    # Bản đồ tròn rộng 41 px, theo vị trí dòng suối và bậc đá.
    oval(K,x-20,y-20,x+20,y+20)
    oval(GOLD,x-19,y-19,x+19,y+19)
    oval(K,x-18,y-18,x+18,y+18)
    with layer(35,35,x-17,y-17):
        box(LEAF,0,0,34,34)
        poly(JADE,0,0,13,0,14,3,10,6,11,8,0,8)
        poly(JADE,34,0,24,0,25,6,28,6,27,11,32,12,34,15)
        poly(PINE,34,8,31,7,26,2,34,0)
        poly(LIME,5,22,11,16,13,14,26,14,29,17,27,24,34,25,34,34,7,34)
        poly(JADE,0,28,12,24,14,27,14,35,0,35)
        poly(JADE,28,15,35,13,34,24,31,23)
        poly(BARK,0,10,32,10,31,12,6,12,0,14)
        dash(OCHRE,1,10,30)
        poly(ICE,5,0,10,0,7,9,10,13,9,17,6,19,0,22,0,17,5,15,3,8)
        line(FOAM,6,9,7,14,6,16,3,17)
        poly(SAND,17,0,20,0,22,6,22,12,19,17,23,22,35,26,35,31,21,25,
             15,19,15,15,18,11,19,6)
        for yy in (9,11,13):
            dash(CLAY,18,yy,5)
        # Điểm đến và hướng di chuyển của người chơi.
        poly(K,20,2,23,5,20,8,17,5)
        poly(GOLD,20,3,22,5,20,7,18,5)
        dot(W,20,5)
        with layer(9,9,13,14,K):
            poly(W,0,2, 8,8, 6,0, 5,3)
            poly(CORAL,2,3,7,7,5,2,5,4)
        visible = Image.new('1',(35,35))
        ImageDraw.Draw(visible).ellipse((0,0,34,34),fill=1)
        page.paste(0,(0,0,35,35),visible.point(lambda a:0 if a else 255))
    for a,b in ((x-19,y),(x+19,y),(x,y+19)):
        poly(K,a,b-2,a+2,b,a,b+2,a-2,b)
        dot(SUN,a,b)
    poly(K,x-4,y-17,x,y-23,x+4,y-17)
    poly(GOLD,x-2,y-18,x,y-21,x+2,y-18)


def map_ui():
    # Thẻ địa danh, giọt nước ngược và hai lá.
    cut(K,4,4,100,22,3)
    cut(GOLD,5,5,99,21,3)
    cut(K,6,6,98,20,2)
    poly(MINT,9,10, 12,11, 14,14, 12,14, 10,13)
    poly(ICE,13,13, 15,10, 19,9, 18,12, 15,14)
    poly(FOAM,12,15, 16,15, 14,19)
    dash(TEAL,14,15,2)
    write(23,10,'Rừng Mưa Ngược',CREAM)
    minimap(214,26)
    # Thanh pet theo sau và gợi ý nút bản đồ.
    cut(K,4,132,94,155,3)
    cut(GOLD,5,133,93,154,3)
    cut(K,6,134,92,153,2)
    cut(PLUM,8,136,24,151,2)
    portrait(10,137,'owl')
    write(28,136,'Cú La Bàn',W)
    write(28,145,'HP',ICE)
    gauge(41,145,23)
    write(66,145,'42/42',CREAM)
    cut(K,183,138,235,155,3)
    cut(GOLD,186,141,196,151,2)
    write(189,143,'X',K)
    write(201,143,'Bản đồ',CREAM)


def exploration():
    select(sheet(SIZE,LIME))
    crossing()
    woodland()
    meadow()
    walking()
    map_ui()
    save('kham-pha')


if __name__ == '__main__':
    battle()
    exploration()
