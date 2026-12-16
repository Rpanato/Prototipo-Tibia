import struct

NODE_START, NODE_END, ESCAPE = 0xFE, 0xFF, 0xFD

def read_nodes(data, pos=0):
    """Parse OT binary tree. Returns (node, next_pos). Node = [type, props_bytes, children]"""
    assert data[pos] == NODE_START, f'expected node start at {pos}, got {data[pos]:#x}'
    pos += 1
    ntype = data[pos]; pos += 1
    props = bytearray()
    children = []
    while True:
        b = data[pos]
        if b == ESCAPE:
            props.append(data[pos+1]); pos += 2
        elif b == NODE_START:
            child, pos = read_nodes(data, pos)
            children.append(child)
        elif b == NODE_END:
            pos += 1
            break
        else:
            props.append(b); pos += 1
    return [ntype, bytes(props), children], pos

def parse_otb(path):
    data = open(path, 'rb').read()
    # first 4 bytes: identifier (0)
    ident = struct.unpack_from('<I', data, 0)[0]
    root, end = read_nodes(data, 4)
    major, minor, build = struct.unpack_from('<III', root[1], 0)
    items = {}
    for node in root[2]:
        group = node[0]
        props = node[1]
        flags = struct.unpack_from('<I', props, 0)[0] if len(props) >= 4 else 0
        p = 4
        server_id = client_id = None
        name = None
        while p + 3 <= len(props):
            attr = props[p]; p += 1
            ln = struct.unpack_from('<H', props, p)[0]; p += 2
            val = props[p:p+ln]; p += ln
            if attr == 0x10 and ln >= 2:
                server_id = struct.unpack_from('<H', val, 0)[0]
            elif attr == 0x11 and ln >= 2:
                client_id = struct.unpack_from('<H', val, 0)[0]
            elif attr == 0x12:
                name = val.decode('latin1', 'replace')
        if server_id is not None:
            items[server_id] = {'client': client_id, 'group': group, 'flags': flags, 'name': name}
    return {'ident': ident, 'version': (major, minor, build), 'items': items, 'end': end, 'size': len(data)}

# OTB item flags (TFS items.h)
FLAG_BLOCK_SOLID = 1 << 0
FLAG_BLOCK_PROJECTILE = 1 << 1
FLAG_BLOCK_PATH_FIND = 1 << 2
FLAG_HAS_HEIGHT = 1 << 3
FLAG_USEABLE = 1 << 4
FLAG_PICKUPABLE = 1 << 5
FLAG_MOVEABLE = 1 << 6
FLAG_STACKABLE = 1 << 7
FLAG_FLOOR_CHANGE = 1 << 8
FLAG_CORPSE = 1 << 9
FLAG_HANGABLE = 1 << 10
FLAG_HOOK_SOUTH = 1 << 11
FLAG_HOOK_EAST = 1 << 12
FLAG_ROTATEABLE = 1 << 13
FLAG_READABLE = 1 << 14
FLAG_FLUID_CONTAINER = 1 << 15
FLAG_SPLASH = 1 << 16
FLAG_UNMOVEABLE = 1 << 17
FLAG_IMMOVABLE_BLOCK_SOLID = 1 << 18
FLAG_IMMOVABLE_BLOCK_PATH = 1 << 19
FLAG_IMMOVABLE_NO_FIELD = 1 << 20
FLAG_NO_FIELD_BLOCK_PATH = 1 << 21
FLAG_SUPPORTS_WALKABLE = 1 << 22
FLAG_WALKABLE = 1 << 23

def parse_otbm(path):
    data = open(path, 'rb').read()
    ident = struct.unpack_from('<I', data, 0)[0]
    root, end = read_nodes(data, 4)
    version, width, height, items_major, items_minor = struct.unpack_from('<IHHII', root[1], 0)
    map_data = None
    for child in root[2]:
        if child[0] == 2:  # OTBM_MAP_DATA
            map_data = child
    return {'ident': ident, 'version': version, 'width': width, 'height': height,
            'items_version': (items_major, items_minor), 'map_data': map_data,
            'end': end, 'size': len(data)}

def _parse_attrs(props, p):
    """OTBM attributes: fixed-size for known attrs, string attrs have u16 length."""
    out = {}
    fixed = {3: 4, 9: 2, 14: 1, 15: 1, 16: 2, 17: 2, 20: 5, 21: 2, 22: 1, 23: 2, 24: 2}
    while p < len(props):
        attr = props[p]; p += 1
        if attr in (1, 11, 13, 18, 19):  # string attrs
            if p + 2 > len(props): break
            ln = struct.unpack_from('<H', props, p)[0]; p += 2
            out[attr] = props[p:p+ln]; p += ln
        elif attr in fixed:
            ln = fixed[attr]
            out[attr] = props[p:p+ln]; p += ln
        else:
            break
    return out

def tile_items(tile_node):
    props = tile_node[1]
    attrs = _parse_attrs(props, 2)
    flags = struct.unpack_from('<I', attrs[3], 0)[0] if 3 in attrs and len(attrs[3]) >= 4 else 0
    items = []
    if 9 in attrs and len(attrs[9]) >= 2:
        items.append((struct.unpack_from('<H', attrs[9], 0)[0], 1))
    for child in tile_node[2]:
        if child[0] == 6:  # OTBM_ITEM
            cp = child[1]
            if len(cp) >= 2:
                iid = struct.unpack_from('<H', cp, 0)[0]
                cattrs = _parse_attrs(cp, 2)
                count = cattrs[15][0] if 15 in cattrs and cattrs[15] else 1
                items.append((iid, count))
    return flags, items

def extract_area(otbm, x0, y0, x1, y1, z):
    """Return dict {(x,y): (flags, items)} for rectangle on floor z."""
    tiles = {}
    for area in otbm['map_data'][2]:
        if area[0] != 4:  # TILE_AREA
            continue
        ax, ay, az = struct.unpack_from('<HHB', area[1], 0)
        if az != z:
            continue
        if ax > x1 or ay > y1 or ax + 255 < x0 or ay + 255 < y0:
            continue
        for tile in area[2]:
            if tile[0] not in (5, 14):  # TILE, HOUSETILE
                continue
            tx, ty = ax + tile[1][0], ay + tile[1][1]
            if x0 <= tx <= x1 and y0 <= ty <= y1:
                tiles[(tx, ty)] = tile_items(tile)
    return tiles

if __name__ == '__main__':
    otb = parse_otb('/home/hatch/workspace/tibia-prototype/Baiak-New-styller/data/items/items.otb')
    print('OTB version', otb['version'], 'items', len(otb['items']), 'end', otb['end'], '/', otb['size'])
    for sid in [101, 102, 103, 351, 2148, 2472, 5967]:
        print(sid, otb['items'].get(sid))
    otbm = parse_otbm('/home/hatch/workspace/tibia-prototype/Baiak-New-styller/data/world/Styller.otbm')
    print('OTBM version', otbm['version'], 'size', otbm['width'], 'x', otbm['height'],
          'items_ver', otbm['items_version'], 'end', otbm['end'], '/', otbm['size'])
    print('map_data children types:', {})
    from collections import Counter
    print(Counter(c[0] for c in otbm['map_data'][2]))
    for (x0, y0, x1, y1, z) in [(110, 30, 195, 80, 8), (110, 30, 195, 80, 9), (230, 2975, 310, 3035, 8)]:
        tiles = extract_area(otbm, x0, y0, x1, y1, z)
        nonempty = sum(1 for f, items in tiles.values() if items)
        print(f'area x{x0}-{x1} y{y0}-{y1} z{z}: tiles={len(tiles)} with items={nonempty}')
