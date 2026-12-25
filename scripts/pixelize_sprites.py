"""Turn soft previews of generated pixel art into true 1x sprite frames.

A generated image looks like pixel art but arrives scaled, with blurred edges and thousands of colours. This script finds the
figure on the white background, samples it back to its own pixel grid, maps every frame of a character onto ONE shared palette,
redraws a clean 1px outline and puts all frames on the same square canvas with the feet on one line. The renderer then samples
the frames with NEAREST, so they stay crisp at any size (same treatment as Captain Cram and Merlo).

A character is described by assets/<id>-src/sprite.json:
  { "var": "PANDA_ART", "canvas": 72, "cell": 2.0, "colors": 22, "base": "idle",
    "frames": { "idle": { "file": "idle.png" }, "walk1": { "file": "walk1.png", "scale": 1.0, "dx": 0, "dy": 0, "flip": false } } }
Writes src/renderer/art-<id>.js and graphify-out/<id>-sheet.png (contact sheet, not committed).

    python scripts/pixelize_sprites.py panda
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


DETAIL = 95      # brightness step from the 7x7 surroundings that counts as a detail


def flat(im, fg):
    """Colours of the flat areas only: the blurred pixels between two areas are blends that do not belong in a palette."""
    g = np.hypot(ndimage.sobel(im.mean(-1), 0), ndimage.sobel(im.mean(-1), 1))
    return im[ndimage.binary_erosion(fg, iterations=1) & (g < 40)]


def figure(path):
    """RGB float image + mask of the figure (everything not connected to the white border)."""
    im = np.asarray(Image.open(path).convert('RGB')).astype(float)
    near = (255 - im).max(-1) < 26
    lab, _ = ndimage.label(near)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(border))
    lab, n = ndimage.label(fg, np.ones((3, 3)))          # drop specks far from the figure
    if n > 1:
        size = ndimage.sum(fg, lab, range(1, n + 1)); keep = [i + 1 for i, s in enumerate(size) if s > size.max() * 0.02]
        fg = np.isin(lab, keep)
    return im, fg


def sample(im, fg, cell):
    """Reduce to one sample per art pixel: coverage decides alpha, the figure's own colours decide the colour."""
    ys, xs = np.where(fg); y0, x0 = ys.min(), xs.min(); h, w = ys.max() + 1 - y0, xs.max() + 1 - x0
    med = ndimage.median_filter(im.mean(-1), 7); inner = ndimage.binary_erosion(fg, iterations=6)   # near the outline every pixel stands out: no detail rule there
    H, W = int(round(h / cell)), int(round(w / cell)); rgb = np.zeros((H, W, 3)); a = np.zeros((H, W), bool)
    for j in range(H):
        for i in range(W):
            ya, yb = y0 + j * h / H, y0 + (j + 1) * h / H; xa, xb = x0 + i * w / W, x0 + (i + 1) * w / W
            sl = (slice(int(ya), max(int(ya) + 1, int(np.ceil(yb)))), slice(int(xa), max(int(xa) + 1, int(np.ceil(xb)))))
            m = fg[sl]
            if m.mean() < 0.5: continue
            px = im[sl][m]; lum = px.mean(1); o = np.argsort(lum); a[j, i] = True
            around = float(med[sl].mean()); far = np.abs(lum - around)
            # a small detail (eye glint, mouth line) stands out from its surroundings: keep it instead of averaging it away
            rgb[j, i] = px[far.argmax()] if inner[sl].all() and far.max() > DETAIL else px[o[len(o) // 2]]
    return rgb, a


def opp(c):
    """Brightness plus two colour-difference axes, colour counted double: a greyish blend must not land on a green."""
    c = np.asarray(c, float); r, g, b = c[..., 0], c[..., 1], c[..., 2]
    return np.stack([(r + g + b) / 3 * 1.7, (r - g) * 1.6, (g - b) * 1.0], -1)


def kmeans(px, k, seed=7):
    rng = np.random.default_rng(seed); c = [px[rng.integers(len(px))]]
    for _ in range(k - 1):
        d = np.min([((px - q) ** 2).sum(1) for q in c], 0); c.append(px[rng.choice(len(px), p=d / d.sum())])
    c = np.array(c)
    for _ in range(40):
        lab = ((px[:, None] - c[None]) ** 2).sum(-1).argmin(1)
        c = np.array([px[lab == i].mean(0) if (lab == i).any() else c[i] for i in range(k)])
    return np.round(c)


def main(cid):
    src = os.path.join(ROOT, 'assets', cid + '-src'); cfg = json.load(open(os.path.join(src, 'sprite.json')))
    N, cell = cfg.get('canvas', 72), cfg.get('cell', 2.0); raw = {}; pure = []
    for name, f in cfg['frames'].items():
        im, fg = figure(os.path.join(src, f['file'])); rgb, a = sample(im, fg, cell / f.get('scale', 1.0))
        if f.get('flip'): rgb, a = rgb[:, ::-1], a[:, ::-1]
        raw[name] = (rgb, a, f); pure.append(flat(im, fg))
    if 'palette' in cfg: pal = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in cfg['palette']], float)
    else:                                                 # first run: find it and pin it, so a rebuild never shifts the colours
        pal = kmeans(np.concatenate(pure), cfg.get('colors', 22)); cfg['palette'] = ['#%02x%02x%02x' % tuple(int(v) for v in c) for c in pal]
        json.dump(cfg, open(os.path.join(src, 'sprite.json'), 'w'), separators=(',', ':'))
    ink = pal[pal.sum(1).argmin()]
    out = {}
    for name, (rgb, a, f) in raw.items():
        H, W = a.shape; idx = ((opp(rgb)[:, :, None] - opp(pal)[None, None]) ** 2).sum(-1).argmin(-1); col = pal[idx]
        edge = a & ~ndimage.binary_erosion(np.pad(a, 1), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))[1:-1, 1:-1]
        col[edge] = ink                                   # one clean outline all the way round
        can = np.zeros((N, N, 4), np.uint8)
        cx = f['cx'] if 'cx' in f else W / 2              # column of the art that sits on the canvas centre
        ox = int(round(N / 2 - cx)) + f.get('dx', 0); oy = N - 1 - H + f.get('dy', 0)
        for j in range(H):
            for i in range(W):
                y, x = j + oy, i + ox
                if a[j, i]:
                    assert 0 <= y < N and 0 <= x < N, f'{name} does not fit the {N}px canvas ({W}x{H})'
                    can[y, x] = (*col[j, i].astype(int), 255)
        out[name] = Image.fromarray(can); print(f'{name:12} {W}x{H}')
    # hand touch-ups, in order: { "name": "blink", "from": "idle", "draw": [[x0, y0, x1, y1, "#rrggbb"], ...] } (same name = change that frame)
    for r in cfg.get('touch', []):
        im = out[r.get('from', r['name'])].copy()
        for x0, y0, x1, y1, c in r['draw']:
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1): im.putpixel((x, y), tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
        out[r['name']] = im
    lines = [f'// GENERATED by scripts/pixelize_sprites.py {cid} - 1x sprite frames ({N}x{N}). Do not edit by hand.', f'window.{cfg["var"]} = {{']
    for name, im in out.items():
        b = io.BytesIO(); im.save(b, 'PNG', optimize=True); lines.append(f'  {name}: "data:image/png;base64,{base64.b64encode(b.getvalue()).decode()}",')
    open(os.path.join(ROOT, 'src', 'renderer', f'art-{cid}.js'), 'w', newline='\n').write('\n'.join(lines) + '\n};\n')
    os.makedirs(os.path.join(ROOT, 'graphify-out'), exist_ok=True); z = 4; cols = 5; rows = -(-len(out) // cols)
    sheet = Image.new('RGB', (cols * N * z, rows * N * z), (92, 104, 124))
    for i, im in enumerate(out.values()):
        big = im.resize((N * z, N * z), Image.NEAREST); sheet.paste(big, ((i % cols) * N * z, (i // cols) * N * z), big)
    sheet.save(os.path.join(ROOT, 'graphify-out', f'{cid}-sheet.png'))
    print('palette', len(pal), '->', f'src/renderer/art-{cid}.js')


if __name__ == '__main__':
    main(sys.argv[1])
