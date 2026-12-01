# =====================================================================
# 🎨 スキンの画像を作る（2026-11-30）: py tools/gen_skins.py
#   木目・氷・漆と金・宝石・金属・星空・月・牌の裏の模様・リズムの背景・ブロックの盤の模様を、
#   ノイズと図形で描いて client/skins/ に保存する（乱数の種が決まっているので、何度作っても同じ絵）
#   使うところ: styles.css（駒・石）・mahjong.js（牌の裏）・rhythm.js（背景）・block.js（盤の模様）
# =====================================================================
import os, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'skins')
os.makedirs(OUT, exist_ok=True)


def rng(seed):
    return np.random.default_rng(seed)


def noise(w, h, scale, seed):
    """なめらかなノイズ（0〜1）: 小さい乱数の絵を大きくのばす"""
    r = rng(seed)
    gw, gh = max(2, int(w / scale) + 2), max(2, int(h / scale) + 2)
    small = Image.fromarray((r.random((gh, gw)) * 255).astype(np.uint8))
    big = small.resize((int(gw * scale), int(gh * scale)), Image.BICUBIC)
    return np.asarray(big, dtype=np.float32)[:h, :w] / 255.0


def fbm(w, h, scale, seed, oct=4):
    v, a, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    for i in range(oct):
        v += noise(w, h, max(1.0, scale / (2 ** i)), seed + i * 101) * a
        tot += a
        a *= 0.5
    return v / tot


def cmap(t, stops):
    """t（0〜1）を色に。stops = [(位置, (r,g,b)), ...]"""
    t = np.clip(t, 0, 1)
    out = np.zeros(t.shape + (3,), np.float32)
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        m = (t >= p0) & (t <= p1)
        k = ((t - p0) / max(1e-6, p1 - p0))[m][:, None]
        out[m] = np.array(c0) * (1 - k) + np.array(c1) * k
    return out


