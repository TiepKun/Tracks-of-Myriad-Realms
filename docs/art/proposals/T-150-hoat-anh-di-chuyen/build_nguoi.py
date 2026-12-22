"""T-150 · Nhà Chinh Phục. Chạy python build_nguoi.py với Pillow."""
import json
from itertools import product
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
SOURCE = OUT.parent / "T-104-khung-chuyen-dong"
CELL = (48, 32)
ANCHOR = (24, 27)
DIRECTIONS = {"": "truoc-phai", "-lt": "sau-trai"}
NEAREST = Image.Resampling.NEAREST

# B chia mỗi bước T-104 thành 5 khung chịu lực + 3 khung chuyển chân.
# Bốn nhịp thở 380/180/240/220 ms được chia thành 4/3/3/2 khung.
BREATH = [120, 100, 90, 70, 60, 60, 60, 70, 80, 90, 110, 110]
TIMES = {
    "a": dict(idle=BREATH, di=[40, 40, 40, 30, 30, 40, 40, 40] * 2, chay=[30] * 14),
    "b": dict(idle=BREATH, di=[30] * 16, chay=[30, 30, 30, 20, 20, 20, 30] * 2),
}

# Mã màu của T-075 C. Tách viền ra để đi lại nét ở các khớp sau khi đặt tư thế.
COLOR = {key: (*bytes.fromhex(rgb), 255) for key, rgb in zip(
    "KYMLERUSFTBHNVGI#",
    "FFF1CF FFC342 C18A2D 815029 FF792E D74720 983421 612732 "
    "FFD19A DA8854 884932 482B2A D6C8AC 95816D 62534B 312128 3A2A3F".split())}
COLOR["P"] = (131, 205, 237, 255)  # Mặt la bàn
INK = {v: k for k, v in COLOR.items()}


def read_pose(who, direction):
    """Tọa độ cục bộ 14×22, cùng chiều tiến +x cho cả hai góc nhìn."""
    meta = json.loads((SOURCE / "b-khung.json").read_text())
    row = next(r["row"] for r in meta["rowOrder"]
               if r["direction"] == direction and r["action"] == "idle")
    with Image.open(SOURCE / meta["characters"][who]["sheet"]) as sheet:
        x, y = meta["anchor"]
        y += row * CELL[1]
        pose = sheet.crop((x-7, y-22, x+7, y))
    back = direction == "sau-trai"
    if back:
        pose = pose.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    eyes = {(7, 8), (10, 8)} if who == "nam" else {(6, 7), (9, 7)}
    result = {}
    for p in product(range(14), range(22)):
        color = pose.getpixel(p)
        if color[3] == 255 and (INK[color] != "#" or (not back and p in eyes)):
            result[p] = INK[color]
    return result


def neighbors(x, y):
    return (x-1, y), (x+1, y), (x, y-1), (x, y+1)


def overlay(canvas, part, *, outside_only=False):
    for x, y in part:
        for p in neighbors(x, y):
            if not outside_only or p not in canvas:
                canvas[p] = "#"
    canvas.update(part)


def stamp(part, x, y, *rows):
    for j, row in enumerate(rows):
        for i, k in enumerate(row):
            if k != ".":
                part[x+i, y+j] = k


def line(start, end):
    """Nội suy giữa hai chốt theo trục dài hơn, kể cả khi cánh tay nằm ngang."""
    x, y = start
    dx, dy = end[0]-x, end[1]-y
    n = max(abs(dx), abs(dy), 1)
    for i in range(n+1):
        yield x + round(dx*i/n), y + round(dy*i/n)


def ribbon(part, start, end, colors):
    # Hai dải sáng và tối theo chiều dài mảnh vải.
    horizontal = abs(end[0]-start[0]) > abs(end[1]-start[1])
    for x, y in line(start, end):
        part[x, y] = colors[0]
        part[x + int(not horizontal), y + int(horizontal)] = colors[1]


