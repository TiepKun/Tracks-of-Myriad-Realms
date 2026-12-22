"""T-150 · python build_pet.py (Pillow). Coordinates and poses are in texels."""
import json
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
SOURCE = OUT.parent / "T-104-khung-chuyen-dong"
CELL, ANCHOR = (48, 32), (24, 27)
NEAREST = Image.Resampling.NEAREST
INK = (58, 42, 63, 255)
RAIN = (131, 205, 237, 255)
WHITE = (255, 250, 238, 255)
GOLD = (255, 224, 155, 255)
IDLE = [120, 100, 90, 70, 60, 60, 60, 70, 80, 90, 110, 110]  # 380/180/240/220
WALK = {"a": [40, 40, 40, 30, 30, 40, 40, 40] * 2,
        "b": [30] * 16}  # 5+3 frames per step, i.e. 150/90 ms


def source(pet, rear):
    # Column 0 is the undeformed idle pose. Keep the back artwork distinct,
    # working nose-right for both directions until the final placement.
    width, height = {"nam-o": (12, 9), "oc": (14, 12),
                     "bo-den": (12, 11), "cu-la-ban": (12, 12)}[pet]
    base = (2 if rear else 1) * CELL[1] + ANCHOR[1]
    x = ANCHOR[0] - width // 2
    with Image.open(SOURCE / f"b-{pet}-sheet.png") as sheet:
        src = sheet.crop((x, base - height, x + width, base))
    if rear:
        src = src.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return {(x, y): src.getpixel((x, y)) for y in range(height)
            for x in range(width) if src.getpixel((x, y))[3] == 255}


def compose(pixels, rear, width, height, lift, radius):
    image = Image.new("RGBA", CELL)
    cx, cy = ANCHOR
    for dy in (-1, 0, 1):
        span = round(radius * .70) if dy else radius
        for dx in range(-span, span + 1):
            image.putpixel((cx + dx, cy + dy), (*INK[:3], 70 - 6 * lift))
    for (x, y), color in pixels.items():
        u = cx - width // 2 + (width - 1 - x if rear else x)
        v = cy - height + y - lift
        assert 0 <= u < CELL[0] and 0 <= v < cy
        image.putpixel((u, v), color)
    return image


