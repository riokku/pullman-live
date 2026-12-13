# The shared painted sheet (decision 0010): small seamless painted tiles that any storybook model
# can repeat over its surfaces: bricks, cut stone, plain trim, slates and so on. Every tile is a
# "brightness" picture around mid-grey: the map multiplies a surface's own colour by twice the
# tile, so mid-grey leaves the colour as it is, lighter paints it lighter and darker darker. That
# way one brick tile serves red, cream and brown brick alike.
#
# Painted with numpy from random strokes and shapes that wrap around, so every tile repeats
# without a seam. usage: python painted_sheet.py <out folder>
import sys, math
import numpy as np
from PIL import Image

# (name, tile width in metres, tile height in metres). The order is the tile's number on the
# sheet and must match SWATCHES in src/paintedSheet.ts. Only add to the end.
SWATCHES = [
    ('brick', 2.7, 2.88),
    ('stone', 3.0, 1.5),
    ('trim', 3.0, 3.0),
    ('slate', 2.4, 2.4),
    ('flat_roof', 6.0, 6.0),
    ('glass', 2.0, 2.0),
    ('iron', 2.0, 2.0),
    ('wood', 1.6, 1.6),
    ('siding', 2.4, 2.4),
    ('shingle', 2.4, 2.4),
]
SHEET = 1024          # the sheet is SHEET x SHEET pixels
GRID = 4              # GRID x GRID tiles
CELL = SHEET // GRID  # each tile's cell, gutter included
GUTTER = 16           # wrapped copy around each tile, so the map can blur it without bleeding
N = CELL - 2 * GUTTER # the tile itself

rng = np.random.default_rng(7)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float64)


def noise(scale_x, scale_y=None, seed=None):
    """Smooth noise that wraps around the tile: blurred white noise, blurred in frequency space."""
    scale_y = scale_x if scale_y is None else scale_y
    r = np.random.default_rng(seed) if seed is not None else rng
    white = r.standard_normal((N, N))
    fy = np.fft.fftfreq(N)[:, None]
    fx = np.fft.fftfreq(N)[None, :]
    blur = np.exp(-0.5 * ((fx * scale_x * 2 * math.pi) ** 2 + (fy * scale_y * 2 * math.pi) ** 2))
    out = np.real(np.fft.ifft2(np.fft.fft2(white) * blur))
    return out / (out.std() + 1e-9)


def strokes(length, width, seed=None):
    """Brush strokes: noise stretched along x."""
    return noise(length, width, seed)


def wrap(d, period):
    return (d + period / 2) % period - period / 2


def finish(value, warm=0.0):
    """Value 0..1 around 0.5 to RGB, with a little warm/cool wash."""
    wash = noise(40, 40) * 0.025 + warm
    rgb = np.stack([value * (1 + wash), value, value * (1 - wash)], -1)
    return np.clip(rgb, 0, 1)


def courses(rows, cols, stagger, gap_px, wobble, seed):
    """Running-bond blocks: per pixel, which block it is in, how far from its joints, and its tone."""
    r = np.random.default_rng(seed)
    ch = N / rows
    cw = N / cols
    wob_y = noise(30, 30, seed + 1) * wobble
    wob_x = noise(30, 30, seed + 2) * wobble
    y = (yy + wob_y) % N
    row = np.floor(y / ch).astype(int) % rows
    shift = (row * stagger * cw)
    x = (xx + wob_x - shift) % N
    col = np.floor(x / cw).astype(int) % cols
    in_y = y - row * ch                 # 0 at the block's top
    in_x = x - np.floor(x / cw) * cw
    edge = np.minimum(np.minimum(in_y, ch - in_y), np.minimum(in_x, cw - in_x))
    tones = r.normal(0, 1, (rows, cols))
    tone = tones[row, col]
    return in_y / ch, edge, tone, gap_px


def brick():
    top, edge, tone, gap = courses(8, 3, 0.5, 2.2, 0.7, 11)
    v = 0.5 + tone * 0.06
    v += strokes(14, 1.6) * 0.03 + noise(3) * 0.012
    v += np.where(top < 0.16, 0.05, 0) - np.where(top > 0.82, 0.05, 0)  # lit top edge, shaded bottom
    mortar = np.clip((gap - edge) / 1.2, 0, 1)
    v = v * (1 - mortar) + (0.78 + noise(4) * 0.03) * mortar
    return finish(v, warm=0.02)


def stone():
    top, edge, tone, gap = courses(3, 3, 0.5, 1.8, 0.6, 21)
    v = 0.52 + tone * 0.035 + noise(10) * 0.025 + noise(2.5) * 0.012 + strokes(16, 3) * 0.02
    v += np.where(top < 0.12, 0.04, 0) - np.where(top > 0.85, 0.05, 0)
    joint = np.clip((gap - edge) / 1.2, 0, 1)
    v = v * (1 - joint) + 0.38 * joint
    return finish(v, warm=0.01)


