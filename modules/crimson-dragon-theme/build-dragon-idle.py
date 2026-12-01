"""Bake the animated Crimson Tyrant pause dragon.

Source art: "Dragon - Fully Animated" by Cethiel, CC0 (public domain),
https://opengameart.org/content/dragon-fully-animated  (Idle animation, 161 frames at 60 fps).

The idle loop is recoloured to crimson and given a ground glow. Every LOOPS idle
cycles the eye and mouth flare with light, then fade back. Written as an animated
WebP plus a still PNG for reduced-motion users.

    python build-dragon-idle.py            # full build
    python build-dragon-idle.py --preview  # also writes preview.png (4 frames on dark)
"""
import glob, math, os, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'source', 'cethiel-dragon-idle')
OUT = os.path.join(HERE, 'assets')

CANVAS = (720, 480)      # 3:2, matches #pause::before in crimson-dragon.css
STEP = 2                 # use every 2nd source frame: 60 fps -> 30 fps
FRAME_MS = 33
LOOPS = 2                # idle cycles per file; the flare happens once per file (about every 5.3 s)
QUALITY = 78
TINT = 0.78              # 0 = original browns, 1 = full crimson gradient
GROUND_GLOW = 0.55

FLARE_AT = 0.70          # where in the file the flare peaks (0..1)
FLARE_WIDTH = 0.13       # how long it lasts (bigger = longer)
EYE_REST = 0.30          # eye glow between flares
EYE_FLARE = 1.25         # eye glow at the peak
MOUTH_FLARE = 1.0        # mouth glow at the peak (0 between flares)

# Mouth line relative to the eye centre, in source pixels (front of jaw -> back of jaw).
MOUTH_FROM = (-17.0, 16.5)
MOUTH_TO = (3.5, 10.5)

# Luminance -> colour ramp (shadow, low, mid, high, highlight).
RAMP_L = np.array([0.0, 0.18, 0.42, 0.70, 1.0])
RAMP_C = np.array([[8, 1, 5], [70, 4, 14], [168, 14, 28], [226, 58, 38], [255, 190, 120]], dtype=np.float32)


def load():
    files = sorted(glob.glob(os.path.join(SRC, '*.png')))[::STEP]
    return [np.asarray(Image.open(f).convert('RGBA'), dtype=np.float32) for f in files]


def bbox(frames):
    alpha = np.max([f[..., 3] for f in frames], axis=0) > 8
    ys, xs = np.where(alpha)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def crimson(rgb):
    lum = (rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114) / 255.0
    lum = np.clip((lum - 0.03) * 1.55, 0, 1) ** 1.05         # the source is dark: lift and add contrast
    ramp = np.stack([np.interp(lum, RAMP_L, RAMP_C[:, c]) for c in range(3)], axis=-1)
    return rgb * (1 - TINT) * 1.25 + ramp * TINT


def eye_mask(rgb, alpha):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # The eye is the only saturated bright yellow on the model.
    return ((r > 190) & (g > 140) & (b < 110) & (r - b > 110) & (alpha > 200)).astype(np.float32)


def mouth_mask(eye, alpha):
    """A soft line along the jaw, placed from the eye so it follows the head."""
    ys, xs = np.where(eye > 0)
    mask = np.zeros_like(eye)
    if not len(xs):
        return mask
    ex, ey = xs.mean(), ys.mean()
    for t in np.linspace(0, 1, 40):
        x = int(round(ex + MOUTH_FROM[0] + (MOUTH_TO[0] - MOUTH_FROM[0]) * t))
        y = int(round(ey + MOUTH_FROM[1] + (MOUTH_TO[1] - MOUTH_FROM[1]) * t))
        if 0 <= y < mask.shape[0] and 0 <= x < mask.shape[1]:
            mask[y, x] = 1.0
    return mask * (alpha > 60)


