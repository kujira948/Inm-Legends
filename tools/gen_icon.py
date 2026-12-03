# 🌾 サイトのアイコン（2026-12-03）: 白い地に、黒い稲のシルエット。py tools/gen_icon.py client/icons
import math, sys
from PIL import Image, ImageDraw

S = 2048
def bez(p0, p1, p2, p3, t):
    u = 1 - t
    return (u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0], u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1])

def stroke(d, pts, w0, w1, fill):
    # 太さが変わる線（多角形でぬる）
    left, right = [], []
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        a = pts[min(n - 1, i + 1)]; b = pts[max(0, i - 1)]
        dx, dy = a[0] - b[0], a[1] - b[1]; L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        w = (w0 + (w1 - w0) * i / (n - 1)) / 2
        left.append((x + nx * w, y + ny * w)); right.append((x - nx * w, y - ny * w))
    d.polygon(left + right[::-1], fill=fill)

def leaf(d, p0, p1, p2, p3, w, fill):
    pts = [bez(p0, p1, p2, p3, i / 60) for i in range(61)]
    left, right = [], []
    for i, (x, y) in enumerate(pts):
        a = pts[min(60, i + 1)]; b = pts[max(0, i - 1)]
        dx, dy = a[0] - b[0], a[1] - b[1]; L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        t = i / 60; ww = w * math.sin(math.pi * min(1, t * 1.15 + 0.08)) * (1 - t * 0.55) / 2
        left.append((x + nx * ww, y + ny * ww)); right.append((x - nx * ww, y - ny * ww))
    d.polygon(left + right[::-1], fill=fill)

def grain(d, x, y, ang, L, W, fill):
    pts = []
    for k in range(24):
        a = k / 24 * math.pi * 2
        px, py = math.cos(a) * L / 2, math.sin(a) * W / 2
        # すこし先がとがった米つぶ
        if math.cos(a) > 0: px *= 1 + 0.15 * math.cos(a)
        pts.append((x + px * math.cos(ang) - py * math.sin(ang), y + px * math.sin(ang) + py * math.cos(ang)))
    d.polygon(pts, fill=fill)

def draw(bg, fg):
    im = Image.new('RGB', (S, S), bg); d = ImageDraw.Draw(im)
    s = lambda x, y: (x * S, y * S)
    # 茎（下からまっすぐ上へ、上でゆるく右へ）
    stem = [bez(s(0.47, 0.97), s(0.47, 0.72), s(0.45, 0.42), s(0.49, 0.22), i / 80) for i in range(81)]
    stroke(d, stem, S * 0.03, S * 0.016, fg)
    # 穂の軸（てっぺんから右へ弧をえがいて、たれる）
    rach = [bez(s(0.49, 0.22), s(0.58, 0.08), s(0.76, 0.12), s(0.79, 0.50), i / 120) for i in range(121)]
    stroke(d, rach, S * 0.016, S * 0.007, fg)
    # 米つぶ: 軸にそって、左右に
    for i in range(10, 121, 7):
        x, y = rach[min(120, i)]
        a = rach[min(120, i + 1)]; b = rach[max(0, i - 1)]
        tang = math.atan2(a[1] - b[1], a[0] - b[0])
        t = i / 120
        for side in (-1, 1):
            ang = tang + side * (0.55 - 0.25 * t)
            off = S * 0.03
            gx, gy = x + math.cos(ang) * off, y + math.sin(ang) * off
            grain(d, gx, gy, ang, S * (0.058 - 0.012 * t), S * 0.026, fg)
            # つぶの柄
            stroke(d, [(x, y), (gx - math.cos(ang) * S * 0.018, gy - math.sin(ang) * S * 0.018)], S * 0.007, S * 0.005, fg)
    # 穂のさき
    x, y = rach[-1]; grain(d, x + S * 0.005, y + S * 0.03, math.pi / 2, S * 0.05, S * 0.024, fg)
    # 葉（細長く、先がとがる）
    leaf(d, s(0.47, 0.88), s(0.40, 0.62), s(0.24, 0.42), s(0.14, 0.36), S * 0.06, fg)
    leaf(d, s(0.47, 0.80), s(0.55, 0.62), s(0.70, 0.62), s(0.88, 0.80), S * 0.055, fg)
    leaf(d, s(0.46, 0.94), s(0.36, 0.84), s(0.26, 0.78), s(0.18, 0.86), S * 0.045, fg)
    return im

out = sys.argv[1]
im0 = draw((255, 255, 255), (17, 17, 17))
im = Image.new('RGB', (S, S), (255, 255, 255)); k = 0.82; sm = im0.resize((int(S * k), int(S * k)), Image.LANCZOS); im.paste(sm, (int(S * (1 - k) / 2), int(S * (1 - k) / 2)))
for n in (512, 192):
    im.resize((n, n), Image.LANCZOS).save(f'{out}/icon-{n}.png', optimize=True)
im.resize((180, 180), Image.LANCZOS).save(f'{out}/apple-touch-icon.png', optimize=True)
im.resize((48, 48), Image.LANCZOS).save(f'{out}/favicon-48.png', optimize=True)
print('ok')
