# Gera fontes de teste próprias (todas as letras são blocos cheios), sem material de terceiros.
# Uso: python3 gerar.py  (requer fontTools)
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
here = os.path.dirname(os.path.abspath(__file__))
chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
def build(file, family, style, weight, ttf, flavor=None, italic=False):
    order = [".notdef", "space"] + ["g%d" % i for i in range(len(chars))]
    fb = FontBuilder(1000, isTTF=ttf)
    fb.setupGlyphOrder(order)
    cmap = {32: "space"}; cmap.update({ord(c): "g%d" % i for i, c in enumerate(chars)})
    fb.setupCharacterMap(cmap)
    def draw(pen, name):
        if name != "space":
            pen.moveTo((50, 0)); pen.lineTo((50, 700)); pen.lineTo((950, 700)); pen.lineTo((950, 0)); pen.closePath()
    glyphs = {}
    for name in order:
        pen = TTGlyphPen(None) if ttf else T2CharStringPen(1000, None)
        draw(pen, name)
        glyphs[name] = pen.glyph() if ttf else pen.getCharString()
    if ttf: fb.setupGlyf(glyphs)
    else: fb.setupCFF(family.replace(" ", ""), {}, glyphs, {})
    fb.setupHorizontalMetrics({n: (1000, 0 if n == "space" else 50) for n in order})
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    fb.setupNameTable({"familyName": family, "styleName": style})
    fb.setupOS2(usWeightClass=weight, fsSelection=1 if italic else 64, sTypoAscender=800, usWinAscent=800, usWinDescent=200)
    fb.setupPost()
    fb.font.flavor = flavor
    fb.save(os.path.join(here, file))
build("bloco-regular.ttf", "Bloco Teste", "Regular", 400, True)
build("bloco-bold.ttf", "Bloco Teste", "Bold", 700, True)
build("bloco-cff.otf", "Bloco CFF", "Regular", 400, False)
build("bloco.woff", "Bloco Woff 2", "Italic", 400, True, "woff", True)
build("arial-falsa.ttf", "Arial", "Regular", 400, True)
