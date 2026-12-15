# Paints Beasley Coliseum's own picture (decision 0082): its flat white roof seen from above, and the
# sign by Stadium Way.
#
#   rows   0..703  the roof (X -71.4 to 53.1 m, Y -67.6 to 45.7 m), north at the top
#   rows 704..767  the sign strip: the name panel and the lit message board of the sign
#
# The roof is drawn from the 2024 aerial photo: a white membrane laid in strips, with a big crimson
# Cougar head and GO COUGS painted on it, the whole design turned so that it reads with east at the
# top. Chris allowed the logo for now (decisions 0081 and 0082).
#
# Colours and the Cougar head follow WSU's brand guide (brand.wsu.edu): crimson #A60F2D as a flat
# colour and the Cougar head as WSU draws it (never redrawn, stretched or repeated). WSU publishes no
# GO COUGS lettering, so the words are written in Kaushan Script, a free brush font close to the
# brush lettering on the real roof; the sign uses Montserrat, WSU's web font.
#
# Plain Python with numpy, Pillow and cairosvg (pip install cairosvg). It needs three files that are
# not kept in this repository:
#   the Cougar head:  https://wpcdn.web.wsu.edu/wp-ucomm/uploads/sites/2793/2021/09/icon.svg
#   Montserrat:       https://raw.githubusercontent.com/JulietaUla/Montserrat/master/fonts/ttf/Montserrat-ExtraBold.ttf
#   Kaushan Script:   https://raw.githubusercontent.com/google/fonts/main/ofl/kaushanscript/KaushanScript-Regular.ttf
# usage: python beasley_coliseum_picture.py <icon.svg> <Montserrat-ExtraBold.ttf> <KaushanScript-Regular.ttf> <out.png>
import sys, io
import numpy as np
import cairosvg
from PIL import Image, ImageDraw, ImageFont, ImageFilter

COUGAR_SVG, FONT, SCRIPT, OUT = sys.argv[1:5]
W, H, ROOF_ROWS = 1024, 768, 704
X0, X1 = -71.4, 53.1                  # the roof picture's west and east edges (Blender X)
Y0, Y1 = -67.6, 45.7                  # its south and north edges (Blender Y)
SS = 2                                # drawn twice as big, then shrunk, for soft edges
CRIMSON = (166, 15, 45)               # WSU crimson, #A60F2D
WHITE = (238, 238, 232)

RW, RH = W * SS, ROOF_ROWS * SS
SX, SY = RW / (X1 - X0), RH / (Y1 - Y0)  # pixels per metre across and up


def px(x, y):
    return ((x - X0) * SX, (Y1 - y) * SY)


def noise(h, w, scale, seed):
    """Smooth noise: blurred white noise, about `scale` pixels across."""
    r = np.random.default_rng(seed)
    small = r.standard_normal((max(2, int(h / scale)) + 2, max(2, int(w / scale)) + 2)).astype(np.float32)
    img = Image.fromarray(((small - small.min()) / (np.ptp(small) + 1e-9) * 255).astype(np.uint8))
    img = img.resize((w, h), Image.BICUBIC)
    a = np.asarray(img, dtype=np.float32) / 255 - 0.5
    return a / (a.std() + 1e-9)


def stamp(canvas, img, centre, size_m, angle):
    """Pastes a picture onto the roof at `centre`, `size_m` (width, height) metres before turning,
    turned `angle` degrees anticlockwise as seen from above."""
    w_m, h_m = size_m
    img = img.resize((max(1, int(w_m * SX)), max(1, int(h_m * SX))), Image.LANCZOS)
    img = img.rotate(angle, expand=True, resample=Image.BICUBIC)
    img = img.resize((img.width, max(1, int(img.height * SY / SX))), Image.LANCZOS)
    cx, cy = px(*centre)
    canvas.alpha_composite(img, (int(cx - img.width / 2), int(cy - img.height / 2)))


def words(text, font_file, colour, height=200, pad=10, bold=0):
    font = ImageFont.truetype(font_file, height)
    box = font.getbbox(text, stroke_width=bold)
    w, h = box[2] - box[0] + 2 * pad, box[3] - box[1] + 2 * pad
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((pad - box[0], pad - box[1]), text, font=font, fill=colour,
                                             stroke_width=bold, stroke_fill=colour)
    return img


