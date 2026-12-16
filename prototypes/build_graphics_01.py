#!/usr/bin/env python3
"""Gera cópia HTML isolada; não modifica index.html nem src/game.js."""
from pathlib import Path
import argparse
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('-o','--output',type=Path,default=root/'prototypes'/'RPG_Overhaul_Grafico_01.html')
args=parser.parse_args()
base=(root/'index.html').read_text(encoding='utf-8')
graphics=(root/'src'/'graphics-enhanced.js').read_text(encoding='utf-8')
if base.count('</body>')!=1 or '</script>' in graphics:
    raise SystemExit('Formato de entrada inesperado.')
if args.output.resolve() in ((root/'index.html').resolve(),(root/'src/game.js').resolve()):
    raise SystemExit('Escolha um destino isolado.')
args.output.parent.mkdir(parents=True,exist_ok=True)
args.output.write_text(base.replace('</body>','<script>\n'+graphics+'\n</script>\n</body>',1),encoding='utf-8')
print(args.output)