def trim():
    v = 0.5 + strokes(30, 2.5) * 0.03 + noise(24) * 0.02 + noise(3) * 0.008
    return finish(v)


def slate():
    top, edge, tone, gap = courses(6, 8, 0.5, 1.6, 0.5, 31)
    v = 0.5 + tone * 0.05 + strokes(6, 1.2) * 0.02 + noise(3) * 0.012
    v += (0.5 - top) * 0.10   # each slate lighter at its top, in the shadow of the next row at its foot
    joint = np.clip((gap - edge) / 1.2, 0, 1)
    v = v * (1 - joint) + 0.36 * joint
    return finish(v, warm=-0.01)


def flat_roof():
    sheet = np.abs(wrap(xx, N / 4)) < 1.2
    v = 0.5 + noise(30) * 0.04 + noise(8) * 0.02 + strokes(20, 3) * 0.015
    v = np.where(sheet, v + 0.06, v)
    return finish(v)


def glass():
    d = (xx + yy) % (N / 2)
    shine = np.exp(-((d - N * 0.12) / (N * 0.035)) ** 2) * 0.22 + np.exp(-((d - N * 0.2) / (N * 0.012)) ** 2) * 0.14
    v = 0.48 + shine + noise(12) * 0.02 + strokes(10, 1.5) * 0.01
    return finish(v, warm=-0.02)


def iron():
    v = 0.5 + noise(2, 24) * 0.03 + noise(20) * 0.03
    return finish(v, warm=-0.01)


def wood():
    plank = (xx % (N / 8))
    gap = np.clip(1.6 - np.minimum(plank, N / 8 - plank), 0, 1)
    tone = np.random.default_rng(41).normal(0, 1, 8)[(xx // (N / 8)).astype(int) % 8]
    v = 0.5 + tone * 0.04 + noise(1.2, 26) * 0.05 + noise(1.5, 6) * 0.015
    v = v * (1 - gap) + 0.3 * gap
    return finish(v, warm=0.02)


def siding():
    # Lap siding: twelve boards a tile, each overlapping the one below, so its foot catches the
    # light and throws a thin shadow on the next board down.
    boards = 12
    bh = N / boards
    wob = noise(40, 40, 51) * 0.6
    y = (yy + wob) % N
    row = np.floor(y / bh).astype(int) % boards
    in_y = (y - row * bh) / bh            # 0 at the board's top, 1 at its foot
    tone = np.random.default_rng(52).normal(0, 1, boards)[row]
    v = 0.5 + tone * 0.025 + strokes(30, 0.8, 53) * 0.03 + noise(3, 3, 54) * 0.01
    v += (in_y - 0.5) * 0.08               # each board lighter towards its lapped foot
    shadow = np.clip(1 - in_y / 0.12, 0, 1)  # the thin shadow under the board above
    v = v * (1 - 0.35 * shadow)
    return finish(v, warm=0.015)


def shingle():
    # Asphalt shingles: small staggered tabs, gritty, each row shaded at its foot by the next.
    top, edge, tone, gap = courses(14, 7, 0.5, 1.2, 0.4, 61)
    v = 0.5 + tone * 0.045 + noise(1.0, 1.0, 62) * 0.03 + strokes(8, 1.0, 63) * 0.015
    v += (0.5 - top) * 0.12
    joint = np.clip((gap - edge) / 1.0, 0, 1)
    v = v * (1 - joint) + 0.34 * joint
    return finish(v, warm=-0.005)


PAINTERS = {'brick': brick, 'stone': stone, 'trim': trim, 'slate': slate, 'flat_roof': flat_roof,
            'glass': glass, 'iron': iron, 'wood': wood, 'siding': siding, 'shingle': shingle}


def main(out):
    sheet = np.full((SHEET, SHEET, 3), 0.5)
    for i, (name, _, _) in enumerate(SWATCHES):
        tile = PAINTERS[name]()
        Image.fromarray((tile * 255 + 0.5).astype(np.uint8)).save(f'{out}/tile_{name}.png')
        padded = np.pad(tile, ((GUTTER, GUTTER), (GUTTER, GUTTER), (0, 0)), mode='wrap')
        r, c = divmod(i, GRID)
        sheet[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL] = padded
    img = Image.fromarray((sheet * 255 + 0.5).astype(np.uint8))
    img.save(f'{out}/painted_sheet.png')
    img.save(f'{out}/painted_sheet.jpg', quality=90)


if __name__ == '__main__':
    main(sys.argv[1])
