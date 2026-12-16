"""Adapt three Baiak crops to the cave atlas. Only export connected floor."""
import json


def build_areas():
    areas = json.load(open('areas.json'))
    result = {}
    for key, x0, y0 in [('clusterA_z8', 137, 28), ('clusterA_z9', 120, 46),
                        ('clusterB_z8', 228, 2981)]:
        tiles = areas[key]['tiles']
        floor = set()
        for y in range(1, 27):
            for x in range(1, 35):
                stack = tiles.get(f'{x0+x},{y0+y}', [0, []])[1]
                if stack and stack[0][0] in (351,352,353,354,355,407,424,8133):
                    if not any(5630 <= sid <= 5650 for sid, n in stack[1:]):
                        floor.add((x,y))
        # Preserve the test room entrance, respawn and dragon home.
        floor.update((x, y) for x in range(20,36) for y in (13,14))
        seen = {(21,14)}
        todo = list(seen)
        while todo:
            x,y = todo.pop()
            for p in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                if p in floor and p not in seen:
                    seen.add(p)
                    todo.append(p)
        assert len(seen) > 140, (key,len(seen))
        homes = [(21,14),(27,13)]
        for _ in range(15):
            homes.append(max(sorted(seen), key=lambda p: min(
                (p[0]-x)**2+(p[1]-y)**2 for x,y in homes)))
        result[key] = dict(crop=[x0,y0,x0+35,y0+27,areas[key]['rect'][4]],
                           blocking=[''.join('.' if (x,y) in seen else '#' for x in range(36))
                                     for y in range(28)], spawns=homes[2:])
    result["forest_z7"] = json.load(open("forest-area.json"))
    return json.dumps(result)
