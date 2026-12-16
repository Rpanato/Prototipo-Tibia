import struct, sys

class Reader:
    def __init__(self, data):
        self.d = data; self.p = 0
    def u8(self):
        v = self.d[self.p]; self.p += 1; return v
    def u16(self):
        v = struct.unpack_from('<H', self.d, self.p)[0]; self.p += 2; return v
    def u32(self):
        v = struct.unpack_from('<I', self.d, self.p)[0]; self.p += 4; return v
    def string(self):
        n = self.u16(); s = self.d[self.p:self.p+n]; self.p += n
        return s.decode('latin1', 'replace')

# attribute -> extra bytes spec for classic 8.60-ish dat
ATTR_EXTRA = {
    0: 'u16',          # ground speed
    8: 'u16', 9: 'u16',  # writable
    21: 'u16u16',      # light
    24: 'u16u16',      # shift
    25: 'u16',         # height/elevation
    28: 'u16',         # automap color
    29: 'u16',         # lens help
    32: 'u16',         # cloth slot
    33: 'market',
}

def parse_thing(r, pattern_z=True):
    attrs = {}
    while True:
        a = r.u8()
        if a == 0xFF:
            break
        if a > 60:
            raise ValueError(f'attr {a} at {r.p}')
        spec = ATTR_EXTRA.get(a)
        if spec == 'u16':
            attrs[a] = r.u16()
        elif spec == 'u16u16':
            attrs[a] = (r.u16(), r.u16())
        elif spec == 'market':
            cat = r.u16(); trade = r.u16(); show = r.u16(); name = r.string()
            voc = r.u16(); lvl = r.u16()
            attrs[a] = (cat, trade, show, name, voc, lvl)
        else:
            attrs[a] = True
    w = r.u8(); h = r.u8()
    exact = r.u8() if (w > 1 or h > 1) else 32
    layers = r.u8(); px = r.u8(); py = r.u8()
    pz = r.u8() if pattern_z else 1
    phases = r.u8()
    if not (1 <= w <= 4 and 1 <= h <= 4 and 1 <= layers <= 5 and 1 <= px <= 8
            and 1 <= py <= 8 and 1 <= pz <= 8 and 1 <= phases <= 255):
        raise ValueError(f'frame dims w{w} h{h} l{layers} px{px} py{py} pz{pz} ph{phases} at {r.p}')
    n = w*h*layers*px*py*pz*phases
    sprites = [r.u32() for _ in range(n)]
    return {'attrs': attrs, 'w': w, 'h': h, 'exact': exact, 'layers': layers,
            'px': px, 'py': py, 'pz': pz, 'phases': phases, 'sprites': sprites}

def parse_dat(path, pattern_z=True):
    data = open(path, 'rb').read()
    r = Reader(data)
    sig = r.u32()
    counts = [r.u16() for _ in range(4)]  # items, outfits, effects, missiles (max id-ish)
    things = {'items': {}, 'outfits': {}, 'effects': {}, 'missiles': {}}
    # items start at 100, others at 1; counts are max id
    for cat, start, count in [('items', 100, counts[0]), ('outfits', 1, counts[1]),
                              ('effects', 1, counts[2]), ('missiles', 1, counts[3])]:
        for tid in range(start, count + 1):
            try:
                things[cat][tid] = parse_thing(r, pattern_z)
            except Exception as e:
                print(f'FAIL {cat} {tid} pos {r.p}/{len(data)}: {e}')
                return sig, counts, things, False
    print(f'OK sig={sig:#x} counts={counts} endpos={r.p}/{len(data)}')
    return sig, counts, things, True

if __name__ == '__main__':
    for pz in (True, False):
        print('pattern_z =', pz)
        sig, counts, things, ok = parse_dat('/home/hatch/workspace/tibia-prototype/assets/Tibia.dat', pz)
        if ok:
            for cat in things:
                print(cat, len(things[cat]))
            print('outfit 26 (rotworm):', things['outfits'].get(26))
            print('item 101:', things['items'].get(101))
            break
