import json
from PIL import Image
from parse_dat import parse_dat
from otb_otbm import parse_otb
from spr import Spr, thing_image

sig, counts, things, ok = parse_dat('assets/Tibia.dat')
otb = parse_otb('Baiak-New-styller/data/items/items.otb')['items']
spr = Spr('assets/Tibia.spr')
areas = json.load(open('areas.json'))

def render(name, scale=1):
    rect = areas[name]['rect']; x0, y0, x1, y1, z = rect
    W, H = x1-x0+1, y1-y0+1
    img = Image.new('RGBA', (W*32, H*32), (0, 0, 0, 255))
    tiles = areas[name]['tiles']
    # draw in order: ground first pass, then items, sorted y then x for elevation overlap
    for pass_ in (0, 1):
        for key in sorted(tiles, key=lambda k: (int(k.split(',')[1]), int(k.split(',')[0]))):
            x, y = map(int, key.split(','))
            flags, items = tiles[key]
            for idx, (sid, count) in enumerate(items):
                is_ground = idx == 0
                if (pass_ == 0) != is_ground:
                    continue
                info = otb.get(sid)
                if not info or not info['client']:
                    continue
                t = things['items'].get(info['client'])
                if not t:
                    continue
                px = x % t['px']; py = y % t['py']
                # stackable count pattern: px by count for some items - keep simple
                im = thing_image(spr, t, phase=0, px=px, py=py)
                # anchor: bottom-right tile at (x,y); shift attr offsets
                shift = t['attrs'].get(24, (0, 0))
                dx = (x-x0)*32 - (t['w']-1)*32 - (shift[0] if isinstance(shift, tuple) else 0)
                dy = (y-y0)*32 - (t['h']-1)*32 - (shift[1] if isinstance(shift, tuple) else 0)
                img.alpha_composite(im, (dx, dy))
    if scale != 1:
        img = img.resize((img.width//scale, img.height//scale), Image.NEAREST)
    img.save(f'/tmp/{name}.png')
    print(name, img.size)

for name in areas:
    render(name, scale=2)
