# Parts for buildings with sloping roofs whose shape was measured on the map (decision 0250), on top of sel_kit.py:
# spots given in map metres and survey heights, walls whose tops follow a slope, roof slabs with eaves and seams.
# Not run on its own.
from sel_kit import *

SPOT = [0.0, 0.0, 0.0]


def place(cx, cz, seat):
    """The model's origin on the map, and the survey height (metres above 696 m) of its Z = 0."""
    SPOT[:] = [cx, cz, seat]


def at(x, z):
    """A spot on the map, in the model's metres."""
    return Vector((x - SPOT[0], SPOT[1] - z))


def up(h):
    """A survey height, in the model's metres."""
    return h - SPOT[2]


def turned(x, z, degrees):
    """A frame of its own turned about a spot on the map: gives a function from (east, south) in it to the model's metres."""
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    return lambda e, d: at(x + e * c - d * s, z + e * s + d * c)


def loop(points):
    """The sides of an outline, anticlockwise seen from above."""
    pts = [Vector(p) for p in points]
    return [Side(p, q) for p, q in zip(pts, pts[1:] + pts[:1])]


def anticlockwise(points):
    pts = [tuple(p) for p in points]
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
    return pts if area > 0 else pts[::-1]


def slope_wall(sd, bands, h, holes=(), foot=None, step=12.0, over=0.0):
    """A wall in level bands, [(up to, material), ...], the last of them carried on up to a sloping top:
    `h` gives the height of the top at (x, y), and the wall ends `over` metres under it."""
    z, k = ZB if foot is None else foot, len(bands)
    tops = [h(*sd.at(s)) - over for s in (0, sd.L)]
    low = min(tops)
    for i, (top, mat) in enumerate(bands):
        t = low if i == k - 1 else min(top, low)
        if t > z + 1e-4:
            holed(sd, z, t, holes, mat, step=step, lifts=False)
            z = t
    last = bands[-1][1]
    if max(tops) - low > 0.01:
        n = max(1, round(sd.L / step))
        for i in range(n):
            a, b = sd.L * i / n, sd.L * (i + 1) / n
            za, zb = tops[0] + (tops[1] - tops[0]) * i / n, tops[0] + (tops[1] - tops[0]) * (i + 1) / n
            pts = [(*sd.at(a), low), (*sd.at(b), low)]
            if zb > low + 1e-3: pts.append((*sd.at(b), zb))
            if za > low + 1e-3: pts.append((*sd.at(a), za))
            poly(pts, last)


def roof(points, h, t=0.45, mat='roof', edge='fascia', under='under', seam=None, line='seam', lit='fascia2'):
    """A sloping roof slab over an outline of the model's points: `h` gives its top at (x, y). `seam` is the way its
    standing seams run (x, y) and how far apart they are."""
    ring = anticlockwise(points)
    spread(ring, h, mat)
    first = len(FACES)
    spread(ring, lambda x, y: h(x, y) - t, under)
    for f in FACES[first:]: f[0].reverse()
    for p, q in zip(ring, ring[1:] + ring[:1]):
        a, b = h(*p), h(*q)
        quad((*p, a - t), (*q, b - t), (*q, b - t * 0.45), (*p, a - t * 0.45), edge)
        quad((*p, a - t * 0.45), (*q, b - t * 0.45), (*q, b), (*p, a), lit)
    if seam:
        seams(ring, h, *seam, line)


def seams(ring, h, way, every, mat, w=0.05, lift=0.035):
    """The raised seams of a metal roof."""
    d = Vector(way).normalized()
    n = Vector((-d.y, d.x))
    off = [Vector(p).dot(n) for p in ring]
    k0, k1 = math.ceil(min(off) / every), math.floor(max(off) / every)
    for k in range(k0, k1 + 1):
        c = k * every
        cuts = []
        for p, q in zip(ring, ring[1:] + ring[:1]):
            p, q = Vector(p), Vector(q)
            a, b = p.dot(n) - c, q.dot(n) - c
            if (a < 0) != (b < 0):
                cuts.append((p + (q - p) * a / (a - b)).dot(d))
        cuts.sort()
        for a, b in zip(cuts[::2], cuts[1::2]):
            if b - a < 0.4: continue
            e = [d * s + n * (c + o) for s, o in ((a, w / 2), (a, -w / 2), (b, -w / 2), (b, w / 2))]
            poly([(v.x, v.y, h(v.x, v.y) + lift) for v in e], mat)


def pane(sd, s0, s1, z0, z1, ups=(0.4, 0.6), rows=(0.33, 0.67), wall_mat='wall', glass='glass', frame='frame', depth=0.16, bar=0.08):
    """A window whose upright bars stand at `ups` and level ones at `rows` (0 to 1 across and up it)."""
    opening(sd, s0, s1, z0, z1, depth, wall_mat)
    face(sd, s0, s1, z0, z1, glass, -depth)
    for u in (0, *ups, 1):
        s = min(max(s0 + (s1 - s0) * u, s0 + bar / 2), s1 - bar / 2)
        face(sd, s - bar / 2, s + bar / 2, z0, z1, frame, -depth + 0.03)
    for r in (0, *rows, 1):
        z = min(max(z0 + (z1 - z0) * r, z0 + bar / 2), z1 - bar / 2)
        face(sd, s0, s1, z - bar / 2, z + bar / 2, frame, -depth + 0.035)


def louvre(sd, s0, s1, z0, z1, mat='line', out=0.03):
    """A dark grille with its slats' edges."""
    face(sd, s0, s1, z0, z1, mat, out)
    n = max(2, round((z1 - z0) / 0.35))
    for k in range(1, n):
        z = z0 + (z1 - z0) * k / n
        face(sd, s0 + 0.05, s1 - 0.05, z - 0.03, z + 0.03, 'kit', out + 0.012)


def seen(sd, s, out=0.6):
    """The ground just outside a wall."""
    return ground(*sd.at(s, out))