def idle(src, male, back, spring, i):
    # Đầu giữ nguyên tỉ lệ. Co giãn ở ngực và thắt lưng, giày đứng yên.
    rise = ([0, 0, 1, 1, 2, 1, 0, -1, -2, -2, -1, 0] if spring else
            [0, 0, 0, 1, 1, 1, 0, 0, -1, -1, -1, 0])[i]
    wrist = [0, 0, 1, 1, 1, 1, 1, 0, 0, -1, -1, -1][i]
    sway = [0, -1, -1, -1, 0, 1, 1, 1, 0, 0, -1, -1][i]
    flutter = [0, 0, 0, 1, 1, 1, 0, 0, 0, -1, -1, 0][i]
    if spring:
        sway *= 2
    body = {}
    for row in range(rise, 21):
        y = row-rise if row <= 10+rise else 16-round((16-row)*6/(6-rise))
        if row >= 16:
            y = row
        for x in range(14):
            k = src.get((x, y))
            if not k:
                continue
            u, v = x, row
            if male:
                if x <= 2 and y >= 13:
                    continue
                if x >= 10 and 15 <= y <= 17:
                    u += flutter
            else:
                if y >= 14 and k in "ERU":
                    continue
                if x <= 2 and y <= 7:
                    u += round(sway*(y-4)/5)
                    v += flutter if x == 1 else 0
                if x <= 3 and 10 <= y <= 12:
                    continue
                if x == (4 if back else 10) and 9 <= y <= 11 and k in "HB":
                    u -= flutter
            body[u, v] = k
    if male:
        ribbon(body, (3, 15), (1+sway, 17+flutter), "US")
    else:
        root = 6 if back else 4
        ribbon(body, (root, 14), (root-2+sway, 17+flutter), "RU")
        body[root-2+sway, 18+flutter] = "U"
    for (x, y), k in src.items():
        if (male and x <= 2 and 13 <= y <= 15) or (not male and x <= 3 and 10 <= y <= 12):
            body[x, y+wrist] = k
    canvas = {}
    overlay(canvas, body)
    return canvas


# (x gót chân, độ nâng bàn chân, x đầu gối, độ nâng đầu gối)
# Nửa đầu là chân trụ, nửa sau là chân đưa tới. X tương đối với hông cùng bên.
WALK = [
    (3, 0, 2, 0), (2, 0, 2, 0), (1, 0, 1, 0), (0, 0, 1, 0),
    (-1, 0, 0, 0), (-2, 0, -1, 0), (-3, 0, -1, 0), (-3, 0, -2, 0),
    (-3, 1, -1, 0), (-3, 2, 0, 1), (-2, 3, 1, 1), (-1, 3, 2, 2),
    (0, 3, 2, 2), (1, 2, 2, 1), (2, 2, 2, 1), (3, 1, 2, 0),
]
RUN = [
    (4, 0, 3, 0), (2, 0, 3, 0), (0, 0, 2, 0), (-2, 0, 1, 0),
    (-4, 0, -1, 0), (-5, 2, -2, 1), (-6, 3, -2, 1),
    (-6, 3, -2, 1), (-5, 4, -1, 1), (-3, 5, 1, 2), (0, 5, 3, 3),
    (2, 4, 4, 3), (4, 3, 4, 2), (5, 2, 4, 1),
]


def leg(male, near, run, spring, phase, hip):
    dx, lift, knee, bend = (RUN if run else WALK)[phase]
    if spring:
        dx += (dx > 2) - (dx < -2)
        lift += int(lift > 0 and (run or lift >= 2))
    base = 5 if near else 8
    heel = base + dx
    sole = 20 - lift
    joint = (base+knee, min(sole-1, 17 + round(hip/2) - bend))
    part = {}
    for x, y in line((base, 14+hip), joint):
        stamp(part, x-1, y, ("VGG" if near else "GGH") if male else ("BHH" if near else "HHH"))
    for x, y in line(joint, (heel, sole-1)):
        stamp(part, x-1, y, "LH" if near else "BH")
    if lift >= 2 and dx < 0:
        stamp(part, heel-1, sole-1, "LB" if near else "BH", ".HH")
    else:
        stamp(part, heel-1, sole-1, "HLH" if near else "HHH",
              "HBBH" if near and male else "HBH")
    return part


