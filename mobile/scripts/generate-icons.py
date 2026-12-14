from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets" / "branding" / "icon-source.webp"
OUTPUT = ROOT / "assets" / "images"
SIZE = 1024

artwork = Image.open(SOURCE).convert("RGBA")
pixels = np.array(artwork).astype(np.float32)
width, height = artwork.size

region = np.zeros((height, width), dtype=np.float32)
region[int(height * 0.17) : int(height * 0.82), int(width * 0.18) : int(width * 0.81)] = 1.0
green = pixels[..., 1]
glyph_alpha = np.clip((green - 125.0) / 40.0, 0.0, 1.0) * region

glyph = pixels.copy()
glyph[..., 3] = glyph_alpha * 255.0
glyph_img = Image.fromarray(glyph.astype(np.uint8), "RGBA")
glyph_img = glyph_img.crop(glyph_img.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox())


def centered_glyph(target_height: int, canvas: int = SIZE) -> Image.Image:
    scale = target_height / glyph_img.height
    size = (round(glyph_img.width * scale), round(glyph_img.height * scale))
    resized = glyph_img.resize(size, Image.LANCZOS)
    layer = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    layer.paste(resized, ((canvas - size[0]) // 2, (canvas - size[1]) // 2), resized)
    return layer


corners = np.array(
    [
        [[100, 70, 250], [150, 70, 252]],
        [[40, 15, 165], [95, 30, 225]],
    ],
    dtype=np.uint8,
)
background = Image.fromarray(corners, "RGB").resize((SIZE, SIZE), Image.BILINEAR).convert("RGBA")

OUTPUT.mkdir(parents=True, exist_ok=True)

icon = background.copy()
icon.alpha_composite(centered_glyph(round(SIZE * 0.52)))
icon.convert("RGB").save(OUTPUT / "icon.png")

foreground = centered_glyph(round(SIZE * 0.42))
foreground.save(OUTPUT / "android-icon-foreground.png")
background.convert("RGB").save(OUTPUT / "android-icon-background.png")

silhouette = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 0))
silhouette.putalpha(foreground.getchannel("A"))
silhouette.save(OUTPUT / "android-icon-monochrome.png")

def bold_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for name in ("arialbd.ttf", "DejaVuSans-Bold.ttf", "Arial Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def badge_masks(width_ratio: float, center_y_ratio: float) -> tuple[Image.Image, Image.Image]:
    scale_up = 4
    side = SIZE * scale_up
    pill = Image.new("L", (side, side), 0)
    letters = Image.new("L", (side, side), 0)
    width = round(side * width_ratio)
    height = round(width * 0.40)
    center_y = round(side * center_y_ratio)
    box = ((side - width) // 2, center_y - height // 2, (side + width) // 2, center_y + height // 2)
    ImageDraw.Draw(pill).rounded_rectangle(box, radius=height // 2, fill=255)
    ImageDraw.Draw(letters).text((side // 2, center_y), "DEV", font=bold_font(round(height * 0.66)), fill=255, anchor="mm")
    shrink = lambda m: m.resize((SIZE, SIZE), Image.LANCZOS)
    return shrink(pill), shrink(letters)


def paint(base: Image.Image, mask: Image.Image, color: tuple[int, int, int, int]) -> Image.Image:
    layer = Image.new("RGBA", base.size, color)
    layer.putalpha(mask)
    result = base.copy()
    result.alpha_composite(layer)
    return result


ORANGE = (245, 158, 11, 255)
DARK_PURPLE = (32, 12, 110, 255)


def with_badge(base: Image.Image, badge: tuple[Image.Image, Image.Image]) -> Image.Image:
    return paint(paint(base, badge[0], ORANGE), badge[1], DARK_PURPLE)


icon_badge = badge_masks(0.50, 0.74)
adaptive_badge = badge_masks(0.36, 0.66)
with_badge(icon, icon_badge).convert("RGB").save(OUTPUT / "icon-dev.png")
with_badge(foreground, adaptive_badge).save(OUTPUT / "android-icon-foreground-dev.png")
background.convert("RGB").save(OUTPUT / "android-icon-background-dev.png")

dev_alpha = np.maximum(np.array(foreground.getchannel("A")), np.array(adaptive_badge[0]))
dev_alpha = np.where(np.array(adaptive_badge[1]) > 127, 0, dev_alpha).astype(np.uint8)
dev_silhouette = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 255))
dev_silhouette.putalpha(Image.fromarray(dev_alpha, "L"))
dev_silhouette.save(OUTPUT / "android-icon-monochrome-dev.png")

box = artwork.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
splash = artwork.crop(box)
side = max(splash.size)
square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
square.paste(splash, ((side - splash.width) // 2, (side - splash.height) // 2))
square.resize((SIZE, SIZE), Image.LANCZOS).save(OUTPUT / "splash-icon.png")

icon.convert("RGB").resize((48, 48), Image.LANCZOS).save(OUTPUT / "favicon.png")

WEB_OUTPUT = ROOT.parent / "web" / "public"
if WEB_OUTPUT.exists():
    WEB_SIDE = 512
    web_background = background.resize((WEB_SIDE, WEB_SIDE), Image.LANCZOS)
    web_background.alpha_composite(centered_glyph(round(WEB_SIDE * 0.68), WEB_SIDE))
    mask = Image.new("L", (WEB_SIDE * 4, WEB_SIDE * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, WEB_SIDE * 4 - 1, WEB_SIDE * 4 - 1), radius=WEB_SIDE * 4 * 22 // 100, fill=255)
    rounded = web_background.copy()
    rounded.putalpha(mask.resize((WEB_SIDE, WEB_SIDE), Image.LANCZOS))

    rounded.resize((192, 192), Image.LANCZOS).save(WEB_OUTPUT / "icon-192.png")
    rounded.save(WEB_OUTPUT / "icon-512.png")
    web_background.convert("RGB").resize((180, 180), Image.LANCZOS).save(WEB_OUTPUT / "apple-touch-icon.png")
    rounded.save(WEB_OUTPUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    print("Website icons generated in", WEB_OUTPUT)

print("Icons generated in", OUTPUT)
