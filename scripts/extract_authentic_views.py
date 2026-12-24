#!/usr/bin/env python3
"""
extract_authentic_views.py
Decodes the original SCI views and fonts, cel by cel, into public/assets/authentic/.

Unlike the older scripts, which crop the .bmp sheets by hand, this one reads the
view format itself, so sizes and transparent pixels are the original ones. The
.bmp sheets only supply the palettes.

Run it from the repository root: python3 scripts/extract_authentic_views.py
"""

import os
import struct
from PIL import Image

SOURCE = "original_resources/floppy"
TARGET = "public/assets/authentic"


# ── Views ───────────────────────────────────────────────────────────────────

def decode_view(number):
    """Return the view as loops of cels, each an RGBA image."""
    with open(f"{SOURCE}/view.{number:03d}", "rb") as f:
        data = f.read()
    if data[0] == 0x80:
        data = data[2 + data[1]:]
    palette = Image.open(f"{SOURCE}/view.{number:03d}.bmp").getpalette()
    loop_count = data[0]
    mirrored = struct.unpack_from("<H", data, 2)[0]

    loops = []
    for loop in range(loop_count):
        offset = struct.unpack_from("<H", data, 8 + 2 * loop)[0]
        cel_count = struct.unpack_from("<H", data, offset)[0]
        cels = []
        for cel in range(cel_count):
            start = struct.unpack_from("<H", data, offset + 4 + 2 * cel)[0]
            width, height = struct.unpack_from("<HH", data, start)
            clear = data[start + 6]
            image = Image.new("RGBA", (width, height))
            image.putdata([
                (0, 0, 0, 0) if color == clear else (*palette[color * 3:color * 3 + 3], 255)
                for color in unpack_cel(data, start + 8, width * height, clear)
            ])
            if mirrored >> loop & 1:
                image = image.transpose(Image.FLIP_LEFT_RIGHT)
            cels.append(image)
        loops.append(cels)
    return loops


def unpack_cel(data, position, size, clear):
    """Undo the run-length encoding of one cel."""
    pixels = []
    while len(pixels) < size:
        control = data[position]
        position += 1
        if control & 0xC0 == 0xC0:
            pixels += [clear] * (control & 0x3F)
        elif control & 0x80:
            pixels += [data[position]] * (control & 0x3F)
            position += 1
        else:
            count = control & 0x7F
            pixels += data[position:position + count]
            position += count
    return pixels[:size]


def save(image, path):
    path = f"{TARGET}/{path}"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path)