def save(arr, name, q=None):
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)) if isinstance(arr, np.ndarray) else arr
    p = os.path.join(OUT, name)
    if name.endswith('.jpg'):
        img.convert('RGB').save(p, quality=q or 82, optimize=True, progressive=True)
    else:
        img.save(p, optimize=True)
    print(name, os.path.getsize(p) // 1024, 'KB')


def hexc(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


# ---------------- 木目 ----------------
def wood_straight(w, h, seed, c_light, c_dark, freq=18, warp=2.2, amp=0.3):
    """柾目（まっすぐな木目）"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    n = fbm(w, h, 40, seed)
    fine = noise(w, h, 2, seed + 7)
    g = np.sin((x / w * freq + n * warp) * math.pi * 2)
    t = 0.55 + amp * g + 0.15 * (fine - 0.5)
    t = t ** 1.3
    return cmap(t, [(0, hexc(c_dark)), (0.6, hexc(c_light)), (1, tuple(min(255, c + 18) for c in hexc(c_light)))])


def wood_rings(w, h, seed, c_light, c_dark, rings=9, cx=0.45, cy=0.42):
    """木口（年輪）"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    n = fbm(w, h, 24, seed)
    r = np.hypot(x / w - cx, y / h - cy) * rings * 2 + n * 1.4
    g = (np.sin(r * math.pi * 2) + 1) / 2
    t = 0.35 + 0.55 * g ** 2.5 + 0.1 * noise(w, h, 1.5, seed + 3)
    return cmap(t, [(0, hexc(c_dark)), (1, hexc(c_light))])


# ---------------- 金属（へアライン）・宝石・氷 ----------------
def brushed(w, h, seed, c0, c1, c2, radial=False):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    r = rng(seed)
    if radial:
        ang = np.arctan2(y - h / 2, x - w / 2)
        rad = np.hypot(x - w / 2, y - h / 2)
        lines = r.random(720)
        s = lines[((rad * 5).astype(int)) % 720]
        sheen = (np.cos(ang * 2 + 0.6) + 1) / 2
    else:
        lines = r.random(h * 3)
        s = lines[(y.astype(int) * 3 + (noise(w, h, 30, seed) * 3).astype(int)) % (h * 3)]
        sheen = (np.sin(x / w * math.pi * 1.2 + 0.3) + 1) / 2
    t = 0.25 + 0.5 * sheen + 0.25 * s
    return cmap(t, [(0, hexc(c0)), (0.55, hexc(c1)), (1, hexc(c2))])


def voronoi(w, h, n, seed):
    r = rng(seed)
    pts = r.random((n, 2)) * [w, h]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.stack([np.hypot(x - px, y - py) for px, py in pts])
    srt = np.sort(d, axis=0)
    idx = np.argmin(d, axis=0)
    return srt[0], srt[1], idx, r.random(n)


def frost(w, h, seed):
    d1, d2, idx, val = voronoi(w, h, 26, seed)
    edge = np.exp(-(d2 - d1) * 0.55)
    base = fbm(w, h, 30, seed + 1)
    t = 0.45 + 0.25 * base + 0.35 * edge + 0.1 * val[idx]
    return cmap(t, [(0, (150, 200, 235)), (0.55, (214, 240, 255)), (1, (255, 255, 255))])


def gem(w, h, seed, c0, c1, c2):
    d1, d2, idx, val = voronoi(w, h, 18, seed)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    center = 1 - np.clip(np.hypot(x / w - 0.38, y / h - 0.32) * 1.6, 0, 1)
    t = 0.2 + 0.45 * val[idx] + 0.35 * center
    out = cmap(t, [(0, hexc(c0)), (0.55, hexc(c1)), (1, hexc(c2))])
    edge = np.exp(-(d2 - d1) * 0.9)[..., None]
    return out * (1 - edge * 0.35) + np.array([255, 255, 255]) * edge * 0.25


def lacquer(w, h, seed):
    """漆（黒）と金粉"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    n = fbm(w, h, 50, seed)
    sheen = np.exp(-((x / w - 0.3) ** 2 + (y / h - 0.25) ** 2) * 9)
    t = 0.15 + 0.25 * n + 0.45 * sheen
    out = cmap(t, [(0, (14, 6, 6)), (0.5, (52, 22, 20)), (1, (110, 60, 50))])
    r = rng(seed + 5)
    dens = noise(w, h, 18, seed + 9) ** 3 * 0.6
    spk = r.random((h, w)) < dens * 0.25
    out[spk] = out[spk] * 0.2 + np.array([230, 190, 90]) * 0.8
    img = Image.fromarray(out.astype(np.uint8))
    dr = ImageDraw.Draw(img)
    for k in range(3):  # 金の線（蒔絵の流水）
        pts = [(i, h * (0.65 + 0.12 * k) + math.sin(i / w * math.pi * 2 + k) * h * 0.06) for i in range(0, w + 1, 2)]
        dr.line(pts, fill=(212, 175, 55), width=max(1, w // 64))
    return img


def sakura_wood(w, h, seed):
    base = wood_straight(w, h, seed, '#ffe6ef', '#f2a9c2', freq=9, warp=1.6, amp=0.13)
    img = Image.fromarray(base.astype(np.uint8)).convert('RGBA')
    lay = Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0))
    dr = ImageDraw.Draw(lay)
    r = rng(seed + 3)
    for _ in range(7):
        cx, cy, s = r.random() * w * 2, r.random() * h * 2, (0.08 + r.random() * 0.06) * w * 2
        for i in range(5):
            a = i * math.pi * 2 / 5 + r.random()
            px, py = cx + math.cos(a) * s * 0.55, cy + math.sin(a) * s * 0.55
            dr.ellipse([px - s * 0.38, py - s * 0.28, px + s * 0.38, py + s * 0.28], fill=(255, 150, 190, 70))
    lay = lay.resize((w, h), Image.LANCZOS)
    return Image.alpha_composite(img, lay).convert('RGB')


def starry(w, h, seed, moon=False):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    neb = fbm(w, h, 40, seed) ** 2
    t = 0.15 + 0.6 * neb
    out = cmap(t, [(0, (6, 8, 26)), (0.5, (40, 30, 90)), (1, (120, 70, 160))])
    r = rng(seed + 1)
    for _ in range(int(w * h / 90)):
        px, py = int(r.random() * w), int(r.random() * h)
        b = 150 + r.random() * 105
        out[py, px] = [b, b, min(255, b + 20)]
    return out


def moon(w, h, seed):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    n = fbm(w, h, 20, seed)
    t = 0.55 + 0.35 * n
    out = cmap(t, [(0, (190, 180, 140)), (1, (255, 250, 220))])
    r = rng(seed + 2)
    for _ in range(9):
        cx, cy, rad = r.random() * w, r.random() * h, (0.05 + r.random() * 0.12) * w
        d = np.hypot(x - cx, y - cy) / rad
        m = d < 1
        out[m] *= (0.82 + 0.1 * d[m])[:, None]
        rim = (d > 0.85) & (d < 1.1)
        out[rim] = np.minimum(255, out[rim] * 1.08)
    return out


def caustics(w, h, seed, c0, c1):
    a = fbm(w, h, 26, seed)
    b = fbm(w, h, 26, seed + 50)
    v = np.abs(np.sin(a * 14)) * np.abs(np.sin(b * 14))
    web = np.clip(1 - v * 3.2, 0, 1) ** 2
    t = 0.3 + 0.35 * fbm(w, h, 50, seed + 9) + 0.5 * web
    return cmap(t, [(0, hexc(c0)), (0.7, hexc(c1)), (1, (230, 255, 255))])


# ---------------- 牌の裏の模様（120×160） ----------------
def tile_back(name, base, line, pattern, seed):
    W, H, S = 120, 160, 3  # 3倍で描いて小さくする（線がなめらかに）
    img = Image.new('RGB', (W * S, H * S), hexc(base))
    dr = ImageDraw.Draw(img)
    lc, lw = hexc(line), 2 * S
    if pattern == 'asanoha':  # 麻の葉
        cell = 26 * S
        for gy in range(-1, H * S // cell + 2):
            for gx in range(-1, W * S // cell + 2):
                cx, cy = gx * cell + (cell // 2 if gy % 2 else 0), gy * cell * 0.866
                pts = [(cx + math.cos(a) * cell / 2, cy + math.sin(a) * cell / 2) for a in [i * math.pi / 3 + math.pi / 6 for i in range(6)]]
                for i in range(6):
                    dr.line([pts[i], pts[(i + 1) % 6]], fill=lc, width=lw)
                    dr.line([(cx, cy), pts[i]], fill=lc, width=lw // 2)
                    mx, my = (pts[i][0] + pts[(i + 1) % 6][0]) / 2, (pts[i][1] + pts[(i + 1) % 6][1]) / 2
                    dr.line([(cx, cy), (mx, my)], fill=lc, width=lw // 2)
    elif pattern == 'seigaiha':  # 青海波
        rr = 22 * S
        for gy in range(-1, int(H * S / (rr * 0.5)) + 3):
            for gx in range(-1, int(W * S / (rr * 2)) + 3):
                cx = gx * rr * 2 + (rr if gy % 2 else 0)
                cy = gy * rr * 0.5
                for k in range(5, 0, -1):
                    rad = rr * k / 5
                    dr.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=hexc(base) if k == 5 else None, outline=lc, width=lw)
    elif pattern == 'kikko':  # 亀甲
        cell = 30 * S
        for gy in range(-1, int(H * S / (cell * 0.866)) + 2):
            for gx in range(-1, W * S // cell + 2):
                cx, cy = gx * cell * 1.5 / 1.5 + (cell / 2 if gy % 2 else 0), gy * cell * 0.866
                for sc in (0.55, 0.38):
                    pts = [(cx + math.cos(a) * cell * sc, cy + math.sin(a) * cell * sc) for a in [i * math.pi / 3 for i in range(6)]]
                    dr.polygon(pts, outline=lc, width=lw)
    elif pattern == 'shippo':  # 七宝（金）
        rr = 20 * S
        for gy in range(-1, H * S // rr + 2):
            for gx in range(-1, W * S // rr + 2):
                cx, cy = gx * rr, gy * rr
                dr.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=lc, width=lw)
        r = rng(seed)
        for _ in range(60):
            px, py = r.random() * W * S, r.random() * H * S
            dr.ellipse([px - S, py - S, px + S, py + S], fill=(240, 210, 120))
    img = img.resize((W, H), Image.LANCZOS)
    # まん中に丸い家紋のような飾り
    g = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
    d2 = ImageDraw.Draw(g)
    cx, cy, rad = W * S / 2, H * S / 2, 24 * S
    d2.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=hexc(base) + (235,), outline=lc + (255,), width=3 * S)
    d2.ellipse([cx - rad * 0.55, cy - rad * 0.55, cx + rad * 0.55, cy + rad * 0.55], outline=lc + (255,), width=2 * S)
    g = g.resize((W, H), Image.LANCZOS)
    img = Image.alpha_composite(img.convert('RGBA'), g).convert('RGB')
    save(img, name)


# ---------------- リズムの背景（960×540） ----------------
def rh_sakura():
    W, H = 960, 540
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    t = y / H
    out = cmap(t, [(0, (26, 8, 32)), (1, (78, 26, 56))])
    glow = np.exp(-((x - 720) ** 2 + (y - 130) ** 2) / (2 * 90 ** 2))[..., None]
    out = out * (1 - glow * 0.6) + np.array([255, 230, 240]) * glow * 0.6
    img = Image.fromarray(out.astype(np.uint8)).convert('RGBA')
    dr = ImageDraw.Draw(img)
    dr.ellipse([680, 90, 760, 170], fill=(255, 246, 250, 255))
    r = rng(5)

    def branch(x0, y0, ang, ln, wd, depth):
        if depth == 0 or ln < 6:
            for _ in range(4):
                px, py, s = x0 + r.normal() * 10, y0 + r.normal() * 10, 5 + r.random() * 5
                dr.ellipse([px - s, py - s, px + s, py + s], fill=(255, 170, 205, 200))
            return
        x1, y1 = x0 + math.cos(ang) * ln, y0 + math.sin(ang) * ln
        dr.line([(x0, y0), (x1, y1)], fill=(24, 8, 18, 255), width=max(1, int(wd)))
        for sgn in (-1, 1):
            branch(x1, y1, ang + sgn * (0.25 + r.random() * 0.55) + 0.12, ln * (0.62 + r.random() * 0.2), wd * 0.66, depth - 1)
    branch(-10, 70, 0.3, 150, 16, 6)
    branch(W + 10, 30, math.pi - 0.45, 130, 14, 6)
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d2 = ImageDraw.Draw(lay)
    for _ in range(140):
        px, py, s = r.random() * W, r.random() * H, 3 + r.random() * 5
        d2.ellipse([px - s, py - s * 0.6, px + s, py + s * 0.6], fill=(255, 182, 212, int(90 + r.random() * 120)))
    lay = lay.filter(ImageFilter.GaussianBlur(0.8))
    save(Image.alpha_composite(img, lay), 'rh_sakura.jpg')


def rh_ocean():
    W, H = 960, 540
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    out = cmap(y / H, [(0, (20, 110, 160)), (0.45, (6, 50, 90)), (1, (2, 14, 30))])
    rays = np.zeros((H, W), np.float32)
    r = rng(8)
    for _ in range(9):
        cx, wd, a = r.random() * W, 20 + r.random() * 50, 0.2 + r.random() * 0.25
        sk = (x - cx - y * 0.35) / wd
        rays += np.exp(-sk ** 2) * a * np.clip(1 - y / (H * 0.9), 0, 1)
    c = caustics(W, H, 12, '#000000', '#000000')[..., 0] * 0  # （形だけ）
    web = np.clip(1 - np.abs(np.sin(fbm(W, H, 60, 3) * 18)) * np.abs(np.sin(fbm(W, H, 60, 4) * 18)) * 3, 0, 1) ** 3 * np.clip(1 - y / (H * 0.5), 0, 1)
    out = out + (rays[..., None] * np.array([140, 220, 255])) + web[..., None] * np.array([60, 120, 140])
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA')
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(lay)
    for _ in range(70):
        px, py, s = r.random() * W, r.random() * H, 2 + r.random() ** 2 * 14
        dr.ellipse([px - s, py - s, px + s, py + s], outline=(200, 245, 255, 150), width=2)
        dr.ellipse([px - s * 0.5, py - s * 0.6, px - s * 0.1, py - s * 0.2], fill=(255, 255, 255, 140))
    save(Image.alpha_composite(img, lay), 'rh_ocean.jpg')


def rh_retro():
    W, H = 480, 270  # 半分で描いて、ドットを大きくする
    img = Image.new('RGB', (W, H))
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    sky = cmap(y / (H * 0.62), [(0, (10, 4, 40)), (0.7, (70, 10, 90)), (1, (200, 40, 120))])
    hor = int(H * 0.62)
    floor = cmap((y - hor) / (H - hor), [(0, (40, 0, 60)), (1, (8, 0, 20))])
    out = np.where((y < hor)[..., None], sky, floor)
    # 太陽（しま模様）
    cx, cy, R = W / 2, hor - 4, 62
    d = np.hypot(x - cx, y - cy)
    sun = (d < R) & (y < hor)
    band = ((cy - y) % 12 < (2 + (cy - y) / R * 7)) & (y > cy - R * 0.55)
    sc = cmap((y - (cy - R)) / R, [(0, (255, 230, 90)), (1, (255, 60, 140))])
    m = sun & ~band
    out[m] = sc[m]
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(img)
    for i in range(-14, 15):  # 床の線
        dr.line([(W / 2 + i * 8, hor), (W / 2 + i * 70, H)], fill=(255, 40, 200), width=1)
    k = 1.0
    yy = hor + 2
    while yy < H:
        dr.line([(0, yy), (W, yy)], fill=(255, 40, 200), width=1)
        k *= 1.35
        yy = hor + 2 + 3 * k
    r = rng(4)
    for _ in range(120):
        px, py = int(r.random() * W), int(r.random() * hor * 0.8)
        dr.point((px, py), fill=(255, 255, 255))
    img = img.resize((960, 540), Image.NEAREST)
    save(img, 'rh_retro.jpg', 85)


def rh_flame():
    W, H = 960, 540
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    n = fbm(W, H, 70, 21, 5)
    n2 = fbm(W, H, 30, 22, 4)
    heat = (y / H) ** 2.2 * 1.25 + (n - 0.5) * 0.7 + (n2 - 0.5) * 0.35
    out = cmap(heat, [(0, (8, 2, 2)), (0.35, (40, 6, 4)), (0.6, (150, 26, 6)), (0.8, (255, 110, 20)), (1, (255, 235, 140))])
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA')
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(lay)
    r = rng(23)
    for _ in range(160):
        px, py, s = r.random() * W, r.random() * H * 0.9, 1 + r.random() * 2.5
        dr.ellipse([px - s, py - s, px + s, py + s], fill=(255, int(140 + r.random() * 100), 60, int(120 + r.random() * 130)))
    lay = lay.filter(ImageFilter.GaussianBlur(0.7))
    save(Image.alpha_composite(img, lay), 'rh_flame.jpg')


# ---------------- ブロックの盤の模様（64×64・くり返す） ----------------
def bk_tiles():
    S = 64
    # ゼリー: 水玉
    img = Image.new('RGB', (S, S), (16, 14, 32)); dr = ImageDraw.Draw(img)
    for cx, cy in [(16, 16), (48, 48)]:
        dr.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=(40, 30, 64))
    save(img, 'bk_jelly.png')
    # レトロ: 走査線
    img = Image.new('RGB', (S, S), (12, 16, 12)); dr = ImageDraw.Draw(img)
    for yy in range(0, S, 4):
        dr.line([(0, yy), (S, yy)], fill=(20, 28, 20))
    save(img, 'bk_retro.png')
    # ネオン: うすい格子
    img = Image.new('RGB', (S, S), (6, 4, 18)); dr = ImageDraw.Draw(img)
    dr.line([(0, 0), (S, 0)], fill=(40, 20, 90)); dr.line([(0, 0), (0, S)], fill=(40, 20, 90))
    dr.line([(0, S // 2), (S, S // 2)], fill=(20, 12, 50)); dr.line([(S // 2, 0), (S // 2, S)], fill=(20, 12, 50))
    save(img, 'bk_neon.png')
    # 宝石: ベルベットときらきら
    v = cmap(fbm(S, S, 16, 31) * 0.6 + 0.2, [(0, (10, 6, 20)), (1, (34, 18, 50))])
    r = rng(32)
    for _ in range(6):
        px, py = int(r.random() * S), int(r.random() * S)
        v[py, px] = [255, 240, 255]
    save(v, 'bk_gem.png')



# =====================================================================
# 2026-11-30 その2: チェスの駒の絵・ブロックのミノの絵・リズムの背景（深海・花火・オーロラ）・キングの地面と道
# =====================================================================

def rh_moon():
    """月の静寂: 藍色の夜空・にじんだ満月・少しの星・静かな湖に映る光・うすい霧（シンプルで神秘的に）"""
    W, H = 960, 540
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    hor = int(H * 0.66)
    sky = cmap(y / hor, [(0, (3, 4, 14)), (0.7, (9, 12, 34)), (1, (16, 22, 52))])
    mx, my, mr = W * 0.5, H * 0.3, 40
    d = np.hypot(x - mx, y - my)
    halo = np.exp(-np.maximum(0, d - mr) / 90.0) * 0.55 + np.exp(-np.maximum(0, d - mr) / 22.0) * 0.5
    out = sky + halo[..., None] * np.array([150, 165, 210])
    disc = np.clip((mr - d) / 1.5, 0, 1)
    tex = 0.94 + 0.06 * fbm(W, H, 18, 601)
    out = out * (1 - disc[..., None]) + (np.array([236, 240, 255]) * tex[..., None]) * disc[..., None]
    r = rng(602)
    for _ in range(70):
        px, py = int(r.random() * W), int(r.random() * hor * 0.9)
        if np.hypot(px - mx, py - my) < 140: continue
        b = 90 + r.random() * 110
        out[py, px] = np.maximum(out[py, px], [b, b, b + 15])
    # 湖: 空を上下にかえして暗く、月の光は細い線がゆらぐ
    lake = sky[hor - (H - hor):hor][::-1] * 0.45 + (halo[hor - (H - hor):hor][::-1] * 0.12)[..., None] * np.array([150, 165, 210]) * np.exp(-np.arange(H - hor)[:, None, None] / 60.0)
    yy = np.arange(H - hor, dtype=np.float32)[:, None]
    xx = np.arange(W, dtype=np.float32)[None, :]
    wob = np.sin(yy * 0.9 + noise(W, H - hor, 6, 603)[:, :] * 6) * (3 + yy * 0.08)
    streak = np.exp(-((xx - mx - wob) / (6 + yy * 0.25)) ** 2) * (0.5 + 0.5 * (noise(W, H - hor, 3, 604) > 0.45)) * np.exp(-yy / 140)
    lake = lake + streak[..., None] * np.array([150, 165, 210])
    out[hor:] = lake
    out[hor:hor + 1] = out[hor:hor + 1] * 0.6 + np.array([70, 80, 120]) * 0.4
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA')
    # うすい霧（水の上に横長に）
    mist = Image.new('RGBA', (W, H), (0, 0, 0, 0)); dm = ImageDraw.Draw(mist)
    for k in range(5):
        cy = hor - 20 + k * 14 + r.random() * 10
        dm.ellipse([W * (r.random() * 0.4 - 0.1), cy - 10, W * (0.6 + r.random() * 0.5), cy + 10], fill=(170, 180, 220, 26))
    img = Image.alpha_composite(img, mist.filter(ImageFilter.GaussianBlur(10)))
    save(img, 'rh_moon.jpg', 88)

def blur(a, r):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255.0


def save_webp(img, name, q=90):
    p = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    img.save(p, 'WEBP', quality=q, method=6)
    return os.path.getsize(p)


# ---------------- ♟ チェスの駒（自分で描いた形・100×100 の中の座標） ----------------
def piece_mask(t, S):
    """駒の形の白黒（S×S）"""
    k = S / 100.0
    im = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(im)
    P = lambda pts: [(x * k, y * k) for x, y in pts]
    E = lambda cx, cy, rx, ry: [(cx - rx) * k, (cy - ry) * k, (cx + rx) * k, (cy + ry) * k]
    # 台（どの駒も）
    d.rounded_rectangle([20 * k, 82 * k, 80 * k, 94 * k], radius=4 * k, fill=255)
    d.ellipse(E(50, 81, 26, 5), fill=255)
    if t == 'P':
        d.polygon(P([(41, 44), (59, 44), (66, 80), (34, 80)]), fill=255)
        d.ellipse(E(50, 44, 15, 5), fill=255)
        d.ellipse(E(50, 29, 12, 12), fill=255)
    elif t == 'R':
        d.polygon(P([(33, 30), (67, 30), (70, 80), (30, 80)]), fill=255)
        d.ellipse(E(50, 31, 22, 4), fill=255)
        d.rectangle([27 * k, 13 * k, 73 * k, 30 * k], fill=255)
        for x0 in (36, 56):
            d.rectangle([x0 * k, 13 * k, (x0 + 8) * k, 21 * k], fill=0)
    elif t == 'B':
        d.polygon(P([(41, 50), (59, 50), (66, 80), (34, 80)]), fill=255)
        d.ellipse(E(50, 50, 16, 5), fill=255)
        d.ellipse(E(50, 34, 14, 19), fill=255)
        d.ellipse(E(50, 12, 5, 5), fill=255)
        d.polygon(P([(52, 22), (58, 26), (47, 40), (43, 37)]), fill=0)  # みぞ
    elif t == 'N':
        d.polygon(P([(31, 80), (33, 62), (40, 50), (33, 46), (25, 50), (19, 45), (22, 34), (36, 20), (44, 11), (49, 17), (60, 17), (71, 30), (75, 48), (71, 80)]), fill=255)
        d.ellipse(E(45, 28, 2.6, 2.6), fill=0)  # 目
        d.polygon(P([(44, 11), (47, 4), (51, 15)]), fill=255)  # 耳
    elif t == 'Q':
        d.polygon(P([(40, 42), (60, 42), (68, 80), (32, 80)]), fill=255)
        d.ellipse(E(50, 42, 17, 5), fill=255)
        d.polygon(P([(30, 40), (26, 16), (38, 30), (44, 12), (50, 28), (56, 12), (62, 30), (74, 16), (70, 40)]), fill=255)
        for cx, cy in [(26, 15), (44, 11), (56, 11), (74, 15), (50, 7)]:
            d.ellipse(E(cx, cy, 4, 4), fill=255)
    elif t == 'K':
        d.polygon(P([(40, 44), (60, 44), (68, 80), (32, 80)]), fill=255)
        d.ellipse(E(50, 44, 17, 5), fill=255)
        d.ellipse(E(50, 32, 18, 12), fill=255)
        d.rectangle([47 * k, 4 * k, 53 * k, 22 * k], fill=255)
        d.rectangle([41 * k, 9 * k, 59 * k, 15 * k], fill=255)
    return np.asarray(im, np.float32) / 255.0


def shade_piece(mask, tex, S, outline, glass=False, gemfx=False, seed=0):
    """形（mask）に模様（tex: S×S×3）をぬって、光と影・ふちを付ける"""
    h = blur(mask, S * 0.035)
    gy, gx = np.gradient(h)
    nz = np.full_like(h, 0.012)
    n = np.stack([-gx, -gy, nz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = np.array([-0.55, -0.65, 0.52]); L /= np.linalg.norm(L)
    lam = np.clip((n * L).sum(-1), 0, 1)
    spec = np.clip((n * np.array([-0.3, -0.5, 0.81])).sum(-1), 0, 1) ** 18
    # 上から下へ少し暗く（丸みのある体）
    yy = np.linspace(0, 1, S)[:, None] * np.ones((1, S))
    xx = np.linspace(0, 1, S)[None, :] * np.ones((S, 1))
    body = 0.75 + 0.35 * np.clip(1 - np.abs(xx - 0.42) * 2.2, 0, 1) - 0.12 * yy
    col = tex * (0.35 + 0.75 * lam[..., None]) * body[..., None] + spec[..., None] * (255 if not glass else 300)
    if gemfx:  # 宝石: 面ごとの明るさ
        d1, d2, idx, val = voronoi(S, S, 30, seed)
        col = col * (0.7 + 0.6 * val[idx][..., None]) + np.exp(-(d2 - d1) * 0.25)[..., None] * 70
    edge = np.clip(mask - blur(mask, S * 0.012) * 0.0 - np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(max(3, (S // 64) | 1))), np.float32) / 255.0, 0, 1)
    oc = np.array(hexc(outline), np.float32)
    col = col * (1 - edge[..., None]) + oc * edge[..., None]
    alpha = mask * (0.78 if glass else 1.0)
    if glass:
        alpha = np.clip(alpha + edge * 0.3 + spec * 0.4 + (1 - lam) * 0.15 * mask, 0, 1)
    rgba = np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')


def marble(S, seed, c0, c1, vein):
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    n = fbm(S, S, S / 4, seed, 5)
    v = np.abs(np.sin((x / S * 3 + y / S * 2 + n * 4) * math.pi))
    t = 0.3 + 0.5 * fbm(S, S, S / 3, seed + 2)
    out = cmap(t, [(0, hexc(c0)), (1, hexc(c1))])
    vm = np.clip(1 - v * 6, 0, 1) ** 2
    return out * (1 - vm[..., None] * 0.8) + np.array(hexc(vein)) * vm[..., None] * 0.8


def chess_pieces():
    S, OUTS = 256, 128
    skins = {
        'wood': [(lambda s: wood_straight(S, S, 61 + s, '#f6dfb4', '#d2a468', freq=7, amp=0.12), '#6b3e1e', {}),
                 (lambda s: wood_straight(S, S, 71 + s, '#6e3f1e', '#2e1608', freq=7, amp=0.14), '#140800', {})],
        'ocean': [(lambda s: cmap(fbm(S, S, 60, 81 + s) * 0.5 + 0.35, [(0, (150, 220, 240)), (1, (235, 252, 255))]), '#3a90b8', {'glass': True}),
                  (lambda s: cmap(fbm(S, S, 60, 91 + s) * 0.5 + 0.3, [(0, (8, 30, 110)), (1, (40, 110, 220))]), '#020a40', {'glass': True})],
        'marble': [(lambda s: marble(S, 101 + s, '#e8e8ea', '#ffffff', '#9a9ca4'), '#55575e', {}),
                   (lambda s: marble(S, 111 + s, '#0c1412', '#2a3532', '#d8e0dc'), '#000000', {})],
        'purple': [(lambda s: cmap(fbm(S, S, 50, 121 + s) * 0.5 + 0.4, [(0, (200, 220, 240)), (1, (255, 255, 255))]), '#7a8aa8', {'gemfx': True}),
                   (lambda s: cmap(fbm(S, S, 50, 131 + s) * 0.5 + 0.3, [(0, (60, 10, 110)), (1, (190, 110, 255))]), '#1e0436', {'gemfx': True})]
    }
    total = 0
    for sk, sides in skins.items():
        for si, (texf, oc, opt) in enumerate(sides):
            for ti, t in enumerate('KQRBNP'):
                m = piece_mask(t, S)
                img = shade_piece(m, texf(ti), S, oc, glass=opt.get('glass', False), gemfx=opt.get('gemfx', False), seed=ti * 7 + si)
                img = img.resize((OUTS, OUTS), Image.LANCZOS)
                total += save_webp(img, f'chess/{sk}_{"wb"[si]}_{t}.webp')
    print('chess pieces', total // 1024, 'KB')


# ---------------- 🟦 ブロックのミノの絵（8マス: I O T S Z J L おじゃま） ----------------
BK_KEYS = 'IOTSZJLG'


def bk_sheet(name, cols, draw_cell, C=48):
    sheet = Image.new('RGBA', (C * 8, C), (0, 0, 0, 0))
    for i, c in enumerate(cols):
        sheet.paste(draw_cell(hexc(c), C * 4, i).resize((C, C), Image.LANCZOS), (i * C, 0))
    total = save_webp(sheet, name, 92)
    print(name, total // 1024, 'KB')


def cell_candy(c, S, i):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pad = S * 0.04; r = S * 0.28
    d.rounded_rectangle([pad, pad, S - pad, S - pad], radius=r, fill=tuple(int(v * 0.72) for v in c) + (255,))
    d.rounded_rectangle([pad, pad, S - pad, S - pad - S * 0.07], radius=r, fill=c + (255,))
    # うずまき（白いしま）
    lay = Image.new('RGBA', (S, S), (0, 0, 0, 0)); dl = ImageDraw.Draw(lay)
    for k in range(-2, 4):
        x0 = k * S * 0.3
        dl.polygon([(x0, S), (x0 + S * 0.12, S), (x0 + S * 0.12 + S, 0), (x0 + S, 0)], fill=(255, 255, 255, 70))
    mask = Image.new('L', (S, S), 0); ImageDraw.Draw(mask).rounded_rectangle([pad, pad, S - pad, S - pad - S * 0.07], radius=r, fill=255)
    im.paste(lay, (0, 0), Image.fromarray((np.asarray(mask, np.float32) * np.asarray(lay.split()[3], np.float32) / 255).astype(np.uint8)))
    d = ImageDraw.Draw(im)
    hl = Image.new('RGBA', (S, S), (0, 0, 0, 0)); dh = ImageDraw.Draw(hl)
    dh.ellipse([S * 0.18, S * 0.12, S * 0.55, S * 0.32], fill=(255, 255, 255, 170))
    dh.ellipse([S * 0.62, S * 0.62, S * 0.74, S * 0.72], fill=(255, 255, 255, 110))
    return Image.alpha_composite(im, hl)


def cell_toy(c, S, i):
    """おもちゃのブロック（上に丸いでっぱり）"""
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    dark = tuple(int(v * 0.62) for v in c); light = tuple(min(255, int(v * 1.25 + 30)) for v in c)
    d.rectangle([0, 0, S - 1, S - 1], fill=dark + (255,))
    d.rectangle([S * 0.04, S * 0.04, S * 0.96, S * 0.9], fill=c + (255,))
    d.polygon([(S * 0.04, S * 0.04), (S * 0.96, S * 0.04), (S * 0.88, S * 0.12), (S * 0.12, S * 0.12)], fill=light + (255,))
    cx, cy, r = S / 2, S * 0.47, S * 0.24
    d.ellipse([cx - r, cy - r + S * 0.035, cx + r, cy + r + S * 0.035], fill=dark + (255,))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=light + (255,))
    d.ellipse([cx - r * 0.86, cy - r * 0.8, cx + r * 0.9, cy + r * 0.92], fill=c + (255,))
    return im


def cell_neon(c, S, i):
    """ネオン管（光るふち）"""
    base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    w = int(S * 0.09)
    g.rounded_rectangle([S * 0.14, S * 0.14, S * 0.86, S * 0.86], radius=S * 0.12, outline=c + (255,), width=w * 2)
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.06))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle([S * 0.06, S * 0.06, S * 0.94, S * 0.94], radius=S * 0.14, fill=tuple(int(v * 0.16) for v in c) + (235,))
    base = Image.alpha_composite(base, glow)
    d = ImageDraw.Draw(base)
    d.rounded_rectangle([S * 0.14, S * 0.14, S * 0.86, S * 0.86], radius=S * 0.12, outline=c + (255,), width=w)
    d.rounded_rectangle([S * 0.14, S * 0.14, S * 0.86, S * 0.86], radius=S * 0.12, outline=(255, 255, 255, 200), width=max(2, w // 3))
    return base


def cell_gem(c, S, i):
    """カットした宝石"""
    c = np.array(c, np.float32)
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    o, n = S * 0.03, S * 0.26
    def col(k): return tuple(int(v) for v in np.clip(c * k, 0, 255)) + (255,)
    d.polygon([(o, o), (S - o, o), (S - n, n), (n, n)], fill=col(1.45))
    d.polygon([(o, o), (n, n), (n, S - n), (o, S - o)], fill=col(1.15))
    d.polygon([(S - o, o), (S - o, S - o), (S - n, S - n), (S - n, n)], fill=col(0.75))
    d.polygon([(o, S - o), (n, S - n), (S - n, S - n), (S - o, S - o)], fill=col(0.55))
    d.polygon([(n, n), (S - n, n), (S - n, S - n), (n, S - n)], fill=col(1.0))
    d.polygon([(n, n), (S / 2, n), (n, S / 2)], fill=col(1.3))
    d.line([(o, o), (n, n)], fill=(255, 255, 255, 120), width=max(1, S // 60))
    # きらり
    sx, sy, r = S * 0.34, S * 0.34, S * 0.12
    d.polygon([(sx, sy - r), (sx + r * 0.25, sy - r * 0.25), (sx + r, sy), (sx + r * 0.25, sy + r * 0.25), (sx, sy + r), (sx - r * 0.25, sy + r * 0.25), (sx - r, sy), (sx - r * 0.25, sy - r * 0.25)], fill=(255, 255, 255, 230))
    return im


def block_sheets():
    G = '#8a8f99'
    bk_sheet('bk_candy.webp', ['#7fd8ff', '#ffe066', '#d4a0ff', '#8ef0a6', '#ff9eb4', '#8fa8ff', '#ffbd7a', G], cell_candy)
    bk_sheet('bk_toy.webp', ['#2f9bff', '#ffd21f', '#a64dff', '#3ccf5a', '#ff3b3b', '#2f5bff', '#ff8a1f', '#9aa0a8'], cell_toy)
    bk_sheet('bk_tube.webp', ['#00f0ff', '#fff200', '#ff00ff', '#39ff14', '#ff073a', '#3d7bff', '#ff9100', '#a0a0c0'], cell_neon)
    bk_sheet('bk_gem.webp', ['#00bcd4', '#ffc400', '#9c27b0', '#00c853', '#e0002a', '#2962ff', '#ff6d00', '#7d8491'], cell_gem)


# ---------------- 🎵 リズムの背景（深海のクラゲ・花火大会・オーロラ） ----------------
def glow_layer(W, H, draw, blur_r):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    draw(ImageDraw.Draw(lay))
    return Image.alpha_composite(lay.filter(ImageFilter.GaussianBlur(blur_r)), lay)


def rh_jelly():
    W, H = 960, 540
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    out = cmap(y / H, [(0, (10, 60, 110)), (0.5, (4, 24, 60)), (1, (1, 6, 18))])
    rays = np.zeros((H, W), np.float32); r = rng(201)
    for _ in range(7):
        cx, wd = r.random() * W, 30 + r.random() * 60
        rays += np.exp(-((x - cx - y * 0.3) / wd) ** 2) * (0.12 + r.random() * 0.12) * np.clip(1 - y / (H * 0.8), 0, 1)
    out = out + rays[..., None] * np.array([120, 200, 255])
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA')
    cols = [(255, 120, 220), (120, 200, 255), (190, 140, 255), (120, 255, 220)]
    def jellies(d):
        for k in range(9):
            cx, cy, s = r.random() * W, 60 + r.random() * (H - 160), 22 + r.random() ** 2 * 50
            c = cols[k % 4]
            d.pieslice([cx - s, cy - s * 0.8, cx + s, cy + s * 0.8], 180, 360, fill=c + (120,))
            d.chord([cx - s * 0.7, cy - s * 0.55, cx + s * 0.7, cy + s * 0.35], 180, 360, fill=(255, 255, 255, 60))
            for tnt in range(6):
                tx = cx - s * 0.8 + tnt * s * 0.32
                pts = [(tx + math.sin(j * 0.5 + tnt) * s * 0.12, cy + j * s * 0.22) for j in range(12)]
                d.line(pts, fill=c + (110,), width=max(1, int(s * 0.06)))
        for _ in range(160):  # マリンスノー
            px, py, ss = r.random() * W, r.random() * H, 0.8 + r.random() * 1.6
            d.ellipse([px - ss, py - ss, px + ss, py + ss], fill=(220, 240, 255, int(60 + r.random() * 120)))
    img = Image.alpha_composite(img, glow_layer(W, H, jellies, 6))
    save(img, 'rh_jelly.jpg')


def rh_fireworks():
    W, H = 960, 540
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    out = cmap(y / H, [(0, (4, 4, 20)), (0.7, (18, 14, 48)), (1, (30, 20, 50))])
    img = Image.fromarray(out.astype(np.uint8)).convert('RGBA')
    r = rng(301)
    cols = [(255, 90, 120), (255, 210, 90), (120, 220, 255), (190, 120, 255), (140, 255, 150)]
    bursts = [(r.random() * W, 60 + r.random() * 220, 50 + r.random() * 90, cols[k % 5]) for k in range(6)]
    def fw(d):
        for bi, (cx, cy, R, c) in enumerate(bursts):
            n = 40 + bi * 4
            for a in range(n):
                ang = a / n * math.pi * 2 + r.random() * 0.08
                L = R * (0.75 + r.random() * 0.3)
                prev = (cx, cy)
                for j in range(1, 13):  # 中から外へ、光の線（下へ少したれる）
                    rr = L * j / 12
                    pt = (cx + math.cos(ang) * rr, cy + math.sin(ang) * rr + (j / 12) ** 2 * R * 0.22)
                    d.line([prev, pt], fill=c + (int(40 + j * 16),), width=max(1, int(3 - j * 0.15)))
                    prev = pt
                d.ellipse([prev[0] - 2.2, prev[1] - 2.2, prev[0] + 2.2, prev[1] + 2.2], fill=(255, 255, 235, 240))
            d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=(255, 255, 240, 200))
    sky = glow_layer(W, H, fw, 5)
    img = Image.alpha_composite(img, sky)
    # 川に映る（下を、ぼかして反転）
    hor = int(H * 0.72)
    refl = img.crop((0, hor - (H - hor), W, hor)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(4))
    refl = Image.blend(Image.new('RGBA', refl.size, (8, 10, 30, 255)), refl, 0.45)
    img.paste(refl, (0, hor))
    d = ImageDraw.Draw(img)
    # 町と土手のかげ
    xx = 0
    while xx < W:
        w = 30 + r.random() * 50; h = 14 + r.random() * 40
        d.rectangle([xx, hor - h, xx + w, hor], fill=(6, 6, 16, 255))
        if r.random() < 0.6:
            d.polygon([(xx - 4, hor - h), (xx + w / 2, hor - h - 14), (xx + w + 4, hor - h)], fill=(6, 6, 16, 255))
        for _ in range(int(w * h / 300)):
            wx, wy = xx + 4 + r.random() * (w - 8), hor - h + 4 + r.random() * (h - 8)
            d.rectangle([wx, wy, wx + 3, wy + 4], fill=(255, 210, 120, 200))
        xx += w + r.random() * 6
    d.rectangle([0, hor, W, hor + 3], fill=(10, 10, 24, 255))
    save(img, 'rh_fireworks.jpg')

# ---------------- 🏰 キングの地面と道（くり返せる 128×128 = 2マス） ----------------
def tnoise(S, scale, seed):
    """くり返せるノイズ"""
    r = rng(seed); g = max(2, int(S / scale))
    small = r.random((g, g))
    big = np.tile(small, (3, 3))
    im = Image.fromarray((big * 255).astype(np.uint8)).resize((S * 3, S * 3), Image.BICUBIC)
    return np.asarray(im, np.float32)[S:2 * S, S:2 * S] / 255.0


def tfbm(S, scale, seed, oct=4):
    v, a, tot = np.zeros((S, S), np.float32), 1.0, 0.0
    for i in range(oct):
        v += tnoise(S, max(2, scale / 2 ** i), seed + i * 13) * a; tot += a; a *= 0.5
    return v / tot


def tvoronoi(S, n, seed):
    r = rng(seed); pts = r.random((n, 2)) * S
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    ds = []
    for px, py in pts:
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                ds.append(np.hypot(x - px - ox, y - py - oy))
    ds = np.sort(np.stack(ds), axis=0)
    return ds[0], ds[1]


def king_tiles():
    S = 128
    r = rng(501)
    def sprinkles(arr, cols, n, seed):
        img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA'); d = ImageDraw.Draw(img); rr = rng(seed)
        for _ in range(n):
            px, py, a = rr.random() * S, rr.random() * S, rr.random() * math.pi
            c = cols[int(rr.random() * len(cols))]
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    d.line([(px + ox, py + oy), (px + ox + math.cos(a) * 5, py + oy + math.sin(a) * 5)], fill=c, width=3)
        return img
    # おかし: 地面＝ピンクのクリームとトッピング・道＝クッキー
    g = cmap(tfbm(S, 32, 502) * 0.6 + 0.3, [(0, (255, 190, 220)), (1, (255, 225, 238))])
    save(sprinkles(g, [(255, 90, 160), (110, 200, 255), (255, 240, 120), (255, 255, 255)], 26, 503), 'king_candy_g.png')
    p = cmap(tfbm(S, 24, 504) * 0.5 + 0.35, [(0, (214, 160, 92)), (1, (240, 200, 130))])
    pi = Image.fromarray(p.astype(np.uint8)); d = ImageDraw.Draw(pi)
    for cx in (32, 96):
        for cy in (32, 96):
            d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=(170, 110, 50))
    save(pi, 'king_candy_p.png')
    # 氷: 地面＝雪・道＝氷
    g = cmap(tfbm(S, 40, 511) * 0.5 + 0.45, [(0, (205, 225, 245)), (1, (250, 253, 255))])
    gi = Image.fromarray(g.astype(np.uint8)); d = ImageDraw.Draw(gi); rr = rng(512)
    for _ in range(18):
        px, py = rr.random() * S, rr.random() * S
        d.point((px, py), fill=(255, 255, 255)); d.point((px + 1, py), fill=(180, 230, 255))
    save(gi, 'king_ice_g.png')
    d1, d2 = tvoronoi(S, 9, 513)
    edge = np.exp(-(d2 - d1) * 0.5)
    p = cmap(tfbm(S, 40, 514) * 0.4 + 0.35 + edge * 0.35, [(0, (120, 175, 225)), (0.7, (180, 220, 250)), (1, (255, 255, 255))])
    save(p, 'king_ice_p.png')
    # 溶岩: 地面＝黒い岩（赤く光るひび）・道＝流れる溶岩
    d1, d2 = tvoronoi(S, 10, 521)
    crack = np.exp(-(d2 - d1) * 0.9)
    g = cmap(tfbm(S, 24, 522) * 0.5 + 0.2, [(0, (30, 18, 16)), (1, (70, 46, 40))])
    g = g * (1 - crack[..., None] * 0.6) + crack[..., None] * np.array([255, 80, 20]) * 0.6
    save(g, 'king_lava_g.png')
    p = cmap(tfbm(S, 40, 523, 5), [(0, (170, 30, 0)), (0.5, (255, 110, 20)), (0.8, (255, 200, 60)), (1, (255, 245, 170))])
    save(p, 'king_lava_p.png')
    # ネオン: 地面＝回路の線・道＝紫のパネル
    gi = Image.new('RGB', (S, S), (10, 8, 30)); d = ImageDraw.Draw(gi); rr = rng(531)
    for gx in range(0, S, 16):
        d.line([(gx, 0), (gx, S)], fill=(22, 16, 56)); d.line([(0, gx), (S, gx)], fill=(22, 16, 56))
    for k in range(10):
        y0 = 8 + 16 * int(rr.random() * 7); x0 = 8 + 16 * int(rr.random() * 5); x1 = min(S - 20, x0 + 16 * (1 + int(rr.random() * 3)))
        c = (0, 200, 255) if k % 2 else (200, 60, 255)
        d.line([(x0, y0), (x1, y0), (x1 + 8, y0 + 8)], fill=c, width=2)
        d.ellipse([x0 - 3, y0 - 3, x0 + 3, y0 + 3], fill=c)
        d.ellipse([x1 + 5, y0 + 5, x1 + 11, y0 + 11], outline=c, width=2)
    gi = Image.blend(gi, gi.filter(ImageFilter.GaussianBlur(2)), 0.4)
    save(gi, 'king_neon_g.png')
    pi = Image.new('RGB', (S, S), (40, 26, 90)); d = ImageDraw.Draw(pi)
    for o in (0, 64):
        d.rectangle([o + 3, 3, o + 61, 61], outline=(255, 60, 230), width=2); d.rectangle([o + 3, 67, o + 61, 125], outline=(255, 60, 230), width=2)
    pi = Image.blend(pi, pi.filter(ImageFilter.GaussianBlur(3)), 0.5)
    save(pi, 'king_neon_p.png')

def main():
    P = 128
    # ☗ 将棋の駒
    save(wood_straight(P, P, 1, '#ffd98a', '#c98a34', freq=9, warp=2.0, amp=0.14), 'shogi_kaya.png')
    save(sakura_wood(P, P, 2), 'shogi_sakura.png')
    save(frost(P, P, 3), 'shogi_ice.png')
    save(lacquer(P, P, 4), 'shogi_urushi.png')
    # ♟ チェスの盤（2026-12-02 から。前は駒の絵だった）
    chess_boards()
    # ⚫ リバーシの石
    save(wood_rings(P, P, 21, '#f3d6a6', '#c99a5e'), 'rv_wood_w.png')
    save(wood_rings(P, P, 22, '#6a4020', '#2a1608'), 'rv_wood_b.png')
    save(gem(P, P, 23, '#020a30', '#0b3aa0', '#6aa8ff'), 'rv_sapphire.png')
    save(gem(P, P, 24, '#b8d8f0', '#e8f6ff', '#ffffff'), 'rv_moonstone.png')
    save(starry(P, P, 25), 'rv_night.png')
    save(moon(P, P, 26), 'rv_moon.png')
    save(brushed(P, P, 28, '#9ea3ad', '#e8ebf2', '#ffffff', radial=True), 'rv_silver.png')
    # 🀄 牌の裏
    tile_back('mj_blue.png', '#1f5fa8', '#7fb6ef', 'asanoha', 41)
    tile_back('mj_red.png', '#a82424', '#f08a7a', 'seigaiha', 42)
    tile_back('mj_purple.png', '#5b34a0', '#b99af0', 'kikko', 43)
    tile_back('mj_black.png', '#141414', '#d4af37', 'shippo', 44)
    # 🎵 リズムの背景
    rh_sakura(); rh_jelly(); rh_fireworks(); rh_moon()
    # 🟦 ブロックのミノ
    block_sheets()
    # 🏰 キングの地面と道（2026-12-02 からは使っていない。キングはユニットのスキンに）
    # king_tiles()


# ---------------- ♟ チェスの盤（2026-12-02）: 明るいマスと暗いマスの絵（512×512 = 4マスぶん。マスごとに場所をずらして貼る） ----------------
def cb_save(arr, name):
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGB')
    print(name, save_webp(img, name, 84) // 1024, 'KB')


def sparkle(out, seed, n, col=(255, 255, 255), big=0.08):
    """小さな光の点（ときどき十字に光る）"""
    h, w = out.shape[:2]
    r = rng(seed)
    for _ in range(n):
        px, py = int(r.random() * w), int(r.random() * h)
        b = 0.5 + r.random() * 0.5
        out[py, px] = out[py, px] * (1 - b) + np.array(col) * b
        if r.random() < big:
            L = int(3 + r.random() * 6)
            for k in range(-L, L + 1):
                a = (1 - abs(k) / (L + 1)) * b * 0.8
                for (qx, qy) in ((px + k, py), (px, py + k)):
                    if 0 <= qx < w and 0 <= qy < h:
                        out[qy, qx] = out[qy, qx] * (1 - a) + np.array(col) * a
    return out


def cb_wood(S, seed, c_light, c_dark, lines=26):
    """大きな盤の木目: ゆるくまがった、たての木目＋細い繊維"""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    n = fbm(S, S, 170, seed, 3)
    g = (np.sin((x / S * lines + n * 3.0) * math.pi * 2) + 1) / 2
    r = rng(seed + 4)
    fib = np.asarray(Image.fromarray((r.random((S // 48 + 2, S)) * 255).astype(np.uint8)).resize((S, S + 96), Image.BICUBIC), np.float32)[:S] / 255.0
    t = 0.5 + 0.28 * (g ** 1.6 - 0.4) + 0.14 * (fib - 0.5) + 0.12 * (fbm(S, S, 90, seed + 2) - 0.5)
    return cmap(t, [(0, hexc(c_dark)), (0.62, hexc(c_light)), (1, tuple(min(255, c + 16) for c in hexc(c_light)))])


def cb_marble(S, seed, c0, c1, vein, k=0.85):
    """やわらかいすじの大理石"""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    n = fbm(S, S, S / 3, seed, 6)
    v = np.abs(np.sin((x / S * 1.3 + y / S * 0.9 + n * 2.2 + fbm(S, S, 24, seed + 7, 3) * 0.25) * math.pi * 1.5))
    vm = blur(np.clip(1 - v * 3.5, 0, 1) ** 3, 1.6)
    t = 0.3 + 0.5 * fbm(S, S, S / 2.5, seed + 2, 5)
    out = cmap(t, [(0, hexc(c0)), (1, hexc(c1))])
    return out * (1 - vm[..., None] * k) + np.array(hexc(vein)) * vm[..., None] * k


def cb_water(S, seed, c0, c1):
    """水の底の光の網（大きめ・おだやか）"""
    a = fbm(S, S, 110, seed, 3)
    b = fbm(S, S, 110, seed + 50, 3)
    v = np.abs(np.sin(a * 11)) * np.abs(np.sin(b * 11))
    web = blur(np.clip(1 - v * 3.0, 0, 1) ** 2, 1.2)
    t = 0.25 + 0.4 * fbm(S, S, 200, seed + 9, 3) + 0.45 * web
    return cmap(t, [(0, hexc(c0)), (0.75, hexc(c1)), (1, (235, 255, 255))])


def chess_boards():
    S = 512
    # 木の盤: メープル（明るい）とウォールナット（暗い）
    cb_save(cb_wood(S, 301, '#f4ddb2', '#d2a86c'), 'cb_wood_l.webp')
    cb_save(cb_wood(S, 302, '#80502a', '#3a200e', lines=22), 'cb_wood_d.webp')
    # 大理石の盤: 白い大理石と、深い緑の大理石（白いすじ）
    cb_save(cb_marble(S, 311, '#e6e6ea', '#ffffff', '#8f95a0', 0.7), 'cb_marble_l.webp')
    cb_save(cb_marble(S, 312, '#0b3328', '#1f5c45', '#cfe9dd', 0.75), 'cb_marble_d.webp')
    # 海のガラスの盤: 水の光のゆらめき
    cb_save(cb_water(S, 321, '#8fd6e8', '#dff8ff'), 'cb_ocean_l.webp')
    cb_save(cb_water(S, 322, '#062a55', '#2f86c0'), 'cb_ocean_d.webp')
    # 星空とアメジストの盤: 明るいマスは紫の水晶・暗いマスは星空
    am = gem(S, S, 331, '#8f6fd0', '#c9b2f5', '#f4ecff')
    cb_save(sparkle(am, 332, 60, big=0.2), 'cb_purple_l.webp')
    sky = starry(S, S, 333)
    cb_save(sparkle(sky, 334, 40, (230, 220, 255), big=0.3), 'cb_purple_d.webp')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        globals()[sys.argv[1]]()  # 例: py tools/gen_skins.py chess_boards（その絵だけ作る）
    else:
        main()