def mushroom(src, rear, strong, walk, i):
    if walk:
        # Compress, spring, float, settle. The cap trails the stem.
        lift = ([0,0,0,0,0,1,2,3,4,4,3,2,1,0,0,0] if strong else
                [0,0,0,0,0,0,1,1,2,2,2,1,0,0,0,0])[i]
        stretch = ([0,0,-1,-2,-1,0,1,1,0,0,0,1,1,0,-1,-1] if strong else
                   [0,0,0,-1,-1,0,0,1,0,0,0,0,1,0,-1,0])[i]
        sway = [0,-1,-1,-1,-1,-1,0,1,1,1,1,1,0,0,0,0][i]
        bead = [4,3,2,2,3,4,5,6,7,8,9,9,8,7,6,5][i]
    else:
        lift = 0
        stretch = ([0,0,0,-1,-2,-1,0,1,1,1,0,0] if strong else
                   [0,0,0,0,-1,-1,0,0,0,1,1,0])[i]
        sway = [0,0,-1,-1,-1,0,0,0,1,1,1,0][i]
        bead = [4,3,2,3,4,5,6,7,8,9,7,5][i]

    # Remove or double only the plain red band and the row above the feet.
    # Keep the spots, underside, eyes and rain tassels at native resolution.
    rows = [0,1,2] + [3] * (stretch != -2) + [4,5,6] + [7] * (1 + max(-1, stretch)) + [8]
    spread = stretch < 0
    cap = sway if strong else 0
    p = {}
    for j, y in enumerate(rows, 9 - len(rows)):
        offset = sway if y < 3 else cap if y <= 4 else 0
        xs = list(range(12))
        if spread and y <= 4:
            xs = [0,1,1,*range(2,11),10,11]
            offset -= 1
        for x, sx in enumerate(xs, offset):
            if (sx, y) in src:
                p[x, j] = src[sx, y]
        if y == 4:
            p[bead + cap, j] = RAIN
    return compose(p, rear, 12, 9, lift, 6 + spread - (lift + 1) // 2)


def snail(src, rear, strong, walk, i):
    if walk:
        # The front extends before the foot catches up. Three separate
        # contours (tail, belly, sole) stay on the ground throughout.
        reach = [0,0,0,0,1,1,2,2,2,2,2,1,1,1,0,0][i]
        tail = [1,1,0,0,-1,-1,-1,-1,0,0,1,1,2,2,2,1][i]
        shell = [0,0,-1,-1,-1,0,0,0,0,0,1,1,1,1,1,0][i]
        rise = [0,1,1,1,0,0,0,-1,-1,0,0,0,0,1,1,1][i]
        feel = [0,1,2,1,0,-1,-2,-1,0,1,2,1,0,-1,-2,-1][i]
        if not strong:
            reach, tail = min(1, reach), min(1, tail)
            shell = max(0, shell)
            rise = min(0, rise)
    else:
        reach, tail = 0, 0
        shell = ([0,0,0,-1,-1,-1,0,0,0,1,1,1] if strong else
                 [0,0,0,0,0,0,0,0,1,1,1,1])[i]
        rise = ([0,0,0,-1,-1,0,0,1,1,1,1,0] if strong else
                [0,0,0,0,-1,-1,0,0,0,1,1,0])[i]
        feel = [0,1,2,1,0,-1,-2,-1,0,1,2,1][i]
    p = {}
    # Stretch the sole in whole texels with a one-row delay at its edges.
    for y in (9, 10, 11):
        left = tail if y != 10 else max(0, tail)
        right = reach if y != 11 else max(0, reach - 1)
        for x in range(left, 14 + right):
            sx = round((x - left) * 13 / (13 + right - left))
            if (sx, y) in src:
                p[x, y] = src[sx, y]

    # Offset the tips more than the roots, keeping diagonal connections.
    bend = (1 if feel > 0 else -1) if feel else 0
    for (x, y), color in src.items():
        if y < 5 and x >= 7:
            if x < 10:
                dx = bend if y <= 2 and abs(feel) == 2 else 0
                if not walk and 2 <= i <= 4 and y == 1:
                    dx = 1
            else:
                dx = [feel, feel, bend, -int(feel == -2), 0][y]
            p[x + reach + dx, y] = color
        elif 5 <= y <= 8 and x >= (10 if rear and y >= 6 else 8):
            p[x + reach, y] = color
    # Slide the stepped jade shell over the soft neck, retaining its
    # original stair edges and vine. Extend the neck underneath first.
    edge = (8,10,10,10,9) if rear else (8,8,7,7)
    for y in range(5, 9):
        for x in range(6 + shell, (10 if rear else 9) + reach):
            p.setdefault((x, y), INK if y == 5 else src[10, 6])
    if rise > 0 and not rear:
        for x in range(1 + shell, 7 + shell):
            p[x, 8] = INK if x == 1 + shell else src[10, 6]
    for (x, y), color in src.items():
        if (y < 5 and x < 7) or (5 <= y < 5 + len(edge) and x < edge[y - 5]):
            p[x + shell, y - rise] = color
    return compose(p, rear, 14, 12, 0, 7 + int(reach > tail) - int(tail > reach))


# Positions around the wing hinge, from the high point to the downstroke.
WINGS = (
    (4, -1, (".##.", "#wm#", "#wM#", ".#m#", ".#m#", "..#.")),
    (3,  0, (".##.", "#wM#", "#wm#", ".#mm#", "..##.")),
    (2,  2, (".###.", "#wwM#", ".#Mmm#", "..###.")),
    (1,  4, (".####.", "#wwMM#", ".#mmm#", "..###.")),
    (1,  5, ("..####", ".#wMm#", "#wMm#.", ".###..")),
)


def beetle(src, rear, strong, walk, i):
    if walk:
        lift = ([3,3,2,2,2,3,4,5,6,6,6,5,4,4,4,3] if strong else
                [3,3,2,2,2,2,3,3,4,4,4,4,3,3,3,3])[i]
        beat = [1,0,1,2,3,4,3,2][i % 8]
        pulse = [1,1,0,0,0,0,1,2,2,2,3,3,3,2,2,1][i]
    else:
        lift = ([3,3,2,2,2,3,4,5,5,5,4,4] if strong else
                [3,3,3,2,2,2,3,3,4,4,4,3])[i]
        beat = [1,0,1,3,4,3][i % 6]
        pulse = [1,1,0,0,0,1,2,2,3,3,2,2][i]

    p = {}
    # The rear sprite exposes a lower, wider lantern.
    cy = 4 if rear else 2
    light = [(249,195,83,255), (255,228,101,255), (255,241,144,255),
             (255,246,179,255), WHITE]
    for (x, y), color in src.items():
        if x in range(1, 4) and y in (cy, cy + 1):
            color = light[pulse + (x == 2 and y == cy)]
        elif x <= 5 and y <= cy + 2 and color == GOLD:
            color = (GOLD, GOLD, light[1], light[2])[pulse]
        if y == 10 and x < 9:
            x -= int(beat >= 3 or walk)
        if y <= 2 and x >= 7 and walk:
            x -= 1
        p[x, y] = color

    colors = {"#": INK, "w": WHITE, "M": (168,230,207,255), "m": (81,197,153,255)}
    x0, y0, rows = WINGS[beat]
    for y, row in enumerate(rows, y0 + rear):
        for x, symbol in enumerate(row, x0 + 2 * rear):
            if symbol == ".":
                continue
            # In back view the lantern sits on top of the wing root.
            if rear and x <= 4 and 2 <= y <= 6:
                continue
            if not rear and x <= 4 and 2 <= y <= 3:
                continue
            p[x, y] = colors[symbol]
    return compose(p, rear, 12, 11, lift, 7 - (lift + 1) // 2)


def owl(src, rear, strong, walk, i):
    step = i % 8
    sign = 1 if i < 8 else -1
    if walk:
        lift = [0,0,0,0,0,1,1,0][step] if strong else 0
        bob = ([0,-1,-1,0,1,1,0,0] if strong else [0,0,-1,0,0,1,1,0])[step]
        turn = sign * [0,0,1,1,1,1,1,0][step]
        fan = [0,0,0,1,1,1,0,0][step] if strong else 0
        foot = [0,1,1,1,2,2,1,1][step]
        needle = [0,1,1,1,2,2,1,1,0,-1,-1,-1,-2,-2,-1,-1][i]
    else:
        lift = foot = 0
        bob = [0,0,0,0,-1,-1,0,0,0,1,1,0][i]
        turn = [0,0,-1,-1,-1,0,0,1,1,1,0,0][i]
        fan = int(strong and 6 <= i <= 9)
        needle = [0,-1,-2,-2,-1,0,1,2,2,1,1,0][i]

    p = {}
    # The wings fan out from the shoulders.
    for (x, y), color in src.items():
        if 6 <= y <= 10:
            wing = x < 3 or x >= 10
            if wing and fan:
                p[x, y] = INK
                x += -1 if x < 3 else 1
                y -= 1
            p[x, y] = color
    # Legs alternate independently. Keep a planted foot at the anchor.
    for x in range(3, 10):
        moving = walk and (x < 6) == (sign > 0)
        dx = int(moving and foot == 2) - int(moving and foot == 0)
        p[x + dx, 11 - int(moving and foot > 0)] = src[x, 11]

    # Gold needle swings around a fixed orange pin on the chest.
    if not rear:
        dx, dy = [(0,-1), (1,-1), (1,0)][abs(needle)]
        dx *= 1 if needle >= 0 else -1
        for x, y in ((7, 7), (8, 8), (7, 9)):
            p[x, y] = GOLD
        p[7 - dx, 8 - dy] = src[7, 8]
        p[7 + dx, 8 + dy] = src[7, 7]

    # Rock the tufts a beat ahead of the face, without shearing the eyes.
    tilt = ([0,1,1,0,0,-1,-1,0][step] * sign if walk else
            [0,-1,-1,0,0,1,0,1,0,0,1,1][i])
    perk = not walk and i == 6  # perk up after blinking
    for (x, y), color in src.items():
        if y > 5:
            continue
        if not rear and not walk and i == 5 and y == 4 and x in (5, 8):
            color = INK
        if y == 5 and bob > 0:
            p[x, y] = INK if x in (2,10) else src[4, 6]
        tuft = int(y <= 1 and ((x <= 3 and (perk or tilt < 0)) or
                               (x >= 9 and (perk or tilt > 0))))
        if y == 1 and tuft:
            p[x + turn, y - bob] = color
        p[x + turn, y - bob - tuft] = color
    if fan:
        p.setdefault((2, 5), INK)
        p.setdefault((10, 5), INK)
    return compose(p, rear, 12, 12, lift, 6 - lift + int(bob < 0))


def meadow():
    grass = Image.new("RGB", CELL, "#FFF3D6")
    draw = ImageDraw.Draw(grass, "RGBA")
    for y, left, right in [(24,15,32), (25,11,37), (26,8,39), (27,6,41),
                           (28,9,39), (29,13,36), (30,18,30)]:
        draw.line((left, y, right, y), fill=(143,208,106,55))
    for x, y in [(9,26), (14,24), (12,28), (32,29), (36,26), (28,24), (19,29)]:
        draw.point([(x, y), (x+1, y+1), (x+2, y)], fill=(111,181,82,100))
    return grass


def save(name, frames, ms, direction):
    w, h = CELL
    strip = Image.new("RGBA", (w * len(frames), h))
    bg = meadow()
    previews = []
    assert 12 <= len(frames) == len(ms) <= 16 and all(t >= 20 and t % 10 == 0 for t in ms)
    assert len({frame.tobytes() for frame in frames}) == len(ms), (name, "duplicate pose")
    for i, frame in enumerate(frames):
        strip.paste(frame, (i * w, 0))
        preview = bg.copy()
        preview.paste(frame, mask=frame.getchannel("A"))
        previews.append(preview.resize((w * 4, h * 4), NEAREST))
    strip.resize((strip.width * 2, h * 2), NEAREST).save(OUT / f"{name}.png")
    gif = OUT / f"{name}.gif"
    previews[0].save(gif, save_all=True, append_images=previews[1:],
                     duration=ms, loop=0, disposal=2, optimize=False)
    with Image.open(gif) as check:
        assert check.n_frames == len(ms) and check.info["loop"] == 0, name
        assert len({preview.tobytes() for preview in previews}) == len(ms), name
        for i, t in enumerate(ms):
            check.seek(i)
            assert check.info["duration"] == t and "transparency" not in check.info
            assert check.convert("RGB").tobytes() == previews[i].tobytes(), (name, i)
    return dict(png=f"{name}.png", gif=gif.name, frames=len(ms), ms=ms, totalMs=sum(ms), loop=True,
                cellTexels=CELL, anchor=ANCHOR, direction=direction)


PETS = {"nam-o": mushroom, "oc": snail, "bo-den": beetle, "cu-la-ban": owl}


def main():
    for variant in ("a", "b"):
        characters = {}
        for pet, animate in PETS.items():
            clips = {}
            characters[pet] = dict(actions=clips)
            for rear, direction in enumerate(("truoc-phai", "sau-trai")):
                src = source(pet, rear)
                for action, ms in (("idle", IDLE), ("di", WALK[variant])):
                    key = action + ("-lt" if rear else "")
                    name = f"{variant}-{pet}-{key}"
                    frames = [animate(src, rear, variant == "a", action == "di", i)
                              for i in range(len(ms))]
                    clips[key] = save(name, frames, ms, direction)
        data = dict(cellTexels=CELL, anchor=ANCHOR, pngScale=2, gifScale=4, characters=characters)
        (OUT / f"{variant}-khung-pet.json").write_text(
            json.dumps(data, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