def strip(cels):
    """Put the pictures of an animation next to each other, for CSS to step through."""
    width = max(cel.width for cel in cels)
    height = max(cel.height for cel in cels)
    sheet = Image.new("RGBA", (width * len(cels), height), (0, 0, 0, 0))
    for i, cel in enumerate(cels):
        sheet.paste(cel, (i * width + (width - cel.width) // 2, (height - cel.height) // 2))
    return sheet


# Loops 0 and 2 look the same
BUTTONS = ["done", "work", "done", "relax", "buy", "sell", "pawn", "select",
           "next", "help", "enroll", "play", "retire", "exit"]

NOTICES = ["starvation", "repair", "rent_due", "doctor", "loan_overdue", "loan_due", "clothes",
           "fired", "food_spoiled", "excess_food", "computer_income", "wage_cut", "charity"]


def extract_views():
    for name, cels in zip(BUTTONS, decode_view(250)):
        save(cels[0], f"buttons/{name}.png")

    for number, name in enumerate(NOTICES):
        save(decode_view(310 + number)[0][0], f"notices/{name}.png")

    for cel, name in enumerate(["chair", "sign", "stool"], start=1):
        save(decode_view(700)[0][cel], f"buildings/home/low_cost_{name}.png")
    for cel, name in enumerate(["tv", "vcr", "books", "stereo"], start=1):
        save(decode_view(702)[0][cel], f"buildings/home/security_{name}.png")
    save(decode_view(702)[0][0], "buildings/home/bg_security.png")
    save(decode_view(706)[0][1], "buildings/employment_office/bg_jobs.png")
    save(decode_view(701)[0][0], "buildings/rent_office/title_short.png")
    save(decode_view(701)[0][1], "buildings/rent_office/title_long.png")
    save(decode_view(701)[1][0], "buildings/rent_office/wall.png")
    for cel, name in enumerate(["pawn", "redeem", "buy"]):
        save(decode_view(712)[1][cel], f"buildings/pawn_shop/{name}_items.png")
    for cel, name in enumerate(["tbills", "gold", "silver", "pork_bellies", "blue_chip", "penny_stocks"]):
        save(decode_view(696)[1][cel], f"buildings/broker/names/{name}.png")
    for count, image in enumerate(decode_view(707)[1], start=1):
        save(image, f"buildings/university/pile_{count}.png")
    save(decode_view(804)[0][0], "buildings/bank/bg.png")
    for cel, image in enumerate(decode_view(704)[1]):
        save(image, f"buildings/bank/desk/piggy_{cel}.png")
    for cel, image in enumerate(decode_view(354)[0]):
        save(image, f"buildings/bank/talker_floppy/talker_{cel}.png")
    save(decode_view(810)[0][0], "buildings/monolith_burgers/bg.png")
    for cel, name in enumerate(["hamburger", "cheeseburger", "chicken", "fries", "shake", "cola"]):
        save(decode_view(710)[1][cel], f"buildings/monolith_burgers/counter/food_{name}.png")
    for cel, image in enumerate(decode_view(750)[0]):
        save(image, f"punch_card/punch_{cel}.png")
    save(decode_view(699)[0][0], "buildings/home/outside_low_cost.png")
    save(decode_view(698)[0][0], "buildings/home/outside_security.png")

    for number, building in [(703, "blacks_market"), (708, "socket_city"), (709, "qt_clothing"), (711, "z_mart")]:
        for loop, cels in enumerate(decode_view(number)[1:], start=1):
            for cel, image in enumerate(cels):
                save(image, f"buildings/{building}/pictures/{loop}_{cel}.png")

    ambulance = decode_view(608)
    save(ambulance[0][0], "notices/hospital.png")
    for loop, cels in enumerate(ambulance[1:], start=1):
        for cel, image in enumerate(cels):
            save(image, f"notices/hospital_{loop}_{cel}.png")

    for number, folder in [(609, "winner"), (499, "players"), (500, "players/background"),
                           (501, "goals"), (506, "goals/difficulty"), (10, "title"), (11, "jones")]:
        for loop, cels in enumerate(decode_view(number)):
            for cel, image in enumerate(cels):
                save(image, f"{folder}/{loop}_{cel}.png")

    spinning, pages = decode_view(603)
    for cel, image in enumerate(spinning):
        save(image, f"newspaper/spinning/spin_{cel}.png")
    save(pages[0], "newspaper/bg_newspaper.png")
    save(pages[1], "newspaper/backdrop.png")
    scroll, wall = decode_view(607)
    for cel, image in enumerate(scroll):
        save(image, f"diploma/scroll/scroll_{cel}.png")
    save(wall[0], "diploma/bg_diploma.png")
    save(decode_view(505)[0][0], "status/bg_goals.png")
    for player, image in enumerate(decode_view(505)[3]):
        save(image, f"status/players/player_{player + 1}.png")

    for player, image in enumerate(decode_view(0)[3]):
        save(image, f"players/badge_{player}.png")

    for loop in range(2, 8):
        for cel, image in enumerate(decode_view(340)[loop]):
            save(image, f"willy/{loop}_{cel}.png")

    save(decode_view(340)[1][0], "notices/lottery.png")
    save(strip(decode_view(340)[0]), "lottery/bills.png")
    save(strip(decode_view(609)[2]), "winner/jones.png")
    save(strip(decode_view(609)[4]), "winner/confetti.png")

    # Jones and the four people to play as, dressed for business, dress, casual or not at all
    for character, first_view in enumerate([274, 280, 284, 290, 294]):
        for number, clothes in enumerate(["business", "dress", "casual", "none"]):
            save(decode_view(first_view + number)[0][0], f"winner/figure_{character}_{clothes}.png")


# ── Fonts ───────────────────────────────────────────────────────────────────

UNITS = 128  # Font units in one original pixel


def decode_font(number):
    """Return (line height, {character code: (width, rows of pixels)})."""
    with open(f"{SOURCE}/font.{number:03d}", "rb") as f:
        data = f.read()
    if data[0] & 0x80:
        data = data[2:]
    first, last, height = struct.unpack_from("<HHH", data, 0)
    glyphs = {}
    for code in range(first, last):
        offset = struct.unpack_from("<H", data, 6 + 2 * (code - first))[0]
        width, rows = data[offset], data[offset + 1]
        stride = (width + 7) // 8
        glyphs[code] = (width, [
            [data[offset + 2 + y * stride + x // 8] >> (7 - x % 8) & 1 for x in range(width)]
            for y in range(rows)
        ])
    return height, glyphs


def runs(line):
    """Yield (start, end) of each unbroken stretch of set pixels."""
    start = None
    for i, pixel in enumerate([*line, 0]):
        if pixel and start is None:
            start = i
        elif not pixel and start is not None:
            yield start, i
            start = None


def outline(rows, ascent):
    """Turn pixels into rectangles. Rows and columns overlap, so no seams show when scaled."""
    boxes = [(x0, y, x1, y + 1) for y, row in enumerate(rows) for x0, x1 in runs(row)]
    if rows:
        boxes += [(x, y0, x + 1, y1) for x, column in enumerate(zip(*rows)) for y0, y1 in runs(column)]
    return [(x0 * UNITS, (ascent - y1) * UNITS, x1 * UNITS, (ascent - y0) * UNITS) for x0, y0, x1, y1 in boxes]


def pack_glyph(boxes):
    if not boxes:
        return b""
    xs = [x for box in boxes for x in (box[0], box[2])]
    ys = [y for box in boxes for y in (box[1], box[3])]
    points = [p for x0, y0, x1, y1 in boxes for p in ((x0, y0), (x0, y1), (x1, y1), (x1, y0))]
    data = struct.pack(">hhhhh", len(boxes), min(xs), min(ys), max(xs), max(ys))
    data += b"".join(struct.pack(">H", 4 * i + 3) for i in range(len(boxes)))
    data += struct.pack(">H", 0) + b"\x01" * len(points)
    for axis in (0, 1):
        previous = 0
        for point in points:
            data += struct.pack(">h", point[axis] - previous)
            previous = point[axis]
    return data + b"\0" * (-len(data) % 4)


def checksum(data):
    data += b"\0" * (-len(data) % 4)
    return sum(struct.unpack(f">{len(data) // 4}I", data)) & 0xFFFFFFFF


def build_ttf(name, height, glyphs):
    """Write a TrueType font whose size in pixels equals the original line height."""
    capital = glyphs[ord("A")][1]
    ascent = max(y for y, row in enumerate(capital) if any(row)) + 1
    codes = [c for c in sorted(glyphs) if 32 <= c < 127]
    order = [ord(" "), *codes]  # Glyph 0 stands in for missing characters
    shapes = [pack_glyph(outline(glyphs[c][1], ascent)) for c in order]
    widths = [glyphs[c][0] * UNITS for c in order]
    count, em = len(order), height * UNITS
    top, bottom = ascent * UNITS, (ascent - height) * UNITS

    offsets = [0]
    for shape in shapes:
        offsets.append(offsets[-1] + len(shape))
    box_count = max(struct.unpack(">h", s[:2])[0] for s in shapes if s)

    cmap = struct.pack(">HHHHHHH", 4, 32, 0, 4, 4, 1, 0)
    cmap += struct.pack(">HHHHH", codes[-1], 0xFFFF, 0, codes[0], 0xFFFF)
    cmap += struct.pack(">HHHH", (1 - codes[0]) & 0xFFFF, 1, 0, 0)

    strings = [(1, name), (2, "Regular"), (4, name), (6, name.replace(" ", ""))]
    encoded = [(number, text.encode("utf-16-be")) for number, text in strings]
    records, storage = b"", b""
    for number, text in encoded:
        records += struct.pack(">HHHHHH", 3, 1, 0x409, number, len(text), len(storage))
        storage += text

    tables = {
        b"OS/2": struct.pack(
            ">HhHHHhhhhhhhhhhh10sIIII4sHHHhhhHHIIhhHHH",
            4, em // 2, 400, 5, 0, em // 2, em // 2, 0, 0, em // 2, em // 2, 0, 0, em // 10, em // 3, 0,
            b"\0" * 10, 1, 0, 0, 0, b"NONE", 0x40, codes[0], codes[-1],
            top, bottom, 0, top, -bottom, 1, 0, top, top, 0, 32, 1),
        b"cmap": struct.pack(">HHHHI", 0, 1, 3, 1, 12) + cmap,
        b"glyf": b"".join(shapes),
        b"head": struct.pack(">IIIIHHQQhhhhHHhhh", 0x10000, 0x10000, 0, 0x5F0F3CF5, 0xB, em, 0, 0,
                             0, bottom, max(widths), top, 0, 6, 2, 1, 0),
        b"hhea": struct.pack(">IhhhHhhhhhhhhhhhH", 0x10000, top, bottom, 0, max(widths),
                             0, 0, max(widths), 1, 0, 0, 0, 0, 0, 0, 0, count),
        b"hmtx": b"".join(struct.pack(">Hh", w, struct.unpack(">h", s[2:4])[0] if s else 0) for w, s in zip(widths, shapes)),
        b"loca": b"".join(struct.pack(">I", o) for o in offsets),
        b"maxp": struct.pack(">IHHHHHHHHHHHHHH", 0x10000, count, box_count * 4, box_count, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
        b"name": struct.pack(">HHH", 0, len(encoded), 6 + len(records)) + records + storage,
        b"post": struct.pack(">IIhhIIIII", 0x30000, 0, 0, 0, 0, 0, 0, 0, 0),
    }

    def assemble():
        size = 1
        while size * 2 <= len(tables):
            size *= 2
        header = struct.pack(">IHHHH", 0x10000, len(tables), size * 16, size.bit_length() - 1, (len(tables) - size) * 16)
        body, position = b"", 12 + 16 * len(tables)
        for tag, data in sorted(tables.items()):
            header += tag + struct.pack(">III", checksum(data), position + len(body), len(data))
            body += data + b"\0" * (-len(data) % 4)
        return header + body

    adjustment = (0xB1B0AFBA - checksum(assemble())) & 0xFFFFFFFF
    tables[b"head"] = tables[b"head"][:8] + struct.pack(">I", adjustment) + tables[b"head"][12:]
    return assemble()


FONTS = {1: "dialog", 3: "newspaper", 4: "notice", 8: "diploma", 10: "list"}


def extract_fonts():
    os.makedirs(f"{TARGET}/fonts", exist_ok=True)
    for number, use in FONTS.items():
        height, glyphs = decode_font(number)
        with open(f"{TARGET}/fonts/{use}.ttf", "wb") as f:
            f.write(build_ttf(f"Sierra {use}", height, glyphs))
        print(f"font.{number:03d} -> {use}.ttf, {height}px")


if __name__ == "__main__":
    extract_views()
    extract_fonts()
