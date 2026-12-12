"""Generate the tiny native-select fallback font from the existing OFL STIX subset."""
import base64
import io
import re
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent
embedded = re.search(r'base64,([A-Za-z0-9+/=]+)', (root / 'diagram-font.js').read_text())[1]
source = TTFont(io.BytesIO(base64.b64decode(embedded)))
glyph_set = source.getGlyphSet()
cmap = {0x1D05: 'darcySubscript', 0xA730: 'fanningSubscript'}
glyphs = {'.notdef': TTGlyphPen(None).glyph()}
metrics = {'.notdef': (500, 0)}

# Native HTML options only render plain text in many browsers. Map the existing
# small-cap notation to appropriately scaled and lowered capital outlines.
scale, shift = 0.72, -160
for letter, name in [('D', cmap[0x1D05]), ('F', cmap[0xA730])]:
    original = source.getBestCmap()[ord(letter)]
    pen = TTGlyphPen(glyph_set)
    glyph_set[original].draw(TransformPen(pen, (scale, 0, 0, scale, 0, shift)))
    glyphs[name] = pen.glyph()
    advance, bearing = source['hmtx'].metrics[original]
    metrics[name] = (round(advance * scale), round(bearing * scale))

font = FontBuilder(source['head'].unitsPerEm, isTTF=True)
font.setupGlyphOrder(['.notdef', *cmap.values()])
font.setupCharacterMap(cmap)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics)
font.setupHorizontalHeader(ascent=800, descent=-220)
font.setupNameTable({
    'familyName': 'Lab Friction Subscripts',
    'styleName': 'Regular',
    'uniqueFontIdentifier': 'LabFrictionSubscripts-Regular-1.0',
    'fullName': 'Lab Friction Subscripts Regular',
    'psName': 'LabFrictionSubscripts-Regular',
    'version': 'Version 1.0',
    'copyright': 'Derived from the included STIX font subset. See STIX-FONT-LICENSE.txt.',
    'licenseDescription': 'SIL Open Font License, Version 1.1'
})
font.setupOS2(sTypoAscender=800, sTypoDescender=-220, usWinAscent=800, usWinDescent=220)
font.setupPost()
font.font.flavor = 'woff'
output = io.BytesIO()
font.font.save(output)
payload = base64.b64encode(output.getvalue()).decode('ascii')

# The Unicode range ensures that every other character keeps its existing font.
css = f'''/* Two lowered capital glyphs for native option labels.
   Derived from STIX under the SIL OFL; see STIX-FONT-LICENSE.txt.
   Regenerate with generate-friction-subscript-font.py. */
@font-face {{
  font-family: "Lab Friction Subscripts";
  src: url("data:font/woff;base64,{payload}") format("woff");
  font-style: normal;
  font-weight: 400;
  font-display: block;
  unicode-range: U+1D05, U+A730;
}}
body, select, select option, select optgroup {{
  font-family: "Lab Friction Subscripts", Georgia, "Times New Roman", serif;
}}
:root[data-font-preview] {{
  --preview-sans: "Lab Friction Subscripts", "Segoe UI", Arial, sans-serif;
  --preview-serif: "Lab Friction Subscripts", Georgia, "Times New Roman", serif;
}}
:root[data-font-preview="readable"] {{
  --preview-interface: "Lab Friction Subscripts", "Source Sans 3", "Segoe UI", Arial, sans-serif;
}}
'''
(root / 'friction-notation.css').write_text(css)
