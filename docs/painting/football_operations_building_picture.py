# Paints the Football Operations Building's own picture (decision 0085): the white Cougar head on
# the brick of its north-east tower, on the side facing Martin Stadium's field. Chris asked for the
# logo (as on Martin Stadium and Beasley Coliseum, decisions 0081 and 0082).
#
#   the picture is 1024 x 128; the tower's patch is the square at its left (pixels 0..127), the
#   rest is plain brick and unused. The landmarks' shared atlas is nearly full, so the picture is
#   kept to this one low strip.
#
# The patch is drawn as brick in the colour the shared sheet's brick has on the map, courses and
# mortar included, so that it sits in the wall, with the Cougar head in white over it.
#
# Colours and the Cougar head follow WSU's brand guide (brand.wsu.edu): the Cougar head as WSU draws
# it (never redrawn, stretched or repeated), in one flat colour.
#
# Plain Python with numpy, Pillow and cairosvg (pip install cairosvg). It needs one file that is not
# kept in this repository:
#   the Cougar head:  https://wpcdn.web.wsu.edu/wp-ucomm/uploads/sites/2793/2021/09/icon.svg
# usage: python football_operations_building_picture.py <icon.svg> <out.png>
import sys, io
import numpy as np
import cairosvg
from PIL import Image, ImageDraw

COUGAR_SVG, OUT = sys.argv[1:3]
W, H = 1024, 128
SS = 4                                 # drawn four times as big, then shrunk, for soft edges
BRICK = (118, 57, 52)                  # the shared sheet's brick as it ends up on the map, lit and shaded
MORTAR = (103, 54, 49)
WHITE = (238, 238, 232)
PATCH_M = 9.0                          # the patch is 9 m square on the tower


def cougar_head(colour, size):
    """WSU's official Cougar head (from brand.wsu.edu), `size` pixels wide, in one flat colour."""
    png = cairosvg.svg2png(url=COUGAR_SVG, output_width=size)
    mark = Image.open(io.BytesIO(png)).convert('RGBA').getchannel('A')
    img = Image.new('RGBA', mark.size, (0, 0, 0, 0))
    img.paste(Image.new('RGBA', mark.size, (*colour, 255)), (0, 0), mark)
    return img


# Brick courses: about 0.2 m a course and 0.4 m a brick, every other course offset by half a brick,
# with a little seeded variety from brick to brick.
rng = np.random.default_rng(85)
big = Image.new('RGB', (W * SS, H * SS), BRICK)
d = ImageDraw.Draw(big)
px_m = H * SS / PATCH_M                # pixels per metre
course, brick = 0.2 * px_m, 0.4 * px_m
for row in range(int(H * SS / course) + 1):
    y0 = row * course
    off = (row % 2) * brick / 2
    for k in range(-1, int(W * SS / brick) + 2):
        x0 = k * brick + off
        t = rng.normal(0, 6)
        c = tuple(int(min(max(v + t, 0), 255)) for v in BRICK)
        d.rectangle([x0, y0, x0 + brick, y0 + course], fill=c)
    d.line([(0, y0), (W * SS, y0)], fill=MORTAR, width=max(1, int(0.02 * px_m)))
    for k in range(-1, int(W * SS / brick) + 2):
        x0 = k * brick + off
        d.line([(x0, y0), (x0, y0 + course)], fill=MORTAR, width=max(1, int(0.02 * px_m)))

# The Cougar head, 8 m wide, in the middle of the patch.
head = cougar_head(WHITE, int(8.0 * px_m))
big = big.convert('RGBA')
big.alpha_composite(head, (int((H * SS - head.width) / 2), int((H * SS - head.height) / 2)))

out = big.convert('RGB').resize((W, H), Image.LANCZOS)
out.save(OUT)
print(OUT, out.size)