def arm(male, near, swing, run, shoulder):
    # Khuỷu dẫn cổ tay. Khi chạy gập cẳng tay, nắm tay lên ngang ngực.
    x, y = shoulder
    reach = abs(swing)
    elbow = (x+round(swing*.65), y+3-round(reach*.35))
    hand = (x+swing, y+5-round(reach*.4))
    if run:
        elbow = (x+round(swing*.7)-1, y+3-round(reach*.25))
        hand = (x+swing+1, y+4-round(max(swing, 0)*.55))
    part = {}
    for u, v in line(shoulder, elbow):
        stamp(part, u-1, v, ("RUS" if near else "USS") if male else ("KTB" if near else "TBB"))
    for u, v in line(elbow, hand):
        stamp(part, u-1, v, "NVV" if male else "FT")
    u, v = hand
    stamp(part, u-1, v-1, "NVV" if male else "KYL", "TBB" if male else "TM")
    return part


def moving(src, male, back, spring, run, i):
    half = 7 if run else 8
    step = i % half
    if run:
        bob = ([0, 2, 1, -1, -2, -3, -1] if spring else [0, 1, 1, 0, -1, -2, -1])[step]
        lean = (5 if spring else 4) + [0, 0, 0, 0, 0, -1, -1][step]
        swing = [4, 4, 3, 1, -1, -3, -4][step]
        tail = [1, 2, 1, 0, -1, -2, -1][step]
    else:
        bob = ([0, 1, 1, 0, -1, -2, -2, -1] if spring else [0, 1, 1, 0, 0, 0, -1, -1])[step]
        lean = 1 + int(spring and 1 <= step <= 4)
        swing = [3, 3, 2, 1, 0, -1, -2, -3][step]
        tail = [0, 1, 1, 1, 0, -1, -1, -1][step]
    if spring and abs(swing) >= 3:
        swing += 1 if swing > 0 else -1
    if i >= half:
        swing = -swing
    hip = round(bob*.65)
    chest = round(lean*.65)
    wind = (3 if run else 1) + int(spring)
    cloth = {}
    # Vạt áo bay phía sau hai chân.
    if male:
        end = (2-wind, 16+hip-tail-3*int(run))
        ribbon(cloth, (5+chest, 12+bob), end, "RU")
        ribbon(cloth, (5, 14+hip), (end[0]+2, end[1]+1), "US")
        cloth[end[0]-1, end[1]] = "S"
        cloth[end[0]+1, end[1]] = "E"
    else:
        root = 6 if back else 4
        end = (root-wind-1, 17+hip-tail-4*int(run))
        ribbon(cloth, (root, 14+hip), end, "RU")
        cloth[end[0]-1, end[1]] = "U"
    canvas = {}
    overlay(canvas, cloth)
    overlay(canvas, leg(male, False, run, spring, i, hip))
    overlay(canvas, leg(male, True, run, spring, (i+half) % (2*half), hip))
    overlay(canvas, arm(male, False, -swing, run, (10+chest, 10+bob)))

    # Thân, túi và thắt lưng. Chỉ xiên phần giữa đầu và hông.
    body = {}
    bottom = 16 if male else 14
    for v in range(9+bob, bottom+hip+1):
        y = 9+round((v-9-bob)*(bottom-9)/(bottom+hip-9-bob))
        shift = round(lean*(bottom-y)/(bottom-8))
        for x in range(2 if male else 4, 13):
            k = src.get((x, y))
            if not k or (not male and y == 14 and k in "ERU"):
                continue
            if male and x <= 3 and y >= 12:
                k = "U" if y < 15 else "S"
            body[x+shift, v] = k
    if male:
        # Tù và gắn sau vai.
        stamp(body, 2+chest, 9+bob, "K.", "NK", "UN")
    else:
        # Đuôi khăn nối với nút buộc phía sau đầu.
        tip = (1+lean-wind, 7+bob-tail-int(run))
        ribbon(body, (3+lean, 5+bob), tip, "RU")
        body[tip[0]-1, tip[1]] = "R"
        body[tip[0], tip[1]+1] = "U"
    for (x, y), k in src.items():
        if y <= 8 and (male or x >= 3):
            body[x+lean, y+bob] = k
    sleeve = arm(male, True, swing, run, (3+chest, 11+bob))
    # Nhìn từ sau, bàn tay đưa tới khuất dần sau vai.
    if back and swing > 0:
        overlay(canvas, sleeve)
        overlay(canvas, body)
    else:
        overlay(canvas, body)
        overlay(canvas, sleeve)
    if not male:
        # Bím tóc đi qua vai, chóp tóc theo sau khi đổi hướng tay.
        braid = {}
        start = (4 if back else 10) + lean
        for j in range(5):
            offset = round((tail-wind)*j/5)
            stamp(braid, start+offset, 8+bob+j, ("HB", "BH")[j % 2])
        stamp(braid, start+offset, 12+bob, "YM", "H.")
        overlay(canvas, braid, outside_only=True)
    return canvas