def blurred(mask, size, radius, gain=1.0):
    img = Image.fromarray((mask * 255).astype(np.uint8)).resize(size, Image.LANCZOS)
    return np.clip(np.asarray(img.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0 * gain, 0, 1)


def build(preview=False):
    frames = load()
    n = len(frames)
    total = n * LOOPS
    x0, y0, x1, y1 = bbox(frames)
    pad = 6
    x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), x1 + pad, y1 + pad
    cw, ch = CANVAS
    scale = min((cw * 0.94) / (x1 - x0), (ch * 0.80) / (y1 - y0))
    w, h = int((x1 - x0) * scale), int((y1 - y0) * scale)
    ox, oy = (cw - w) // 2, ch - h - int(ch * 0.10)

    # Ground glow: a soft crimson ellipse under the feet.
    yy, xx = np.mgrid[0:ch, 0:cw].astype(np.float32)
    gy = oy + h - 6
    ell = np.exp(-(((xx - cw / 2) / (cw * 0.36)) ** 2 + ((yy - gy) / (ch * 0.07)) ** 2))

    # Per-source-frame layers, reused across loops.
    layers = []
    for f in frames:
        crop = f[y0:y1, x0:x1]
        rgb, alpha = crop[..., :3], crop[..., 3]
        eye = eye_mask(rgb, alpha)
        mouth = mouth_mask(eye, alpha)
        dragon = Image.fromarray(np.dstack([np.clip(crimson(rgb), 0, 255), alpha]).astype(np.uint8)).resize((w, h), Image.LANCZOS)
        layers.append((dragon,
                       blurred(eye, (w, h), 1.6), blurred(eye, (w, h), 9, 9),
                       blurred(mouth, (w, h), 2.2, 3.2), blurred(mouth, (w, h), 11, 7)))

    out = []
    for i in range(total):
        dragon, eye_core, eye_halo, mouth_core, mouth_halo = layers[i % n]
        breath = 0.5 - 0.5 * math.cos(2 * math.pi * (i % n) / n)       # 0..1..0 per idle cycle
        flare = math.exp(-(((i / total) - FLARE_AT) / FLARE_WIDTH) ** 2)  # 0 most of the time, 1 at the peak
        eye_k = EYE_REST + (EYE_FLARE - EYE_REST) * flare
        mouth_k = MOUTH_FLARE * flare

        canvas = np.zeros((ch, cw, 4), dtype=np.float32)
        canvas[..., 0], canvas[..., 1], canvas[..., 2] = 225, 26, 40
        canvas[..., 3] = ell * GROUND_GLOW * (0.75 + 0.25 * breath + 0.35 * flare) * 255
        base = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8))
        base.alpha_composite(dragon, (ox, oy))

        arr = np.asarray(base, dtype=np.float32).copy()
        region = arr[oy:oy + h, ox:ox + w]
        add = np.stack([eye_halo * 255, eye_halo * 120, eye_halo * 20], axis=-1) * 0.9 * eye_k
        add += np.stack([eye_core * 255, eye_core * 235, eye_core * 150], axis=-1) * min(1.0, eye_k * 1.4)
        add += np.stack([mouth_halo * 255, mouth_halo * 105, mouth_halo * 18], axis=-1) * 0.85 * mouth_k
        add += np.stack([mouth_core * 255, mouth_core * 225, mouth_core * 130], axis=-1) * min(1.0, mouth_k * 1.2)
        region[..., :3] = np.clip(region[..., :3] + add, 0, 255)
        spill = np.maximum(eye_halo * eye_k, mouth_halo * mouth_k)
        region[..., 3] = np.maximum(region[..., 3], np.clip(spill * 200, 0, 255))
        out.append(Image.fromarray(arr.astype(np.uint8)))

    os.makedirs(OUT, exist_ok=True)
    anim = os.path.join(OUT, 'dragon-idle-animated.webp')
    out[0].save(anim, save_all=True, append_images=out[1:], duration=FRAME_MS, loop=0, quality=QUALITY, method=4, minimize_size=False)
    out[int(total * FLARE_AT)].save(os.path.join(OUT, 'dragon-idle-static.png'))
    print(f'{total} frames ({total * FRAME_MS / 1000:.1f} s), dragon {w}x{h} at ({ox},{oy}), {os.path.getsize(anim) / 1e6:.2f} MB')
    if preview:
        sheet = Image.new('RGBA', (cw * 2, ch * 2), (14, 10, 16, 255))
        for j, u in enumerate((0.25, FLARE_AT - 0.12, FLARE_AT, FLARE_AT + 0.12)):
            sheet.alpha_composite(out[int(total * u)], ((j % 2) * cw, (j // 2) * ch))
        sheet.convert('RGB').save(os.path.join(HERE, 'preview.png'))
        hx, hy = ox + int(40 * scale), oy
        out[int(total * FLARE_AT)].crop((hx - 60, hy, hx + 240, hy + 220)).resize((900, 660), Image.LANCZOS).save(os.path.join(HERE, 'preview-head.png'))


if __name__ == '__main__':
    build(preview='--preview' in sys.argv)
