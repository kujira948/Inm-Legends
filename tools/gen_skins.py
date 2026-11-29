# =====================================================================
# 🎨 スキンの画像を作る（2026-11-30）: py tools/gen_skins.py
#   木目・氷・漆と金・宝石・金属・星空・月・牌の裏の模様・リズムの背景・ブロックの盤の模様を、
#   ノイズと図形で描いて client/skins/ に保存する（乱数の種が決まっているので、何度作っても同じ絵）
#   使うところ: styles.css（駒・石）・mahjong.js（牌の裏）・rhythm.js（背景）・block.js（盤の模様）
# =====================================================================
import os, math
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


def main():
    P = 128
    # ☗ 将棋の駒
    save(wood_straight(P, P, 1, '#ffd98a', '#c98a34', freq=9, warp=2.0, amp=0.14), 'shogi_kaya.png')
    save(sakura_wood(P, P, 2), 'shogi_sakura.png')
    save(frost(P, P, 3), 'shogi_ice.png')
    save(lacquer(P, P, 4), 'shogi_urushi.png')
    # ♟ チェスの駒（字の中の模様）
    save(wood_straight(P, P, 11, '#f7e2bd', '#d6ad74', freq=10), 'chess_wood_w.png')
    save(wood_straight(P, P, 12, '#8a5530', '#4a2610', freq=10), 'chess_wood_b.png')
    save(caustics(P, P, 13, '#7fd8f0', '#d8f8ff'), 'chess_ocean_w.png')
    save(caustics(P, P, 14, '#06264a', '#1a6aa8'), 'chess_ocean_b.png')
    save(brushed(P, P, 15, '#9ea3ad', '#e8ebf2', '#ffffff'), 'chess_silver.png')
    save(brushed(P, P, 16, '#8a6510', '#e0b840', '#fff2b0'), 'chess_gold.png')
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
    rh_sakura(); rh_ocean(); rh_retro(); rh_flame()
    # 🟦 ブロック
    bk_tiles()


if __name__ == '__main__':
    main()
