# Imaginile cecului pentru e-mailul Banca Dorințelor (Gmail nu afișează SVG): rozeta cu data, ștampilele și semnătura, ca PNG transparent.
# Se rulează o singură dată, după src/banca.py (cere playwright): python3 src/banca_img.py
import asyncio, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import banca
from playwright.async_api import async_playwright

OUT = os.path.join(banca.ROOT, 'public', 'assets', 'img', 'banca')
F = 'file://' + os.path.join(banca.ROOT, 'public', 'assets', 'fonts')
ros = re.search(r'<svg class="ros".*?</svg>', banca.CEC, re.S).group(0)
sem = re.search(r'<svg class="sem".*?</svg>', banca.CEC, re.S).group(0)
st = re.search(r'<svg class="st".*?</svg>', banca.CEC, re.S).group(0)
HTML = '''<meta charset="utf-8"><style>
@font-face{font-family:'Roboto Slab';src:url(%(f)s/roboto-slab-latin-wght-normal.woff2);font-weight:100 900;unicode-range:U+0000-00FF}
@font-face{font-family:'Roboto Slab';src:url(%(f)s/roboto-slab-latin-ext-wght-normal.woff2);font-weight:100 900;unicode-range:U+0100-02AF,U+0218-021B}
@font-face{font-family:'Plus Jakarta Sans';src:url(%(f)s/plus-jakarta-sans-latin-wght-normal.woff2);font-weight:200 800;unicode-range:U+0000-00FF}
@font-face{font-family:'Plus Jakarta Sans';src:url(%(f)s/plus-jakarta-sans-latin-ext-wght-normal.woff2);font-weight:200 800;unicode-range:U+0100-02AF,U+0218-021B}
body{margin:0;background:transparent}div{display:inline-block;position:relative;margin:10px}svg{display:block}
#ros{width:360px;height:360px}#ros svg{width:360px}#ros b{position:absolute;left:104px;top:104px;width:146px;height:146px;border-radius:50%%;background:#fff;border:3px solid #130F2D;display:grid;place-items:center;font:800 34px 'Plus Jakarta Sans'}
.s{padding:22px}.s svg{width:280px;transform:rotate(-9deg)}#sem svg{width:300px}
</style><div id="ros">%(ros)s<b>20.12</b></div><div class="s" id="depus">%(d)s</div><div class="s" id="inscris">%(i)s</div><div id="sem">%(sem)s</div>''' % {
    'f': F, 'ros': ros, 'sem': sem, 'd': st, 'i': st.replace('DEPUS', 'ÎNSCRIS').replace('bd-arc', 'bd-arc2').replace('font-size="23"', 'font-size="19"')}


async def main():
    tmp = '/tmp/banca-img.html'
    open(tmp, 'w', encoding='utf8').write(HTML)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1400, 'height': 500})
        await pg.goto('file://' + tmp)
        await pg.wait_for_timeout(800)
        for i, n in (('ros', 'rozeta'), ('depus', 'stampila-depus'), ('inscris', 'stampila-inscris'), ('sem', 'semnatura')):
            await pg.locator('#' + i).screenshot(path=os.path.join(OUT, n + '.png'), omit_background=True)
        await b.close()

asyncio.run(main())
print('banca_img: gata')
