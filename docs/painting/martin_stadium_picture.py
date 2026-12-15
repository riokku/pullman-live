# Paints Martin Stadium's own picture (decision 0081): Gesa Field seen from above, and the boards.
#
#   rows    0..895   the west half of the field (X -73 to -4.5 m), north at the top
#   rows  896..1791  the east half of the field (X -4.5 to 64 m)
#   rows 1792..2047  the boards: the video board's screen and the Gesa Field banner on its back, the
#                    cougar head on the east tower, three flags, and the ribbon boards and letters
#
# The field is drawn from the 2024-2025 aerial photos and WSU's game-day photos: striped turf, white
# yard lines, numbers and hash marks, crimson end zones with WASHINGTON STATE (west) and COUGARS (east),
# a cougar head at midfield, Gesa and Pac-12 marks on the 25-yard lines and grey team-area bands.
# Chris allowed the real field logos for now (decision 0081). The logos are drawn simply, by hand,
# in the storybook style, not copied from any artwork.
#
# Colours, the Cougar head and the lettering follow WSU's brand guide (brand.wsu.edu): crimson
# #A60F2D and red #CA1237 as flat colours (never a gradient), the Cougar head as WSU draws it (never
# redrawn, stretched or repeated), and Montserrat, WSU's web font.
#
# Plain Python with numpy, Pillow and cairosvg (pip install cairosvg). It needs two files that are not
# kept in this repository:
#   the Cougar head:  https://wpcdn.web.wsu.edu/wp-ucomm/uploads/sites/2793/2021/09/icon.svg
#   Montserrat:       https://raw.githubusercontent.com/JulietaUla/Montserrat/master/fonts/ttf/Montserrat-ExtraBold.ttf
# usage: python martin_stadium_picture.py <icon.svg> <Montserrat-ExtraBold.ttf> <out.png>
import sys, io, math
import numpy as np
import cairosvg
from PIL import Image, ImageDraw, ImageFont, ImageFilter

COUGAR_SVG, FONT, OUT = sys.argv[1:4]
W, H = 1024, 2048
FIELD_ROWS = 896                      # each half of the field
X0, XM, X1 = -73.0, -4.5, 64.0        # the field picture's west edge, middle and east edge (Blender X)
Y0, Y1 = -9.4, 62.6                   # its south and north edges (Blender Y)
SS = 2                                # drawn twice as big, then shrunk, for soft edges
CRIMSON = (166, 15, 45)               # WSU crimson, #A60F2D
RED = (202, 18, 55)                   # WSU red, #CA1237
GRAY = (77, 77, 77)                   # WSU gray, #4D4D4D
WHITE = (244, 242, 236)
GREY_BAND = (196, 198, 192)

# The real field: 120 yards between the end lines, 53 1/3 yards wide, centred on midfield.
YD = 0.9144
MID_X, MID_Y = -10.0, 27.6
HALF_LEN, HALF_WIDE = 60 * YD, 80 * YD / 3
END_W, END_E = MID_X - HALF_LEN, MID_X + HALF_LEN            # end lines
GOAL_W, GOAL_E = END_W + 10 * YD, END_E - 10 * YD            # goal lines
SIDE_S, SIDE_N = MID_Y - HALF_WIDE, MID_Y + HALF_WIDE        # sidelines
BORDER = 6 * 0.3048                                           # the white border outside the lines

# The whole field is drawn on one canvas, then cut into its two halves.
FW, FH = 2 * W * SS, FIELD_ROWS * SS
SX, SY = FW / (X1 - X0), FH / (Y1 - Y0)                      # pixels per metre across and up


def px(x, y):
    return ((x - X0) * SX, (Y1 - y) * SY)


def rect(d, x0, y0, x1, y1, fill):
    a, b = px(x0, y1), px(x1, y0)
    d.rectangle([a[0], a[1], b[0], b[1]], fill=fill)


