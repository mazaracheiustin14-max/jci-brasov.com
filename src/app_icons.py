# Pictogramele de instalare ale aplicației JCI Business (se rulează rar, de mână; rezultatul se comite în src/app/img/).
#   python3 src/app_icons.py     cere Pillow
# Sursa e logoul JIB al aplicației (src/app/img/logo-sursa.png, același din care e făcut logo.png), așezat pe fundalul navy al antetului
# aplicației (#130F2D). Nu se desenează nimic nou. Variantele: 192 și 512 (any), 512 maskable (logoul în zona sigură, 80% din lățime
# lăsată liberă la margini), apple-touch-icon 180 (iOS nu acceptă transparență).
from PIL import Image
import pathlib
IMG = pathlib.Path(__file__).resolve().parent / 'app' / 'img'
BG = (19, 15, 45, 255)
src = Image.open(IMG / 'logo-sursa.png').convert('RGBA')
bbox = src.getbbox()
src = src.crop(bbox)


def make(size, frac):
    canvas = Image.new('RGBA', (size, size), BG)
    w = int(size * frac)
    h = int(src.height * w / src.width)
    logo = src.resize((w, h), Image.LANCZOS)
    canvas.alpha_composite(logo, ((size - w) // 2, (size - h) // 2))
    return canvas.convert('RGB')


make(192, 0.70).save(IMG / 'icon-192.png', optimize=True)
make(512, 0.70).save(IMG / 'icon-512.png', optimize=True)
make(512, 0.52).save(IMG / 'icon-512-maskable.png', optimize=True)
make(180, 0.70).save(IMG / 'apple-touch-icon.png', optimize=True)
print('scrise pictogramele în', IMG)
