import json, struct, collections, math
from PIL import Image
from parse_dat import parse_dat
from otb_otbm import parse_otb
from spr import Spr, thing_image

CROP = (246, 2989, 281, 3016, 8)  # x0,y0,x1,y1,z
sig, counts, things, ok = parse_dat('assets/Tibia.dat')
otb = parse_otb('Baiak-New-styller/data/items/items.otb')['items']
spr = Spr('assets/Tibia.spr')
areas = json.load(open('areas.json'))
tiles = areas['clusterB_z8']['tiles']
x0, y0, x1, y1, z = CROP
W, H = x1-x0+1, y1-y0+1

def sprite_w33(sid):
    """Outfit sprites in this client are stored with 33px rows; decode accordingly."""
    if sid <= 0:
        return Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    off = spr.offsets[sid-1]
    spr.f.seek(off); spr.f.read(3)
    size = struct.unpack('<H', spr.f.read(2))[0]
    data = spr.f.read(size)
    px = []; pos = 0
    while pos + 4 <= len(data):
        t, c = struct.unpack_from('<HH', data, pos); pos += 4
        px += [None]*t
        for _ in range(c):
            px.append(tuple(data[pos:pos+3])); pos += 3
    im = Image.new('RGBA', (33, 32), (0, 0, 0, 0))
    for i, p in enumerate(px):
        if p and i//33 < 32:
            im.putpixel((i % 33, i//33), p + (255,))
    out = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    for k in (-33, 0, 33):
        out.alpha_composite(im, (-20+k, 0))
    return out

# collect item images: key f"{clientId}_{px}_{py}" -> image (w*32 x h*32)
images = {}
tile_data = []
blocking = []
for yy in range(y0, y1+1):
    row = []
    brow = ''
    for xx in range(x0, x1+1):
        flags, items = tiles.get(f'{xx},{yy}', [0, []])
        cell = []
        blocked = False
        if not items:
            blocked = True
        for sid, count in items:
            info = otb.get(sid)
            if not info or not info['client']:
                continue
            cid = info['client']
            t = things['items'].get(cid)
            if not t:
                continue
            if 12 in t['attrs']:
                blocked = True
            px = xx % t['px']; py = yy % t['py']
            key = f'{cid}_{px}_{py}'
            if key not in images:
                images[key] = thing_image(spr, t, phase=0, px=px, py=py)
            shift = t['attrs'].get(24, (0, 0))
            sx = shift[0] if isinstance(shift, tuple) else 0
            sy = shift[1] if isinstance(shift, tuple) else 0
            cell.append([key, t['w'], t['h'], sx, sy])
        row.append(cell)
        brow += '#' if blocked else '.'
    tile_data.append(row)
    blocking.append(brow)

# rotworm: 4 dirs x 2 phases, 64x64 composed, crop to content-ish 64x64 keep
rot = things['outfits'][26]
for d in range(4):
    for ph in range(2):
        images[f'rot_{d}_{ph}'] = thing_image(spr, rot, phase=ph, px=d)

# dragon: look type 34 (monster xml), 4 dirs x 3 phases, 64x64 composed
drag = things['outfits'][34]
for d in range(4):
    for ph in range(3):
        images[f'drag_{d}_{ph}'] = thing_image(spr, drag, phase=ph, px=d)

# knight outfit 131: 4 dirs x 9 phases, single-piece w33 decode, 40x32
knight = things['outfits'][131]
for d in range(4):
    for ph in range(9):
        base = (((ph*knight['pz']+0)*knight['py']+0)*knight['px']+d)*knight['layers']+0
        sid = knight['sprites'][base*4]
        images[f'knight_{d}_{ph}'] = sprite_w33(sid)

# pack sheet: shelf packing, max width 1024
keys = sorted(images.keys())
sheet_w = 1024
x = y = shelf_h = 0
pos = {}
for k in keys:
    im = images[k]
    if x + im.width > sheet_w:
        x = 0; y += shelf_h; shelf_h = 0
    pos[k] = [x, y, im.width, im.height]
    x += im.width
    shelf_h = max(shelf_h, im.height)
sheet_h = y + shelf_h
sheet = Image.new('RGBA', (sheet_w, sheet_h), (0, 0, 0, 0))
for k in keys:
    sheet.alpha_composite(images[k], (pos[k][0], pos[k][1]))
sheet.save('sheet.png', optimize=True)

# rotworm spawns inside crop (from spawn xml analysis, hardcoded check via file)
import xml.etree.ElementTree as ET
tree = ET.parse('Baiak-New-styller/data/world/styller-spawn.xml')
spawns = []
for sp in tree.getroot().iter('spawn'):
    cx, cy, cz = int(sp.get('centerx', 0)), int(sp.get('centery', 0)), int(sp.get('centerz', 0))
    if cz != z:
        continue
    for m in sp.iter('monster'):
        mx, my = cx+int(m.get('x', 0)), cy+int(m.get('y', 0))
        if x0 <= mx <= x1 and y0 <= my <= y1 and m.get('name') == 'Rotworm':
            spawns.append([mx-x0, my-y0])

data = {'crop': list(CROP), 'w': W, 'h': H, 'tiles': tile_data,
        'blocking': blocking, 'sprites': pos, 'spawns': spawns}
json.dump(data, open('map-data.json', 'w'), separators=(',', ':'))
print('images', len(images), 'sheet', sheet.size)
print('blocking rows:')
for r in blocking:
    print(r)
print('rotworm spawns in crop', len(spawns), spawns)
import os
print('sheet.png', os.path.getsize('sheet.png'), 'map-data.json', os.path.getsize('map-data.json'))