def noise(h, w, scale, seed):
    """Smooth noise: blurred white noise, about `scale` pixels across."""
    r = np.random.default_rng(seed)
    small = r.standard_normal((max(2, int(h / scale)) + 2, max(2, int(w / scale)) + 2)).astype(np.float32)
    img = Image.fromarray(((small - small.min()) / (np.ptp(small) + 1e-9) * 255).astype(np.uint8))
    img = img.resize((w, h), Image.BICUBIC)
    a = np.asarray(img, dtype=np.float32) / 255 - 0.5
    return a / (a.std() + 1e-9)


def stamp(canvas, text_img, centre, size_m, angle):
    """Pastes a picture (drawn square-pixelled) onto the field at `centre`, `size_m` metres wide and
    tall before turning, turned `angle` degrees anticlockwise as seen from above."""
    w_m, h_m = size_m
    img = text_img.resize((max(1, int(w_m * SX)), max(1, int(h_m * SX))), Image.LANCZOS)
    img = img.rotate(angle, expand=True, resample=Image.BICUBIC)
    img = img.resize((img.width, max(1, int(img.height * SY / SX))), Image.LANCZOS)
    cx, cy = px(*centre)
    canvas.alpha_composite(img, (int(cx - img.width / 2), int(cy - img.height / 2)))


def words(text, colour, height=200, squeeze=1.0, outline=None, outline_w=0, pad=10):
    """White (or any colour) words on a clear picture, `squeeze` < 1 makes them narrower."""
    font = ImageFont.truetype(FONT, height)
    box = font.getbbox(text, stroke_width=outline_w)
    w, h = box[2] - box[0] + 2 * pad, box[3] - box[1] + 2 * pad
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((pad - box[0], pad - box[1]), text, font=font, fill=colour,
                             stroke_width=outline_w, stroke_fill=outline or colour)
    if squeeze != 1.0:
        img = img.resize((max(1, int(w * squeeze)), h), Image.LANCZOS)
    return img


