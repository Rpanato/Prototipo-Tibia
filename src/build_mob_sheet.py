"""Extract real mob sprites from assets/Tibia.dat + assets/Tibia.spr.

Output: mob-sheet.png (grid: one row per mob, columns = dir*frames+frame)
        mob-sprites.json ({sprites: {chave: {dir, frame, rect, looktype, tamanho}}, mobs: {...}})

Dir order matches game.js / build_assets.py: 0=north, 1=east, 2=south, 3=west
(outfit pattern-x index). Frame = animation phase.
Look types / stats come from Baiak-New-styller/data/monster XMLs (see xml field).
"""
import json
import os

from PIL import Image

from parse_dat import parse_dat
from spr import Spr, thing_image

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)

# key, display name, looktype, xml (relative to Baiak-New-styller/data/monster)
MOBS = [
    ("demon", "Demon", 35, "Demons/demon.xml"),
    ("ferumbras", "Ferumbras", 229, "Bosses/ferumbras.xml"),
    ("dragon_lord", "Dragon Lord", 39, "Dragons/dragon lord.xml"),
    ("frost_dragon", "Frost Dragon", 248, "Dragons/frost dragon.xml"),
    ("behemoth", "Behemoth", 55, "Cyclopes and Giants/behemoth.xml"),
]
DIR_NAMES = ["north", "east", "south", "west"]


def main():
    sig, counts, things, ok = parse_dat("assets/Tibia.dat")
    assert ok, "Tibia.dat parse failed"
    spr = Spr("assets/Tibia.spr")

    images = {}   # chave -> PIL image
    mobs = {}
    for key, name, looktype, xml in MOBS:
        thing = things["outfits"][looktype]
        dirs, frames = thing["px"], thing["phases"]
        assert dirs == 4, (key, dirs)
        w, h = thing["w"] * 32, thing["h"] * 32
        union = None
        for d in range(dirs):
            for ph in range(frames):
                img = thing_image(spr, thing, phase=ph, px=d)
                assert img.size == (w, h)
                bbox = img.getbbox()
                assert bbox, f"{key} dir={d} frame={ph} is empty"
                union = bbox if union is None else (
                    min(union[0], bbox[0]), min(union[1], bbox[1]),
                    max(union[2], bbox[2]), max(union[3], bbox[3]))
                images[f"{key}_{d}_{ph}"] = img
        shift = thing["attrs"].get(24, (0, 0))
        mobs[key] = {
            "name": name,
            "looktype": looktype,
            "xml": f"Baiak-New-styller/data/monster/{xml}",
            "tamanho": [w, h],
            "size": [w, h],
            "exact_size": thing["exact"],
            "tiles": [thing["w"], thing["h"]],
            "dirs": dirs,
            "dir_names": DIR_NAMES,
            "frames": frames,
            "layers": thing["layers"],
            "shift": list(shift) if isinstance(shift, tuple) else [0, 0],
            "content_bbox": list(union),
        }
        print(key, "looktype", looktype, f"{w}x{h}", "exact", thing["exact"],
              "dirs", dirs, "frames", frames, "bbox", union)

    cell_w = max(im.width for im in images.values())
    cell_h = max(im.height for im in images.values())
    cols = max(m["dirs"] * m["frames"] for m in mobs.values())
    sheet = Image.new("RGBA", (cols * cell_w, len(MOBS) * cell_h), (0, 0, 0, 0))
    sprites = {}
    for row, (key, name, looktype, xml) in enumerate(MOBS):
        m = mobs[key]
        for d in range(m["dirs"]):
            for ph in range(m["frames"]):
                chave = f"{key}_{d}_{ph}"
                img = images[chave]
                x, y = (d * m["frames"] + ph) * cell_w, row * cell_h
                sheet.alpha_composite(img, (x, y))
                sprites[chave] = {
                    "mob": key,
                    "dir": d,
                    "dir_name": DIR_NAMES[d],
                    "frame": ph,
                    "rect": [x, y, img.width, img.height],
                    "looktype": looktype,
                    "tamanho": [img.width, img.height],
                }
    sheet.save("mob-sheet.png", optimize=True)
    data = {
        "sheet": "mob-sheet.png",
        "sheet_size": [sheet.width, sheet.height],
        "cell": [cell_w, cell_h],
        "layout": "one row per mob (order in 'mobs'); columns = dir*frames+frame; "
                  "dir 0=north 1=east 2=south 3=west",
        "mobs": mobs,
        "sprites": sprites,
    }
    with open("mob-sprites.json", "w") as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print("sheet", sheet.size, "sprites", len(sprites),
          "png_bytes", os.path.getsize("mob-sheet.png"),
          "json_bytes", os.path.getsize("mob-sprites.json"))


if __name__ == "__main__":
    main()
