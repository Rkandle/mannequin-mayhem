#!/usr/bin/env python3
import re, pathlib, glob
root = pathlib.Path(__file__).resolve().parent.parent
three = (root / 'node_modules' / 'three' / 'build' / 'three.min.js').read_text()
three = re.sub(r'^console\.warn\([^\n]*?\),\n', 'void 0,\n', three, count=1)
parts = sorted(
    p for p in glob.glob(str(root / 'src' / 'parts' / '*.js'))
    if not re.search(r'_v\d+\.js$', p)
)
game = "window.__boot = async function () {\n'use strict';\n" + "\n".join(pathlib.Path(p).read_text() for p in parts) + "\n};\n"
(root / 'src' / 'game.js').write_text(game)
assert '</script' not in three and '</script' not in game
html = (root / 'src' / 'template.html').read_text()
html = html.replace('/*THREE*/', three, 1).replace('/*GAME*/', game, 1)
(root / 'index.html').write_text(html)
print('built', len(html), 'parts', len(parts))