def frame(pixels, back):
    image = Image.new("RGBA", CELL)
    cx, cy = ANCHOR
    # Bít lỗ đơn giữa các lớp, chừa nguyên khoảng hở giữa hai chân.
    gaps = {(x+1, y) for x, y in pixels if (x+1, y) not in pixels
            and all(p in pixels for p in neighbors(x+1, y))}
    pixels.update(dict.fromkeys(gaps, "#"))
    lift = 21-max(y for x, y in pixels)
    assert lift >= 0
    radius = 7-min(3, lift)
    shadow = (*COLOR["#"][:3], 70-10*lift)
    for dy in (-1, 0, 1):
        width = radius if not dy else round(.68*radius)
        for dx in range(-width, width+1):
            image.putpixel((cx+dx, cy+dy), shadow)
    for (x, y), k in pixels.items():
        u, v = cx-7+(13-x if back else x), cy-22+y
        assert 0 < u < CELL[0]-1 and 0 < v < cy
        image.putpixel((u, v), COLOR[k])
    return image


def grass():
    bg = Image.new("RGB", CELL, "#FFF3D6")
    patch = Image.new("RGBA", CELL)
    pen = ImageDraw.Draw(patch)
    for j, (left, right) in enumerate([(17, 29), (10, 35), (7, 40), (9, 37), (14, 32)]):
        pen.line((left, 25+j, right, 25+j), fill="#8FD06A55")
    for x, y in [(11, 25), (15, 27), (35, 26), (29, 28), (38, 27)]:
        pen.point([(x-1, y), (x, y+1), (x+1, y)], fill="#6FB55288")
    for x, y in [(10, 28), (31, 26), (20, 29), (36, 28)]:
        pen.line((x, y, x+1, y), fill="#FFF3D6")
    bg.paste(patch, mask=patch.getchannel("A"))
    return bg


def export(stem, frames, times, direction):
    count = len(frames)
    assert 12 <= count <= 16 and len(times) == count
    assert all(t >= 20 and t % 10 == 0 for t in times)
    assert len({img.tobytes() for img in frames}) == count, stem
    strip = Image.new("RGBA", (96*count, 64))
    previews = []
    bg = grass()
    for i, img in enumerate(frames):
        strip.paste(img.resize((96, 64), NEAREST), (96*i, 0))
        flat = bg.copy()
        flat.paste(img, mask=img.getchannel("A"))
        previews.append(flat.resize((192, 128), NEAREST))
    strip.save(OUT / f"{stem}.png")
    path = OUT / f"{stem}.gif"
    previews[0].save(path, save_all=True, append_images=previews[1:], duration=times,
                     loop=0, disposal=2, optimize=False)
    with Image.open(path) as gif:
        assert gif.n_frames == count and gif.info["loop"] == 0
        for i, expected in enumerate(previews):
            gif.seek(i)
            assert gif.info["duration"] == times[i] and "transparency" not in gif.info
            assert gif.disposal_method == 2
            assert gif.convert("RGB").tobytes() == expected.tobytes(), (stem, i)
    return dict(frames=count, ms=times,
                totalMs=sum(times), loop=True, cellTexels=CELL, anchor=ANCHOR,
                direction=direction)


def main():
    for variant, actions in TIMES.items():
        animations = {}
        for who in ("nam", "nu"):
            for suffix, direction in DIRECTIONS.items():
                src = read_pose(who, direction)
                back = direction == "sau-trai"
                args = src, who == "nam", back, variant == "a"
                for action, times in actions.items():
                    stem = f"{variant}-{who}-{action}{suffix}"
                    frames = []
                    for i in range(len(times)):
                        pose = (idle(*args, i) if action == "idle" else
                                moving(*args, action == "chay", i))
                        frames.append(frame(pose, back))
                    animations[stem] = export(stem, frames, times, direction)
                    print(stem, len(frames), sum(times), "ms")
        (OUT / f"{variant}-khung-nguoi.json").write_text(json.dumps(animations, indent=2)+"\n")


if __name__ == "__main__":
    main()