def cougar_head(fill, line, size=600, line_w=None):
    """WSU's official Cougar head (from brand.wsu.edu), `size` pixels wide, in `fill`; with `line`
    different from `fill`, a thin keyline round it, as it is painted on the real field."""
    png = cairosvg.svg2png(url=COUGAR_SVG, output_width=size)
    mark = Image.open(io.BytesIO(png)).convert('RGBA').getchannel('A')
    pad = 0 if line == fill else (line_w or max(2, size // 60))
    w, h = mark.width + 2 * pad, mark.height + 2 * pad
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    if pad:
        edge = Image.new('L', (w, h), 0)
        edge.paste(mark, (pad, pad))
        edge = edge.filter(ImageFilter.MaxFilter(2 * pad + 1))
        img.paste(Image.new('RGBA', (w, h), (*line, 255)), (0, 0), edge)
    img.paste(Image.new('RGBA', mark.size, (*fill, 255)), (pad, pad), mark)
    return img


def shield(size=300):
    """A Pac-12 style shield: white with a crimson edge and PAC 12 on it."""
    img = Image.new('RGBA', (size, int(size * 1.15)), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    w, h = img.size
    pts = [(0.06 * w, 0.06 * h), (0.5 * w, 0.0), (0.94 * w, 0.06 * h), (0.9 * w, 0.62 * h), (0.5 * w, h), (0.1 * w, 0.62 * h)]
    d.polygon(pts, fill=WHITE)
    d.line(pts + [pts[0]], fill=CRIMSON, width=max(3, size // 22))
    font = ImageFont.truetype(FONT, int(size * 0.3))
    for text, y in (('PAC', 0.18), ('12', 0.5)):
        b = font.getbbox(text)
        d.text(((w - (b[2] - b[0])) / 2 - b[0], y * h - b[1]), text, font=font, fill=CRIMSON)
    return img


def gesa_mark(colour, size=400):
    """The field sponsor's word mark: 'Gesa' with FIELD under it, between two short lines."""
    top = words('Gesa', colour, height=size, pad=4)
    low = words('FIELD', colour, height=int(size * 0.28), pad=4)
    w = max(top.width, low.width + 2 * int(size * 0.5))
    img = Image.new('RGBA', (w, top.height + low.height + 10), (0, 0, 0, 0))
    img.alpha_composite(top, ((w - top.width) // 2, 0))
    img.alpha_composite(low, ((w - low.width) // 2, top.height + 6))
    d = ImageDraw.Draw(img)
    y = top.height + 6 + low.height // 2
    d.line([((w - low.width) // 2 - int(size * 0.45), y), ((w - low.width) // 2 - int(size * 0.1), y)], fill=colour, width=max(2, size // 40))
    d.line([((w + low.width) // 2 + int(size * 0.1), y), ((w + low.width) // 2 + int(size * 0.45), y)], fill=colour, width=max(2, size // 40))
    return img


# ---- the field ----------------------------------------------------------------------------
yy = np.arange(FH)[:, None]
xx = np.arange(FW)[None, :]
xm = X0 + (xx + 0.5) / SX                                     # each pixel's place in metres
ym = Y1 - (yy + 0.5) / SY
inside = (xm > END_W) & (xm < END_E) & (ym > SIDE_S) & (ym < SIDE_N)
stripe = (np.floor((xm - GOAL_W) / (5 * YD)).astype(int) % 2 == 0)
base = np.array([66, 138, 52], np.float32)
dark = np.array([56, 122, 45], np.float32)
outside = np.array([58, 124, 46], np.float32)
rgb = np.where((inside & stripe)[..., None], base, np.where(inside[..., None], dark, outside))
rgb = np.broadcast_to(rgb, (FH, FW, 3)).copy()
# Painterly turf: broad patches of light and shade, and fine strokes along the field.
patch = noise(FH, FW, 120 * SS, 3)
strokes = np.asarray(Image.fromarray((noise(FH, FW // 8, 3 * SS, 4) * 40 + 128).clip(0, 255).astype(np.uint8)).resize((FW, FH), Image.BICUBIC), np.float32) / 128 - 1
rgb *= (1 + 0.05 * patch + 0.035 * strokes)[..., None]
field = Image.fromarray(rgb.clip(0, 255).astype(np.uint8)).convert('RGBA')
d = ImageDraw.Draw(field)

# Grey team-area bands outside the white border along both sidelines, and the white border itself.
rect(d, END_W - BORDER, SIDE_S - BORDER - 2.3, END_E + BORDER, SIDE_S - BORDER, GREY_BAND)
rect(d, END_W - BORDER, SIDE_N + BORDER, END_E + BORDER, SIDE_N + BORDER + 2.3, GREY_BAND)
rect(d, END_W - BORDER, SIDE_S - BORDER, END_E + BORDER, SIDE_S, WHITE)
rect(d, END_W - BORDER, SIDE_N, END_E + BORDER, SIDE_N + BORDER, WHITE)
rect(d, END_W - BORDER, SIDE_S, END_W, SIDE_N, WHITE)
rect(d, END_E, SIDE_S, END_E + BORDER, SIDE_N, WHITE)

# The crimson end zones.
rect(d, END_W, SIDE_S, GOAL_W, SIDE_N, CRIMSON)
rect(d, GOAL_E, SIDE_S, END_E, SIDE_N, CRIMSON)

# Yard lines every five yards (a little wider than real, so they read from the air), goal lines,
# the short marks every yard along the sidelines and the hash marks.
LINE = 0.16
for k in range(21):
    x = GOAL_W + k * 5 * YD
    rect(d, x - LINE / 2, SIDE_S, x + LINE / 2, SIDE_N, WHITE)
for k in range(1, 100):
    if k % 5 == 0:
        continue
    x = GOAL_W + k * YD
    for y0 in (SIDE_S + 0.1, SIDE_N - 0.7, SIDE_S + 18.3, SIDE_N - 18.9):
        rect(d, x - LINE / 2, y0, x + LINE / 2, y0 + 0.6, WHITE)
# The two-point marks in front of each goal.
for x in (GOAL_W + 3 * YD, GOAL_E - 3 * YD):
    rect(d, x - LINE / 2, MID_Y - 0.5, x + LINE / 2, MID_Y + 0.5, WHITE)

# Yard numbers: 6 ft tall, their tops 9 yards in from each sideline, read from that sideline, with
# a small arrow pointing at the nearer goal.
for k in range(1, 10):
    x = GOAL_W + k * 10 * YD
    n = 10 * k if k <= 5 else 100 - 10 * k
    for south in (True, False):
        y = SIDE_S + 7.3 if south else SIDE_N - 7.3
        for j, digit in enumerate(str(n)):
            img = words(digit, WHITE, height=220, squeeze=0.78, pad=6)
            dx = (-0.78 if j == 0 else 0.78) if south else (0.78 if j == 0 else -0.78)
            stamp(field, img, (x + dx, y), (1.25, 1.83), 0 if south else 180)
        if n != 50:
            toward_west = k < 5
            ax = x + (-2.1 if toward_west else 2.1)
            ay = y + (0.55 if south else -0.55)
            s = 0.45 if toward_west else -0.45
            pts = [px(ax - s, ay), px(ax + s, ay + 0.4), px(ax + s, ay - 0.4)]
            d.polygon(pts, fill=WHITE)

# End zone words, their tops toward the end lines.
for text, x, angle, height in (('WASHINGTON STATE', (END_W + GOAL_W) / 2, 90, 5.4), ('COUGARS', (GOAL_E + END_E) / 2, -90, 6.4)):
    img = words(text, WHITE, height=300, squeeze=0.92)
    length = min(img.width / img.height * height, 2 * HALF_WIDE - 4.0)
    stamp(field, img, (x, MID_Y), (length, height), angle)

# The cougar head at midfield, and the sponsor and conference marks on the 25-yard lines.
head = cougar_head(CRIMSON, WHITE, 900)
stamp(field, head, (MID_X, MID_Y), (13.5, 13.5 * head.height / head.width), 0)
for x, y, mark in ((MID_X + 25 * YD, SIDE_S + 13.0, 'pac'), (MID_X - 25 * YD, SIDE_N - 13.0, 'pac'),
                   (MID_X + 25 * YD, SIDE_N - 13.0, 'gesa'), (MID_X - 25 * YD, SIDE_S + 13.0, 'gesa')):
    if mark == 'pac':
        stamp(field, shield(300), (x, y), (3.4, 3.9), 0)
    else:
        g = gesa_mark(WHITE, 300)
        stamp(field, g, (x, y), (5.0, 5.0 * g.height / g.width), 0)

field = field.convert('RGB').resize((2 * W, FIELD_ROWS), Image.LANCZOS)

# ---- the boards strip ---------------------------------------------------------------------
STRIP = H - 2 * FIELD_ROWS
board = Image.new('RGB', (W * SS, STRIP * SS), (30, 30, 34))
bd = ImageDraw.Draw(board)


def fit(img, box, keep=True):
    """Pastes `img` into box (x0, y0, x1, y1) of the strip, centred, as big as fits."""
    x0, y0, x1, y1 = [v * SS for v in box]
    w, h = x1 - x0, y1 - y0
    k = min(w / img.width, h / img.height) if keep else None
    size = (int(img.width * k), int(img.height * k)) if keep else (w, h)
    im = img.resize(size, Image.LANCZOS)
    board.paste(im, (x0 + (w - size[0]) // 2, y0 + (h - size[1]) // 2), im)


def fill(box, colour):
    x0, y0, x1, y1 = [v * SS for v in box]
    bd.rectangle([x0, y0, x1 - 1, y1 - 1], fill=colour)


# The video board's screen (512 x 213): crimson, the cougar head and GO COUGS, in a black frame.
fill((0, 0, 512, 213), CRIMSON)
fill((0, 0, 512, 8), (14, 14, 16)); fill((0, 205, 512, 213), (14, 14, 16))
fill((0, 0, 8, 213), (14, 14, 16)); fill((504, 0, 512, 213), (14, 14, 16))
fit(cougar_head(WHITE, WHITE, 500), (24, 30, 196, 182))
fit(words('GO', WHITE, 200), (214, 30, 496, 100))
fit(words('COUGS', WHITE, 200), (214, 108, 496, 184))
# The Gesa Field banner on the board's back (256 x 107): black, the word mark and a crimson helmet.
fill((512, 0, 768, 107), (18, 18, 20))
fit(gesa_mark(WHITE, 300), (520, 14, 676, 92))
x0, y0 = 680 * SS, 40 * SS
bd.ellipse([x0, y0, x0 + 76 * SS, y0 + 58 * SS], fill=CRIMSON)
bd.ellipse([x0 + 12 * SS, y0 + 7 * SS, x0 + 48 * SS, y0 + 28 * SS], fill=RED)
for k in range(3):
    bd.line([(x0 + 48 * SS, y0 + (32 + 7 * k) * SS), (x0 + 78 * SS, y0 + (29 + 7 * k) * SS)], fill=(205, 205, 210), width=3 * SS)
fit(cougar_head(WHITE, WHITE, 200), (690, 46, 726, 78))
# The cougar head on the east tower's grey panels (128 x 128).
fill((768, 0, 896, 128), (112, 117, 122))   # the tower's own grey metal panels
for k in range(1, 4):
    fill((768, 32 * k, 896, 32 * k + 1), (98, 103, 108))
fit(cougar_head(WHITE, WHITE, 400), (776, 16, 888, 112))
# Three flags (128 x 42 each): the United States, Washington and a crimson WSU flag.
fill((896, 0, 1024, 42), (250, 248, 244))
for k in range(7):
    fill((896, k * 6, 1024, k * 6 + 3), (178, 34, 52))
fill((896, 0, 948, 22), (44, 52, 110))
for i in range(5):
    for j in range(3):
        fill((900 + i * 10, 3 + j * 7, 903 + i * 10, 6 + j * 7), (250, 248, 244))
fill((896, 43, 1024, 85), (30, 104, 72))
bd.ellipse([942 * SS, 48 * SS, 978 * SS, 80 * SS], fill=(226, 200, 92))
bd.ellipse([948 * SS, 54 * SS, 972 * SS, 74 * SS], fill=(60, 120, 80))
fill((896, 86, 1024, 128), CRIMSON)
fit(cougar_head(WHITE, WHITE, 300), (936, 89, 984, 125))
# Ribbon board under the screen (512 x 43): crimson LED with the school's name.
fill((0, 213, 512, 256), CRIMSON)
fit(words('WASHINGTON STATE COUGARS', WHITE, 160), (10, 218, 502, 252))
# Four long strips (512 x 32), each repeated along a long board:
fill((512, 128, 1024, 160), CRIMSON)                                                # B: north ribbon
fit(words('GO COUGS  \u2022  WSU', WHITE, 160), (540, 132, 996, 156))
fill((512, 160, 1024, 192), (96, 100, 106))                                        # C: facade letters
fit(words('WASHINGTON STATE', (250, 250, 248), 160), (530, 165, 1006, 188))
fill((512, 192, 1024, 224), RED)                                                    # D: concourse banners
fit(words('GESA FIELD  •  MARTIN STADIUM', WHITE, 160), (524, 196, 1012, 220))
fill((512, 224, 1024, 256), (20, 20, 22))                                           # E: sign over the board
fit(words('MARTIN STADIUM', WHITE, 160), (600, 228, 936, 252))
board = board.resize((W, STRIP), Image.LANCZOS)

# ---- put it together ----------------------------------------------------------------------
out = Image.new('RGB', (W, H))
out.paste(field.crop((0, 0, W, FIELD_ROWS)), (0, 0))
out.paste(field.crop((W, 0, 2 * W, FIELD_ROWS)), (0, FIELD_ROWS))
out.paste(board, (0, 2 * FIELD_ROWS))
out.save(OUT)
print('saved', OUT, out.size)