def cougar_head(colour, size=900):
    """WSU's official Cougar head (from brand.wsu.edu), `size` pixels wide, in one flat colour."""
    png = cairosvg.svg2png(url=COUGAR_SVG, output_width=size)
    mark = Image.open(io.BytesIO(png)).convert('RGBA').getchannel('A')
    img = Image.new('RGBA', mark.size, (0, 0, 0, 0))
    img.paste(Image.new('RGBA', mark.size, (*colour, 255)), (0, 0), mark)
    return img


# ---- the roof -----------------------------------------------------------------------------
# White membrane with a soft wash, laid in strips about 3 m wide running north-south, the seams
# a touch darker; the edge flashing is part of the model.
base = np.ones((RH, RW, 3), np.float32) * np.array(WHITE, np.float32)
wash = noise(RH, RW, 90, 11)[..., None] * 3 + noise(RH, RW, 18, 12)[..., None] * 2
base = base + wash
xs = (np.arange(RW) / SX)
seam = (np.abs(((xs + 0.4) % 3.05) - 1.52) > 1.47).astype(np.float32)   # every 3.05 m, about 6 cm wide
base = base - seam[None, :, None] * 14
roof = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).convert('RGBA')

# The painted design: up is east, so it is turned 90 degrees clockwise as seen from above (-90).
# The Cougar head, about 44 m square, west of the roof vents; GO COUGS, about 52 m long and 22 m
# tall (the brush letters on the real roof are tall and heavy), east of them.
paint = Image.new('RGBA', roof.size, (0, 0, 0, 0))
stamp(paint, cougar_head(CRIMSON, 1400), (-32.0, -14.0), (44.0, 44.0 * 508 / 512), -90)
go = words('Go Cougs', SCRIPT, CRIMSON, 400, bold=10)
stamp(paint, go, (4.5, 0.0), (52.0, 22.0), -90)
# Sun and foot traffic have worn the paint: it is a touch lighter and patchy, as in the photos.
a = np.asarray(paint, np.float32)
wear = np.clip(0.9 + 0.08 * noise(RH, RW, 40, 21) + 0.04 * noise(RH, RW, 8, 22), 0.7, 1.0)
a[..., 3] *= wear
a[..., :3] = a[..., :3] * 0.88 + np.array(WHITE, np.float32) * 0.12
roof.alpha_composite(Image.fromarray(a.astype(np.uint8)))
roof = roof.convert('RGB').resize((W, ROOF_ROWS), Image.LANCZOS)

# ---- the sign strip -----------------------------------------------------------------------
STRIP = H - ROOF_ROWS
board = Image.new('RGB', (W * SS, STRIP * SS), (24, 24, 27))
bd = ImageDraw.Draw(board)


def fit(img, box):
    x0, y0, x1, y1 = [v * SS for v in box]
    w, h = x1 - x0, y1 - y0
    k = min(w / img.width, h / img.height)
    im = img.resize((int(img.width * k), int(img.height * k)), Image.LANCZOS)
    board.paste(im, (x0 + (w - im.width) // 2, y0 + (h - im.height) // 2), im)


# The name panel (448 x 64): BEASLEY COLISEUM in white on crimson.
bd.rectangle([0, 0, 448 * SS - 1, 64 * SS - 1], fill=CRIMSON)
fit(words('BEASLEY COLISEUM', FONT, WHITE, 200), (16, 10, 432, 54))
# The message board (160 x 64): amber lights on black, GO COUGS.
bd.rectangle([448 * SS, 0, 608 * SS - 1, 64 * SS - 1], fill=(14, 12, 12))
msg = words('GO COUGS', FONT, (255, 150, 40), 200)
fit(msg, (458, 14, 598, 50))
dots = Image.new('L', board.size, 255)
dd = ImageDraw.Draw(dots)
for y in range(0, 64 * SS, 4):                      # the board's lamp grid, faintly
    dd.line([(448 * SS, y), (608 * SS, y)], fill=200)
region = board.crop((448 * SS, 0, 608 * SS, 64 * SS))
board.paste(Image.composite(region, Image.new('RGB', region.size, (14, 12, 12)), dots.crop((448 * SS, 0, 608 * SS, 64 * SS)).point(lambda v: 255 if v > 220 else 170)), (448 * SS, 0))
board = board.resize((W, STRIP), Image.LANCZOS)

out = Image.new('RGB', (W, H))
out.paste(roof, (0, 0))
out.paste(board, (0, ROOF_ROWS))
out.save(OUT)
print(OUT, out.size)
