import struct
from PIL import Image

class Spr:
    def __init__(self, path):
        self.f = open(path, 'rb')
        sig, self.count = struct.unpack('<II', self.f.read(8))
        self.offsets = struct.unpack(f'<{self.count}I', self.f.read(4*self.count))
        self.cache = {}
    def sprite(self, sid):
        if sid <= 0 or sid > self.count:
            return Image.new('RGBA', (32, 32), (0, 0, 0, 0))
        if sid in self.cache:
            return self.cache[sid]
        off = self.offsets[sid-1]
        img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
        if off:
            self.f.seek(off)
            self.f.read(3)  # color key
            size = struct.unpack('<H', self.f.read(2))[0]
            data = self.f.read(size)
            px = img.load()
            pos = 0; idx = 0
            while pos + 4 <= len(data) and idx < 1024:
                transp, colored = struct.unpack_from('<HH', data, pos); pos += 4
                idx += transp
                for _ in range(colored):
                    if pos + 3 > len(data) or idx >= 1024:
                        break
                    r, g, b = data[pos], data[pos+1], data[pos+2]; pos += 3
                    px[idx % 32, idx // 32] = (r, g, b, 255)
                    idx += 1
        self.cache[sid] = img
        return img

def thing_image(spr, thing, phase=0, px=0, py=0, pz=0, layer=0):
    """Compose w*h sprites. Index order (OTClient): phase, pz, py, px, layer, then h, w tiles."""
    w, h = thing['w'], thing['h']
    img = Image.new('RGBA', (w*32, h*32), (0, 0, 0, 0))
    base = (((phase*thing['pz'] + pz)*thing['py'] + py)*thing['px'] + px)*thing['layers'] + layer
    per = w*h
    for ty in range(h):
        for tx in range(w):
            # sprite order within frame: row-major from top-left? Tibia stores bottom-right first
            i = base*per + (h-1-ty)*w + (w-1-tx)
            sid = thing['sprites'][i] if i < len(thing['sprites']) else 0
            img.alpha_composite(spr.sprite(sid), (tx*32, ty*32))
    return img
